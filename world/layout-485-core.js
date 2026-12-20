/* Build 485 — Jacob's two corrections, and the pair list.

   1. The sea shore has a picture: build 482's picture 2, the cove with coral,
      the rock arches and the shore path at night. The shore is planned from it.
   2. Volcanic: build 484 used the lava canyon with a stone bridge. Jacob points
      at the lava river instead. The river plan is used.
   3. The folder is one set of scenes, each shown more than once. This file holds
      the pair list: every picture with its scene and its hour, the plan the
      scene got, and which pictures are a second hour of a scene already planned.

   Arrangement only, plus which pieces glow. No colour, fog, sky or light change:
   478's grade stays. */

import { settle, audit, posOf, laneTo } from "./layout-481-core.js?v=508";
import { laneClear } from "./spacing-480-core.js?v=508";

export const round = (x) => Number(x.toFixed(3));

const mk = (key, name, picture, region, centre, path, pieces) => ({ key, name, picture, region, centre, ground: 0, path, pieces, doors: [] });

function build(list) {
  let n = 0;
  return list.map((p) => {
    n += 1;
    return { n, ...p };
  });
}

/* The sea shore, from 482's picture 2: the cliff walk above the water, two rock
   arches, coral on the shore, the inlet under the walk. The sea is open water to
   the west; it is not a solid and no lane crosses it. The lane is the cliff walk
   itself, which is the only way along this place. */
const SEA = mk(
  "sea",
  "The sea shore",
  "482.2",
  "coast",
  [0, 0],
  { width: 4, points: [[0, 0, 26], [0, 0, -26]] },
  build([
    { piece: "arch", across: -7, along: 8, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "arch", across: 7, along: -8, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "bridge", across: 0, along: -18, height: 1.2, size: [4.4, 1.2, 3], r: 2.2, source: "roadside" },
    { piece: "cairn", across: -6, along: 16, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 6, along: 16, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -9, along: -4, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "bridgeRail", across: 0, along: 4, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null, group: "rail:1" },
    { piece: "bridgeRail", across: 0, along: -4, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null, group: "rail:2" },
    { piece: "bannerLamp", across: -5.8, along: 20, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: 5.8, along: -20, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "barrel", across: -8, along: 12, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
    { piece: "crate", across: 8, along: 12, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
  ]),
);

/* Volcanic, from the lava river: black rock cliffs both sides, the flow winding
   between stepped shelves, a rock arch over the flow, orange crystals, a dark
   star sky. The shelf walk is the only lane; the flow is never crossed but at
   the shelf bridge. */
const VOLCANIC = mk(
  "volcanic5",
  "Volcanic lava river",
  "485.2",
  "volcanic",
  [0, 0],
  { width: 5, points: [[0, 0, 26], [0, 0, -26]] },
  build([
    { piece: "bridge", across: 0, along: 0, height: 1.2, size: [4.4, 1.2, 6], r: 2.4, source: "roadside" },
    { piece: "arch", across: -9, along: 8, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "standingStone", across: -7, along: -6, height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65, source: null, group: "shelf:1" },
    { piece: "standingStone", across: 7, along: -6, height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65, source: null, group: "shelf:2" },
    { piece: "standingStone", across: -7, along: 14, height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65, source: null, group: "shelf:3" },
    { piece: "standingStone", across: 7, along: 14, height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65, source: null, group: "shelf:4" },
    { piece: "brazier", across: -6, along: -14, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "brazier", across: 6, along: -14, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "bridgeRail", across: 0, along: -6, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null, group: "rail:1" },
    { piece: "bridgeRail", across: 0, along: 6, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null, group: "rail:2" },
    { piece: "cairn", across: -10, along: 2, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 10, along: 2, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "crate", across: 9, along: -18, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
  ]),
);

export const PLACES = { sea: SEA, volcanic5: VOLCANIC };
export const PLACE_KEYS = Object.keys(PLACES);

export function report(place) {
  const settled = settle(place);
  const aud = audit({ ...place, pieces: settled.pieces });
  const pts = place.path.points;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const pieces = settled.pieces.map((p) => ({ ...p, name: p.piece + "#" + p.n, pos: posOf(p, place) }));
  const solids = pieces.filter((p) => !p.flat && !/runed|pond|sea|path/.test(p.piece)).map((p) => ({ pos: p.pos, size: p.size, r: p.r, piece: p.piece, solid: true }));
  const lanes = [{ door: "the path", from: [a[0], a[2]], to: [b[0], b[2]], length: round(Math.hypot(b[0] - a[0], b[2] - a[2])), clear: laneClear([a[0], a[2]], [b[0], b[2]], solids) }];
  return { settled, aud, lanes };
}

/* ------------------------------------------------------------ the pair list */

/* Every picture in the folder, its scene and its hour. `plan` is the plan the
   scene has; a picture with `hour: "night"` on a scene that already has a day
   picture is a second hour, not a new place. Twenty-six pictures in all. */
export const PICTURES = [
  { id: "479.1", set: 479, scene: "village square", hour: "day", plan: "479:square" },
  { id: "479.2", set: 479, scene: "tamer hall arena", hour: "day", plan: "479:arena" },
  { id: "479.3", set: 479, scene: "forest shrine clearing", hour: "day", plan: "479:shrine" },
  { id: "481.5", set: 481, scene: "town street, boardwalk between ruins", hour: "day", plan: "481:street" },
  { id: "481.2", set: 481, scene: "ranch yard, terraced ground", hour: "day", plan: "481:yard" },
  { id: "481.1", set: 481, scene: "glowing forest, luminous mushrooms", hour: "night", plan: "482:forest" },
  { id: "481.4", set: 481, scene: "sea cove with stone arches", hour: "night", plan: "482:coastal" },
  { id: "481.6", set: 481, scene: "crystal cave with a stone stair", hour: "night", plan: "482:underground" },
  { id: "482.5", set: 482, scene: "town square at night", hour: "night", plan: "479:square" },
  { id: "482.2", set: 482, scene: "sea cove with coral", hour: "night", plan: "485:sea" },
  { id: "482.3", set: 482, scene: "swamp boardwalk and ruined towers", hour: "day", plan: "482:forest" },
  { id: "482.1", set: 482, scene: "ice canyon, aurora", hour: "night", plan: "482:alpine" },
  { id: "482.6", set: 482, scene: "desert with stone arches", hour: "day", plan: "482:desert" },
  { id: "483.1", set: 483, scene: "moonlit meadow with a stream", hour: "night", plan: "483:pond" },
  { id: "483.2", set: 483, scene: "cherry ranch yard", hour: "dusk", plan: "483:yard3" },
  { id: "483.3", set: 483, scene: "cherry ranch yard", hour: "day", plan: "483:yard3" },
  { id: "483.4", set: 483, scene: "bond grove, egg ring", hour: "night", plan: "483:grove" },
  { id: "483.5", set: 483, scene: "bond grove, egg ring", hour: "day", plan: "483:grove" },
  { id: "483.6", set: 483, scene: "snow pass with a fall", hour: "night", plan: "483:alpine3" },
  { id: "484.1", set: 484, scene: "night forest with a stone path", hour: "night", plan: "484:forest4" },
  { id: "484.2", set: 484, scene: "crystal cave walk with a castle", hour: "night", plan: "484:underground4" },
  { id: "484.3", set: 484, scene: "snow pass with a shrine gate", hour: "night", plan: "483:alpine3" },
  { id: "484.4", set: 484, scene: "night forest with a stone path", hour: "day", plan: "482:forest" },
  { id: "484.5", set: 484, scene: "stone hall with stairs", hour: "night", plan: "484:underground4" },
  { id: "484.6", set: 484, scene: "lava canyon with a stone bridge", hour: "day", plan: "484:volcanic" },
  { id: "485.2", set: 485, scene: "lava river between black cliffs", hour: "night", plan: "485:volcanic5" },
];

/* The one plan each scene has, and the plans that were a second hour of a scene
   already planned. A doubled plan is not built twice: the day picture's
   arrangement stands, and the night picture only says what glows. */
export const CANONICAL = {
  "village square": "479:square",
  "tamer hall arena": "479:arena",
  "forest shrine clearing": "479:shrine",
  "town street, boardwalk between ruins": "481:street",
  "ranch yard, terraced ground": "481:yard",
  "glowing forest, luminous mushrooms": "482:forest",
  "sea cove with stone arches": "482:coastal",
  "crystal cave with a stone stair": "482:underground",
  "town square at night": "479:square",
  "sea cove with coral": "485:sea",
  "swamp boardwalk and ruined towers": "482:forest",
  "ice canyon, aurora": "482:alpine",
  "desert with stone arches": "482:desert",
  "moonlit meadow with a stream": "483:pond",
  "cherry ranch yard": "483:yard3",
  "bond grove, egg ring": "483:grove",
  "snow pass with a fall": "483:alpine3",
  "night forest with a stone path": "482:forest",
  "crystal cave walk with a castle": "482:underground",
  "snow pass with a shrine gate": "483:alpine3",
  "forest stream with a plank bridge": "482:forest",
  "stone hall with stairs": "484:underground4",
  "lava canyon with a stone bridge": "485:volcanic5",
  "lava river between black cliffs": "485:volcanic5",
};

/* Which scenes got a second hour after they were already planned: these are the
   doubled plans, named so the note can say which one was doubled. */
export const DOUBLED = [
  { plan: "484:forest4", of: "482:forest", kind: "second hour", by: ["484.1"], why: "484 planned the forest again from the night picture of the same scene; 482's day arrangement stands" },
  { plan: "484:underground4", of: "482:underground", kind: "second hour", by: ["484.2"], why: "484 planned the cave again from the night picture of the same scene; 482's arrangement stands" },
  { plan: "484:volcanic", of: "485:volcanic5", kind: "superseded", by: ["484.6"], why: "484's canyon is the day picture of the lava scene; the lava river is the closer arrangement and stands" },
];

/* What may glow after dark, and only where the game already has a glow. */
export const GLOW = {
  "bannerLamp": "the lamp head is painted with build 482's glow tile; it reads lit at night",
  "brazier": "the fire is painted with build 480's fire tile and 478's emissive",
  "runed-circle": "the ring's runes are painted with build 480's ring tile",
  "runed-floor": "the disc's runes are painted with build 480's disc tile",
  "standing-stone": "the rune face is painted with build 480's rune tile",
  "well-water": "the water uses its own surface, not a emissive",
};

export default { PLACES, PLACE_KEYS, PICTURES, CANONICAL, DOUBLED, GLOW, report, round };
