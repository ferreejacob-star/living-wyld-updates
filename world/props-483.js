/* Build 483 — the places 482 left, the roads checked, and the four pieces placed.

   No new material, no new sheet: the four pieces use build 482's 4 by 4 sheet
   and its one material, and they are instanced, so the set costs four draws.

   The pass publishes the area reports, the road table, and where the four pieces
   stand. `?plan483=0` turns it off. */

import * as THREE from "three";
import { PLACES, PLACE_KEYS, report, roadReport, squareReport, streetLamps } from "./layout-483-core.js?v=508";
import { KINDS, sheetTexture, sharedMaterial } from "./props-482-core.js?v=508";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();
const ON = q.get("plan483") !== "0";

const state = { built: false, areas: {}, roads: [], square: null, street: null, draws: 0, placed: 0 };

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

  for (const key of PLACE_KEYS) {
    const place = PLACES[key];
    const r = report(place);
    state.areas[key] = {
      picture: place.picture,
      pieces: place.pieces.length,
      moved: r.settled.moves,
      faults: r.aud.faults.length,
      worst: r.aud.worst,
      lane: r.lanes.map((l) => ({ where: l.door, length: l.length, clear: l.clear })),
    };
  }
  state.roads = roadReport();
  const sq = squareReport();
  state.square = { pieces: sq.pieces.length, moved: sq.moved, faults: sq.faults.length, worst: sq.worst, placed: sq.placed.map((p) => ({ name: p.name, at: p.pos })) };
  const st = streetLamps();
  state.street = { lamps: st.where, faults: st.faults.length, faultsNamed: st.faults.map((f) => f.rule + ": " + f.detail) };

  if (scene) {
    const tex = sheetTexture();
    const mat = sharedMaterial(tex);
    const m = new THREE.Matrix4();
    const qt = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const byKind = {};
    for (const p of sq.placed) (byKind[p.piece] = byKind[p.piece] || []).push(p);
    for (const [kind, list] of Object.entries(byKind)) {
      if (!KINDS[kind]) continue;
      const mesh = new THREE.InstancedMesh(KINDS[kind].build(), mat, list.length);
      mesh.name = "plan483-square-" + kind;
      list.forEach((p, i) => {
        m.compose(new THREE.Vector3(p.pos[0], 0, p.pos[2]), qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0), one);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      state.draws++;
      state.placed += list.length;
    }
    const lamps = st.lamps;
    if (lamps.length && KINDS.bannerLamp) {
      const mesh = new THREE.InstancedMesh(KINDS.bannerLamp.build(), mat, lamps.length);
      mesh.name = "plan483-street-bannerLamp";
      lamps.forEach((p, i) => {
        m.compose(new THREE.Vector3(p.pos[0], 0, p.pos[2]), qt, one);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      scene.add(mesh);
      state.draws++;
      state.placed += lamps.length;
    }
  }

  state.built = true;
  try {
    window.__WYLD_PLAN483 = { probe, run, areas: state.areas, roads: state.roads, square: state.square, street: state.street, draws: state.draws };
  } catch {}
  return probe();
}

export function probe() {
  return {
    on: ON,
    built: state.built,
    areas: state.areas,
    roads: state.roads,
    square: state.square,
    street: state.street,
    draws: state.draws,
    placed: state.placed,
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
    window.__WYLD_PLAN483 = { probe, run };
  } catch {}
  setTimeout(kick, 4500);
  setTimeout(kick, 9500);
  return true;
}

export default { boot, run, probe };
