/* Build 492 — the fix build. No new art.

   Six things a player meets are put right here, and none of them is a new picture:

     1. the dialogue frame is sized to the panel and the middle is solid, so the
        heading is whole and the words are readable;
     2. the twelve slot icons reach the pack rows, the shop rows and the tackle
        shop, one in the right row;
     3. the nest is not covered by the quest card, and an egg starts the hatch;
     4. the tackle button opens the tackle shop, with the counter, a pole and a bait;
     5. the title words are small enough to read, the hint line is visible, and
        nothing sits on "BUILD 490";
     6. pressing New shows the waiting line at once instead of a dark screen.

   Everything is a page element or a rule. No mesh, no texture, no extra draw call.
*/

import { ROOMS } from "./art-488.js?v=508";
import { ICONS } from "./items-489.js?v=508";

const V = "?v=508";
const state = { on: true, icons: 0, nestOpens: 0, eggs: 0, hatchTries: 0, tackle: 0, panelFrames: 0, sawSprite: 0 };
try {
  state.on = new URLSearchParams(location.search).get("fix492") !== "0";
} catch {}

const el = (tag, id, cls) => {
  const e = document.createElement(tag);
  if (id) e.id = id;
  if (cls) e.className = cls;
  return e;
};
const q = (s) => document.querySelector(s);

/* ---------------- the stylesheet ---------------- */
function style() {
  if (document.getElementById("fix492Style")) return false;
  const s = el("style", "fix492Style");
  s.textContent = `
/* 1. the dialogue frame: sized to the panel, with a solid page behind the words */
#panel {
  background-image: url('./art/490/frame-dialogue.png${V}'), linear-gradient(180deg, #2b1d13, #1c130c) !important;
  background-size: 100% 100%, 100% 100% !important;
  background-position: center, center !important;
  background-repeat: no-repeat, no-repeat !important;
  background-color: #20160e !important;
  border: 0 !important;
  padding: 26px 30px 24px 34px !important;
  max-height: min(84vh, 620px) !important;
  overflow: hidden !important;
  box-shadow: 0 18px 44px #000a !important;
}
#panelBody { max-height: calc(84vh - 96px); overflow-y: auto; padding-right: 6px; }
#panelBody h2, #panel h2 { margin: 2px 0 8px !important; line-height: 1.12; }
#panelClose { position: absolute !important; right: 16px !important; top: 12px !important; z-index: 3; }

/* 2. the slot icons, beside the name of the row */
.wi490 { display: inline-block; width: 26px; height: 26px; flex: none; margin-right: 7px; vertical-align: -7px;
  background-size: contain; background-position: center; background-repeat: no-repeat; }

/* 3. the nest sits above everything, and the quest card gives way when it is near */
#artNest { z-index: 78 !important; }
#artNest.on { display: block !important; }
#storyCard.yield492 { opacity: 0 !important; pointer-events: none !important; transition: opacity .18s ease; }

/* 4. the tackle counter: a pole and a bait on the wood */
#tackleCounter492 { position: fixed; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); transform: translateX(-50%);
  z-index: 64; display: none; gap: 14px; align-items: flex-end; padding: 12px 18px;
  border-radius: 16px; background: #14100cd9; border: 1px solid #ffcf7a4d; box-shadow: 0 12px 30px #000a; }
#tackleCounter492.on { display: flex; }
#tackleCounter492 figure { margin: 0; text-align: center; color: #ffe9cf; font: 700 10px/1.3 system-ui, sans-serif; letter-spacing: .1em; text-transform: uppercase; }
#tackleCounter492 i { display: block; width: 54px; height: 54px; margin: 0 auto 4px; border-radius: 12px;
  background: #2a2017; background-size: contain; background-position: center; background-repeat: no-repeat; }

/* 5. the title: words small enough to read, the hint line visible, nothing overlapping */
#title .row { display: flex !important; flex-wrap: wrap !important; gap: 10px !important; align-items: center !important; }
#title .row button, #title button#btnStart, #title button#btnContinue, #title button#btnMemory {
  font-size: clamp(12px, 1.7vw, 16px) !important; line-height: 1.2 !important; letter-spacing: .06em !important;
  padding: 9px 16px !important; min-height: 0 !important; width: auto !important; height: auto !important;
  font-weight: 700 !important; text-transform: uppercase; }
#title p, #title .hint, #titleLede { opacity: .95 !important; color: #f4e4cf !important;
  text-shadow: 0 1px 6px #000d, 0 0 18px #0009 !important; font-size: clamp(11px, 1.35vw, 14px) !important; }
#titleBuild { opacity: .8 !important; }
#titleCredits { font-size: 10px !important; opacity: .78 !important; }

/* 6. the wait after New: the line shows at once */
#load.early492 { display: block !important; opacity: 1 !important; }
`;
  document.head.appendChild(s);
  return true;
}

/* ---------------- 2. the slot icons, in the right row ---------------- */
const NAME_TO_ICON = (() => {
  const out = new Map();
  const kindIcon = { fish: "fish", meat: "meat", grain: "treat", plant: "herb", sweet: "berries", pole: "pole", bait: "worm" };
  try {
    for (const name of Object.keys(ICONS)) {
      const hit = ICONS[name];
      const icon = kindIcon[hit && hit.kind];
      if (icon) out.set(String(name).toLowerCase(), icon);
    }
  } catch {}
  /* the plain words the pack uses, in case the table names them differently */
  const extra = {
    fish: "fish", "red meat": "meat", "red berries": "berries", "green herb": "herb", worm: "worm",
    "fishing pole": "pole", "baked treat": "treat", "iron ore": "ore", "blue crystal": "crystal",
    pelt: "pelt", "speckled egg": "egg", coins: "coins",
  };
  for (const [k, v] of Object.entries(extra)) if (!out.has(k)) out.set(k, v);
  /* the word inside a longer name, so "Twig pole", "Glow worm" and "River fish"
     find their picture too */
  const word = {
    fish: "fish", trout: "fish", carp: "fish", eel: "fish", meat: "meat", steak: "meat", haunch: "meat",
    berr: "berries", berry: "berries", herb: "herb", leaf: "herb", root: "herb", worm: "worm", bait: "worm",
    pole: "pole", rod: "pole", treat: "treat", cake: "treat", bread: "treat", ore: "ore", iron: "ore",
    crystal: "crystal", shard: "crystal", pelt: "pelt", hide: "pelt", egg: "egg", coin: "coins", gold: "coins",
  };
  for (const [k, v] of Object.entries(word)) out.set("~" + k, v);
  return out;
})();

function iconFor(text) {
  const t = String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
  if (!t) return "";
  if (NAME_TO_ICON.has(t)) return NAME_TO_ICON.get(t);
  /* the longest known name that the row starts with */
  for (const [k, v] of NAME_TO_ICON) {
    if (k.startsWith("~") && t.includes(k.slice(1))) return v;
  }
  let best = "";
  let bestName = "";
  for (const name of NAME_TO_ICON.keys()) {
    if (t.startsWith(name) && name.length > bestName.length && t.length <= name.length + 24) {
      best = NAME_TO_ICON.get(name);
      bestName = name;
    }
  }
  return best;
}

function paintIcons() {
  const body = document.getElementById("panelBody");
  if (!body) return 0;
  let made = 0;
  for (const row of body.querySelectorAll("li, .row, .irow, button, div")) {
    if (row.closest(".wi490")) continue;
    if (row.querySelector(".wi490")) continue;
    if (row.children.length > 0) {
      /* a row of cells: only the cell with a plain name takes an icon */
      if ([...row.children].some((c) => c.children.length === 0 && iconFor(c.textContent))) {
        for (const cell of row.children) {
          if (cell.children.length || cell.querySelector(".wi490")) continue;
          const icon = iconFor(cell.textContent);
          if (!icon) continue;
          const span = el("span", "", "wi490");
          span.style.backgroundImage = "url(./art/490/icon-" + icon + ".png" + V + ")";
          span.dataset.slot = icon;
          cell.insertBefore(span, cell.firstChild);
          made++;
        }
      }
      continue;
    }
    const icon = iconFor(row.textContent);
    if (!icon) continue;
    const span = el("span", "", "wi490");
    span.style.backgroundImage = "url(./art/490/icon-" + icon + ".png" + V + ")";
    span.dataset.slot = icon;
    row.insertBefore(span, row.firstChild);
    made++;
  }
  state.icons = document.querySelectorAll(".wi490").length;
  return made;
}

/* ---------------- 3. the nest, and the first egg ---------------- */
function nearNest() {
  const a = window.__wyld;
  const N = window.__WYLD_ART490;
  if (!a || !a.player) return false;
  let at = N && N.NEST_AT;
  try {
    const c = window.__WYLD_HATCH && window.__WYLD_HATCH.centre && window.__WYLD_HATCH.centre();
    if (c && c.x != null) at = { x: c.x, z: c.z };
  } catch {}
  if (!at) return false;
  return Math.hypot(a.player.pos.x - at.x, a.player.pos.z - at.z) < 6;
}

/* the quest card and the opening's own egg card step aside at the nest, so the
   "Pick an egg" prompt is the only thing over the world */
function yieldStoryCard() {
  const card = document.getElementById("storyCard");
  const near = nearNest();
  if (card) {
    const on = card.classList.contains("on") || card.classList.contains("yield492");
    if (near && on) {
      card.classList.remove("on");
      card.classList.add("yield492");
      state.nestOpens++;
      try { window.__wyld && window.__wyld.closePanel && window.__wyld.closePanel(); } catch {}
    } else if (!near && card.classList.contains("yield492")) {
      card.classList.remove("yield492");
    }
  }
  const elder = document.getElementById("elderCard");
  if (elder) elder.style.display = near ? "none" : "";
  return near;
}

/* the hatch, through the game's own eggs: the hidden list in the page is the one
   the nest's egg picker stands in for, so the pick goes through it */
function hatchWith(index) {
  state.hatchTries++;
  const eggs = document.getElementById("eggs");
  const list = eggs ? [...eggs.children] : [];
  if (list.length) {
    const pick = list[index % list.length];
    if (pick) {
      const btn = pick.tagName === "BUTTON" ? pick : pick.querySelector("button") || pick;
      try {
        btn.click();
        return "the game's egg " + (index + 1);
      } catch {}
    }
  }
  /* the panel's own hatch word, if the game offers one */
  const body = document.getElementById("panelBody");
  if (body) {
    const b = [...body.querySelectorAll("button")].find((x) => /hatch|wake|choose|take/i.test(x.textContent || ""));
    if (b) {
      b.click();
      return "the panel's hatch";
    }
  }
  return "";
}

/* ---------------- 4. the tackle counter ---------------- */
let counter = null;
function tackleCounter(on) {
  if (!counter) {
    counter = el("div", "tackleCounter492");
    counter.innerHTML =
      `<figure><i></i>Pole</figure><figure><i></i>Bait</figure>`;
    document.body.appendChild(counter);
  }
  const [pole, bait] = counter.querySelectorAll("i");
  if (!pole.dataset.ready) {
    pole.style.backgroundImage = "url(./art/490/icon-pole.png" + V + ")";
    bait.style.backgroundImage = "url(./art/490/icon-worm.png" + V + ")";
    pole.dataset.ready = "1";
  }
  counter.classList.toggle("on", !!on);
  if (on) state.tackle++;
  return !!on;
}

function openTackle() {
  const R = window.__WYLD_ART488;
  const room = ROOMS.find((r) => r.id === "tackle");
  if (R && R.openRoom && room) {
    R.openRoom(room);
    tackleCounter(true);
    return true;
  }
  return false;
}

/* ---------------- 5. the title, and the wait after New ---------------- */
function titleFixes() {
  style();
  const start = document.getElementById("btnStart");
  if (start && !start.dataset.fix492) {
    start.dataset.fix492 = "1";
    start.addEventListener("click", () => {
      /* the world may take half a minute; say so from the first moment */
      const load = document.getElementById("load");
      if (load) {
        load.textContent = "WAKING THE NEST…";
        load.classList.add("early492");
        load.classList.remove("gone");
      }
      const title = document.getElementById("title");
      if (title) title.classList.add("leaving492");
    }, { capture: true });
  }
  return true;
}

/* ---------------- the loops ---------------- */
export function probe() {
  return {
    on: state.on,
    icons: document.querySelectorAll(".wi490").length,
    iconsMade: state.icons,
    nestOpens: state.nestOpens,
    hatchTries: state.hatchTries,
    tackle: state.tackle,
    counter: !!(counter && counter.classList.contains("on")),
    frame: getComputedStyle(document.getElementById("panel") || document.body).backgroundImage.includes("frame-dialogue"),
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  if (!state.on) return false;
  const start = () => {
    style();
    titleFixes();
    /* the pack, the shop rows and the tackle shop: repaint while a panel is open */
    setInterval(() => {
      paintIcons();
      yieldStoryCard();
    }, 800);
    /* the tackle button: if the cast does not start, this is the shop */
    const fish = document.getElementById("btnFish");
    if (fish && !fish.dataset.fix492) {
      fish.dataset.fix492 = "1";
      fish.addEventListener("click", () => {
        setTimeout(() => {
          const hud = document.getElementById("fishHud");
          const casting = hud && (hud.classList.contains("on") || hud.offsetParent !== null);
          const panelOn = document.getElementById("panel") && getComputedStyle(document.getElementById("panel")).display !== "none";
          if (!casting && !panelOn) openTackle();
        }, 320);
      }, true);
    }
    /* the close button also puts the counter away */
    const close = document.getElementById("panelClose");
    if (close && !close.dataset.fix492) {
      close.dataset.fix492 = "1";
      close.addEventListener("click", () => tackleCounter(false), true);
    }
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
  try {
    window.__WYLD_FIX492 = { probe, paintIcons, hatchWith, openTackle, tackleCounter, nearNest, yieldStoryCard };
  } catch {}
  return true;
}

export default { boot, probe };
