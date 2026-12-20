/* Build 523 — the look pass, in one module.

   Three jobs, all from what already exists, none of them touching a colour map,
   the grade or the exposure:

   1. A model with a colour map and no normal map gets a normal map built from
      that colour map: one Sobel pass per texture, on a canvas, capped to 512,
      cached by the texture for the life of the page.
   2. A model with no texture at all gets procedural stone or wood: colour,
      roughness and normal from seeded canvas noise, the same on every load.
   3. The canopy stops being a smooth ball: the vertices of a canopy sphere or
      icosahedron are displaced by noise and shaded dark underneath, sunlit on
      the crown.

   Plus the light: a PMREM environment and a hemisphere fill, so a doorway is
   readable instead of black.
*/
import * as THREE from "three";

const S = {
  booted: false,
  enabled: true,
  sweep: 0,
  normalMaps: 0,
  procedural: 0,
  canopies: 0,
  skippedLowTier: 0,
  materialsSeen: 0,
  lastSweepMs: 0,
  reliefBytes: 0,          /* decoded bytes of every generated map */
  budgetBytes: 0,
  reused: 0,               /* a model took a shared map instead of a new one */
  skipped: 0,              /* relief was skipped to stay inside the budget */
  procTextures: 0,         /* unique procedural sets (one stone, one wood) */
  normalTextures: 0,       /* unique generated normal maps */
  released: 0,
  litWalls: 0,              /* unlit town walls given a lit material */
  glowing: 0,               /* lava pools that now make their own light */
};

const normalCache = new Map();     /* colour texture uuid -> { tex, bytes, users } */
const procCache = new Map();       /* kind -> { map, roughnessMap, normalMap } (shared) */
const dressed = new WeakSet();

const MAX_SIDE = 256;              /* build 524: 256, not 512 */
const GENERIC_SIDE = 128;
const BUDGET = { high: 40 * 1024 * 1024, medium: 24 * 1024 * 1024, low: 12 * 1024 * 1024 };
const GENERIC = new Map();         /* kind -> one shared map set */

/* ---- seeded noise ------------------------------------------------------- */
function hash(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
function rng(seed) {
  let a = seed >>> 0;
  return () => { a += 0x6D2B79F5; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function valueNoise(w, h, seed, grid) {
  const r = rng(seed);
  const g = grid || 16;
  const pts = new Float32Array((g + 1) * (g + 1));
  for (let i = 0; i < pts.length; i++) pts[i] = r();
  const out = new Float32Array(w * h);
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let y = 0; y < h; y++) {
    const fy = (y / h) * g, y0 = Math.floor(fy), ty = smooth(fy - y0);
    for (let x = 0; x < w; x++) {
      const fx = (x / w) * g, x0 = Math.floor(fx), tx = smooth(fx - x0);
      const a = pts[y0 * (g + 1) + x0], b = pts[y0 * (g + 1) + x0 + 1];
      const c = pts[(y0 + 1) * (g + 1) + x0], d = pts[(y0 + 1) * (g + 1) + x0 + 1];
      out[y * w + x] = (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
    }
  }
  return out;
}

/* ---- Sobel: a normal map from a colour map ------------------------------ */
function heightFromImage(img, w, h) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = (d[p] * 0.299 + d[p + 1] * 0.587 + d[p + 2] * 0.114) / 255;
  }
  return out;
}

function normalCanvasFromHeight(hm, w, h, strength) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  const img = ctx.createImageData(w, h);
  const at = (x, y) => hm[((y + h) % h) * w + ((x + w) % w)];
  const k = strength == null ? 2.2 : strength;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      let nx = -dx * k, ny = -dy * k, nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len; ny /= len; nz /= len;
      const p = (y * w + x) * 4;
      img.data[p] = (nx * 0.5 + 0.5) * 255;
      img.data[p + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[p + 2] = (nz * 0.5 + 0.5) * 255;
      img.data[p + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return cv;
}

/* ---- the budget ------------------------------------------------------- */
function mode() { return (tierMode() || "high").toLowerCase(); }
function budgetFor() { return BUDGET[mode()] || BUDGET.high; }
function within(bytes) { return S.reliefBytes + bytes <= (S.budgetBytes || budgetFor()); }
function account(bytes) { S.reliefBytes += bytes; }

/* one generic set per family, built small, shared by every model that cannot
   have its own: this is what keeps the low tier inside its budget */
function genericNormal(family) {
  const key = "gen:" + family;
  if (GENERIC.has(key)) { S.reused += 1; return GENERIC.get(key); }
  const size = GENERIC_SIDE;
  const seed = hash(key);
  const n1 = valueNoise(size, size, seed, 8);
  const cv = normalCanvasFromHeight(n1, size, size, family === "stone" ? 2.6 : 1.4);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  const bytes = size * size * 4;
  if (!within(bytes)) { S.skipped += 1; return null; }
  account(bytes);
  GENERIC.set(key, t);
  S.normalTextures += 1;
  return t;
}

function normalFromTexture(tex, family) {
  if (!tex) return null;
  const key = tex.uuid;
  const hit = normalCache.get(key);
  if (hit) { hit.users += 1; S.reused += 1; return hit.tex; }
  /* a model may only have a new map while the budget allows one */
  let out = null;
  try {
    const img = tex.image;
    const iw = img && (img.width || img.videoWidth);
    const ih = img && (img.height || img.videoHeight);
    if (iw > 1 && ih > 1) {
      const scale = Math.min(1, MAX_SIDE / Math.max(iw, ih));
      const w = Math.max(8, Math.round(iw * scale));
      const h = Math.max(8, Math.round(ih * scale));
      const bytes = w * h * 4;
      if (!within(bytes)) {
        S.skipped += 1;
        const g = genericNormal(family || "stone");
        normalCache.set(key, { tex: g, bytes: 0, users: 1, shared: true });
        return g;
      }
      const hm = heightFromImage(img, w, h);
      const cv = normalCanvasFromHeight(hm, w, h, 2.2);
      const n = new THREE.CanvasTexture(cv);
      n.wrapS = tex.wrapS; n.wrapT = tex.wrapT;
      n.colorSpace = THREE.NoColorSpace;
      n.anisotropy = 1;
      n.needsUpdate = true;
      out = n;
      account(bytes);
      S.normalTextures += 1;
      normalCache.set(key, { tex: n, bytes, users: 1 });
    }
  } catch { out = null; }
  if (!out && !normalCache.has(key)) normalCache.set(key, { tex: null, bytes: 0, users: 0 });
  return out;
}

/* a generated map is released when its last user is gone */
export function releaseNormal(tex) {
  if (!tex) return false;
  for (const [k, rec] of normalCache) {
    if (rec.tex !== tex) continue;
    rec.users = Math.max(0, rec.users - 1);
    if (rec.users === 0 && !rec.shared) {
      try { tex.dispose(); } catch {}
      S.reliefBytes = Math.max(0, S.reliefBytes - (rec.bytes || 0));
      normalCache.delete(k);
      S.released += 1;
      return true;
    }
  }
  return false;
}

/* ---- procedural stone and wood ----------------------------------------- */
function proceduralFor(mat, kind) {
  /* build 524: one stone and one wood in the whole game, shared by every
     material that needs them. This is what took 299 MB down to a few. */
  const key = kind === "wood" ? "wood" : "stone";
  const hit = procCache.get(key);
  if (hit) { S.reused += 1; return hit; }
  const size = mode() === "low" ? 128 : 256;
  const seed = hash("proc:" + key);
  const n1 = valueNoise(size, size, seed, 12);
  const n2 = valueNoise(size, size, seed ^ 0x9e3779b9, 48);
  const colour = document.createElement("canvas");
  colour.width = colour.height = size;
  const cctx = colour.getContext("2d");
  const cimg = cctx.createImageData(size, size);
  const height = new Float32Array(size * size);
  const base = kind === "wood" ? [122, 88, 56] : [138, 132, 124];
  const spread = kind === "wood" ? 46 : 58;
  for (let i = 0; i < size * size; i++) {
    const grain = kind === "wood" ? Math.sin((i % size) * 0.22 + n1[i] * 5.0) * 0.5 + 0.5 : 1;
    const v = (n1[i] * 0.62 + n2[i] * 0.38) * grain;
    height[i] = v;
    const p = i * 4;
    const tone = (v - 0.5) * spread;
    cimg.data[p] = Math.max(0, Math.min(255, base[0] + tone));
    cimg.data[p + 1] = Math.max(0, Math.min(255, base[1] + tone));
    cimg.data[p + 2] = Math.max(0, Math.min(255, base[2] + tone));
    cimg.data[p + 3] = 255;
  }
  cctx.putImageData(cimg, 0, 0);
  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(kind === "wood" ? 2 : 1.5, kind === "wood" ? 2 : 1.5);

  const roughCv = document.createElement("canvas");
  roughCv.width = roughCv.height = size;
  const rctx = roughCv.getContext("2d");
  const rimg = rctx.createImageData(size, size);
  for (let i = 0; i < size * size; i++) {
    const rough = kind === "wood" ? 190 + height[i] * 50 : 200 + height[i] * 45;
    const p = i * 4;
    rimg.data[p] = rimg.data[p + 1] = rimg.data[p + 2] = Math.min(255, rough);
    rimg.data[p + 3] = 255;
  }
  rctx.putImageData(rimg, 0, 0);
  const roughnessMap = new THREE.CanvasTexture(roughCv);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.copy(map.repeat);

  const nCv = normalCanvasFromHeight(height, size, size, kind === "wood" ? 1.4 : 2.6);
  const normalMap = new THREE.CanvasTexture(nCv);
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.repeat.copy(map.repeat);

  const bytes = size * size * 4 * 2;   /* colour + roughness; the normal is shared */
  const nBytes = size * size * 4;
  if (!within(bytes + nBytes)) { S.skipped += 1; return null; }
  account(bytes + nBytes);
  S.procTextures += 1;
  const out = { map, roughnessMap, normalMap, kind };
  procCache.set(key, out);
  return out;
}

/* ---- canopy: no more balls --------------------------------------------- */
function dressCanopy(mesh) {
  if (!mesh || !mesh.geometry || dressed.has(mesh)) return false;
  const g = mesh.geometry;
  const kind = (g.type || "") + "";
  if (!/Sphere|Icosahedron|Dodecahedron|CircleGeometry/i.test(kind)) return false;
  const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!m || !m.color) return false;
  const c = m.color;
  /* pink and white blossom, and green canopies, are the balls to break up */
  const pink = c.r > 0.55 && c.b > 0.42 && c.g < c.r * 0.95;
  const green = c.g > 0.32 && c.g >= c.r && c.r > 0.1;
  if (!pink && !green) return false;
  const pos = g.attributes && g.attributes.position;
  if (!pos) return false;

  g.computeBoundingBox();
  const bb = g.boundingBox;
  const cy = (bb.min.y + bb.max.y) / 2;
  const half = Math.max(0.001, (bb.max.y - bb.min.y) / 2);
  const seed = hash(mesh.uuid || mesh.name || "canopy");
  const r = rng(seed);
  const nz = new Float32Array(pos.count);
  /* three octaves of seeded noise, keyed to the vertex direction */
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const a = Math.sin(x * 2.1 + seed % 97) * Math.cos(z * 1.7 + seed % 53);
    const b = Math.sin(y * 4.3 + x * 1.1) * 0.5;
    const c2 = (r() - 0.5) * 0.6;
    nz[i] = a * 0.55 + b + c2;
  }
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const up = (y - cy) / half;                 /* -1 underneath, +1 on the crown */
    /* outward push, scaled by the noise, so the silhouette is lumpy */
    const len = Math.hypot(x, y - cy, z) || 1;
    const push = nz[i] * half * 0.12;
    pos.setXYZ(i, x + (x / len) * push, y + ((y - cy) / len) * push, z + (z / len) * push);
    /* dark under the canopy, sunlit on the crown */
    const shade = 0.52 + 0.48 * Math.max(0, Math.min(1, (up + 1) / 2));
    colours[i * 3] = shade; colours[i * 3 + 1] = shade; colours[i * 3 + 2] = shade;
  }
  pos.needsUpdate = true;
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  g.computeVertexNormals();
  g.computeBoundingSphere();
  m.vertexColors = true;
  m.__canopy523 = true;                       /* the canopy keeps its own colour */
  m.roughness = Math.min(1, (m.roughness == null ? 1 : m.roughness) + 0.15);
  m.needsUpdate = true;
  dressed.add(mesh);
  S.canopies += 1;
  return true;
}

/* ---- the sweep ---------------------------------------------------------- */
const SKIP = /Sprite|Points|Line|Shadow|Billboard/i;
const bigCache = new Map();
function meshIsBig(o) {
  const id = o.uuid;
  if (bigCache.has(id)) return bigCache.get(id);
  let big = false;
  try {
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const bb = o.geometry.boundingBox;
    if (bb) {
      const sx = (bb.max.x - bb.min.x) * (o.scale.x || 1);
      const sy = (bb.max.y - bb.min.y) * (o.scale.y || 1);
      const sz = (bb.max.z - bb.min.z) * (o.scale.z || 1);
      big = Math.max(sx, sy, sz) > 12;
    }
  } catch {}
  bigCache.set(id, big);
  return big;
}

function tierMode() {
  try {
    const q = new URLSearchParams(location.search).get("tier");
    if (q) return q;                                   /* ?tier=low for the budget proof */
    const t = window.__wyld && window.__wyld.tier;
    return (t && (t.mode || t.name)) || "high";
  } catch { return "high"; }
}

function familyOf(mat) {
  const name = ((mat && mat.name) || "").toLowerCase();
  return /wood|plank|timber|beam|barn|fence|deck|log|thatch|crate|barrel/.test(name) ? "wood" : "stone";
}

function dressMaterial(mat, mesh) {
  if (!mat || !mat.isMeshStandardMaterial || mat.isMeshBasicMaterial) return 0;
  /* build 524: a map needs a uv set. Without this guard the shader fails to
     compile on untextured geometry and the console fills with errors. */
  if (mesh && mesh.geometry && !mesh.geometry.attributes.uv) return 0;
  if (mat.__canopy523) return 0;              /* blossom stays pink, leaves stay green */
  S.materialsSeen += 1;
  let changed = 0;
  if (mat.map && !mat.normalMap) {
    const n = normalFromTexture(mat.map, familyOf(mat));
    if (n) {
      mat.normalMap = n;
      mat.normalScale.set(0.65, 0.65);
      mat.needsUpdate = true;
      changed |= 1;
    }
  } else if (!mat.map && !mat.__proc523) {
    const kind = /wood|timber|plank|beam|tree|branch/i.test(mat.name || "") ? "wood" : "stone";
    const p = proceduralFor(mat, kind);
    if (p) {
      mat.map = p.map;
      mat.roughnessMap = p.roughnessMap;
      mat.normalMap = p.normalMap;
      mat.normalScale.set(0.8, 0.8);
      mat.roughness = 0.92;
      mat.metalness = Math.min(mat.metalness == null ? 0 : mat.metalness, 0.08);
      mat.color.set(0xffffff);     /* let the canvas colour show */
      mat.__proc523 = kind;
      mat.needsUpdate = true;
      changed |= 2;
    }
  }
  return changed;
}

export function apply() {
  if (!S.enabled) return S;
  S.budgetBytes = budgetFor();
  const t0 = performance.now();
  const scene = (window.__wyld && window.__wyld.scene) || null;
  const cam = (window.__wyld && window.__wyld.camera) || null;
  const low = /low/i.test(tierMode() || "");
  if (scene) {
    scene.traverse((o) => {
      if (!o.isMesh || !o.geometry) return;
      if (SKIP.test(o.type) || (o.material && o.material.isSpriteMaterial)) return;
      dressCanopy(o);
      /* build 523: stone and wood belong to buildings and props, not to the
         ground, the hills or the sky. A big mesh keeps its own colour. */
      const name = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
      const big = /terrain|ground|hill|ridge|sky|water|cloud|fog|dome|meadow|field/i.test(name) || meshIsBig(o);
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) {
        if (!m) continue;
        if (low && m.map && !m.normalMap) { S.skippedLowTier += 1; continue; }
        if (big && !m.map) { m.__proc523 = "skipped-big"; continue; }
        dressMaterial(m, o);
      }
    });
  }
  if (!/[?&]lit=0/.test(location.search)) { litTown(scene); glowLava(scene); }
  S.sweep += 1;
  S.lastSweepMs = +(performance.now() - t0).toFixed(1);
  return S;
}

/* ---- build 524: the town wall at night ----------------------------------
   The dark mass by the nest was an unlit wall: a MeshBasicMaterial with a
   colour map. A basic material never takes the environment and never takes a
   lamp, so at night it is a black hole. The same map, lit, reads as stone. */
const NOT_A_WALL = /ao|contact|shadow|vignette|decal|sky|star|sun|moon|glow|cloud|sprite|petal|water|pool|sign|chalk|glass|window|banner/i;
export function glowLava(scene) {
  /* the dark mass by the nest is land:wilds-camp-lava-pool: a lit material with
     a dark map and no emissive, so at night the pool is a black hole. Lava
     makes its own light. */
  const sc = scene || (window.__wyld && window.__wyld.scene);
  if (!sc) return 0;
  let n = 0;
  sc.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.userData.glow524) return;
    const name = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
    if (!/lava|ember-pool|magma/i.test(name)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || !m.isMeshStandardMaterial || !m.map) continue;
      m.emissiveMap = m.map;
      m.emissive = new THREE.Color(0xff7a33);
      m.emissiveIntensity = 1.35;
      m.envMapIntensity = 0.5;
      m.needsUpdate = true;
      n += 1;
    }
    o.userData.glow524 = true;
  });
  S.glowing = (S.glowing || 0) + n;
  return n;
}

export function litTown(scene) {
  const sc = scene || (window.__wyld && window.__wyld.scene);
  if (!sc) return [];
  const done = [];
  sc.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry || o.userData.lit524) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || !m.isMeshBasicMaterial || !m.map) return;
    const name = (o.name || "") + " " + ((o.parent && o.parent.name) || "");
    if (NOT_A_WALL.test(name)) return;
    if (m.transparent && (m.opacity == null || m.opacity < 0.9)) return;
    let sx = 0, sy = 0, sz = 0;
    try {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const bb = o.geometry.boundingBox;
      sx = (bb.max.x - bb.min.x) * (o.scale.x || 1);
      sy = (bb.max.y - bb.min.y) * (o.scale.y || 1);
      sz = (bb.max.z - bb.min.z) * (o.scale.z || 1);
    } catch { return; }
    const biggest = Math.max(sx, sy, sz);
    if (biggest > 25) return;                 /* a dome or a backdrop, not a wall */
    if (sx * sy + sx * sz + sy * sz < 2) return;
    const lit = new THREE.MeshStandardMaterial({
      map: m.map, color: m.color.clone(), roughness: 0.94, metalness: 0,
      transparent: m.transparent, opacity: m.opacity, side: m.side, depthWrite: m.depthWrite,
    });
    lit.name = (m.name || "wall") + ":lit524";
    lit.envMapIntensity = 1.0;
    lit.emissive = new THREE.Color(0x201814);
    lit.emissiveMap = m.map;
    lit.emissiveIntensity = 0.40;            /* a floor, so a lamp-less wall still shows */
    lit.needsUpdate = true;
    if (Array.isArray(o.material)) o.material = o.material.map((old) => (old === m ? lit : old));
    else o.material = lit;
    o.userData.lit524 = true;
    done.push({ name: o.name || "(unnamed)", size: [ +sx.toFixed(1), +sy.toFixed(1), +sz.toFixed(1) ] });
  });
  S.litWalls = (S.litWalls || 0) + done.length;
  return done;
}

/* ---- light: a PMREM environment and a hemisphere fill ------------------- */
function addLight() {
  const scene = (window.__wyld && window.__wyld.scene) || null;
  const renderer = (window.__WYLD_GPU && window.__WYLD_GPU.renderer) || (window.__WYLD_RENDERER && window.__WYLD_RENDERER()) || null;
  if (!scene || !renderer) return { ok: false };
  const out = { ok: true };
  try {
    if (!window.__ENV523) {
      const sky = new THREE.Scene();
      const geo = new THREE.SphereGeometry(40, 16, 12);
      const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        uniforms: { top: { value: new THREE.Color(0x8fb6ff) }, bot: { value: new THREE.Color(0x4a3b2f) } },
        vertexShader: "varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);}",
        fragmentShader: "varying vec3 vP; uniform vec3 top; uniform vec3 bot; void main(){ float h = normalize(vP).y*0.5+0.5; gl_FragColor = vec4(mix(bot, top, h), 1.0);}",
      });
      sky.add(new THREE.Mesh(geo, mat));
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const rt = pmrem.fromScene(sky, 0.04);
      window.__ENV523 = rt.texture;
      scene.environment = rt.texture;
      pmrem.dispose();
      out.env = true;
    }
    if (!window.__HEMI523) {
      const hemi = new THREE.HemisphereLight(0xbcd4ff, 0x3a2a24, 0.45);
      hemi.name = "hemi523";
      scene.add(hemi);
      window.__HEMI523 = hemi;
      out.hemi = true;
    }
  } catch (e) {
    out.error = String(e && e.message).slice(0, 120);
  }
  return out;
}

let timer = 0;
export function boot() {
  if (typeof window === "undefined" || S.booted) return false;
  S.booted = true;
  if (/[?&]look=0/.test(location.search)) { S.enabled = false; }   /* the before frame */
  const scene = (window.__wyld && window.__wyld.scene) || null;
  try { if (scene) scene.traverse((o) => { if (o.isMesh && o.material) { const m = Array.isArray(o.material) ? o.material[0] : o.material; if (m && m.map && m.map.image) S.texturesBefore += (m.map.image.width || 0) * (m.map.image.height || 0) * 4; } }); } catch {}
  addLight();
  let n = 0;
  const tick = () => {
    n++;
    if (window.__wyld && window.__wyld.scene) {
      clearInterval(timer);
      apply();
      addLight();
      setInterval(() => apply(), 2500);
      document.addEventListener("visibilitychange", () => apply());
    } else if (n > 240) clearInterval(timer);
  };
  timer = setInterval(tick, 250);
  window.__RELIEF523 = {
    stats: () => ({ ...S, env: !!window.__ENV523, hemi: !!window.__HEMI523 }),
    apply,
    off() { S.enabled = false; },
    on() { S.enabled = true; return apply(); },
    normalFromTexture,
    proceduralFor,
    dressCanopy,
    dressMaterial,
    litTown,
    glowLava,
  };
  return true;
}

export default { boot, apply };
