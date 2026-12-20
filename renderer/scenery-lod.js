/* Far LOD for scenery.

   Every scenery prop is one InstancedMesh per (file, part), so the draw list in
   town is fixed at load: 99 instanced draws for the settled region, of which 91
   are the nine town prop kits (baker-stall 11 parts, greengrocer 17, handcart 9,
   campfire 14, canvas-tent 12, barrel-planter 10, spice-sacks 8, oak-barrel 5,
   wall-lantern 5). Those draws stay. What this pass removes is triangles: a part
   whose every instance is far from the camera keeps its material, its UVs and
   its normals, and draws a decimated copy of the same geometry instead.

   Rules it keeps:
   - every prop and every instance stays exactly as the builder placed it;
   - no material, texture, normal map or UV is touched;
   - a mesh swaps geometry only, never its instance matrices;
   - the full geometry is kept for the whole visit, and the light one is
     disposed when its container goes away;
   - the scan runs on a timer, not inside the frame loop, and uses one
     module-level scratch vector. */

import * as THREE from "three";
import { decimate } from "../assets/asset-pack.js?v=508";

export const FAR_DISTANCE = 22;
export const NEAR_DISTANCE = 17;
/* Nothing past this is drawn at all: a prop the player cannot see is not a
   prop worth a draw call. The fence keeps the far town edge out of the frame
   instead of stacking it up as a dark band behind the near town. */
export const CULL_DISTANCE = 96;
export const FAR_TRI_FRACTION = 0.25;
export const MIN_TRIS = 2000;
export const SCAN_MS = 500;

const scratch = new THREE.Vector3();

function triCount(geometry) {
  if (!geometry) return 0;
  if (geometry.index) return geometry.index.count / 3;
  const pos = geometry.attributes && geometry.attributes.position;
  return pos ? pos.count / 3 : 0;
}

function lightCopy(geometry) {
  const tris = triCount(geometry);
  if (tris < MIN_TRIS) return null;
  const budget = Math.max(300, Math.round(tris * FAR_TRI_FRACTION));
  if (budget >= tris) return null;
  let light = null;
  try {
    light = decimate(geometry, budget);
  } catch {
    return null;
  }
  if (!light || light === geometry) return null;
  for (const name of Object.keys(geometry.attributes)) {
    if (light.attributes[name]) continue;
    try {
      light.dispose();
    } catch {}
    return null;
  }
  const lightTris = triCount(light);
  if (!(lightTris > 0) || lightTris >= tris) {
    try {
      light.dispose();
    } catch {}
    return null;
  }
  light.computeBoundingSphere();
  light.computeBoundingBox();
  light.userData = { ...(geometry.userData || {}), farLod: true };
  return { geometry: light, tris: lightTris };
}

/* the flat list of instance positions for a mesh: x, y, z per instance */
function instancePoints(mesh) {
  const count = mesh.count || 0;
  const out = new Float32Array(count * 3);
  if (!count || !mesh.instanceMatrix) return out;
  const array = mesh.instanceMatrix.array;
  for (let i = 0; i < count; i++) {
    out[i * 3] = array[i * 16 + 12];
    out[i * 3 + 1] = array[i * 16 + 13];
    out[i * 3 + 2] = array[i * 16 + 14];
  }
  return out;
}

export function createFarLod({ getCamera } = {}) {
  const entries = [];
  const seen = new WeakSet();
  const stats = { meshes: 0, built: 0, far: 0, culled: 0, fullTris: 0, lightTris: 0, disposed: 0, swaps: 0 };

  function collect(root) {
    const found = [];
    if (!root) return found;
    root.traverse((node) => {
      if (!node.isInstancedMesh) return;
      if (typeof node.name !== "string" || !node.name.startsWith("scenery:")) return;
      if (!node.geometry || seen.has(node)) return;
      found.push(node);
    });
    return found;
  }

  function build(root) {
    let built = 0;
    for (const mesh of collect(root)) {
      seen.add(mesh);
      stats.meshes++;
      const light = lightCopy(mesh.geometry);
      if (!light) continue;
      mesh.userData.farLodDone = true;
      const fullTris = triCount(mesh.geometry);
      entries.push({
        mesh,
        full: mesh.geometry,
        light: light.geometry,
        points: instancePoints(mesh),
        fullTris,
        lightTris: light.tris,
        far: false,
      });
      stats.built++;
      stats.fullTris += fullTris;
      stats.lightTris += light.tris;
      built++;
    }
    return built;
  }

  function swap(entry, far) {
    if (entry.far === far) return 0;
    entry.mesh.geometry = far ? entry.light : entry.full;
    entry.far = far;
    stats.far += far ? 1 : -1;
    stats.swaps++;
    return 1;
  }

  const cameraAt = new THREE.Vector3();

  /* the distance to the nearest instance, because detail is owed to the
     instance the player can walk up to */
  function nearest(entry) {
    const points = entry.points;
    if (!points.length) {
      entry.mesh.getWorldPosition(scratch);
      return scratch.distanceToSquared(cameraAt);
    }
    let best = Infinity;
    for (let i = 0; i < points.length; i += 3) {
      scratch.set(points[i], points[i + 1], points[i + 2]).applyMatrix4(entry.mesh.matrixWorld);
      const d = scratch.distanceToSquared(cameraAt);
      if (d < best) best = d;
    }
    return best;
  }

  function scan() {
    const camera = typeof getCamera === "function" ? getCamera() : null;
    if (!camera || !entries.length) return 0;
    camera.getWorldPosition(cameraAt);
    let swaps = 0;
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      const mesh = entry.mesh;
      if (!mesh.parent) continue;
      const d2 = nearest(entry);
      if (entry.baseVisible === undefined) entry.baseVisible = mesh.visible !== false;
      const cull = d2 > CULL_DISTANCE * CULL_DISTANCE;
      if (cull !== !!entry.culled) {
        entry.culled = cull;
        mesh.visible = entry.baseVisible && !cull;
        stats.culled += cull ? 1 : -1;
      }
      if (entry.far) {
        if (d2 < NEAR_DISTANCE * NEAR_DISTANCE) swaps += swap(entry, false);
      } else if (d2 > FAR_DISTANCE * FAR_DISTANCE) {
        swaps += swap(entry, true);
      }
    }
    return swaps;
  }

  function prune() {
    let removed = 0;
    for (let i = entries.length - 1; i >= 0; i--) {
      const entry = entries[i];
      if (entry.mesh && entry.mesh.parent) continue;
      try {
        entry.light.dispose();
      } catch {}
      try {
        entry.mesh.geometry = entry.full;
      } catch {}
      if (entry.far) stats.far = Math.max(0, stats.far - 1);
      entries.splice(i, 1);
      stats.disposed++;
      removed++;
    }
    return removed;
  }

  function state() {
    return {
      ...stats,
      live: entries.length,
      farShare: stats.built ? Math.round((stats.far / stats.built) * 1000) / 1000 : 0,
      cullDistance: CULL_DISTANCE,
    };
  }

  return { build, scan, prune, state, entries, stats };
}

/* page wiring: build when a region or the world is ready, then scan on a timer.
   Nothing here runs inside the frame loop. */
function boot() {
  if (typeof window === "undefined") return null;
  const lod = createFarLod({
    getCamera: () => {
      const wyld = window.__wyld;
      return (wyld && wyld.camera) || null;
    },
  });
  function sceneNow() {
    const wyld = window.__wyld;
    if (wyld && wyld.scene) return wyld.scene;
    const gpu = window.__WYLD_GPU;
    return (gpu && gpu.renderCtx && gpu.renderCtx.scene) || null;
  }
  let timer = 0;
  function schedule() {
    if (timer) return;
    timer = setTimeout(() => {
      timer = 0;
      try {
        const scene = sceneNow();
        if (scene) lod.build(scene);
      } catch {}
    }, 900);
  }
  window.addEventListener("wyld-region", schedule);
  window.addEventListener("wyld-world-ready", schedule);
  setInterval(() => {
    try {
      lod.prune();
      lod.scan();
    } catch {}
  }, SCAN_MS);
  window.__WYLD_LOD = {
    build: () => lod.build(sceneNow()),
    scan: () => lod.scan(),
    state: () => lod.state(),
  };
  schedule();
  /* the first region can be built before this module is even imported, so keep
     looking for scenery for a short while, then stop for good */
  let tries = 0;
  const poll = setInterval(() => {
    tries++;
    const built = (() => {
      try {
        const scene = sceneNow();
        return scene ? lod.build(scene) : 0;
      } catch {
        return 0;
      }
    })();
    if (built || tries > 120) clearInterval(poll);
  }, 2000);
  return lod;
}

if (typeof window !== "undefined") boot();
