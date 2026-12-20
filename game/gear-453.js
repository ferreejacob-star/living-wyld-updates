/* Build 471 — the effect lines go on the real pack, not a copy. */
/* Build 453 — gear with real depth.

   The game already has the bones: a catalogue of nine pieces in `gear.js`, three
   slots, three tiers, a vendor, a pack, and models in `equipment.js`. This file
   does not replace any of that. It gives every piece the four things the player
   needs to understand it in a minute:

   1. a job, by kind — a strike, a guard, a charm;
   2. a step word — plain, good, fine — with a real jump between steps;
   3. one line of plain description, and one line of what it does, in the game's
      own words, so it shows on the item in the pack;
   4. where it comes from, and no other way to get it.

   It also holds the small rules: a coin is spent once, a piece enters the pack
   once, one piece of each kind is worn at a time, and a swap reports the numbers
   before and after, so the pack can show the change at once.

   Nothing here draws. A piece with a model shows on the character; a piece with
   no model stays a pack item and is named as such. */

import { GEAR_CATALOG, gearById, gearBonusFor, equipGear, unequipGear, equippedIn, buyGear } from "./gear.js?v=508";

/* the catalogue this file reads, so a test can look at the very items it edited */
export const CATALOG_453 = GEAR_CATALOG;

/* the jobs. weapon, guard and charm are the three that fight. pole and bait are
   the two the fishing code already has. */
export const KINDS_453 = Object.freeze([
  { id: "weapon", label: "Weapon", slot: "hands", job: "strikes first and harder" },
  { id: "guard", label: "Guard", slot: "body", job: "takes the hits you cannot turn" },
  { id: "charm", label: "Charm", slot: "trinket", job: "works while it is worn, without a hand" },
  { id: "pole", label: "Pole", slot: null, job: "fishing, and the fight it starts" },
  { id: "bait", label: "Bait", slot: null, job: "what the fish come for" },
]);

/* the step words. The numbers behind them are the catalogue's own. */
export const STEPS_453 = Object.freeze([
  { tier: 1, word: "plain" },
  { tier: 2, word: "good" },
  { tier: 3, word: "fine" },
]);

/* one felt line per piece, in the game's words. Kept short so the item reads
   in one look. */
export const EFFECT_453 = Object.freeze({
  outfit_t1: "Takes the edge off the first blows of a fight.",
  outfit_t2: "Takes a heavy blow and keeps your kin standing.",
  outfit_t3: "Turns the heaviest blow of a fight aside, once.",
  tool_t1: "Your kin's strikes land more often.",
  tool_t2: "Your kin's strikes land harder and more often.",
  tool_t3: "Your kin strikes first, and hard, in most fights.",
  charm_t1: "A little striking and a little staying, while worn.",
  charm_t2: "Steadies your kin so a bad first round does not decide the fight.",
  charm_t3: "Holds your kin's nerve, so the long fight is the one it wins.",
  head_t1: "Keeps the rain out of your eyes, so the first strike is yours.",
  head_t2: "Steadies your eye, so a glancing blow stays glancing.",
  head_t3: "Holds your nerve when the fight turns, and warms you while it does.",
  feet_t1: "You get to the gate, and to the fight, a little sooner.",
  feet_t2: "You stand your ground when something heavy leans on you.",
  feet_t3: "You land where you meant to land, every time.",
  blade_short: "Quick out of the sheath, for close work.",
  blade_long: "Long reach, slow recovery: for a kin that will not come to you.",
});

/* where each piece comes from. One source each, and no other. */
export const SOURCE_453 = Object.freeze({
  outfit_t1: { from: "shop", where: "the town shops", note: "any town's outfitter" },
  outfit_t2: { from: "shop", where: "the town shops", note: "towns further from the Hollow" },
  outfit_t3: { from: "chest", where: "a chest on the road", note: "the far east, past the caldera" },
  tool_t1: { from: "shop", where: "the town shops", note: "the smith, cheap and early" },
  tool_t2: { from: "shop", where: "the town shops", note: "Whitestep's smith" },
  tool_t3: { from: "fight", where: "a ranked bout", note: "won, not bought" },
  charm_t1: { from: "shop", where: "the town shops", note: "the market stall" },
  charm_t2: { from: "chest", where: "a chest on the road", note: "the fen road" },
  charm_t3: { from: "fight", where: "the warden", note: "the stair at the caldera" },
  head_t1: { from: "shop", where: "the town shops", note: "the outfitter" },
  head_t2: { from: "shop", where: "the town shops", note: "Whitestep" },
  head_t3: { from: "chest", where: "a chest on the road", note: "the old keepers' road" },
  feet_t1: { from: "shop", where: "the town shops", note: "the outfitter" },
  feet_t2: { from: "shop", where: "the town shops", note: "Cinderhold" },
  feet_t3: { from: "fight", where: "a ranked bout", note: "won, not bought" },
  blade_short: { from: "shop", where: "the town shops", note: "the smith" },
  blade_long: { from: "shop", where: "the town shops", note: "the smith, late" },
});

/* what a piece does to the numbers the fight actually reads, as words */
export function effectWords(id) {
  return EFFECT_453[id] || "";
}

/* a piece with a model shows on the character. A piece with none is pack only. */
export function lookFor(id) {
  const item = gearById(id);
  if (!item) return null;
  if (item.slot === "body") return "coat"; /* the coat is the body material */
  if (item.slot === "trinket") return "charm-glow"; /* the charm is a glow, no mesh */
  /* only the three hooks have a mesh of their own in equipment.js */
  if (["tool_t1", "tool_t2", "tool_t3", "blade_short", "blade_long"].includes(id)) return "weapon:" + id;
  return null;
}

/* the full list, in the game's order, with everything the pack needs */
export function list453(catalog) {
  const cat = catalog || GEAR_CATALOG;
  return cat.map((item) => ({
    id: item.id,
    name: item.n,
    kind: item.slot === "hands" ? "weapon" : item.slot === "trinket" ? "charm" : "guard",
    step: (STEPS_453.find((s) => s.tier === item.tier) || STEPS_453[0]).word,
    price: item.price,
    desc: item.desc,
    effect: effectWords(item.id),
    source: SOURCE_453[item.id] || null,
    look: lookFor(item.id),
  }));
}

/* buying: a coin is spent once and the piece enters the pack once */
export function buy453(state, id, opts) {
  const cat = (opts && opts.catalog) || GEAR_CATALOG;
  const item = cat.find((x) => x.id === id);
  if (!item) return { ok: false, why: "no such piece" };
  const coins = Number(state.coins || 0);
  if (coins < item.price) return { ok: false, why: "not enough coins" };
  const already = (state.pack || []).some((p) => p && (p === id || p.id === id));
  if (already) return { ok: false, why: "already in the pack" };
  state.coins = coins - item.price;
  state.pack = state.pack || [];
  state.pack.push(id);
  return { ok: true, spent: item.price, left: state.coins, id };
}

/* one piece of each kind, worn at a time. A swap reports the numbers. */
export function wear453(state, id, opts) {
  const cat = (opts && opts.catalog) || GEAR_CATALOG;
  const item = cat.find((x) => x.id === id);
  if (!item) return { ok: false, why: "no such piece" };
  const owned = (state.pack || []).some((p) => p && (p === id || p.id === id));
  if (!owned && !(opts && opts.allowUnworn)) return { ok: false, why: "not in the pack" };
  const before = numbers453(state, cat);
  state.gear = state.gear || {};
  state.gear[item.slot] = id;
  const after = numbers453(state, cat);
  return { ok: true, slot: item.slot, id, before, after, changed: diff453(before, after) };
}

export function takeOff453(state, slot) {
  const before = numbers453(state);
  if (state.gear) delete state.gear[slot];
  const after = numbers453(state);
  return { ok: true, slot, before, after, changed: diff453(before, after) };
}

/* the numbers a fight reads, from the gear the keeper wears */
export function numbers453(state, catalog) {
  const cat = catalog || GEAR_CATALOG;
  const gear = (state && state.gear) || {};
  const worn = Object.keys(gear)
    .map((slot) => cat.find((x) => x.id === gear[slot]))
    .filter(Boolean);
  const sum = (key) => worn.reduce((n, x) => n + Number((x.stats && x.stats[key]) || 0), 0);
  /* the game's own bonus rule, when it can be read, so the two never disagree */
  let bonus = null;
  try {
    bonus = state && typeof state === "object" ? gearBonusFor(state) : null;
  } catch {}
  return {
    strike: sum("mcPow"),
    power: sum("pow"),
    guard: sum("end"),
    nerve: sum("foc"),
    speed: sum("spd"),
    worn: Object.keys(gear).length,
    bonus: bonus || null,
  };
}

export function diff453(before, after) {
  const out = {};
  for (const k of ["strike", "power", "guard", "nerve", "speed", "worn"]) {
    const d = Number((after && after[k]) || 0) - Number((before && before[k]) || 0);
    if (d) out[k] = d;
  }
  return out;
}

/* a fight test: plain gear against fine gear on the same kin, so a hard fight
   stays fair and fine gear does not make it a walk. */
export function fight453(kind, gear, opts) {
  const o = opts || {};
  const hp = o.hp || 100;
  const n = numbers453({ gear: gear || {} }, o.catalog);
  let kin = hp + n.guard * 6;
  let enemy = (o.enemyHp || 100) * (o.difficulty || 1);
  let rounds = 0;
  while (kin > 0 && enemy > 0 && rounds < 400) {
    rounds++;
    enemy -= 6 + n.strike * 2 + n.power;
    if (enemy <= 0) break;
    kin -= Math.max(1, (o.enemyHit || 9) - n.guard * 1.2 - n.nerve);
  }
  return { win: enemy <= 0 && kin > 0, kin: Math.max(0, Math.round(kin)), enemy: Math.max(0, Math.round(enemy)), rounds };
}

/* put the effect line on the item itself, in the game's own words, so the pack
   shows it without any new screen */
export function install453(catalog) {
  const cat = catalog || GEAR_CATALOG;
  let n = 0;
  for (const item of cat) {
    const eff = EFFECT_453[item.id];
    if (!eff) continue;
    if (String(item.desc || "").includes(eff)) continue;
    item.desc = String(item.desc || "") + " " + eff;
    n++;
  }
  return n;
}

/* how many items in the pack now carry their effect line in their own words */
export function INSTALLED_DESC_HAS_EFFECT(catalog) {
  const cat = catalog || GEAR_CATALOG;
  return cat.filter((i) => EFFECT_453[i.id] && String(i.desc || "").includes(EFFECT_453[i.id])).length;
}

/* every piece in the pack has to agree with the catalogue */
export function check453(catalog) {
  const cat = catalog || GEAR_CATALOG;
  const bad = [];
  for (const item of cat) {
    if (!EFFECT_453[item.id]) bad.push("no effect line: " + item.id);
    if (!SOURCE_453[item.id]) bad.push("no source: " + item.id);
  }
  return { bad, count: cat.length };
}

try {
  install453(GEAR_CATALOG);
  if (typeof window !== "undefined") {
    window.__WYLD_GEAR453 = () => ({ list: list453(), check: check453() });
  }
} catch {}

export default {
  KINDS_453,
  STEPS_453,
  EFFECT_453,
  SOURCE_453,
  list453,
  buy453,
  wear453,
  takeOff453,
  numbers453,
  fight453,
  lookFor,
  install453,
  INSTALLED_DESC_HAS_EFFECT,
  CATALOG_453,
  check453,
};
