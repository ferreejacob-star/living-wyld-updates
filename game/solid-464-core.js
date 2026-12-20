/* Build 464 — the rules, apart from the game, so they can be proved.
   One threshold, one exception list, and the four moves from 463 over a list
   that keeps a skippable flag per entry. */

import { built463, blocked463, slide463, pushOut463, kinStep463, BODY_R_463 } from "./solid-463.js";

/* knee high: at or above half a metre stands on the ground and stops you */
export const SOLID_H_464 = 0.5;

/* a doorway, a path gap and the egg ring stay passable */
export const OPEN_464 = Object.freeze(["door", "doorway", "path", "pathGap", "gap", "eggRing", "eggring", "ring"]);

/* the check for a built list */
export function blocks464(rec, x, z, r) {
  return blocked463(rec, x, z, r);
}

/* keep a blocker? the same rule as solid-464's keep464, without the import loop */
export function keeps464(b) {
  if (!b) return false;
  if (b.own && OPEN_464.includes(String(b.own))) return false;
  if (b.open === true || b.flat === true) return false;
  if (b.bx === undefined && isFinite(b.h) && b.h < SOLID_H_464) return false;
  return true;
}

/* slide over a record built from the kept list */
export function slideWith464(rec, x, z, dx, dz, out, r) {
  return slide463(rec, x, z, dx, dz, out, r === undefined ? BODY_R_463 : r);
}

export function kinWith464(rec, from, to, out, r) {
  return kinStep463(rec, from, to, out, r);
}

export { built463, blocked463, slide463, pushOut463, kinStep463, BODY_R_463 };
