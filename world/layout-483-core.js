/* Build 483 — the places 482 left: the pond, the bond grove, a better ranch
   yard and a better alpine pass, plus every road checked and the four pieces
   placed in the town square.

   Which picture for which place:
     1 moonlit meadow, stone path, stream, fences -> the pond outside the ranch
     2 cherry-blossom ranch yard at dusk          -> the ranch yard (same scene
        as 3, the daylight version; 3 is used)
     3 cherry-blossom ranch yard, daylight        -> the ranch yard, and it is a
        better picture than 482's, so the yard plan is rewritten
     4 the bond grove at night, the elder, the egg ring -> the bond grove (same
        scene as 5; 5 is used)
     5 the bond grove, daylight                   -> the bond grove
     6 snow pass, waterfall, aurora, pines        -> alpine, a better picture than
        482's ice canyon, so the alpine plan is rewritten
   None of the six shows a sea shore. None of the six is volcanic.

   Arrangement only: no colour, fog, sky or light is touched here. */

import { settle, audit, posOf, laneTo } from "./layout-481-core.js?v=508";
import { laneClear, placeWithRules, worstGap, faultsOf } from "./spacing-480-core.js?v=508";
import { PLACES as P479, PLACE_KEYS as K479, placedPieces as placed479, missingPieces as missing479, groupOf as group479, posOf as pos479 } from "./layout-479-core.js?v=508";
import { PLACES as P481, PLACE_KEYS as K481 } from "./layout-481-core.js?v=508";
import { PLACES as P482, PLACE_KEYS as K482 } from "./layout-482-core.js?v=508";

export const round = (x) => Number(x.toFixed(3));

const mk = (key, name, picture, region, centre, path, pieces) => ({ key, name, picture, region, centre, ground: 0, path, pieces, doors: [] });

function build(list) {
  let n = 0;
  return list.map((p) => {
    n += 1;
    return { n, ...p };
  });
}

/* ------------------------------------------------------------ the places */

const POND = mk(
  "pond",
  "The pond outside the ranch",
  1,
  "ranch",
  [0, 0],
  { width: 4, points: [[0, 0, 24], [0, 0, -24]] },
  build([
    { piece: "pond", across: 9, along: 0, height: 0.06, size: [12, 0.06, 10], r: 5, source: "game", flat: true },
    { piece: "standingStone", across: -8, along: 6, height: 3.6, size: [1.3, 3.6, 0.7], r: 0.65, source: null, group: "stone:-8:6" },
    { piece: "runedCircle", across: -8, along: 6, height: 0.02, size: [5.6, 0.02, 5.6], r: 2.8, source: null, group: "stone:-8:6", flat: true },
    { piece: "fence", across: 7, along: 10, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:7:10" },
    { piece: "fence", across: -7, along: 10, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:-7:10" },
    { piece: "fence", across: 7, along: -10, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:7:-10" },
    { piece: "bannerLamp", across: 5.8, along: 14, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -5.8, along: 14, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "cart", across: 11, along: 12, height: 1.1, size: [1.6, 1.1, 1.3], r: 0.9, source: null },
    { piece: "barrel", across: -11, along: -6, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
    { piece: "crate", across: -9.5, along: -8, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
  ]),
);

const GROVE = mk(
  "grove",
  "The bond grove",
  5,
  "forest",
  [0, 0],
  // the path walks up to the ring and stops; the fire is the ring's centre
  { width: 4, points: [[0, 0, 22], [0, 0, 6]] },
  build([
    { piece: "runedCircle", across: 0, along: 0, height: 0.02, size: [9, 0.02, 9], r: 4.5, source: null, group: "ring", flat: true },
    { piece: "brazier", across: 0, along: 0, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null, group: "ring" },
    { piece: "standingStone", across: -6.5, along: 0, height: 3.6, size: [1.3, 3.6, 0.7], r: 0.65, source: null },
    { piece: "arch", across: 7.5, along: 0, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "bannerLamp", across: 5.8, along: 12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -5.8, along: 12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: 5.8, along: -12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -5.8, along: -12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "fence", across: 9, along: 6, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:9:6" },
    { piece: "fence", across: -9, along: 6, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:-9:6" },
    { piece: "crate", across: 4, along: -8, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
  ]),
);

/* The ranch yard, from picture 3: the house at the west, the barn east, pens
   between, the well and the trough in the open, hay by the barn. */
const YARD = mk(
  "yard3",
  "Ranch yard (picture 3)",
  3,
  "ranch",
  [0, 0],
  { width: 4, points: [[0, 0, 26], [0, 0, -6]] },
  build([
    { piece: "home", across: -9, along: 8, height: 2.8, size: [5.8, 2.8, 5], r: 3.4, source: "ranch-444" },
    { piece: "barn", across: 10, along: 10, height: 4, size: [6, 4, 5], r: 3.5, source: "game" },
    { piece: "well", across: 12, along: -6, height: 1.6, size: [2.8, 1.6, 2.8], r: 1.45, source: "town-props" },
    { piece: "trough", across: 6.5, along: -8, height: 0.62, size: [2, 0.62, 0.8], r: 1, source: "opening" },
    { piece: "fence", across: 4, along: 4, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:4:4" },
    { piece: "fence", across: 4, along: -6, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:4:-6" },
    { piece: "fence", across: -14, along: 0, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: "fence:-14:0" },
    { piece: "bannerLamp", across: 5.8, along: 18, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "bannerLamp", across: -5.8, along: 18, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "cart", across: 8, along: 0, height: 1.1, size: [1.6, 1.1, 1.3], r: 0.9, source: null },
    { piece: "crate", across: -6, along: -12, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null },
    { piece: "barrel", across: 14, along: 4, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
  ]),
);

/* Alpine, from picture 6: the snow pass, the fall on the east, crystals and the
   signpost at the split. */
const ALPINE = mk(
  "alpine3",
  "Alpine pass (picture 6)",
  6,
  "snow",
  [0, 0],
  { width: 4, points: [[0, 0, 26], [0, 0, -26]] },
  build([
    { piece: "arch", across: -9, along: 0, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: "roadside" },
    { piece: "standingStone", across: 9, along: 0, height: 3.6, size: [1.3, 3.6, 0.7], r: 0.65, source: null },
    { piece: "cairn", across: -6, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: 6, along: 10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "cairn", across: -6, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: "roadside" },
    { piece: "signpost", across: 5.8, along: -8, height: 2.4, size: [0.4, 2.4, 0.4], r: 0.2, source: "town-props" },
    { piece: "bridgeRail", across: 10, along: 6, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
    { piece: "bridgeRail", across: 10, along: -6, height: 1.05, size: [3, 1.05, 0.2], r: 0.6, source: null },
    { piece: "bannerLamp", across: -5.8, along: 14, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: null },
    { piece: "barrel", across: -8, along: -8, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null },
  ]),
);

export const PLACES = { pond: POND, grove: GROVE, yard3: YARD, alpine3: ALPINE };
export const PLACE_KEYS = Object.keys(PLACES);

/* ------------------------------------------------------- the town square */

/* Where build 482's four pieces stand in the town square: the banner lamps
   along the street's lamp line, the awning over the first stall, the cart off
   the lane, two bridge rails on the bridge. Positions are 479 square slots. */
export function squarePlacements() {
  const S = P479.square;
  const at = (across, along, piece, extra = {}) => ({
    piece,
    across,
    along,
    pos: [S.centre[0] + across, 0, S.centre[1] + along],
    ...extra,
  });
  return [
    at(5.8, 12, "bannerLamp", { size: [0.4, 3.4, 0.4], r: 0.2 }),
    at(-5.8, 12, "bannerLamp", { size: [0.4, 3.4, 0.4], r: 0.2 }),
    at(5.8, 18, "bannerLamp", { size: [0.4, 3.4, 0.4], r: 0.2 }),
    at(-5.8, 18, "bannerLamp", { size: [0.4, 3.4, 0.4], r: 0.2 }),
    at(-6.4, 0, "awning", { size: [2.6, 2.4, 2.2], r: 1.3 }),
    at(7.6, -2, "cart", { size: [1.6, 1.1, 1.3], r: 0.9 }),
    at(11, 0, "bridgeRail", { size: [3, 1.05, 0.2], r: 0.6 }),
    at(11, 2.6, "bridgeRail", { size: [3, 1.05, 0.2], r: 0.6 }),
  ];
}

/* The square, placed: 479's pieces and the four new pieces, put through the
   same ring placer 480 used, then checked. */
export function squareReport() {
  const S = P479.square;
  const ring = [...placed479(S), ...missing479(S)].map((p) => ({
    n: p.n,
    name: p.piece + "#" + p.n,
    piece: p.piece,
    slot: p.slot,
    radius: p.radius,
    size: p.size,
    r: p.r,
    group: group479(p, S),
    pos: pos479(p, S),
  }));
  const first = placeWithRules(ring, S, {});
  const byPiece = (name) => first.pieces.find((p) => p.piece === name);
  const bridge = byPiece("bridge");
  const stall = byPiece("stall-posts");
  const fresh = [];
  const put = (piece, pos, group, size, r) => {
    const rad = Math.hypot(pos[0] - S.centre[0], pos[2] - S.centre[1]);
    let slot = Math.round((Math.atan2(pos[2] - S.centre[1], pos[0] - S.centre[0]) * 180) / Math.PI / 45);
    slot = (slot + 8) % 8;
    fresh.push({ n: 100 + fresh.length, name: piece + "+" + (fresh.length + 1), piece, slot, radius: round(rad), size, r, group, pos: [round(pos[0]), 0, round(pos[2])] });
  };
  // the two bridge rails stand on the bridge: one station with it
  if (bridge) {
    put("bridgeRail", [bridge.pos[0] - 1.4, 0, bridge.pos[2]], bridge.group, [3, 1.05, 0.2], 0.6);
    put("bridgeRail", [bridge.pos[0] + 1.4, 0, bridge.pos[2]], bridge.group, [3, 1.05, 0.2], 0.6);
  }
  // the awning is the roof over a stall: one station with it
  if (stall) put("awning", [stall.pos[0], 0, stall.pos[2]], stall.group, [2.6, 2.4, 2.2], 1.3);
  // the cart stands off the lane, on the open side of the square
  put("cart", [12, 0, 0], "cart:1", [1.6, 1.1, 1.3], 0.9);
  const faults = faultsOf([...first.pieces, ...fresh], S, {});
  return { pieces: [...first.pieces, ...fresh], moved: first.moves, faults, worst: worstGap([...first.pieces, ...fresh]), placed: fresh, bridge, stall };
}

/* The banner lamps go along the town street, where the pictures put them. They
   are checked against the street plan, which is settled. */
export function streetLamps() {
  const street = P481.street;
  const base = settle(street);
  // a banner hangs on a lamp: the banner and the lamp are one station, so the
  // banner lamp reads as the street's own lamp with its banner, not a new prop
  // the second and third lamps along the street: 484 proved every 10 m square
  // on the street holds three or fewer there
  const posts = base.pieces.filter((p) => p.piece === "lamp-posts");
  const chosen = [posts[1], posts[2]];
  const lamps = chosen.filter(Boolean).map((p, i) => ({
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
  const faults = faultsOf([...base.pieces, ...lamps], street, {});
  return { lamps, faults, where: lamps.map((l) => l.across + "," + l.along) };
}

/* ------------------------------------------------------------- the roads */

const allPlaces = () => {
  const out = [];
  for (const k of K479) out.push({ ...P479[k], key: "479:" + k });
  for (const k of K481) out.push({ ...P481[k], key: "481:" + k });
  for (const k of K482) out.push({ ...P482[k], key: "482:" + k });
  for (const k of PLACE_KEYS) out.push({ ...PLACES[k], key: "483:" + k });
  return out;
};

/* The clear width of a lane: twice the smallest distance from the lane's
   centre line to any solid's edge, capped at the road's own width. */
export function roadReport() {
  const out = [];
  for (const place of allPlaces()) {
    const pts = place.path.points;
    const a = pts[0];
    const b = pts[pts.length - 1];
    const pieces = place.pieces.map((p) => ({ ...p, name: p.piece + "#" + p.n, pos: posOf(p, place) }));
    const solids = pieces.filter((p) => !p.flat && !/runed|pond|path/.test(p.piece)).map((p) => ({ pos: p.pos, size: p.size, r: p.r, piece: p.piece, name: p.name, solid: true }));
    const clear = laneClear([a[0], a[2]], [b[0], b[2]], solids);
    let half = Infinity;
    let blocker = null;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const x = a[0] + (b[0] - a[0]) * t;
      const z = a[2] + (b[2] - a[2]) * t;
      for (const s of solids) {
        const edge = Math.hypot(x - s.pos[0], z - s.pos[2]) - (s.r != null ? s.r : Math.max(s.size[0], s.size[2]) / 2);
        if (edge < half) {
          half = edge;
          blocker = s.name;
        }
      }
    }
    out.push({
      place: place.key,
      name: place.name,
      length: round(Math.hypot(b[0] - a[0], b[2] - a[2])),
      width: round(Math.min(place.path.width, 2 * Math.max(0, half))),
      clear,
      nearest: blocker,
    });
  }
  return out;
}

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

export default { PLACES, PLACE_KEYS, squarePlacements, squareReport, roadReport, report, round };
