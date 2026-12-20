/* Build 484 — the last six pictures, the two places with none, and the lamp fix.

   Which picture for which place:
     1 night forest, stone path, mushrooms, no buildings -> the forest, replacing
        build 482's plan: the picture's arrangement is a path through stones and
        growth, with no ring and no arch, which is what 482 had
     2 crystal cave walk, lantern posts, chained rune posts, a castle -> the
        underground, replacing build 482's plan: the picture puts a lantern run
        and rune posts along the walk, which 482's plan did not
     3 snow pass with a shrine gate and standing stones -> alpine; 483's plan
        already has an arch, a standing stone, cairns, rails and a lamp, so it
        is not replaced (that would be taste, not arrangement)
     4 forest stream with a plank bridge -> the forest again; 1 is used
     5 stone hall with stairs, arches and lanterns -> the underground again; 2 is
        used
     6 lava canyon, stone bridge, chained rune posts, lava falls -> THE VOLCANIC
        REGION, which had no picture until now

   The sea shore still has no picture: none of the six shows water and sand.

   Arrangement only. No colour, fog, sky or light change. No new sheet, no new
   material. */

import { settle, audit, posOf, laneTo } from "./layout-481-core.js?v=508";
import { laneClear, RULES } from "./spacing-480-core.js?v=508";
import { PLACES as P481 } from "./layout-481-core.js?v=508";

export const round = (x) => Number(x.toFixed(3));

const mk = (key, name, picture, region, centre, path, pieces) => ({ key, name, picture, region, centre, ground: 0, path, pieces, doors: [] });

function build(list) {
  let n = 0;
  return list.map((p) => {
    n += 1;
    return { n, ...p };
  });
}

/* Volcanic, from picture 6: the stone bridge over the lava, rune posts with
   chains along both sides, the lava falls beyond, braziers at the near end. */
const VOLCANIC = mk(
  "volcanic",
  "Volcanic bridge",
  6,
  "volcanic",
  [0, 0],
  { width: 5, points: [[0, 0, 24], [0, 0, -24]] },
  build([
    { piece: "bridge", across: 0, along: 0, height: 1.2, size: [4.4, 1.2, 6], r: 2.4, source: "roadside" },
    { piece: "standingStone", across: -3.4, along: 6, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:1" },
    { piece: "standingStone", across: 3.4, along: 6, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:2" },
    { piece: "standingStone", across: -3.4, along: -6, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:3" },
    { piece: "standingStone", across: 3.4, along: -6, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:4" },
    { piece: "bridgeRail", across: -2.2, along: 0, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null, group: "rail:1" },
    { piece: "bridgeRail", across: 2.2, along: 0, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null, group: "rail:2" },
    { piece: "brazier", across: -6, along: 12, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "brazier", across: 6, along: 12, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null },
    { piece: "cairn", across: -8, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 8, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "bannerLamp", across: -7, along: 20, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: 7, along: 20, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
  ]),
);

/* Underground, from picture 2: the walk with a lantern run, rune posts chained
   along it, the stair up to the gate, crystals either side. */
const UNDERGROUND = mk(
  "underground4",
  "Crystal cave walk",
  2,
  "cave",
  [0, 0],
  { width: 4, points: [[0, 0, 24], [0, 0, -24]] },
  build([
    { piece: "steps", across: 0, along: -20, height: 0.5, size: [2.4, 0.5, 1.4], r: 1.2, source: null, group: "gate" },
    { piece: "arch", across: 0, along: -23, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside", group: "gate" },
    { piece: "standingStone", across: -4.4, along: 4, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:1" },
    { piece: "standingStone", across: 4.4, along: 4, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:2" },
    { piece: "standingStone", across: -4.4, along: -4, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:3" },
    { piece: "standingStone", across: 4.4, along: -4, height: 2.2, size: [1, 2.2, 0.5], r: 0.5, source: null, group: "post:4" },
    { piece: "bannerLamp", across: -4.4, along: 10, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: 4.4, along: 10, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -4.4, along: -10, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: 4.4, along: -10, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bridgeRail", across: 0, along: -12, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
    { piece: "crate", across: 7, along: -14, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
    { piece: "barrel", across: -7, along: -14, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
  ]),
);

/* Forest, from picture 1: the stone path through the roots, cairns and cut
   stones either side, a lamp at the bend, no ring and no arch. */
const FOREST = mk(
  "forest4",
  "Mushroom forest path",
  1,
  "forest",
  [0, 0],
  { width: 4, points: [[0, 0, 22], [0, 0, -22]] },
  build([
    { piece: "standingStone", across: -6, along: 8, height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65, source: null },
    { piece: "standingStone", across: 6, along: -8, height: 2.6, size: [1.3, 2.6, 0.7], r: 0.65, source: null },
    { piece: "cairn", across: -4, along: 2, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 4, along: 2, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -5, along: -6, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 5, along: -6, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "bannerLamp", across: 6, along: 14, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -6, along: -14, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "fence", across: 9, along: 4, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:9:4" },
    { piece: "crate", across: -9, along: -12, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
  ]),
);

export const PLACES = { volcanic: VOLCANIC, underground4: UNDERGROUND, forest4: FOREST };
export const PLACE_KEYS = Object.keys(PLACES);

export function report(place) {
  const settled = settle(place);
  const aud = audit({ ...place, pieces: settled.pieces });
  const pts = place.path.points;
  const a = pts[0];
  const b = pts[pts.length - 1];
  const pieces = settled.pieces.map((p) => ({ ...p, name: p.piece + "#" + p.n, pos: posOf(p, place) }));
  const solids = pieces.filter((p) => !p.flat && !/runed|pond|path/.test(p.piece)).map((p) => ({ pos: p.pos, size: p.size, r: p.r, piece: p.piece, solid: true }));
  const lanes = [{ door: "the path", from: [a[0], a[2]], to: [b[0], b[2]], length: round(Math.hypot(b[0] - a[0], b[2] - a[2])), clear: laneClear([a[0], a[2]], [b[0], b[2]], solids) }];
  return { settled, aud, lanes };
}

/* ------------------------------------------------- the lamp fix, for real */

/* Every 10 m by 10 m square on the street, slid over a 1 m grid, counted for
   small props. Returns the worst square and where it is. */
export function worstSquare(pieces) {
  const small = pieces.filter((p) => !/standing-stone|notice-board|arch|well|bridge|runed|steps/.test(p.piece));
  let worst = { count: 0, at: null, pieces: [] };
  for (let x = -30; x <= 30; x += 1) {
    for (let z = -20; z <= 180; z += 1) {
      // one station counts once: a lamp post and its head are one lamp
      const seen = new Set();
      const inside = small.filter((p) => {
        if (Math.abs(p.pos[0] - x) > RULES.square / 2 || Math.abs(p.pos[2] - z) > RULES.square / 2) return false;
        const g = p.group || p.piece + ":" + p.n;
        if (seen.has(g)) return false;
        seen.add(g);
        return true;
      });
      if (inside.length > worst.count) worst = { count: inside.length, at: [x, z], pieces: inside.map((p) => p.name || p.piece) };
    }
  }
  return worst;
}

/* The banner lamps hang on the second and third lamp posts along the street, so
   the square that already held three small props is not asked for a fourth. */
export function lampFix() {
  const street = P481.street;
  const base = settle(street);
  const posts = base.pieces.filter((p) => p.piece === "lamp-posts");
  const chosen = [posts[1], posts[2]].filter(Boolean);
  const lamps = chosen.map((p, i) => ({
    n: 200 + i,
    name: "bannerLamp+" + (i + 1),
    piece: "bannerLamp",
    across: p.across,
    along: p.along,
    size: [0.4, 3.4, 0.4],
    r: 0.2,
    group: p.group,
    pos: [street.centre[0] + p.across, 1.7, street.centre[1] + p.along],
  }));
  const all = [...base.pieces.map((p) => ({ ...p, name: p.piece + "#" + p.n })), ...lamps];
  return { lamps, where: chosen.map((p) => p.across + "," + p.along), worst: worstSquare(all), baseWorst: worstSquare(base.pieces.map((p) => ({ ...p, name: p.piece + "#" + p.n }))) };
}

export default { PLACES, PLACE_KEYS, report, lampFix, worstSquare, round };
