/* Build 510, step 4 — the endless dungeon, and one door at every major city.

   Jacob's words: one door at the edge of every major city, in its own region's
   look, with its own short descent scene, and every door leads down to the same
   dungeon. The best depth is one record shared by all doors.

     - each floor is one ring from the arena runner with one to three wild kin,
       fixed by the floor number, so a floor is always the same fight
     - every fifth floor the kin are harder, every tenth floor is a boss
     - after each floor: go deeper, or climb out with the loot
     - going out keeps everything; dying keeps half the coins and no gear
     - gear quality rises with depth, and every fifth floor offers one of three
       scrolls; a scroll teaches a skill, and there is no skill menu

   This file draws the doors (a stone frame, a lintel and a dim portal in the
   region's colour), the descent overlay (three lines of text) and the panels.
   It does not fight on its own: a floor is `makeArena` from arena-510, and the
   bout is the runner's own `simulateBout` (or `liveBout` when `real` is asked
   for, which walks the foe in and starts the game's real battle).

   Save, all additive:
     save.dungeon510 = { best, runs, deaths }
     save.gear510    = [{ kind, quality, floor, city }]
     save.skills510  = [{ name, elem, floor }]

   Public:
     DOORS, boot(), enter(cityId), floorAt(n), runFloor(n), descend(), leave(),
     pickScroll(i), state(), probe()
*/

import * as THREE from "three";
import { ringSpec, makeArena, simulateBout, lootFor, rng, liveBout } from "./arena-510.js?v=508";

const WYLD = () => (typeof window !== "undefined" && window.__wyld && window.__wyld.w510) || null;
const GAME = () => (typeof window !== "undefined" && window.__wyld) || null;

/* the same dungeon for every door: a ring spec, no drawing of the inside */
export const DUNGEON_RING = { x: 0, z: -1200, r: 10, slots: 3, name: "The Deep Ring", region: "obsidian" };

const DOOR_SLOTS = 3; /* where the kin stand in the ring */

/* the region's look, for a door frame. Region ids come from the game's zones. */
const LOOK = {
  hollow: { stone: 0x6b6472, glow: 0x9fd8ff, band: 0xffb066 },
  desert: { stone: 0xa8895c, glow: 0xffd27a, band: 0xd8a24a },
  snow: { stone: 0x8fa6b8, glow: 0xcfe8ff, band: 0x9fd8ff },
  volcanic: { stone: 0x6d5750, glow: 0xff7a3d, band: 0xff8a3d },
  forest: { stone: 0x5f6f57, glow: 0x9fe07a, band: 0x9fe07a },
  sea: { stone: 0x5a7078, glow: 0x6fd2e0, band: 0x6fd2e0 },
  mire: { stone: 0x5d6350, glow: 0xc08aff, band: 0xc08aff },
};

export const GEAR_KINDS = ["blade", "helm", "mail", "ring", "cloak"];
export const QUALITY = ["common", "fine", "rare", "masterwork"];

export const SCROLLS = {
  ember: ["Cinder Lance", "Pyre Step", "Ash Coil", "Emberfall"],
  frost: ["Rime Shard", "Glacier Fang", "Hoarfrost Veil", "Snowblind"],
  moss: ["Thorn Wreath", "Root Snare", "Bloom Surge", "Pollen Veil"],
  tide: ["Tide Lash", "Brine Fang", "Undertow", "Salt Mist"],
  dusk: ["Gloom Rend", "Umbral Step", "Nightshear", "Duskfall"],
};

const BOSS_NAMES = ["Warden of the Deep", "The Quiet Choir", "Salt-Eaten King", "Hollow Sovereign"];

/* ---- save helpers -------------------------------------------------------- */
function save() {
  const wy = WYLD();
  return (wy && wy.save) || null;
}
function record(d) {
  d.dungeon510 = d.dungeon510 || { best: 0, runs: 0, deaths: 0 };
  if (!Number.isFinite(d.dungeon510.best)) d.dungeon510.best = 0;
  d.gear510 = Array.isArray(d.gear510) ? d.gear510 : [];
  d.skills510 = Array.isArray(d.skills510) ? d.skills510 : [];
  return d.dungeon510;
}
function persist() {
  const wy = WYLD();
  try {
    if (wy && wy.persist) wy.persist();
  } catch {}
}

/* ---- the doors, one per major city --------------------------------------- */
function zoneList() {
  const wy = WYLD();
  const g = GAME();
  const list = (wy && wy.zones) || (g && g.ZONES) || [];
  return Array.isArray(list) ? list : [];
}

/* the game sets `window.__wyld` after the modules load, so the doors are filled
   on boot and not at import time. The array itself is the exported one. */
export const DOORS = [];

function fillDoors() {
  if (DOORS.length) return DOORS;
  const zones = zoneList();
  zones
    .filter((z) => z && (z.town || z.id === "hollow"))
    .forEach((z, i) => {
      DOORS.push({
        cityId: z.id,
        city: z.town || z.n || z.id,
        region: z.n || z.id,
        x: (Number(z.x) || 0) + (i % 2 ? 26 : -26),
        z: -50,
        look: LOOK[z.id] || LOOK.hollow,
        wilds: Array.isArray(z.wilds) && z.wilds.length ? z.wilds.slice() : null,
        built: false,
        group: null,
      });
    });
  return DOORS;
}

/* ---- the door in the world ------------------------------------------------ */
function buildDoor(door) {
  if (door.built || !door) return door.group;
  const wy = WYLD();
  const g = GAME();
  const scene = (wy && wy.scene) || (g && g.scene);
  if (!scene) return null;
  let y = 0;
  try {
    y = wy.ground(door.x, door.z) || 0;
  } catch {}
  const grp = new THREE.Group();
  grp.name = "dungeon-door-" + door.cityId;
  const stone = new THREE.MeshStandardMaterial({ color: door.look.stone, roughness: 0.9, metalness: 0.05 });
  const band = new THREE.MeshStandardMaterial({
    color: door.look.band,
    roughness: 0.5,
    metalness: 0.35,
    emissive: new THREE.Color(door.look.band).multiplyScalar(0.22),
  });
  const pillar = new THREE.BoxGeometry(1.1, 4.6, 1.1);
  const left = new THREE.Mesh(pillar, stone);
  left.position.set(-1.9, 2.3, 0);
  const right = new THREE.Mesh(pillar, stone);
  right.position.set(1.9, 2.3, 0);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 1.3), stone);
  lintel.position.set(0, 4.9, 0);
  const rune = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.16, 1.36), band);
  rune.position.set(0, 4.42, 0.02);
  /* the way down: a dark mouth with a glow at its lip */
  const mouth = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 3.9),
    new THREE.MeshBasicMaterial({ color: 0x090711, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
  );
  mouth.position.set(0, 1.95, -0.1);
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 4.1),
    new THREE.MeshBasicMaterial({
      color: door.look.glow,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  glow.position.set(0, 1.95, -0.05);
  const step = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.28, 2.2), stone);
  step.position.set(0, 0.14, 1.3);
  grp.add(left, right, lintel, rune, mouth, glow, step);
  grp.position.set(door.x, y, door.z);
  scene.add(grp);
  door.group = grp;
  door.built = true;
  return grp;
}

/* ---- the descent overlay -------------------------------------------------- */
function descentOverlay(door) {
  try {
    const old = document.getElementById("d510Descent");
    if (old) old.remove();
    const el = document.createElement("div");
    el.id = "d510Descent";
    el.style.cssText =
      "position:fixed;inset:0;z-index:41;display:flex;flex-direction:column;align-items:center;justify-content:center;" +
      "gap:10px;background:#07050cf2;color:#ffe9c6;font:600 15px/1.5 Verdana,sans-serif;letter-spacing:.14em;" +
      "text-align:center;pointer-events:none;opacity:0;transition:opacity 300ms ease";
    el.innerHTML =
      '<div style="font-size:12px;color:#cbbbd8">' + door.city.toUpperCase() + "</div>" +
      '<div id="d510Line1">THE STAIRS GO DOWN</div>' +
      '<div id="d510Line2" style="opacity:0;transition:opacity 400ms ease">THE AIR TURNS TO STONE</div>' +
      '<div id="d510Line3" style="opacity:0;transition:opacity 400ms ease;color:#9fd8ff">AND THE DARK IS THE SAME DARK</div>';
    document.body.appendChild(el);
    requestAnimationFrame(() => (el.style.opacity = "1"));
    setTimeout(() => {
      const l2 = document.getElementById("d510Line2");
      if (l2) l2.style.opacity = "1";
    }, 620);
    setTimeout(() => {
      const l3 = document.getElementById("d510Line3");
      if (l3) l3.style.opacity = "1";
    }, 1240);
    setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 320);
    }, 2100);
    return true;
  } catch {
    return false;
  }
}

/* ---- the floors ----------------------------------------------------------- */
function zoneFor(cityId) {
  return zoneList().find((z) => z && z.id === cityId) || zoneList()[0] || null;
}

function speciesPool(cityId) {
  const z = zoneFor(cityId);
  const pool = (z && Array.isArray(z.wilds) && z.wilds.slice()) || [];
  const g = GAME();
  const order = (g && g.KIN_ORDER) || [];
  while (pool.length < 6 && order.length) {
    const s = order[pool.length % order.length];
    if (pool.indexOf(s) < 0) pool.push(s);
  }
  return pool;
}

export function qualityFor(floor) {
  const f = Math.max(1, floor | 0);
  if (f >= 15) return "masterwork";
  if (f >= 10) return "rare";
  if (f >= 5) return "fine";
  return "common";
}

/* a floor is always the same fight: the floor number is the seed */
export function floorAt(n) {
  const floor = Math.max(1, n | 0);
  const city = (state().run && state().run.city) || null;
  const pool = speciesPool(city);
  const seed = 90000 + floor * 97;
  const rnd = rng(seed);
  const boss = floor % 10 === 0;
  const hard = floor % 5 === 0;
  const many = boss ? 1 : floor >= 10 ? 3 : floor >= 5 ? 2 : 1;
  const level = Math.max(3, Math.round(3 + floor * 1.55));
  const hpMul = 1 + 0.18 * Math.floor(floor / 5);
  const atkMul = 1 + 0.14 * Math.floor(floor / 5);
  const foes = [];
  for (let i = 0; i < many; i++) {
    const species = pool[Math.floor(rnd() * pool.length) % pool.length] || pool[0] || "ember-imp";
    foes.push({
      species,
      level: boss ? level + 3 : level,
      title: boss ? BOSS_NAMES[floor % BOSS_NAMES.length] : null,
      boss,
      hpMul: boss ? hpMul * 1.35 : hpMul,
      atkMul: boss ? atkMul * 1.2 : atkMul,
      hard,
    });
  }
  return {
    floor,
    ring: ringSpec({ ...DUNGEON_RING, floor, slots: many }),
    foes,
    boss,
    hard,
    level,
    hpMul,
    atkMul,
    gearQuality: qualityFor(floor),
    seed,
  };
}

/* one floor: the runner's bout, foe by foe. `real` fights the first foe in the
   game's own battle and then simulates the rest. */
export function runFloor(n, opts) {
  const f = floorAt(n);
  const o = opts || {};
  const wy = WYLD();
  const arena = makeArena({ ring: f.ring, foes: f.foes, seed: f.seed });
  const bouts = [];
  let hpLeft = null;
  let seconds = 0;
  let coins = 0;
  let xp = 0;

  const finish = () => {
    const won = bouts.length === f.foes.length && bouts.every((b) => b.winner === "mine");
    return {
      floor: f.floor,
      won,
      seconds: +seconds.toFixed(1),
      hpLeft: hpLeft == null ? null : Math.round(hpLeft),
      loot: { coins, xp },
      bouts: bouts.map((b) => ({ foe: b.foe, level: b.level, winner: b.winner, seconds: b.seconds })),
      boss: f.boss,
      gearQuality: f.gearQuality,
      foes: f.foes.map((x) => ({ species: x.species, level: x.level, boss: !!x.boss })),
    };
  };

  /* the real fight, only when asked and only for the first foe */
  if (o.real && wy && wy.start) {
    const first = f.foes[0];
    return liveBout({ ring: f.ring, species: first.species, level: first.level, hpMul: first.hpMul, atkMul: first.atkMul, title: first.title, boss: first.boss, waitMs: o.waitMs || 120000 }).then((live) => {
      bouts.push({ foe: first.species, level: first.level, winner: live.won ? "mine" : "foe", seconds: live.seconds });
      seconds += live.seconds || 0;
      if (live.won) {
        const l = lootFor(first, "dungeon");
        coins += l.coins;
        xp += l.xp;
        hpLeft = null;
      }
      for (let i = 1; i < f.foes.length; i++) {
        const foe = f.foes[i];
        if (hpLeft === 0) break;
        const b = simulateBout({ mine: true }, foe, f.seed + i * 31);
        bouts.push({ foe: foe.species, level: foe.level, winner: b.winner, seconds: b.seconds });
        seconds += b.seconds;
        hpLeft = b.hpLeft;
        if (b.winner !== "mine") break;
        const l = lootFor(foe, "dungeon");
        coins += l.coins;
        xp += l.xp;
      }
      return finish();
    });
  }

  for (let i = 0; i < f.foes.length; i++) {
    const foe = f.foes[i];
    if (hpLeft === 0) break;
    const b = simulateBout({ mine: true }, foe, f.seed + i * 31);
    bouts.push({ foe: foe.species, level: foe.level, winner: b.winner, seconds: b.seconds });
    seconds += b.seconds;
    hpLeft = b.hpLeft;
    if (b.winner !== "mine") break;
    const l = lootFor(foe, "dungeon");
    coins += l.coins;
    xp += l.xp;
  }
  return finish();
}

/* ---- the run -------------------------------------------------------------- */
let RUN = null;

export function state() {
  return {
    run: RUN
      ? {
          city: RUN.city,
          cityName: RUN.cityName,
          floor: RUN.floor,
          coins: RUN.coins,
          xp: RUN.xp,
          gear: RUN.gear.slice(),
          scrolls: RUN.scrolls.slice(),
          alive: RUN.alive,
          mode: RUN.mode,
        }
      : null,
    mode: RUN ? RUN.mode : "idle",
    last: RUN ? RUN.last : null,
    best: (record(save() || {}).best ?? 0),
  };
}

function panel(html) {
  const wy = WYLD();
  if (!wy || !wy.show) return;
  try {
    wy.show(html);
  } catch {}
}
function body() {
  try {
    return document.getElementById("panelBody");
  } catch {
    return null;
  }
}
function toast(text) {
  const wy = WYLD();
  try {
    if (wy && wy.toast) wy.toast(text);
  } catch {}
}

function doorPanel(door) {
  const d = save();
  const rec = d ? record(d) : { best: 0, runs: 0, deaths: 0 };
  panel(
    `<h2>THE WAY DOWN</h2>` +
      `<div class="row" style="display:block"><span class="mu">${door.city} \xB7 ${door.region}. A stair under the city wall. Every door in the world goes to the same dark.</span></div>` +
      `<div class="row"><span class="mu">Best depth ${rec.best} \xB7 runs ${rec.runs} \xB7 deaths ${rec.deaths}</span></div>` +
      `<div class="row"><button class="warm" data-d510="go">Take the stair</button><button data-d510="close">Not now</button></div>`,
  );
  const b = body();
  if (!b) return;
  const go = b.querySelector('button[data-d510="go"]');
  if (go) go.onclick = () => enter(door.cityId);
  const close = b.querySelector('button[data-d510="close"]');
  if (close)
    close.onclick = () => {
      const wy = WYLD();
      try {
        wy && wy.show("");
      } catch {}
      try {
        const p = document.getElementById("panel");
        if (p) p.classList.remove("on");
      } catch {}
    };
}

export function enter(cityId, opts) {
  const o = opts || {};
  const wy = WYLD();
  const d = save();
  fillDoors();
  const door = DOORS.find((x) => x.cityId === cityId) || DOORS[0] || { cityId: "hollow", city: "Central City", region: "The Hollow" };
  if (!d) return { ok: false, why: "no save" };
  /* build 511: a door further out asks for a guild rank before it opens */
  try {
    const gate = window.__G511 && typeof window.__G511.rankIdx === "function" ? window.__G511.rankIdx() : 0;
    const need = Math.max(0, DOORS.indexOf(door));
    const letter = "FEDCBAS"[need] || "S";
    if (!o.force && gate < need) {
      return { ok: false, why: "the guild rank " + letter + " opens this door", need: letter, rank: "FEDCBAS"[gate] || "F" };
    }
  } catch {}
  const rec = record(d);
  RUN = {
    city: door.cityId,
    cityName: door.city,
    floor: Math.max(0, (o.floor || 1) - 1),
    coins: 0,
    xp: 0,
    gear: [],
    scrolls: [],
    alive: true,
    mode: "descend",
    bestAtStart: rec.best,
    last: null,
    startedAt: Date.now(),
    real: !!o.real,
    silent: !!o.silent,
    log: [],
  };
  if (!o.silent) descentOverlay(door);
  if (!o.silent) toast(door.city + " \xB7 the stair");
  const first = descend();
  return { ok: true, door: { city: door.city, region: door.region }, ...first };
}

/* the loot of a floor goes into the run, not yet into the save */
function addLoot(floor, kind) {
  if (!RUN) return null;
  const rnd = rng(91000 + floor * 53);
  const gearKinds = GEAR_KINDS;
  let gear = null;
  if (rnd() < 0.55) {
    gear = {
      kind: gearKinds[Math.floor(rnd() * gearKinds.length) % gearKinds.length],
      quality: qualityFor(floor),
      floor,
      city: RUN.city,
    };
    RUN.gear.push(gear);
  }
  /* a material every floor past the first, in the region's own stone. This is
     the material a ranch training device asks for when it goes up a level, so
     the loop from the dungeon back to the ranch is closed. */
  if (floor > 1) {
    const d = save();
    if (d) {
      const mat = MAT_BY_CITY[RUN.city] || "amber";
      d.mats = d.mats && typeof d.mats === "object" ? d.mats : {};
      d.mats[mat] = Math.round(((d.mats[mat] || 0) + 1) * 100) / 100;
      RUN.mats = { name: mat, count: d.mats[mat] };
    }
  }
  return gear;
}

/* which stone a city's floors give up */
const MAT_BY_CITY = {
  hollow: "amber",
  desert: "slag",
  snow: "frost",
  volcanic: "slag",
  forest: "amber",
  sea: "salt",
  mire: "glass",
};

function scrollOffer(floor) {
  const rnd = rng(93000 + floor * 71);
  const elems = Object.keys(SCROLLS);
  const picked = [];
  while (picked.length < 3) {
    const el = elems[Math.floor(rnd() * elems.length) % elems.length];
    const list = SCROLLS[el];
    const name = list[Math.floor(rnd() * list.length) % list.length];
    if (!picked.some((p) => p.name === name)) picked.push({ name, elem: el });
  }
  return picked;
}

function scrollPanel() {
  const offer = RUN.offer || [];
  panel(
    `<h2>A SCROLL ON THE FIFTH</h2>` +
      `<div class="row" style="display:block"><span class="mu">Floor ${RUN.floor}. One scroll. It teaches the skill at once \u2014 there is no skill menu.</span></div>` +
      offer
        .map(
          (s, i) =>
            `<div class="row"><span style="flex:1"><b>${s.name}</b><br><span class="mu" style="font-size:11px">${s.elem} skill</span></span><button class="cool" data-d510-scroll="${i}">Take</button></div>`,
        )
        .join(""),
  );
  const b = body();
  if (!b) return;
  b.querySelectorAll("button[data-d510-scroll]").forEach((btn) => {
    btn.onclick = () => pickScroll(Number(btn.dataset.d510Scroll));
  });
}

export function pickScroll(i) {
  if (!RUN || RUN.mode !== "scroll") return { ok: false, why: "no scroll on offer" };
  const offer = RUN.offer || [];
  const pick = offer[Math.max(0, Math.min(offer.length - 1, i | 0))];
  if (!pick) return { ok: false, why: "no such scroll" };
  const d = save();
  if (d) {
    record(d);
    if (!d.skills510.some((s) => s.name === pick.name)) d.skills510.push({ name: pick.name, elem: pick.elem, floor: RUN.floor });
    persist();
  }
  RUN.scrolls.push(pick);
  RUN.offer = null;
  RUN.mode = "choice";
  toast("Learned " + pick.name);
  choicePanel();
  return { ok: true, learned: pick, skills: d ? d.skills510.slice() : [] };
}

function choicePanel() {
  const wy = WYLD();
  if (!RUN) return;
  panel(
    `<h2>FLOOR ${RUN.floor} IS CLEAR</h2>` +
      `<div class="row" style="display:block"><span class="mu">${RUN.cityName} \xB7 ${RUN.coins} coins \xB7 ${RUN.gear.length} gear \xB7 ${RUN.scrolls.length} scrolls \xB7 best ${Math.max(RUN.bestAtStart, RUN.floor)}</span></div>` +
      (RUN.last ? `<div class="row" style="display:block"><span class="mu">${RUN.last.bouts.map((x) => x.foe + " " + x.winner).join(" \xB7 ")}</span></div>` : "") +
      `<div class="row"><button class="warm" data-d510="deeper">Go deeper</button><button data-d510="out">Climb out with the loot</button></div>`,
  );
  const b = body();
  if (!b) return;
  const deeper = b.querySelector('button[data-d510="deeper"]');
  if (deeper) deeper.onclick = () => descend();
  const out = b.querySelector('button[data-d510="out"]');
  if (out) out.onclick = () => leave();
}

export function descend() {
  if (!RUN || RUN.mode === "over" || RUN.mode === "scroll") return { ok: false, why: "not now" };
  RUN.floor++;
  const res = runFloor(RUN.floor, { real: RUN.real && RUN.floor % 10 === 0 });
  return res && res.then ? res.then((r) => afterFloor(r)) : afterFloor(res);
}

function afterFloor(r) {
  if (!RUN) return { ok: false };
  RUN.last = r;
  RUN.log.push({ floor: r.floor, won: r.won, coins: r.loot.coins, seconds: r.seconds });
  if (!r.won) return die(r);
  RUN.coins += r.loot.coins;
  RUN.xp += r.loot.xp;
  const gear = addLoot(r.floor, "dungeon");
  if (gear) r.gear = gear;
  if (RUN.mats) r.mat = RUN.mats;
  if (r.floor % 5 === 0) {
    RUN.offer = scrollOffer(r.floor);
    RUN.mode = "scroll";
    scrollPanel();
  } else {
    RUN.mode = "choice";
    choicePanel();
  }
  return { ok: true, floor: r.floor, won: true, coins: RUN.coins, gear: gear || null, mode: RUN.mode, result: r };
}

/* the dark takes its share: half the coins, no gear. A learned scroll stays
   learned, because the learning was done on the floor and not carried. */
function die(r) {
  const d = save();
  if (!d) return { ok: true, won: false };
  const rec = record(d);
  const kept = Math.floor(RUN.coins / 2);
  RUN.coins = kept;
  RUN.gear = [];
  RUN.alive = false;
  RUN.mode = "over";
  rec.deaths++;
  rec.best = Math.max(rec.best, RUN.floor - 1);
  persist();
  panel(
    `<h2>THE DARK TAKES ITS SHARE</h2>` +
      `<div class="row" style="display:block"><span class="mu">Floor ${r.floor} \xB7 ${r.bouts[r.bouts.length - 1] ? r.bouts[r.bouts.length - 1].foe : "the foe"} won. You keep ${kept} coins, half of the run. The gear is gone. Best depth ${rec.best}.</span></div>` +
      `<div class="row"><button class="warm" data-d510="bank">Take what is left</button></div>`,
  );
  const b = body();
  if (b) {
    const btn = b.querySelector('button[data-d510="bank"]');
    if (btn) btn.onclick = () => leave(true);
  }
  return { ok: true, won: false, floor: r.floor, kept, lost: true };
}

export function leave(died) {
  const d = save();
  if (!d || !RUN) return { ok: false, why: "no run" };
  const rec = record(d);
  const out = {
    city: RUN.cityName,
    floor: RUN.floor,
    coins: RUN.coins,
    xp: RUN.xp,
    gear: RUN.gear.slice(),
    scrolls: RUN.scrolls.slice(),
    died: !!died,
  };
  d.coins = (d.coins || 0) + RUN.coins;
  for (const g of RUN.gear) d.gear510.push(g);
  rec.runs++;
  rec.best = Math.max(rec.best, died ? RUN.floor - 1 : RUN.floor);
  persist();
  const wy = WYLD();
  try {
    if (wy && wy.addXp && RUN.xp) wy.addXp(RUN.xp);
  } catch {}
  RUN.mode = "over";
  const row = (a) => `<div class="row"><span class="mu">${a}</span></div>`;
  panel(
    `<h2>${died ? "OUT, WITH WHAT IS LEFT" : "OUT OF THE DARK"}</h2>` +
      row(`${out.city} \xB7 floor ${out.floor} \xB7 ${out.coins} coins \xB7 ${out.xp} xp`) +
      row(out.gear.length ? out.gear.map((g) => g.quality + " " + g.kind).join(", ") : "no gear this time") +
      row(out.scrolls.length ? "scrolls: " + out.scrolls.map((s) => s.name).join(", ") : "no scrolls") +
      row(`best depth ${rec.best} \xB7 runs ${rec.runs} \xB7 deaths ${rec.deaths}`),
  );
  const res = { ok: true, ...out, best: rec.best, runs: rec.runs, deaths: rec.deaths, coinsNow: d.coins };
  RUN = null;
  return res;
}

/* ---- the door prompt and the key ------------------------------------------ */
let prompt = null;
let near = null;
let lastBuild = 0;

function ensurePrompt() {
  if (prompt) return prompt;
  try {
    prompt = document.createElement("div");
    prompt.id = "d510Prompt";
    prompt.style.cssText =
      "position:fixed;left:50%;bottom:118px;transform:translateX(-50%);z-index:30;display:none;padding:7px 12px;" +
      "border:1px solid #ffb06688;border-radius:10px;background:#170e28e6;color:#ffe9c6;font:600 12px/1.2 Verdana,sans-serif;letter-spacing:.1em";
    document.body.appendChild(prompt);
  } catch {
    prompt = null;
  }
  return prompt;
}

function tick() {
  fillDoors();
  const g = GAME();
  if (!g || g.phase !== "explore") {
    if (prompt) prompt.style.display = "none";
    return;
  }
  const p = g.player && g.player.pos;
  if (!p) return;
  const now = performance.now();
  let best = null;
  let bestD = 1e9;
  for (const dr of DOORS) {
    const d = Math.hypot(p.x - dr.x, p.z - dr.z);
    if (d < bestD) {
      bestD = d;
      best = dr;
    }
    if (d < 140 && !dr.built && now - lastBuild > 700) {
      lastBuild = now;
      buildDoor(dr);
    }
  }
  const el = ensurePrompt();
  if (best && bestD < 3.6) {
    near = best;
    if (el) {
      el.textContent = "\u25C6 THE WAY DOWN \xB7 " + best.city + "  \xB7  press E";
      el.style.display = "block";
    }
  } else {
    near = null;
    if (el) el.style.display = "none";
  }
}

function onKey(e) {
  if (!e || (e.key !== "e" && e.key !== "E")) return;
  if (!near) return;
  const g = GAME();
  if (!g || g.phase !== "explore") return;
  if (document.body.classList.contains("battling")) return;
  e.preventDefault();
  doorPanel(near);
}

let booted = false;
export function boot() {
  if (booted) return false;
  booted = true;
  fillDoors();
  try {
    window.addEventListener("keydown", onKey);
  } catch {}
  const tickOnce = () => {
    try {
      tick();
    } catch {}
  };
  setInterval(tickOnce, 700);
  /* the door nearest the start is built at once, so the way down is visible */
  setTimeout(() => {
    if (DOORS[0]) buildDoor(DOORS[0]);
  }, 4000);
  return true;
}

export function probe() {
  fillDoors();
  const s = state();
  return {
    doors: DOORS.map((d) => ({ city: d.city, cityId: d.cityId, region: d.region, x: d.x, z: d.z, built: !!d.built })),
    best: s.best,
    run: s.run,
    floor: s.run ? s.run.floor : 0,
    loot: s.run ? { coins: s.run.coins, gear: s.run.gear.length, scrolls: s.run.scrolls.length } : null,
    depth: s.run ? s.run.floor : 0,
    qualityNow: s.run ? qualityFor(s.run.floor) : null,
  };
}

export const DUNGEON = { DOORS, boot, enter, floorAt, runFloor, descend, leave, pickScroll, state, probe, qualityFor, SCROLLS, GEAR_KINDS, QUALITY, DUNGEON_RING };

try {
  if (typeof window !== "undefined") {
    window.__D510 = DUNGEON;
    setTimeout(() => {
      try {
        boot();
      } catch {}
    }, 2500);
  }
} catch {}

export default DUNGEON;
