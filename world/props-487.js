/* Build 487 — the named places of 487, drawn where they sit on the road.

   The 486 pass keeps drawing its region plan at the region's own centre; this one
   draws the named places of the 487 map at their world spots, one instanced draw
   per kind for the region the keeper is in, so a region costs no more than the
   sorts of piece it has. `?plan487=all` draws every place; `?plan487=0` turns it
   off. `probe()` reports the draws and triangles the places add.
*/

import * as THREE from "three";
import { ALL, PLACE_KEYS, REGION_ROAD, NO_INTERIOR, ART_ONLY, report } from "./layout-487-core.js?v=508";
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
const ON = q.get("plan487") !== "0";
const ALL_ON = q.get("plan487") === "all";

const state = { built: false, drawn: [], byRegion: {}, draws: 0, placed: 0, triangles: 0 };

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

function geometryOf(kind) {
  if (kind === "fence") return fenceGeometry();
  if (KINDS[kind]) return KINDS[kind].build();
  if (K480[kind]) return K480[kind].build();
  return null;
}

export function trisOf(kind) {
  const g = geometryOf(kind);
  return g && g.index ? g.index.count / 3 : 0;
}

/* the zone the keeper stands in, by world x */
function zoneOf(a) {
  let best = null;
  try {
    const x = a.player.pos.x;
    for (const z of a.ZONES) if (!best || Math.abs(z.x - x) < Math.abs(best.x - x)) best = z;
  } catch {}
  return best;
}

const ZONE_REGION = { hollow: "town", desert: "desert", snow: "snow", volcanic: "volcanic", forest: "forest", "hollow-deep": "cave", sea: "coast", mire: "ranch" };

/* the cost of one region's places: one draw per kind, triangles as placed */
export function costOf(region) {
  const kinds = {};
  let pieces = 0;
  for (const key of PLACE_KEYS) {
    const p = ALL[key];
    if (p.region !== region) continue;
    for (const s of report(p).settled.pieces) {
      kinds[s.piece] = (kinds[s.piece] || 0) + 1;
      pieces++;
    }
  }
  let tris = 0;
  for (const [k, n] of Object.entries(kinds)) tris += trisOf(k) * n;
  return { region, places: PLACE_KEYS.filter((k) => ALL[k].region === region).length, pieces, draws: Object.keys(kinds).length, triangles: Math.round(tris) };
}

/* draw one region's places, or every place when asked */
export function drawRegion(region) {
  const a = api();
  const scene = a && a.scene;
  if (!scene || state.drawn.includes(region)) return false;
  const mat = sharedMaterial(sheetTexture());
  const m = new THREE.Matrix4();
  const qt = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const byKind = {};
  let pieces = 0;
  for (const key of PLACE_KEYS) {
    const p = ALL[key];
    if (p.region !== region) continue;
    for (const s of report(p).settled.pieces) {
      (byKind[s.piece] = byKind[s.piece] || []).push({ ...s, place: p });
      pieces++;
    }
  }
  let draws = 0;
  let tris = 0;
  for (const [kind, list] of Object.entries(byKind)) {
    const geo = geometryOf(kind);
    if (!geo) continue;
    const mesh = new THREE.InstancedMesh(geo, mat, list.length);
    mesh.name = "plan487-" + region + "-" + kind;
    list.forEach((s, i) => {
      m.compose(new THREE.Vector3(s.place.centre[0] + s.across, s.pos ? s.pos[1] - s.height / 2 : 0, s.place.centre[1] + s.along), qt.setFromAxisAngle(new THREE.Vector3(0, 1, 0), 0), one);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    draws++;
    if (geo.index) tris += (geo.index.count / 3) * list.length;
  }
  state.drawn.push(region);
  state.draws += draws;
  state.placed += pieces;
  state.triangles += tris;
  state.byRegion[region] = { ...costOf(region), drawnDraws: draws, drawnTriangles: Math.round(tris) };
  return true;
}

export function run() {
  if (!ON) return probe();
  if (ALL_ON) for (const r of Object.keys(REGION_ROAD)) drawRegion(r);
  else {
    const z = zoneOf(api());
    const region = z && ZONE_REGION[z.id];
    if (region) drawRegion(region);
  }
  state.built = true;
  return probe();
}

export function probe() {
  return { on: ON, built: state.built, drawn: state.drawn, byRegion: state.byRegion, draws: state.draws, placed: state.placed, triangles: Math.round(state.triangles), places: PLACE_KEYS.length, noInterior: NO_INTERIOR, artOnly: ART_ONLY.length };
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
    window.__WYLD_PLAN487 = { probe, run, drawRegion, costOf, places: ALL };
  } catch {}
  setTimeout(kick, 7000);
  setTimeout(kick, 12000);
  return true;
}

export default { boot, run, drawRegion, probe, costOf };
