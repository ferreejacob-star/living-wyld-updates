/* Build 479 — the layout pass.

   It takes the three plans in layout-479-core.js and moves the game's own props
   into them. It builds nothing: no mesh, no material, no texture. A piece the
   scene already has is moved to its slot; a piece the scene does not have is
   reported by name and left alone.

   The light and the surfaces are build 478's. This pass touches position and
   facing only.

   `?layout479=0` turns it off. */

import { PLACES, PLACE_KEYS, posOf, placedPieces, missingPieces } from "./layout-479-core.js?v=508";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const ON = q.get("layout479") !== "0";

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

/* The name a plan piece is looked up by in the scene. The town builds its props
   as one group of named meshes, so the lookup is a name match inside that
   group. */
function findByName(root, name) {
  let hit = null;
  try {
    root.traverse((o) => {
      if (hit || !o || !o.name) return;
      if (o.name === name) hit = o;
    });
  } catch {}
  return hit;
}

function faceCentre(obj, place) {
  try {
    const dx = place.centre[0] - obj.position.x;
    const dz = place.centre[1] - obj.position.z;
    if (Math.abs(dx) + Math.abs(dz) > 1e-6) obj.rotation.y = Math.atan2(dx, dz);
  } catch {}
}

const state = { runs: 0, last: -1e9, out: null, on: ON };

const RESCAN_MS = 5000;

export function run(force) {
  if (!state.on) return state.out;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (!force && now - state.last < RESCAN_MS) return state.out;
  state.last = now;
  const a = api();
  const scene = a && a.scene;
  if (!scene) return state.out;

  const out = {};
  for (const key of PLACE_KEYS) {
    const place = PLACES[key];
    const planned = placedPieces(place);
    const absent = missingPieces(place).map((p) => p.piece + "#" + p.n);
    let moved = 0;
    const notFound = [];
    for (const piece of planned) {
      const obj = findByName(scene, piece.piece);
      if (!obj) {
        notFound.push(piece.piece + "#" + piece.n);
        continue;
      }
      try {
        const [x, y, z] = posOf(piece, place);
        obj.position.set(x, y, z);
        faceCentre(obj, place);
        obj.updateMatrixWorld && obj.updateMatrixWorld();
        moved++;
      } catch {
        notFound.push(piece.piece + "#" + piece.n);
      }
    }
    out[key] = { planned: planned.length, moved, notFound, absent };
  }
  state.out = out;
  state.runs++;
  return out;
}

export function probe() {
  return { on: state.on, runs: state.runs, places: state.out, sceneReady: !!(api() && api().scene) };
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
    window.__WYLD_LAYOUT479 = { probe, run: (f) => run(f !== false), set: (on) => ((state.on = !!on), run(true)) };
  } catch {}
  setTimeout(kick, 2500);
  setTimeout(kick, 6000);
  const poll = setInterval(() => {
    try {
      if (document.hidden) return;
      run(false);
    } catch {}
  }, 5000);
  setTimeout(() => clearInterval(poll), 180000);
  return true;
}

export default { boot, run, probe };
