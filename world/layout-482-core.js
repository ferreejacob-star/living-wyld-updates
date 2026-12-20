/* Build 482 — the five areas that take one of Jacob's six pictures.

   Same regions, same kin, same world: this is arrangement only. The colours,
   fog, sky and light are build 478's and are not touched here.

   Which picture for which area:
     1 ice canyon with crystals and aurora  -> alpine
     2 sea cove at night, arches, tide pools -> coastal
     3 swamp with a boardwalk and ruined towers -> forest
     4 crystal cave with a stone stair       -> underground
     5 the town square at night              -> none of the six (it is the town
        square, which build 479 already planned); it gives the four new pieces
     6 desert with stone arches and obelisks -> desert
   Volcanic takes none of these six: no picture in this set is volcanic.

   A plan is a line, like 481's street: every piece has `across` and `along`, a
   size, a height and a spacing radius. The placer and the rules are 481's. */

import { settle, audit, posOf, laneTo } from "./layout-481-core.js?v=508";
import { laneClear } from "./spacing-480-core.js?v=508";

const mk = (key, name, picture, region, centre, path, pieces, doors = []) => ({ key, name, picture, region, centre, ground: 0, path, pieces, doors });

function build(list) {
  let n = 0;
  return list.map((p) => {
    n += 1;
    return { n, ...p };
  });
}

/* ------------------------------------------------------------- the areas */

const ALPINE = mk(
  "alpine",
  "Alpine pass",
  1,
  "snow",
  [0, 0],
  { width: 4, points: [[0, 0, 26], [0, 0, -26]] },
  build([
    { piece: "arch", across: -8, along: 0, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "standingStone", across: 8, along: 0, height: 3.6, size: [1.3, 3.6, 0.7], r: 0.65, source: null },
    { piece: "cairn", across: -6, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 6, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -6, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 6, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "fence", across: 9, along: 8, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:9:8" },
    { piece: "fence", across: -9, along: 8, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:-9:8" },
    { piece: "bannerLamp", across: 5.8, along: 14, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -5.8, along: 14, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bridgeRail", across: 9, along: -8, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
    { piece: "bridgeRail", across: -9, along: -8, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
  ]),
);

const COASTAL = mk(
  "coastal",
  "Coastal cove",
  2,
  "coast",
  [0, 0],
  { width: 4, points: [[-26, 0, 0], [26, 0, 0]] },
  build([
    { piece: "bridge", across: 0, along: 8, height: 1.2, size: [4.4, 1.2, 3], r: 2.2, source: "roadside" },
    { piece: "arch", across: -12, along: -8, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "cairn", across: 8, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -8, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 8, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "bridgeRail", across: 0, along: 11, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
    { piece: "bannerLamp", across: 10, along: 6, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -10, along: 6, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "fence", across: 14, along: -12, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:14:-12" },
    { piece: "fence", across: -14, along: -12, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:-14:-12" },
    { piece: "barrel", across: 6, along: -8, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
  ]),
);

const FOREST = mk(
  "forest",
  "Forest shrine",
  3,
  "forest",
  [0, 0],
  { width: 4, points: [[0, 0, 22], [0, 0, -22]] },
  build([
    { piece: "standingStone", across: -8, along: 0, height: 3.6, size: [1.3, 3.6, 0.7], r: 0.65, source: null, group: "shrine-centre" },
    { piece: "runedCircle", across: -8, along: 0, height: 0.02, size: [5.6, 0.02, 5.6], r: 2.8, source: null, group: "shrine-centre", flat: true },
    { piece: "arch", across: 10, along: 0, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "cairn", across: 7, along: 8, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -7, along: 8, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 7, along: -8, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "bannerLamp", across: 5.8, along: 12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -5.8, along: 12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "fence", across: 9, along: 6, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:9:6" },
    { piece: "fence", across: -9, along: 6, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:-9:6" },
    { piece: "barrel", across: 4, along: -6, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
    { piece: "crate", across: -4, along: -6, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
  ]),
);

const UNDERGROUND = mk(
  "underground",
  "Crystal cave",
  4,
  "cave",
  [0, 0],
  { width: 4, points: [[-22, 0, 0], [22, 0, 0]] },
  build([
    { piece: "steps", across: 8, along: 6, height: 0.5, size: [2.4, 0.5, 1.4], r: 1.2, source: null, group: "cave-stair" },
    { piece: "runedFloor", across: 8, along: 6, height: 0.02, size: [9, 0.02, 9], r: 0.5, source: null, group: "cave-stair" },
    { piece: "arch", across: 12, along: -8, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "brazier", across: 6, along: 6, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "brazier", across: -6, along: 6, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "brazier", across: 6, along: -6, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "brazier", across: -6, along: -6, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "crate", across: 8, along: 4, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
    { piece: "barrel", across: -8, along: 4, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
    { piece: "bridgeRail", across: 0, along: 6, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
  ]),
);

const DESERT = mk(
  "desert",
  "Desert stones",
  6,
  "desert",
  [0, 0],
  { width: 4, points: [[0, 0, 26], [0, 0, -26]] },
  build([
    { piece: "arch", across: -9, along: 0, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "arch", across: 9, along: 0, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "standingStone", across: 8, along: 12, height: 3.6, size: [1.3, 3.6, 0.7], r: 0.65, source: null },
    { piece: "cairn", across: 6, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -6, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 6, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -6, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "bannerLamp", across: 5.8, along: 16, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -5.8, along: 16, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "crate", across: 8, along: -8, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
    { piece: "barrel", across: -8, along: -8, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
  ]),
);

export const PLACES = { alpine: ALPINE, coastal: COASTAL, forest: FOREST, underground: UNDERGROUND, desert: DESERT };
export const PLACE_KEYS = Object.keys(PLACES);

/* The lane: the path's own centre line, from one end to the other, tested
   against every solid. An area with a door also gets a lane to the door. */
export function lanesOf(place) {
  const pieces = place.pieces.map((p) => ({ ...p, name: p.piece + "#" + p.n, pos: posOf(p, place) }));
  const solids = pieces.map((p) => ({ pos: p.pos, size: p.size, r: p.r, piece: p.piece, solid: true }));
  const pts = place.path.points;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const out = [{ door: "the path", from: [a[0], a[2]], to: [b[0], b[2]], length: round(Math.hypot(b[0] - a[0], b[2] - a[2])), clear: laneClear([a[0], a[2]], [b[0], b[2]], solids) }];
  for (const d of place.doors || []) out.push(laneTo(d, place, solids.filter((s) => s.piece !== d.own)));
  return out;
}

export const round = (x) => Number(x.toFixed(3));

export function report(place) {
  const settled = settle(place);
  const aud = audit({ ...place, pieces: settled.pieces });
  return { settled, aud, lanes: lanesOf({ ...place, pieces: settled.pieces }) };
}

export default { PLACES, PLACE_KEYS, lanesOf, report, round };
