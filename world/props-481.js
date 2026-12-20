/* Build 481 — the town street and the ranch yard, placed and spaced.

   The game builds the street with buildTownProps and the yard with the ranch
   home and its trough. This pass does not rebuild them: it finds the props the
   game already made, moves them to the plan's spots, and adds the one new piece
   the pictures ask for (the fence run) plus the barrels, crates and brazier the
   plan calls for, on build 480's sheet and material.

   It publishes the plan, the audit and the door lanes as `__WYLD_PLAN481`.
   `?plan481=0` turns it off. */

import * as THREE from "three";
import { PLACES, PLACE_KEYS, posOf, audit, settle } from "./layout-481-core.js?v=508";
import { fenceGeometry, FENCE } from "./props-481-core.js?v=508";
import { KINDS, sheetTexture, sharedMaterial } from "./props-480-core.js?v=508";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();
const ON = q.get("plan481") !== "0";

const state = { built: false, moved: 0, added: 0, draws: 0, plans: {}, lanes: {}, faults: {} };

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

/* The street's origin is the town-props group the game already made. */
function streetOrigin(scene) {
  let g = null;
  try {
    g = scene.getObjectByName("town-props");
  } catch {}
  return g ? { group: g, x: g.position.x, z: g.position.z } : null;
}

function moveNamed(group, names, x, z, y) {
  let n = 0;
  for (const name of names) {
    const o = group.getObjectByName(name);
    if (!o) continue;
    o.position.x = x;
    o.position.z = z;
    if (y != null) o.position.y = y;
    n++;
  }
  return n;
}

export function run() {
  if (!ON) return probe();
  const a = api();
  const scene = a && a.scene;
  if (!scene) return probe();

  const tex = sheetTexture();
  const mat = sharedMaterial(tex);
  const fenceGeo = fenceGeometry();

  for (const key of PLACE_KEYS) {
    const place = PLACES[key];
    const settled = settle(place);
    const pieces = settled.pieces;
    const origin = key === "street" ? streetOrigin(scene) : null;
    const ox = origin ? origin.x : place.centre[0];
    const oz = origin ? origin.z : place.centre[1];

    // the props the game already made: move them to the plan's spot
    if (origin) {
      for (const p of pieces) {
        if (p.piece !== "lamp-posts" && p.piece !== "lamp-heads" && p.piece !== "lamp-pools") continue;
        const x = ox + p.across;
        const z = oz + p.along;
        state.moved += moveNamed(origin.group, [p.piece], x, z, p.at != null ? p.at : null);
      }
    }
    if (key === "yard") {
      const trough = pieces.find((p) => p.piece === "trough");
      if (trough) {
        const t = scene.getObjectByName("ranchTrough");
        if (t) {
          t.position.x = place.centre[0] + trough.across;
          t.position.z = place.centre[1] + trough.along;
          state.moved++;
        }
      }
    }

    // the new pieces: one InstancedMesh per kind, so one draw each
    const byKind = {};
    for (const p of pieces) {
      if (p.piece === "fence") (byKind.fence = byKind.fence || []).push(p);
      else if (p.piece === "barrels") (byKind.barrel = byKind.barrel || []).push(p);
      else if (p.piece === "crates") (byKind.crate = byKind.crate || []).push(p);
      else if (p.piece === "brazier") (byKind.brazier = byKind.brazier || []).push(p);
    }
    for (const [kind, list] of Object.entries(byKind)) {
      const geo = kind === "fence" ? fenceGeo : KINDS[kind].build();
      const mesh = new THREE.InstancedMesh(geo, mat, list.length);
      mesh.name = "plan481-" + key + "-" + kind;
      const m = new THREE.Matrix4();
      const qt = new THREE.Quaternion();
      const one = new THREE.Vector3(1, 1, 1);
      list.forEach((p, i) => {
        const x = place.centre[0] + p.across;
        const z = place.centre[1] + p.along;
        const y = p.at != null ? p.at : 0;
        qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot || 0);
        m.compose(new THREE.Vector3(x, y, z), qt, one);
        mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      scene.add(mesh);
      state.added += list.length;
      state.draws++;
    }

    const aud = audit(place);
    state.plans[key] = { pieces: pieces.length, moved: settled.moves, faults: aud.faults.length, worst: aud.worst, picture: place.picture };
    state.lanes[key] = aud.lanes;
    state.faults[key] = aud.faults;
  }

  state.built = true;
  try {
    window.__WYLD_PLAN481 = { probe, run, plans: state.plans, lanes: state.lanes, faults: state.faults, fence: FENCE };
  } catch {}
  return probe();
}

export function probe() {
  return {
    on: ON,
    built: state.built,
    moved: state.moved,
    added: state.added,
    draws: state.draws,
    plans: state.plans,
    lanes: state.lanes,
    faults: state.faults,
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
    window.__WYLD_PLAN481 = { probe, run };
  } catch {}
  setTimeout(kick, 3500);
  setTimeout(kick, 8000);
  return true;
}

export default { boot, run, probe };
