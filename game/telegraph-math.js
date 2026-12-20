/* Plain maths for the strike telegraph: no three, no DOM, so the timing and
   the gating can be checked in Node. */

export const LEAD_MS = 380;
export const HARD_STOP_MS = 80;
export const MIN_DIST = 0.2;
export const MAX_DIST = 7.5;
export const MIN_FACING = 0.15;

export function clamp01(v) {
  const n = Number(v);
  if (!isFinite(n)) return 0;
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

/* 0 at the commit, 1 at the moment of impact, and it never runs backwards */
export function progress(now, start, impact) {
  const span = Number(impact) - Number(start);
  if (!isFinite(span) || span <= 0) return 1;
  return clamp01((Number(now) - Number(start)) / span);
}

/* how much the warning has grown: starts small, ends at full size */
export function ringScale(p) {
  return 0.72 + 0.5 * clamp01(p) * clamp01(p);
}

/* the warning brightens only in its last part, so a slow turn does not glow
   for its whole wind-up and a quick one still reads */
export function ringAlpha(p, soft) {
  const q = clamp01(p);
  const rise = clamp01((q - 0.18) / 0.82);
  const eased = rise * rise * (3 - 2 * rise);
  return (0.14 + 0.5 * eased) * (soft ? 1 : 0.88);
}

/* the lean: nothing at the commit, a full lean at the blow */
export function leanAngle(p, maxLean) {
  const q = clamp01(p);
  const r = clamp01((q - 0.22) / 0.78);
  return (Number(maxLean) || 0) * r * r * (3 - 2 * r);
}

/* a kin that is out of reach or facing away does not telegraph */
export function shouldTelegraph({ dot, dist } = {}) {
  const d = Number(dist);
  const f = Number(dot);
  if (!isFinite(d) || d < MIN_DIST || d > MAX_DIST) return false;
  if (!isFinite(f) || f < MIN_FACING) return false;
  return true;
}

/* the moment the ring must be gone: impact, or the hard stop if the game
   never calls clear (battle ended, tab hidden, kin removed) */
export function expiry(impact) {
  return Number(impact) + HARD_STOP_MS;
}

/* ---- recoil ---- */

export const RECOIL_MS = 260;

export function clampWeight(w) {
  const n = Number(w);
  if (!isFinite(n)) return 0.5;
  return n < 0.25 ? 0.25 : n > 1 ? 1 : n;
}

/* a blow is read as heavy against the target's own pool, so a big kin taking
   the same number is not thrown like a small one */
export function weightOf(damage, maxHp) {
  const d = Number(damage);
  const m = Number(maxHp);
  if (!isFinite(d) || !isFinite(m) || m <= 0) return 0.45;
  return clampWeight(0.3 + 0.7 * clamp01(d / m / 0.22));
}

/* the shape: a hard knock back at the top, one small settle forward, then
   dead still at the end. It always returns to exactly 0. */
export function recoilShape(q) {
  const v = clamp01(q);
  if (v <= 0 || v >= 1) return 0;
  const hit = -Math.exp(-Math.pow((v - 0.14) / 0.17, 2));
  const settle = v > 0.3 ? 0.2 * Math.sin(((v - 0.3) / 0.7) * Math.PI) * (1 - v) : 0;
  return hit + settle;
}

export function recoilAngle(q, weight, maxAngle) {
  return (Number(maxAngle) || 0) * clampWeight(weight) * recoilShape(q);
}
