/* Build 514 — the ranch pond that takes fish.

   The pond at the ranch starts with one stocked species and upgrades twice:

     tier 1   one species slot
     tier 2   two species slots
     tier 3   three species slots

   A slot takes a fish you caught at the big pond or the sea and carried home.
   A species is slotted like a piece of gear, and its small picture is drawn on
   the pond panel. Upgrades need keeper level, coins, and one rarer specimen from
   the wild. A stocked species breeds in the pond, so the pond never empties, and
   fishing at home draws only from the stocked list. Home fish are slower and
   never cost bait.

   Save, additive: save.pond514 = { tier, slots: [slug|null], stock: {slug: n},
   lastFish, caught, day, breeds }
*/

import { FOODS } from "./food-econ-445.js?v=508";

const WYLD = () => (typeof window !== "undefined" && window.__wyld && window.__wyld.w510) || null;
const GAME = () => (typeof window !== "undefined" && window.__wyld) || null;

/* the fish a slot may take: the pond and the sea stock of the food table */
export const SPECIES = Object.keys(FOODS)
  .filter((k) => FOODS[k] && FOODS[k].kind === "fish")
  .map((k) => ({ id: k, n: FOODS[k].n, fill: FOODS[k].fill, price: FOODS[k].price, where: FOODS[k].where, rare: FOODS[k].price >= 12 }));

const BY_ID = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

/* the two upgrades: level, coins, and a rarer specimen carried home */
export const UPGRADES = {
  2: { level: 6, coins: 120, needs: "moonbream", label: "a Moonbream, caught at the big pond" },
  3: { level: 12, coins: 320, needs: "tideBass", label: "a Tide bass, from the sea" },
};

const POND_SPOT = { x: 5.4, z: 2.2 }; /* beside the ranch, clear of the meadow */
const SLOW = 2.4; /* a home fish takes 2.4 times as long as a wild one */
const BREED_CAP = 3;
const BREED_PER_DAY = 1;

function save() {
  const w = WYLD();
  const d = w && w.save;
  if (!d) return null;
  if (!d.pond514 || typeof d.pond514 !== "object") {
    d.pond514 = { tier: 1, slots: [null], stock: {}, lastFish: null, caught: 0, day: 0, breeds: 0 };
  }
  const p = d.pond514;
  p.tier = Math.min(3, Math.max(1, p.tier | 0));
  p.slots = Array.isArray(p.slots) ? p.slots.slice(0, 3) : [];
  while (p.slots.length < p.tier) p.slots.push(null);
  p.stock = p.stock && typeof p.stock === "object" ? p.stock : {};
  return p;
}

function persist() {
  const w = WYLD();
  try {
    if (w && w.persist) w.persist();
  } catch {}
}

function toast(t) {
  const w = WYLD();
  try {
    if (w && w.toast) w.toast(t);
  } catch {}
}

function show(html) {
  const w = WYLD();
  try {
    if (w && w.show) w.show(html);
  } catch {}
}

/* ---- the small picture of a fish --------------------------------------- */
const PICS = {};
function pic(slug) {
  if (PICS[slug]) return PICS[slug];
  const sp = BY_ID[slug] || { n: slug, fill: 8 };
  const colour = ["#7fb3c8", "#9fd0a8", "#e0a26a", "#c88fd0", "#d0c08f"][Math.abs(hash(slug)) % 5];
  try {
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 40;
    const g = cv.getContext("2d");
    g.clearRect(0, 0, 64, 40);
    g.fillStyle = "rgba(20,30,36,0.85)";
    g.beginPath();
    g.ellipse(30, 20, 18, 10, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = colour;
    g.beginPath();
    g.ellipse(30, 20, 17, 9, 0, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(47, 20);
    g.lineTo(60, 10);
    g.lineTo(60, 30);
    g.closePath();
    g.fill();
    g.fillStyle = "#0d1418";
    g.beginPath();
    g.arc(22, 17, 2.2, 0, Math.PI * 2);
    g.fill();
    /* a darker back stripe, so the five species read apart */
    g.strokeStyle = "rgba(0,0,0,0.35)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(16, 16);
    g.quadraticCurveTo(30, 10, 44, 16);
    g.stroke();
    PICS[slug] = cv.toDataURL("image/png");
  } catch {
    PICS[slug] = "";
  }
  return PICS[slug];
}
function hash(s) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/* ---- what the pond holds ----------------------------------------------- */
function stocked() {
  const p = save();
  if (!p) return [];
  return p.slots.filter(Boolean).map((slug) => ({ slug, n: (BY_ID[slug] || {}).n || slug, count: p.stock[slug] | 0 }));
}

function carry() {
  /* fish you are carrying: the pantry stock of every fish kind */
  const w = WYLD();
  const d = w && w.save;
  if (!d) return [];
  const out = [];
  for (const sp of SPECIES) {
    const n = (d.pantry && d.pantry[sp.id]) | 0;
    if (n > 0) out.push({ ...sp, count: n });
  }
  return out;
}

export function slot(index, slug) {
  const p = save();
  if (!p) return { ok: false, why: "no save" };
  const i = Math.max(0, Math.min(p.tier - 1, index | 0));
  const sp = BY_ID[slug];
  if (!sp) return { ok: false, why: "that is not a fish this pond knows" };
  const w = WYLD();
  const d = w && w.save;
  if (!d || !((d.pantry && d.pantry[slug]) > 0)) return { ok: false, why: "you are not carrying a " + sp.n };
  if (p.slots.indexOf(slug) >= 0) return { ok: false, why: sp.n + " is already stocked" };
  d.pantry[slug] = Math.max(0, (d.pantry[slug] | 0) - 1);
  p.slots[i] = slug;
  p.stock[slug] = Math.max(1, p.stock[slug] | 0); /* a stocked species starts with one */
  persist();
  return { ok: true, index: i, species: sp.n, slots: p.slots, stock: p.stock };
}

export function upgrade() {
  const p = save();
  const w = WYLD();
  const d = w && w.save;
  if (!p || !d) return { ok: false, why: "no save" };
  const next = p.tier + 1;
  const u = UPGRADES[next];
  if (!u) return { ok: false, why: "the pond is at its third tier already" };
  const flaws = [];
  if ((d.level | 0) < u.level) flaws.push("keeper level " + u.level);
  if ((d.coins | 0) < u.coins) flaws.push(u.coins + " coins");
  if (!((d.pantry && d.pantry[u.needs]) > 0)) flaws.push(u.label);
  if (flaws.length) return { ok: false, why: "needs " + flaws.join(", ") };
  d.coins = (d.coins | 0) - u.coins;
  d.pantry[u.needs] = Math.max(0, (d.pantry[u.needs] | 0) - 1);
  p.tier = next;
  p.slots.push(null);
  persist();
  return { ok: true, tier: next, slots: p.slots, coins: d.coins | 0 };
}

/* a stocked species breeds in the pond, so it never empties */
export function breed() {
  const p = save();
  const w = WYLD();
  const d = w && w.save;
  if (!p || !d) return null;
  const day = Math.floor(Number(d.age) || 0);
  if (p.day === day) return { ok: true, already: true, day };
  p.day = day;
  const grew = [];
  for (const slug of p.slots.filter(Boolean)) {
    const now = Math.max(1, p.stock[slug] | 0);
    if (now < BREED_CAP) {
      p.stock[slug] = Math.min(BREED_CAP, now + BREED_PER_DAY);
      grew.push({ slug, from: now, to: p.stock[slug] });
      p.breeds = (p.breeds | 0) + 1;
    }
  }
  persist();
  return { ok: true, day, grew, stock: p.stock };
}

/* fishing at home: only the stocked list, slower, and no bait */
export function fish(opts) {
  const p = save();
  const w = WYLD();
  const d = w && w.save;
  if (!p || !d) return { ok: false, why: "no save" };
  breed();
  const list = stocked();
  if (!list.length) return { ok: false, why: "the pond holds no species yet \u2014 slot a fish you carried home" };
  const o = opts || {};
  const ticks = o.ticks || 1;
  const waitSeconds = +((8 * SLOW) / Math.max(1, ticks)).toFixed(2);
  const pick = list[Math.floor(Math.random() * list.length)];
  if (!(p.stock[pick.slug] > 0)) p.stock[pick.slug] = 1;
  p.stock[pick.slug] = Math.max(1, (p.stock[pick.slug] | 0) - 1); /* it never empties */
  d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  d.pantry[pick.slug] = (d.pantry[pick.slug] | 0) + 1;
  p.lastFish = pick.slug;
  p.caught = (p.caught | 0) + 1;
  persist();
  return { ok: true, species: pick.slug, n: pick.n, seconds: waitSeconds, bait: 0, from: "the ranch pond", pantry: d.pantry[pick.slug] | 0, stock: p.stock };
}

/* ---- the panel, with the pictures -------------------------------------- */
export function panel() {
  const p = save();
  if (!p) return null;
  const d = WYLD().save;
  const carryList = carry();
  const rows = [];
  for (let i = 0; i < p.tier; i++) {
    const slug = p.slots[i];
    const sp = slug ? BY_ID[slug] : null;
    rows.push(
      `<div class="row" style="display:flex;align-items:center;gap:8px">` +
        (sp ? `<img src="${pic(slug)}" width="48" height="30" alt="${sp.n}">` : `<span style="display:inline-block;width:48px;height:30px;border:1px dashed #8d7a63;border-radius:6px"></span>`) +
        `<b style="flex:1">${sp ? sp.n : "an empty slot"}</b>` +
        `<span class="mu">${sp ? "stock " + (p.stock[slug] | 0) + " \xB7 breeds" : "slot " + (i + 1)}</span></div>`,
    );
  }
  const addable = carryList
    .filter((f) => p.slots.indexOf(f.id) < 0)
    .map(
      (f) =>
        `<div class="row" style="display:flex;align-items:center;gap:8px"><img src="${pic(f.id)}" width="48" height="30" alt="${f.n}"><span style="flex:1"><b>${f.n}</b> <span class="mu">\xD7${f.count}</span></span><button class="cool" data-slot="${f.id}">Slot it</button></div>`,
    )
    .join("");
  const u = UPGRADES[p.tier + 1];
  show(
    `<h2>THE RANCH POND</h2>` +
      `<div class="row" style="display:block"><span class="mu">Tier ${p.tier} \xB7 ${p.tier} species may be stocked \xB7 home fish come slower and never cost bait</span></div>` +
      rows.join("") +
      `<div class="row" style="display:block"><span class="mu">In the pantry, ready to slot</span></div>` +
      (addable || `<div class="row"><span class="mu">No fish in the pantry. Catch one at the big pond or the sea and carry it home.</span></div>`) +
      `<div class="row" style="display:block"><span class="mu">${
        u ? `Tier ${p.tier + 1} needs keeper level ${u.level}, ${u.coins} coins and ${u.label}` : "The pond is at its third tier."
      }</span></div>` +
      `<div class="row"><button class="ghost" data-pond="up">Upgrade the pond</button><button class="warm" data-pond="fish">Fish at home</button><button class="ghost" data-pond="close">Close</button></div>`,
  );
  const body = document.getElementById("panelBody");
  if (body) {
    body.querySelectorAll("[data-slot]").forEach((b) => {
      b.onclick = () => {
        const r = slot(p.slots.indexOf(null), b.dataset.slot);
        toast(r.ok ? r.species + " is stocked" : "Not now: " + r.why);
        panel();
      };
    });
    const up = body.querySelector('[data-pond="up"]');
    if (up)
      up.onclick = () => {
        const r = upgrade();
        toast(r.ok ? "The pond is tier " + r.tier : "Not yet: " + r.why);
        panel();
      };
    const fi = body.querySelector('[data-pond="fish"]');
    if (fi)
      fi.onclick = () => {
        const r = fish();
        toast(r.ok ? "A " + r.n + " from the pond, in " + r.seconds + " s" : r.why);
        panel();
      };
    const cl = body.querySelector('[data-pond="close"]');
    if (cl)
      cl.onclick = () => {
        try {
          GAME().w510.closePanel();
        } catch {}
      };
  }
  return state();
}

export function state() {
  const p = save();
  const w = WYLD();
  const d = w && w.save;
  if (!p) return null;
  return {
    tier: p.tier,
    slots: p.slots.slice(),
    stocked: stocked(),
    stock: { ...p.stock },
    caught: p.caught | 0,
    lastFish: p.lastFish,
    breeds: p.breeds | 0,
    slow: SLOW,
    bait: 0,
    coins: d ? d.coins | 0 : 0,
    level: d ? d.level | 0 : 0,
    next: UPGRADES[p.tier + 1] || null,
  };
}

export function probe() {
  return { spot: POND_SPOT, species: SPECIES.map((s) => s.id), upgrades: UPGRADES, state: state() };
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  save();
  window.__P514 = { boot, panel, slot, upgrade, breed, fish, state, probe, SPECIES, UPGRADES };
  return true;
}

export default { boot, panel, slot, upgrade, fish, state };
