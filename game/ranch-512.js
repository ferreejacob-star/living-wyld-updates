/* Build 512, steps 2 and 3 — beast taming, and the rescued adventurer.

   STEP 2, TAMING
   In the wild, a wild kin beaten to low health can be offered food. The food
   sets the odds: a kin's liked food binds it about three times as often as a
   disliked one, and a rare kin is harder than a common one. A bound kin goes to
   the ranch as a second kin and keeps its own species, its own model and its own
   life clock (the day it was bound is written down). The ranch holds twelve; a
   full ranch refuses and says so. The keeper's own kin is the one that follows;
   the second stays at the ranch.

   STEP 3, THE ADVENTURER
   She is written into chapter one as a real mission: a call off the road, two
   wild kin on her, a fight, and she joins. From then on she lives at the ranch:
   one figure, one look, one voice, all in `HER` so the model and the portrait can
   be swapped in one edit. She tends the garden and raises the second kin, and she
   acts only while the keeper is at the ranch. Walking up to her gives one line of
   what she did and the status card.

   Three stances steer the kin: STRICT (discipline and training up, joy down),
   CARELESS (joy up, discipline down), BALANCED (between). The stance also steers
   the form the kin heads toward, the same way the keeper's care steers the first.

   Money and food are shared. Her work is paid from the same purse and the same
   pantry, and the split decides how much of a day she may use — an even split by
   default, and the player can give her less or more.
*/

import { FOODS } from "./food-econ-445.js?v=508";

/* ---- one place for her name, her look and her voice --------------------- */
export const HER = {
  id: "maren-vail",
  name: "Maren Vail",
  /* her final look, in one object: swap the model and the portrait here */
  look: {
    hair: 0x2f7f96, /* sea-blue, wavy bob */
    hairDark: 0x245f73,
    skin: 0xe3c3a4,
    eyes: 0x1fa8a0, /* teal */
    top: 0x2f8f7a, /* sea-green, sleeveless */
    vest: 0x4a5f78, /* blue-grey leather */
    sash: 0xe0705a, /* wide coral sash */
    trousers: 0x5a6270, /* rolled trousers */
    boots: 0x3a2a1e, /* laced boots */
    pouch: 0x8a6a44, /* lure pouch */
    clasp: 0x35e0e0, /* bright cyan shell clasp */
  },
  style: { braids: 2, bob: true, sleeveless: true, lurePouch: true, shellClasp: true },
  voice: { pitch: 0.99, rate: 0.93, lang: "en-GB", soft: true },
  lines: {
    meet: "You came. I thought the road had eaten me that time.",
    joins: "I will keep the garden and the second kin. You keep the road.",
    garden: "The beds are watered and the second kin has eaten.",
    stanceStrict: "Strict, then. It will learn, even if it does not thank me.",
    stanceCareless: "Careless it is. Joy first; it will be a soft thing.",
    stanceBalanced: "Between the two. That is how I would raise it.",
    split: "That share suits me.",
  },
};

export const STANCES = ["STRICT", "CARELESS", "BALANCED"];

/* the food a kin likes, by its element: liked binds about two and a half times
   as often as a food it does not care for */
const LIKES = {
  ember: "meat", fire: "meat", ash: "meat", cinder: "meat", flame: "meat",
  frost: "fish", ice: "fish", snow: "fish",
  tide: "fish", sea: "fish", water: "fish", wave: "fish", river: "fish",
  moss: "grow", forest: "grow", grass: "grow", leaf: "grow", sand: "grow",
  dusk: "treat", town: "treat", hearth: "treat",
};
const ODDS = {
  base: 0.35, /* a common kin, and a food it neither likes nor dislikes */
  liked: 2.6,
  disliked: 0.5,
  rare: 0.55, /* a rarer kin is harder */
  boss: 0.8,
  lowHp: 0.32, /* it must be under a third of its health to be offered anything */
};

/* the element name is written in more than one way across the kin table, and a
   species name says a lot on its own, so both are read */
function likedKind(kin, species) {
  const k = kin || {};
  const elem = String(k.elem || k.element || k.type || k.kind || "").toLowerCase();
  for (const key of Object.keys(LIKES)) if (elem.indexOf(key) >= 0) return LIKES[key];
  const n = String(species || "").toLowerCase();
  if (/frog|eel|bream|fish|tide|wave|otter/.test(n)) return "fish";
  if (/hare|moss|deer|boar|sprout|stag/.test(n)) return "grow";
  if (/ash|ember|coal|cinder|flame|pyre/.test(n)) return "meat";
  if (/frost|snow|ice|wolf/.test(n)) return "fish";
  return "meat";
}

const PADDOCK = { x: 7, z: -6 }; /* where the second kin stands at the ranch */
const HER_SPOT = { x: -5.2, z: -3.4 };
const ROAD_CALL = { x: -16, z: -22 };
const RANCH_REACH = 30; /* "at the ranch" */
const ROSTER_MAX = 12;

function W() {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
}

function base() {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
}

function THREE() {
  try {
    return window.__THREE512 || null;
  } catch {
    return null;
  }
}

function data() {
  const w = W();
  const d = w && w.save ? w.save : null;
  if (!d) return null;
  if (!d.ranch512 || typeof d.ranch512 !== "object") {
    d.ranch512 = {
      joined: false,
      stance: "BALANCED",
      split: 0.5,
      garden: 0,
      actions: 0,
      day: 0,
      kin: null,
      last: "",
      met: false,
      mission: "quiet",
      log: [],
    };
  }
  const r = d.ranch512;
  /* build 513: her share of a day is per day. When the game day turns, it resets. */
  const today = Math.floor((Number(d.age) || 0) / 1440);
  if (r.day !== today) {
    r.day = today;
    r.actions = 0;
    r.actsDay = today;
  }
  r.stance = STANCES.indexOf(String(r.stance).toUpperCase()) >= 0 ? String(r.stance).toUpperCase() : "BALANCED";
  r.split = Number.isFinite(r.split) ? Math.min(1, Math.max(0.1, r.split)) : 0.5;
  r.log = Array.isArray(r.log) ? r.log.slice(-8) : [];
  return r;
}

function yard() {
  const w = W();
  return (w && w.yard) || { x: 0, z: -11, r: 8.4 };
}

function distTo(p) {
  const g = base();
  if (!g || !g.player || !g.player.pos) return 999;
  const q = g.player.pos;
  return Math.hypot(q.x - p.x, q.z - p.z);
}

function atRanch() {
  const y = yard();
  return distTo({ x: y.x, z: y.z }) < RANCH_REACH;
}

function persist() {
  const w = W();
  try {
    if (w && w.persist) w.persist();
  } catch {}
}

function toast(t) {
  const w = W();
  try {
    if (w && w.toast) w.toast(t);
  } catch {}
}

function show(html) {
  const w = W();
  try {
    if (w && w.show) w.show(html);
  } catch {}
}

/* her voice: a soft English device voice, and only for her */
export function speak(text) {
  try {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : null;
    if (!synth || typeof SpeechSynthesisUtterance === "undefined") return false;
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = HER.voice.pitch;
    u.rate = HER.voice.rate;
    u.lang = HER.voice.lang;
    u.volume = 0.85;
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

/* ---- the pantry and the purse ------------------------------------------- */
export function pantry() {
  const w = W();
  const d = w && w.save ? w.save : null;
  if (!d) return [];
  const out = [];
  if ((d.meat | 0) > 0) out.push({ id: "meat", n: "meat", kind: "meat", count: d.meat | 0 });
  const p = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  for (const key of Object.keys(p)) {
    if (!(p[key] > 0)) continue;
    const f = FOODS[key];
    out.push({ id: key, n: (f && f.n) || key, kind: (f && f.kind) || "food", count: p[key] });
  }
  return out;
}

function takeFood(id) {
  const d = W() && W().save;
  if (!d) return false;
  if (id === "meat") {
    if ((d.meat | 0) <= 0) return false;
    d.meat--;
    return true;
  }
  d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  if (!(d.pantry[id] > 0)) return false;
  d.pantry[id] = Math.round((d.pantry[id] - 1) * 100) / 100;
  return true;
}

function coins() {
  const w = W();
  return (w && w.coins) | 0;
}

/* ---- taming ------------------------------------------------------------- */
function foe() {
  const g = base();
  const b = g && g.battle;
  return b && b.on ? b : null;
}

export function canOffer() {
  const b = foe();
  if (!b || !b.foe) return { ok: false, why: "no wild kin in front of you" };
  const frac = b.foeMax ? b.foeHp / b.foeMax : 1;
  if (frac > ODDS.lowHp) return { ok: false, why: "beat it lower first: it is at " + Math.round(frac * 100) + "% health", frac };
  const d = W() && W().save;
  /* build 514: three kin stand at the ranch on standby, and one walks at your
     side. Four in all. A fourth standby is refused. */
  if (d && d.roster && d.roster.length >= 3) return { ok: false, why: "the ranch keeps three kin on standby and one at your side \u2014 three is the limit" };
  if (data() && data().kin) return { ok: false, why: "a second kin already lives at the ranch" };
  return { ok: true, frac, species: b.foe.species };
}

export function oddsFor(species, food) {
  const w = W();
  const k = w && w.kin ? w.kin[species] : null;
  const elem = String((k && (k.elem || k.element || k.type)) || "moss");
  const liked = likedKind(k, species);
  let m = 1;
  if (food && food.kind === liked) m = ODDS.liked;
  else if (food && food.kind !== liked) m = ODDS.disliked;
  let rarity = 1;
  const g = base();
  const b = foe();
  const f = b && b.foe ? b.foe : null;
  if (f && f.rare) rarity = ODDS.rare;
  else if (f && f.boss) rarity = ODDS.boss;
  const p = Math.min(0.9, ODDS.base * m * rarity);
  return { p: +p.toFixed(3), liked: !!(food && food.kind === liked), elem, rarity };
}

export function offer() {
  const chk = canOffer();
  const foods = pantry()
    .map((f) => ({ f, o: oddsFor(chk.species, f) }))
    .sort((a, b) => b.o.p - a.o.p)
    .map((x) => x.f);
  const rows = foods
    .map((f) => {
      const o = oddsFor(chk.species, f);
      return `<div class="row"><span style="flex:1"><b>${f.n}</b> <span class="mu">\xD7${f.count}</span><br><span class="mu" style="font-size:11px">${f.kind} \xB7 ${
        o.liked ? "it likes this" : "it does not care for this"
      } \xB7 ${Math.round(o.p * 100)}%</span></span><button class="cool" data-feed512="${f.id}">Offer</button></div>`;
    })
    .join("");
  show(
    `<h2>KNEEL AND OFFER</h2>` +
      `<div class="row" style="display:block"><span class="mu">${
        chk.ok ? `The ${chk.species.replace(/-/g, " ")} is at ${Math.round(chk.frac * 100)}% health. It watches your hands, not your face.` : chk.why
      }</span></div>` +
      (foods.length ? rows : `<div class="row"><span class="mu">The pantry is empty. Buy, catch or grow something first.</span></div>`),
  );
  const body = typeof document !== "undefined" ? document.getElementById("panelBody") : null;
  if (body)
    body.querySelectorAll("[data-feed512]").forEach((btn) => {
      btn.onclick = () => {
        const r = tame(btn.dataset.feed512);
        toast(r.ok ? r.line : "It refused: " + r.why);
      };
    });
  return { ok: chk.ok, foods: foods.length, species: chk.species, why: chk.why || null, odds: foods.map((f) => ({ food: f.id, ...oddsFor(chk.species, f) })) };
}

export function tame(foodId) {
  const chk = canOffer();
  if (!chk.ok) return { ok: false, why: chk.why };
  const foods = pantry();
  const f = foods.find((x) => x.id === foodId);
  if (!f) return { ok: false, why: "no such food in the pantry" };
  const o = oddsFor(chk.species, f);
  takeFood(foodId);
  const roll = Math.random();
  const bound = roll < o.p;
  const d = W().save;
  const r = data();
  if (!bound) {
    if (!o.liked) {
      try { if (typeof window !== "undefined" && window.__C513 && window.__C513.send) window.__C513.send("food"); } catch {}
    }
    persist();
    return { ok: false, why: "it turned its head away", odds: o, roll: +roll.toFixed(3) };
  }
  r.kin = {
    species: chk.species,
    level: 1,
    stage: 0,
    born: Number(d.age) || 0,
    joy: 50,
    disc: 40,
    care: 20,
    bond: 20,
    wins: 0,
    pace: 0.5,
    trained: 0,
  };
  r.met = true;
  r.last = "A new kin at the ranch: " + chk.species.replace(/-/g, " ") + ".";
  d.roster = Array.isArray(d.roster) ? d.roster : [];
  if (d.roster.length < ROSTER_MAX) d.roster.push({ species: chk.species, level: 1 });
  const g = base();
  try {
    const b = g.battle;
    if (b && b.foe && b.foe.group) b.foe.group.visible = false;
    if (g.endBattle) g.endBattle("bound"); else if (g.end) g.end("bound");
    if (g.closePanel) g.closePanel();
  } catch {}
  persist();
  placeRanchKin(true);
  return { ok: true, line: "The " + chk.species.replace(/-/g, " ") + " takes the food and follows you home.", odds: o, roll: +roll.toFixed(3) };
}

/* ---- the second kin at the ranch ---------------------------------------- */
let ranchKin = null;

async function placeRanchKin(force) {
  const w = W();
  const r = data();
  if (!w || !r || !r.kin) return null;
  if (!force && ranchKin) return ranchKin;
  try {
    if (ranchKin && ranchKin.parent) ranchKin.parent.remove(ranchKin);
    const grp = await w.spawn(r.kin.species, r.kin.stage | 0);
    if (!grp) return null;
    const y = yard();
    const x = y.x + PADDOCK.x;
    const z = y.z + PADDOCK.z;
    grp.position.set(x, w.ground(x, z), z);
    grp.rotation.y = Math.PI * 0.8;
    grp.name = "ranch-kin-512";
    w.scene.add(grp);
    ranchKin = grp;
    return grp;
  } catch {
    return null;
  }
}

/* ---- her figure, from HER.look ------------------------------------------ */
let her = null;

async function placeHer(force) {
  const w = W();
  const r = data();
  if (!w || !r || !r.joined) return null;
  if (!force && her) return her;
  const T = THREE();
  if (!T) return null;
  try {
    if (her && her.parent) her.parent.remove(her);
    const L = HER.look;
    const g = new T.Group();
    g.name = HER.id;
    const cloth = (c, r) => new T.MeshStandardMaterial({ color: c, roughness: r || 0.88 });
    const top = cloth(L.top), vest = cloth(L.vest, 0.8), linen = cloth(L.top, 0.9);
    const skin = cloth(L.skin, 0.7), hairM = cloth(L.hair, 0.95), boots = cloth(L.boots, 0.9);
    const legs = cloth(L.trousers, 0.92), sash = cloth(L.sash, 0.85), pouch = cloth(L.pouch, 0.85);
    const body = new T.Mesh(new T.CylinderGeometry(0.21, 0.3, 1.0, 10), top);
    body.position.set(0, 0.78, 0);
    g.add(body);
    const vestM = new T.Mesh(new T.BoxGeometry(0.42, 0.6, 0.26), vest);
    vestM.position.set(0, 0.86, 0);
    g.add(vestM);
    const legsM = new T.Mesh(new T.CylinderGeometry(0.16, 0.14, 0.5, 8), legs);
    legsM.position.set(0, 0.26, 0);
    g.add(legsM);
    const sashM = new T.Mesh(new T.CylinderGeometry(0.235, 0.235, 0.14, 10), sash);
    sashM.position.set(0, 0.52, 0);
    g.add(sashM);
    const bootL = new T.Mesh(new T.BoxGeometry(0.11, 0.12, 0.24), boots);
    bootL.position.set(-0.09, 0.06, 0.03);
    g.add(bootL);
    const bootR = bootL.clone();
    bootR.position.x = 0.09;
    g.add(bootR);
    const head = new T.Mesh(new T.SphereGeometry(0.155, 12, 10), skin);
    head.position.set(0, 1.42, 0);
    g.add(head);
    /* the wavy bob, and the two thin side braids */
    const bob = new T.Mesh(new T.SphereGeometry(0.185, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.72), hairM);
    bob.position.set(0, 1.44, -0.01);
    bob.scale.set(1.05, 1.1, 1.12);
    g.add(bob);
    for (const side of [-1, 1]) {
      const braid = new T.Mesh(new T.CylinderGeometry(0.022, 0.016, 0.42, 6), hairM);
      braid.position.set(side * 0.155, 1.24, 0.06);
      braid.rotation.z = side * 0.12;
      g.add(braid);
    }
    const eyeL = new T.Mesh(new T.SphereGeometry(0.018, 6, 6), new T.MeshStandardMaterial({ color: L.eyes, emissive: L.eyes, emissiveIntensity: 0.35 }));
    eyeL.position.set(-0.055, 1.44, 0.14);
    g.add(eyeL);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.055;
    g.add(eyeR);
    /* the lure pouch at the belt, and the shell clasp at the throat */
    const lure = new T.Mesh(new T.BoxGeometry(0.13, 0.12, 0.08), pouch);
    lure.position.set(0.2, 0.52, 0.05);
    g.add(lure);
    const clasp = new T.Mesh(
      new T.OctahedronGeometry(0.038, 0),
      new T.MeshStandardMaterial({ color: L.clasp, emissive: L.clasp, emissiveIntensity: 0.8, roughness: 0.35 }),
    );
    clasp.position.set(0, 1.17, 0.16);
    clasp.scale.set(1.25, 0.9, 0.7);
    g.add(clasp);
    const y = yard();
    const x = y.x + HER_SPOT.x;
    const z = y.z + HER_SPOT.z;
    g.position.set(x, w.ground(x, z), z);
    g.rotation.y = 0.7;
    w.scene.add(g);
    her = g;
    return g;
  } catch {
    return null;
  }
}

/* ---- her care: stance, shared purse and pantry, one line ----------------- */
function cap() {
  const r = data();
  return Math.max(1, Math.round(2 + 6 * (r ? r.split : 0.5)));
}

export function care(n) {
  const r = data();
  const w = W();
  const d = w && w.save ? w.save : null;
  if (!r || !d) return { ok: false, why: "no save" };
  if (!r.joined) return { ok: false, why: "she has not joined you yet" };
  if (!r.kin) return { ok: false, why: "there is no second kin at the ranch yet" };
  if (!atRanch()) return { ok: false, why: "she works only while you are at the ranch" };
  const times = Math.max(1, Math.min(6, n | 0 || 1));
  const out = [];
  for (let i = 0; i < times; i++) {
    if (r.actions >= cap()) return { ok: out.length > 0, why: "her share of today is spent (" + cap() + " actions at " + Math.round(r.split * 100) + "%)", out, stopped: true };
    const food = pantry()[0];
    if (!food) return { ok: out.length > 0, why: "the pantry is empty", out, stopped: true };
    if (coins() < 6) return { ok: out.length > 0, why: "not enough coins for feed and care", out, stopped: true };
    d.coins = coins() - 6;
    takeFood(food.id);
    const k = r.kin;
    k.care = (k.care | 0) + 1;
    k.trained = (k.trained | 0) + 1;
    if (r.stance === "STRICT") {
      k.disc = (k.disc | 0) + 2;
      k.joy = Math.max(0, (k.joy | 0) - 2);
      k.pace = +(k.pace * 0.7 + 0.2 * 0.3).toFixed(3);
    } else if (r.stance === "CARELESS") {
      k.joy = Math.min(100, (k.joy | 0) + 2);
      k.disc = Math.max(0, (k.disc | 0) - 2);
      k.bond = (k.bond | 0) + 1;
      k.pace = +(k.pace * 0.7 + 0.8 * 0.3).toFixed(3);
    } else {
      k.joy = Math.min(100, (k.joy | 0) + 1);
      k.disc = (k.disc | 0) + 1;
      k.bond = (k.bond | 0) + 1;
      k.pace = +(k.pace * 0.7 + 0.5 * 0.3).toFixed(3);
    }
    k.level = Math.max(1, Math.min(40, 1 + Math.floor((k.trained | 0) / 3)));
    k.stage = Math.max(k.stage | 0, Math.min(4, Math.floor((k.trained | 0) / 12)));
    r.actions++;
    r.garden = (r.garden | 0) + 1;
    out.push({ food: food.id, coins: d.coins, stance: r.stance, joy: k.joy, disc: k.disc, care: k.care, bond: k.bond, trained: k.trained, stage: k.stage, pace: k.pace });
  }
  r.last =
    r.stance === "STRICT"
      ? "Fed and drilled the " + r.kin.species.replace(/-/g, " ") + ": discipline is up, joy is down."
      : r.stance === "CARELESS"
        ? "Fed and played with the " + r.kin.species.replace(/-/g, " ") + ": joy is up, discipline slipped."
        : "Fed and walked the " + r.kin.species.replace(/-/g, " ") + ": joy and discipline both a little up.";
  r.log.push({ day: Number(d.age) || 0, stance: r.stance, acts: out.length, coins: d.coins });
  persist();
  return { ok: true, out, coins: d.coins, pantry: pantry(), line: r.last };
}

/* ---- the form it is heading toward ------------------------------------- */
export function heading() {
  const r = data();
  const w = W();
  if (!r || !r.kin) return null;
  const k = r.kin;
  /* build 515: a kin from an older save, or one put in by a proof, may carry no
     pace. The card and the panel read this, so it must never be undefined. */
  const pace = Number.isFinite(k.pace) ? k.pace : 0.5;
  const path = pace < 0.45 ? "drill" : pace > 0.55 ? "bond" : null;
  let name = null;
  try {
    if (w && w.formName) name = w.formName(k.species, path, k.stage | 0);
  } catch {}
  return { path: path || "balanced", pace: +pace.toFixed(2), name: name || (path === "drill" ? "the trained form" : path === "bond" ? "the bonded form" : "the middle form") };
}

/* ---- the status card ---------------------------------------------------- */
export function card() {
  const r = data();
  const w = W();
  if (!r) return null;
  if (!r.kin) {
    show(`<h2>THE RANCH KIN</h2><div class="row"><span class="mu">No second kin lives at the ranch yet. Kneel at a beaten wild kin and offer it food.</span></div>`);
    return { ok: true, kin: null };
  }
  const k = r.kin;
  const d = w && w.save ? w.save : {};
  const day = Math.max(0, Math.floor((Number(d.age) || 0) - (k.born || 0)));
  const h = heading();
  const kinDef = (w && w.kin && w.kin[k.species]) || {};
  /* one card, read at a glance: the six stats on one line, the care marks on
     the next, then the stance and the form it is heading toward */
  const cell = (label, v) => `<span class="mu" style="display:inline-block;min-width:150px;margin:2px 8px 2px 0">${label} <b style="color:#f2e2c6">${v}</b></span>`;
  const six = [
    ["Power", k.pow != null ? k.pow : Math.round(20 + (k.trained | 0) * 1.4)],
    ["Focus", k.foc != null ? k.foc : Math.round(18 + (k.disc | 0) * 0.6)],
    ["Speed", k.spd != null ? k.spd : Math.round(16 + (k.joy | 0) * 0.4)],
    ["Intelligence", k.int != null ? k.int : Math.round(15 + (k.care | 0) * 0.9)],
    ["Endurance", k.end != null ? k.end : Math.round(20 + (k.trained | 0) * 1.1)],
    ["Training", k.trained | 0],
  ].map(([n, v]) => cell(n, v)).join("");
  const care2 = [["Bond", k.bond | 0], ["Joy", k.joy | 0], ["Discipline", k.disc | 0], ["Care", k.care | 0], ["Wins", k.wins | 0]].map(([n, v]) => cell(n, v)).join("");
  show(
    `<h2>THE RANCH KIN</h2>` +
      `<div class="row" style="display:block"><b>${kinDef.n || k.species.replace(/-/g, " ")}</b><br><span class="mu">${h.name} \xB7 stage ${k.stage} \xB7 day ${day} of life \xB7 level ${k.level}</span></div>` +
      `<div class="row" style="display:block">${six}</div>` +
      `<div class="row" style="display:block">${care2}</div>` +
      `<div class="row" style="display:block">${cell("Stance", r.stance)}${cell("Heading toward", h.name)}${cell("Path", h.path + " " + Math.round(h.pace * 100) + "%")}</div>` +
      (() => {
        let buff = null, chalk = null;
        try { buff = typeof window !== "undefined" && window.__M513 && window.__M513.buff ? window.__M513.buff() : null; } catch {}
        try { chalk = typeof window !== "undefined" && window.__C513 && window.__C513.state ? window.__C513.state() : null; } catch {}
        return (
          `<div class="row" style="display:block">${cell("BREAK", buff && buff.on ? "on, " + buff.daysLeft + " days left \xB7 joy loss x" + buff.joyRate + " \xB7 fatigue x" + buff.fatigueRate : "not on")}</div>` +
          (chalk && chalk.writes ? `<div class="row" style="display:block"><span class="mu">The chalkboard: ${chalk.writes} lines \xB7 last: ${chalk.lastLine || chalk.last || ""}</span></div>` : "")
        );
      })() +
      `<div class="row" style="display:block"><span class="mu">She reports: ${r.last || "nothing yet today."}</span></div>` +
      `<div class="row"><button class="ghost" data-card512="close">Close</button></div>`,
  );
  const body = typeof document !== "undefined" ? document.getElementById("panelBody") : null;
  const c = body && body.querySelector('[data-card512="close"]');
  if (c) c.onclick = () => { try { base().closePanel(); } catch {} };
  return { ok: true, species: k.species, stage: k.stage, day, stance: r.stance, heading: h, kin: k };
}

/* ---- her panel: stances, split, work, card ------------------------------ */
export function panel() {
  const r = data();
  if (!r) return null;
  const w = W();
  const d = w && w.save ? w.save : {};
  show(
    `<h2>${HER.name.toUpperCase()}</h2>` +
      `<div class="row" style="display:block"><span class="mu">${r.joined ? HER.lines.joins : HER.lines.meet}</span></div>` +
      (r.joined
        ? `<div class="row" style="display:block"><span class="mu">Stance: <b>${r.stance}</b> \xB7 her share ${Math.round(r.split * 100)}% of the day \xB7 ${r.actions}/${cap()} actions used \xB7 purse ${coins()} coins \xB7 pantry ${pantry().length} kinds</span></div>` +
          `<div class="row">${STANCES.map((s) => `<button class="${s === r.stance ? "warm" : "ghost"}" data-stance512="${s}">${s}</button>`).join("")}</div>` +
          `<div class="row"><button class="ghost" data-split512="0.3">Her share 30%</button><button class="ghost" data-split512="0.5">50%</button><button class="ghost" data-split512="0.7">70%</button></div>` +
          `<div class="row"><button class="cool" data-work512="1">Ask her to feed and train</button><button class="ghost" data-card512="1">The kin card</button></div>` +
          `<div class="row" style="display:block"><span class="mu">She reports: ${r.last || "nothing yet today."}</span></div>`
        : `<div class="row"><span class="mu">She is still out on the road. Follow the call.</span></div>`),
  );
  const body = typeof document !== "undefined" ? document.getElementById("panelBody") : null;
  if (!body) return null;
  body.querySelectorAll("[data-stance512]").forEach((b) => {
    b.onclick = () => {
      r.stance = b.dataset.stance512;
      persist();
      const line = r.stance === "STRICT" ? HER.lines.stanceStrict : r.stance === "CARELESS" ? HER.lines.stanceCareless : HER.lines.stanceBalanced;
      r.last = line;
      speak(line);
      toast(line);
      panel();
    };
  });
  body.querySelectorAll("[data-split512]").forEach((b) => {
    b.onclick = () => {
      r.split = Number(b.dataset.split512) || 0.5;
      persist();
      r.last = HER.lines.split + " " + Math.round(r.split * 100) + "% of the day.";
      panel();
    };
  });
  const work = body.querySelector('[data-work512="1"]');
  if (work)
    work.onclick = () => {
      const res = care(1);
      toast(res.ok ? res.line : "Not now: " + res.why);
      panel();
    };
  const c = body.querySelector('[data-card512="1"]');
  if (c) c.onclick = () => card();
  return { stance: r.stance, split: r.split, actions: r.actions, cap: cap(), coins: coins() | 0, pantry: pantry(), last: r.last };
}

/* ---- chapter one: the call off the road --------------------------------- */
export function mission() {
  const r = data();
  const w = W();
  if (!r || !w) return { ok: false, why: "no save" };
  if (r.joined) return { ok: false, why: "she already lives at the ranch", joined: true };
  const A = (() => {
    try {
      return window.__A510 || null;
    } catch {
      return null;
    }
  })();
  if (!A || !A.liveBout) return { ok: false, why: "the fight is not ready" };
  show(
    `<h2>A CALL OFF THE ROAD</h2>` +
      `<div class="row" style="display:block"><span class="mu">A woman's voice, low and steady, from the grass past the stones: two wild kin have her cornered. Her look is moss green and pale linen, and a lime leaf hangs at her throat.</span></div>` +
      `<div class="row"><button class="warm" data-mission512="go">Go to her</button></div>`,
  );
  const body = typeof document !== "undefined" ? document.getElementById("panelBody") : null;
  const go = body && body.querySelector('[data-mission512="go"]');
  if (go)
    go.onclick = async () => {
      go.disabled = true;
      go.textContent = "The fight is on\u2026";
      /* the fight runs on the open world, so the panel must be shut first */
      try { base().closePanel(); } catch {}
      await new Promise((res) => setTimeout(res, 350));
      r.mission = "fighting";
      persist();
      /* two wild kin that exist in this build, common ones so the fight is fair */
      const known = Object.keys((W() && W().kin) || {});
      const want = ["stone-boar", "ash-weasel", "glass-frog", "moss-hare"];
      const pick = want.filter((k) => known.indexOf(k) >= 0);
      const foes = [
        { species: pick[0] || known[0] || "moss-hare", level: 6 },
        { species: pick[1] || known[1] || known[0] || "moss-hare", level: 6 },
      ];
      /* the bout engine that settles the guild jobs settles this fight too */
      let wonAll = true;
      let bouts = [];
      for (let i = 0; i < foes.length; i++) {
        let b = null;
        try {
          b = A.simulateBout ? A.simulateBout({ mine: true }, foes[i], 8300 + i) : null;
        } catch (e) {
          b = null;
        }
        if (!b || b.winner !== "mine") {
          wonAll = false;
          bouts.push({ foe: foes[i], winner: b ? b.winner : "no bout" });
          break;
        }
        bouts.push({ foe: foes[i], winner: b.winner, seconds: b.seconds || null });
      }
      r.mission = wonAll ? "done" : "failed";
      r.bout = bouts;
      if (wonAll) {
        r.joined = true;
        r.last = HER.lines.joins;
        speak(HER.lines.joins);
        placeHer(true);
        card();
      } else {
        toast("She is still cornered. Try again when your kin is stronger.");
      }
      persist();
      return { won: wonAll };
    };
  return { ok: true, prompt: "Go to her", foes: 2 };
}

function wheres() {
  const g = base();
  const p = g && g.player && g.player.pos ? g.player.pos : { x: 0, z: 0 };
  return { x: p.x + 4, z: p.z - 4 };
}

/* ---- the loop: the call, her figure, her one line ---------------------- */
let said = false;
let tickAt = 0;

function tick(now) {
  const r = data();
  if (!r) return;
  const g = base();
  if (r.joined) placeHer(false);
  placeRanchKin(false);
  if (!r.joined && !said && distTo(ROAD_CALL) < 6 && g && g.phase === "explore") {
    said = true;
    toast("A call off the road.");
    r.last = HER.lines.meet;
    mission();
  }
  if (r.joined && distTo({ x: yard().x + HER_SPOT.x, z: yard().z + HER_SPOT.z }) < 4.2) {
    if (now - tickAt > 4000) {
      tickAt = now;
      toast(HER.name + ": " + (r.last || HER.lines.meet));
    }
  }
  /* she works only while you are at the ranch, at her own pace */
  if (r.joined && r.kin && atRanch() && now - tickAt > 8000) {
    tickAt = now;
    const res = care(1);
    if (res.ok) speak(res.line);
  }
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  data();
  if (!THREE()) {
    import("three")
      .then((m) => {
        window.__THREE512 = m;
        placeHer(false);
        placeRanchKin(false);
      })
      .catch(() => {});
  }
  const iv = setInterval(() => {
    try {
      tick(performance.now());
    } catch {}
  }, 1200);
  setTimeout(() => clearInterval(iv), 60 * 60 * 1000);
  try {
    window.addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const k = String(e.key).toLowerCase();
      if (k === "t") {
        const c = canOffer();
        if (c.ok || c.frac) offer();
      }
      if (k === "h") {
        const r = data();
        if (r && r.joined) card();
      }
    });
  } catch {}
  window.__R512 = {
    boot,
    HER,
    STANCES,
    offer,
    canOffer,
    oddsFor,
    tame,
    care,
    card,
    panel,
    mission,
    heading,
    pantry,
    split: (v) => {
      const r = data();
      if (!r) return null;
      r.split = Math.min(1, Math.max(0.1, Number(v) || 0.5));
      persist();
      return r.split;
    },
    stance: (v) => {
      const r = data();
      if (!r) return null;
      const s = String(v || "").toUpperCase();
      if (STANCES.indexOf(s) >= 0) r.stance = s;
      persist();
      return r.stance;
    },
    state: () => {
      const r = data();
      const d = W() && W().save;
      return {
        joined: r.joined,
        stance: r.stance,
        split: r.split,
        actions: r.actions,
        cap: cap(),
        garden: r.garden,
        last: r.last,
        mission: r.mission,
        kin: r.kin,
        heading: heading(),
        coins: coins() | 0,
        pantry: pantry(),
        day: d ? Number(d.age) || 0 : 0,
        atRanch: atRanch(),
        roster: d && d.roster ? d.roster.length : 0,
      };
    },
  };
  return true;
}

export default { boot, offer, tame, care, card, panel, mission, state: () => (typeof window !== "undefined" && window.__R512 ? window.__R512.state() : null) };
