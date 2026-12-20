/* Build 513, step 2 and 3 — the endless dungeon, shuffled and deeper.

   Jacob's words: every run deals its own floors from a seed; room, foes and loot
   change between runs; depth sets the difficulty; one best depth shared by all
   seven doors; the look follows the reference pictures (stone hall with teal
   lanterns and glow mushrooms near the top, crystal cavern with magenta veins
   deeper, light and fog shifting); a short descent scene behind each door; then
   appraisal and aggro, a camp every fifth floor, one return crystal per trip,
   and a promotion trial at each rank step.

   What this file owns and what it only uses
     - it owns: the run (RUN), the seeded floors, the room drawings, the camp,
       the crystal, the trials, the appraisal label and the notice pause
     - it uses: arena-510's ringSpec / makeArena / simulateBout / lootFor / rng /
       liveBout, and the game's own bridge (window.__wyld.w510)
     - it does not draw the doors: dungeon-510 draws one at every city, with the
       key prompt and the rank gate. A door is entered here with `enter(city)`,
       and the same city list is copied below so this file stands alone.

   THE NUMBERS, in one place
     floor        f = 1, 2, 3 ...
     level        L = max(3, round(3 + 1.55 f))
     foe hp       hp  = 1 + 0.18 * floor(f / 5)          (a boss x 1.35)
     foe hit      atk = 1 + 0.14 * floor(f / 5)          (a boss x 1.2)
     boss         every 10th floor, one foe, level L + 3
     step up      every 5th floor: more hp, more hit, and a camp at the top
     kin count    1 under floor 5, 2 from floor 5, 3 from floor 10
     coins        round((10 + 6 L) * depth) * (boss ? 2.2 : 1)
     gear tier    common, fine at 5, rare at 10, masterwork at 15
     look         stone hall under floor 10, crystal cavern from floor 10

   Save, all additive:
     save.dungeon513 = { best, runs, deaths, seed, crystal, camp }
*/

import * as THREE from "three";
import { ringSpec, simulateBout, lootFor, rng, liveBout } from "./arena-510.js?v=508";

const WYLD = () => (typeof window !== "undefined" && window.__wyld && window.__wyld.w510) || null;
const GAME = () => (typeof window !== "undefined" && window.__wyld) || null;

/* the ring every floor is fought in, far from the towns */
export const DUNGEON_RING = { x: 0, z: -1200, r: 10, slots: 3, name: "The Deep Ring", region: "obsidian" };

/* the seven doors, copied from dungeon-510 so this file needs no edit there */
export const CITIES = [
  { cityId: "hollow", city: "Central City", region: "The Hollow", stone: 0x6b6472, glow: 0x9fd8ff },
  { cityId: "desert", city: "Amber Dunes", region: "The Dunes", stone: 0xa8895c, glow: 0xffd27a },
  { cityId: "snow", city: "Frostfall Reach", region: "The Reach", stone: 0x8fa6b8, glow: 0xcfe8ff },
  { cityId: "volcanic", city: "Wyrm Caldera", region: "The Caldera", stone: 0x6d5750, glow: 0xff7a3d },
  { cityId: "forest", city: "Thornhollow", region: "The Hollow Wood", stone: 0x5f6f57, glow: 0x9fe07a },
  { cityId: "sea", city: "Saltmarch", region: "The Salt Coast", stone: 0x5a7078, glow: 0x6fd2e0 },
  { cityId: "mire", city: "Mirefen", region: "The Mire", stone: 0x5d6350, glow: 0xc08aff },
];

/* three lines of the descent, one set per region, and the veil colour */
export const DESCENT = {
  hollow: { veil: 0x6d7fa8, lines: ["THE STAIRS GO DOWN UNDER THE WALL", "THE AIR TURNS TO STONE", "TEAL LAMPS BURN BELOW"] },
  desert: { veil: 0xd8a24a, lines: ["SAND RUNS DOWN THE STEPS", "THE HEAT STOPS AT THE DOOR", "THE DARK IS COOL AND WET"] },
  snow: { veil: 0x9fd8ff, lines: ["FROST ON THE FIRST THREE STEPS", "THE ICE STOPS WHERE THE LAMPS START", "SOMETHING BELOW IS WARM"] },
  volcanic: { veil: 0xff8a3d, lines: ["THE STONE IS WARM TO THE HAND", "ASH FALLS DOWN THE WELL", "RED LIGHT, THEN NO LIGHT"] },
  forest: { veil: 0x9fe07a, lines: ["ROOTS HOLD THE STAIR TOGETHER", "THE MOSS STOPS AT THE TENTH STEP", "GREEN GLOW, THEN STONE"] },
  sea: { veil: 0x6fd2e0, lines: ["SALT ON THE RAIL", "THE TIDE SOUND FADES BEHIND YOU", "THE LAMPS BURN BLUE"] },
  mire: { veil: 0xc08aff, lines: ["THE STEPS ARE WET AND SLOW", "THE FROGS STOP CALLING", "A VIOLET GLOW BELOW"] },
};

const BOSS_NAMES = ["Warden of the Deep", "The Quiet Choir", "Salt-Eaten King", "Hollow Sovereign", "The Lantern Keeper"];
const QUALITY = ["common", "fine", "rare", "masterwork"];
const GEAR_KINDS = ["blade", "helm", "mail", "ring", "cloak"];

/* ---- save ---------------------------------------------------------------- */
function save() {
  const wy = WYLD();
  return (wy && wy.save) || null;
}

function record(d) {
  if (!d) return { best: 0, runs: 0, deaths: 0, seed: 0, crystal: false, camp: 0 };
  d.dungeon513 = d.dungeon513 && typeof d.dungeon513 === "object" ? d.dungeon513 : {};
  const r = d.dungeon513;
  r.best = Number.isFinite(r.best) ? r.best : 0;
  r.runs = Number.isFinite(r.runs) ? r.runs : 0;
  r.deaths = Number.isFinite(r.deaths) ? r.deaths : 0;
  r.seed = Number.isFinite(r.seed) ? r.seed : 0;
  r.crystal = !!r.crystal; /* true while a trip still has its crystal */
  r.camp = Number.isFinite(r.camp) ? r.camp : 0;
  return r;
}

function persist() {
  const wy = WYLD();
  try {
    if (wy && wy.persist) wy.persist();
  } catch {}
}

function show(html) {
  const wy = WYLD();
  try {
    if (wy && wy.show) wy.show(html);
  } catch {}
}

function closePanel() {
  try {
    const p = document.getElementById("panel");
    if (p) p.classList.remove("on");
  } catch {}
}

function toast(text) {
  const wy = WYLD();
  try {
    if (wy && wy.toast) wy.toast(text);
  } catch {}
}

function body() {
  try {
    return document.getElementById("panelBody");
  } catch {
    return null;
  }
}

function energy() {
  const d = save();
  if (!d) return 0;
  /* build 515: the keeper's energy never reads above the cap. A save that held
     more (a debug value, an old build) is brought down here, so a meal can never
     report a loss. */
  const max = energyMax();
  const v = d.energy | 0;
  if (v > max) {
    d.energy = max;
    return max;
  }
  return Math.max(0, v);
}

function energyMax() {
  const d = save();
  if (!d) return 20;
  const m = Number(d.energyMax || d.maxEnergy || d.energyCap || 20);
  return m > 0 ? m : 20;
}

function setEnergy(v) {
  const d = save();
  if (!d) return 0;
  const max = energyMax();
  d.energy = Math.max(0, Math.min(max, Math.round(v)));
  return d.energy;
}

/* ---- the seed and the floor --------------------------------------------- */
export function newSeed() {
  return (Math.floor(Math.random() * 2147483646) + 1) >>> 0;
}

function kinKeys() {
  const wy = WYLD();
  const g = GAME();
  const fromBridge = wy && wy.kin ? Object.keys(wy.kin) : [];
  const fromGame = g && Array.isArray(g.KIN_ORDER) ? g.KIN_ORDER.slice() : [];
  const all = fromBridge.concat(fromGame.filter((k) => fromBridge.indexOf(k) < 0));
  return all.length ? all : ["ember-imp", "moss-hare", "glass-frog", "stone-boar"];
}

export function qualityFor(floor) {
  const f = Math.max(1, floor | 0);
  if (f >= 15) return "masterwork";
  if (f >= 10) return "rare";
  if (f >= 5) return "fine";
  return "common";
}

function seeded(seed, floor) {
  /* the same run and the same floor always deal the same card; a new run deals
     a new one, so floor five on two visits is not the same fight */
  return rng((((seed || 1) ^ Math.imul(floor | 0, 2654435761)) >>> 0) || 1);
}

export function floorAt(n, seed) {
  const floor = Math.max(1, (n | 0) || 1);
  const s = (seed || (RUN && RUN.seed) || record(save() || {}).seed || 7) >>> 0;
  const rnd = seeded(s, floor);
  const pool = kinKeys();
  const boss = floor % 10 === 0;
  const hard = floor % 5 === 0;
  const many = boss ? 1 : floor >= 10 ? 3 : floor >= 5 ? 2 : 1;
  const level = Math.max(3, Math.round(3 + floor * 1.55));
  const hpMul = (1 + 0.18 * Math.floor(floor / 5)) * (boss ? 1.35 : 1);
  const atkMul = (1 + 0.14 * Math.floor(floor / 5)) * (boss ? 1.2 : 1);
  /* the room is dealt too: radius, how the kin stand, and which side the stair
     and the arch sit on */
  const r = 8 + Math.round(rnd() * 4);
  const variant = rnd() < 0.5 ? 0 : 1;
  const rise = 0.7 + rnd() * 0.6;
  const foes = [];
  for (let i = 0; i < many; i++) {
    const species = pool[Math.floor(rnd() * pool.length) % pool.length] || pool[0];
    foes.push({
      species,
      level: boss ? level + 3 : level,
      title: boss ? BOSS_NAMES[floor % BOSS_NAMES.length] : null,
      boss,
      hpMul: boss ? hpMul : hpMul,
      atkMul: boss ? atkMul : atkMul,
      hard,
      rise,
    });
  }
  const coins = Math.round((10 + level * 6) * (1 + floor * 0.04) * (boss ? 2.2 : 1));
  const gear = rnd() < (boss ? 0.95 : 0.55) ? { kind: GEAR_KINDS[Math.floor(rnd() * GEAR_KINDS.length) % GEAR_KINDS.length], quality: qualityFor(floor), floor } : null;
  const mat = rnd() < 0.7 ? 1 : 0;
  return {
    floor,
    seed: s,
    ring: ringSpec({ ...DUNGEON_RING, r, slots: many, floor }),
    foes,
    boss,
    hard,
    level,
    hpMul,
    atkMul,
    coins,
    gearTier: qualityFor(floor),
    gear,
    mat,
    variant,
    room: { r, slots: many, variant, rise, look: floor >= 10 ? "crystal" : "hall" },
  };
}

/* ---- the room: the stone hall, and the crystal cavern ------------------- */
let roomGroup = null;
let roomFloor = 0;
let fogBefore = null;
let savedTri = 0;

function triOf(geo) {
  try {
    if (!geo) return 0;
    if (geo.index && geo.index.count) return Math.floor(geo.index.count / 3);
    if (geo.attributes && geo.attributes.position) return Math.floor(geo.attributes.position.count / 3);
  } catch {}
  return 0;
}

function disposeGroup(grp) {
  if (!grp) return;
  try {
    grp.parent && grp.parent.remove(grp);
    grp.traverse((o) => {
      if (o && o.geometry) o.geometry.dispose();
      if (o && o.material) {
        if (Array.isArray(o.material)) o.material.forEach((m) => m && m.dispose && m.dispose());
        else if (o.material.dispose) o.material.dispose();
      }
    });
  } catch {}
}

export function clearRoom() {
  disposeGroup(roomGroup);
  roomGroup = null;
  roomFloor = 0;
  const g = GAME();
  try {
    if (fogBefore && g && g.scene && g.scene.fog) {
      g.scene.fog.color.setHex(fogBefore.color);
      if ("near" in g.scene.fog) g.scene.fog.near = fogBefore.near;
      if ("far" in g.scene.fog) g.scene.fog.far = fogBefore.far;
      if ("density" in g.scene.fog) g.scene.fog.density = fogBefore.density;
    }
  } catch {}
  fogBefore = null;
}

function setFog(colour, near, far) {
  const g = GAME();
  try {
    const fog = g && g.scene && g.scene.fog;
    if (!fog) return false;
    if (!fogBefore) fogBefore = { color: fog.color.getHex(), near: fog.near, far: fog.far, density: fog.density };
    fog.color.setHex(colour);
    if ("near" in fog) fog.near = near;
    if ("far" in fog) fog.far = far;
    return true;
  } catch {
    return false;
  }
}

/* the room is drawn from primitives, so it costs no pictures and no textures:
   arches and lanterns and mushrooms high up, crystal clusters and magenta veins
   below, with the fog closing in as the floor number grows. */
export function buildRoom(floor) {
  const wy = WYLD();
  const g = GAME();
  const scene = (wy && wy.scene) || (g && g.scene);
  if (!scene) return { ok: false, why: "no scene" };
  if (roomGroup && roomFloor === floor) return { ok: true, room: roomFloor, tri: savedTri, reused: true };
  clearRoom();
  const f = floorAt(floor);
  const ring = f.ring;
  const deep = f.room.look === "crystal";
  const grp = new THREE.Group();
  grp.name = "dungeon-513-room";
  grp.position.set(ring.x, 0, ring.z);
  let tri = 0;
  const add = (mesh) => {
    tri += triOf(mesh.geometry);
    grp.add(mesh);
    return mesh;
  };

  /* the floor of the room */
  const floorMat = new THREE.MeshStandardMaterial({ color: deep ? 0x241c30 : 0x3a4152, roughness: 0.92, metalness: 0.05 });
  const slab = add(new THREE.Mesh(new THREE.CircleGeometry(f.room.r + 3, 24), floorMat));
  slab.rotation.x = -Math.PI / 2;
  slab.position.y = 0.01;

  /* a low wall ring, in the room's stone */
  const wallMat = new THREE.MeshStandardMaterial({ color: deep ? 0x2c2438 : 0x4b5468, roughness: 0.95 });
  const stones = deep ? 14 : 16;
  for (let i = 0; i < stones; i++) {
    const a = (i / stones) * Math.PI * 2;
    const st = add(new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.6, 0.8), wallMat));
    st.position.set(Math.cos(a) * (f.room.r + 2.6), 1.3, Math.sin(a) * (f.room.r + 2.6));
    st.rotation.y = -a;
  }

  /* the arches, over the wall */
  const archMat = new THREE.MeshStandardMaterial({ color: deep ? 0x3a3048 : 0x5b6478, roughness: 0.9 });
  for (let i = 0; i < (deep ? 4 : 5); i++) {
    const a = (i / (deep ? 4 : 5)) * Math.PI * 2 + 0.4;
    const arch = add(new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.22, 5, 10, Math.PI), archMat));
    arch.position.set(Math.cos(a) * (f.room.r + 1.2), 2.5, Math.sin(a) * (f.room.r + 1.2));
    arch.rotation.y = -a;
  }

  /* lanterns: teal high up, and they dim with depth */
  const lampColour = deep ? 0x6fe8ff : 0x7ff0e0;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.2;
    const arm = add(new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), archMat));
    arm.position.set(Math.cos(a) * (f.room.r + 0.9), 4.1, Math.sin(a) * (f.room.r + 0.9));
    const lamp = add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.5, 0.34), new THREE.MeshBasicMaterial({ color: lampColour })));
    lamp.position.set(Math.cos(a) * (f.room.r + 0.9), 3.8, Math.sin(a) * (f.room.r + 0.9));
    const light = new THREE.PointLight(lampColour, deep ? 0.7 : 1.1, 9, 2);
    light.position.copy(lamp.position);
    grp.add(light);
  }

  /* glow mushrooms along the wall foot, in four colours from the picture */
  const caps = [0x7ff0e0, 0x6fd2e0, 0xc08aff, 0xff7ab0, 0x9fe07a];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.15;
    const px = Math.cos(a) * (f.room.r + 1.9);
    const pz = Math.sin(a) * (f.room.r + 1.9);
    const stem = add(new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 0.4, 5), new THREE.MeshStandardMaterial({ color: 0xe8e2cf, roughness: 0.9 })));
    stem.position.set(px, 0.2, pz);
    const cap = add(new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: caps[i % caps.length] })));
    cap.position.set(px, 0.4, pz);
  }

  /* the crystal cavern: clusters and magenta veins in the floor */
  if (deep) {
    const crys = new THREE.MeshStandardMaterial({ color: 0x7a3fb0, emissive: new THREE.Color(0xc44bff), emissiveIntensity: 0.7, roughness: 0.35, metalness: 0.2 });
    for (let i = 0; i < 12; i++) {
      const a = rng(i + floor * 13)() * Math.PI * 2;
      const rr = f.room.r * (0.55 + rng(i + floor * 17)() * 0.5);
      const cl = add(new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.5 + rng(i)() * 1.2, 5), crys));
      cl.position.set(Math.cos(a) * rr, 0.8, Math.sin(a) * rr);
      cl.rotation.z = (rng(i + 3)() - 0.5) * 0.4;
    }
    const veinMat = new THREE.MeshBasicMaterial({ color: 0xff3fd0 });
    for (let i = 0; i < 8; i++) {
      const v = add(new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 3.4), veinMat));
      v.position.set((rng(i + 5)() - 0.5) * 10, 0.04, (rng(i + 9)() - 0.5) * 10);
      v.rotation.y = rng(i + 11)() * Math.PI;
    }
  }

  /* the light and the fog shift with depth */
  const key = new THREE.PointLight(deep ? 0x9a6bff : 0xbfe8ff, deep ? 0.5 : 1.4, 26, 2);
  key.position.set(0, deep ? 5 : 7, 0);
  grp.add(key);
  setFog(deep ? 0x120a1c : 0x1a2436, Math.max(6, 20 - floor * 0.6), Math.max(24, 46 - floor * 0.9));

  scene.add(grp);
  roomGroup = grp;
  roomFloor = floor;
  savedTri = tri;
  return { ok: true, room: floor, look: f.room.look, tri, lights: deep ? 8 : 7, fog: deep ? "violet" : "cold blue" };
}

/* the stairs, at the far side of the room: the way down, and the way the camp
   sits. Drawn once per room. */
function buildStairs() {
  if (!roomGroup) return 0;
  const mat = new THREE.MeshStandardMaterial({ color: 0x5a6274, roughness: 0.9 });
  let n = 0;
  /* the stair stands at the back of the room, six steps up into the dark */
  for (let i = 0; i < 6; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(2.2 - i * 0.12, 0.26, 1.1), mat);
    st.position.set(0, 0.13 + i * 0.26, 6.4 - i * 0.9);
    roomGroup.add(st);
    n++;
  }
  return n;
}

/* ---- the run ------------------------------------------------------------ */
let RUN = null;

export function state() {
  const d = save();
  const rec = d ? record(d) : { best: 0, runs: 0, deaths: 0, crystal: false, camp: 0 };
  return {
    run: RUN
      ? {
          city: RUN.city,
          cityName: RUN.cityName,
          floor: RUN.floor,
          seed: RUN.seed,
          coins: RUN.coins,
          xp: RUN.xp,
          gear: RUN.gear.slice(),
          mode: RUN.mode,
          crystal: !!RUN.crystal,
          trips: RUN.trips,
          appraised: RUN.appraised ? { ...RUN.appraised } : null,
        }
      : null,
    mode: RUN ? RUN.mode : "idle",
    last: RUN ? RUN.last : null,
    best: rec.best,
    crystal: rec.crystal,
    camp: rec.camp,
    energy: energy(),
    energyMax: energyMax(),
    room: { floor: roomFloor, tri: savedTri, built: !!roomGroup },
  };
}

function descentScene(cityId, cityName) {
  const look = DESCENT[cityId] || DESCENT.hollow;
  try {
    const old = document.getElementById("d513Descent");
    if (old) old.remove();
    const el = document.createElement("div");
    el.id = "d513Descent";
    const hex = "#" + look.veil.toString(16).padStart(6, "0");
    el.style.cssText =
      "position:fixed;inset:0;z-index:41;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;" +
      "background:radial-gradient(circle at 50% 40%, " + hex + "33, #07050cfa 65%);color:#ffe9c6;font:600 15px/1.6 Verdana,sans-serif;" +
      "letter-spacing:.16em;text-align:center;pointer-events:none;opacity:0;transition:opacity 320ms ease";
    el.innerHTML =
      '<div style="font-size:12px;color:#cbbbd8">' + String(cityName).toUpperCase() + "</div>" +
      look.lines.map((t, i) => `<div style="opacity:0;transition:opacity 420ms ease" data-l="${i}">${t}</div>`).join("") +
      '<div style="width:120px;height:90px;border:1px solid ' + hex + "88;border-radius:50%;margin-top:6px\"></div>";
    document.body.appendChild(el);
    requestAnimationFrame(() => (el.style.opacity = "1"));
    look.lines.forEach((_, i) => setTimeout(() => {
      const l = el.querySelector(`[data-l="${i}"]`);
      if (l) l.style.opacity = "1";
    }, 500 + i * 560));
    setTimeout(() => {
      el.style.opacity = "0";
      setTimeout(() => el.remove(), 340);
    }, 2400);
    return true;
  } catch {
    return false;
  }
}

export function enter(cityId, opts) {
  const o = opts || {};
  const d = save();
  if (!d) return { ok: false, why: "no save" };
  const city = CITIES.find((c) => c.cityId === cityId) || CITIES[0];
  const rec = record(d);
  const seed = o.seed ? (o.seed >>> 0) : newSeed();
  rec.seed = seed;
  rec.crystal = true; /* one crystal per trip */
  RUN = {
    city: city.cityId,
    cityName: city.city,
    region: city.region,
    floor: 0,
    seed,
    coins: 0,
    xp: 0,
    gear: [],
    mode: "descend",
    crystal: true,
    trips: (rec.runs | 0) + 1,
    bestAtStart: rec.best | 0,
    last: null,
    startedAt: Date.now(),
    real: !!o.real,
    silent: !!o.silent,
    camp: 0,
    appraised: null,
    log: [],
  };
  if (!o.silent) descentScene(city.cityId, city.city);
  if (!o.silent) toast(city.city + " \u00B7 the stair");
  const room = buildRoom(1);
  buildStairs();
  persist();
  if (o.silent) return { ok: true, city: city.city, seed, room, silent: true };
  const first = runFloor(1);
  if (first && first.then) return first.then((r) => ({ ok: true, city: city.city, seed, room, ...afterFloor(r) }));
  return { ok: true, city: city.city, seed, room, ...afterFloor(first) };
}

/* one floor, by the runner's own bout. `real` fights the first foe in the
   game's battle; the rest of the floor settles at once. */
export function runFloor(n, opts) {
  if (!RUN) return { ok: false, why: "no run" };
  const o = opts || {};
  const f = floorAt(n, o.seed || RUN.seed);
  buildRoom(f.floor);
  const bouts = [];
  let coins = 0;
  let xp = 0;
  let seconds = 0;
  const finish = () => {
    const won = bouts.length === f.foes.length && bouts.every((b) => b.winner === "mine");
    RUN.last = { floor: f.floor, won, bouts, coins, xp, boss: f.boss, seconds: +seconds.toFixed(1), foes: f.foes.map((x) => ({ species: x.species, level: x.level, boss: !!x.boss })) };
    return RUN.last;
  };
  if (o.real) {
    const first = f.foes[0];
    return liveBout({ ring: f.ring, species: first.species, level: first.level, hpMul: first.hpMul, atkMul: first.atkMul, title: first.title, boss: first.boss, waitMs: o.waitMs || 120000 }).then((live) => {
      bouts.push({ foe: first.species, level: first.level, winner: live.won ? "mine" : "foe", seconds: live.seconds });
      seconds += live.seconds || 0;
      if (!live.won) return finish();
      coins += Math.round(f.coins / f.foes.length);
      xp += Math.round((4 + first.level * 2) * (first.boss ? 2 : 1));
      for (let i = 1; i < f.foes.length; i++) {
        const foe = f.foes[i];
        const b = simulateBout({ mine: true }, foe, f.seed + i * 31);
        bouts.push({ foe: foe.species, level: foe.level, winner: b.winner, seconds: b.seconds });
        seconds += b.seconds;
        if (b.winner !== "mine") return finish();
        coins += Math.round(f.coins / f.foes.length);
        xp += Math.round((4 + foe.level * 2) * (foe.boss ? 2 : 1));
      }
      return finish();
    });
  }
  for (let i = 0; i < f.foes.length; i++) {
    const foe = f.foes[i];
    const b = simulateBout({ mine: true }, foe, f.seed + i * 31);
    bouts.push({ foe: foe.species, level: foe.level, winner: b.winner, seconds: b.seconds });
    seconds += b.seconds;
    if (b.winner !== "mine") return finish();
    const l = lootFor(foe, "dungeon");
    coins += Math.round(f.coins / f.foes.length);
    xp += l.xp;
  }
  return finish();
}

/* the floor is cleared: bank it in the run, then offer the way on */
function afterFloor(r) {
  if (!RUN) return { ok: false };
  RUN.floor = Math.max(RUN.floor, r.floor);
  if (!r.won) return die(r);
  RUN.coins += r.coins;
  RUN.xp += r.xp;
  RUN.mode = "choice";
  const d = save();
  const rec = d ? record(d) : null;
  if (rec) {
    rec.best = Math.max(rec.best, RUN.floor);
    persist();
  }
  const f = floorAt(r.floor, RUN.seed);
  if (f.gear) RUN.gear.push({ ...f.gear, city: RUN.city });
  if (r.floor % 5 === 0) return camp();
  choicePanel(r);
  return { ok: true, floor: r.floor, won: true, coins: RUN.coins, gear: f.gear, mode: RUN.mode, result: r };
}

export function descend() {
  if (!RUN || RUN.mode === "over") return { ok: false, why: "not now" };
  const next = RUN.floor + 1;
  const res = runFloor(next, { real: RUN.real && next % 10 === 0 });
  return res && res.then ? res.then((r) => afterFloor(r)) : afterFloor(res);
}

function choicePanel(r) {
  const f = floorAt(r.floor, RUN.seed);
  const kin = f.foes.map((x) => x.species + " L" + x.level).join(" \u00B7 ");
  show(
    `<h2>FLOOR ${r.floor} IS CLEAR</h2>` +
      `<div class="row" style="display:block"><span class="mu">${RUN.cityName} \u00B7 ${kin}${f.boss ? " \u00B7 BOSS" : ""} \u00B7 ${r.coins} coins \u00B7 best ${Math.max(RUN.bestAtStart, RUN.floor)}</span></div>` +
      (f.gear ? `<div class="row" style="display:block"><span class="mu">Loot: ${f.gear.quality} ${f.gear.kind}${f.mat ? ", one region stone" : ""}</span></div>` : "") +
      `<div class="row"><button class="warm" data-d513="deeper">Go deeper</button><button data-d513="out">Climb out with the loot</button></div>`,
  );
  const b = body();
  if (!b) return;
  const deeper = b.querySelector('button[data-d513="deeper"]');
  if (deeper) deeper.onclick = () => descend();
  const out = b.querySelector('button[data-d513="out"]');
  if (out) out.onclick = () => leave();
}

function die(r) {
  const d = save();
  RUN.mode = "over";
  const kept = Math.floor(RUN.coins / 2);
  RUN.coins = kept;
  RUN.gear = [];
  const rec = d ? record(d) : null;
  if (rec) {
    rec.deaths++;
    rec.best = Math.max(rec.best, RUN.floor - 1);
    persist();
  }
  show(
    `<h2>THE DARK TAKES ITS SHARE</h2>` +
      `<div class="row" style="display:block"><span class="mu">Floor ${r.floor}. The foe won. You keep ${kept} coins, half of the run. The gear is gone. Best depth ${rec ? rec.best : 0}.</span></div>` +
      `<div class="row"><button class="warm" data-d513="bank">Take what is left</button></div>`,
  );
  const b = body();
  if (b) {
    const btn = b.querySelector('button[data-d513="bank"]');
    if (btn) btn.onclick = () => leave(true);
  }
  return { ok: true, won: false, floor: r.floor, kept, lost: true };
}

export function leave(died, opts) {
  const d = save();
  if (!d || !RUN) return { ok: false, why: "no run" };
  const o = opts || {};
  const rec = record(d);
  const out = {
    city: RUN.cityName,
    floor: RUN.floor,
    coins: RUN.coins,
    xp: RUN.xp,
    gear: RUN.gear.slice(),
    died: !!died,
    crystal: !!o.crystal,
  };
  d.coins = (d.coins | 0) + RUN.coins;
  d.gear510 = Array.isArray(d.gear510) ? d.gear510 : [];
  for (const g of RUN.gear) d.gear510.push(g);
  rec.runs++;
  rec.best = Math.max(rec.best, died ? RUN.floor - 1 : RUN.floor);
  rec.crystal = false;
  persist();
  try {
    if (WYLD() && WYLD().addXp && RUN.xp) WYLD().addXp(RUN.xp);
  } catch {}
  clearRoom();
  RUN.mode = "over";
  const res = { ok: true, ...out, best: rec.best, runs: rec.runs, deaths: rec.deaths, coinsNow: d.coins | 0 };
  RUN = null;
  return res;
}

/* ---- the camp, every fifth floor --------------------------------------- */
let campGroup = null;

function buildCamp() {
  const g = GAME();
  const scene = (g && g.scene) || null;
  const wy = WYLD();
  if (!scene) return { ok: false, why: "no scene" };
  if (campGroup) return { ok: true, reused: true };
  const grp = new THREE.Group();
  grp.name = "dungeon-513-camp";
  const baseX = DUNGEON_RING.x + 6.5;
  const baseZ = DUNGEON_RING.z + 5.2;
  let y = 0;
  try {
    y = wy.ground(baseX, baseZ) || 0;
  } catch {}
  grp.position.set(baseX, y, baseZ);
  let tri = 0;
  const add = (m) => {
    tri += triOf(m.geometry);
    grp.add(m);
    return m;
  };
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a30, roughness: 0.95 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x4b5468, roughness: 0.95 });
  /* the fire: four logs and a flame */
  for (let i = 0; i < 4; i++) {
    const log = add(new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 1.1, 5), wood));
    log.position.set(0, 0.12, 0);
    log.rotation.z = Math.PI / 2;
    log.rotation.y = (i / 4) * Math.PI;
  }
  const flame = add(new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xffb43d })));
  flame.position.set(0, 0.6, 0);
  const glow = new THREE.PointLight(0xffa64d, 1.6, 8, 2);
  glow.position.set(0, 1.1, 0);
  grp.add(glow);
  /* the pot, hung over the fire */
  const pot = add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.22, 0.36, 8), new THREE.MeshStandardMaterial({ color: 0x8a5a3a, roughness: 0.6, metalness: 0.4 })));
  pot.position.set(0.85, 0.62, 0.1);
  /* the bedroll, a lantern, and a shelf of mushrooms on the wall behind */
  const roll = add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 0.5), new THREE.MeshStandardMaterial({ color: 0x3f6b57, roughness: 0.9 })));
  roll.position.set(-0.9, 0.13, -0.6);
  const lamp = add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.4, 0.26), new THREE.MeshBasicMaterial({ color: 0xffd27a })));
  lamp.position.set(-1.5, 0.7, -0.2);
  for (let i = 0; i < 3; i++) {
    const mus = add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x7ff0e0 : 0xc08aff })));
    mus.position.set(-1.9 + i * 0.4, 0.5, -0.8);
  }
  /* a stone seat, from the picture's bench */
  const bench = add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.3, 0.6), stone));
  bench.position.set(-0.4, 0.15, 1.1);
  scene.add(grp);
  campGroup = grp;
  return { ok: true, tri, at: [baseX, y, baseZ] };
}

export function camp() {
  if (!RUN) return { ok: false, why: "no run" };
  const d = save();
  const rec = d ? record(d) : null;
  RUN.mode = "camp";
  if (rec) {
    rec.camp = (rec.camp | 0) + 1;
    persist();
  }
  const built = buildCamp();
  const d2 = save();
  const pantry = (d2 && d2.pantry) || {};
  const fish = Object.keys(pantry).filter((k) => pantry[k] > 0);
  const meat = d2 ? d2.meat | 0 : 0;
  show(
    `<h2>A CAMP ON THE FIFTH</h2>` +
      `<div class="row" style="display:block"><span class="mu">Floor ${RUN.floor}. A fire, a pot, and a bedroll. Energy ${energy()}/${energyMax()}.</span></div>` +
      `<div class="row" style="display:block"><span class="mu">Pot: ${fish.length ? fish.join(", ") : "no fish"} \u00B7 meat ${meat}</span></div>` +
      `<div class="row"><button class="cool" data-d513="cook">Cook a meal</button><button class="warm" data-d513="rest">Rest by the fire</button></div>` +
      `<div class="row"><button data-d513="deeper">Go on</button><button data-d513="out">Climb out</button></div>`,
  );
  const b = body();
  if (b) {
    const cook = b.querySelector('button[data-d513="cook"]');
    if (cook) cook.onclick = () => cookPanel();
    const rest = b.querySelector('button[data-d513="rest"]');
    if (rest) rest.onclick = () => rest();
    const on = b.querySelector('button[data-d513="deeper"]');
    if (on) on.onclick = () => descend();
    const out = b.querySelector('button[data-d513="out"]');
    if (out) out.onclick = () => leave();
  }
  return { ok: true, floor: RUN.floor, mode: RUN.mode, energy: energy(), built, camp: rec ? rec.camp : 0 };
}

function cookPanel() {
  const d = save();
  if (!d) return { ok: false, why: "no save" };
  const pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  const list = Object.keys(pantry).filter((k) => pantry[k] > 0).map((k) => ({ id: k, kind: "fish", n: k, count: pantry[k] }));
  if ((d.meat | 0) > 0) list.unshift({ id: "meat", kind: "meat", n: "meat", count: d.meat | 0 });
  show(
    `<h2>THE POT</h2>` +
      `<div class="row" style="display:block"><span class="mu">One thing into the pot. Meat cooks hotter than fish.</span></div>` +
      (list.length ? list.map((f) => `<div class="row"><span style="flex:1"><b>${f.n}</b> <span class="mu">\u00D7${f.count}</span><br><span class="mu" style="font-size:11px">${f.kind === "meat" ? "+30 energy" : "+22 energy"}</span></span><button class="cool" data-d513-cook="${f.id}">Cook</button></div>`).join("") : `<div class="row"><span class="mu">The pantry is empty.</span></div>`) +
      `<div class="row"><button data-d513="back">Back</button></div>`,
  );
  const b = body();
  if (!b) return { ok: false };
  b.querySelectorAll("[data-d513-cook]").forEach((btn) => {
    btn.onclick = () => cook(btn.dataset.d513Cook);
  });
  const back = b.querySelector('button[data-d513="back"]');
  if (back) back.onclick = () => camp();
  return { ok: true, options: list.length };
}

export function cook(foodId) {
  const d = save();
  if (!d) return { ok: false, why: "no save" };
  const id = String(foodId || "");
  let hot = 0;
  if (id === "meat") {
    if ((d.meat | 0) <= 0) return { ok: false, why: "no meat in the pantry" };
    d.meat--;
    hot = 30;
  } else {
    d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
    if (!(d.pantry[id] > 0)) return { ok: false, why: "no " + id + " in the pantry" };
    d.pantry[id] = Math.round((d.pantry[id] - 1) * 100) / 100;
    hot = 22;
  }
  const before = energy();
  const max = energyMax();
  if (before >= max) {
    /* the pot is not wasted: the meal goes back in the pantry */
    d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
    if (id === "meat") d.meat = (d.meat | 0) + 1;
    else d.pantry[id] = Math.round(((d.pantry[id] | 0) + 1) * 100) / 100;
    persist();
    toast("The keeper is full \u00B7 " + before + " of " + max + " energy. The meal is kept.");
    return { ok: false, why: "the keeper is full", food: id, energyBefore: before, energyAfter: before, gain: 0, cap: max };
  }
  const now = setEnergy(Math.min(max, before + hot));
  persist();
  toast("A hot meal \u00B7 +" + (now - before) + " energy \u00B7 " + now + " of " + max);
  camp();
  return { ok: true, food: id, energyBefore: before, energyAfter: now, gain: now - before, cap: max };
}

export function rest() {
  const before = energy();
  const now = setEnergy(energyMax());
  persist();
  show(
    `<h2>THE REST</h2>` +
      `<div class="row" style="display:block"><span class="mu">The fire is banked. The pot goes cold. Energy ${before} \u2192 ${now}.</span></div>` +
      `<div class="row"><button class="warm" data-d513="deeper">Go on</button><button data-d513="out">Climb out</button></div>`,
  );
  const b = body();
  if (b) {
    const on = b.querySelector('button[data-d513="deeper"]');
    if (on) on.onclick = () => descend();
    const out = b.querySelector('button[data-d513="out"]');
    if (out) out.onclick = () => leave();
  }
  return { ok: true, energyBefore: before, energyAfter: now };
}

/* ---- the return crystal ------------------------------------------------- */
export function crystal() {
  const d = save();
  if (!d || !RUN) return { ok: false, why: "no run" };
  if (!RUN.crystal) return { ok: false, why: "the crystal of this trip is spent" };
  RUN.crystal = false;
  const rec = record(d);
  const out = leave(false, { crystal: true });
  /* back at the guild door, with the loot */
  const g = GAME();
  let back = { x: -11, z: 17 };
  try {
    if (g && g.w510 && g.w510.yard) back = { x: g.w510.yard.x - 11, z: g.w510.yard.z + 28 };
  } catch {}
  try {
    if (g && g.player && g.player.pos) {
      g.player.pos.x = back.x;
      g.player.pos.z = back.z;
    }
  } catch {}
  show(
    `<h2>THE CRYSTAL TAKES YOU BACK</h2>` +
      `<div class="row" style="display:block"><span class="mu">Floor ${out.floor} \u00B7 ${out.coins} coins \u00B7 best ${out.best}. You stand by the guild door again, and the crystal is spent.</span></div>`,
  );
  rec.crystal = false;
  persist();
  return { ok: true, ...out, back, crystalLeft: false };
}

/* ---- the promotion trials ---------------------------------------------- */
export const TRIALS = [
  { rank: "F", level: 6, foes: ["moss-hare"], note: "one wild kin, and the ring is quiet" },
  { rank: "E", level: 9, foes: ["moss-hare", "stone-boar"], note: "two, one after the other" },
  { rank: "D", level: 12, foes: ["glass-frog", "ember-imp"], note: "two with a fire one" },
  { rank: "C", level: 15, foes: ["stone-boar", "ash-weasel"], note: "the ring is louder now" },
  { rank: "B", level: 18, foes: ["ember-imp", "frost-wolf", "moss-hare"], note: "three, in a row" },
  { rank: "A", level: 22, foes: ["ash-weasel", "stone-boar", "glass-frog"], note: "three, and no rest between" },
  { rank: "S", level: 26, foes: ["hollow-sovereign"], note: "the sovereign, alone" },
];

function guildRank() {
  try {
    const G = window.__G511;
    if (G && typeof G.rankName === "function") return G.rankName();
    if (G && typeof G.state === "function") return G.state().rank;
  } catch {}
  const d = save();
  return (d && d.guild511 && d.guild511.rank) || "F";
}

function colosseumRing() {
  try {
    const C = window.__C510;
    if (C && typeof C.probe === "function") {
      const pr = C.probe();
      if (pr && pr.ring) return pr.ring;
    }
  } catch {}
  return { x: 8, z: 0, r: 3.6 };
}

export function trials() {
  return TRIALS.map((t) => {
    const have = "FEDCBAS".indexOf(guildRank());
    const need = "FEDCBAS".indexOf(t.rank);
    return { rank: t.rank, level: t.level, foes: t.foes.slice(), note: t.note, open: need <= have, done: need <= have };
  });
}

export function trial(rank, opts) {
  const o = opts || {};
  const letter = String(rank || "F").toUpperCase().slice(0, 1);
  const t = TRIALS.find((x) => x.rank === letter);
  if (!t) return { ok: false, why: "no such rank" };
  const d = save();
  if (!d) return { ok: false, why: "no save" };
  const ring = colosseumRing();
  const seed = o.seed || 4242 + letter.charCodeAt(0) * 31;
  const bouts = [];
  let coins = 0;
  const fight = (i) => {
    const species = t.foes[i];
    const foe = { species, level: t.level + i, boss: letter === "S" && i === 0, hpMul: 1 + 0.1 * i, atkMul: 1 + 0.08 * i };
    if (o.real) {
      return liveBout({ ring, species, level: foe.level, hpMul: foe.hpMul, atkMul: foe.atkMul, boss: foe.boss, waitMs: o.waitMs || 120000 }).then((live) => {
        bouts.push({ foe: species, level: foe.level, winner: live.won ? "mine" : "foe", seconds: live.seconds });
        if (!live.won) return done();
        const l = lootFor(foe, "colosseum");
        coins += l.coins;
        return i + 1 < t.foes.length ? fight(i + 1) : done();
      });
    }
    const b = simulateBout({ mine: true }, foe, seed + i * 71);
    bouts.push({ foe: species, level: foe.level, winner: b.winner, seconds: b.seconds });
    if (b.winner !== "mine") return done();
    coins += lootFor(foe, "colosseum").coins;
    return i + 1 < t.foes.length ? fight(i + 1) : done();
  };
  const done = () => {
    const won = bouts.length > 0 && bouts.every((b) => b.winner === "mine");
    d.guild511 = d.guild511 && typeof d.guild511 === "object" ? d.guild511 : { registered: true, done: 0, kills: {}, active: null, boardDay: -1, rank: "F" };
    const before = d.guild511.rank || "F";
    if (won) {
      const have = "FEDCBAS".indexOf(before);
      const need = "FEDCBAS".indexOf(letter);
      if (need > have) d.guild511.rank = letter;
      d.coins = (d.coins | 0) + coins;
      d.guild511.trials = d.guild511.trials && typeof d.guild511.trials === "object" ? d.guild511.trials : {};
      d.guild511.trials[letter] = { won: true, at: Date.now(), bouts: bouts.length };
    }
    persist();
    show(
      `<h2>${won ? "PROMOTION" : "THE RING REFUSED"} \u00B7 ${letter}</h2>` +
        `<div class="row" style="display:block"><span class="mu">${bouts.map((b) => b.foe + " L" + b.level + " " + b.winner).join(" \u00B7 ")}</span></div>` +
        `<div class="row" style="display:block"><span class="mu">${won ? "Rank is " + (d.guild511.rank || letter) + " \u00B7 " + coins + " coins" : "no rank this time"}</span></div>`,
    );
    return { ok: true, rank: letter, won, bouts: bouts.map((b) => ({ ...b })), coins, rankNow: d.guild511.rank || before, before };
  };
  return fight(0);
}

/* ---- appraisal and aggro ------------------------------------------------ */
let label = null;

function ensureLabel() {
  if (label) return label;
  try {
    label = document.createElement("div");
    label.id = "d513Appraise";
    label.style.cssText =
      "position:fixed;left:14px;bottom:210px;z-index:30;display:none;padding:8px 12px;border:1px solid #9fd8ff66;border-radius:10px;" +
      "background:#0d1420e6;color:#ffe9c6;font:600 12px/1.4 Verdana,sans-serif;letter-spacing:.08em;max-width:260px";
    document.body.appendChild(label);
  } catch {
    label = null;
  }
  return label;
}

export function appraise(species, level) {
  const wy = WYLD();
  const k = wy && wy.kin ? wy.kin[species] : null;
  const type = (k && (k.elem || k.element || k.type || k.kind)) || "wild";
  return {
    species,
    name: (k && k.n) || String(species || "wild kin").replace(/-/g, " "),
    type: String(type),
    level: Number.isFinite(level) ? level | 0 : null,
  };
}

export function noticeState() {
  const now = performance.now();
  if (!NOTICE) return { on: false };
  return { on: now < NOTICE.until, species: NOTICE.species, left: Math.max(0, Math.round(NOTICE.until - now)), radius: NOTICE.radius };
}

const NOTICE_MS = 1200;
const NOTICE_AT = 4.5;
let NOTICE = null;
let lastNoticeAt = 0;

function tick() {
  const g = GAME();
  const wy = WYLD();
  const el = ensureLabel();
  const pl = (g && g.player) || (wy && wy.player) || null;
  if (!g || !wy || g.phase !== "explore" || !pl || !pl.pos) {
    if (el) el.style.display = "none";
    return;
  }
  const p = pl.pos;
  const wilds = Array.isArray(wy.wilds) ? wy.wilds : [];
  let best = null;
  let bestD = 1e9;
  for (const w of wilds) {
    if (!w || !w.group || w.alive === false) continue;
    const gp = w.group.position;
    const d = Math.hypot(gp.x - p.x, gp.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  if (!best || bestD > 7) {
    if (el) el.style.display = "none";
    NOTICE = null;
    return;
  }
  const a = appraise(best.species, best.level);
  if (el) {
    el.style.display = "block";
    el.innerHTML = `<b>${a.name}</b><br><span style="color:#9fb6d8">L${best.level || 1} \u00B7 ${a.type}</span><br><span style="color:#8d7a63;font-size:11px">${bestD.toFixed(1)} m \u00B7 ${noticeState().on ? "it has noticed you" : "it has not seen you"}</span>`;
  }
  const now = performance.now();
  if (bestD < NOTICE_AT && !(NOTICE && now < NOTICE.until) && now - lastNoticeAt > 2500) {
    lastNoticeAt = now;
    NOTICE = { species: best.species, until: now + NOTICE_MS, radius: NOTICE_AT };
    /* the charge waits on the kin's own cooldown, so the notice is a real pause:
       set it to the same 1.2 s and the player can step around the fight */
    try {
      best.cool = Math.max(Number(best.cool) || 0, 1.4);
      if (best.group && best.group.lookAt) best.group.lookAt(p.x, best.group.position.y, p.z);
    } catch {}
    toast(a.name + " has noticed you \u00B7 step around it");
  }
  if (NOTICE && now >= NOTICE.until) NOTICE = null;
}

/* ---- boot --------------------------------------------------------------- */
let booted = false;

export function probe() {
  const s = state();
  return {
    best: s.best,
    crystal: s.crystal,
    camp: s.camp,
    run: s.run,
    room: s.room,
    energy: s.energy,
    energyMax: s.energyMax,
    floors: [1, 5, 10, 15].map((f) => {
      const fl = floorAt(f, (s.run && s.run.seed) || 7);
      return { floor: f, level: fl.level, foes: fl.foes.map((x) => x.species), boss: fl.boss, hpMul: +fl.hpMul.toFixed(2), atkMul: +fl.atkMul.toFixed(2), coins: fl.coins, gear: fl.gearTier, look: fl.room.look, r: fl.room.r };
    }),
    trials: trials(),
    notice: noticeState(),
  };
}

export function boot() {
  if (booted) return false;
  booted = true;
  try {
    window.addEventListener("keydown", (e) => {
      if (!e || e.metaKey || e.ctrlKey || e.altKey) return;
      if (String(e.key).toLowerCase() === "c" && RUN) crystal();
    });
  } catch {}
  const tickOnce = () => {
    try {
      tick();
    } catch {}
  };
  setInterval(tickOnce, 700);
  return true;
}

export const DUNGEON = { CITIES, DESCENT, DUNGEON_RING, QUALITY, GEAR_KINDS, TRIALS, boot, enter, descend, camp, cook, rest, crystal, leave, floorAt, runFloor, buildRoom, clearRoom, trials, trial, appraise, noticeState, state, probe, qualityFor, newSeed };

try {
  if (typeof window !== "undefined") {
    window.__D513 = DUNGEON;
    setTimeout(() => {
      try {
        boot();
      } catch {}
    }, 2600);
  }
} catch {}

export default DUNGEON;
