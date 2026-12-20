/* Build 495 — three things the slow renderer showed:
   1. the hatch must finish on wall clock, not on frame time;
   2. the tackle button must close whatever is open and then open the tackle room;
   3. the quest heading reads "FIRST, TEETH" and must read "FIRST TEETH".

   No new art, no new draw call. */

import { ROOMS } from "./art-488.js?v=508";

const state = { hatchStart: 0, hatchSeconds: null, driven: 0, tackle: 0, tackleWhy: "", heading: 0, cardHides: 0 };
const $ = (s) => document.querySelector(s);

/* 1. the hatch on wall clock -------------------------------------------------
   vv(species) makes `ro`; Sv(dt) advances ro.t by the frame delta. At 0.2 fps
   that is 0.2 s of hatch each second, so a 6 s hatch takes 30 s or more. Here we
   push ro.t to the seconds since the tap, so it ends on any device. */
function hatchClock(now) {
  const H = window.__WYLD_HATCH;
  if (!H || !H.object) return;
  let ro = null;
  try { ro = H.object(); } catch {}
  if (!ro || ro.done) {
    if (state.hatchStart && ro && ro.done && state.hatchSeconds == null) {
      state.hatchSeconds = +((now - state.hatchStart) / 1000).toFixed(1);
    }
    return;
  }
  if (!state.hatchStart) state.hatchStart = now;
  const want = Math.min((now - state.hatchStart) / 1000, 12);
  if (typeof ro.t === "number" && ro.t < want - 0.05) {
    ro.t = want;
    state.driven++;
  }
}

/* 2. the tackle button ------------------------------------------------------- */
function tackleButton() {
  const fish = document.getElementById("btnFish");
  if (!fish || fish.dataset.fix495) return;
  fish.dataset.fix495 = "1";
  fish.addEventListener("click", () => {
    /* a panel first: shut it, then open the tackle room */
    setTimeout(() => {
      const hud = document.getElementById("fishHud");
      const casting = hud && (hud.classList.contains("on") || hud.offsetParent !== null);
      if (casting) { state.tackleWhy = "a cast started"; return; }
      const panel = $(".panel.on") || $("#panel.on");
      if (panel) {
        try { window.__wyld && window.__wyld.closePanel && window.__wyld.closePanel(); } catch {}
        panel.classList.remove("on");
        state.tackleWhy = "closed the panel first";
      }
      const R = window.__WYLD_ART488;
      const room = ROOMS.find((r) => r.id === "tackle");
      if (!R || !R.openRoom || !room) { state.tackleWhy += " / no tackle room"; return; }
      try { R.openRoom(room); } catch (e) { state.tackleWhy += " / openRoom threw"; return; }
      setTimeout(() => {
        if (window.__WYLD_FIX492 && window.__WYLD_FIX492.tackleCounter) window.__WYLD_FIX492.tackleCounter(true);
        state.tackle++;
      }, 400);
    }, 260);
  }, true);
}

/* 3. the heading ------------------------------------------------------------- */
function fixHeading() {
  const body = document.getElementById("panelBody");
  if (!body) return;
  const h = body.querySelector("h2, h1");
  if (!h) return;
  const t = (h.textContent || "").trim();
  if (/^FIRST,\s*TEETH$/i.test(t)) {
    h.textContent = "FIRST TEETH";
    state.heading++;
  } else if (state.heading === 0 && /^FIRST,/.test(t)) {
    h.textContent = t.replace(/^FIRST,\s*/, "FIRST ");
    state.heading++;
  }
}

export function probe() {
  return { ...state, plate: window.__WYLD_PLATE494 ? window.__WYLD_PLATE494() : null,
    cardHides: window.__WYLD_FIX494 ? window.__WYLD_FIX494.probe().cardHides : null };
}

let on = false;

export function boot() {
  if (on || window.__WYLD_FIX495_BOOTED || typeof document === "undefined") return false;
  window.__WYLD_FIX495_BOOTED = true;
  on = true;
  const start = () => {
    const tick = () => {
      try { hatchClock(performance.now()); } catch {}
      fixHeading();
    };
    tick();
    setInterval(tick, 200);
    tackleButton();
    window.__WYLD_FIX495 = { probe, state };
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
  return true;
}

export default { boot, probe, state };
