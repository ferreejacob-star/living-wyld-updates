/* Build 481 — the town street and the ranch yard, as plans.

   Two plans in the same numbered form as 479's square and shrine: every piece,
   its spot, its size, its height, and the builder that makes it. A street is a
   line, not a ring, so a piece may stand at `along` (metres up the street) and
   `across` (metres to the side) instead of at a slot and a radius. The square
   and the shrine keep the ring form.

   Which picture: the town street takes picture 5 (the boardwalk between ruined
   towers: a long run of posts and rails, two stone arches as the landmarks, the
   road down the middle). The ranch yard takes picture 2 (the terraced ground
   between rock walls: an open yard with a stone arch, a run of fence, and the
   house at one end).

   The game builds the street with buildTownProps (site/game/town-props.js): a
   well, four stalls, two benches, hedges, a signpost and lamps every 16 m on
   both sides of the road at x = centre+80. The ranch yard is built by the ranch
   home (site/game/ranch-444.js) and its trough (site/game/opening.js). This file
   names those pieces and adds the ones the pictures ask for. */

import { RULES, faultsOf, laneClear, roadGap, isLandmark, radiusOf } from "./spacing-480-core.js?v=508";

export const STREET = {
  key: "street",
  name: "Town street",
  picture: 5,
  region: "town",
  // the street runs north from the town's prop centre, along +z
  centre: [0, 0],
  ground: 0,
  path: { width: 4, points: [[0, 0, 0], [0, 0, 160]] },
  doors: [
    { name: "inn door", x: -14, z: 42 },
    { name: "forge door", x: -14, z: 82 },
    { name: "shop door", x: -14, z: 122 },
  ],
  pieces: [],
};

export const YARD = {
  key: "yard",
  name: "Ranch yard",
  picture: 2,
  region: "ranch",
  centre: [0, -11],
  ground: 0,
  path: { width: 4, points: [[0, 0, 20], [0, 0, -4]] },
  doors: [{ name: "home door", x: -2.9, z: -10.8, own: "home" }],
  pieces: [],
};

/* ------------------------------------------------------------ the street */

const street = [];
let n = 0;
const add = (list, p) => {
  n += 1;
  list.push({ n, ...p });
  return list[list.length - 1];
};

add(street, { piece: 'arch', across: -9.6, along: 24, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: 'roadside' });
add(street, { piece: 'arch', across: 9.6, along: 140, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: 'roadside' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:12' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 12, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:12' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 12, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:12' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 12, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:12' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 32, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:32' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 32, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:32' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 32, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:32' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 32, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:32' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 52, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:52' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 52, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:52' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 52, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:52' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 52, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:52' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 72, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:72' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 72, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:72' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 72, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:72' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 72, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:72' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 92, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:92' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 92, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:92' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 92, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:92' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 92, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:92' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 112, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:112' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 112, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:112' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 112, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:112' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 112, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:112' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 132, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:132' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 132, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:132' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 132, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:132' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 132, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:132' });
add(street, { piece: 'lamp-posts', across: -5.8, along: 152, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:-1:152' });
add(street, { piece: 'lamp-heads', across: -5.8, along: 152, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:-1:152' });
add(street, { piece: 'lamp-posts', across: 5.8, along: 152, height: 3.4, size: [0.4, 3.4, 0.4], r: 0.2, source: 'town-props', group: 'lamp:1:152' });
add(street, { piece: 'lamp-heads', across: 5.8, along: 152, height: 0.4, size: [0.5, 0.4, 0.5], r: 0.25, source: 'town-props', at: 3.2, group: 'lamp:1:152' });
add(street, { piece: 'fence', across: -9, along: 30, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:-1:26' });
add(street, { piece: 'fence', across: 9, along: 26, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:1:26' });
add(street, { piece: 'fence', across: -9, along: 66, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:-1:66' });
add(street, { piece: 'fence', across: 9, along: 66, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:1:66' });
add(street, { piece: 'fence', across: -9, along: 106, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:-1:106' });
add(street, { piece: 'fence', across: 9, along: 106, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:1:106' });
add(street, { piece: 'fence', across: -9, along: 146, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:-1:146' });
add(street, { piece: 'fence', across: 9, along: 146, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:1:146' });
add(street, { piece: 'barrel', across: 7.6, along: 46, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null });
add(street, { piece: 'crate', across: 8.1, along: 50, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null });
add(street, { piece: 'barrel', across: -8.1, along: 63, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null });

STREET.pieces = street;

/* --------------------------------------------------------------- the yard */

const yard = [];
n = 0;
add(yard, { piece: 'home', across: -5.8, along: 0.2, height: 2.8, size: [5.8, 2.8, 5], r: 3.4, source: 'ranch-444' });
add(yard, { piece: 'trough', across: 6.4, along: 14.6, height: 0.62, size: [2, 0.62, 0.8], r: 1, source: 'opening' });
add(yard, { piece: 'arch', across: 7.5, along: 9, height: 3.1, size: [2.6, 3.1, 0.6], r: 1.3, source: 'roadside' });
add(yard, { piece: 'fence', across: 6, along: 3, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:6:7' });
add(yard, { piece: 'fence', across: -6, along: -6, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:-6:-3' });
add(yard, { piece: 'fence', across: -6, along: 7, height: 1.1, size: [0.2, 1.1, 8], r: 0.6, source: null, group: 'fence:-6:7' });
add(yard, { piece: 'barrel', across: 3, along: -10, height: 0.8, size: [0.7, 0.8, 0.7], r: 0.35, source: null });
add(yard, { piece: 'crate', across: -9, along: 6, height: 0.6, size: [0.8, 0.6, 0.8], r: 0.4, source: null });
add(yard, { piece: 'brazier', across: 9, along: -8, height: 1, size: [0.8, 1, 0.8], r: 0.4, source: null });

YARD.pieces = yard;

export const PLACES = { street: STREET, yard: YARD };
export const PLACE_KEYS = Object.keys(PLACES);

/* A piece's world spot. A ring piece uses its slot and radius (479's form); a
   street piece uses its along and across. */
export function posOf(piece, place) {
  if (piece.along != null || piece.across != null) {
    const x = place.centre[0] + (piece.across || 0);
    const z = place.centre[1] + (piece.along || 0);
    const y = (place.ground || 0) + (piece.at != null ? piece.at : piece.height / 2);
    return [round(x), round(y), round(z)];
  }
  const a = ((piece.slot || 0) / 8) * Math.PI * 2;
  const r = piece.radius || 0;
  const y = (place.ground || 0) + (piece.at != null ? piece.at : piece.height / 2);
  return [round(place.centre[0] + Math.cos(a) * r), round(y), round(place.centre[1] + Math.sin(a) * r)];
}

export const round = (x) => Number(x.toFixed(3));

export function placedPieces(place) {
  return place.pieces.filter((p) => p.source);
}

export function missingPieces(place) {
  return place.pieces.filter((p) => !p.source);
}

/* Every piece as the spacing rules see it: a name, a spot, a size, a spacing
   radius, and the group that makes a station one prop. */
export function spacedPieces(place) {
  return place.pieces.map((p) => ({
    n: p.n,
    name: p.piece + "#" + p.n,
    piece: p.piece,
    pos: posOf(p, place),
    size: p.size,
    r: p.r,
    group: p.group || p.piece + ":" + p.n,
  }));
}

/* The lane from the road to a door, as the points it passes, and whether it is
   clear of every solid. The road point is the nearest point on the road's
   centre line, so the lane starts at the road and not in the middle of it. */
export function laneTo(door, place, solids) {
  const road = place.path;
  let best = null;
  for (let i = 0; i < road.points.length - 1; i++) {
    const a = road.points[i];
    const b = road.points[i + 1];
    const dx = b[0] - a[0];
    const dz = b[2] - a[2];
    const len2 = dx * dx + dz * dz || 1e-9;
    let t = ((door.x - a[0]) * dx + (door.z - a[2]) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = a[0] + dx * t;
    const pz = a[2] + dz * t;
    const d = Math.hypot(door.x - px, door.z - pz);
    if (!best || d < best.d) best = { d, x: px, z: pz };
  }
  const from = [best.x, best.z];
  const to = [door.x, door.z];
  const clear = laneClear(from, to, solids);
  return { door: door.name, from, to, length: round(Math.hypot(to[0] - from[0], to[1] - from[1])), clear };
}

/* The whole plan, checked: the spacing faults, the worst gap, and one lane per
   door. */
export function audit(place) {
  const pieces = spacedPieces(place);
  const faults = faultsOf(pieces, place, { doors: [] });
  const solids = pieces.map((p) => ({ pos: p.pos, size: p.size, r: p.r, piece: p.piece, solid: true }));
  const lanes = (place.doors || []).map((d) => laneTo(d, place, solids.filter((s) => s.piece !== d.own)));
  return { pieces, faults, lanes, worst: worstGapOf(pieces) };
}

/* The placer for a street: a line, not a ring. Landmarks first, then props.
   Each piece keeps its along, and takes the first across (outward from the
   road, then inward) that clears the road, its neighbours and the density cap.
   The result is baked back into the plan, so the plan file holds the numbers. */
export function settle(place, opts = {}) {
  const work = place.pieces.map((p) => ({ ...p, pos: posOf(p, place) }));
  const order = work
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (isLandmark(a.p) === isLandmark(b.p) ? a.i - b.i : isLandmark(a.p) ? -1 : 1));
  const placed = [];
  let moves = 0;
  for (const { p } of order) {
    const baseAcross = p.across != null ? p.across : 0;
    const baseAlong = p.along != null ? p.along : 0;
    const side = baseAcross < 0 ? -1 : 1;
    let best = null;
    const tries = [];
    for (let d = 0; d <= 40; d++) {
      tries.push(baseAcross + side * d * 0.5);
      if (d) tries.push(baseAcross - side * d * 0.5);
    }
    for (const across of tries) {
      for (const dAlong of [0, 1, -1, 2, -2, 3, -3, 4, -4, 6, -6]) {
        const along = baseAlong + dAlong;
        const x = place.centre[0] + across;
        const z = place.centre[1] + along;
        if (roadGap(x, z, place.path) < RULES.roadEdge + (p.r != null ? p.r : radiusOf(p))) continue;
        let clash = false;
        for (const q of placed) {
          if (p.group && p.group === q.group) continue;
          const need = isLandmark(p) || isLandmark(q) ? RULES.landmark : RULES.prop;
          if (Math.hypot(x - q.pos[0], z - q.pos[2]) - (q.r != null ? q.r : radiusOf(q)) < need) {
            clash = true;
            break;
          }
        }
        if (clash) continue;
        if (!isLandmark(p) && !opts.noDensity) {
          const near = placed.filter((q) => !isLandmark(q) && q.group !== p.group && Math.abs(q.pos[0] - x) <= RULES.square / 2 && Math.abs(q.pos[2] - z) <= RULES.square / 2);
          if (near.length >= RULES.perSquare) continue;
        }
        best = { ...p, across: round(across), along: round(along), pos: [round(x), p.pos[1], round(z)] };
        break;
      }
      if (best) break;
    }
    if (!best) best = { ...p };
    else if (Math.abs(best.pos[0] - p.pos[0]) > 0.01 || Math.abs(best.pos[2] - p.pos[2]) > 0.01) moves++;
    placed.push(best);
  }
  placed.sort((a, b) => a.n - b.n);
  // the same audit the plan gets, so the two can never disagree
  const faults = audit({ ...place, pieces: placed }).faults;
  return { pieces: placed, moves, faults };
}

export function worstGapOf(pieces) {
  let worst = Infinity;
  for (let i = 0; i < pieces.length; i++) {
    for (let j = i + 1; j < pieces.length; j++) {
      const a = pieces[i];
      const b = pieces[j];
      if (a.group && a.group === b.group) continue;
      const d = Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) - radiusOf(b);
      if (d < worst) worst = d;
    }
  }
  return worst === Infinity ? null : round(worst);
}

export default { PLACES, PLACE_KEYS, STREET, YARD, posOf, spacedPieces, audit, laneTo, settle, placedPieces, missingPieces };
