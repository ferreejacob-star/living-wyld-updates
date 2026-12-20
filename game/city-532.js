/* Build 532 — the city stands on its ground, and nothing grows through the street.

   The fault: the city pavement is laid at y ≈ 0.6, but the Hollow terrain over the
   same place is at y ≈ 7.6. The city is only correct in `hollow-deep`. So here the
   terrain under the city footprint is levelled to the pavement, with a six-metre
   ramp at the edge so the rest of the region is left alone.

   Also: every scatter instance (tree, fern, bush, rock) inside the street grid plus
   a three-metre margin is taken out, and the number is counted.

   window.__CITY532  ·  probes() prints the heights  ·  ?city532=0 turns it off
*/
import * as THREE from "three";

const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("city532") === "0";

const S = {
  on: !OFF,
  zone: null,
  base: null,          /* pavement height, world y */
  terrain: null,       /* terrain height under the city, world y */
  delta: 0,            /* terrain minus pavement, before the fix */
  vertsMoved: 0,
  terrainMeshes: 0,
  scatterRejected: 0,
  scatterMeshes: 0,
  probes: [],
  fixed: false,
};

const g = () => (typeof window !== "undefined" && window.__wyld) || null;
const sceneOf = () => { const a = g(); return (a && a.scene) || null; };

/* the pavement mesh and its height */
/* the street batch that really holds the tiles: the one whose instance positions spread widest */
export function streetMesh() {
  const sc = sceneOf();
  const cands = [];
  sc && sc.traverse((o) => {
    if ((o.isMesh || o.isInstancedMesh) && o.geometry && (o.name || "").startsWith("streets:city")) cands.push(o);
  });
  let best = null, spread = -1;
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const c of cands) {
    if (!c.isInstancedMesh) { if (!best) best = c; continue; }
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
    for (let i = 0; i < c.count; i++) { c.getMatrixAt(i, m); m.premultiply(c.matrixWorld); v.setFromMatrixPosition(m); minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x); minZ = Math.min(minZ, v.z); maxZ = Math.max(maxZ, v.z); }
    const sp = Math.max(maxX - minX, maxZ - minZ);
    if (sp > spread) { spread = sp; best = c; }
  }
  return best;
}

/* every street tile position, world space */
export function streetPoints() {
  const mesh = streetMesh();
  if (!mesh) return [];
  const out = [], m = new THREE.Matrix4(), v = new THREE.Vector3();
  if (mesh.isInstancedMesh) {
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld); v.setFromMatrixPosition(m); if (v.x || v.z) out.push({ x: v.x, y: v.y, z: v.z }); }
  }
  return out;
}

function pavement(mesh) {
  if (!mesh) return null;
  if (mesh.isInstancedMesh) {
    const pts = streetPoints();
    if (pts.length) { const ys = pts.map((q2) => q2.y).sort((a, b) => a - b); return ys[Math.floor(ys.length / 2)]; }
  }
  if (mesh.isInstancedMesh) {
    const m = new THREE.Matrix4(), v = new THREE.Vector3();
    const ys = [];
    for (let i = 0; i < mesh.count; i++) { mesh.getMatrixAt(i, m); m.premultiply(mesh.matrixWorld); v.setFromMatrixPosition(m); ys.push(v.y); }
    ys.sort((a, b) => a - b);
    return ys.length ? ys[Math.floor(ys.length / 2)] : null;
  }
  const b = new THREE.Box3().setFromObject(mesh);
  return (b.min.y + b.max.y) / 2;
}

/* the terrain meshes, and the highest ground that is not the city */
function terrainMeshes() {
  const sc = sceneOf();
  const out = [];
  sc && sc.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
    const n = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
    if (/^(ground|land:|terrain)/i.test(n.trim()) || /ground_\d|terrain/i.test(n)) out.push(o);
  });
  return out;
}

function groundAt(x, z) {
  const sc = sceneOf();
  const rc = new THREE.Raycaster(new THREE.Vector3(x, 300, z), new THREE.Vector3(0, -1, 0));
  rc.far = 400;
  const hits = rc.intersectObjects(sc.children, true).filter((h) => {
    const o = h.object; if (!o.isMesh || !o.visible) return false;
    const n = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
    if (/streets:city|^town:|cityWall|mist|art530|halo|pool|sky/i.test(n)) return false;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m && (m.transparent || m.depthWrite === false)) return false;
    return true;
  });
  return hits.length ? hits[0].point.y : null;
}

function footprint(mesh) {
  const pts = streetPoints();
  if (pts.length) {
    let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9, minY = 1e9, maxY = -1e9;
    for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
    return { minX, maxX, minZ, maxZ, midY: (minY + maxY) / 2 };
  }
  const b = new THREE.Box3().setFromObject(mesh);
  return { minX: b.min.x, maxX: b.max.x, minZ: b.min.z, maxZ: b.max.z, midY: (b.min.y + b.max.y) / 2 };
}

/* 1. level the terrain under the city, ramp at the edge */
function levelCity(fp, toY, margin = 6) {
  S.vertsMoved = 0;
  const meshes = terrainMeshes();
  S.terrainMeshes = meshes.length;
  const v = new THREE.Vector3();
  for (const mesh of meshes) {
    const pos = mesh.geometry.attributes.position;
    let touched = false;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      const dx = Math.max(fp.minX - v.x, 0, v.x - fp.maxX);
      const dz = Math.max(fp.minZ - v.z, 0, v.z - fp.maxZ);
      const outside = Math.hypot(dx, dz);
      if (outside > margin) continue;
      const inside = Math.max(0, 1 - outside / margin);      /* 1 in the city, 0 at the ramp edge */
      const want = v.y + (toY - v.y) * inside;
      if (Math.abs(want - v.y) < 0.02) continue;
      const local = mesh.worldToLocal(new THREE.Vector3(v.x, want, v.z));
      pos.setY(i, local.y);
      touched = true;
      S.vertsMoved += 1;
    }
    if (touched) {
      pos.needsUpdate = true;
      mesh.geometry.computeBoundingBox();
      mesh.geometry.computeBoundingSphere();
    }
  }
}

/* 2. keep scatter out of the street grid plus three metres */
function clearScatter(fp, margin = 3) {
  const sc = sceneOf();
  S.scatterRejected = 0;
  S.scatterMeshes = 0;
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), s = new THREE.Vector3(), r = new THREE.Quaternion(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  sc && sc.traverse((o) => {
    if (!o.isInstancedMesh || !o.geometry) return;
    const n = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
    if (!/tree|fern|bush|shrub|rock|foliage|plant|grass|flower|reed|log|stump|pine|oak/i.test(n)) return;
    S.scatterMeshes += 1;
    let killed = 0;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m); m.premultiply(o.matrixWorld);
      v.setFromMatrixPosition(m);
      if (v.x < fp.minX - margin || v.x > fp.maxX + margin || v.z < fp.minZ - margin || v.z > fp.maxZ + margin) continue;
      o.setMatrixAt(i, zero);
      killed += 1;
    }
    if (killed) { o.instanceMatrix.needsUpdate = true; S.scatterRejected += killed; }
  });
}

/* the three probes, taken before the fix and again after it */
export function probes() {
  const mesh = streetMesh();
  if (!mesh) return { zone: S.zone, why: "no streets:city" };
  const fp = footprint(mesh);
  const pts = [[0, 0], [24, -18], [-22, 20]];
  const rows = pts.map(([x, z]) => ({ x, z, terrain: round(groundAt(x, z)), pavement: round(pavement(mesh)) }));
  return { zone: S.zone || (window.__WYLD_REGION || null), at: rows.map((r) => [r.x, r.z]), terrain: rows.map((r) => r.terrain), pavement: rows.map((r) => r.pavement), delta: round((rows[0].terrain || 0) - (rows[0].pavement || 0)) };
}

const round = (n) => (n == null ? null : +n.toFixed(3));

export function fix() {
  if (!S.on) return S;
  const a = g();
  if (!a || !a.scene) return S;
  S.zone = window.__WYLD_REGION || (a.zone && a.zone.id) || null;
  const mesh = streetMesh();
  if (!mesh) return S;
  const before = probes();
  S.probesBefore = before;
  S.base = round(pavement(mesh));
  const fp = footprint(mesh);
  /* the terrain level we want: the tallest ground at the probes, so the city never sinks */
  const ground = [groundAt(0, 0), groundAt(24, -18), groundAt(-22, 20)].filter((n) => n != null);
  S.terrain = round(ground.length ? Math.max(...ground) : null);
  S.delta = round((S.terrain != null && S.base != null) ? S.terrain - S.base : 0);
  if (q.get("citylevel") !== "0" && S.terrain != null && S.base != null && Math.abs(S.delta) > 0.12) {
    levelCity(fp, S.base, 6);
    S.fixed = true;
  }
  clearScatter(fp, 3);
  S.probesAfter = probes();
  return S;
}

export function stats() { return { ...S }; }

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const tick = () => {
    try {
      const a = g();
      if (a && a.scene && window.__WYLD_REGION) { if (!S.fixed) fix(); else { S.zone = window.__WYLD_REGION; } }
    } catch {}
  };
  tick();
  setInterval(tick, 2500);
  try { window.__CITY532 = { fix, probes, stats, streetPoints, streetMesh }; } catch {}
  return true;
}

export default { boot, fix, probes, stats };
