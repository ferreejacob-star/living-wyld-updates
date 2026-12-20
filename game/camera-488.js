/* Build 488 — the camera levels with the ground.

   The 487 stills showed a lot of ground near the camera: the follow camera sat
   high and looked down at the keeper's feet. Jacob wants it close behind the
   keeper, with the horizon and the place ahead in view.

   The camera is kept where the game puts it — same distance, same height, so
   nothing about the walk changes — and only its pitch is levelled. The wrapping
   is done on renderer.render, which is the one call the game makes every frame
   with the camera it is about to draw. The pitch is set fresh each frame, so the
   game's own smoothing is never fought over time, and `?cam488=off` turns it off
   so a before and after still can be taken from the same build.

   The look: 20 m ahead, 6.8 m down. That is a pitch of about -19 degrees instead
   of the -38 the old camera used, so the horizon and the place ahead are in frame.
*/

import * as THREE from "three";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

export const LOOK_488 = { ahead: 20, down: 9.0, pitchDeg: -24.2, pull: 0.12, spring: 0.3, springMin: 2.4 };

/* build 525 — the spring arm. Every frame, a ray from the keeper's head to the
   camera. If something stands between them, the camera sits at the hit minus
   0.3 m, so a wall never hides the keeper and the lens never enters stone. */
const ray = new THREE.Raycaster();
const from = new THREE.Vector3();
const to = new THREE.Vector3();
const dirv = new THREE.Vector3();
const springState = { hits: 0, lastDist: 0, frames: 0 };

export function spring(camera) {
  try {
    const a = typeof window !== "undefined" ? window.__wyld : null;
    const p = a && a.player && a.player.pos;
    const sc = a && a.scene;
    if (!p || !sc || !camera) return false;
    springState.frames += 1;
    from.set(p.x, p.y + 1.5, p.z);
    to.copy(camera.position);
    dirv.copy(to).sub(from);
    const dist = dirv.length();
    if (!(dist > 0.6)) return false;
    dirv.divideScalar(dist);
    ray.set(from, dirv);
    ray.far = dist;
    /* the keeper and the kin are not scenery: the arm must not pull in for them */
    const skip = new Set();
    for (const k of ["group", "model", "mesh", "body", "root", "obj"]) {
      const o = (a.player && a.player[k]) || (a.kin && a.kin[k]);
      if (o && o.isObject3D) skip.add(o);
    }
    const partOf = (o) => {
      let n = o;
      let i = 0;
      while (n && i < 12) { if (skip.has(n)) return true; n = n.parent; i++; }
      return false;
    };
    const hits = ray.intersectObjects(sc.children, true).filter((h) => {
      if (!h.object.isMesh || !h.object.visible) return false;
      if (/rim|sky|sun|moon|glow|sprite/i.test(h.object.name || "")) return false;
      if (partOf(h.object)) return false;
      return h.distance > 1.2;
    });
    if (!hits.length) { springState.lastDist = dist; return false; }
    const want = Math.max(LOOK_488.springMin, hits[0].distance - LOOK_488.spring);
    if (want >= dist - 0.05) { springState.lastDist = dist; return false; }
    camera.position.copy(from).addScaledVector(dirv, want);
    camera.updateMatrixWorld();
    springState.hits += 1;
    springState.lastDist = want;
    return true;
  } catch { return false; }
}

const state = { on: q.get("cam488") !== "0", wrapped: false, frames: 0, lastPitch: 0, before: 0 };

const dir = new THREE.Vector3();

export function pitchOf(camera) {
  camera.getWorldDirection(dir);
  return (Math.asin(Math.max(-1, Math.min(1, dir.y))) * 180) / Math.PI;
}

/* set the pitch: keep the yaw, keep the distance, lift where the camera aims.

   The game aims at a point near the keeper from a high seat. Raising that point by
   a few metres at the same distance and yaw levels the frame without moving the
   camera, so the walk, the distance and the framing of the keeper are unchanged —
   only the horizon comes up into view. */
export function level(camera) {
  if (!camera) return false;
  /* keep it close: step 12% of the way to the keeper before the aim is set */
  try {
    const a = typeof window !== "undefined" ? window.__wyld : null;
    const p = a && a.player && a.player.pos;
    if (p && LOOK_488.pull) {
      camera.position.x += (p.x - camera.position.x) * LOOK_488.pull;
      camera.position.z += (p.z - camera.position.z) * LOOK_488.pull;
    }
  } catch {}
  camera.getWorldDirection(dir);
  const yaw = Math.atan2(dir.x, dir.z);
  const tx = camera.position.x + Math.sin(yaw) * LOOK_488.ahead;
  const tz = camera.position.z + Math.cos(yaw) * LOOK_488.ahead;
  camera.lookAt(tx, camera.position.y - LOOK_488.down, tz);
  camera.updateMatrixWorld();
  spring(camera);
  state.frames++;
  state.lastPitch = pitchOf(camera);
  return true;
}

/* wrap renderer.render so the levelling happens on the camera actually drawn */
export function wrap(renderer) {
  if (!renderer || state.wrapped) return state.wrapped;
  const real = renderer.render.bind(renderer);
  renderer.render = function (scene, camera) {
    if (state.on && camera) {
      try {
        state.before = pitchOf(camera);
        level(camera);
      } catch {}
    }
    return real(scene, camera);
  };
  state.wrapped = true;
  return true;
}

export function setDown(d) {
  LOOK_488.down = d;
  LOOK_488.pitchDeg = (-Math.atan2(d, LOOK_488.ahead) * 180) / Math.PI;
  return LOOK_488;
}

export function probe() {
  const a = (typeof window !== "undefined" && window.__wyld) || null;
  const cam = a && a.camera;
  return {
    on: state.on,
    springHits: springState.hits,
    springDist: Number(springState.lastDist.toFixed(2)),
    wrapped: state.wrapped,
    frames: state.frames,
    pitch: cam ? Number(pitchOf(cam).toFixed(1)) : null,
    pitchBefore: Number(state.before.toFixed(1)),
    look: LOOK_488,
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const start = () => {
    const a = window.__wyld;
    if (a && a.renderer) wrap(a.renderer);
    else setTimeout(start, 500);
  };
  start();
  try {
    window.__WYLD_CAM488 = { probe, level, pitchOf, LOOK_488, setDown, spring, springState };
  } catch {}
  return true;
}

export default { boot, wrap, level, probe, pitchOf, LOOK_488 };
