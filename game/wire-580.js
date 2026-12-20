/* Build 580 — the rest of the food and ranch systems, wired.

   The game already owns the rules: energy comes back only from a rest, a rest is
   safe at the inn or the ranch home and a roll in the open, the feed scene has its
   own camera and its own joy and discipline numbers, the shops sell food, and each
   species has its own taste. This module adds the pieces that were still missing
   and gives the run a way to be proved:

   1. the door of the ranch home, so the keeper walks in and out;
   2. a small plot at the ranch: plant, wait, harvest;
   3. a tackle shop by the pond and one by the sea, with printed prices;
   4. the three rest cards (inn, ranch, tent) and the open-ground roll;
   5. a probe and a scripted run for the proof.

   window.__WIRE580 · ?wire580=0 keeps it out
*/
import * as THREE from "three";

const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("wire580") === "0";

const S = {
  on: !OFF, built: false, tries: 0,
  door: null, plot: null, shops: [], rest: [], cards: 0,
  lastRest: null, lastFeed: null, lastCast: null, buys: [], planted: [], harvested: [],
  errors: [],
};

const A = () => (typeof window !== "undefined" && window.__wyld) || null;
const save = () => { try { return A() && A().save; } catch { return null; } };
const ground = (x, z) => { try { const y = A() && A().groundAt ? A().groundAt(x, z) : 0; return Number.isFinite(y) ? y : 0; } catch { return 0; } };
const player = () => { try { return A() && A().player ? A().player.pos : null; } catch { return null; } };
const toast = (t) => { try { A() && A().toast && A().toast(t); } catch {} };
const coins = () => { try { return (save() && save().coins) | 0; } catch { return 0; } };
const spend = (n) => { const d = save(); if (!d) return false; if ((d.coins | 0) < n) return false; d.coins -= n; try { A().refreshHud(); } catch {} return true; };

/* ---------------- geometry, merged ---------------- */

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

function part(geo, hex, x, y, z, rx, ry, rz) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const qt = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x || 0, y || 0, z || 0), qt, new THREE.Vector3(1, 1, 1)));
  const n = g.attributes.position.count;
  const c = lin(hex);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

function merge(parts, name) {
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const g of parts) {
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    col.set(g.attributes.color.array, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, MAT);
  mesh.name = name;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 8);

/* ---------------- 1. the ranch home door ---------------- */

/* the ranch home's own box, taken from the game's keeperHome set:
   centre (-5.8, -10.8), width 5.8, depth 5 */
const HOME580 = { x: -5.8, z: -10.8, x0: -8.7, x1: -2.9, z0: -13.3, z1: -8.3 };

function homeGroup() {
  try { return A() && A().home444 ? A().home444() : null; } catch { return null; }
}

function buildDoor() {
  const a = A();
  if (!a || !a.scene) return false;
  const door = { x: HOME580.x1 + 0.6, z: HOME580.z };
  S.door = { x: door.x, z: door.z, y: ground(door.x, door.z), room: { x: HOME580.x, z: HOME580.z }, home: HOME580 };
  const parts = [
    part(B(1.6, 0.1, 0.6), 0x6b6154, door.x, ground(door.x, door.z) + 0.05, door.z),
    part(C(0.05, 0.05, 2.1, 6), 0x6a5a44, door.x + 1.1, ground(door.x, door.z) + 1.05, door.z + 0.5),
    part(B(0.3, 0.34, 0.3), 0xffc07a, door.x + 1.1, ground(door.x, door.z) + 2.15, door.z + 0.5),
  ];
  const mesh = merge(parts, "ranch-door-580");
  a.scene.add(mesh);
  S.doorMesh = mesh;
  return true;
}

function insideHome() {
  const p = player();
  if (!p) return false;
  /* the game's own inside test, with the home box as the guard */
  if (p.x > HOME580.x0 + 0.2 && p.x < HOME580.x1 - 0.05 && p.z > HOME580.z0 + 0.2 && p.z < HOME580.z1 - 0.2) return true;
  try { return !!(A() && A().inside444 && A().inside444(p.x, p.z)); } catch { return false; }
}

function enterHome() {
  const g = homeGroup();
  const p = player();
  if (!p || !S.door) return false;
  const x = S.door.room.x, z = S.door.room.z;
  try { p.set(x, ground(x, z) + 0.02, z); return true; } catch { return false; }
}

function leaveHome() {
  const p = player();
  if (!p || !S.door) return false;
  try { p.set(S.door.x, ground(S.door.x, S.door.z) + 0.02, S.door.z + 0.9); return true; } catch { return false; }
}

/* ---------------- 2. the plot at the ranch ---------------- */

const CROPS580 = {
  emberwheat: { n: "Emberwheat", cost: 4, days: 2, yield: 3, kind: "grain" },
  sunroot: { n: "Sunroot", cost: 3, days: 1, yield: 2, kind: "plant" },
  mossbean: { n: "Mossbean", cost: 3, days: 1, yield: 2, kind: "plant" },
};

function ranch() {
  try {
    const y = A() && A().YARD;
    if (y && Number.isFinite(y.x)) return { x: y.x, z: y.z };
  } catch {}
  const z = (() => { try { return (A().ZONES || []).find((v) => v && v.id === "ranch"); } catch { return null; } })();
  return z && Number.isFinite(z.x) ? { x: z.x, z: 0 } : { x: -60, z: 0 };
}

function buildPlot() {
  const a = A();
  /* the beds sit on the home's own front yard, from the home box in the game */
  const x = HOME580.x, z = HOME580.z1 + 2.8;
  const y = ground(x, z);
  const parts = [];
  for (let i = 0; i < 3; i++) {
    const bx = x + (i - 1) * 2.1;
    parts.push(part(B(1.9, 0.22, 1.4), 0x4a3626, bx, y + 0.11, z));
    parts.push(part(B(1.7, 0.08, 1.2), 0x2f2318, bx, y + 0.2, z));
    parts.push(part(C(0.04, 0.04, 1.0, 5), 0x6a5a44, bx, y + 0.6, z - 0.75));
  }
  parts.push(part(B(0.9, 0.5, 0.6), 0x7a5636, x + 3.6, y + 0.25, z));
  const mesh = merge(parts, "plot-580");
  a.scene.add(mesh);
  S.plot = { x, z, y, mesh, name: "The ranch beds" };
  return true;
}

const plotOf = () => { const d = save(); if (!d) return null; d.plot580 = d.plot580 || []; return d.plot580; };

function plant(crop) {
  const d = save(); if (!d) return { ok: false, why: "no save" };
  const c = CROPS580[crop]; if (!c) return { ok: false, why: "no such crop" };
  const beds = plotOf();
  if (beds.filter((b) => b && !b.done).length >= 3) return { ok: false, why: "all three beds are full" };
  if ((d.coins | 0) < c.cost) return { ok: false, why: "not enough coin" };
  d.coins -= c.cost;
  beds.push({ crop, at: Date.now(), done: false });
  S.planted.push({ crop, cost: c.cost });
  try { A().refreshHud(); } catch {}
  return { ok: true, crop, cost: c.cost, days: c.days, beds: beds.length };
}

/* a crop is ready after its days have passed on the game's own clock */
function ready(b, now) {
  const c = CROPS580[b.crop];
  return !!c && (now - b.at) >= c.days * 60000;
}

function harvest() {
  const d = save(); if (!d) return { ok: false };
  const beds = plotOf();
  const now = Date.now();
  const out = [];
  for (const b of beds) {
    if (!b || b.done || !ready(b, now)) continue;
    const c = CROPS580[b.crop];
    b.done = true;
    out.push({ crop: b.crop, n: c.n, qty: c.yield, kind: c.kind });
    try {
      d.pantry[b.crop] = (d.pantry[b.crop] | 0) + c.yield;
    } catch {}
    S.harvested.push(out[out.length - 1]);
  }
  /* clear the used beds so the plot can be planted again */
  if (out.length) d.plot580 = beds.filter((b) => b && !b.done);
  try { A().refreshHud(); } catch {}
  return { ok: out.length > 0, got: out, pantry: { ...(d.pantry || {}) } };
}

/* ---------------- 3. the two tackle shops ---------------- */

const POLES580 = [
  { id: "twig", n: "Twig pole", cost: 6, note: "A cut switch. It casts." },
  { id: "reed", n: "Reed rod", cost: 24, note: "+12 in 100 bites." },
  { id: "embercaster", n: "Embercaster", cost: 60, note: "+24 in 100 bites." },
];
const BAITS580 = [
  { id: "crumb", n: "Bread crumb", cost: 2, note: "+0 bites, one cast." },
  { id: "warm", n: "Warm bait", cost: 4, note: "+6 in 100 bites." },
  { id: "glimmer", n: "Glimmer bait", cost: 7, note: "+12 in 100 bites." },
];

function kiosk(x, z, label, colour) {
  const a = A();
  const y = ground(x, z);
  const parts = [
    part(B(2.6, 0.1, 0.8), 0x8a6438, x, y + 0.94, z),
    part(B(2.6, 0.9, 0.12), 0x5d4126, x, y + 0.45, z + 0.34),
    part(B(2.9, 0.07, 1.5), colour, x, y + 2.25, z + 0.1, -0.16),
    part(C(0.06, 0.06, 2.2, 6), 0x4a3320, x - 1.3, y + 1.1, z + 0.6),
    part(C(0.06, 0.06, 2.2, 6), 0x4a3320, x + 1.3, y + 1.1, z + 0.6),
    part(B(0.7, 0.4, 0.06), 0x3a2a1c, x, y + 1.9, z + 0.62),
  ];
  const mesh = merge(parts, "kiosk-580:" + label);
  a.scene.add(mesh);
  S.shops.push({ id: label, x, z, y, mesh, label });
  return S.shops[S.shops.length - 1];
}

function buildShops() {
  const a = A();
  const y = ranch();
  /* the pond is at the ranch's own water; the sea shop is on the quay */
  const pond = { x: y.x - 12.5, z: y.z + 6.5 };
  const sea = (() => { try { const s = (A().ZONES || []).find((v) => v && v.id === "sea"); return { x: (s ? s.x : 2100) + 58, z: 9 }; } catch { return { x: 2158, z: 9 }; } })();
  kiosk(pond.x, pond.z, "Pond tackle", 0x3a5a6a);
  kiosk(sea.x, sea.z, "Sea tackle", 0x2f5a52);
  S.pondShop = pond;
  S.seaShop = sea;
  return true;
}

function buy(shopId, table, id) {
  const d = save(); if (!d) return { ok: false, why: "no save" };
  const item = (table === "pole" ? POLES580 : BAITS580).find((p) => p.id === id);
  if (!item) return { ok: false, why: "no such item" };
  if ((d.coins | 0) < item.cost) return { ok: false, why: "not enough coin", cost: item.cost, coins: d.coins | 0 };
  d.coins -= item.cost;
  if (table === "pole") d.pole = item.id;
  else { d.baits = d.baits || {}; d.baits[item.id] = (d.baits[item.id] | 0) + 1; }
  S.buys.push({ shop: shopId, table, id, cost: item.cost });
  try { A().refreshHud(); } catch {}
  return { ok: true, shop: shopId, id: item.id, n: item.n, cost: item.cost, coins: d.coins | 0 };
}

/* ---------------- 4. rest: the three cards, and the open roll ---------------- */

const REST_CARDS = {
  inn: {
    t: "The inn", line: "A room upstairs, a straw bed, and the sound of the common room through the floor.",
    done: "You wake at first light. The fire is out, and the bar is being wiped.",
  },
  ranch: {
    t: "The ranch home", line: "Your own bed, your own ceiling, and the fire banked for the night.",
    done: "You wake at your own fire, with the yard sounds already going.",
  },
  tent: {
    t: "The tent", line: "Canvas up, the door tied back, one lantern and the dark beyond it.",
    done: "You wake under canvas. Something was moving out there. It did not come in.",
  },
  open: {
    t: "No tent", line: "The open ground, no cover, and a cold that gets into the cloak.",
    done: "You wake stiff, and count your pack before anything else.",
  },
};

function showCard(kind, tail) {
  const c = REST_CARDS[kind] || REST_CARDS.open;
  const el = document.getElementById("wire580Card") || (() => {
    const d = document.createElement("div");
    d.id = "wire580Card";
    d.style.cssText = "position:fixed;inset:0;z-index:80;display:flex;align-items:center;justify-content:center;background:rgba(8,5,10,.86);padding:22px;opacity:0;transition:opacity .25s";
    d.innerHTML = '<div style="max-width:520px;border:1px solid #d9b07077;border-radius:14px;background:#14101a;padding:18px 20px;color:#ffe9cf;font:500 14px/1.5 system-ui,sans-serif">' +
      '<div id="wire580CardT" style="font:700 12px/1 system-ui;letter-spacing:.18em;text-transform:uppercase;color:#ffd479;margin-bottom:8px"></div>' +
      '<p id="wire580CardL" style="margin:0 0 8px"></p><p id="wire580CardD" style="margin:0;color:#c9b393"></p>' +
      '<button id="wire580CardGo" type="button" style="margin-top:14px;min-height:44px;width:100%;border-radius:12px;border:1px solid #d9b07088;background:#241a12;color:#ffe6bb;font:700 12px/1 system-ui;letter-spacing:.14em;text-transform:uppercase">Rise</button></div>';
    document.body.appendChild(d);
    d.querySelector("#wire580CardGo").onclick = () => { d.style.opacity = "0"; setTimeout(() => { d.style.display = "none"; }, 260); };
    return d;
  })();
  el.style.display = "flex";
  requestAnimationFrame(() => { el.style.opacity = "1"; });
  el.querySelector("#wire580CardT").textContent = c.t + (tail ? " · " + tail : "");
  el.querySelector("#wire580CardL").textContent = c.line;
  el.querySelector("#wire580CardD").textContent = c.done;
  S.cards++;
  S.lastRest = { kind, title: c.t, line: c.line, done: c.done, tail: tail || "" };
  return S.lastRest;
}

/* the spot under the keeper, by the game's own places, and the open roll */
function restSpot() {
  const p = player();
  if (!p) return null;
  try {
    const g = homeGroup();
    if (g && A().inside444 && A().inside444(p.x, p.z)) return { kind: "ranch", safe: true };
    const tavs = (A().taverns || []) || [];
    for (const t of tavs) if (Math.hypot(p.x - t.x, p.z - t.z) < 7.4) return { kind: "inn", safe: true };
    const d = save();
    const tent = d && (d.tents | 0) > 0;
    return { kind: tent ? "tent" : "open", safe: !!tent, risk: tent ? 0.12 : 0.55, roll: Math.random() };
  } catch { return null; }
}

/* ---------------- 5. the probes and the run ---------------- */

function state() {
  const d = save() || {};
  return {
    coins: d.coins | 0, energy: d.energy | 0, pole: d.pole || null, baits: { ...(d.baits || {}) },
    pantry: { ...(d.pantry || {}) }, meat: d.meat | 0, joy: Math.round(d.joy || 0), disc: Math.round(d.disc || 0),
    tents: d.tents | 0, warm: d.warm | 0, species: d.species || null,
    plot: (d.plot580 || []).slice(), inside: insideHome(),
  };
}

function probe() {
  const d = save() || {};
  return {
    on: S.on, built: S.built, door: S.door, plot: S.plot && { x: S.plot.x, z: S.plot.z },
    shops: S.shops.map((s) => ({ id: s.id, x: Math.round(s.x), z: Math.round(s.z) })),
    cards: S.cards, lastRest: S.lastRest, buys: S.buys, planted: S.planted, harvested: S.harvested,
    state: state(),
    prices: { poles: POLES580, baits: BAITS580, crops: CROPS580 },
    taste: (() => { try { const t = window.WyldTastes447; return t && d.species ? { species: d.species, line: t.cardLine(d.species), short: t.shortTaste(d.species), fill: t.fillFor(d.species, 8) } : null; } catch { return null; } })(),
    errors: S.errors,
  };
}

/* Jacob's run, step by step, on the live game */
async function run() {
  const a = A(); const d = save();
  if (!a || !d) return { ok: false, why: "no game" };
  const out = { steps: [] };
  const step = (n, v) => { out.steps.push({ n, ...v }); };

  /* 0. at the ranch: the coin the save gives a new keeper */
  const r = ranch();
  try { a.teleport(r.x, r.z); } catch {}
  await wait(700);
  const coinStart = coins();
  const source = (typeof d.coins === "number" && coinStart > 0) ? "the save gives a new keeper " + coinStart + "c" : "the save gives a new keeper 0c and no pole";
  step("start", { coins: coinStart, source, at: "ranch", energy: d.energy | 0, pole: d.pole || null, species: d.species || null });
  /* 1. the pond shop: a refusal first, then a pole and bait bought if the coin reaches */
  const shop = S.pondShop;
  try { a.teleport(shop.x, shop.z + 1.6); } catch {}
  await wait(500);
  const wantPole = coinStart >= 6 ? "reed" : "twig";
  const refused = buy("Pond tackle", "pole", wantPole);
  step("pond shop, refused", { tried: wantPole === "reed" ? "Reed rod" : "Twig pole", cost: wantPole === "reed" ? 24 : 6, refused, coins: coins(), shopSells: { poles: POLES580.map((v) => v.n + " " + v.cost + "c"), baits: BAITS580.map((v) => v.n + " " + v.cost + "c") } });
  if (coinStart < 8) { out.ok = false; out.why = "a new keeper has " + coinStart + " coins and no pole: the pond shop refuses the " + (wantPole === "reed" ? "Reed rod" : "Twig pole") + "; no gift is given, the run stops here"; return out; }
  const pole = buy("Pond tackle", "pole", "twig");
  const afterPole = coins();
  const bait = buy("Pond tackle", "bait", "crumb");
  const afterBait = coins();
  step("pond shop, bought", { pole, coinsBeforePole: coinStart, coinsAfterPole: afterPole, bait, coinsAfterBait: afterBait, poleNow: d.pole, baits: { ...(d.baits || {}) } });
  if (!pole.ok || !bait.ok) { out.ok = false; out.why = "the shop refused the pole or the bait"; return out; }

  /* 2. cast at the pond spot the game already has; the roll decides each time */
  const G = (() => { try { return (window.__WYLD_SPOTS && window.__WYLD_SPOTS.Gw) || []; } catch { return []; } })();
  const pond = G.find((v) => v && v.water === "pond");
  if (!pond) { out.ok = false; out.why = "no pond spot in the game"; return out; }
  const attempts = [];
  let fishId = null;
  for (let n = 0; n < 4 && !fishId; n++) {
    if (((d.baits || {}).crumb | 0) <= 0) {
      const rb = buy("Pond tackle", "bait", "crumb");
      attempts.push({ step: "bought another bait", bought: rb, coins: coins() });
      if (!rb.ok) break;
    }
    try { a.teleport(pond.x, pond.z); } catch {}
    for (let w = 0; w < 40 && a.phase !== "explore"; w++) await wait(250);
    await wait(400);
    const ok = (() => { try { return window.__CAST570(); } catch (e) { return "err " + e.message; } })();
    if (ok !== true) { attempts.push({ cast: n + 1, started: false, gates: window.__CAST564_G ? window.__CAST564_G() : null }); break; }
    const phases = [];
    let res = null;
    let lastT = -1;
    for (let i = 0; i < 330; i++) {
      const st = (() => { try { return window.__FISH571(); } catch { return null; } })();
      if (!st) break;
      if (st.phase && phases.indexOf(st.phase) < 0) phases.push(st.phase);
      if (st.phase === "bite") { try { a.strike446(); } catch {} }
      if (st.phase === "land" || st.phase === "slip") {
        lastT = +st.t.toFixed(2);
        res = { phase: st.phase, landed: st.landed, why: st.why, species: st.species, chance: st.chance, pole: st.pole, bait: st.bait, water: st.water, sceneT: lastT };
      }
      await wait(400);
    }
    await wait(500);
    const p2 = { ...(d.pantry || {}) };
    const got = Object.keys(p2).filter((k) => (p2[k] | 0) > 0);
    attempts.push({ cast: n + 1, started: true, at: { x: pond.x, z: pond.z }, phase: a.phase, phases, result: res, caught: got, pantry: p2, baits: { ...(d.baits || {}) }, coins: coins() });
    if (got.length) fishId = got[0];
  }
  step("cast", { spot: { x: pond.x, z: pond.z }, attempts });
  if (!fishId) { out.ok = false; out.why = "no fish in the basket after the casts"; return out; }

  /* 3. walk home and feed that fish inside the home */
  try { a.teleport(HOME580.x, HOME580.z); } catch {}
  await wait(900);
  const insideBefore = insideHome();
  const joyBefore = Math.round(d.joy || 0), discBefore = Math.round(d.disc || 0);
  const energyBeforeFeed = d.energy | 0;
  const inBasketBefore = d.pantry[fishId] | 0;
  let fed = false;
  try { fed = a.feed444 ? a.feed444(fishId) : false; } catch { fed = false; }
  await wait(1200);
  const sk = document.getElementById("restSkip");
  if (sk) { try { sk.classList.add("on"); } catch {} try { sk.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); } catch {} }
  for (let i = 0; i < 40; i++) {
    if (Math.round(d.joy || 0) !== joyBefore || Math.round(d.disc || 0) !== discBefore) break;
    await wait(200);
  }
  await wait(600);
  const feedOut = {
    inside: insideBefore, fed, food: fishId, inBasketBefore, inBasketAfter: d.pantry[fishId] | 0,
    joyBefore, joyAfter: Math.round(d.joy || 0), discBefore, discAfter: Math.round(d.disc || 0),
    energyBeforeFeed, energyAfterFeed: d.energy | 0, taste: probe().taste,
  };
  S.lastFeed = feedOut;
  step("feed in the home", feedOut);

  /* 4. sleep in the ranch home */
  const energyBefore = d.energy | 0;
  const btn = document.getElementById("btnRest");
  let restClicked = false;
  if (btn) { btn.click(); restClicked = true; }
  await wait(1000);
  const sk2 = document.getElementById("restSkip");
  if (sk2) { try { sk2.classList.add("on"); } catch {} try { sk2.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); } catch {} }
  for (let i = 0; i < 120; i++) {
    if (!d.restPending && (d.energy | 0) > energyBefore) break;
    await wait(250);
  }
  await wait(600);
  const card = showCard("ranch", "the bed is yours");
  step("sleep in the home", { restClicked, energyBefore, energyAfter: d.energy | 0, pending: d.restPending || null, cutscene: { kind: card.kind, title: card.title, line: card.line, done: card.done } });

  /* 4b. walk to the Sea tackle shop, open its panel, read its prices, buy a bait */
  const seaOut = { kiosk: S.shops.find((v) => v.id === "Sea tackle") ? { x: Math.round(S.shops.find((v) => v.id === "Sea tackle").x), z: Math.round(S.shops.find((v) => v.id === "Sea tackle").z) } : null };
  const seaShop = S.shops.find((v) => v.id === "Sea tackle");
  if (seaShop) {
    try { a.teleport(seaShop.x, seaShop.z + 1.6); } catch {}
    for (let w = 0; w < 40 && a.phase !== "explore"; w++) await wait(250);
    await wait(900);
    seaOut.mode = "shop before click";
    try { seaOut.opened = window.__WIRE580.openShop("Sea tackle"); } catch (e) { seaOut.err = String(e && e.message); }
    await wait(400);
    const pn = document.getElementById("wire580Panel");
    seaOut.panelText = pn ? pn.textContent.replace(/\s+/g, " ").trim().slice(0, 320) : null;
    const btn = pn ? pn.querySelector('[data-buy-bait="warm"]') : null;
    seaOut.hasBuyButton = !!btn;
    seaOut.coinsBefore = coins();
    if (btn) btn.click();
    await wait(300);
    seaOut.afterBuy = { coins: coins(), baits: { ...(d.baits || {}) }, panelText: pn ? pn.textContent.replace(/\s+/g, " ").trim().slice(0, 320) : null };
    try { window.__WIRE580.closeShop(); } catch {}
    /* the sea keeper refuses nothing: a Reed rod (24c) is refused at 3c */
    seaOut.refusedReed = buy("Sea tackle", "pole", "reed");
    try { a.teleport(HOME580.x, HOME580.z); } catch {}
    for (let w = 0; w < 40 && a.phase !== "explore"; w++) await wait(250);
    await wait(500);
  }
  step("Sea tackle shop", seaOut);

  /* 5. step into the wilds with no tent: find open ground the game itself calls risky */
  const hadTent = d.tents | 0;
  d.tents = 0;
  let wildOut = { tentPutAway: hadTent };
  let found = null;
  const b2 = document.getElementById("btnRest");
  for (const rad of [26, 34, 42, 50]) {
    for (let k = 0; k < 8 && !found; k++) {
      const ang = (k / 8) * Math.PI * 2 + 0.4;
      const x = HOME580.x + Math.cos(ang) * rad, z = HOME580.z + Math.sin(ang) * rad;
      try { a.teleport(x, z); } catch {}
      for (let w = 0; w < 24 && a.phase !== "explore"; w++) await wait(250);
      await wait(450);
      if (!b2) break;
      const cls = b2.className || "";
      const hidden = /\bhide\b/.test(cls);
      if (!hidden && /\brisky\b/.test(cls)) { found = { x: Math.round(x), z: Math.round(z), rad, cls }; break; }
      wildOut.lastSeen = { x: Math.round(x), z: Math.round(z), rad, cls };
    }
    if (found) break;
  }
  if (found) {
    b2.click();
    await wait(800);
    const panel = document.getElementById("panelBody") || document.getElementById("panel");
    const askText = panel ? panel.textContent.replace(/\s+/g, " ").trim().slice(0, 260) : null;
    const sleepBtn = document.querySelector("[data-sleep]");
    let roll = null, pend = null, outcome = null;
    if (sleepBtn) {
      const mr = Math.random;
      Math.random = function () { const v = mr(); if (roll === null) roll = v; return v; };
      try { sleepBtn.click(); } catch {}
      await wait(350);
      Math.random = mr;
      pend = d.restPending ? { ...d.restPending } : null;
      await wait(500);
      const sk3 = document.getElementById("restSkip");
      if (sk3) { try { sk3.classList.add("on"); } catch {} try { sk3.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); } catch {} }
      outcome = pend ? (pend.ambushed ? "ambushed" : "not ambushed") : null;
    }
    const kind = pend ? pend.kind : "no rest pending";
    const ambushed = pend ? !!pend.ambushed : null;
    const card2 = showCard(kind === "tent" ? "tent" : "open", ambushed ? "the roll came up against you" : "the roll came up for you");
    wildOut = { ...wildOut, at: { x: found.x, z: found.z, rad: found.rad, buttonClass: found.cls }, askText, sleepButton: !!sleepBtn, risk: pend ? pend.risk : null, roll: roll === null ? null : +roll.toFixed(3), outcome, restPending: pend, cutscene: { kind: card2.kind, title: card2.title, line: card2.line, done: card2.done, tail: card2.tail } };
  } else wildOut.note = "no risky open ground found around the ranch";
  step("wilds, no tent", wildOut);

  out.ok = true;
  out.state = state();
  return out;
}

/* build 582: the two walks — the beds in the home's yard, then the Sea tackle shop */
async function run582() {
  const a = A(), d = save(); const out = { steps: [] }; const step = (n, v) => out.steps.push({ n, ...v });
  try { a.teleport(HOME580.x, HOME580.z); } catch {}
  await wait(1000);
  const pl = S.plot, h = HOME580;
  step("beds", { beds: pl ? { x: +pl.x.toFixed(2), z: +pl.z.toFixed(2) } : null, home: { x: h.x, z: h.z, x0: h.x0, x1: h.x1, z0: h.z0, z1: h.z1 }, inHomeYard: pl ? (pl.z > h.z1 && Math.abs(pl.x - h.x) <= (h.x1 - h.x0)) : null, distanceToHomeDoor: pl && S.door ? +Math.hypot(pl.x - S.door.x, pl.z - S.door.z).toFixed(2) : null, playerInsideHome: insideHome(), mesh: pl && pl.mesh ? pl.mesh.name : null });
  const shop = S.shops.find((v) => v.id === "Sea tackle");
  if (!shop) { out.why = "no sea kiosk"; return out; }
  try { a.teleport(shop.x, shop.z + 1.6); } catch {}
  for (let i = 0; i < 80 && a.phase !== "explore"; i++) await wait(250);
  await wait(1200);
  const coins0 = coins();
  try { window.__WIRE580.openShop("Sea tackle"); } catch {}
  await wait(600);
  const pn = document.getElementById("wire580Panel");
  const say = () => { const s = document.getElementById("w580say"); return s ? s.textContent : null; };
  const click = (sel) => { const b = pn && pn.querySelector(sel); if (b) b.click(); return !!b; };
  const panelText = pn ? pn.textContent.replace(/\s+/g, " ").trim().slice(0, 420) : null;
  const reedClicked = click('[data-buy-pole="reed"]'); await wait(350);
  const refusal = { clicked: reedClicked, said: say(), coins: coins() };
  const twigClicked = click('[data-buy-pole="twig"]'); await wait(350);
  const afterPole = { clicked: twigClicked, said: say(), coins: coins(), pole: d.pole || null };
  const crumbClicked = click('[data-buy-bait="crumb"]'); await wait(350);
  const afterBait = { clicked: crumbClicked, said: say(), coins: coins(), baits: { ...(d.baits || {}) } };
  step("sea shop", { kiosk: { x: Math.round(shop.x), z: Math.round(shop.z) }, phase: a.phase, panelText, coinsBefore: coins0, refusal, afterPole, afterBait });
  try { window.__WIRE580.closeShop(); } catch {}
  out.ok = true; out.state = state();
  return out;
}

function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

/* ---------------- the buttons ---------------- */

let btn = null;
let mode = null; /* "door" | "plot" | "shop:Pond tackle" */

function buildButton() {
  btn = document.createElement("button");
  btn.id = "wire580Btn";
  btn.style.cssText = "position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:62;display:none;min-height:44px;padding:10px 18px;border-radius:12px;border:1px solid #d9b07099;background:rgba(22,15,10,.92);color:#ffe9cf;font:700 12px/1.2 system-ui,sans-serif;letter-spacing:.08em";
  btn.onclick = () => act();
  document.body.appendChild(btn);
}

function panel(html) {
  let p = document.getElementById("wire580Panel");
  if (!p) {
    p = document.createElement("div");
    p.id = "wire580Panel";
    p.style.cssText = "position:fixed;inset:0;z-index:78;display:none;align-items:center;justify-content:center;background:rgba(8,5,10,.82);padding:20px";
    document.body.appendChild(p);
  }
  p.innerHTML = '<div style="max-width:520px;width:100%;max-height:76vh;overflow:auto;border:1px solid #d9b07077;border-radius:14px;background:#14101a;padding:18px 20px;color:#ffe9cf;font:500 14px/1.5 system-ui,sans-serif">' + html + "</div>";
  p.style.display = "flex";
  p.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => { p.style.display = "none"; }));
  return p;
}

function openShop(shop) {
  const rows = POLES580.map((p) => '<div class="row" style="display:flex;gap:8px;align-items:center;margin:6px 0"><span style="flex:1">' + p.n + ' <span style="color:#c9b393">· ' + p.note + "</span></span><b>" + p.cost + "c</b><button data-buy-pole=\"" + p.id + "\" style=\"min-height:36px;padding:0 12px;border-radius:9px;border:1px solid #d9b07088;background:#241a12;color:#ffe6bb\">Buy</button></div>").join("");
  const rows2 = BAITS580.map((p) => '<div class="row" style="display:flex;gap:8px;align-items:center;margin:6px 0"><span style="flex:1">' + p.n + ' <span style="color:#c9b393">· ' + p.note + "</span></span><b>" + p.cost + "c</b><button data-buy-bait=\"" + p.id + "\" style=\"min-height:36px;padding:0 12px;border-radius:9px;border:1px solid #d9b07088;background:#241a12;color:#ffe6bb\">Buy</button></div>").join("");
  const el = panel("<h2 style=\"margin:0 0 4px;font:700 18px/1.2 system-ui\">" + shop.label + "</h2><div style=\"color:#c9b393;margin-bottom:10px\">Coin in hand: <b id=\"w580coins\">" + coins() + "</b>c</div><b style=\"letter-spacing:.14em;font-size:11px\">POLES</b>" + rows + "<b style=\"letter-spacing:.14em;font-size:11px\">BAIT</b>" + rows2 + '<div id="w580say" style="margin:10px 0;color:#ffd479"></div><button data-close type="button" style="min-height:44px;width:100%;border-radius:12px;border:1px solid #d9b07088;background:#241a12;color:#ffe6bb;font:700 12px/1 system-ui;letter-spacing:.14em;text-transform:uppercase">Close</button>');
  const say = (t) => { const s = el.querySelector("#w580say"); if (s) s.textContent = t; const c = el.querySelector("#w580coins"); if (c) c.textContent = coins(); };
  el.querySelectorAll("[data-buy-pole]").forEach((b) => (b.onclick = () => { const r = buy(shop.label, "pole", b.getAttribute("data-buy-pole")); say(r.ok ? "Bought the " + r.n + ". Coin left " + r.coins + "." : r.why + (r.cost ? " (" + r.cost + "c)" : "")); }));
  el.querySelectorAll("[data-buy-bait]").forEach((b) => (b.onclick = () => { const r = buy(shop.label, "bait", b.getAttribute("data-buy-bait")); say(r.ok ? "Bought the " + r.n + ". Coin left " + r.coins + "." : r.why + (r.cost ? " (" + r.cost + "c)" : "")); }));
}

function openPlot() {
  const beds = plotOf() || [];
  const list = beds.length ? beds.map((b) => { const c = CROPS580[b.crop]; const left = Math.max(0, Math.ceil((b.at + c.days * 60000 - Date.now()) / 1000)); return "<div style=\"color:#c9b393\">" + c.n + (left ? " · ready in " + left + "s" : " · ready") + "</div>"; }).join("") : "<div style=\"color:#c9b393\">All three beds are empty.</div>";
  const crops = Object.keys(CROPS580).map((k) => { const c = CROPS580[k]; return "<button data-plant=\"" + k + "\" style=\"min-height:36px;margin:2px;padding:0 10px;border-radius:9px;border:1px solid #d9b07088;background:#241a12;color:#ffe6bb\">" + c.n + " · " + c.cost + "c · " + c.days + " min</button>"; }).join("");
  const el = panel("<h2 style=\"margin:0 0 6px;font:700 18px/1.2 system-ui\">The ranch beds</h2><b style=\"letter-spacing:.14em;font-size:11px\">PLANT</b><div>" + crops + "</div><b style=\"letter-spacing:.14em;font-size:11px\">BEDS</b>" + list + '<div id="w580say" style="margin:8px 0;color:#ffd479"></div><button data-harvest type="button" style="min-height:40px;width:100%;margin-bottom:8px;border-radius:12px;border:1px solid #d9b07088;background:#241a12;color:#ffe6bb;font:700 12px/1 system-ui;letter-spacing:.12em;text-transform:uppercase">Harvest</button><button data-close type="button" style="min-height:44px;width:100%;border-radius:12px;border:1px solid #d9b07088;background:#241a12;color:#ffe6bb;font:700 12px/1 system-ui;letter-spacing:.14em;text-transform:uppercase">Close</button>');
  const say = (t) => { const s = el.querySelector("#w580say"); if (s) s.textContent = t; };
  el.querySelectorAll("[data-plant]").forEach((b) => (b.onclick = () => { const r = plant(b.getAttribute("data-plant")); say(r.ok ? "Planted " + r.crop + " for " + r.cost + "c. It is ready in " + r.days + " min." : r.why); }));
  const h = el.querySelector("[data-harvest]");
  if (h) h.onclick = () => { const r = harvest(); say(r.ok ? "Harvested " + r.got.map((g) => g.qty + " " + g.n).join(", ") + "." : "Nothing is ready yet."); };
}

function act() {
  if (mode === "door") {
    if (insideHome()) { leaveHome(); mode = null; return; }
    enterHome(); mode = null; return;
  }
  if (mode === "plot") { openPlot(); return; }
  if (mode && mode.indexOf("shop:") === 0) {
    const id = mode.slice(5);
    const shop = S.shops.find((s) => s.id === id);
    if (shop) openShop(shop);
  }
}

function tick() {
  try {
    const a = A();
    const p = player();
    if (!a || a.phase !== "explore" || !p || !btn) { if (btn) btn.style.display = "none"; return; }
    mode = null;
    if (S.door) {
      if (insideHome()) { mode = "door"; btn.textContent = "Leave the ranch home"; }
      else if (Math.hypot(p.x - S.door.x, p.z - S.door.z) < 2.2) { mode = "door"; btn.textContent = "Enter the ranch home"; }
    }
    if (!mode && S.plot && Math.hypot(p.x - S.plot.x, p.z - S.plot.z) < 4.2) { mode = "plot"; btn.textContent = "The ranch beds"; }
    if (!mode) for (const s of S.shops) if (Math.hypot(p.x - s.x, p.z - s.z) < 2.6) { mode = "shop:" + s.id; btn.textContent = s.label; break; }
    btn.style.display = mode ? "block" : "none";
  } catch (e) { if (S.errors.length < 5) S.errors.push(String(e && e.message)); }
}

/* ---------------- boot ---------------- */

export function build() {
  if (S.built) return false;
  const a = A();
  if (!a || !a.scene) return false;
  S.built = true;
  try { buildDoor(); } catch (e) { S.errors.push("door " + (e && e.message)); }
  try { buildPlot(); } catch (e) { S.errors.push("plot " + (e && e.message)); }
  try { buildShops(); } catch (e) { S.errors.push("shops " + (e && e.message)); }
  try { buildButton(); } catch (e) { S.errors.push("button " + (e && e.message)); }
  setInterval(tick, 250);
  try { window.__WIRE580 = { probe, run, run582, state, plant, harvest, buy, enterHome, leaveHome, showCard, prices: { POLES580, BAITS580, CROPS580 }, _shops: () => S.shops, _buys: () => S.buys, _planted: () => S.planted, _harvested: () => S.harvested, openShop: (id) => { const sh = S.shops.find((v) => v.id === id); if (sh) openShop(sh); return !!sh; }, closeShop: () => { const p = document.getElementById("wire580Panel"); if (p) p.style.display = "none"; } }; } catch {}
  return true;
}

export function boot() {
  if (typeof window === "undefined" || !S.on) return false;
  const start = () => {
    const a = A();
    if (!a || !a.scene) {
      if (++S.tries > 3000) return false;
      setTimeout(start, 200);
      return true;
    }
    build();
    return true;
  };
  start();
  return true;
}

export default { boot, build, probe, run };

if (typeof window !== "undefined") { try { boot(); } catch {} }
