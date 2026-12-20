/* Build 533 — read the ground from the game, do not guess it with rays.

   The code read found this, in game.js:
     function le(e, t) { if (!mt) return 0; const o = mt.heightAt(e, t); const n = Number.isFinite(o) ? o : 0; return ag(e, t, n); }
     K = (M, A, F, _, D) => { ... Z.position.set(ce.x, le(ce.x, ce.z) + .05, ce.z) ... W.name = D }
     K(0, 0, A, 8022610, "streets:city");

   `mt` is the height field, `mt.heightAt(x, z)` is the game's ground height, and `ag`
   is carveHollow, which lowers the ground inside the Hollow Deep. Every street tile
   is already set to `le(x, z) + 0.05`, so the city sits on the ground by
   construction. This module only proves it and prints the numbers.

   window.__GROUND533.probe()
*/
import * as THREE from "three";

let carveHollow = null;
try { ({ carveHollow } = await import("../assets/hollow-deep.js?v=508")); } catch { carveHollow = null; }

export function le(x, z) {
  const a = (typeof window !== "undefined" && window.__wyld) || null;
  const mt = a && a.terrain;
  const h = mt && typeof mt.heightAt === "function" ? mt.heightAt(x, z) : 0;
  const n = Number.isFinite(h) ? h : 0;
  try { return carveHollow ? carveHollow(x, z, n) : n; } catch { return n; }
}

/* the real street batch, by name, from the code read */
function streets() {
  const a = (typeof window !== "undefined" && window.__wyld) || null;
  const sc = a && a.scene;
  const out = [];
  sc && sc.traverse((o) => { if (o.isInstancedMesh && (o.name || "").startsWith("streets:city")) out.push(o); });
  return out;
}

/* the fix: every tile takes its height from the same function the walker uses,
   after the hollow is carved. Returns how many tiles moved. */
export function reground() {
  const meshes = streets();
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  let moved = 0, worst = 0;
  for (const mesh of meshes) {
    for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld);
      v.setFromMatrixPosition(m);
      const want = le(v.x, v.z) + 0.05;
      const d = want - v.y;
      if (Math.abs(d) < 0.005) continue;
      worst = Math.max(worst, Math.abs(d));
      m.elements[13] += d;
      mesh.setMatrixAt(i, m);
      moved += 1;
    }
    mesh.instanceMatrix.needsUpdate = true;
    try { mesh.computeBoundingSphere(); } catch {}
  }
  return { moved, worst: +worst.toFixed(3) };
}

export function probe() {
  const meshes = streets();
  if (!meshes.length) return { why: "no streets:city batch" };
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), o = new THREE.Object3D();
  let best = null;
  for (const mesh of meshes) {
    const ys = [];
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld); v.setFromMatrixPosition(m); ys.push({ x: v.x, y: v.y, z: v.z }); }
    ys.sort((a, b) => a.y - b.y);
    if (!best || ys.length > best.pts.length) best = { mesh, pts: ys };
  }
  if (!best || !best.pts.length) return { why: "street batches hold no tiles", batches: meshes.length };
  /* the pavement at a place: the tile nearest it, minus the 5 cm the builder adds */
  const pave = (x, z) => {
    let near = best.pts[0], d = Infinity;
    for (const p of best.pts) { const dd = (p.x - x) ** 2 + (p.z - z) ** 2; if (dd < d) { d = dd; near = p; } }
    return { y: +((near.y - 0.05)).toFixed(3), tile: [+near.x.toFixed(1), +near.z.toFixed(1)], dist: +Math.sqrt(d).toFixed(1) };
  };
  /* three places that really have a tile under them */
  const seeds = [[34, 0], [-34, 0], [0, -37], [0, 33], [20, -37], [-20, 33]];
  const places = seeds.map(([sx, sz]) => {
    let near = best.pts[0], d = Infinity;
    for (const p2 of best.pts) { const dd = (p2.x - sx) ** 2 + (p2.z - sz) ** 2; if (dd < d) { d = dd; near = p2; } }
    return [near.x, near.z];
  });
  const rows = places.map(([x, z]) => {
    const p = pave(x, z);
    const g = +le(x, z).toFixed(3);
    return { at: [x, z], tileAt: p.tile, tileDist: p.dist, pavement: p.y, ground: g, delta: +(p.y - g).toFixed(3) };
  });
  return { zone: (typeof window !== "undefined" && window.__WYLD_REGION) || null, batches: meshes.length, tiles: best.pts.length, rows };
}


/* ---- flat ground, by construction --------------------------------------
   The walker asks the height field for the ground. Wrap that one function and
   the whole city, or a clearing, becomes flat for everyone: the keeper, the
   street tiles, the props. A ramp of `ramp` metres carries the hillside into it.
   No mesh is levelled. */
const flats = [];
let wrappedHeight = false;

function wrapOnce() {
  if (wrappedHeight) return null;
  const a = (typeof window !== "undefined" && window.__wyld) || null;
  const mt = a && a.terrain;
  if (!mt || typeof mt.heightAt !== "function") return null;
  const orig = mt.heightAt.bind(mt);
  mt.__origHeightAt = orig;
  mt.heightAt = function (x, z) {
    const h = orig(x, z);
    let out = h;
    for (const f of flats) {
      const inside = f.test(x, z);
      if (inside >= 1) return f.base;
      if (inside > 0) out = out + (f.base - out) * inside;
    }
    return out;
  };
  wrappedHeight = true;
  return orig;
}

export function flattenRect(minX, maxX, minZ, maxZ, ramp = 8) {
  const orig = wrapOnce();
  const base = +le((minX + maxX) / 2, (minZ + maxZ) / 2).toFixed(4);
  flats.push({
    base,
    name: "rect " + [minX, maxX, minZ, maxZ].join(","),
    test(x, z) {
      const dx = Math.max(minX - x, 0, x - maxX);
      const dz = Math.max(minZ - z, 0, z - maxZ);
      const d = Math.hypot(dx, dz);
      return d <= 0 ? 1 : d >= ramp ? 0 : 1 - d / ramp;
    },
  });
  return { base, minX, maxX, minZ, maxZ, ramp, hadOriginal: !!orig };
}

export function flattenRound(cx, cz, r, ramp = 8, want = null) {
  const orig = wrapOnce();
  const base = Number.isFinite(want) ? +want.toFixed(4) : +le(cx, cz).toFixed(4);
  flats.push({
    base,
    name: "round " + [cx, cz, r].join(","),
    test(x, z) {
      const d = Math.hypot(x - cx, z - cz);
      return d <= r ? 1 : d >= r + ramp ? 0 : 1 - (d - r) / ramp;
    },
  });
  return { base, cx, cz, r, ramp, hadOriginal: !!orig };
}

export function flatHeights(pts) {
  return pts.map(([x, z, tag]) => ({ tag, x, z, h: +le(x, z).toFixed(3) }));
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  try { window.__GROUND533 = { le, probe, reground, flattenRect, flattenRound, flatHeights }; } catch {}
  return true;
}
export default { boot, probe, le };
