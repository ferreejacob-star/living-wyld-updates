/* Build 480 — the eight missing kinds, placed, and the spacing pass.

   One material, one texture sheet, one geometry per kind. Barrels, crates and
   braziers are instanced: one draw for every one of them, however many stand in
   the world. The notice board, the standing stone, the steps and the two runed
   flats are single meshes.

   It fills the numbered slots build 479 left empty, then spaces the three places
   by the rules in spacing-480-core.js. `?props480=0` turns it off. */

import * as THREE from "three";
import { KINDS, KIND_KEYS, sheetTexture, sharedMaterial, isSolid, kindTriangles, stepsHeightAt, STEPS } from "./props-480-core.js?v=508";
import { PLACES, PLACE_KEYS, posOf, placedPieces, missingPieces, groupOf } from "./layout-479-core.js?v=508";
import { placeWithRules, worstGap } from "./spacing-480-core.js?v=508";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const ON = q.get("props480") !== "0";


function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

const built = { material: null, texture: null, geos: {}, meshes: {}, instanced: {}, counts: {}, placed: [], solids: [], steps: [] };

function buildOnce() {
  if (built.material) return built;
  built.texture = sheetTexture();
  built.material = sharedMaterial(built.texture);
  for (const k of KIND_KEYS) built.geos[k] = KINDS[k].build();
  return built;
}

/* One InstancedMesh per instanced kind, sized to the plan, so the draw count is
   one per kind and not one per piece. */
function instanceKind(scene, kind, list) {
  if (!list.length) return null;
  const geo = built.geos[kind];
  const mesh = new THREE.InstancedMesh(geo, built.material, list.length);
  mesh.name = "props480-" + kind;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const m = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  list.forEach((p, i) => {
    qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot || 0);
    m.compose(new THREE.Vector3(p.pos[0], p.pos[1], p.pos[2]), qt, one);
    mesh.setMatrixAt(i, m);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  built.instanced[kind] = mesh;
  return mesh;
}

function singleKind(scene, kind, list) {
  for (const p of list) {
    const mesh = new THREE.Mesh(built.geos[kind], built.material);
    mesh.name = "props480-" + kind + "-" + p.n;
    mesh.position.set(p.pos[0], p.pos[1], p.pos[2]);
    mesh.rotation.y = p.rot || 0;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    built.meshes[kind + ":" + p.n] = mesh;
    if (kind === "steps") built.steps.push({ mesh, place: p.place, pos: p.pos, rot: p.rot || 0 });
  }
}

export function run(force) {
  if (!ON) return probe();
  const a = api();
  const scene = a && a.scene;
  if (!scene) return probe();
  buildOnce();

  const report = {};
  const all = [];
  for (const key of PLACE_KEYS) {
    const place = PLACES[key];
    const missing = missingPieces(place);
    const list = missing.map((p) => {
      const kind = KINDS[p.piece] ? p.piece : null;
      const pos = posOf(p, place);
      return { n: p.n, piece: p.piece, kind, pos, rot: 0, place: key, size: p.size, group: groupOf(p, place), solid: kind ? isSolid(kind) : false };
    });
    const byKind = {};
    for (const p of list) {
      if (!p.kind) continue;
      (byKind[p.kind] = byKind[p.kind] || []).push(p);
    }
    for (const [kind, items] of Object.entries(byKind)) {
      if (KINDS[kind] && KINDS[kind].instance) instanceKind(scene, kind, items);
      else singleKind(scene, kind, items);
    }
    // the pieces 479 already placed are part of the spacing too
    const existing = placedPieces(place).map((p) => ({ n: p.n, piece: p.piece, pos: posOf(p, place), size: p.size, group: p.piece + ":" + p.n, solid: isSolid(KINDS[p.piece] ? p.piece : "crate") }));
    const spaced = placeWithRules([...existing, ...list.filter((p) => p.kind)], place, {});
    report[key] = {
      filled: list.filter((p) => p.kind).length,
      missing: list.filter((p) => !p.kind).map((p) => p.piece + "#" + p.n),
      moves: spaced.moves,
      worstGap: worstGap(spaced.pieces),
      faults: spaced.faults.length,
      pieces: list.map((p) => ({ n: p.n, piece: p.piece, kind: p.kind || null, placed: !!p.kind, pos: p.pos })),
    };
    all.push(...spaced.pieces);
  }

  built.placed = all;
  built.solids = all.filter((p) => p.solid).map((p) => ({ pos: p.pos, size: p.size || [1, 1, 1], solid: true }));
  built.counts = {
    instanced: Object.keys(built.instanced).length,
    single: Object.keys(built.meshes).length,
    draws: Object.keys(built.instanced).length + Object.keys(built.meshes).length,
    pieces: all.length,
    triangles: kindTriangles().total,
  };

  try {
    window.__WYLD_SOLIDS480 = built.solids;
    window.__WYLD_STEPS480 = {
      slope: STEPS.slope,
      heightAt: (x, z) => {
        for (const s of built.steps) {
          const dx = x - s.pos[0];
          const dz = z - s.pos[2];
          const c = Math.cos(-s.rot);
          const sn = Math.sin(-s.rot);
          const lx = dx * c - dz * sn;
          const lz = dx * sn + dz * c;
          const h = stepsHeightAt(lx, lz);
          if (h != null) return s.pos[1] + h;
        }
        return null;
      },
    };
  } catch {}

  // hand the solids to the game's own list when it has one
  try {
    const list = a && (a.solids || (a.solidList && a.solidList.items));
    if (Array.isArray(list)) for (const s of built.solids) list.push(s);
  } catch {}

  return probe();
}

export function probe() {
  return {
    on: ON,
    counts: built.counts,
    placed: built.placed.length,
    solids: built.solids.length,
    draws: built.counts.draws || 0,
    instanced: Object.keys(built.instanced),
    singles: Object.keys(built.meshes).length,
    sceneReady: !!(api() && api().scene),
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const kick = () => {
    try {
      run(true);
    } catch {}
  };
  try {
    window.addEventListener("wyld-world-ready", kick);
    window.addEventListener("wyld-region", kick);
  } catch {}
  try {
    window.__WYLD_PROPS480 = { probe, run: (f) => run(f !== false) };
  } catch {}
  setTimeout(kick, 3000);
  setTimeout(kick, 7000);
  return true;
}

export default { boot, run, probe };
