/* Build 442 — the tier Jacob picks by hand.

   He has to test his own phone at each tier. The link can say
   ?tier=low, ?tier=med, ?tier=high or ?tier=auto, and the choice is kept so a
   plain reload also honours it.

   Pure on purpose: no window, no localStorage, no three. site/game/mobile-look.js
   is the owner that applies the answer through the same tier table it already
   uses. This file only decides which word wins.

   Rules:
   - the link wins over the kept value, so a new link always takes effect;
   - "auto" forgets the pin and lets the hardware profile choose;
   - anything else is not a tier word and is ignored. */

export const KEY = "wyld.tier442";

export const WORDS = {
  low: "low",
  med: "medium",
  medium: "medium",
  high: "high",
  auto: "auto",
};

/* which word is in force: {word, tier, from} or null when nobody asked */
export function wanted(query, stored) {
  let word = "";
  let from = "";
  const q = query ? String(query) : "";
  if (q) {
    word = q.toLowerCase();
    from = "link";
  }
  if (!word || !(word in WORDS)) {
    const s = stored ? String(stored).toLowerCase() : "";
    if (s && s in WORDS) {
      word = s;
      from = "kept";
    }
  }
  if (!word || !(word in WORDS)) return null;
  return { word, tier: WORDS[word], from };
}

/* what to keep: a real word stays, auto wipes the pin */
export function keep(word) {
  if (!word || !(word in WORDS)) return null;
  return word === "auto" ? null : WORDS[word];
}

/* a small, honest label for the screen and the file name */
export function label(w) {
  if (!w) return "auto";
  return w.word === "med" ? "medium" : w.word;
}

export default { KEY, WORDS, wanted, keep, label };
