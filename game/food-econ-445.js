/* Build 445 — the food economy, written down once.

   Jacob's rule: food comes three ways and no fourth.
     1. BUY   — Sable's stall and the tackle stall, for coin.
     2. CATCH — a cast at the pond or the sea, and meat from a kin you beat.
     3. GROW  — seed to harvest in the beds at the ranch, over real days.

   This module holds the numbers and the chance rules, so the game, the test and
   the note all quote the same figures. Pure: no THREE, no DOM.

   What was closed in the game this round (fourth paths that handed out food):
     - the story chapter reward that added meat;
     - the quest claim that added meat and added pantry food;
     - the bracket prize that added meat.
   Seeds are still given by quests: a seed is not food until it is grown, so it
   stays on the GROW path. */

export const DAY_MINUTES = 24; /* one day on the existing clock */

export const PATHS = Object.freeze({ BUY: "buy", CATCH: "catch", GROW: "grow" });
const ALLOWED = new Set([PATHS.BUY, PATHS.CATCH, PATHS.GROW]);

/* the whole stock, in its kinds. Prices are the game's own coin prices. */
export const FOODS = Object.freeze({
  /* fish: its own kind, never meat */
  mudcarp: { n: "Millpond roach", kind: "fish", fill: 8, price: 5, where: "pond" },
  silverEel: { n: "Silver eel", kind: "fish", fill: 10, price: 8, where: "pond" },
  moonbream: { n: "Moonbream", kind: "fish", fill: 12, price: 16, where: "pond" },
  saltfin: { n: "Tidewater silverfin", kind: "fish", fill: 8, price: 7, where: "sea" },
  tideBass: { n: "Tide bass", kind: "fish", fill: 11, price: 12, where: "sea" },
  /* meat: from a kin you beat, or bought raw */
  meat: { n: "Raw meat", kind: "meat", fill: 10, price: 3, where: "hunt" },
  dried: { n: "Dried meat", kind: "meat", fill: 11, price: 7, where: "stall" },
  /* grown at the ranch */
  emberwheat: { n: "Emberwheat", kind: "grain", fill: 9, price: 4, where: "farm" },
  sunroot: { n: "Sunroot", kind: "plant", fill: 8, price: 3, where: "farm" },
  mossbean: { n: "Mossbean", kind: "plant", fill: 7, price: 3, where: "farm" },
  /* bought treats and baking */
  emberberry: { n: "Emberberry", kind: "sweet", fill: 6, price: 7, where: "stall" },
  frostpear: { n: "Frostpear", kind: "sweet", fill: 6, price: 7, where: "stall" },
  mossnut: { n: "Mossnut", kind: "grain", fill: 7, price: 6, where: "stall" },
  tideshell: { n: "Tideshell", kind: "fish", fill: 7, price: 8, where: "stall" },
  duskcap: { n: "Duskcap", kind: "plant", fill: 6, price: 8, where: "stall" },
  honeycomb: { n: "Hollow Honeycomb", kind: "sweet", fill: 8, price: 9, where: "stall" },
  ironroot: { n: "Ironroot", kind: "plant", fill: 9, price: 6, where: "stall" },
  bread: { n: "Hearth bread", kind: "grain", fill: 12, price: 4, where: "stall" },
  stew: { n: "Tavern stew", kind: "meat", fill: 15, price: 7, where: "stall" },
  jam: { n: "Berry preserve", kind: "sweet", fill: 9, price: 9, where: "stall" },
});

/* the crops: how many days, and what one harvest gives */
export const CROPS = Object.freeze({
  emberwheat: { n: "Emberwheat", days: 2, yield: 3, seed: 4 },
  sunroot: { n: "Sunroot", days: 1.5, yield: 2, seed: 3 },
  mossbean: { n: "Mossbean", days: 1, yield: 2, seed: 3 },
});

export function growMinutes(crop) {
  const c = CROPS[crop];
  return c ? Math.round(c.days * DAY_MINUTES) : DAY_MINUTES;
}

/* a planted bed is ready when its full time has passed, and not one second less */
export function readyAt(crop, plantedAtMs, watered) {
  const mins = growMinutes(crop) * (watered ? 0.7 : 1);
  return Number(plantedAtMs) + mins * 60000;
}

export function harvestOf(crop) {
  const c = CROPS[crop];
  return c ? { id: crop, n: c.n, kind: FOODS[crop].kind, qty: c.yield, fill: FOODS[crop].fill } : null;
}

/* the poles and baits the tackle stall already sells */
export const POLES = Object.freeze({
  twig: { n: "Twig pole", cost: 6, chance: 0 },
  reed: { n: "Reed rod", cost: 24, chance: 0.12 },
  embercaster: { n: "Embercaster", cost: 60, chance: 0.24 },
});

export const BAITS = Object.freeze({
  crumb: { n: "Bread crumb", cost: 2, chance: 0, wait: 1 },
  warm: { n: "Warm bait", cost: 4, chance: 0.06, wait: 1 },
  glimmer: { n: "Glimmer bait", cost: 7, chance: 0.12, wait: 1 },
});

/* the base chance of a landed fish, by water */
export const WATER = Object.freeze({
  pond: { chance: 0.62, note: "the pond gives up more" },
  sea: { chance: 0.48, note: "the coast is harder, and the fish are bigger" },
});

/* one cast: pole and bait set the chance, the roll decides. A miss gives
   nothing and never a fish, and a hit is always fish, never meat. */
export function cast(opts) {
  const o = opts || {};
  const water = WATER[o.water] || WATER.pond;
  const pole = POLES[o.pole] || null;
  const bait = BAITS[o.bait] || null;
  const roll = Number.isFinite(o.roll) ? o.roll : Math.random();
  if (o.pole && !pole) return { hit: false, why: "no such pole" };
  if (o.bait && !bait) return { hit: false, why: "no such bait" };
  if (!pole) return { hit: false, why: "no pole" };
  if (!bait) return { hit: false, why: "no bait" };
  const chance = Math.max(0, Math.min(0.95, water.chance + pole.chance + bait.chance));
  const hit = roll < chance;
  return hit
    ? { hit: true, kind: "fish", chance: +chance.toFixed(2), id: o.water === "sea" ? "saltfin" : "mudcarp", fill: FOODS[o.water === "sea" ? "saltfin" : "mudcarp"].fill }
    : { hit: false, kind: null, chance: +chance.toFixed(2), why: "the bite did not take" };
}

/* the species table for meat, from the game's own numbers */
export const HUNT = Object.freeze({
  "ember-drake": { chance: 0.5, cuts: 2 },
  "tide-wolf": { chance: 0.85, cuts: 4 },
  faekin: { chance: 0.3, cuts: 1 },
  "dawn-wolf": { chance: 0.85, cuts: 4 },
  "stormpaw": { chance: 0.38, cuts: 1 },
  "tide-stag": { chance: 0.85, cuts: 4 },
});

/* one win: a chance of meat, and a miss gives nothing */
export function hunt(species, roll) {
  const h = HUNT[species] || { chance: 0.3, cuts: 1 };
  const r = Number.isFinite(roll) ? roll : Math.random();
  if (!(r < h.chance)) return { hit: false, kind: null, qty: 0, why: "it left nothing worth taking" };
  return { hit: true, kind: "meat", id: "meat", qty: h.cuts, fill: FOODS.meat.fill };
}

/* the one gate: food enters the pack through these three words only */
export function allow(path) {
  return ALLOWED.has(String(path || ""));
}

/* what the pass above closed, for the note and the check */
export const CLOSED = Object.freeze([
  "story chapter reward: meat",
  "quest claim: meat",
  "quest claim: pantry food",
  "bracket prize: meat",
]);

export function kindOf(id) {
  return FOODS[id] ? FOODS[id].kind : "food";
}

export function nameOf(id) {
  return FOODS[id] ? FOODS[id].n : String(id || "food");
}

/* a cheap answer for the pack: kind and count on one line */
export function packLine(id, count) {
  return nameOf(id) + " · " + kindOf(id) + " · ×" + (Number(count) || 0);
}

/* the first day must be possible: this is what a new save can do at once */
export function firstDay() {
  const buyMeat = Math.floor(40 / FOODS.meat.price) * 3; /* 40 starting coin, meat sold 9c for 3 */
  return {
    startingCoins: 40,
    cheapestFood: { id: "bread", price: FOODS.bread.price, fill: FOODS.bread.fill },
    boughtForForty: buyMeat,
    firstCast: cast({ water: "pond", pole: "twig", bait: "crumb", roll: 0.3 }),
    firstCropDays: CROPS.mossbean.days,
  };
}

export default { FOODS, CROPS, PATHS, cast, hunt, allow, growMinutes, readyAt, harvestOf, craft: null };

/* published for the game and for the console: one line, the three ways */
if (typeof window !== "undefined") {
  try {
    window.WyldFood445 = { FOODS, CROPS, PATHS, POLES, BAITS, WATER, HUNT, cast, hunt, allow, growMinutes, readyAt, harvestOf, kindOf, nameOf, packLine, firstDay, CLOSED };
    window.__WYLD_FOOD445 = () => firstDay();
  } catch {}
}
