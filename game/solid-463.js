/* Build 463 — one solid check for everything that is solid.

   The game already keeps its blockers in one list: circles `{x, z, r, h, own}`
   and wall segments `{ax, az, bx, bz, r, h, own}`. This file does not replace
   that. It gives the movement step the four moves it needs, over one list:

     built463(list)   — the list is built once, when the area loads, and dropped
                        with it. Nothing is built per frame.
     blocked463       — is a point, with a body radius, inside something solid
     slide463         — move from A to B; if B is blocked, slide along the face
                        instead of stopping dead, and never jitter at a corner
     pushOut463       — if a body is somehow inside a trunk or a wall, move it out
                        on the shortest side; never trap it
     kinStep463       — a kin goes round a trunk; if it cannot, it waits at the
                        last good spot

   No allocation inside any of them: one scratch record, reused. */

export const BODY_R_463 = 0.4;

/* a point inside a circle or a wall segment */
export function blocked463(rec, x, z, r) {
  const list = rec.list;
  const R = r === undefined ? BODY_R_463 : r;
  for (let i = 0; i < list.length; i++) {
    const b = list[i];
    if (isFinite(b.h) && b.h < 0.55) continue;
    if (b.bx !== undefined) {
      /* wall segment: nearest point on the line */
      const dx = b.bx - b.ax;
      const dz = b.bz - b.az;
      const len2 = dx * dx + dz * dz || 1;
      let t = ((x - b.ax) * dx + (z - b.az) * dz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = b.ax + dx * t;
      const pz = b.az + dz * t;
      const s = (b.r || 0.1) + R;
      if ((x - px) * (x - px) + (z - pz) * (z - pz) < s * s) return b;
    } else {
      const s = (b.r || 0.1) + R;
      if ((x - b.x) * (x - b.x) + (z - b.z) * (z - b.z) < s * s) return b;
    }
  }
  return null;
}

/* the nearest surface normal of a blocker at a point, written into scratch */
function normal463(rec, b, x, z) {
  let nx = 0;
  let nz = 0;
  if (b.bx !== undefined) {
    const dx = b.bx - b.ax;
    const dz = b.bz - b.az;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - b.ax) * dx + (z - b.az) * dz) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    nx = x - (b.ax + dx * t);
    nz = z - (b.az + dz * t);
  } else {
    nx = x - b.x;
    nz = z - b.z;
  }
  const len = Math.hypot(nx, nz) || 1;
  rec.nx = nx / len;
  rec.nz = nz / len;
  return rec;
}

/* move from (x,z) toward (nx,nz). One slide along a face, no sticking, no jitter:
   the tangent is taken from the face that was hit, so the move is smooth at a
   corner and the body never stops dead against a wall. */
export function slide463(rec, x, z, dx, dz, out, r) {
  const R = r === undefined ? BODY_R_463 : r;
  const tx = x + dx;
  const tz = z + dz;
  const hit = blocked463(rec, tx, tz, R);
  out.blocked = !!hit;
  out.slid = false;
  if (!hit) {
    out.x = tx;
    out.z = tz;
    return out;
  }
  normal463(rec, hit, tx, tz);
  const nX = rec.nx;
  const nZ = rec.nz;
  /* how much of the move goes into the face */
  const into = dx * nX + dz * nZ;
  /* take that part out: the rest runs along the face */
  const sx = dx - nX * into;
  const sz = dz - nZ * into;
  /* walk along the face from the place we started, then settle against it */
  const cx = x + sx;
  const cz = z + sz;
  pushOut463(rec, cx, cz, out, R);
  /* a real slide has travel; a body that cannot move reports it plainly */
  out.slid = Math.hypot(out.x - x, out.z - z) > 1e-4;
  return out;
}

/* if a body is inside something, push it out on the shortest side */
export function pushOut463(rec, x, z, out, r) {
  const R = r === undefined ? BODY_R_463 : r;
  let px = x;
  let pz = z;
  let moved = false;
  for (let i = 0; i < 4; i++) {
    const hit = blocked463(rec, px, pz, R);
    if (!hit) break;
    moved = true;
    normal463(rec, hit, px, pz);
    let depth;
    if (hit.bx !== undefined) {
      const dx = hit.bx - hit.ax;
      const dz = hit.bz - hit.az;
      const len2 = dx * dx + dz * dz || 1;
      let t = ((px - hit.ax) * dx + (pz - hit.az) * dz) / len2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = px - (hit.ax + dx * t);
      const ez = pz - (hit.az + dz * t);
      depth = (hit.r || 0.1) + R - Math.hypot(ex, ez);
    } else {
      depth = hit.r + R - Math.hypot(px - hit.x, pz - hit.z);
    }
    px += rec.nx * (depth + 0.001);
    pz += rec.nz * (depth + 0.001);
  }
  out.x = px;
  out.z = pz;
  out.pushed = moved;
  return out;
}

/* a kin: step toward the keeper; if a trunk is in the way, try both sides; if
   both are shut, wait at the last good spot and say so. */
export function kinStep463(rec, from, to, out, r) {
  const R = r === undefined ? 0.45 : r;
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const dist = Math.hypot(dx, dz);
  out.wait = false;
  out.wentRound = false;
  if (dist < 1e-4) {
    out.x = from.x;
    out.z = from.z;
    return out;
  }
  const step = Math.min(dist, 0.18);
  const ux = dx / dist;
  const uz = dz / dist;
  /* straight */
  if (!blocked463(rec, from.x + ux * step, from.z + uz * step, R)) {
    out.x = from.x + ux * step;
    out.z = from.z + uz * step;
    return out;
  }
  /* round: try the side it chose last, then the other, turning further each
     probe so a tight gap is still found. The turn is by angle, no allocation. */
  const side = rec.kinSide || 1;
  for (let si = 0; si < 2; si++) {
    const sgn = si === 0 ? side : -side;
    for (let k = 0; k < 4; k++) {
      const a = sgn * (0.55 + k * 0.5);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const px = ux * ca - uz * sa;
      const pz = uz * ca + ux * sa;
      const nx = from.x + px * step;
      const nz = from.z + pz * step;
      if (!blocked463(rec, nx, nz, R)) {
        out.x = nx;
        out.z = nz;
        out.wentRound = true;
        rec.kinSide = sgn;
        return out;
      }
    }
  }
  /* shut both ways: wait where it last stood */
  out.x = from.x;
  out.z = from.z;
  out.wait = true;
  return out;
}

/* one record per area: the list, the scratch and the kin's chosen side */
export function built463(list, opt) {
  const o = opt || {};
  const rec = {
    list: Array.isArray(list) ? list : [],
    nx: 0,
    nz: 0,
    kinSide: o.kinSide || 1,
    own: o.own || "",
    count: 0,
    /* the four output records, made once */
    move: { x: 0, z: 0, blocked: false, slid: false },
    push: { x: 0, z: 0, pushed: false },
    kin: { x: 0, z: 0, wait: false, wentRound: false },
  };
  rec.count = rec.list.length;
  return rec;
}

export default { BODY_R_463, blocked463, slide463, pushOut463, kinStep463, built463 };
