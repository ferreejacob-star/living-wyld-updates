/* Build 487 — the places get their names, and each one sits on the road.

   Jacob's list: 37 places with names, one per stretch of its region's main road,
   60 to 80 m apart, so the road reads as a journey and no stretch is empty. The
   training ground is seven areas of its own beside the ranch, and five interiors
   are planned inside, with a door on the town or ranch street.

   Arrangement only. 478's grade and the regions themselves do not change: the
   ground, the sky and the light stay, and only the arrangement is redressed.

   A place is still a piece list on a lane. What is new is `where`: the world spot
   the place sits at, taken from the region's own road. The plans of 486 stay as
   they are and keep their pictures; this file is the map that gives them names and
   positions, and it adds the places that had none.
*/

import { settle, audit } from "./layout-481-core.js?v=508";
import { laneClear } from "./spacing-480-core.js?v=508";

export const round = (x) => Number(x.toFixed(3));

/* the world x of each region's road, from the game's own zones */
export const REGION_ROAD = {
  town: 0,
  desert: 420,
  snow: 840,
  volcanic: 1260,
  forest: 1680,
  cave: 1514,
  coast: 2100,
  ranch: 0,
};

/* the size each piece stands at, as in 486 */
const DEFAULTS = {
  noticeBoard: { height: 2.2, size: [1.6, 2.2, 0.3], r: 0.8 },
  barrel: { height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35 },
  crate: { height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4 },
  standingStone: { height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65 },
  runedCircle: { height: 0.4, size: [3.2, 0.4, 3.2], r: 1.2 },
  runedFloor: { height: 0.4, size: [2.8, 0.4, 2.8], r: 1.2 },
  steps: { height: 0.5, size: [2, 0.5, 1.2], r: 1 },
  brazier: { height: 1, size: [0.8, 1, 0.8], r: 0.4 },
  bannerLamp: { height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2 },
  cart: { height: 1.6, size: [2, 1.6, 1], r: 1 },
  awning: { height: 1.4, size: [2.4, 1.4, 1.6], r: 1.2 },
  bridgeRail: { height: 1.05, size: [3, 1.05, 0.2], r: 1.5 },
  fence: { height: 1.05, size: [2.4, 1.05, 0.12], r: 1.2 },
};

/* three rhythms. road is a stretch of a region's road; wide is the training
   ground, where a person must be able to stand beside a station and talk; hall is
   an interior, where there is no road, only a floor and a door. */
const RHYTHM = {
  road: { land: { z: 10, first: -20, across: 8 }, prop: { z: 10, first: -15, across: 4.4 } },
  wide: { land: { z: 22, first: -44, across: 12 }, prop: { z: 22, first: -33, across: 7 } },
  hall: { land: { z: 9, first: -18, across: 4.5 }, prop: { z: 9, first: -13.5, across: 7 } },
};

function build(landmarks, props, rhythm, width) {
  const r = RHYTHM[rhythm];
  // every piece keeps clear of the road edge, so the wider the road the wider the row
  const pad = width / 2;
  const out = [];
  let n = 0;
  landmarks.forEach((piece, i) => {
    n += 1;
    out.push({ n, piece, across: round((i % 2 ? 1 : -1) * (r.land.across + pad)), along: round(r.land.first + i * r.land.z), ...DEFAULTS[piece] });
  });
  props.forEach((piece, i) => {
    n += 1;
    out.push({ n, piece, across: round((i % 2 ? 1 : -1) * (r.prop.across + pad)), along: round(r.prop.first + i * r.prop.z), ...DEFAULTS[piece] });
  });
  return { pieces: out, width };
}

/* one place on the road */
function place(key, name, picture, region, rhythm, landmarks, props, step, index, opts = {}) {
  const width = opts.width || 4;
  const { pieces } = build(landmarks, props, rhythm, width);
  const road = REGION_ROAD[region];
  const x = opts.x != null ? opts.x : road + (index + 1) * step;
  const z = opts.z || 0;
  return {
    key,
    name,
    picture,
    region,
    rhythm,
    centre: [x, z],
    ground: 0,
    path: opts.path || { width, points: [[x, 0, z + 26], [x, 0, z - 26]] },
    pieces,
    doors: opts.doors || [],
    where: opts.where || "on the " + region + " road, " + (index + 1) * step + " m from the region's centre",
  };
}

/* ---- the named places, in road order ---- */
export const ROAD = {};

/* forest, 60 m apart from its centre */
ROAD.logfallGlade = place("logfall-glade", "Logfall Glade", "p37", "forest", "road", ["bridgeRail", "standingStone", "steps"], ["standingStone", "barrel", "bannerLamp"], 60, 0);
ROAD.longmeadowVerge = place("longmeadow-verge", "Longmeadow Verge", "p45", "forest", "road", ["standingStone", "standingStone"], ["bannerLamp", "barrel"], 60, 1, { width: 4 });
ROAD.hushgrove = place("hushgrove", "Hushgrove", "p55", "forest", "road", ["standingStone", "runedCircle", "steps"], ["brazier", "standingStone", "bannerLamp"], 60, 2);
ROAD.reedwaterCrossing = place("reedwater-crossing", "Reedwater Crossing", "p61", "forest", "road", ["bridgeRail", "standingStone", "standingStone"], ["barrel", "crate", "bannerLamp"], 60, 3);
ROAD.rangerOutpost = place("ranger-outpost", "Ranger Outpost", "p159", "forest", "road", ["noticeBoard", "fence", "steps"], ["crate", "barrel", "bannerLamp"], 60, 4);
ROAD.foragingThicket = place("foraging-thicket", "Foraging Thicket", "p160", "forest", "road", ["standingStone", "standingStone"], ["barrel", "crate"], 60, 5);

/* volcanic */
ROAD.emberflowGorge = place("emberflow-gorge", "Emberflow Gorge", "p38", "volcanic", "road", ["bridgeRail", "steps", "standingStone"], ["brazier", "standingStone", "crate"], 60, 0);
ROAD.ashseaReach = place("ashsea-reach", "Ashsea Reach", "p46", "volcanic", "road", ["standingStone", "standingStone"], ["brazier", "crate"], 60, 1);
ROAD.cinderhollow = place("cinderhollow", "Cinderhollow", "p62", "volcanic", "road", ["brazier", "standingStone", "standingStone"], ["crate", "barrel", "brazier"], 60, 2);
ROAD.volcanicMine = place("volcanic-mine-mouth", "Volcanic Mine Mouth", "p161", "volcanic", "road", ["steps", "standingStone", "standingStone"], ["crate", "barrel", "brazier"], 60, 3);

/* coast */
ROAD.coralCove = place("coral-cove", "Coral Cove", "p39", "coast", "road", ["steps", "steps", "standingStone"], ["bannerLamp", "crate", "standingStone"], 60, 0);
ROAD.longstrand = place("longstrand", "Longstrand", "p47", "coast", "road", ["standingStone", "standingStone"], ["bannerLamp", "barrel"], 60, 1);
ROAD.fallshearCliffs = place("fallshear-cliffs", "Fallshear Cliffs", "p57", "coast", "road", ["steps", "bridgeRail", "standingStone"], ["bannerLamp", "crate", "standingStone"], 60, 2);
ROAD.mirrorflats = place("mirrorflats", "Mirrorflats", "p63", "coast", "road", ["standingStone", "standingStone", "steps"], ["crate", "barrel", "bannerLamp"], 60, 3);
ROAD.seaFishingDock = place("sea-fishing-dock", "Sea Fishing Dock", "p162", "coast", "road", ["bridgeRail", "steps", "standingStone"], ["barrel", "crate", "bannerLamp"], 60, 4, { width: 5 });
ROAD.saltmarshQuay = place("saltmarsh-quay", "Saltmarsh Quay", "p96", "coast", "wide", ["steps", "noticeBoard", "bridgeRail", "steps"], ["cart", "awning", "barrel", "crate"], 60, 5, { x: 2100, width: 5, where: "the coast town's quay, at the region's own centre (world x 2100); the harbour town of 486 stays here" });

/* alpine */
ROAD.frostgateHollow = place("frostgate-hollow", "Frostgate Hollow", "p40", "snow", "road", ["steps", "steps", "standingStone"], ["bannerLamp", "crate", "standingStone"], 60, 0);
ROAD.whitewindVale = place("whitewind-vale", "Whitewind Vale", "p48", "snow", "road", ["standingStone", "standingStone"], ["bannerLamp", "barrel"], 60, 1);
ROAD.glassfallRidge = place("glassfall-ridge", "Glassfall Ridge", "p58", "snow", "road", ["steps", "standingStone", "standingStone"], ["bannerLamp", "crate", "standingStone"], 60, 2);
ROAD.sunmeadowBowl = place("sunmeadow-bowl", "Sunmeadow Bowl", "p64", "snow", "road", ["standingStone", "steps", "standingStone"], ["bannerLamp", "barrel", "crate"], 60, 3);
ROAD.alpineCamp = place("alpine-pass-camp", "Alpine Pass Camp", "p163", "snow", "road", ["steps", "fence", "standingStone"], ["crate", "barrel", "bannerLamp"], 60, 4);

/* desert */
ROAD.amberduneReach = place("amberdune-reach", "Amberdune Reach", "p41", "desert", "road", ["steps", "standingStone", "standingStone"], ["crate", "barrel", "bannerLamp"], 60, 0);
ROAD.longSands = place("the-long-sands", "The Long Sands", "p49", "desert", "road", ["standingStone", "standingStone"], ["crate", "barrel"], 60, 1);
ROAD.palewaterOasis = place("palewater-oasis", "Palewater Oasis", "p59", "desert", "road", ["steps", "standingStone", "standingStone"], ["barrel", "crate", "bannerLamp"], 60, 2);
ROAD.redfinBadlands = place("redfin-badlands", "Redfin Badlands", "p65", "desert", "road", ["steps", "standingStone", "standingStone"], ["crate", "barrel", "crate"], 60, 3);
ROAD.caravanWaystation = place("caravan-waystation", "Caravan Waystation", "p164", "desert", "road", ["steps", "noticeBoard", "fence"], ["cart", "crate", "barrel", "bannerLamp"], 60, 4, { width: 7 });

/* underground, down its own side branch so no place crosses into the forest */
ROAD.lanternSpan = place("lantern-span", "Lantern Span", "p42", "cave", "road", ["bridgeRail", "runedFloor", "standingStone"], ["brazier", "bannerLamp", "crate"], 60, 0, { x: 1514, z: -60 });
ROAD.vastdarkFloor = place("vastdark-floor", "Vastdark Floor", "p50", "cave", "road", ["runedCircle", "standingStone"], ["brazier", "crate"], 60, 1, { x: 1514, z: -120 });
ROAD.fallsongHall = place("fallsong-hall", "Fallsong Hall", "p60", "cave", "road", ["runedFloor", "steps", "steps"], ["brazier", "crate", "barrel"], 60, 2, { x: 1514, z: -180 });
ROAD.violetGallery = place("violet-gallery", "Violet Gallery", "p66", "cave", "road", ["runedCircle", "standingStone", "steps"], ["brazier", "bannerLamp", "crate"], 60, 3, { x: 1514, z: -240 });
ROAD.blackmirrorBasin = place("blackmirror-basin", "Blackmirror Basin", "p97", "cave", "road", ["runedCircle", "standingStone"], ["brazier", "crate"], 60, 4, { x: 1514, z: -300 });
ROAD.greatVault = place("the-great-vault", "The Great Vault", "p98", "cave", "road", ["bridgeRail", "standingStone", "steps"], ["brazier", "bannerLamp"], 60, 5, { x: 1514, z: -360 });
ROAD.undergroundMine = place("underground-mine", "Underground Mine", "p165", "cave", "road", ["steps", "steps", "standingStone"], ["crate", "barrel", "brazier"], 60, 6, { x: 1514, z: -420 });

/* town */
ROAD.lanternRow = place("lantern-row", "Lantern Row", "p43", "town", "road", ["noticeBoard", "bannerLamp", "steps"], ["cart", "awning", "barrel"], 60, 0, { width: 7 });
ROAD.gatefieldRoad = place("gatefield-road", "Gatefield Road", "p51", "town", "road", ["noticeBoard", "steps", "standingStone"], ["bannerLamp", "cart"], 60, 1);
ROAD.fountainSquare = place("fountain-square", "Fountain Square", "p67", "town", "road", ["runedCircle", "steps", "runedCircle"], ["barrel", "crate", "bannerLamp"], 60, 2, { width: 5 });
ROAD.trainingYard = place("training-yard", "Training Yard", "p166", "town", "wide", ["noticeBoard", "fence", "steps"], ["cart", "barrel", "crate"], 60, 3, { width: 5 });

/* ranch: west of the town centre, so the two never share a stretch */
ROAD.homeYard = place("home-yard", "Home Yard", "p44", "ranch", "road", ["fence", "noticeBoard", "runedFloor"], ["cart", "barrel", "bannerLamp"], -60, 0, { where: "on the ranch road, 60 m west of the town centre" });
ROAD.blossomMeadow = place("blossom-meadow", "Blossom Meadow", "p52", "ranch", "road", ["fence", "standingStone", "standingStone"], ["barrel", "cart"], -60, 1);
ROAD.blossomRing = place("blossom-ring", "Blossom Ring", "p53", "ranch", "road", ["standingStone", "standingStone", "runedCircle"], ["bannerLamp", "bannerLamp", "crate"], -60, 2);
ROAD.northPaddock = place("north-paddock", "North Paddock", "p68", "ranch", "road", ["fence", "runedFloor", "standingStone"], ["cart", "barrel"], -60, 3);

/* ---- the training ground: seven areas, each roomy ---- */
export const TRAINING = {};
const TG = { x: -300, width: 6 };
TRAINING.yard = place("training-ground", "Training Ground", "p173", "ranch", "wide", ["noticeBoard", "standingStone", "steps", "fence"], ["cart", "barrel", "bannerLamp"], 0, 0, { x: TG.x, z: -60, width: 6, where: "beside the ranch, its own wide yard at world x -300, 60 m past the North Paddock" });
TRAINING.detail = place("station-detail", "Training Detail Station", "p174", "ranch", "wide", ["steps", "standingStone"], ["crate", "barrel"], 0, 0, { x: TG.x, z: -160, width: 6, where: "the yard's detail station, 100 m on from the yard" });
TRAINING.pen = place("kin-pen", "Kin Pen", "p175", "ranch", "wide", ["fence", "fence", "runedFloor"], ["barrel"], 0, 0, { x: TG.x, z: -280, width: 6, where: "its own pen, 120 m past the detail station" });
TRAINING.falls = place("training-falls", "Training Falls", "p176", "ranch", "wide", ["standingStone", "runedCircle", "steps"], ["brazier"], 0, 0, { x: TG.x, z: -400, width: 6, where: "the waterfall and its meditation stone, its own area" });
TRAINING.hill = place("strength-hill", "Strength Hill", "p177", "ranch", "wide", ["standingStone", "standingStone", "steps"], ["crate"], 0, 0, { x: TG.x, z: -520, width: 6, where: "the hill with the boulders, its own area" });
TRAINING.lift = place("lifting-station", "Lifting Station", "p178", "ranch", "wide", ["steps", "standingStone"], ["crate", "barrel"], 0, 0, { x: TG.x, z: -620, width: 6, where: "the lifting station, 100 m on from the hill" });
TRAINING.stations = place("six-stations", "The Six Stations", "p179", "ranch", "wide", ["standingStone", "standingStone", "standingStone", "steps", "runedCircle"], ["crate", "barrel", "bannerLamp"], 0, 0, { x: TG.x, z: -760, width: 6, where: "the balance beam, climbing wall, carry log, swinging bags, stepping posts and turning wheel, in one wide run" });

/* ---- the interiors: five, each with a door on the street ---- */
export const INTERIORS = {};
INTERIORS.tavern = place("tavern-inside", "The Tavern", "p146", "town", "hall", ["crate", "crate", "noticeBoard"], ["barrel", "crate", "bannerLamp"], 0, 0, { width: 5, x: 0, z: 0, doors: [{ from: [0, 0, 3], to: [0, 0, -3], where: "the tavern door on the town street" }], where: "inside, its door on the town street (Lantern Row)" });
INTERIORS.ranchHome = place("ranch-home-inside", "The Ranch Home", "p147", "ranch", "hall", ["crate", "noticeBoard", "brazier"], ["barrel", "crate", "bannerLamp"], 0, 0, { width: 5, x: -60, z: 0, doors: [{ from: [-60, 0, 3], to: [-60, 0, -3], where: "the home door on the ranch road" }], where: "inside, its door on the ranch road (Home Yard)" });
INTERIORS.tackle = place("tackle-shop-inside", "The Tackle Shop", "p154", "coast", "hall", ["noticeBoard", "crate", "noticeBoard"], ["barrel", "crate", "bannerLamp"], 0, 0, { width: 5, x: 2100, z: 0, doors: [{ from: [2100, 0, 3], to: [2100, 0, -3], where: "the tackle shop door on the quay" }], where: "inside, its door on the Saltmarsh Quay" });
INTERIORS.hall = place("village-hall-inside", "The Village Hall", "p168", "town", "hall", ["steps", "noticeBoard", "crate"], ["bannerLamp", "barrel", "crate"], 0, 0, { width: 5, x: 60, z: 0, doors: [{ from: [60, 0, 3], to: [60, 0, -3], where: "the hall door on the town street" }], where: "inside, its door on the town street (Gatefield Road)" });
INTERIORS.shrine = place("shrine-inside", "The God Shrine", "p167", "town", "hall", ["runedCircle", "standingStone", "brazier"], ["brazier", "standingStone"], 0, 0, { width: 5, x: 120, z: 0, doors: [{ from: [120, 0, 3], to: [120, 0, -3], where: "the shrine door on the town street" }], where: "inside, its door on the town street (Fountain Square)" });

export const ALL = { ...ROAD, ...TRAINING, ...INTERIORS };
export const PLACE_KEYS = Object.keys(ALL);
export const PLACES = ALL;
export const BY_PLAN = Object.fromEntries(PLACE_KEYS.map((k) => [ALL[k].key, ALL[k]]));

export const NO_INTERIOR = {
  smithy: "there is no smithy interior in this set, so none is planned",
  shop: "there is no general shop interior in this set, so none is planned",
  note: "the five interiors that are in the set are the tavern (p146), the ranch home (p147), the tackle shop (p154), the village hall (p168) and the shrine inside (p167)",
};

/* the UI and story art: reference only, no screen is built from it this run */
export const ART_ONLY = [
  { id: "p143", what: "eggs" },
  { id: "p144", what: "calling cards" },
  { id: "p145", what: "portraits" },
  { id: "p148", what: "title art" },
  { id: "p149", what: "weather skies" },
  { id: "p150", what: "god statues" },
  { id: "p151", what: "world map" },
  { id: "p152", what: "icons" },
  { id: "p153", what: "story cards A" },
  { id: "p172", what: "story cards B" },
  { id: "p156", what: "kin nests" },
  { id: "p157", what: "kin tack" },
  { id: "p158", what: "boat" },
  { id: "p171", what: "loading art" },
  { id: "p169", what: "cave mouths" },
  { id: "p170", what: "ruins" },
];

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
