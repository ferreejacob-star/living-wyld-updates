/* Build 485 — the sea shore and the lava river, placed; and the pair list read.

   No new sheet, no new material: the pieces are build 480's, 481's and 482's,
   instanced one draw per kind. `?plan485=0` turns it off. */

import * as THREE from "three";
import { PLACES, PLACE_KEYS, PICTURES, CANONICAL, DOUBLED, GLOW, report } from "./layout-485-core.js?v=508";
import { KINDS, sheetTexture, sharedMaterial } from "./props-482-core.js?v=508";
import { fenceGeometry } from "./props-481-core.js?v=508";
import { KINDS as K480 } from "./props-480-core.js?v=508";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();
const ON = q.get("plan485") !== "0";
const state = { built: false, areas: {}, draws: 0, placed: 0, pair: null };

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
  const spots = {};
  for (const key of PLACE_KEYS) {
    const place = PLACES[key];
    const r = report(place);
    state.areas[key] = { picture: place.picture, pieces: place.pieces.length, moved: r.settled.moves, faults: r.aud.faults.length, worst: r.aud.worst, lane: r.lanes.map((l) => l.clear) };
    for (const p of r.settled.pieces) if (KINDS[p.piece] || p.piece === "fence") (spots[p.piece] = spots[p.piece] || []).push({ p, place });
  }
  state.pair = { pictures: PICTURES.length, scenes: Object.keys(CANONICAL).length, doubled: DOUBLED.map((d) => d.plan + " -> " + d.of) };

  if (scene) {
    const mat = sharedMaterial(sheetTexture());
    const m = new THREE.Matrix4();
    const qt = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    for (const [kind, list] of Object.entries(spots)) {
      const geo = kind === "fence" ? fenceGeometry() : KINDS[kind] ? KINDS[kind].build() : K480[kind] ? K480[kind].build() : null;
      if (!geo) continue;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.name = "plan485-" + kind;
      list.forEach(({ p, place }, i) => {
        m.compose(new THREE.Vector3(place.centre[0] + p.across, p.at != null ? p.at : 0, place.centre[1] + p.along), qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0), one);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      state.draws++;
      state.placed += list.length;
    }
  }

  state.built = true;
  try {
    window.__WYLD_PLAN485 = { probe, run, areas: state.areas, pair: state.pair, glow: GLOW, draws: state.draws };
  } catch {}
  return probe();
}

export function probe() {
  return { on: ON, built: state.built, areas: state.areas, pair: state.pair, draws: state.draws, placed: state.placed, sceneReady: !!(api() && api().scene) };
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
    window.__WYLD_PLAN485 = { probe, run };
  } catch {}
  setTimeout(kick, 5500);
  setTimeout(kick, 10500);
  return true;
}

export default { boot, run, probe };
