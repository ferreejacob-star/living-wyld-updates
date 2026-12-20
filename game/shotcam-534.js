/* Build 534 — a camera of our own, for stills.

   It takes over the pose inside the renderer's own render call, so whatever the
   game does with the gameplay camera, the frame is drawn from our eye:

     eye    = (x, le(x, z) + 1.70, z)
     target = (x2, le(x2, z2) + 1.20, z2)

   No raycasting, no travel, no keeper. window.__SHOT534.aim(...) sets the pose,
   .field([x,z,x2,z2]) is the same thing with a flat argument list, .off() gives
   the camera back.

   ?shot534=0 turns it off.
*/
import * as THREE from "three";
import { le } from "./ground-533.js?v=508";

const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("shot534") === "0";

const S = { on: false, eye: null, target: null, shots: 0, hiddenPlayer: false };

function sceneAndRenderer() {
  const a = (typeof window !== "undefined" && window.__wyld) || null;
  return { a, renderer: a && a.renderer, scene: a && a.scene };
}

/* take the pose inside every render */
function poseCamera(cam) {
  if (!S.on || !cam || !S.eye || !S.target) return;
  cam.position.set(S.eye[0], S.eye[1], S.eye[2]);
  cam.lookAt(S.target[0], S.target[1], S.target[2]);
  if (S.fov && cam.isPerspectiveCamera) cam.fov = S.fov;
  cam.updateMatrixWorld(true);
  if (cam.updateProjectionMatrix) cam.updateProjectionMatrix();
}

function takeOver() {
  const { a, renderer } = sceneAndRenderer();
  /* the composer is the real entry point for the scene pass */
  try {
    const comp = a && a.composer;
    if (comp && !comp.__shot534) {
      const origC = comp.render.bind(comp);
      comp.render = function (...args) {
        try { poseCamera(a.camera); } catch {}
        /* a plain draw straight to the canvas: the post pass can give a horizon
           on a camera that looks straight down, so this frame skips it */
        if (S.postOff && a.renderer && a.scene && a.camera) {
          try { a.renderer.render(a.scene, a.camera); return; } catch {}
        }
        return origC(...args);
      };
      comp.__shot534 = true;
    }
  } catch {}
  if (!renderer || renderer.__shot534) return;
  const orig = renderer.render.bind(renderer);
  renderer.render = function (scene, cam) {
    poseCamera(cam);
    return orig(scene, cam);
  };
  renderer.__shot534 = true;
}

export function aim(x, z, lookX, lookZ) {
  if (OFF) return S;
  takeOver();
  const ey = le(x, z) + 1.7;
  const ty = le(lookX, lookZ) + 1.2;
  S.eye = [x, ey, z];
  S.target = [lookX, ty, lookZ];
  S.on = true;
  S.shots += 1;
  S.pose = { eye: S.eye.map((n) => +n.toFixed(2)), target: S.target.map((n) => +n.toFixed(2)), ground: +le(x, z).toFixed(3) };
  hideKeeper(true);
  return S;
}

export function field(a) { return aim(a[0], a[1], a[2], a[3]); }

/* straight down from h metres over a place, wide field of view */
export function down(x, z, h = 60, fov = 60) {
  if (OFF) return S;
  takeOver();
  const g = le(x, z);
  S.eye = [x, g + h, z];
  S.target = [x, g, z - 0.02];
  S.fov = fov;
  S.postOff = arguments.length > 4 ? !!arguments[4] : true;
  S.on = true;
  S.shots += 1;
  S.pose = { eye: S.eye.map((n) => +n.toFixed(2)), target: S.target.map((n) => +n.toFixed(2)), ground: +g.toFixed(3), fov };
  hideKeeper(true);
  return S;
}

export function off() { S.on = false; hideKeeper(false); return S; }

/* "no player, no keeper": the model goes invisible while we shoot */
function hideKeeper(hide) {
  const a = (typeof window !== "undefined" && window.__wyld) || null;
  const p = a && a.player;
  if (!p) return;
  const roots = [p.root, p.group, p.model, p.mesh].filter((o) => o && o.isObject3D);
  for (const o of roots) { try { o.visible = !hide; } catch {} }
  /* and anything else that is the keeper or a kin: no figure in a still */
  try {
    const sc = (window.__wyld && window.__wyld.scene) || null;
    if (sc) sc.traverse((o) => {
      const n = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
      if (!/keeper|hero|avatar|kin-?body|wyldkin/i.test(n)) return;
      if (hide) { if (o.__b534vis === undefined) o.__b534vis = o.visible; o.visible = false; }
      else if (o.__b534vis !== undefined) { o.visible = o.__b534vis; delete o.__b534vis; }
    });
  } catch {}
  S.hiddenPlayer = hide;
}

export function stats() { return { ...S }; }

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const tick = () => { try { const { a } = sceneAndRenderer(); if (a && a.renderer) takeOver(); } catch {} };
  tick();
  setTimeout(tick, 1500);
  setTimeout(tick, 4000);
  try { window.__SHOT534 = { aim, field, down, off, stats, le, postOff: (v) => { S.postOff = v !== false; return S; } }; } catch {}
  return true;
}

export default { boot, aim, field, off, stats };
