// Build 436 — energy and rest. The rules live here so the game and the tests
// agree on them. No DOM, no THREE, no side effects.
//
// Jacob's rules for this piece:
//   - energy goes down as he walks, fights and works;
//   - it comes back only at a tavern, at his ranch, or in the wilds from a tent;
//   - no food fills it, and a fight does not fill it either;
//   - sprint is free, because he already set that rule.

export const MAX = 20; // the bar the game already shows (20/20)
export const METRES = 240; // one point of energy per this many metres walked
export const FIGHT_COST = 1; // one point each time a fight starts
export const LOW_LIMIT = 5; // a quarter of the bar: the tired warning shows here
export const TENT_SHARE = 0.5; // a risk-free tent night gives back half the bar
export const OPEN_SHARE = 0.35; // a night in the open gives back a third

// Walk: add the distance to the tally and take whole points out of it.
// Never more than three points at once, so a lag spike cannot empty the bar.
export function walkStep(acc, dist) {
  let a = Number.isFinite(acc) && acc > 0 ? acc : 0;
  let d = Number.isFinite(dist) && dist > 0 ? dist : 0;
  if (d > METRES * 3) d = METRES * 3; // a long load gap must not cost the bar
  a += d;
  let cost = 0;
  while (a >= METRES && cost < 3) {
    a -= METRES;
    cost++;
  }
  return { acc: a, cost };
}

// The bar is low, but not empty. Empty already has its own state in the game.
export function isLow(energy) {
  const e = Number(energy);
  return Number.isFinite(e) && e > 0 && e <= LOW_LIMIT;
}

export function isSpent(energy) {
  return !(Number(energy) > 0);
}

// What a rest hands back. This matches the game's own rest ending, so a rest
// that is cut off by a reload gives exactly what the full scene would.
export function restEnergy(kind, safe) {
  if (safe || kind === "home" || kind === "tavern" || kind === "ranch") return MAX;
  if (kind === "tent") return Math.round(MAX * TENT_SHARE);
  return Math.round(MAX * OPEN_SHARE);
}

// The record written into the save when a rest begins. Plain numbers and
// strings only, so it survives JSON and the save checksum.
export function pendingRest(spot, risk, ambushed, at) {
  const s = spot || {};
  return {
    kind: typeof s.kind === "string" ? s.kind : "open",
    safe: !!s.safe,
    risk: Number.isFinite(risk) ? +risk.toFixed(3) : 0,
    ambushed: !!ambushed,
    at: Number.isFinite(at) ? at : 0,
  };
}

// Read that record back on the next load. Returns the energy to grant and
// whether a fight is owed.
export function settle(rec) {
  const r = rec && typeof rec === "object" ? rec : {};
  const kind = typeof r.kind === "string" ? r.kind : "open";
  const safe = !!r.safe;
  return {
    energy: restEnergy(kind, safe),
    kind,
    ambush: !safe && !!r.ambushed,
  };
}
