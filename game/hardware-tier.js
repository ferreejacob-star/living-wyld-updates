/* Build 437 — the hardware profile and what each tier spends.

   Read once at startup, before the first world frame. Pure: no DOM, no THREE,
   so the tests can feed it made-up phones.

   Jacob's rule, in his words:
     weak GPU names, 3 GB of memory, 4 cores or a 4096 texture limit go LOW;
     a flagship name with 6 GB or more goes HIGH;
     an unknown phone goes MEDIUM.                            */

export const LOW = "low";
export const MEDIUM = "medium";
export const HIGH = "high";

/* A name in the first list is a weak part. A name in the second is a flagship. */
const WEAK = /(mali\D{0,3}(g5\d|g3\d|t\d)|adreno\D{0,8}(5\d\d|61\d)|powervr|swiftshader|llvmpipe|software|videocore|intel\D{0,4}hd\s?graphics)/i;
const FLAGSHIP = /(apple\D{0,10}(a1[5-9]|a2\d|m\d)|adreno\D{0,8}(7[3-9]\d|[89]\d\d)|immortalis|xclipse|dimensity\D{0,4}9\d\d)/i;

/* What each tier turns on and off. The numbers are the whole budget.
   `blob` is how many blob shadows are allowed in the one instanced draw.
   `halo` is how many additive halos are allowed in the one instanced draw.
   `shaft` is how many light beams are allowed in the one instanced draw.
   `pool` is the wild kin limit handed to the spawner when it has a handle. */
export const TABLE = {
  [LOW]: {
    pixelRatio: 0.75,
    targetFps: 30,
    blob: 256,
    halo: 512,
    shaft: 6,
    drawDistance: 96,
    fogFar: 118,
    foliage: 0.55,
    pool: 10,
    anisotropy: 2,
    realShadow: false,
    shadowMapSize: 0,
    bloom: false,
    bloomScale: 0.5,
  },
  [MEDIUM]: {
    pixelRatio: 1.25,
    targetFps: 60,
    blob: 256,
    halo: 512,
    shaft: 8,
    drawDistance: 130,
    fogFar: 160,
    foliage: 0.8,
    pool: 14,
    anisotropy: 4,
    realShadow: false,
    shadowMapSize: 0,
    bloom: false,
    bloomScale: 0.5,
  },
  [HIGH]: {
    pixelRatio: 1.5,
    targetFps: 60,
    blob: 0, /* one real shadow instead */
    halo: 512,
    shaft: 12,
    drawDistance: 160,
    fogFar: 200,
    foliage: 1,
    pool: 18,
    anisotropy: 8,
    realShadow: true,
    shadowMapSize: 512, /* Basic, 512 or 1024, HIGH only */
    bloom: true,
    bloomScale: 0.5, /* half resolution */
  },
};

export function tierOf(name) {
  if (name === LOW) return LOW;
  if (name === HIGH) return HIGH;
  return MEDIUM;
}

export function row(tier) {
  return TABLE[tierOf(tier)];
}

/* Pick the tier from the four facts Jacob named. Anything unknown is MEDIUM. */
export function pick(facts) {
  const f = facts || {};
  const gpu = String(f.gpu || "");
  const mem = Number(f.memory);
  const cores = Number(f.cores);
  const tex = Number(f.maxTextureSize);
  const weak = WEAK.test(gpu) || (mem > 0 && mem <= 3) || (cores > 0 && cores <= 4) || (tex > 0 && tex <= 4096);
  if (weak) {
    return { tier: LOW, why: WEAK.test(gpu) ? "weak gpu: " + gpu : mem > 0 && mem <= 3 ? "memory " + mem + " GB" : cores > 0 && cores <= 4 ? "cores " + cores : "texture limit " + tex };
  }
  const strong = FLAGSHIP.test(gpu) && mem >= 6;
  if (strong) return { tier: HIGH, why: "flagship: " + gpu + " · " + mem + " GB" };
  return { tier: MEDIUM, why: "unknown phone" };
}

/* The battery rule: once, when the phone is not charging and the level is low. */
export function batteryDrop(charging, level) {
  const l = Number(level);
  if (!isFinite(l)) return false;
  return charging === false && l <= 0.15;
}
