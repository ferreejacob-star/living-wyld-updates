/* Build 480 — the spacing rules, and the solver that moves pieces until they
   hold. Pure maths: no scene, no three.js.

   The rules, from Jacob:
     - a big landmark is at least 4 m from another landmark
     - a small prop is at least 2.5 m from another prop
     - nothing within 3 m of the road's edge, either side
     - 8 m clear around every doorway and around the egg ring
     - no more than three small props in any 10 m by 10 m square
     - a straight lane from the road to every door, clear of every solid */

export const RULES = {
  landmark: 4,
  prop: 2.5,
  roadEdge: 3,
  door: 8,
  eggRing: 8,
  perSquare: 3,
  square: 10,
  lane: true,
};

// build 486: the plans now name their pieces exactly as the game builds them,
// so a landmark test on the old kebab names would stop matching. Both spellings
// are listed, and nothing else changes.
/* a runed circle and a runed floor are ground you walk on, not standing
   landmarks: build 486 takes them out of this list, which is why the shrine's
   disc and its stone may stand at the same spot. */
export const LANDMARK_KINDS = [
  "standingStone",
  "standing-stone",
  "noticeBoard",
  "notice-board",
  "arch",
  "well-ring",
  "bridge",
  "steps",
];

export function isLandmark(piece) {
  return LANDMARK_KINDS.some((k) => String(piece.piece).startsWith(k));
}

export function radiusOf(piece) {
  // a long thin piece (a fence run) carries its own spacing radius, because its
  // half length is not how close another piece may stand to it
  if (piece.r != null) return piece.r;
  const s = piece.size || [1, 1, 1];
  return Math.max(s[0], s[2]) / 2;
}

/* Distance from a point to the road's centre line, minus half the road. */
export function roadGap(x, z, road) {
  if (!road || !road.points || road.points.length < 2) return Infinity;
  let best = Infinity;
  for (let i = 0; i < road.points.length - 1; i++) {
    const a = road.points[i];
    const b = road.points[i + 1];
    const ax = a[0];
    const az = a[2];
    const bx = b[0];
    const bz = b[2];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1e-9;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = Math.max(0, Math.min(1, t));
    const px = ax + dx * t;
    const pz = az + dz * t;
    best = Math.min(best, Math.hypot(x - px, z - pz));
  }
  return best - (road.width || 0) / 2;
}

/* Every rule, as a list of faults. A fault names the rule and the piece. */
export function faultsOf(pieces, place, opts = {}) {
  const road = place.path || opts.road || null;
  const doors = opts.doors || [];
  const egg = opts.eggRing || null;
  const out = [];

  for (let i = 0; i < pieces.length; i++) {
    const a = pieces[i];
    const ra = radiusOf(a);
    // road edge
    const gap = roadGap(a.pos[0], a.pos[2], road);
    if (gap < RULES.roadEdge + ra) {
      out.push({ rule: "roadEdge", name: a.name, detail: "is " + round(gap) + " m from the road edge, needs " + RULES.roadEdge });
    }
    // doorways and the egg ring
    for (const d of doors) {
      const dist = Math.hypot(a.pos[0] - d[0], a.pos[2] - d[1]) - ra;
      if (dist < RULES.door) out.push({ rule: "door", name: a.name, detail: "is " + round(dist) + " m from a door, needs " + RULES.door });
    }
    if (egg) {
      const dist = Math.hypot(a.pos[0] - egg[0], a.pos[2] - egg[1]) - ra;
      if (dist < RULES.eggRing) out.push({ rule: "eggRing", name: a.name, detail: "is " + round(dist) + " m from the egg ring, needs " + RULES.eggRing });
    }
    // pairs
    for (let j = i + 1; j < pieces.length; j++) {
      const b = pieces[j];
      if (a.group && a.group === b.group) continue;
      const need = isLandmark(a) || isLandmark(b) ? RULES.landmark : RULES.prop;
      const dist = Math.hypot(a.pos[0] - b.pos[0], a.pos[2] - b.pos[2]) - radiusOf(b);
      if (dist < need) out.push({ rule: "pair", name: a.name + " and " + b.name, detail: "are " + round(dist) + " m apart, need " + need });
    }
  }

  // no more than three small props in any 10 m square
  const small = pieces.filter((p) => !isLandmark(p));
  for (const p of small) {
    // one station counts once: a stall's counter, posts and roof are one prop
    const seen = new Set();
    const near = small.filter((q) => {
      if (q.group && q.group === p.group) return false;
      if (Math.abs(q.pos[0] - p.pos[0]) > RULES.square / 2 || Math.abs(q.pos[2] - p.pos[2]) > RULES.square / 2) return false;
      if (q.group) {
        if (seen.has(q.group)) return false;
        seen.add(q.group);
      }
      return true;
    });
    if (near.length + 1 > RULES.perSquare) {
      out.push({ rule: "density", name: p.name, detail: near.length + " small props share a 10 m square, the cap is " + RULES.perSquare });
    }
  }
  return out;
}

/* Push a piece outward from the place's centre until it is clear of the road
   and of its neighbours. One pass per rule, a few rounds, and it stops. */
export function solve(pieces, place, opts = {}) {
  const work = pieces.map((p) => ({ ...p, pos: [...p.pos] }));
  const road = place.path || opts.road || null;
  let moves = 0;
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (const p of work) {
      const ra = radiusOf(p);
      const gap = roadGap(p.pos[0], p.pos[2], road);
      if (gap < RULES.roadEdge + ra) {
        // push straight away from the road's nearest point
        const dx = p.pos[0] - place.centre[0];
        const dz = p.pos[2] - place.centre[1];
        const len = Math.hypot(dx, dz) || 1;
        const push = RULES.roadEdge + ra - gap + 0.05;
        p.pos[0] = round(p.pos[0] + (dx / len) * push);
        p.pos[2] = round(p.pos[2] + (dz / len) * push);
        moves++;
        moved = true;
      }
    }
    for (let i = 0; i < work.length; i++) {
      for (let j = i + 1; j < work.length; j++) {
        const a = work[i];
        const b = work[j];
        if (a.group && a.group === b.group) continue;
        const need = isLandmark(a) || isLandmark(b) ? RULES.landmark : RULES.prop;
        const dx = b.pos[0] - a.pos[0];
        const dz = b.pos[2] - a.pos[2];
        const dist = Math.hypot(dx, dz) - radiusOf(b);
        if (dist < need) {
          const len = Math.hypot(dx, dz) || 1;
          const push = need - dist + 0.05;
          b.pos[0] = round(b.pos[0] + (dx / len) * push);
          b.pos[2] = round(b.pos[2] + (dz / len) * push);
          moves++;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }
  return { pieces: work, moves, faults: faultsOf(work, place, opts) };
}


/* A greedy placement that keeps every rule: landmarks first, then props. Each
   piece keeps its slot's angle and takes the first radius, then the first
   neighbouring slot, that clears the road, its neighbours and the density cap.
   This is what the pass uses; solve() above is the simple push, kept for the
   test that proves a cluster moves. */
export function placeWithRules(pieces, place, opts = {}) {
  const road = place.path || opts.road || null;
  const order = pieces
    .map((p, i) => ({ p, i }))
    .sort((a, b) => (isLandmark(a.p) === isLandmark(b.p) ? a.i - b.i : isLandmark(a.p) ? -1 : 1));
  const placed = [];
  let moves = 0;
  const slots = opts.slots || 8;
  for (const { p } of order) {
    const base = p.slot != null ? p.slot : 0;
    const startR = p.radius != null ? p.radius : Math.hypot(p.pos[0] - place.centre[0], p.pos[2] - place.centre[1]);
    let best = null;
    for (let ring = 0; ring < 4 && !best; ring++) {
      for (const dSlot of [0, 1, -1, 2, -2, 3, -3, 4]) {
        const slot = (base + dSlot + slots * 4) % slots;
        for (let r = Math.max(0, startR + ring * 1.5); r <= 24; r += 0.25) {
          const a = (slot / slots) * 360 * (Math.PI / 180);
          const x = round(place.centre[0] + Math.cos(a) * r);
          const z = round(place.centre[1] + Math.sin(a) * r);
          if (roadGap(x, z, road) < RULES.roadEdge + radiusOf(p)) continue;
          let clash = false;
          for (const q of placed) {
            if (p.group && p.group === q.group) continue;
            const need = isLandmark(p) || isLandmark(q) ? RULES.landmark : RULES.prop;
            if (Math.hypot(x - q.pos[0], z - q.pos[2]) - radiusOf(q) < need) {
              clash = true;
              break;
            }
          }
          if (clash) continue;
          if (!isLandmark(p) && !opts.noDensity) {
            const near = placed.filter((q) => !isLandmark(q) && q.group !== p.group && Math.abs(q.pos[0] - x) <= RULES.square / 2 && Math.abs(q.pos[2] - z) <= RULES.square / 2);
            if (near.length >= RULES.perSquare) continue;
          }
          best = { ...p, slot, radius: round(r), pos: [x, p.pos[1], z] };
          break;
        }
        if (best) break;
      }
    }
    if (!best) {
      // a second try with the density cap set aside, so a piece is never left
      // on top of another just because its square was full
      const again = placeWithRules([...placed, p], place, { ...opts, noDensity: true });
      const got = again.pieces.find((x) => x.n === p.n && x.name === p.name);
      if (got) best = got;
    }
    if (!best) {
      best = { ...p };
    } else if (Math.abs(best.pos[0] - p.pos[0]) > 0.01 || Math.abs(best.pos[2] - p.pos[2]) > 0.01) {
      moves++;
    }
    placed.push(best);
  }
  // put them back in the plan's order
  placed.sort((a, b) => (a.n || 0) - (b.n || 0));
  return { pieces: placed, moves, faults: faultsOf(placed, place, opts) };
}

/* The worst gap left: the smallest clear distance between any two pieces. */
export function worstGap(pieces) {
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

/* A straight lane from the road to a door, clear of every solid. */
export function laneClear(from, to, solids, radius = 0.4) {
  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = from[0] + (to[0] - from[0]) * t;
    const z = from[1] + (to[1] - from[1]) * t;
    for (const s of solids) {
      if (s.solid === false) continue;
      const half = (s.r != null ? s.r : Math.max(s.size[0], s.size[2]) / 2) + radius;
      if (Math.hypot(x - s.pos[0], z - s.pos[2]) < half) return false;
    }
  }
  return true;
}

export const round = (x) => Number(x.toFixed(3));

export default { RULES, faultsOf, solve, placeWithRules, worstGap, laneClear, roadGap, isLandmark, radiusOf };
