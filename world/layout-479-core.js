/* Build 479 — the layout plans, as data.

   Three plans taken from Jacob's three pictures: the village square, the forest
   shrine, the arena. The light and the surfaces are build 478's and are not
   touched here. This file holds the arrangement only: which piece, which slot
   in the ring, which radius, which height.

   Every piece names the game's own builder: "town-props" is
   site/game/town-props.js, "roadside" is site/assets/roadside.js (arch, cairn,
   bridge), "night" is the night scenery (mushrooms, flowers), "lamp" is the
   town lamp. A piece with no builder is listed in MISSING and placed by nothing.

   Pos is never invented here: it is the centre plus the slot's angle and the
   piece's radius, so a slot can be read back from the picture and written in the
   note. */

export const SLOTS = 8; // a ring of eight, numbered clockwise from +X

export const PLACES = {
  square: {
    key: "square",
    name: "Village square",
    picture: 1,
    region: "town",
    centre: [0, 0],
    ground: 0,
    path: { width: 4, points: [[0, 0, 26], [0, 0, -26]] },
    // the pieces that stand in the open square, numbered in reading order
    pieces: [
      { n: 1, piece: "noticeBoard", slot: 1, radius: 8, height: 2.6, size: [3.2, 2.6, 0.4], source: null },
      { n: 2, piece: "well-ring", slot: 1, radius: 5.6, height: 0.9, size: [2.7, 0.9, 2.7], source: "town-props" },
      { n: 3, piece: "well-water", slot: 1, radius: 5.6, height: 0.04, size: [2.3, 0.04, 2.3], source: "town-props", at: 0.62 },
      { n: 4, piece: "stall-counters", slot: 3, radius: 6.4, height: 0.95, size: [2.6, 0.95, 0.9], source: "town-props" },
      { n: 5, piece: "stall-posts", slot: 3, radius: 6.4, height: 2.3, size: [2.6, 2.3, 1.2], source: "town-props" },
      { n: 6, piece: "stall-roofs", slot: 3, radius: 6.4, height: 0.5, size: [2.9, 0.5, 1.6], source: "town-props", at: 2.3 },
      { n: 7, piece: "stall-crates", slot: 3, radius: 5.6, height: 0.5, size: [0.8, 0.5, 0.8], source: "town-props" },
      { n: 8, piece: "stall-counters", slot: 5, radius: 6.4, height: 0.95, size: [2.6, 0.95, 0.9], source: "town-props" },
      { n: 9, piece: "stall-posts", slot: 5, radius: 6.4, height: 2.3, size: [2.6, 2.3, 1.2], source: "town-props" },
      { n: 10, piece: "stall-roofs", slot: 5, radius: 6.4, height: 0.5, size: [2.9, 0.5, 1.6], source: "town-props", at: 2.3 },
      { n: 11, piece: "lamp-posts", slot: 1, radius: 8, height: 3.4, size: [0.4, 3.4, 0.4], source: "town-props" },
      { n: 12, piece: "lamp-heads", slot: 1, radius: 8, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 3.2 },
      { n: 13, piece: "lamp-pools", slot: 1, radius: 8, height: 0.02, size: [2.4, 0.02, 2.4], source: "town-props" },
      { n: 14, piece: "lamp-posts", slot: 3, radius: 8, height: 3.4, size: [0.4, 3.4, 0.4], source: "town-props" },
      { n: 15, piece: "lamp-heads", slot: 3, radius: 8, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 3.2 },
      { n: 16, piece: "lamp-pools", slot: 3, radius: 8, height: 0.02, size: [2.4, 0.02, 2.4], source: "town-props" },
      { n: 17, piece: "signpost", slot: 4, radius: 7.6, height: 2.4, size: [0.4, 2.4, 0.4], source: "town-props" },
      { n: 18, piece: "benches", slot: 7, radius: 7, height: 0.9, size: [2.2, 0.9, 0.7], source: "town-props" },
      { n: 19, piece: "hedges", slot: 3, radius: 9, height: 1.05, size: [2.4, 1.05, 0.9], source: "town-props" },
      { n: 20, piece: "bridge", slot: 4, radius: 12, height: 1.2, size: [4.4, 1.2, 3], source: "roadside" },
      { n: 21, piece: "barrel", slot: 5, radius: 8.4, height: 0.8, size: [0.7, 0.8, 0.7], source: null },
      { n: 22, piece: "crate", slot: 7, radius: 8.4, height: 0.6, size: [0.8, 0.6, 0.8], source: null },
    ],
  },

  shrine: {
    key: "shrine",
    name: "Forest shrine clearing",
    picture: 3,
    region: "forest",
    centre: [20, -14],
    ground: 0,
    path: { width: 4, points: [[0, 0, 10], [8, 0, -4]] },
    pieces: [
      { n: 1, piece: "standingStone", slot: 0, radius: 0, height: 3.6, size: [1.3, 3.6, 0.7], source: null },
      { n: 2, piece: "runedCircle", slot: 0, radius: 0, height: 0.02, size: [5.6, 0.02, 5.6], source: null },
      { n: 3, piece: "cairn", slot: 0, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 4, piece: "cairn", slot: 1, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 5, piece: "cairn", slot: 2, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 6, piece: "cairn", slot: 3, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 7, piece: "cairn", slot: 4, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 8, piece: "cairn", slot: 5, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 9, piece: "cairn", slot: 6, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 10, piece: "cairn", slot: 7, radius: 4.6, height: 0.8, size: [0.7, 0.8, 0.7], source: "roadside" },
      { n: 11, piece: "arch", slot: 2, radius: 6.2, height: 3.1, size: [2.6, 3.1, 0.6], source: "roadside" },
      { n: 12, piece: "arch", slot: 6, radius: 6.2, height: 3.1, size: [2.6, 3.1, 0.6], source: "roadside" },
      { n: 13, piece: "arch-lantern", slot: 2, radius: 6.2, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 2.9 },
      { n: 14, piece: "arch-lantern", slot: 6, radius: 6.2, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 2.9 },
      { n: 15, piece: "mushroom", slot: 1, radius: 7.6, height: 0.4, size: [0.5, 0.4, 0.5], source: "night" },
      { n: 16, piece: "mushroom", slot: 3, radius: 7.6, height: 0.4, size: [0.5, 0.4, 0.5], source: "night" },
      { n: 17, piece: "mushroom", slot: 5, radius: 7.6, height: 0.4, size: [0.5, 0.4, 0.5], source: "night" },
      { n: 18, piece: "mushroom", slot: 7, radius: 7.6, height: 0.4, size: [0.5, 0.4, 0.5], source: "night" },
      { n: 19, piece: "flowers", slot: 0, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
      { n: 20, piece: "flowers", slot: 1, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
      { n: 21, piece: "flowers", slot: 2, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
      { n: 22, piece: "flowers", slot: 3, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
      { n: 23, piece: "flowers", slot: 4, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
      { n: 24, piece: "flowers", slot: 5, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
      { n: 25, piece: "flowers", slot: 6, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
      { n: 26, piece: "flowers", slot: 7, radius: 9, height: 0.3, size: [0.6, 0.3, 0.6], source: "night" },
    ],
  },

  arena: {
    key: "arena",
    name: "Tamer hall arena",
    picture: 2,
    region: "town",
    centre: [-18, 12],
    ground: 0,
    path: { width: 4, points: [[-18, 0, 30], [-18, 0, 19.4]] },
    pieces: [
      { n: 1, piece: "runedFloor", slot: 0, radius: 0, height: 0.02, size: [9, 0.02, 9], source: null },
      { n: 2, piece: "steps", slot: 0, radius: 7.2, height: 0.5, size: [2.4, 0.5, 1.4], source: null },
      { n: 3, piece: "steps", slot: 1, radius: 7.2, height: 0.5, size: [2.4, 0.5, 1.4], source: null },
      { n: 4, piece: "steps", slot: 3, radius: 7.2, height: 0.5, size: [2.4, 0.5, 1.4], source: null },
      { n: 5, piece: "steps", slot: 4, radius: 7.2, height: 0.5, size: [2.4, 0.5, 1.4], source: null },
      { n: 6, piece: "steps", slot: 5, radius: 7.2, height: 0.5, size: [2.4, 0.5, 1.4], source: null },
      { n: 7, piece: "steps", slot: 6, radius: 7.2, height: 0.5, size: [2.4, 0.5, 1.4], source: null },
      { n: 8, piece: "steps", slot: 7, radius: 7.2, height: 0.5, size: [2.4, 0.5, 1.4], source: null },
      { n: 9, piece: "lamp-posts", slot: 1, radius: 9.2, height: 3.4, size: [0.4, 3.4, 0.4], source: "town-props" },
      { n: 10, piece: "lamp-heads", slot: 1, radius: 9.2, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 3.2 },
      { n: 11, piece: "lamp-posts", slot: 3, radius: 9.2, height: 3.4, size: [0.4, 3.4, 0.4], source: "town-props" },
      { n: 12, piece: "lamp-heads", slot: 3, radius: 9.2, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 3.2 },
      { n: 13, piece: "lamp-posts", slot: 5, radius: 9.2, height: 3.4, size: [0.4, 3.4, 0.4], source: "town-props" },
      { n: 14, piece: "lamp-heads", slot: 5, radius: 9.2, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 3.2 },
      { n: 15, piece: "lamp-posts", slot: 7, radius: 9.2, height: 3.4, size: [0.4, 3.4, 0.4], source: "town-props" },
      { n: 16, piece: "lamp-heads", slot: 7, radius: 9.2, height: 0.4, size: [0.5, 0.4, 0.5], source: "town-props", at: 3.2 },
      { n: 17, piece: "brazier", slot: 1, radius: 5.6, height: 1, size: [0.8, 1, 0.8], source: null },
      { n: 18, piece: "brazier", slot: 3, radius: 5.6, height: 1, size: [0.8, 1, 0.8], source: null },
      { n: 19, piece: "brazier", slot: 5, radius: 5.6, height: 1, size: [0.8, 1, 0.8], source: null },
      { n: 20, piece: "brazier", slot: 7, radius: 5.6, height: 1, size: [0.8, 1, 0.8], source: null },
      { n: 21, piece: "arch", slot: 4, radius: 7.8, height: 3.1, size: [2.6, 3.1, 0.6], source: "roadside" },
    ],
  },
};

/* The pieces the game does not have. They stay in the plan, numbered, so the
   note can say what is missing by name and by slot. The pass places nothing for
   them. */
export const MISSING = {
  square: [
    { piece: "noticeBoard", slot: 0, why: "the town has no notice board: no builder and no model" },
    { piece: "barrel", slot: 3, why: "a barrel model exists (wooden_barrels_01) but no town prop places it" },
    { piece: "crate", slot: 5, why: "a crate model exists (wooden_crate_01) but no town prop places it" },
  ],
  shrine: [
    { piece: "standingStone", slot: 0, why: "no standing stone or rune stone builder in the game" },
    { piece: "runedCircle", slot: 0, why: "no runed floor or ground rune builder in the game" },
  ],
  arena: [
    { piece: "runedFloor", slot: 0, why: "no runed floor builder in the game" },
    { piece: "steps", slot: 0, why: "no step or stair piece in the game" },
    { piece: "brazier", slot: 0, why: "no brazier prop: braziers exist only as a kin accessory" },
  ],
};

/* ------------------------------------------------------------- the numbers */

export const GROUND = 0;

export function angleOf(slot, slots = SLOTS) {
  return (slot / slots) * 360;
}

/* A piece's world spot: the place's centre, the slot's angle, the piece's
   radius. Height is the piece's own, so a stack (a head on a post, water in a
   well) can sit at an offset. */
export function posOf(piece, place) {
  const a = (angleOf(piece.slot) * Math.PI) / 180;
  const r = piece.radius || 0;
  const x = place.centre[0] + Math.cos(a) * r;
  const z = place.centre[1] + Math.sin(a) * r;
  const y = (place.ground || 0) + (piece.at != null ? piece.at : piece.height / 2);
  return [round(x), round(y), round(z)];
}

export const round = (x) => Number(x.toFixed(3));

export function placedPieces(place) {
  return place.pieces.filter((p) => p.source !== null && p.source !== undefined);
}

export function missingPieces(place) {
  return place.pieces.filter((p) => p.source === null || p.source === undefined);
}

/* A plan as a scene the 478 blind checker can read: every placed piece is a
   solid box on the flat ground of its place, with the place's path. */
/* The parts of one station are one prop: the counter, the posts and the roof of
   a stall stand in each other, on purpose. They carry one group, and the
   overlap rule skips a pair inside one group. */
const STATION = ["well", "stall", "lamp", "arch"];

export function groupOf(piece, place) {
  // the standing stone stands on the runed circle: one station, one group
  if (piece.piece === "standing-stone" || piece.piece === "runed-circle") return "shrine-centre:" + place.key;
  const pre = STATION.find((k) => String(piece.piece).startsWith(k));
  return pre ? pre + ":" + piece.slot + ":" + place.key : piece.piece + ":" + piece.n;
}

export function planScene(place) {
  const assets = placedPieces(place).map((p) => ({
    name: p.piece + "#" + p.n,
    group: groupOf(p, place),
    kind: /hedge|mushroom|flower/.test(p.piece) ? "foliage" : /lamp|brazier/.test(p.piece) ? "lamp" : "prop",
    pos: posOf(p, place),
    size: p.size,
    grounded: p.at == null,
    pathSafe: p.piece === "runed-circle",
    color: "#a08a6a",
    metalness: 0,
    roughness: 0.85,
  }));
  // the flat ground each place stands on
  assets.push({ name: "ground", kind: "ground", pos: [place.centre[0], -0.25, place.centre[1]], size: [60, 0.5, 60], color: "#6b5a3e", pathSafe: true, cameraSafe: true, metalness: 0, roughness: 0.9 });
  return {
    name: place.name + " (build 479 plan)",
    palette: place.region,
    sky: place.region === "town" ? "#16233d" : "#8fb7c9",
    sun: { azimuth: place.region === "town" ? 315 : 95, elevation: place.region === "town" ? 28 : 32 },
    far: { end: "fog", reach: 70 },
    rings: { near: { calls: 30, triangles: 60000 }, mid: { calls: 35, triangles: 90000 }, far: { calls: 20, triangles: 30000 } },
    surfaces: [{ name: "ground", x: place.centre[0], z: place.centre[1], w: 60, d: 60, top: 0 }],
    path: place.path,
    player: { radius: 0.4, height: 1.8 },
    camera: { pos: [place.centre[0] + 40, 30, place.centre[1] + 40], target: [place.centre[0] + 60, 40, place.centre[1] + 60], up: [0, 1, 0], fovY: 50, aspect: 1.7778, near: 0.1, far: 140 },
    rules: { contrastMin: 3 },
    assets,
  };
}

export const PLACE_KEYS = Object.keys(PLACES);

export default { PLACES, MISSING, SLOTS, PLACE_KEYS, angleOf, posOf, planScene, placedPieces, missingPieces };
