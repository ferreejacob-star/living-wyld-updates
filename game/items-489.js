/* Build 489 — the item pictures go into the game that already exists.

   Jacob's rule: no new menu. So this module does not build a screen. It puts a
   small picture beside the name the game already prints. The pack, the stall
   stock, the tackle shop, the fishing HUD and the feeding panel all print item
   names as text, one name to a row; this adds a thumbnail at the start of that
   row, cut from the painted sheet. Nothing else about the row changes.

   Where the names come from: the game's own tables, imported here — `FOODS` from
   food-econ-445 (twenty foods, the exact names the pack and the stalls use) and
   `stockFor` from fishing-446 (three poles, three baits). The names are never
   written twice: if a name changes there, the picture follows the name, or stops
   matching and does not show.

   The sheets are cut in CSS by fraction. The fish and tackle sheets are single
   rows of six, so their cells are hand-set; the eight-item sheets are four across
   and two down. Sheets I could not look at in the last build use a plain grid and
   may need a nudge of a few percent.

   Cost: the pictures are DOM. They add no draw calls and no triangles.
*/

import { FOODS } from "./food-econ-445.js?v=508";
import { stockFor } from "./fishing-446.js?v=508";

const V = "?v=508";
const P = (n) => "./art/489/" + n + ".jpg" + V;

export const SHEETS = {
  pondFish: P("pond-fish"),
  seaFish: P("sea-fish"),
  raw: P("raw-foods"),
  cooked: P("cooked-crops"),
  tackle: P("tackle"),
  treats: P("kin-treats"),
  gathering: P("gathering-tools"),
  workshop: P("workshop-tools"),
  ranchTools: P("ranch-tools"),
  travel: P("travel-gear"),
  carts: P("caravan-carts"),
  markers: P("road-markers"),
  tack: P("kin-tack"),
  boat: P("boat"),
  caves: P("cave-mouths"),
  ruins: P("ruins-set"),
  signs: P("shop-signs"),
};

/* a rect of a sheet: [x, y, w, h] as fractions of the whole picture */
const row6 = (i, y = 0.10, h = 0.72) => {
  const centers = [0.10, 0.31, 0.47, 0.62, 0.76, 0.89];
  const w = 0.19;
  return [Math.max(0, centers[i] - w / 2), y, w, h];
};
const grid = (i, cols, rows, pad = 0.02) => {
  const c = i % cols;
  const r = Math.floor(i / cols);
  const w = 1 / cols;
  const h = 1 / rows;
  return [c * w + pad, r * h + pad, w - pad * 2, h - pad * 2];
};

/* the cells that are hand-set, because the sheet is a row and not a grid */
export const CELL = {
  pond: [0, 1, 2, 3, 4, 5].map((i) => row6(i)),
  sea: [0, 1, 2, 3, 4, 5].map((i) => row6(i)),
  tackle: [
    [0.09, 0.10, 0.15, 0.80],
    [0.22, 0.08, 0.15, 0.84],
    [0.37, 0.10, 0.15, 0.80],
    [0.46, 0.55, 0.14, 0.42],
    [0.60, 0.45, 0.19, 0.52],
    [0.79, 0.43, 0.19, 0.55],
  ],
  raw: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => grid(i, 4, 2, 0.03)),
  cooked: [0, 1, 2, 3, 4, 5, 6, 7].map((i) => grid(i, 4, 2, 0.03)),
  treats: [0, 1, 2, 3, 4, 5].map((i) => grid(i, 3, 2, 0.04)),
  gathering: [0, 1, 2, 3, 4, 5].map((i) => grid(i, 3, 2, 0.04)),
  workshop: [0, 1, 2, 3, 4, 5].map((i) => grid(i, 3, 2, 0.04)),
  ranchTools: [0, 1, 2, 3, 4, 5].map((i) => grid(i, 3, 2, 0.04)),
  travel: [0, 1, 2, 3, 4, 5].map((i) => grid(i, 3, 2, 0.04)),
  carts: [0, 1, 2].map((i) => grid(i, 3, 1, 0.03)),
  markers: [0, 1, 2, 3].map((i) => grid(i, 2, 2, 0.05)),
  caves: [0, 1, 2, 3].map((i) => grid(i, 2, 2, 0.05)),
  ruins: [0, 1, 2, 3, 4, 5].map((i) => grid(i, 3, 2, 0.04)),
  signs: [0, 1, 2, 3, 4, 5].map((i) => grid(i, 3, 2, 0.04)),
  tack: [[0, 0, 1, 1]],
  boat: [[0, 0, 1, 1]],
};

/* the picture of a food, by the id the game already uses */
export const FOOD_PICTURE = {
  mudcarp: ["pondFish", "pond", 0],
  silverEel: ["pondFish", "pond", 1],
  moonbream: ["pondFish", "pond", 4],
  saltfin: ["seaFish", "sea", 0],
  tideBass: ["seaFish", "sea", 1],
  tideshell: ["seaFish", "sea", 4],
  meat: ["raw", "raw", 0],
  dried: ["cooked", "cooked", 0],
  stew: ["cooked", "cooked", 1],
  emberwheat: ["cooked", "cooked", 2],
  bread: ["cooked", "cooked", 3],
  mossnut: ["cooked", "cooked", 4],
  jam: ["cooked", "cooked", 5],
  emberberry: ["raw", "raw", 2],
  frostpear: ["raw", "raw", 2],
  duskcap: ["raw", "raw", 3],
  sunroot: ["raw", "raw", 4],
  mossbean: ["raw", "raw", 5],
  ironroot: ["raw", "raw", 5],
  honeycomb: ["raw", "raw", 6],
};

/* the picture of a pole or a bait, by the id the tackle shop uses */
export const TACKLE_PICTURE = { twig: 0, reed: 1, embercaster: 2, crumb: 3, warm: 4, glimmer: 5 };

/* the other sets of the build, kept as data. Each one shows beside a name when the
   game prints that name; none of them invents a screen. */
export const OTHER_NAMES = {
  treats: ["Kin treat", "Ember treat", "Frost treat", "Tide treat", "Moss treat", "Dusk treat"],
  gathering: ["Axe", "Pickaxe", "Sickle", "Hoe", "Trowel", "Basket"],
  workshop: ["Hammer", "Tongs", "Chisel", "Saw", "Whetstone", "Calipers"],
  ranchTools: ["Bucket", "Brush", "Scoop", "Rope", "Shears", "Bell"],
  travel: ["Lantern", "Tent", "Pack", "Compass", "Map", "Climbing rope"],
  carts: ["Caravan cart", "Trade cart", "Ranch cart"],
  markers: ["Signpost", "Rune waystone", "Shrine post", "Stone gate"],
  tack: ["Kin saddle", "Kin harness", "Kin bridle", "Kin pack"],
  boat: ["Boat", "Skiff"],
  caves: ["Cave mouth", "Mine mouth", "Burrow", "Sinkhole"],
  ruins: ["Ruin stone", "Broken arch", "Fallen column", "Ruined wall", "Old plinth", "Cracked step"],
  signs: ["Shop sign", "Post sign", "Chalkboard", "Banner", "Bell", "Lamp"],
};

const state = { on: true, made: 0, rows: 0, last: "", seen: [], sheets: 0, byArea: {} };

function q() {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
}

function cut(url, [x, y, w, h]) {
  const sx = 100 / w;
  const sy = 100 / h;
  const px = w >= 1 ? 0 : (x / (1 - w)) * 100;
  const py = h >= 1 ? 0 : (y / (1 - h)) * 100;
  return "background-image:url(" + url + ");background-size:" + sx + "% " + sy + "%;background-position:" + px + "% " + py + "%;background-repeat:no-repeat";
}

/* every name the module knows, to its picture */
export const ICONS = (() => {
  const out = {};
  for (const [id, [sheet, cells, i]] of Object.entries(FOOD_PICTURE)) {
    const f = FOODS[id];
    if (!f) continue;
    out[f.n.toLowerCase()] = { id, name: f.n, kind: f.kind, sheet, css: cut(SHEETS[sheet], CELL[cells][i]) };
  }
  for (const water of ["pond", "sea"]) {
    const stock = stockFor(water);
    for (const p of stock.poles) out[p.n.toLowerCase()] = { id: p.id, name: p.n, kind: "pole", sheet: "tackle", css: cut(SHEETS.tackle, CELL.tackle[TACKLE_PICTURE[p.id]]) };
    for (const b of stock.baits) out[b.n.toLowerCase()] = { id: b.id, name: b.n, kind: "bait", sheet: "tackle", css: cut(SHEETS.tackle, CELL.tackle[TACKLE_PICTURE[b.id]]) };
  }
  for (const [set, names] of Object.entries(OTHER_NAMES)) {
    names.forEach((name, i) => {
      const cells = CELL[set];
      if (!cells || !cells[i]) return;
      out[name.toLowerCase()] = { id: set + "-" + i, name, kind: set, sheet: set, css: cut(SHEETS[set], cells[i]) };
    });
  }
  return out;
})();

export function cssFor(name) {
  const hit = ICONS[String(name || "").trim().toLowerCase()];
  return hit ? hit.css : "";
}

/* the CSS for the thumbnail itself */
export function style() {
  if (document.getElementById("items489Style")) return false;
  const s = document.createElement("style");
  s.id = "items489Style";
  s.textContent = `
.wi489 { display: inline-block; width: 24px; height: 24px; flex: none; border-radius: 6px;
  margin-right: 7px; vertical-align: -7px; border: 1px solid #ffffff26; background-color: #1a1224;
  background-size: cover; box-shadow: 0 1px 3px #0007; }
.wi489.big { width: 34px; height: 34px; vertical-align: -10px; }
/* a row that holds a picture lines up on it */
#panelBody .wi489 { pointer-events: none; }
`;
  document.head.appendChild(s);
  return true;
}

/* put the picture at the start of the row the name sits in */
export function decorate(root, area) {
  if (!root || !state.on) return 0;
  let made = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const hits = [];
  while (walker.nextNode()) {
    const t = walker.currentNode;
    const text = String(t.nodeValue || "").trim();
    if (text.length < 3 || text.length > 42) continue;
    const hit = ICONS[text.toLowerCase()] || ICONS[text.replace(/\s*[x×]\s*\d+$/i, "").toLowerCase()];
    if (!hit) continue;
    const host = t.parentElement;
    if (!host || host.querySelector(":scope > .wi489")) continue;
    /* alone in its element, so the picture cannot land inside a sentence */
    const hostText = String(host.textContent || "").trim();
    if (!(hostText === text || new RegExp("^" + text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*[×x]\\s*\\d+$", "i").test(hostText))) continue;
    hits.push({ t, hit });
  }
  for (const { t, hit } of hits) {
    const span = document.createElement("span");
    span.className = "wi489";
    span.setAttribute("aria-hidden", "true");
    span.dataset.item = hit.id;
    span.style.cssText = hit.css;
    try {
      t.parentNode.insertBefore(span, t);
      made++;
      state.seen.push(hit.kind);
      state.byArea[area || "other"] = (state.byArea[area || "other"] || 0) + 1;
    } catch {}
  }
  state.made += made;
  state.rows++;
  return made;
}

/* watch the three places that print an item name: the panel, the fishing HUD and
   the toast line */
export function watch() {
  style();
  const areas = [
    ["#panelBody", "panel"],
    ["#panel", "panel"],
    ["#upBody", "pack"],
    ["#upNow", "pack"],
    ["#panelSheet", "pack"],
    ["#panelSheetList", "pack"],
    ["#mcSlots", "pack"],
    ["#fishHud", "fishing"],
    ["#toast", "toast"],
  ];
  for (const [sel, area] of areas) {
    const el = document.querySelector(sel);
    if (!el) continue;
    const mo = new MutationObserver(() => decorate(el, area));
    mo.observe(el, { childList: true, subtree: true, characterData: true });
    decorate(el, area);
  }
  /* wherever the pack is built, it is rebuilt when it opens. The body is watched
     as well, with a strict rule: only a short text that is exactly an item name,
     sitting alone in its own element, takes a picture. That way the picture can
     never land in the middle of a sentence. */
  const mo = new MutationObserver(() => decorate(document.body, "body"));
  mo.observe(document.body, { childList: true, subtree: true });
  setInterval(() => {
    for (const [sel, area] of areas) {
      const e = document.querySelector(sel);
      if (e) decorate(e, area);
    }
    decorate(document.body, "body");
  }, 900);
  return true;
}

export function probe() {
  return {
    on: state.on,
    icons: Object.keys(ICONS).length,
    foods: Object.keys(FOOD_PICTURE).length,
    tackle: Object.keys(TACKLE_PICTURE).length,
    made: state.made,
    rows: state.rows,
    byArea: state.byArea,
    kinds: [...new Set(state.seen)],
    sheets: Object.keys(SHEETS).length,
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  state.on = q().get("items489") !== "0";
  if (!state.on) return false;
  const start = () => watch();
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
  try {
    window.__WYLD_ITEMS489 = { probe, decorate, ICONS, cssFor, SHEETS, CELL, FOOD_PICTURE, TACKLE_PICTURE, OTHER_NAMES };
  } catch {}
  return true;
}

export default { boot, probe, decorate, ICONS, cssFor, SHEETS };
