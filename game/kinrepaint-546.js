/* Build 546 — kin repaint. Textures only: no geometry, no triangle changes.

   For a kin: one 2048 atlas built from that kin's own 2D plate
   (./kinpics/<slug>.jpg), plus a normal map, a roughness map and an emissive
   mask derived from the same plate. Painted light is baked into the albedo —
   brighter on edges and upward faces, darker in the creases.

   ?kinrepaint=0 switches the whole thing off (the game then uses the .glb maps).
   window.__KINREPAINT gives the stats and lets a caller repaint a loaded kin.
*/
import * as THREE from "../vendor/three.module.js?v=591";

const Q = new URLSearchParams(location.search);
const ENABLED = Q.get("kinrepaint") !== "0";
const FIRST = ["abyss-lantern", "ash-phoenix"];
const SIZE = 2048;   /* albedo, normal, roughness */
const ESIZE = 1024;  /* emissive */
const MIPS = 4 / 3;  /* the mip chain adds a third to the base level */

const stats = { enabled: ENABLED, size: SIZE, emissiveSize: ESIZE, kin: {}, total: null };
const done = new Set();

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const bytes = (w, h) => Math.round(w * h * 4 * MIPS);

function plateUrl(slug) {
  return new URL("../kinpics/" + slug + ".jpg", import.meta.url).href;
}

function imageOf(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("the plate did not load: " + src));
    img.src = src;
  });
}

function canvas2d(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  return { c, x: c.getContext("2d", { willReadFrequently: true }) };
}

/* one box blur pass, run twice — enough for a light bake and a height read */
function blur(src, w, h, r) {
  const a = new Float32Array(src), b = new Float32Array(src.length), n = r * 2 + 1;
  for (let pass = 0; pass < 2; pass++) {
    const from = pass ? b : a, to = pass ? a : b;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0, k = 0;
        for (let i = -r; i <= r; i++) {
          const xx = x + i;
          if (xx < 0 || xx >= w) continue;
          s += from[row + xx]; k++;
        }
        to[row + x] = s / k;
      }
    }
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        let s = 0, k = 0;
        for (let i = -r; i <= r; i++) {
          const yy = y + i;
          if (yy < 0 || yy >= h) continue;
          s += from[yy * w + x]; k++;
        }
        (pass ? b : a)[y * w + x] = s / k;
      }
    }
  }
  return new Float32Array(b);
}

function build(slug, img) {
  /* 1. the plate, at atlas size, colours untouched */
  const A = canvas2d(SIZE, SIZE);
  A.x.drawImage(img, 0, 0, SIZE, SIZE);
  const px = A.x.getImageData(0, 0, SIZE, SIZE);
  const d = px.data;
  const n = SIZE * SIZE;
  const lum = new Float32Array(n), sat = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const r = d[i * 4] / 255, g = d[i * 4 + 1] / 255, b = d[i * 4 + 2] / 255;
    lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sat[i] = mx <= 0 ? 0 : (mx - mn) / mx;
  }
  const soft = blur(lum, SIZE, SIZE, 10);
  const broad = blur(lum, SIZE, SIZE, 48);

  /* 2. albedo: the plate's own colour, with painted light baked in */
  for (let i = 0; i < n; i++) {
    const edge = lum[i] - soft[i];          /* >0 on an edge or an up face */
    const crease = broad[i] - lum[i];       /* >0 inside a crease */
    const light = 0.96 + 1.15 * edge + 0.16 * lum[i] - 0.75 * Math.max(0, crease);
    const k = Math.min(1.55, Math.max(0.52, light));
    d[i * 4] = Math.min(255, d[i * 4] * k);
    d[i * 4 + 1] = Math.min(255, d[i * 4 + 1] * k);
    d[i * 4 + 2] = Math.min(255, d[i * 4 + 2] * k);
  }
  A.x.putImageData(px, 0, 0);
  const albedo = new THREE.CanvasTexture(A.c);

  /* 3. normal: the plate's forms as height, taken by a Sobel read */
  const N = canvas2d(SIZE, SIZE);
  const npx = N.x.createImageData(SIZE, SIZE);
  const nd = npx.data;
  const at = (x, y) => broad[Math.min(SIZE - 1, Math.max(0, y)) * SIZE + Math.min(SIZE - 1, Math.max(0, x))];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      const s = 3.4, i = (y * SIZE + x) * 4;
      let nx = -dx * s, ny = -dy * s, nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nd[i] = (nx / len * 0.5 + 0.5) * 255;
      nd[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      nd[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      nd[i + 3] = 255;
    }
  }
  N.x.putImageData(npx, 0, 0);
  const normal = new THREE.CanvasTexture(N.c);

  /* 4. roughness: glossy where the plate catches light, matte in the dark */
  const R = canvas2d(SIZE, SIZE);
  const rpx = R.x.createImageData(SIZE, SIZE);
  const rd = rpx.data;
  for (let i = 0; i < n; i++) {
    const edge = Math.abs(lum[i] - soft[i]);
    const r = clamp01(0.94 - 0.9 * edge - 0.42 * smooth(0.70, 1.0, lum[i]));
    rd[i * 4] = rd[i * 4 + 1] = rd[i * 4 + 2] = r * 255;
    rd[i * 4 + 3] = 255;
  }
  R.x.putImageData(rpx, 0, 0);
  const rough = new THREE.CanvasTexture(R.c);

  /* 5. emissive: only where the plate itself glows — bright and coloured */
  const E = canvas2d(ESIZE, ESIZE);
  E.x.imageSmoothingQuality = "high";
  E.x.drawImage(img, 0, 0, ESIZE, ESIZE);
  const epx = E.x.getImageData(0, 0, ESIZE, ESIZE);
  const ed = epx.data;
  const en = ESIZE * ESIZE;
  let glow = 0;
  for (let i = 0; i < en; i++) {
    const r = ed[i * 4] / 255, g = ed[i * 4 + 1] / 255, b = ed[i * 4 + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const s = mx <= 0 ? 0 : (mx - mn) / mx;
    const m = smooth(0.74, 0.94, l) * smooth(0.18, 0.55, s);
    if (m > 0.02) glow++;
    ed[i * 4] = ed[i * 4] * m;
    ed[i * 4 + 1] = ed[i * 4 + 1] * m;
    ed[i * 4 + 2] = ed[i * 4 + 2] * m;
  }
  E.x.putImageData(epx, 0, 0);
  const emissive = new THREE.CanvasTexture(E.c);

  for (const t of [albedo, emissive]) t.colorSpace = THREE.SRGBColorSpace;
  for (const t of [normal, rough]) t.colorSpace = THREE.NoColorSpace;
  for (const t of [albedo, normal, rough, emissive]) {
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 1;
    t.needsUpdate = true;
  }

  const mem = { albedo: bytes(SIZE, SIZE), normal: bytes(SIZE, SIZE), roughness: bytes(SIZE, SIZE), emissive: bytes(ESIZE, ESIZE) };
  mem.total = mem.albedo + mem.normal + mem.roughness + mem.emissive;
  return { albedo, normal, rough, emissive, mem, glowPercent: Math.round((glow / en) * 1000) / 10 };
}

function mapBytes(tex) {
  const im = tex && tex.image;
  if (!im || !im.width) return 0;
  return bytes(im.width, im.height);
}

function measure(scene) {
  let tris = 0, meshes = 0, withUV = 0, before = 0;
  const seen = new Set();
  scene.traverse((o) => {
    const g = o.geometry;
    if (g) tris += g.index ? g.index.count / 3 : (g.attributes.position ? g.attributes.position.count / 3 : 0);
    if (!o.isMesh) return;
    meshes++;
    if (g && g.attributes && g.attributes.uv) withUV++;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || seen.has(m.uuid)) continue;
      seen.add(m.uuid);
      for (const k of ["map", "normalMap", "roughnessMap", "emissiveMap", "metalnessMap", "aoMap"]) before += mapBytes(m[k]);
    }
  });
  return { tris: Math.round(tris), meshes, withUV, materials: seen.size, beforeBytes: before };
}

/* apply to every mesh of one scaled model: same material type, new maps */
function applyMaps(scene, built) {
  let touched = 0, skipped = 0;
  const clone = new Map();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    const hasUV = !!(o.geometry.attributes && o.geometry.attributes.uv);
    if (!hasUV) { skipped++; return; }
    const src = Array.isArray(o.material) ? o.material : [o.material];
    const out = src.map((m) => {
      if (!m) return m;
      if (!clone.has(m.uuid)) {
        const c = m.clone();
        c.map = built.albedo;
        c.normalMap = built.normal;
        c.roughnessMap = built.rough;
        c.emissiveMap = built.emissive;
        c.emissive = new THREE.Color(0xffffff);
        c.emissiveIntensity = 1;
        c.normalScale = new THREE.Vector2(0.85, 0.85);
        c.roughness = 1;
        c.metalness = Math.min(0.15, m.metalness == null ? 0.05 : m.metalness);
        c.needsUpdate = true;
        c.userData = Object.assign({}, c.userData, { kinRepaint: true });
        clone.set(m.uuid, c);
      }
      return clone.get(m.uuid);
    });
    o.material = Array.isArray(o.material) ? out : out[0];
    touched++;
  });
  return { touched, skipped };
}

export async function repaint(slug) {
  if (!ENABLED) return { slug, skipped: "off" };
  if (done.has(slug)) return stats.kin[slug] || { slug, skipped: "already done" };
  const M = window.__M509;
  if (!M || typeof M.load !== "function") return { slug, skipped: "no model loader" };
  const model = await M.load(slug);
  if (!model || !model.scene) return { slug, skipped: "no model" };
  done.add(slug);
  const before = measure(model.scene);
  let built;
  try { built = build(slug, await imageOf(plateUrl(slug))); }
  catch (e) { return { slug, skipped: "plate: " + (e && e.message) }; }
  const applied = applyMaps(model.scene, built);
  const after = measure(model.scene);
  const row = {
    slug, plate: plateUrl(slug).split("/").pop(),
    triangles: before.tris, trianglesAfter: after.tris, trianglesUnchanged: before.tris === after.tris,
    meshes: after.meshes, meshesPainted: applied.touched, meshesWithoutUV: applied.skipped,
    atlas: SIZE + "x" + SIZE, emissiveAtlas: ESIZE + "x" + ESIZE,
    memoryBefore: before.beforeBytes, memoryAfter: after.beforeBytes,
    memoryBeforeMB: +(before.beforeBytes / 1048576).toFixed(2), memoryAfterMB: +(after.beforeBytes / 1048576).toFixed(2),
    glowPercent: built.glowPercent,
  };
  stats.kin[slug] = row;
  const rows = Object.values(stats.kin);
  stats.total = {
    kin: rows.length,
    triangles: rows.reduce((s, r) => s + r.triangles, 0),
    memoryBeforeMB: +rows.reduce((s, r) => s + r.memoryBeforeMB, 0).toFixed(2),
    memoryAfterMB: +rows.reduce((s, r) => s + r.memoryAfterMB, 0).toFixed(2),
  };
  try {
    console.info("[KINREPAINT] " + slug + " · " + row.atlas + " atlas · " + row.triangles + " tris (same) · " +
      row.memoryBeforeMB + " MB → " + row.memoryAfterMB + " MB · glow " + row.glowPercent + "%");
  } catch {}
  return row;
}

export function report() {
  return JSON.parse(JSON.stringify(stats));
}

export async function run() {
  if (!ENABLED) return report();
  for (const slug of FIRST) {
    try { await repaint(slug); } catch (e) { console.warn("[KINREPAINT] " + slug + " — " + (e && e.message)); }
  }
  try {
    console.info("[KINREPAINT] total · " + (stats.total ? stats.total.kin : 0) + " kin · " +
      (stats.total ? stats.total.memoryBeforeMB : 0) + " MB → " + (stats.total ? stats.total.memoryAfterMB : 0) + " MB");
  } catch {}
  return report();
}

window.__KINREPAINT = { enabled: ENABLED, first: FIRST.slice(), repaint, report, run, stats };
if (ENABLED) {
  const go = () => { run(); };
  if (window.__M509) go();
  else {
    let tries = 0;
    const t = setInterval(() => {
      if (window.__M509 || ++tries > 120) { clearInterval(t); if (window.__M509) go(); }
    }, 250);
  }
}
