/* Build 433 — one entry point for the day clock, the night look and the wake
   lock, so game.js has one import, one boot and one call in its own loop.

   The loop asks for two things and nothing else:
     window.__WYLD_DAYDT(dt)      how far the day may move this frame
     window.__WYLD_WORLDTICK(dt)  stamp the halos and turn the rim
   Both are plain functions; neither starts a loop. */

import { boot as dayBoot, dayDt } from "./day-clock.js?v=508";
import { boot as nightBoot, tick as nightTick } from "./night-look.js?v=508";
import { boot as wakeBoot } from "./keep-awake.js?v=508";

let booted = false;

function nightNow() {
  try {
    const a = window.__wyld;
    const n = a ? Number(a.night) : 0;
    return isFinite(n) ? Math.min(1, Math.max(0, n)) : 0;
  } catch {
    return 0;
  }
}

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  try {
    dayBoot();
  } catch (e) {
    console.warn("[DAY] boot", e && e.message);
  }
  try {
    nightBoot();
  } catch (e) {
    console.warn("[NIGHT] boot", e && e.message);
  }
  try {
    wakeBoot();
  } catch (e) {
    console.warn("[AWAKE] boot", e && e.message);
  }
  try {
    window.__WYLD_DAYDT = dayDt;
    window.__WYLD_WORLDTICK = (dt, now) => {
      const t = typeof now === "number" ? now : performance.now();
      nightTick(t, nightNow());
    };
  } catch {}
  return true;
}

export default { boot };
