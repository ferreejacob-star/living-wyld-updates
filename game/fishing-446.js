/* Build 446 — the cast as a real action, and a tackle shop at each water.

   The game already had a float, a ripple, a bite and a slide-in, and it already
   refused a cast with no pole or no bait. What it did not have was a strike: the
   bite resolved itself. This round puts the tap back in the player's hand and
   puts the 445 chance roll at the moment of the strike.

   The numbers, and why:
     - bite arrives after a varied wait: pond 2.2 to 6.2 s, sea 1.6 to 4.6 s,
       scaled by the bait's own wait;
     - the strike window is 1.2 s at the pond and 0.9 s at the sea. The sea is
       the harder water, and the shorter window is the reason. On a phone, 0.9 s
       is four or five frames of a 200 ms touch, which is fair;
     - an early tap, a late tap or no tap is a miss with nothing caught. A miss
       never gives meat: meat only comes from a beaten kin.

   Pure rules here, no THREE, no DOM. The game asks this file for the window and
   for the strike result. */

import { cast as roll445 } from "./food-econ-445.js";

export const PHASES = Object.freeze(["cast", "wait", "bite", "land", "slip"]);

/* the strike window, in seconds: the sea is shorter than the pond */
export const WINDOW = Object.freeze({ pond: 1.2, sea: 0.9 });

/* how long the bite takes to arrive, before the bait's own wait scales it */
export const BITE = Object.freeze({ pond: [2.2, 6.2], sea: [1.6, 4.6] });

/* the two shops, each by its own water with its own keeper and sign */
export const SHOPS = Object.freeze({
  pond: { id: "pond", n: "The Pool and Creel", keeper: "Mara", sign: "POLE AND BAIT · THE MILLPOND", water: "pond" },
  sea: { id: "sea", n: "The Tidewater Tackle", keeper: "Cobb", sign: "POLES · BAIT · THE COAST", water: "sea" },
});

/* what each shop keeps on the counter, taken from the 445 table */
export function stockFor(water) {
  return {
    shop: SHOPS[water] || SHOPS.pond,
    poles: [
      { id: "twig", n: "Twig pole", cost: 6 },
      { id: "reed", n: "Reed rod", cost: 24 },
      { id: "embercaster", n: "Embercaster", cost: 60 },
    ],
    baits: [
      { id: "crumb", n: "Bread crumb", cost: 2 },
      { id: "warm", n: "Warm bait", cost: 4 },
      { id: "glimmer", n: "Glimmer bait", cost: 7 },
    ],
  };
}

/* one purchase: the coin goes down once and the item goes in the pack once */
export function buy(water, what, id, coins) {
  const s = stockFor(water);
  const list = what === "pole" ? s.poles : what === "bait" ? s.baits : [];
  const item = list.find((x) => x.id === id);
  if (!item) return { ok: false, why: "not sold here", coins };
  const have = Number(coins) || 0;
  if (have < item.cost) return { ok: false, why: "not enough coin", coins: have };
  return { ok: true, item, coins: have - item.cost, shop: s.shop };
}

/* the game's own words, not an error, when a cast cannot happen */
export function refuse(reason, shop) {
  const s = shop && shop.shop ? shop.shop : shop && shop.keeper ? shop : SHOPS.pond;
  if (reason === "pole") return "You need a pole. " + s.keeper + " keeps them at " + s.n + ".";
  if (reason === "bait") return "No bait left. " + s.keeper + " sells it at " + s.n + ".";
  return "Nothing to fish with here.";
}

export function windowFor(water) {
  return WINDOW[water] || WINDOW.pond;
}

export function biteDelay(water, baitWait, roll) {
  const range = BITE[water] || BITE.pond;
  const r = Number.isFinite(roll) ? roll : Math.random();
  const base = range[0] + (range[1] - range[0]) * r;
  const w = Number.isFinite(baitWait) && baitWait > 0 ? baitWait : 1;
  return +(base * w).toFixed(2);
}

/* the strike: the only place a fish is decided. Inside the window the 445 roll
   decides; before the bite the cast is over; after it, the game has already
   let go. */
export function strike(state, opts) {
  const o = opts || {};
  const s = state || {};
  if (!s.water) return { ok: false, hit: false, kind: null, why: "no cast" };
  if (s.phase === "cast" || s.phase === "wait") return { ok: false, why: "too early", hit: false, kind: null };
  if (s.phase !== "bite") return { ok: false, hit: false, kind: null, why: "no bite" };
  if (Number(s.t) > windowFor(s.water)) return { ok: false, why: "too late", hit: false, kind: null };
  const r = roll445({ water: s.water, pole: s.pole, bait: s.bait, roll: Number.isFinite(o.roll) ? o.roll : Math.random() });
  return { ok: true, hit: !!r.hit, kind: r.hit ? "fish" : null, id: r.hit ? r.id : null, chance: r.chance };
}

/* a walk away from the water ends the cast cleanly, with no line left out */
export function away(dist, limit) {
  const d = Number(dist) || 0;
  const l = Number(limit) || 9;
  return d > l ? { cancel: true, why: "You walked away and the line came back." } : { cancel: false };
}

/* diagnostics: what the server-free console can say about the rules */
export function rules() {
  return {
    window: WINDOW,
    bite: BITE,
    shops: Object.values(SHOPS).map((s) => ({ n: s.n, keeper: s.keeper, sign: s.sign, water: s.water })),
    missGivesMeat: false,
  };
}

if (typeof window !== "undefined") {
  try {
    window.WyldFishing446 = { WINDOW, BITE, SHOPS, PHASES, stockFor, buy, refuse, windowFor, biteDelay, strike, away, rules };
    window.__WYLD_FISH446 = rules;
  } catch {}
}

export default { WINDOW, SHOPS, stockFor, buy, refuse, windowFor, biteDelay, strike, away, rules };

/* ---------- the browser wiring: one tap to strike ---------- */

let layer = null;

function api() {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
}

function tapLayer() {
  if (layer && layer.parentNode) return layer;
  try {
    layer = document.createElement("div");
    layer.id = "cast446";
    layer.style.cssText =
      "position:fixed;inset:0;z-index:55;display:none;background:transparent;touch-action:manipulation;-webkit-tap-highlight-color:transparent;";
    layer.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const a = api();
      try {
        a && a.strike446 && a.strike446();
      } catch {}
    });
    document.body.appendChild(layer);
  } catch {}
  return layer;
}

export function poll() {
  const a = api();
  const s = a && a.fish446 ? a.fish446() : null;
  const l = tapLayer();
  if (!l) return null;
  if (!s) {
    l.style.display = "none";
    return null;
  }
  l.style.display = "block";
  const bite = s.phase === "bite";
  l.style.cursor = bite ? "pointer" : "progress";
  return s;
}

function boot() {
  if (typeof window === "undefined") return false;
  try {
    const prev = window.__WYLD_WORLDTICK;
    window.__WYLD_WORLDTICK = (dt, nowMs) => {
      try {
        prev && prev(dt, nowMs);
      } catch {}
      try {
        poll();
      } catch {}
    };
  } catch {}
  return true;
}

if (typeof window !== "undefined") {
  const go = () => boot();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}
