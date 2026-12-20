/* Build 482 — the four pieces 481 named, placed in the five areas.

   One 4 by 4 sheet, one material, four kinds. Each kind is one InstancedMesh
   across all five areas, so the set costs four draws however many pieces stand
   in the world. The 480 sheet and its material are not touched.

   The pass places the four new kinds and the fence run. The other pieces the
   plans name (arches, cairns, barrels, crates, braziers, standing stones, the
   steps and the runed floor) are the game's own or build 480's, and are named in
   the plan and audited, not re-placed here.

   `?plan482=0` turns it off. */

import * as THREE from "three";
import { PLACES, PLACE_KEYS, report } from "./layout-482-core.js?v=508";
import { KINDS, KIND_KEYS, sheetTexture, sharedMaterial, kindTriangles } from "./props-482-core.js?v=508";
import { fenceGeometry } from "./props-481-core.js?v=508";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();
const ON = q.get("plan482") !== "0";

const state = { built: false, draws: 0, placed: 0, areas: {}, lanes: {}, faults: {}, tris: null };

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

export function run() {
  if (!ON) return probe();
  const a = api();
  const scene = a && a.scene;
  if (!scene) return probe();

  const tex = sheetTexture();
  const mat = sharedMaterial(tex);
  const fenceGeo = fenceGeometry();
  state.tris = kindTriangles();

  const spots = {};
  for (const key of PLACE_KEYS) {
    const place = PLACES[key];
    const r = report(place);
    state.areas[key] = {
      picture: place.picture,
      pieces: place.pieces.length,
      moved: r.settled.moves,
      faults: r.aud.faults.length,
      worst: r.aud.worst,
      lanes: r.lanes.map((l) => ({ door: l.door, length: l.length, clear: l.clear })),
    };
    state.lanes[key] = r.lanes;
    state.faults[key] = r.aud.faults;
    for (const p of r.settled.pieces) {
      if (p.piece === "fence") (spots.fence = spots.fence || []).push({ p, place });
      else if (KINDS[p.piece]) (spots[p.piece] = spots[p.piece] || []).push({ p, place });
    }
  }

  const m = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  for (const [kind, list] of Object.entries(spots)) {
    const geo = kind === "fence" ? fenceGeo : KINDS[kind].build();
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.name = "plan482-" + kind;
    list.forEach(({ p, place }, i) => {
      const x = place.centre[0] + p.across;
      const z = place.centre[1] + p.along;
      qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot || 0);
      m.compose(new THREE.Vector3(x, p.at != null ? p.at : 0, z), qt, one);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    state.draws++;
    state.placed += list.length;
  }

  state.built = true;
  try {
    window.__WYLD_PLAN482 = { probe, run, areas: state.areas, lanes: state.lanes, faults: state.faults, tris: state.tris, draws: state.draws };
  } catch {}
  return probe();
}

export function probe() {
  return {
    on: ON,
    built: state.built,
    draws: state.draws,
    placed: state.placed,
    areas: state.areas,
    lanes: state.lanes,
    faults: state.faults,
    tris: state.tris,
    sceneReady: !!(api() && api().scene),
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const kick = () => {
    try {
      run();
    } catch {}
  };
  try {
    window.addEventListener("wyld-world-ready", kick);
    window.addEventListener("wyld-region", kick);
  } catch {}
  try {
    window.__WYLD_PLAN482 = { probe, run };
  } catch {}
  setTimeout(kick, 4000);
  setTimeout(kick, 9000);
  return true;
}

export default { boot, run, probe };
