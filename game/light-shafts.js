/* Build 437 — cheap light beams, no shader pass.

   Jacob's rule: no god-ray pass. Use scrolling semi-transparent additive light
   cones, simple cylinder geometry with a gradient alpha texture, that fade as
   the camera gets close.

   One InstancedMesh, one generated texture, one draw call. The beams sit over
   the towns and shrines the game already has, so nothing new is placed in the
   world. They are day light: the sun sets and they fade out with it.
   `?shafts=0` turns them off. */

import * as THREE from "three";

const MAX = 16;
const STEP_MS = 1500;

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

function params() {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
}

const ON = params().get("shafts") !== "0";

/* a soft vertical gradient: bright at the top where the light comes in, gone
   at the bottom where it meets the ground */
function beamTexture() {
  const w = 4;
  const h = 64;
  const data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    const t = y / (h - 1); /* 0 at the top, 1 at the bottom */
    const a = Math.pow(1 - t, 1.7) * 0.9 + Math.pow(1 - t, 6) * 0.5;
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = 255;
      data[i + 1] = 244;
      data[i + 2] = 220;
      data[i + 3] = Math.round(255 * Math.min(1, a));
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

const s = {
  mesh: null,
  tex: null,
  mat: null,
  geo: null,
  scene: null,
  places: [],
  lastGather: -1e9,
  lastStep: 0,
  max: 12,
  on: ON,
};

const tmpM = new THREE.Matrix4();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const tmpC = new THREE.Color();
const IDQ = new THREE.Quaternion();

function build() {
  if (s.mesh) return s.mesh;
  const a = api();
  const scene = a && a.scene;
  if (!scene) return null;
  try {
    s.tex = beamTexture();
    /* a cone without a cap: cheap, and nothing to see through at either end */
    s.geo = new THREE.CylinderGeometry(0.55, 1.6, 13, 8, 1, true);
    s.mat = new THREE.MeshBasicMaterial({
      map: s.tex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      fog: false,
      toneMapped: false,
      opacity: 0.5,
    });
    const mesh = new THREE.InstancedMesh(s.geo, s.mat, MAX);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = "light-shafts";
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.setColorAt(0, tmpC.setRGB(1, 1, 1));
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    s.mesh = mesh;
    s.scene = scene;
    return mesh;
  } catch {
    return null;
  }
}

/* the places: town centres, then the shrine of each region, from the game's
   own tables. No new landmarks. */
function gather(now) {
  const a = api();
  if (!a || !s.mesh) return;
  if (now - s.lastGather < STEP_MS) return;
  s.lastGather = now;
  const zones = a.ZONES || [];
  /* the town sits at the game's own town z, not at zero */
  const tz = isFinite(a.townZ) ? a.townZ : 19;
  const pos = a.player && a.player.pos;
  const px = pos ? pos.x : 0;
  const pz = pos ? pos.z : 0;
  const reach = (a.quality && a.quality.drawDistance) || 160;
  const next = [];
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    if (!z || !isFinite(z.x)) continue;
    if (Math.abs(z.x - px) > reach) continue;
    if (z.town) {
      next.push({ x: z.x - 26, z: tz - 14, h: 1.0 });
      next.push({ x: z.x + 22, z: tz + 12, h: 0.85 });
    }
    if (z.shrine && isFinite(z.shrine.x)) next.push({ x: z.shrine.x, z: z.shrine.z, h: 1.1 });
    if (next.length >= MAX) break;
  }
  s.places = next;
  if (a.scene && s.mesh.parent !== a.scene) {
    try {
      s.mesh.parent && s.mesh.parent.remove(s.mesh);
      a.scene.add(s.mesh);
    } catch {}
  }
}

export function setMax(n) {
  const v = Math.max(0, Math.min(MAX, n | 0));
  s.max = v;
  if (!v && s.mesh) s.mesh.visible = false;
  return v;
}

export function tick(dt, now) {
  if (!s.on || !s.max) return;
  if (!s.mesh && !build()) return;
  const a = api();
  gather(now == null ? performance.now() : now);
  const place = s.places;
  if (!place.length) {
    s.mesh.visible = false;
    return;
  }
  /* the beams scroll: the texture slides down the cone, so the light moves */
  try {
    s.tex.offset.y = -((performance.now() / 1000) * 0.055) % 1;
  } catch {}
  const cam = a && a.camera;
  const camPos = cam && cam.position;
  const night = (() => {
    try {
      const c = a && typeof a.skyClock === "function" ? a.skyClock() : null;
      return c && isFinite(c.night) ? Math.min(1, Math.max(0, c.night)) : 0;
    } catch {
      return 0;
    }
  })();
  const day = 1 - night;
  let n = 0;
  for (let i = 0; i < place.length && n < s.max; i++) {
    const p = place[i];
    const dx = camPos ? camPos.x - p.x : 0;
    const dz = camPos ? camPos.z - p.z : 0;
    const d = Math.hypot(dx, dz);
    /* fade as the camera gets close, so a beam never washes the screen */
    const near = d < 7 ? d / 7 : 1;
    const far = d > 120 ? Math.max(0, 1 - (d - 120) / 60) : 1;
    const k = near * far * day * p.h;
    if (k <= 0.02) continue;
    tmpP.set(p.x, 6.2, p.z);
    tmpS.set(1, 1, 1);
    tmpM.compose(tmpP, IDQ, tmpS);
    s.mesh.setMatrixAt(n, tmpM);
    s.mesh.setColorAt(n, tmpC.setRGB(1.6 * k, 1.45 * k, 1.15 * k));
    n++;
  }
  s.mesh.count = n;
  s.mesh.visible = n > 0;
  s.mesh.instanceMatrix.needsUpdate = true;
  if (s.mesh.instanceColor) s.mesh.instanceColor.needsUpdate = true;
}

export function info() {
  return {
    on: s.on,
    max: s.max,
    places: s.places.length,
    drawn: s.mesh && s.mesh.visible ? s.mesh.count : 0,
    draws: s.mesh && s.mesh.visible ? 1 : 0,
  };
}

export default { tick, setMax, info };
