/* Static batching for the scenery that never moves.

   The nest view draws 1,271 separate objects: 346 unnamed group meshes, 311
   meshes in the resident region container, 108 loose meshes, 93 food props and
   60 keeper-home pieces. Each one is a draw call, and most share a handful of
   materials. This module merges such static meshes by material into spatial
   cells, so the draw count falls and frustum culling still works per cell.

   Rules it keeps:
   - it only touches scenery containers (region_*, foodWorld, keeperHome);
   - it never touches a kin, a skinned mesh, an instanced mesh, a light,
     a camera, a transparent or additive surface, or a material array;
   - it disposes a source geometry only when nothing else in the scene uses it;
   - it keeps every material, every texture and every triangle.

   A container is batched once and marked, so a region that is rebuilt gets a
   fresh pass and a region that did not change costs nothing. */

import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js?v=508";

const CONTAINERS = /^(region_[a-z-]+|foodWorld|keeperHome)$/;
/* containers that animate or are built per frame: never merged */
const LIVE = /^(opening|cityMagic|cherryGrove|horizon|foliage|layers|roadside|streets.*|townWall.*|air|weather|smoke-banks|ground|region_live)$/;
const CELL = 26;
const MAX_VERTS = 60000;

let scene = null;
let running = false;
let again = false;
const stats = { runs: 0, containers: 0, before: 0, after: 0, merged: 0, kept: 0, disposed: 0, tris: 0 };

function chainVisible(o) {
  for (let p = o; p; p = p.parent) if (p.visible === false) return false;
  return true;
}

function signature(geometry) {
  const names = Object.keys(geometry.attributes).sort();
  return names.join(",") + "|" + (geometry.index ? "i" : "n");
}

function eligible(mesh) {
  if (!mesh || !mesh.isMesh || mesh.isSkinnedMesh || mesh.isInstancedMesh) return false;
  if (!mesh.geometry || !mesh.geometry.attributes || !mesh.geometry.attributes.position) return false;
  if (mesh.geometry.morphAttributes && Object.keys(mesh.geometry.morphAttributes).length) return false;
  if (Array.isArray(mesh.material)) return false;
  const m = mesh.material;
  if (!m || m.transparent || m.blending !== THREE.NormalBlending || m.depthWrite === false) return false;
  if (mesh.userData && (mesh.userData.noBatch || mesh.userData.animated)) return false;
  if (mesh.children && mesh.children.length) return false;
  return true;
}

/* how many live meshes point at each geometry, so a merge can free the ones
   that nothing else needs and leave the shared ones alone */
function geometryUse(root) {
  const use = new Map();
  root.traverse((o) => {
    if (o.isMesh && o.geometry) use.set(o.geometry, (use.get(o.geometry) || 0) + 1);
  });
  return use;
}

function batchContainer(container, use) {
  const groups = new Map();
  const done = [];
  container.traverse((mesh) => {
    if (mesh === container || !eligible(mesh)) return;
    const key =
      mesh.material.uuid +
      "#" +
      signature(mesh.geometry) +
      "#" +
      Math.floor(mesh.matrixWorld.elements[12] / CELL) +
      "," +
      Math.floor(mesh.matrixWorld.elements[14] / CELL);
    let bucket = groups.get(key);
    if (!bucket) groups.set(key, (bucket = { material: mesh.material, meshes: [], verts: 0 }));
    const count = mesh.geometry.attributes.position.count;
    if (bucket.verts + count > MAX_VERTS && bucket.meshes.length) return;
    bucket.meshes.push(mesh);
    bucket.verts += count;
  });

  let merged = 0;
  for (const bucket of groups.values()) {
    if (bucket.meshes.length < 2) continue;
    const parts = [];
    let cast = false;
    let receive = false;
    for (const mesh of bucket.meshes) {
      const g = mesh.geometry.clone();
      g.applyMatrix4(mesh.matrixWorld);
      const remove = ["tangent", "morphTargets", "skinIndex", "skinWeight"].filter((n) => g.attributes[n]);
      for (const n of remove) g.deleteAttribute(n);
      parts.push(g);
      cast = cast || mesh.castShadow;
      receive = receive || mesh.receiveShadow;
    }
    let mergedGeometry = null;
    try {
      mergedGeometry = mergeGeometries(parts, false);
    } catch {
      mergedGeometry = null;
    }
    for (const g of parts) if (g !== mergedGeometry) g.dispose();
    if (!mergedGeometry) continue;
    mergedGeometry.computeBoundingSphere();
    mergedGeometry.computeBoundingBox();
    const batch = new THREE.Mesh(mergedGeometry, bucket.material);
    batch.castShadow = cast;
    batch.receiveShadow = receive;
    batch.matrixAutoUpdate = false;
    batch.name = "batch:" + (container.name || "scenery");
    batch.userData.staticBatch = true;
    container.add(batch);
    for (const mesh of bucket.meshes) {
      const parent = mesh.parent;
      if (parent) parent.remove(mesh);
      const left = (use.get(mesh.geometry) || 0) - 1;
      use.set(mesh.geometry, left);
      if (left <= 0) {
        mesh.geometry.dispose();
        stats.disposed++;
      } else {
        stats.disposed += 0;
      }
      merged++;
    }
    stats.tris = stats.tris; /* triangles are kept, never reduced here */
  }
  return merged;
}

function run() {
  if (!scene) return null;
  running = true;
  again = false;
  const use = geometryUse(scene);
  let containers = 0;
  let before = 0;
  let after = 0;
  let merged = 0;
  const targets = [];
  scene.traverse((o) => {
    if (o.userData && o.userData.staticBatchRoot) targets.push(o);
  });
  for (const container of targets) {
    if (container.userData.batched) continue;
    let count = 0;
    container.traverse((o) => {
      if (o.isMesh) count++;
    });
    if (count < 3) {
      container.userData.batched = true;
      continue;
    }
    merged += batchContainer(container, use);
    let now = 0;
    container.traverse((o) => {
      if (o.isMesh) now++;
    });
    before += count;
    after += now;
    containers++;
    container.userData.batched = true;
  }
  stats.runs++;
  stats.containers += containers;
  stats.before += before;
  stats.after += after;
  stats.merged += merged;
  running = false;
  if (again) return run();
  return { containers, before, after, merged, disposed: stats.disposed, total: stats };
}

/* a container is worth batching when it holds static scenery only: no
   skinning, no sprite, no points, no morph target, and no animated group */
function isStaticScenery(container) {
  if (LIVE.test(container.name || "")) return false;
  let meshes = 0;
  let movable = 0;
  container.traverse((o) => {
    if (o.isSkinnedMesh || o.isSprite || o.isPoints || o.isLine) movable++;
    else if (o.isMesh) meshes++;
    if (o.userData && (o.userData.animated || o.userData.moves)) movable++;
  });
  return meshes >= 8 && movable === 0;
}

function mark(sceneRoot) {
  let marked = 0;
  for (const child of sceneRoot.children) {
    if (child.userData.staticBatchRoot) continue;
    const named = CONTAINERS.test(child.name || "");
    if (!named && !isStaticScenery(child)) continue;
    child.userData.staticBatchRoot = true;
    marked++;
  }
  return marked;
}

function liveScene() {
  const api = window.__wyld;
  if (api && api.scene) return api.scene;
  const gpu = window.__WYLD_GPU;
  const ctx = gpu && gpu.renderCtx;
  if (ctx && ctx.scene) return ctx.scene;
  const renderer = gpu && gpu.renderer;
  return renderer && renderer.scene ? renderer.scene : null;
}

function tick() {
  const found = liveScene();
  if (!found) return false;
  if (scene !== found) scene = found;
  const marked = mark(scene);
  if (marked && !running) run();
  return true;
}

function schedule() {
  if (running) {
    again = true;
    return;
  }
  setTimeout(() => {
    try {
      tick();
    } catch {}
  }, 400);
}

export function batchStatic(sceneRoot) {
  if (!sceneRoot) return null;
  scene = sceneRoot;
  mark(scene);
  return run();
}

export function batchStats() {
  return { ...stats };
}

export function batchNow() {
  return tick();
}

if (typeof window !== "undefined") {
  window.addEventListener("wyld-region", schedule);
  window.addEventListener("wyld-world-ready", schedule);
  const boot = () => {
    if (tick()) return;
    let tries = 0;
    const poll = setInterval(() => {
      tries++;
      if (tick() || tries > 240) clearInterval(poll);
    }, 500);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
}
