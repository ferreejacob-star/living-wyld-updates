/* Build 494 — the plate that has been hiding the world, and the three things
   that follow it.

   1. #load must leave when the world is ready. Build 492 gave it a class,
      `early492`, with `display:block !important`, so that pressing New says
      "WAKING THE NEST…" at once — and nothing ever took the class off. That plate
      has sat over every ready world since, and every still since has been the
      camp art. Here it goes: the class is removed, `gone` is added, and the
      element is taken out of the layout.
      Condition: the game is not at the title AND (a frame has been drawn OR
      explore has been reached), checked every 300 ms, with a hard backstop of
      12 s after the load event.
   2. The quest card steps aside near the nest and while a hatch is running.
   3. The tackle button opens the tackle counter when no cast starts (from 492).
   4. Nothing here builds a mesh or a picture.

   No new art, no new draw call.
*/

import { ROOMS } from "./art-488.js?v=508";

const V = "?v=508";
const state = { on: true, plateHides: 0, plateMs: null, cardHides: 0, tackle: 0 };
try {
  state.on = new URLSearchParams(location.search).get("fix494") !== "0";
} catch {}

const $ = (s) => document.querySelector(s);

function plate() {
  return document.getElementById("load");
}

/* the reading of the plate, for the log */
export function plateState() {
  const l = plate();
  if (!l) return { there: false };
  const cs = getComputedStyle(l);
  const r = l.getBoundingClientRect();
  return {
    there: true,
    cls: l.className,
    display: cs.display,
    opacity: Number(cs.opacity),
    z: cs.zIndex,
    w: Math.round(r.width),
    h: Math.round(r.height),
    text: String(l.textContent || "").slice(0, 24),
  };
}

export function hidePlate(why) {
  const l = plate();
  if (!l) return false;
  const wasVisible = getComputedStyle(l).display !== "none";
  l.classList.remove("early492");
  l.classList.add("gone");
  l.style.display = "none";
  l.setAttribute("aria-hidden", "true");
  if (wasVisible) {
    state.plateHides++;
    state.plateMs = Math.round(performance.now());
  }
  state.lastWhy = why;
  return wasVisible;
}

/* once the world is up, the plate has no business on the screen */
function watchPlate() {
  const l = plate();
  if (!l) return false;
  if (l.classList.contains("gone") && getComputedStyle(l).display === "none") return false;
  const booted = !!window.__WYLD_BOOTED;
  const diag = window.__WYLD_DIAG ? window.__WYLD_DIAG() : null;
  const phase = (diag && diag.phase) || (window.__wyld && window.__wyld.phase) || "title";
  const drawn = (diag && diag.drawn) || window.__WYLD_DRAWN || 0;
  const ready = !!window.__WYLD_WORLD_READY;
  if (!booted) return false;
  /* the title has its own poster; the plate belongs to the world's start */
  if (phase === "title" && !ready) return false;
  if (phase !== "title" || drawn > 0) {
    return hidePlate("the world is up: phase " + phase + ", drawn " + drawn);
  }
  return false;
}

function nearNest(limitM) {
  const a = window.__wyld;
  const H = window.__WYLD_HATCH;
  if (!a || !a.player || !H || !H.centre) return false;
  let c = null;
  try { c = H.centre(); } catch {}
  if (!c || c.x == null) return false;
  return Math.hypot(a.player.pos.x - c.x, a.player.pos.z - c.z) < limitM;
}

/* 2. the quest card must not sit on the opening. In this build the FIRST TEETH
   card is drawn in #panel, not in #storyCard, so the panel is the thing to close. */
function quietCard() {
  const hatchOn = !!(window.__WYLD_DIAG && window.__WYLD_DIAG().hatching);
  const opening = nearNest(12) || hatchOn;
  if (!opening) return false;
  let hid = false;
  const card = document.getElementById("storyCard");
  if (card && card.classList.contains("on")) {
    card.classList.remove("on");
    card.setAttribute("aria-hidden", "true");
    hid = true;
  }
  const panel = document.getElementById("panel");
  const body = String((document.getElementById("panelBody") || {}).textContent || "");
  const shown = panel && (panel.classList.contains("on") || getComputedStyle(panel).display !== "none");
  if (shown && /FIRST TEETH|CHAPTER|Reward:|Win \d/i.test(body)) {
    try { window.__wyld && window.__wyld.closePanel && window.__wyld.closePanel(); hid = true; } catch {}
  }
  if (hid) state.cardHides++;
  return hid;
}

/* 3. the tackle button, when the cast does not start */
function tackleButton() {
  const fish = document.getElementById("btnFish");
  if (!fish || fish.dataset.fix494) return false;
  fish.dataset.fix494 = "1";
  fish.addEventListener("click", () => {
    setTimeout(() => {
      const hud = document.getElementById("fishHud");
      const casting = hud && (hud.classList.contains("on") || hud.offsetParent !== null);
      const panelOn = $("#panel") && getComputedStyle($("#panel")).display !== "none";
      if (casting || panelOn) return;
      const R = window.__WYLD_ART488;
      const room = ROOMS.find((r) => r.id === "tackle");
      if (R && R.openRoom && room) {
        R.openRoom(room);
        if (window.__WYLD_FIX492 && window.__WYLD_FIX492.tackleCounter) window.__WYLD_FIX492.tackleCounter(true);
        state.tackle++;
      }
    }, 320);
  }, true);
  return true;
}

export function probe() {
  return { ...state, plate: plateState(), cardHides: state.cardHides, tackle: state.tackle, near: nearNest(12) };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  if (!state.on) return false;
  const start = () => {
    const t0 = performance.now();
    /* the plate: on every tick, and a hard backstop after the load event */
    const tick = () => {
      watchPlate();
      quietCard();
      if (performance.now() - t0 > 12000) {
        const l = plate();
        if (l && !l.classList.contains("gone") && (window.__WYLD_BOOTED || window.__WYLD_WORLD_READY)) {
          hidePlate("the backstop, 12 s after the load");
        }
      }
    };
    tick();
    setInterval(tick, 300);
    tackleButton();
    /* the panel close puts the counter away with it */
    const close = document.getElementById("panelClose");
    if (close && !close.dataset.fix494) {
      close.dataset.fix494 = "1";
      close.addEventListener("click", () => window.__WYLD_FIX492 && window.__WYLD_FIX492.tackleCounter && window.__WYLD_FIX492.tackleCounter(false), true);
    }
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
  try {
    window.__WYLD_FIX494 = { probe, hidePlate, plateState, nearNest };
    window.__WYLD_PLATE494 = plateState;
  } catch {}
  return true;
}

export default { boot, probe, hidePlate, plateState };
