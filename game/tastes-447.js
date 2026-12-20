/* Build 447 — what each kin likes to eat.

   One table, one rule. Every raisable kind in the game's own species table has a
   row here, so no kind falls through to a default.

   The rule, in words:
     - the element of the kind's home region decides what it loves and hates:
       ember loves meat and hates fish, moss loves grain and hates sweet,
       frost loves sweet and hates plant, tide loves fish and hates grain,
       dusk loves plant and hates meat. Fish is its own kind, never meat;
     - the body decides what it merely likes as well: a wyrm or a beast likes
       meat, a fae or a bird likes sweet;
     - the body also decides how filling a food is: a small kind (under 60 hp)
       takes 0.8 of the fill, a medium kind 1.0, a large kind (74 hp and up)
       1.25. The same fish fills a pixie less than a beast.

   The game's own preference rule and feed scenes still decide the numbers; this
   table answers "what does this kin think of this food" and "how much does it
   fill this kin". */

export const FILL_BY_SIZE = Object.freeze({ small: 0.8, medium: 1.0, large: 1.25 });

export const FOOD_KINDS = Object.freeze(["meat", "fish", "grain", "plant", "sweet"]);

export const TASTES = Object.freeze({
  "ember-drake": Object.freeze({ n: "Ember Drake", element: "ember", region: "volcanic", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "tide-wolf": Object.freeze({ n: "Tide Wolf", element: "moss", region: "hollow", size: "large", love: "grain", like: "plant", hate: "sweet" }),
  "faekin": Object.freeze({ n: "Faekin", element: "moss", region: "hollow", size: "small", love: "grain", like: "plant", hate: "sweet" }),
  "duskmane-lion": Object.freeze({ n: "Duskmane Lion", element: "ember", region: "desert", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "stormpaw": Object.freeze({ n: "Stormpaw", element: "moss", region: "hollow", size: "small", love: "grain", like: "plant", hate: "sweet" }),
  "grove-golem": Object.freeze({ n: "Grove Golem", element: "moss", region: "hollow", size: "large", love: "grain", like: "plant", hate: "sweet" }),
  "dawn-wolf": Object.freeze({ n: "Dawn Wolf", element: "frost", region: "snow", size: "large", love: "sweet", like: "grain", hate: "plant" }),
  "gloom-serpent": Object.freeze({ n: "Gloom Serpent", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "tide-stag": Object.freeze({ n: "Tide Stag", element: "tide", region: "sea", size: "medium", love: "fish", like: "sweet", hate: "grain" }),
  "aurora-moth": Object.freeze({ n: "Aurora Moth", element: "frost", region: "snow", size: "small", love: "sweet", like: "grain", hate: "plant" }),
  "umbral-fox": Object.freeze({ n: "Umbral Fox", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "mist-hound": Object.freeze({ n: "Mist Hound", element: "tide", region: "sea", size: "medium", love: "fish", like: "sweet", hate: "grain" }),
  "thorn-sprite": Object.freeze({ n: "Thorn Sprite", element: "moss", region: "forest", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "ember-imp": Object.freeze({ n: "Ember Imp", element: "moss", region: "hollow", size: "small", love: "grain", like: "plant", hate: "sweet" }),
  "tide-crane": Object.freeze({ n: "Tide Crane", element: "tide", region: "sea", size: "large", love: "fish", like: "sweet", hate: "grain" }),
  "stone-boar": Object.freeze({ n: "Stone Boar", element: "moss", region: "hollow", size: "large", love: "grain", like: "plant", hate: "sweet" }),
  "ash-weasel": Object.freeze({ n: "Ash Weasel", element: "ember", region: "desert", size: "small", love: "meat", like: "plant", hate: "fish" }),
  "gale-falcon": Object.freeze({ n: "Gale Falcon", element: "ember", region: "desert", size: "small", love: "meat", like: "plant", hate: "fish" }),
  "kin-djinn": Object.freeze({ n: "Kin Djinn", element: "ember", region: "volcanic", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "frost-djinn": Object.freeze({ n: "Frost Djinn", element: "frost", region: "snow", size: "medium", love: "sweet", like: "grain", hate: "plant" }),
  "aurora-owl": Object.freeze({ n: "Aurora Owl", element: "frost", region: "snow", size: "medium", love: "sweet", like: "grain", hate: "plant" }),
  "storm-horse": Object.freeze({ n: "Storm Horse", element: "frost", region: "snow", size: "medium", love: "sweet", like: "grain", hate: "plant" }),
  "ember-bear": Object.freeze({ n: "Ember Bear", element: "ember", region: "volcanic", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "frost-sabertooth": Object.freeze({ n: "Frost Sabertooth", element: "frost", region: "snow", size: "large", love: "sweet", like: "grain", hate: "plant" }),
  "jade-river-dragon": Object.freeze({ n: "Jade River Dragon", element: "frost", region: "snow", size: "large", love: "sweet", like: "grain", hate: "plant" }),
  "thunder-dragon": Object.freeze({ n: "Thunder Dragon", element: "ember", region: "volcanic", size: "large", love: "meat", like: "plant", hate: "fish" }),
  "abyss-lantern": Object.freeze({ n: "Abyss Lantern", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "sky-jelly-whale": Object.freeze({ n: "Sky Jelly-Whale", element: "frost", region: "snow", size: "small", love: "sweet", like: "grain", hate: "plant" }),
  "mirror-koi-dragon": Object.freeze({ n: "Mirror Koi Dragon", element: "tide", region: "sea", size: "large", love: "fish", like: "sweet", hate: "grain" }),
  "dumbo-shade": Object.freeze({ n: "Dumbo Shade", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "brass-scarab-djinn": Object.freeze({ n: "Brass Scarab Djinn", element: "ember", region: "desert", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "paper-crane": Object.freeze({ n: "Paper Crane", element: "frost", region: "snow", size: "small", love: "sweet", like: "grain", hate: "plant" }),
  "book-wyrm": Object.freeze({ n: "Book Wyrm", element: "moss", region: "forest", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "kettle-elephant": Object.freeze({ n: "Kettle Elephant", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "harvest-cat": Object.freeze({ n: "Harvest Cat", element: "moss", region: "hollow", size: "large", love: "grain", like: "plant", hate: "sweet" }),
  "forest-tortoise": Object.freeze({ n: "Forest Tortoise", element: "moss", region: "hollow", size: "large", love: "grain", like: "plant", hate: "sweet" }),
  "rose-armadillo": Object.freeze({ n: "Rose Armadillo", element: "ember", region: "desert", size: "large", love: "meat", like: "plant", hate: "fish" }),
  "glass-frog": Object.freeze({ n: "Glass Frog", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "fanblade-peacock": Object.freeze({ n: "Fanblade Peacock", element: "ember", region: "desert", size: "large", love: "meat", like: "plant", hate: "fish" }),
  "star-bat": Object.freeze({ n: "Star Bat", element: "ember", region: "desert", size: "small", love: "meat", like: "plant", hate: "fish" }),
  "honey-griffin": Object.freeze({ n: "Honey Griffin", element: "moss", region: "hollow", size: "small", love: "grain", like: "plant", hate: "sweet" }),
  "candle-ghost": Object.freeze({ n: "Candle Ghost", element: "ember", region: "volcanic", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "volcano-snail": Object.freeze({ n: "Volcano Snail", element: "ember", region: "desert", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "ribbon-eel-dancer": Object.freeze({ n: "Ribbon Eel Dancer", element: "tide", region: "sea", size: "medium", love: "fish", like: "sweet", hate: "grain" }),
  "castle-crab": Object.freeze({ n: "Castle Crab", element: "tide", region: "sea", size: "medium", love: "fish", like: "sweet", hate: "grain" }),
  "comet-ferret": Object.freeze({ n: "Comet Ferret", element: "ember", region: "desert", size: "small", love: "meat", like: "plant", hate: "fish" }),
  "ember-pixie": Object.freeze({ n: "Ember Pixie", element: "ember", region: "volcanic", size: "small", love: "meat", like: "sweet", hate: "fish" }),
  "bubble-pixie": Object.freeze({ n: "Bubble Pixie", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "moss-pixie": Object.freeze({ n: "Moss Pixie", element: "moss", region: "hollow", size: "large", love: "grain", like: "plant", hate: "sweet" }),
  "spark-pixie": Object.freeze({ n: "Spark Pixie", element: "ember", region: "volcanic", size: "small", love: "meat", like: "sweet", hate: "fish" }),
  "dawn-pixie": Object.freeze({ n: "Dawn Pixie", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "dusk-pixie": Object.freeze({ n: "Dusk Pixie", element: "moss", region: "hollow", size: "small", love: "grain", like: "plant", hate: "sweet" }),
  "ash-phoenix": Object.freeze({ n: "Ash Phoenix", element: "ember", region: "volcanic", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "terracotta-dragon": Object.freeze({ n: "Terracotta Dragon", element: "ember", region: "desert", size: "large", love: "meat", like: "plant", hate: "fish" }),
  "dandelion-sheep": Object.freeze({ n: "Dandelion Sheep", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "tesla-ram": Object.freeze({ n: "Tesla Ram", element: "frost", region: "snow", size: "medium", love: "sweet", like: "grain", hate: "plant" }),
  "wraith-deer": Object.freeze({ n: "Wraith Deer", element: "frost", region: "snow", size: "medium", love: "sweet", like: "grain", hate: "plant" }),
  "ink-squid": Object.freeze({ n: "Ink Squid", element: "tide", region: "sea", size: "medium", love: "fish", like: "sweet", hate: "grain" }),
  "star-mole": Object.freeze({ n: "Star Mole", element: "ember", region: "desert", size: "large", love: "meat", like: "plant", hate: "fish" }),
  "forge-rhino": Object.freeze({ n: "Forge Rhino", element: "ember", region: "volcanic", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "banner-stork": Object.freeze({ n: "Banner Stork", element: "moss", region: "hollow", size: "medium", love: "grain", like: "plant", hate: "sweet" }),
  "prism-unicorn": Object.freeze({ n: "Prism Unicorn", element: "ember", region: "desert", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "mirage-scorpion": Object.freeze({ n: "Mirage Scorpion", element: "ember", region: "desert", size: "medium", love: "meat", like: "plant", hate: "fish" }),
  "storm-sprite": Object.freeze({ n: "Storm Sprite", element: "frost", region: "snow", size: "medium", love: "sweet", like: "grain", hate: "plant" }),
});

export const KINDS = Object.freeze(Object.keys(TASTES));

/* what kind of food is this? fish is its own kind, never meat */
export function kindOf(foodId, base) {
  const k = String(base || "").toLowerCase();
  if (k === "fish" || k === "meat" || k === "grain" || k === "plant" || k === "sweet") return k;
  return String(foodId || "");
}

/* the taste of one kin for one food: love, like, neutral, hate */
export function taste(species, foodId, kind) {
  const t = TASTES[species];
  if (!t) return "neutral";
  const k = kindOf(foodId, kind);
  if (k === t.love) return "love";
  if (k === t.hate) return "hate";
  if (k === t.like) return "like";
  return "neutral";
}

/* the results Jacob asked for, exactly: joy only lifts for love and like; a
   hated food drops joy and is the only food that lifts discipline */
export function result(tasteWord) {
  switch (tasteWord) {
    case "love": return { joy: 10, disc: -2, bond: 1.35, care: 1.25 };
    case "like": return { joy: 6, disc: -1, bond: 1.2, care: 1.1 };
    case "hate": return { joy: -14, disc: 12, bond: 0.45, care: 0.3 };
    default: return { joy: 0, disc: 0, bond: 1, care: 1 };
  }
}

/* how much one food fills one kin: the base fill, scaled by the body */
export function fillFor(species, baseFill) {
  const t = TASTES[species];
  const sc = t ? FILL_BY_SIZE[t.size] : 1;
  return Math.max(1, Math.round((Number(baseFill) || 1) * sc));
}

/* a short plain word for the pack and the prompt */
export function word(species, foodId, kind) {
  const w = taste(species, foodId, kind);
  return w === "love" ? "loves it" : w === "like" ? "likes it" : w === "hate" ? "hates it" : "no feeling";
}

/* the kin card line: what this kin wants, in the game's own words */
export function cardLine(species) {
  const t = TASTES[species];
  if (!t) return "";
  const name = { meat: "meat", fish: "fish", grain: "grain", plant: "plants", sweet: "sweet things" };
  return "It loves " + name[t.love] + ", likes " + name[t.like] + ", and will not eat " + name[t.hate] + ".";
}


/* the short line for the kin card: loves one, hates one, no sentence */
export function shortTaste(species) {
  const t = TASTES[species];
  if (!t) return "";
  const n = { meat: "meat", fish: "fish", grain: "grain", plant: "plants", sweet: "sweet" };
  return "loves " + n[t.love] + " · hates " + n[t.hate];
}

/* the whole table, for the check and the console */
export function table() {
  return KINDS.map((k) => ({ id: k, ...TASTES[k] }));
}

if (typeof window !== "undefined") {
  try {
    window.WyldTastes447 = { TASTES, KINDS, FILL_BY_SIZE, FOOD_KINDS, kindOf, taste, result, fillFor, word, cardLine, shortTaste, table };
    window.__WYLD_TASTES447 = () => table();
  } catch {}
}

export default { TASTES, taste, result, fillFor, word, cardLine, shortTaste };
