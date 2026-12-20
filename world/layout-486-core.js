/* Build 486 — the new reference set, as plans.

   Jacob's 106 new pictures (p37 to p142) widen the world: the eight main places,
   an open version of each, a second scene in every region's corner, the ranch's
   blossom grove, two more open underground places, and a harbour town. The angles
   (back, left, right) are one place seen from other sides, so they add no plan:
   they are a proof list, checked against the plan that already exists.

   Arrangement only. 478's grade, fog, sky and light are untouched, and so are the
   regions and the kin; only the arrangement is redressed to the pictures.

   The placer is build 480's and 481's, unchanged. Every plan names pieces exactly
   as the game builds them (`kinds` in props-480-core and props-482-core, plus
   `fence`), or a plan-only name listed in the name test with its reason.
*/

import { settle, audit, posOf, laneTo } from "./layout-481-core.js?v=508";
import { laneClear } from "./spacing-480-core.js?v=508";

export const round = (x) => Number(x.toFixed(3));

/* the size each piece stands at, once, so a plan can name it in one word */
const DEFAULTS = {
  arch: { height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
  bridge: { height: 1.2, size: [4.4, 1.2, 4], r: 2.2, source: "roadside" },
  cairn: { height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
  standingStone: { height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65, source: null },
  brazier: { height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
  bannerLamp: { height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
  bridgeRail: { height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
  barrel: { height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
  crate: { height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
  noticeBoard: { height: 2.2, size: [1.6, 2.2, 0.3], r: 0.8, source: null },
  runedCircle: { height: 0.4, size: [1.6, 0.4, 1.6], r: 0.8, source: null },
  runedFloor: { height: 0.4, size: [1.4, 0.4, 1.4], r: 0.7, source: null },
  steps: { height: 0.5, size: [2, 0.5, 1.2], r: 1, source: null },
  cart: { height: 1.6, size: [2, 1.6, 1], r: 1, source: null },
  awning: { height: 1.4, size: [2.4, 1.4, 1.6], r: 1.2, source: null },
  fence: { height: 1.05, size: [2.4, 1.05, 0.12], r: 1.2, source: null },
  // plan-only pieces: the game builds them without a name, but a plan still needs
  // a size and a radius, so they are listed here like the rest
  "well-ring": { height: 0.9, size: [2.7, 0.9, 2.7], r: 1.35, source: "town-props" },
  trough: { height: 0.7, size: [2.2, 0.7, 0.8], r: 1.1, source: null },
  home: { height: 3.2, size: [6, 3.2, 5], r: 3, source: null },
  well: { height: 1.6, size: [2.7, 1.6, 2.7], r: 1.35, source: null },
};

/* three rhythms. Dense is a main place; corner is a second scene; open is a
   stretch of wilderness, where Jacob wants the horizon, not the props. */
const RHYTHM = {
  dense: { land: { z: 8, first: -24, across: 11.5 }, prop: { z: 8, first: -20, across: 6.4 } },
  corner: { land: { z: 9, first: -18, across: 10.5 }, prop: { z: 9, first: -13.5, across: 6.4 } },
  open: { land: { z: 18, first: -18, across: 14 }, prop: { z: 18, first: -9, across: 7.4 } },
};

function build(landmarks, props, rhythm, spread = 0) {
  const r = RHYTHM[rhythm];
  const out = [];
  let n = 0;
  landmarks.forEach((piece, i) => {
    const side = i % 2 ? 1 : -1;
    n += 1;
    out.push({ n, piece, across: round(side * (r.land.across + spread)), along: round(r.land.first + i * r.land.z), ...DEFAULTS[piece] });
  });
  props.forEach((piece, i) => {
    const side = i % 2 ? 1 : -1;
    n += 1;
    out.push({ n, piece, across: round(side * (r.prop.across + spread)), along: round(r.prop.first + i * r.prop.z), ...DEFAULTS[piece] });
  });
  return out;
}

const mk = (key, name, picture, region, rhythm, landmarks, props, width = 4, spread = 0) => ({
  key,
  name,
  picture,
  region,
  centre: [0, 0],
  ground: 0,
  path: { width, points: [[0, 0, 26], [0, 0, -26]] },
  pieces: build(landmarks, props, rhythm, spread),
  doors: [],
});

/* ---- the eight main places (p37 to p44) ---- */
const MAIN = {
  forest: mk(
    "forest",
    "Thornwild Forest",
    "p37",
    "forest",
    "dense",
    ["arch", "bridge", "standingStone", "standingStone", "runedCircle", "cairn", "standingStone"],
    ["barrel", "crate", "bannerLamp", "brazier", "barrel", "cairn"],
  ),
  volcanic: mk(
    "volcanic",
    "Wyrm Caldera",
    "p38",
    "volcanic",
    "dense",
    ["bridge", "arch", "standingStone", "standingStone", "cairn", "standingStone", "cairn"],
    ["brazier", "brazier", "crate", "barrel", "bannerLamp", "cairn"],
  ),
  sea: mk(
    "sea",
    "Tidewater Coast",
    "p39",
    "coast",
    "dense",
    ["arch", "arch", "bridge", "cairn", "cairn", "standingStone", "cairn"],
    ["bannerLamp", "bannerLamp", "crate", "barrel", "cairn", "crate"],
  ),
  alpine: mk(
    "alpine",
    "Frostfall Reach",
    "p40",
    "snow",
    "dense",
    ["steps", "arch", "standingStone", "standingStone", "cairn", "cairn", "standingStone"],
    ["bannerLamp", "crate", "barrel", "brazier", "cairn", "barrel"],
  ),
  desert: mk(
    "desert",
    "Amber Dunes",
    "p41",
    "desert",
    "dense",
    ["arch", "cairn", "standingStone", "standingStone", "cairn", "arch", "cairn"],
    ["crate", "barrel", "crate", "bannerLamp", "barrel", "crate"],
  ),
  underground: mk(
    "underground",
    "The Hollow Deep",
    "p42",
    "cave",
    "dense",
    ["steps", "runedFloor", "runedCircle", "arch", "standingStone", "standingStone", "runedFloor"],
    ["brazier", "brazier", "bannerLamp", "crate", "barrel", "crate"],
  ),
  town: mk(
    "town",
    "Central City",
    "p43",
    "town",
    "dense",
    ["noticeBoard", "runedCircle", "steps", "arch", "well-ring", "noticeBoard", "steps"],
    ["cart", "awning", "barrel", "crate", "bannerLamp", "bannerLamp"],
    5,
    1.4,
  ),
  ranch: mk(
    "ranch",
    "WYLDER RANCH",
    "p44",
    "ranch",
    "dense",
    ["fence", "fence", "fence", "trough", "home", "fence", "well"],
    ["cart", "barrel", "crate", "bannerLamp", "barrel", "crate"],
  ),
};

/* ---- the open wilderness versions (p45 to p52): big sky, far horizon ---- */
const OPEN = {
  forestOpen: mk("forest-open", "Thornwild, open country", "p45", "forest", "open", ["standingStone", "arch", "cairn"], ["bannerLamp", "barrel"]),
  volcanicOpen: mk("volcanic-open", "Caldera, open flow", "p46", "volcanic", "open", ["bridge", "standingStone", "cairn"], ["brazier", "crate"]),
  seaOpen: mk("sea-open", "Tidewater, open shore", "p47", "coast", "open", ["arch", "standingStone", "cairn"], ["bannerLamp", "crate"]),
  alpineOpen: mk("alpine-open", "Frostfall, open snowfield", "p48", "snow", "open", ["standingStone", "cairn", "arch"], ["bannerLamp", "barrel"]),
  desertOpen: mk("desert-open", "Dunes, open sand", "p49", "desert", "open", ["arch", "cairn", "standingStone"], ["crate", "barrel"]),
  undergroundOpen: mk("underground-open", "The deep, open floor", "p50", "cave", "open", ["runedCircle", "standingStone", "runedFloor"], ["brazier", "crate"]),
  townOpen: mk("town-open", "The road out of town", "p51", "town", "open", ["noticeBoard", "arch", "cairn"], ["bannerLamp", "cart"]),
  ranchOpen: mk("ranch-open", "The ranch's far field", "p52", "ranch", "open", ["fence", "trough", "cairn"], ["barrel", "cart"]),
};

/* ---- the ranch's blossom grove (p53 night, p54 dusk) ---- */
const BLOSSOM = mk(
  "ranch-blossom",
  "The ranch's blossom grove",
  "p53",
  "ranch",
  "corner",
  ["standingStone", "standingStone", "runedCircle", "standingStone", "cairn"],
  ["bannerLamp", "bannerLamp", "barrel", "crate"],
);

/* ---- the corner scenes (p55 to p68) ---- */
const CORNER = {
  forestCorner: mk("forest-corner", "The spirit grove", "p55", "forest", "corner", ["standingStone", "standingStone", "runedCircle", "standingStone", "arch"], ["cairn", "barrel", "bannerLamp", "crate"]),
  volcanicCorner: mk("volcanic-corner", "The caldera rim", "p56", "volcanic", "corner", ["brazier", "arch", "standingStone", "cairn", "standingStone"], ["crate", "brazier", "barrel", "cairn"]),
  seaCorner: mk("sea-corner", "The sea cliffs", "p57", "coast", "corner", ["arch", "bridge", "cairn", "standingStone", "cairn"], ["bannerLamp", "crate", "barrel", "cairn"]),
  alpineCorner: mk("alpine-corner", "The alpine ridge", "p58", "snow", "corner", ["steps", "standingStone", "cairn", "standingStone", "arch"], ["bannerLamp", "crate", "barrel", "cairn"]),
  desertCorner: mk("desert-corner", "The desert oasis", "p59", "desert", "corner", ["arch", "cairn", "standingStone", "cairn", "standingStone"], ["crate", "barrel", "crate", "barrel"]),
  undergroundCorner: mk("underground-corner", "The underground hall", "p60", "cave", "corner", ["runedFloor", "steps", "standingStone", "runedCircle", "arch"], ["brazier", "bannerLamp", "crate", "barrel"]),
  forestRiver: mk("forest-river", "The forest river", "p61", "forest", "corner", ["bridge", "cairn", "standingStone", "cairn", "arch"], ["barrel", "crate", "bannerLamp", "cairn"]),
  volcanicAsh: mk("volcanic-ash", "The ash plain", "p62", "volcanic", "corner", ["cairn", "brazier", "standingStone", "arch", "cairn"], ["crate", "barrel", "brazier", "cairn"]),
  seaTidal: mk("sea-tidal", "The tidal shelf", "p63", "coast", "corner", ["arch", "bridge", "standingStone", "cairn", "cairn"], ["crate", "bannerLamp", "barrel", "crate"]),
  alpineMeadow: mk("alpine-meadow", "The high meadow", "p64", "snow", "corner", ["standingStone", "arch", "cairn", "steps", "cairn"], ["bannerLamp", "barrel", "crate", "cairn"]),
  desertBadlands: mk("desert-badlands", "The badlands", "p65", "desert", "corner", ["arch", "standingStone", "cairn", "standingStone", "cairn"], ["crate", "barrel", "crate", "barrel"]),
  undergroundGallery: mk("underground-gallery", "The stone gallery", "p66", "cave", "corner", ["runedCircle", "runedFloor", "standingStone", "standingStone", "steps"], ["brazier", "bannerLamp", "crate", "brazier"]),
  townMeadow: mk("town-corner", "The meadow by the gate", "p67", "town", "corner", ["noticeBoard", "arch", "bannerLamp", "cairn", "steps"], ["cart", "barrel", "crate", "awning"]),
  ranchPaddock: mk("ranch-corner", "The paddock at dusk", "p68", "ranch", "corner", ["fence", "fence", "trough", "fence", "cairn"], ["cart", "barrel", "crate", "bannerLamp"]),
};

/* ---- two more open underground places (p97, p98) ---- */
const DEEP = {
  basin: mk("cave-basin", "The black mirror basin", "p97", "cave", "open", ["runedCircle", "standingStone", "runedFloor"], ["brazier", "crate"]),
  chamber: mk("cave-chamber", "The far chamber", "p98", "cave", "open", ["bridge", "standingStone", "arch"], ["brazier", "bannerLamp"]),
};

/* ---- the harbour town (p96) ---- */
/* It sits in the coast's own town band, at the east end of Tidewater Coast
   (world x 2100). No zone is added, no region moves: the harbour is the coast
   town's second quarter, at the quay where the road meets the water. */
const HARBOUR = mk(
  "harbour",
  "The harbour town",
  "p96",
  "coast",
  "dense",
  ["arch", "noticeBoard", "bridge", "steps", "arch", "standingStone", "cairn"],
  ["cart", "awning", "barrel", "crate", "bannerLamp", "bannerLamp"],
  5,
  1.8,
);

export const SET = { main: MAIN, open: OPEN, corner: CORNER, deep: DEEP };
export const PLACES = { ...MAIN, ...OPEN, blossom: BLOSSOM, ...CORNER, ...DEEP, harbour: HARBOUR };
export const PLACE_KEYS = Object.keys(PLACES);
/* the plan key is what the plan calls itself ("forest-open"); the object key is
   what the file uses. BY_PLAN reads a plan by its own key. */
export const BY_PLAN = Object.fromEntries(PLACE_KEYS.map((k) => [PLACES[k].key, PLACES[k]]));

export const HARBOUR_SITE = {
  place: "harbour",
  zone: "sea",
  zoneName: "Tidewater Coast",
  worldX: 2100,
  where: "the coast town's quay, at the east end of Tidewater Coast",
  moves: "no zone is added and no region moves; the quay takes the coast town band",
};

/* every plan, checked with 480's rules and 481's solver */
export function report(place) {
  const settled = settle(place);
  const aud = audit(place, settled.pieces);
  const lanes = (place.doors.length ? place.doors : [{ from: [place.centre[0], place.centre[1] + 20], to: [place.centre[0], place.centre[1] - 20] }]).map((d) => {
    const solids = settled.pieces.map((p) => ({ pos: [place.centre[0] + p.across, p.height / 2, place.centre[1] + p.along], size: p.size, solid: true }));
    return { from: d.from, to: d.to, clear: laneClear(d.from, d.to, solids) };
  });
  return { settled, aud, lanes };
}

/* ---- the pictures this build reads ---- */
/* 106 pictures, numbered p37 to p142. `what` is what the name of the file says it
   is; `plan` is the plan that picture redresses, or null when it adds no plan. */
export const NEW_PICTURES = [
  { id: "p37", file: "p37-n1-forest.jpg", what: "forest, the main place", plan: "486:forest" },
  { id: "p38", file: "p38-n2-volcanic.jpg", what: "volcanic, the main place", plan: "486:volcanic" },
  { id: "p39", file: "p39-n3-sea.jpg", what: "sea, the main place", plan: "486:sea" },
  { id: "p40", file: "p40-n4-alpine.jpg", what: "alpine, the main place", plan: "486:alpine" },
  { id: "p41", file: "p41-n5-desert.jpg", what: "desert, the main place", plan: "486:desert" },
  { id: "p42", file: "p42-n6-underground.jpg", what: "underground, the main place", plan: "486:underground" },
  { id: "p43", file: "p43-n7-town.jpg", what: "town, the main place", plan: "486:town" },
  { id: "p44", file: "p44-n8-ranch.jpg", what: "ranch, the main place", plan: "486:ranch" },
  { id: "p45", file: "p45-o1-forest-open.jpg", what: "forest, open wilderness", plan: "486:forest-open" },
  { id: "p46", file: "p46-o2-volcanic-open.jpg", what: "volcanic, open wilderness", plan: "486:volcanic-open" },
  { id: "p47", file: "p47-o3-sea-open.jpg", what: "sea, open wilderness", plan: "486:sea-open" },
  { id: "p48", file: "p48-o4-alpine-open.jpg", what: "alpine, open wilderness", plan: "486:alpine-open" },
  { id: "p49", file: "p49-o5-desert-open.jpg", what: "desert, open wilderness", plan: "486:desert-open" },
  { id: "p50", file: "p50-o6-underground-open.jpg", what: "underground, open wilderness", plan: "486:underground-open" },
  { id: "p51", file: "p51-o7-town-open.jpg", what: "town, open wilderness", plan: "486:town-open" },
  { id: "p52", file: "p52-o8-ranch-open.jpg", what: "ranch, open wilderness", plan: "486:ranch-open" },
  { id: "p53", file: "p53-r1-ranch-blossom-night.jpg", what: "the ranch ringed with glowing blossom, night", plan: "486:ranch-blossom" },
  { id: "p54", file: "p54-r2-ranch-blossom-dusk.jpg", what: "the same grove at dusk (second hour, no new place)", plan: "486:ranch-blossom" },
  { id: "p55", file: "p55-x1-forest-grove.jpg", what: "the spirit grove", plan: "486:forest-corner" },
  { id: "p56", file: "p56-x2-volcanic-caldera.jpg", what: "the caldera rim", plan: "486:volcanic-corner" },
  { id: "p57", file: "p57-x3-sea-cliffs.jpg", what: "the sea cliffs with a waterfall", plan: "486:sea-corner" },
  { id: "p58", file: "p58-x4-alpine-ridge.jpg", what: "the alpine ridge", plan: "486:alpine-corner" },
  { id: "p59", file: "p59-x5-desert-oasis.jpg", what: "the desert oasis", plan: "486:desert-corner" },
  { id: "p60", file: "p60-x6-underground-hall.jpg", what: "the underground hall with a waterfall", plan: "486:underground-corner" },
  { id: "p61", file: "p61-y1-forest-river.jpg", what: "the forest river", plan: "486:forest-river" },
  { id: "p62", file: "p62-y2-volcanic-ash.jpg", what: "the ash plain", plan: "486:volcanic-ash" },
  { id: "p63", file: "p63-y3-sea-tidal.jpg", what: "the tidal shelf", plan: "486:sea-tidal" },
  { id: "p64", file: "p64-y4-alpine-meadow.jpg", what: "the high meadow", plan: "486:alpine-meadow" },
  { id: "p65", file: "p65-y5-desert-badlands.jpg", what: "the badlands", plan: "486:desert-badlands" },
  { id: "p66", file: "p66-y6-underground-gallery.jpg", what: "the stone gallery", plan: "486:underground-gallery" },
  { id: "p67", file: "p67-y7-town-square.jpg", what: "the meadow by the town gate", plan: "486:town-corner" },
  { id: "p68", file: "p68-y8-ranch-paddock.jpg", what: "the paddock at dusk", plan: "486:ranch-corner" },
  { id: "p95", file: "p95-t1-town-square-high.jpg", what: "the town square from a high corner: proof of 479's square, no new plan", plan: "479:square" },
  { id: "p96", file: "p96-t2-harbour-town.jpg", what: "a second town: the harbour with a wide quay, a lighthouse and moored boats", plan: "486:harbour" },
  { id: "p97", file: "p97-u1-underground-basin.jpg", what: "the vast basin with a black mirror lake", plan: "486:cave-basin" },
  { id: "p98", file: "p98-u2-underground-chamber.jpg", what: "the colossal chamber with a far stone bridge and light shafts", plan: "486:cave-chamber" },
];

/* the same eight places from four sides: one place, other angles, proof only */
export const ANGLES = {
  back: ["p69", "p70", "p71", "p72", "p73", "p74", "p75", "p76", "p77", "p78"],
  left: ["p79", "p80", "p81", "p82", "p83", "p84", "p85", "p86"],
  right: ["p87", "p88", "p89", "p90", "p91", "p92", "p93", "p94"],
  rule: "one place seen from other sides; each is checked against the plan that exists and never becomes a second place",
};

/* ---- gear and items: reference only, nothing is built from them yet ---- */
export const GEAR = [
  { id: "p99", file: "p99-e1-male-armour.jpg", what: "male armour set, front" },
  { id: "p100", file: "p100-e2-weapons.jpg", what: "weapons, front" },
  { id: "p101", file: "p101-e3-female-armour.jpg", what: "female armour set, front" },
  { id: "p102", file: "p102-e4-female-weapons.jpg", what: "female weapon set, front" },
  { id: "p103", file: "p103-e5-male-armour-back.jpg", what: "male armour set, back" },
  { id: "p104", file: "p104-e6-female-armour-back.jpg", what: "female armour set, back" },
  { id: "p105", file: "p105-e7-weapons-back.jpg", what: "weapon set, back" },
  { id: "p106", file: "p106-e8-exotic-male.jpg", what: "exotic male set, front" },
  { id: "p107", file: "p107-e9-exotic-female.jpg", what: "exotic female set, front" },
  { id: "p108", file: "p108-e10-exotic-weapons.jpg", what: "exotic weapon set" },
  { id: "p109", file: "p109-w1-female-wild-a.jpg", what: "wild female set A, bare-armed" },
  { id: "p110", file: "p110-w2-female-wild-b.jpg", what: "wild female set B" },
  { id: "p111", file: "p111-w3-male-wild.jpg", what: "wild male set" },
  { id: "p112", file: "p112-w4-wild-weapons-a.jpg", what: "rough hand-made weapons A" },
  { id: "p113", file: "p113-w5-wild-weapons-b.jpg", what: "rough hand-made weapons B" },
  { id: "p114", file: "p114-w6-keeper-hero.jpg", what: "the keeper in the wild set, full figure" },
  { id: "p115", file: "p115-k1-skirts-a.jpg", what: "cute skirt set A" },
  { id: "p116", file: "p116-k2-skirts-b.jpg", what: "cute skirt set B" },
  { id: "p117", file: "p117-k3-skirts-c.jpg", what: "cute skirt set C" },
  { id: "p118", file: "p118-k4-petal-hero.jpg", what: "petal skirt keeper, full figure" },
  { id: "p119", file: "p119-k5-violet-hero.jpg", what: "violet skirt keeper, full figure" },
  { id: "p120", file: "p120-k6-skirts-back.jpg", what: "skirt sets, back" },
  { id: "p121", file: "p121-g1-tech-skirts-a.jpg", what: "tech adventurer outfit, skirt A" },
  { id: "p122", file: "p122-g2-tech-skirts-b.jpg", what: "tech adventurer outfit, skirt B" },
  { id: "p123", file: "p123-g3-tech-skirt-hero.jpg", what: "tech adventurer, full figure" },
  { id: "p124", file: "p124-g4-tech-skirt-back.jpg", what: "tech adventurer, back" },
  { id: "p125", file: "p125-b1-animeboy-outfits-a.jpg", what: "anime boy keeper outfits A" },
  { id: "p126", file: "p126-b2-animeboy-outfits-b.jpg", what: "anime boy keeper outfits B" },
  { id: "p127", file: "p127-b3-animeboy-hero.jpg", what: "anime boy keeper, full figure" },
  { id: "p128", file: "p128-b4-animeboy-back.jpg", what: "anime boy keeper, back" },
  { id: "p129", file: "p129-f1-pond-fish.jpg", what: "six pond fish" },
  { id: "p130", file: "p130-f2-sea-fish.jpg", what: "six sea fish" },
  { id: "p131", file: "p131-f3-raw-foods.jpg", what: "raw foods" },
  { id: "p132", file: "p132-f4-cooked-crops.jpg", what: "cooked dishes and grown crops" },
  { id: "p133", file: "p133-f5-tackle.jpg", what: "fishing tackle" },
  { id: "p134", file: "p134-f6-kin-treats.jpg", what: "kin treats" },
  { id: "p135", file: "p135-h1-gathering-tools.jpg", what: "gathering tools" },
  { id: "p136", file: "p136-h2-workshop-tools.jpg", what: "workshop tools" },
  { id: "p137", file: "p137-h3-ranch-tools.jpg", what: "ranch tools" },
  { id: "p138", file: "p138-h4-travel-gear.jpg", what: "travel gear, the tent included" },
  { id: "p139", file: "p139-c1-caravan-carts.jpg", what: "three caravan cart designs" },
  { id: "p140", file: "p140-c2-caravan-wagon.jpg", what: "the wagon with two pack kin harnessed" },
  { id: "p141", file: "p141-c3-caravan-station.jpg", what: "a caravan station at night" },
  { id: "p142", file: "p142-c4-road-markers.jpg", what: "four road markers" },
];
