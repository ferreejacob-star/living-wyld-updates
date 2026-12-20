/* Build 525 — the look pass, part two.

   One file, six small jobs, each with a switch so a before and after still can
   come from the same build:

     ?cards=0   scenery cards are not culled
     ?foliage=0 foliage is not faded
     ?warm=0    the lights are not warmed, no rim light
     ?hud525=0  the HUD spacing is not applied

   The jobs:
     1. scenery cards. A card wider than 60 m that stands within 30 m of the
        camera is not a card, it is a wall across the view. It is hidden, and
        shown again when the camera walks away.
     2. the town. relief-523 already knows how to light an unlit town wall and
        how to make a lava pool glow. Its first sweep ran before the town was
        built, so nothing was found. Here it runs on a timer, once per mesh.
     3. foliage. Grass, ferns and bushes within 1.5 m of the camera are faded
        out, so the lens is never inside a leaf.
     4. light. Torches and windows are made warmer; the moon stays cool; one
        soft warm light sits at the camera and gives people a rim, so they
        separate from the ground behind them.
     5. the HUD. Location text clear of the badge, stats and speed clear of the
        minimap, the day row clear of the skill column, the keybind line above
        the banner, and SEND FRAMES behind a debug key (F9 or ?frames=1).
*/

import * as THREE from "three";
import { litTown, glowLava } from "./relief-523.js";

const q = (() => {
  try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); }
})();

const OFF = q.get("look525") === "0";
const S = {
  cards: !OFF && q.get("cards") !== "0",
  foliage: !OFF && q.get("foliage") !== "0",
  warm: !OFF && q.get("warm") !== "0",
  hud: !OFF && q.get("hud525") !== "0",
  cardsHidden: 0,
  foliageHidden: 0,
  wallsLit: 0,
  lavaGlowing: 0,
  ticks: 0,
  rim: false,
};

const CARD_MIN = 60;      /* metres: wider than this is scenery, not a prop */
const CARD_NEAR = 30;     /* metres: never draw one closer than this */
const FOLIAGE_NEAR = 1.5;
const FOLIAGE_RESTORE = 1.7;
const FOLIAGE = /grass|fern|bush|shrub|foliage|weed|clover|sprout|reed|leaf|petal-fall|undergrowth/i;
const CARD = /backdrop|scenery|horizon|card|hollow|region|dome|sky|furthest|distant/i;

const cards = [];         /* { mesh, size, hidden } */
const foliage = [];       /* { mesh, radius, hidden } */
let scanned = 0;
let rimLight = null;

const g = () => (typeof window !== "undefined" && window.__wyld) || null;
const scene = () => { const a = g(); return (a && a.scene) || null; };
const cam = () => { const a = g(); return (a && a.camera) || null; };

function boxOf(o) {
  try {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    if (!bb) return null;
    return {
      x: (bb.max.x - bb.min.x) * Math.abs(o.scale.x || 1),
      y: (bb.max.y - bb.min.y) * Math.abs(o.scale.y || 1),
      z: (bb.max.z - bb.min.z) * Math.abs(o.scale.z || 1),
    };
  } catch { return null; }
}

/* ---- 1. scenery cards ---------------------------------------------------- */
function scanCards() {
  const sc = scene();
  if (!sc) return 0;
  cards.length = 0;
  sc.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m) return;
    const name = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
    const s = boxOf(o);
    if (!s) return;
    const wide = Math.max(s.x, s.y, s.z);
    /* an unlit OR lit sheet this wide, named like scenery, is a card */
    if (wide > CARD_MIN && (m.isMeshBasicMaterial || CARD.test(name))) {
      cards.push({ mesh: o, size: wide, hidden: false, was: o.visible });
    }
  });
  return cards.length;
}

function cullCards() {
  if (!S.cards) return;
  const c = cam();
  if (!c) return;
  const p = c.position;
  for (const rec of cards) {
    const o = rec.mesh;
    const d = o.position.distanceTo(p);
    const near = Math.hypot(o.position.x - p.x, o.position.z - p.z) < CARD_NEAR;
    if (near && !rec.hidden) { o.visible = false; rec.hidden = true; S.cardsHidden += 1; }
    else if (!near && rec.hidden) { o.visible = rec.was; rec.hidden = false; }
  }
}

/* ---- 3. foliage ---------------------------------------------------------- */
function scanFoliage() {
  const sc = scene();
  if (!sc) return 0;
  foliage.length = 0;
  sc.traverse((o) => {
    if (!o.isMesh) return;
    const name = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
    if (!FOLIAGE.test(name)) return;
    foliage.push({ mesh: o, hidden: false, was: o.visible });
  });
  return foliage.length;
}

function fadeFoliage() {
  if (!S.foliage) return;
  const c = cam();
  if (!c) return;
  const p = c.position;
  for (const rec of foliage) {
    const o = rec.mesh;
    const d = Math.hypot(o.position.x - p.x, o.position.z - p.z);
    if (d < FOLIAGE_NEAR && !rec.hidden) { o.visible = false; rec.hidden = true; S.foliageHidden += 1; }
    else if (d > FOLIAGE_RESTORE && rec.hidden) { o.visible = rec.was; rec.hidden = false; }
  }
}

/* ---- 4. light ------------------------------------------------------------ */
function warmLights() {
  if (!S.warm) return;
  const sc = scene();
  if (!sc) return;
  sc.traverse((o) => {
    if (!o.isLight || o.userData.warm525) return;
    if (o.isPointLight) {
      /* torches, lamps and windows: push them to firelight, and a little up */
      const col = o.color;
      const warm = new THREE.Color(1.0, 0.62, 0.32);
      col.lerp(warm, 0.55);
      o.intensity = o.intensity * 1.18;
      o.userData.warm525 = true;
    } else if (o.isDirectionalLight && o.intensity > 0) {
      /* the moon: keep it cool, take a little of the yellow out */
      o.color.lerp(new THREE.Color(0x9fc4e8), 0.35);
      o.userData.warm525 = true;
    }
  });
  /* one soft warm light at the camera: a rim on people and props, so they
     separate from what stands behind them */
  const c = cam();
  if (c && !rimLight) {
    rimLight = new THREE.PointLight(0xffc89a, 12, 26, 2);
    rimLight.name = "rim525";
    rimLight.castShadow = false;
    try { (g() || {}).scene && g().scene.add(rimLight); } catch {}
    S.rim = true;
  }
  if (rimLight && c) {
    rimLight.position.set(c.position.x, c.position.y + 0.4, c.position.z);
  }
}

/* ---- 2. the town --------------------------------------------------------- */
function town() {
  const sc = scene();
  if (!sc) return;
  try {
    const walls = litTown(sc);
    if (walls && walls.length) S.wallsLit += walls.length;
  } catch {}
  try { S.lavaGlowing += glowLava(sc) || 0; } catch {}
}

/* ---- 5. the HUD ---------------------------------------------------------- */
const CSS = `
/* location clear of the badge */
#zoneName, #zoneTitle, #placeName { padding-left: 74px !important; }
#zoneWrap, #placeTag { padding-left: 12px !important; }
/* stats and speed out from under the minimap */
#statsRow, #speedRow, #statLine, #spdLine { margin-top: 84px !important; }
#mapWrap, #miniMap, #compass { z-index: 4 !important; }
/* the day row clear of the skill column */
#dayRow, #dayFocus, #sunRow { right: 92px !important; }
/* the keybind line above the banner, so the banner never covers it */
#hint { bottom: 104px !important; left: 12px !important; right: 12px !important; text-align: center !important; z-index: 5 !important; }
/* banners stack: prompt, then banner, then hint */
#prompt, #promptBar, #banner, #bannerBar { bottom: 44px !important; }
#hint { bottom: 104px !important; }
/* SEND FRAMES lives behind a debug key */
body:not(.dbg525) #flDoor, body:not(.dbg525) #flWrap, body:not(.dbg525) #flSend { display: none !important; }
`;

function hud() {
  if (!S.hud || typeof document === "undefined") return;
  if (!document.getElementById("hud525Style")) {
    const s = document.createElement("style");
    s.id = "hud525Style";
    s.textContent = CSS;
    document.head.appendChild(s);
  }
  /* the debug key: F9, or ?frames=1 on the URL */
  if (!window.__HUD525_KEY) {
    window.__HUD525_KEY = true;
    window.addEventListener("keydown", (e) => {
      if (e.key === "F9") {
        document.body.classList.toggle("dbg525");
        try { (g().w510 && g().w510.toast || (() => {})).call ? null : null; } catch {}
      }
    });
    if (q.get("frames") === "1") document.body.classList.add("dbg525");
  }
}

/* ---- the loop ------------------------------------------------------------ */
export function tick() {
  if (!g() || !g().scene) return false;
  if (S.ticks === 0) { scanCards(); scanFoliage(); }
  town();
  warmLights();
  cullCards();
  fadeFoliage();
  hud();
  S.ticks += 1;
  scanned = cards.length + foliage.length;
  return true;
}

/* a before and after in one boot: start with ?look525=0, then call on() */
export function on() {
  S.cards = S.foliage = S.warm = S.hud = true;
  scanCards();
  scanFoliage();
  town();
  warmLights();
  cullCards();
  fadeFoliage();
  hud();
  return stats();
}

export function stats() {
  return { ...S, cards: cards.length, foliage: foliage.length, scanned };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  try {
    setInterval(() => { try { tick(); } catch {} }, 1500);
    setTimeout(tick, 1200);
  } catch {}
  try { window.__LOOK525 = { tick, stats, cullCards, warmLights, hud, on, S }; } catch {}
  return true;
}

export default { boot, tick, stats, on };
