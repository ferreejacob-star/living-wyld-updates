/* Build 486 — the new reference set, placed.

   No new sheet, no new material, no new page. The pieces are build 480's, 481's
   and 482's, instanced one draw per kind. The plans are local to their region, so
   the pass draws the plan of the region the keeper stands in (the nearest zone by
   world x), and `draw(key)` draws any other plan on demand. `?plan486=0` turns it
   off, `?plan486=all` draws every plan at the origin for inspection. */

import * as THREE from "three";
import { PLACES, PLACE_KEYS, BY_PLAN, HARBOUR_SITE, NEW_PICTURES, ANGLES, GEAR, report } from "./layout-486-core.js?v=508";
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
const ON = q.get("plan486") !== "0";
const ALL = q.get("plan486") === "all";

const state = { built: false, areas: {}, draws: 0, placed: 0, triangles: 0, drawn: [] };

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

/* the pieces a kind is built from: 480's sheet, 482's sheet, or 481's fence */
function geometryOf(kind) {
  if (kind === "fence") return fenceGeometry();
  if (KINDS[kind]) return KINDS[kind].build();
  if (K480[kind]) return K480[kind].build();
  return null;
}

function planTriangles(place) {
  let tris = 0;
  for (const p of report(place).settled.pieces) {
    const g = geometryOf(p.piece);
    if (g && g.index) tris += g.index.count / 3;
  }
  return tris;
}

/* the zone whose x is nearest the keeper; the plans are local to a region */
function zoneOf(a) {
  let best = null;
  try {
    const x = a.player.pos.x;
    for (const z of a.ZONES) if (!best || Math.abs(z.x - x) < Math.abs(best.x - x)) best = z;
  } catch {}
  return best;
}

/* which plan a zone uses as its main place */
const ZONE_PLAN = { hollow: "town", desert: "desert", snow: "alpine", volcanic: "volcanic", forest: "forest", "hollow-deep": "underground", sea: "sea", mire: "ranch" };

export function draw(key) {
  const a = api();
  const scene = a && a.scene;
  const place = BY_PLAN[key];
  if (!place || !scene || state.drawn.includes(key)) return false;
  const mat = sharedMaterial(sheetTexture());
  const m = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const byKind = {};
  const r = report(place);
  for (const p of r.settled.pieces) (byKind[p.piece] = byKind[p.piece] || []).push(p);
  let draws = 0;
  let tris = 0;
  let placed = 0;
  for (const [kind, list] of Object.entries(byKind)) {
    const geo = geometryOf(kind);
    if (!geo) continue;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.name = "plan486-" + key + "-" + kind;
    list.forEach((p, i) => {
      m.compose(new THREE.Vector3(place.centre[0] + p.across, p.at != null ? p.at : 0, place.centre[1] + p.along), qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0), one);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    draws++;
    placed += list.length;
    if (geo.index) tris += (geo.index.count / 3) * list.length;
  }
  state.drawn.push(key);
  state.draws += draws;
  state.placed += placed;
  state.triangles += tris;
  state.areas[key] = { picture: place.picture, pieces: place.pieces.length, placed, moved: r.settled.moves, faults: r.aud.faults.length, worst: r.aud.worst, lane: r.lanes.every((l) => l.clear), draws, triangles: tris };
  return true;
}

export function run() {
  if (!ON) return probe();
  const a = api();
  if (ALL) {
    for (const key of PLACE_KEYS) draw(key);
    return probe();
  }
  const z = zoneOf(a);
  const key = z && ZONE_PLAN[z.id];
  if (key) draw(key);
  state.built = true;
  try {
    window.__WYLD_PLAN486 = { probe, run, draw, areas: state.areas, pictures: NEW_PICTURES.length, angles: ANGLES, gear: GEAR.length, harbour: HARBOUR_SITE, draws: state.draws };
  } catch {}
  return probe();
}

export function probe() {
  return { on: ON, built: state.built, drawn: state.drawn, areas: state.areas, draws: state.draws, placed: state.placed, triangles: state.triangles, pictures: NEW_PICTURES.length, gear: GEAR.length, harbour: HARBOUR_SITE };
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
    window.__WYLD_PLAN486 = { probe, run, draw };
  } catch {}
  setTimeout(kick, 6000);
  setTimeout(kick, 11000);
  return true;
}

export default { boot, run, draw, probe, planTriangles };
