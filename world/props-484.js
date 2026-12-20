/* Build 484 — the volcanic plan, the two replaced plans, and the lamp fix.

   No new sheet, no new material: the pieces are build 480's, 481's and 482's,
   and they are instanced one draw per kind. `?plan484=0` turns it off. */

import * as THREE from "three";
import { PLACES, PLACE_KEYS, report, lampFix } from "./layout-484-core.js?v=508";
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
const ON = q.get("plan484") !== "0";
const state = { built: false, areas: {}, lamps: null, draws: 0, placed: 0 };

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
    for (const p of r.settled.pieces) {
      if (KINDS[p.piece] || p.piece === "fence") (spots[p.piece] = spots[p.piece] || []).push({ p, place });
    }
  }
  const fix = lampFix();
  state.lamps = { where: fix.where, worst: fix.worst.count, baseWorst: fix.baseWorst.count };

  if (scene) {
    const tex = sheetTexture();
    const mat = sharedMaterial(tex);
    const m = new THREE.Matrix4();
    const qt = new THREE.Quaternion();
    const one = new THREE.Vector3(1, 1, 1);
    const put = (name, geo, list, at) => {
      if (!list.length) return;
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.name = name;
      list.forEach((p, i) => {
        const pos = at ? at(p) : [p.place.centre[0] + p.p.across, p.p.at != null ? p.p.at : 0, p.place.centre[1] + p.p.along];
        m.compose(new THREE.Vector3(pos[0], pos[1], pos[2]), qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0), one);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      state.draws++;
      state.placed += list.length;
    };
    for (const [kind, list] of Object.entries(spots)) {
      const geo = kind === "fence" ? fenceGeometry() : KINDS[kind] ? KINDS[kind].build() : K480[kind] ? K480[kind].build() : null;
      if (geo) put("plan484-" + kind, geo, list);
    }
    // the banner lamps of the street, on the lamp posts 484 chose
    put("plan484-street-bannerLamp", KINDS.bannerLamp.build(), fix.lamps.map((l) => ({ p: l, place: { centre: [0, 0] } })), (x) => [x.p.pos[0], 0, x.p.pos[2]]);
  }

  state.built = true;
  try {
    window.__WYLD_PLAN484 = { probe, run, areas: state.areas, lamps: state.lamps, draws: state.draws };
  } catch {}
  return probe();
}

export function probe() {
  return { on: ON, built: state.built, areas: state.areas, lamps: state.lamps, draws: state.draws, placed: state.placed, sceneReady: !!(api() && api().scene) };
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
    window.__WYLD_PLAN484 = { probe, run };
  } catch {}
  setTimeout(kick, 5000);
  setTimeout(kick, 10000);
  return true;
}

export default { boot, run, probe };
