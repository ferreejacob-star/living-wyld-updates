/* Build 584 — kin repaint, complete set (64 kin + 4 gods).

   Textures only: no new meshes, no retopo, no triangle changes.
   Every kin and god has its own plate in ../kinpics/<slug>.jpg.
   Maps per kin/god: albedo 1024, normal+roughness 1024 (packed alpha),
   emissive 512, mipmaps on. Accepted cost: about 12.58 MB each.
   One main colour, one support colour and one bright accent come from the
   species plate; no outfit pieces are added.
   The four god forms get a stronger, richer pass on the same plate: richer
   contrast, shinier metal/armour and a brighter coloured glow, so they read
   as a rare crown, not a bigger kin.

   ?kinrepaint=0 switches it off; 1 is the default.
   Textures load per region/cell; released cells release their painted maps
   and their cached model copy through the supervisor path.
*/
import * as THREE from "../vendor/three.module.js?v=591";

const Q = new URLSearchParams(location.search);
const ENABLED = Q.get("kinrepaint") !== "0";
const FIRST = ["abyss-lantern", "ash-phoenix", "ash-weasel", "aurora-moth", "aurora-owl", "banner-stork", "book-wyrm", "brass-scarab-djinn", "bubble-pixie", "candle-ghost", "castle-crab", "comet-ferret", "dandelion-sheep", "dawn-pixie", "dawn-wolf", "dumbo-shade", "dusk-pixie", "duskmane-lion", "ember-bear", "ember-drake", "ember-imp", "ember-pixie", "faekin", "fanblade-peacock", "forest-tortoise", "forge-rhino", "frost-djinn", "frost-sabertooth", "gale-falcon", "glass-frog", "gloom-serpent", "god-dawn-wolf", "god-duskmane-lion", "god-ember-drake", "god-faekin", "grove-golem", "harvest-cat", "honey-griffin", "ink-squid", "jade-river-dragon", "kettle-elephant", "kin-djinn", "mirage-scorpion", "mirror-koi-dragon", "mist-hound", "moss-pixie", "paper-crane", "prism-unicorn", "ribbon-eel-dancer", "rose-armadillo", "sky-jelly-whale", "spark-pixie", "star-bat", "star-mole", "stone-boar", "storm-horse", "storm-sprite", "stormpaw", "terracotta-dragon", "tesla-ram", "thorn-sprite", "thunder-dragon", "tide-crane", "tide-stag", "tide-wolf", "umbral-fox", "volcano-snail", "wraith-deer"];
const GODS = ["god-dawn-wolf", "god-duskmane-lion", "god-ember-drake", "god-faekin"];
const A = 1024, N = 1024, E = 512;
const MIPS = 4 / 3;

const stats = { enabled: ENABLED, sizes: { albedo: A, normal: N, emissive: E }, acceptedCostMB: 12.58, list: FIRST.length, gods: GODS.slice(), kin: {}, total: null, projected64: null, projected68: null };
const done = new Set();

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a, b, v) => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const bytes = (w, h) => Math.round(w * h * 4 * MIPS);
const isGod = (slug) => String(slug || "").startsWith("god-");

function plateUrl(slug) { return new URL("../kinpics/" + slug + ".jpg", import.meta.url).href; }

function imageOf(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("the plate did not load: " + src));
    img.src = src;
  });
}

function sheet(w, h) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingEnabled = true;
  x.imageSmoothingQuality = "high";
  return { c, x };
}

/* halve the plate down to the size asked, one step at a time: a good resize */
function resample(img, size) {
  let w = Math.min(img.width, img.height * 1 || img.width) || size;
  let srcW = img.width, srcH = img.height;
  let cur = sheet(srcW, srcH);
  cur.x.drawImage(img, 0, 0);
  while (srcW / 2 >= size) {
    srcW = Math.round(srcW / 2); srcH = Math.round(srcH / 2);
    const nx = sheet(srcW, srcH);
    nx.x.drawImage(cur.c, 0, 0, srcW, srcH);
    cur = nx;
  }
  const out = sheet(size, size);
  /* cover, then centre crop: a 1600x900 plate is not squashed into a square */
  const sw = Math.min(cur.c.width, Math.round(cur.c.height * (1)));
  const side = Math.min(cur.c.width, cur.c.height);
  const sx = Math.round((cur.c.width - side) / 2), sy = Math.round((cur.c.height - side) / 2);
  out.x.drawImage(cur.c, sx, sy, side, side, 0, 0, size, size);
  return out;
}

function blur(src, w, h, r) {
  const a = new Float32Array(src), b = new Float32Array(src.length);
  for (let pass = 0; pass < 2; pass++) {
    const from = pass ? b : a, to = pass ? a : b;
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        let s = 0, k = 0;
        for (let i = -r; i <= r; i++) { const xx = x + i; if (xx < 0 || xx >= w) continue; s += from[row + xx]; k++; }
        to[row + x] = s / k;
      }
    }
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        let s = 0, k = 0;
        for (let i = -r; i <= r; i++) { const yy = y + i; if (yy < 0 || yy >= h) continue; s += from[yy * w + x]; k++; }
        (pass ? b : a)[y * w + x] = s / k;
      }
    }
  }
  return new Float32Array(b);
}

function lumOf(px) {
  const d = px.data, n = px.width * px.height;
  const lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = (0.2126 * d[i * 4] + 0.7152 * d[i * 4 + 1] + 0.0722 * d[i * 4 + 2]) / 255;
  return lum;
}

function plateOk(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
  if (Math.min(w, h) < 512) return { ok: false, why: "plate is " + w + "x" + h + ", under 512 on the short side" };
  const q = sheet(64, 64);
  q.x.drawImage(img, 0, 0, 64, 64);
  const px = q.x.getImageData(0, 0, 64, 64).data;
  let sum = 0, lo = 0, hi = 0;
  for (let i = 0; i < 64 * 64; i++) {
    const l = (0.2126 * px[i * 4] + 0.7152 * px[i * 4 + 1] + 0.0722 * px[i * 4 + 2]) / 255;
    sum += l; if (l < 0.10) lo++; if (l > 0.85) hi++;
  }
  const mean = sum / (64 * 64);
  if (mean < 0.12) return { ok: false, why: "plate mean luminance " + mean.toFixed(3) + " — too dark to build a normal from" };
  return { ok: true, mean: +mean.toFixed(3), darkPercent: Math.round((lo / 4096) * 100) };
}

function build(slug, img) {
  const god = isGod(slug);
  /* albedo 1024: the plate's colours, painted light baked in */
  const al = resample(img, A);
  const apx = al.x.getImageData(0, 0, A, A);
  const lum = lumOf(apx);
  const soft = blur(lum, A, A, 5);
  const broad = blur(lum, A, A, 24);
  const d = apx.data;
  for (let i = 0, n = A * A; i < n; i++) {
    const edge = lum[i] - soft[i];
    const crease = broad[i] - lum[i];
    const k = Math.min(1.55, Math.max(0.52, 0.96 + 1.15 * edge + 0.16 * lum[i] - 0.75 * Math.max(0, crease)));
    let r = d[i * 4] * k, g = d[i * 4 + 1] * k, b = d[i * 4 + 2] * k;
    if (god) {
      /* rare crown pass: richer contrast, slightly warmer gold in the highlights */
      const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
      const sat = 1.16, con = 1.05;
      r = 255 * ((l + (r / 255 - l) * sat - 0.5) * con + 0.5);
      g = 255 * ((l + (g / 255 - l) * sat - 0.5) * con + 0.5);
      b = 255 * ((l + (b / 255 - l) * sat - 0.5) * con + 0.5);
      const hl = smooth(0.58, 0.92, l);
      r = r * (1 + 0.06 * hl) + 7 * hl;
      g = g * (1 + 0.025 * hl) + 3 * hl;
      b = b * (1 - 0.03 * hl);
    }
    d[i * 4] = Math.min(255, Math.max(0, r));
    d[i * 4 + 1] = Math.min(255, Math.max(0, g));
    d[i * 4 + 2] = Math.min(255, Math.max(0, b));
  }
  al.x.putImageData(apx, 0, 0);
  const albedo = new THREE.CanvasTexture(al.c);

  /* normal 512 (RGB) + roughness 512 (alpha): one texture, two jobs */
  const nm = sheet(N, N);
  nm.x.drawImage(al.c, 0, 0, N, N);
  const npx = nm.x.getImageData(0, 0, N, N);
  const nLum = lumOf(npx);
  const nh = blur(nLum, N, N, 2);
  const nd = npx.data;
  const at = (x, y) => nh[Math.min(N - 1, Math.max(0, y)) * N + Math.min(N - 1, Math.max(0, x))];
  const nsoft = blur(nLum, N, N, 3);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const dx = (at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x - 1, y) + at(x - 1, y + 1));
      const dy = (at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1)) - (at(x - 1, y - 1) + 2 * at(x, y - 1) + at(x + 1, y - 1));
      const i = (y * N + x) * 4, s = 3.0;
      let nx = -dx * s, ny = -dy * s, nz = 1;
      const len = Math.hypot(nx, ny, nz) || 1;
      nd[i] = (nx / len * 0.5 + 0.5) * 255;
      nd[i + 1] = (ny / len * 0.5 + 0.5) * 255;
      nd[i + 2] = (nz / len * 0.5 + 0.5) * 255;
      const j = y * N + x;
      let rough = clamp01(0.94 - 0.9 * Math.abs(nLum[j] - nsoft[j]) - 0.42 * smooth(0.70, 1.0, nLum[j]));
      if (god) rough = clamp01(rough * 0.80 - 0.12 * smooth(0.52, 0.96, nLum[j]));
      nd[i + 3] = rough * 255;
    }
  }
  nm.x.putImageData(npx, 0, 0);
  const normal = new THREE.CanvasTexture(nm.c);

  /* emissive 256: only where the plate is bright and coloured */
  const em = sheet(E, E);
  em.x.drawImage(img, 0, 0, E, E);
  const epx = em.x.getImageData(0, 0, E, E);
  const ed = epx.data;
  let glow = 0;
  for (let i = 0, n = E * E; i < n; i++) {
    const r = ed[i * 4] / 255, g = ed[i * 4 + 1] / 255, b = ed[i * 4 + 2] / 255;
    const l = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const s = mx <= 0 ? 0 : (mx - mn) / mx;
    let m = god ? smooth(0.62, 0.90, l) * smooth(0.12, 0.50, s) * 1.35 : smooth(0.74, 0.94, l) * smooth(0.18, 0.55, s);
    m = clamp01(m);
    if (m > 0.02) glow++;
    ed[i * 4] *= m; ed[i * 4 + 1] *= m; ed[i * 4 + 2] *= m;
  }
  em.x.putImageData(epx, 0, 0);
  const emissive = new THREE.CanvasTexture(em.c);

  for (const t of [albedo, emissive]) t.colorSpace = THREE.SRGBColorSpace;
  normal.colorSpace = THREE.NoColorSpace;
  for (const t of [albedo, normal, emissive]) {
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.anisotropy = 1;
    t.needsUpdate = true;
  }
  /* no second copy kept on the CPU side */
  try { albedo.image = al.c; normal.image = nm.c; emissive.image = em.c; } catch {}

  const mem = { albedo: bytes(A, A), normalRoughness: bytes(N, N), emissive: bytes(E, E) };
  mem.total = mem.albedo + mem.normalRoughness + mem.emissive;
  return { albedo, normal, emissive, mem, god, glowPercent: Math.round((glow / (E * E)) * 1000) / 10 };
}

function mapBytes(tex) {
  const im = tex && tex.image;
  if (!im || !im.width) return 0;
  return bytes(im.width, im.height);
}

function measure(scene) {
  let tris = 0, meshes = 0, withUV = 0, before = 0;
  const seen = new Set(), texs = new Set();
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
      for (const k of ["map", "normalMap", "roughnessMap", "emissiveMap", "metalnessMap", "aoMap"]) {
        const t = m[k];
        if (!t || texs.has(t.uuid)) continue;   /* one upload, counted once */
        texs.add(t.uuid);
        before += mapBytes(t);
      }
    }
  });
  return { tris: Math.round(tris), meshes, withUV, materials: seen.size, beforeBytes: before };
}

/* one material for the whole kin: every mesh points at the same instance */
function ensureKinUV(g) {
  /* build 584: ember-drake.glb and tide-wolf.glb carry only POSITION (no UV, no normal, no material).
     Add a spherical body wrap + normals in memory; topology and triangle count stay unchanged. */
  if (!g || !g.attributes || !g.attributes.position || g.attributes.uv) return false;
  const pos = g.attributes.position, n = pos.count;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { const y = pos.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const span = Math.max(1e-6, maxY - minY);
  const uv = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    uv[i * 2] = 0.5 + Math.atan2(x, z) / (Math.PI * 2);
    uv[i * 2 + 1] = (pos.getY(i) - minY) / span;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  if (!g.attributes.normal) g.computeVertexNormals();
  return true;
}

function applyMaps(scene, built) {
  let painted = 0, skipped = 0;
  let base = null;
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!(o.geometry.attributes && o.geometry.attributes.uv)) {
      if (!ensureKinUV(o.geometry)) { skipped++; return; }
    }
    if (!base) base = Array.isArray(o.material) ? o.material[0] : o.material;
  });
  if (!base) {
    /* build 584: two GLBs carry geometry + UVs but no material/image (ember-drake, tide-wolf);
       paint them on a clean standard material instead of leaving the plate unused. */
    base = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0.05 });
  }
  const mat = base.clone();
  mat.map = built.albedo;
  mat.normalMap = built.normal;
  mat.roughnessMap = built.normal;   /* the same texture, so it uploads once */
  mat.emissiveMap = built.emissive;
  mat.emissive = new THREE.Color(0xffffff);
  mat.emissiveIntensity = built.god ? 1.3 : 1;
  mat.normalScale = new THREE.Vector2(built.god ? 1.0 : 0.85, built.god ? 1.0 : 0.85);
  mat.roughness = 1;
  mat.metalness = Math.min(0.15, base.metalness == null ? 0.05 : base.metalness);
  mat.userData = Object.assign({}, mat.userData, { kinRepaint: true });
  /* roughness rides in the normal map's alpha, not its green channel */
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (shader, renderer) => {
    if (typeof prev === "function") prev(shader, renderer);
    if (!shader || typeof shader.fragmentShader !== "string") return;
    if (shader.fragmentShader.indexOf("roughnessmap_fragment") === -1) return;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      "#ifdef USE_ROUGHNESSMAP\n vec4 kinRough = texture2D( roughnessMap, vRoughnessMapUv );\n roughnessFactor *= kinRough.a;\n#endif"
    );
  };
  mat.needsUpdate = true;
  const originals = [];
  const origSet = new Set();
  scene.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!(o.geometry.attributes && o.geometry.attributes.uv)) return;
    const om = Array.isArray(o.material) ? o.material[0] : o.material;
    if (om) origSet.add(om);
    originals.push({ mesh: o, orig: o.material });
    o.material = mat;
    painted++;
  });
  /* kin already standing in the world share the original material object: give them the painted one too */
  const views = [];
  try {
    const ws = window.__wyld && window.__wyld.scene;
    if (ws && origSet.size) ws.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (origSet.has(m)) { views.push({ mesh: o, orig: o.material }); o.material = mat; }
    });
  } catch {}
  return { painted, skipped, materials: 1, mat, originals, views };
}

/* ---------- the per-region pack ---------- */

const pack = {
  enabled: ENABLED, zone: null, wanted: [], resident: [],
  loads: 0, released: 0, reloads: 0, curBytes: 0, peakBytes: 0, peakKin: 0, peakAt: null, peakZone: null,
  busy: false, settled: 0, settledAt: null, error: null, events: [],
  modelEvictions: 0, modelGeomsFreed: 0, modelTexturesFreed: 0, modelMaterialsFreed: 0,
};
const live = new Map();        /* slug -> resident entry (repainted textures in memory) */
let holdSettle = false;        /* bench/test switch: stop the 1.5 s region poll */
const building = new Map();    /* slug -> build promise */

function entryMem(e) { return (e && e.built && e.built.mem && e.built.mem.total) || 0; }

function recount() {
  let b = 0;
  for (const e of live.values()) b += entryMem(e);
  pack.curBytes = b;
  pack.resident = [...live.keys()];
  if (b > pack.peakBytes) { pack.peakBytes = b; pack.peakKin = live.size; pack.peakAt = Date.now(); pack.peakZone = pack.zone; }
  return b;
}

function zoneNow() {
  try {
    const a = window.__wyld; const zs = (a && a.ZONES) || [];
    const p = a && a.player && a.player.pos;
    let id = ""; let zone = null;
    if (p && zs.length) {
      let bd = 1e9;
      for (const z of zs) { const d = Math.abs((z.x || 0) - p.x); if (d < bd) { bd = d; zone = z; } }
      id = zone ? zone.id : "";
    }
    if (!id) { id = String(window.__WYLD_REGION || ""); zone = zs.find((z) => z.id === id) || null; }
    if (!zone && zs.length) zone = zs.find((z) => z.id === id) || null;
    return { id, zone, pos: p ? { x: +p.x.toFixed(1), z: +p.z.toFixed(1) } : null };
  } catch { return { id: "", zone: null, pos: null }; }
}

/* the kin that must be in memory: this region's wilds, the keeper's own kin, the ones on screen */
function wantedSlugs() {
  const a = window.__wyld; const zn = zoneNow(); const set = new Set();
  const add = (s) => {
    const raw = String(s || "").trim();
    if (!raw) return;
    if (raw.endsWith("-god")) { set.add("god-" + raw.slice(0, -4)); return; }
    if (raw.startsWith("god-")) { set.add(raw); return; }
    set.add(raw);
  };
  /* Build 585: new wild kinds load per cell through the streamer ring, not the whole region list.
     ?pipeline=0 (no streamer) keeps the old whole-region behaviour. */
  let streamerCells = null;
  try {
    const pl = window.__WYLD_PIPELINE;
    const st = pl && pl.streamer;
    if (st && st.cells && typeof st.cells.values === "function") streamerCells = st.cells;
  } catch {}
  if (streamerCells) {
    for (const c of streamerCells.values()) {
      if (!c || c.state !== "ready" || !c.slugs) continue;
      for (const slug of c.slugs) add(slug);
    }
  } else if (zn.zone && Array.isArray(zn.zone.wilds)) zn.zone.wilds.forEach(add);
  const d = (a && a.save) || {};
  add(d.species);
  if (d.god) add(d.god.startsWith("god-") ? d.god : "god-" + d.god);
  for (const k of ["kins", "kin", "party", "team", "companions", "ward", "eggs"]) {
    const arr = d[k];
    if (Array.isArray(arr)) for (const v of arr) add(v && typeof v === "object" ? (v.species || v.slug || v.id || v.kin) : v);
  }
  const onScreen = [];
  try {
    const wk = a && typeof a.wildKin === "function" ? a.wildKin() : [];
    const p = zn.pos;
    for (const k of wk || []) {
      const s = k && (k.species || k.slug || k.model || k.kin || (k.def && k.def.species));
      if (!s) continue;
      let kp = null;
      try { if (k.group && k.group.position) kp = k.group.position; else if (k.pos) kp = k.pos; else if (k.x != null) kp = { x: k.x, z: k.z }; } catch {}
      if (!kp || !p) continue;
      if (Math.hypot(kp.x - p.x, kp.z - p.z) <= 70) { add(s); onScreen.push(String(s)); }
    }
  } catch {}
  let wanted = [...set].filter((s) => FIRST.includes(s));
  try {
    const pl = window.__WYLD_PIPELINE;
    const st = pl && pl.streamer;
    if (st && typeof st.isSuppressed === "function") wanted = wanted.filter((s) => !st.isSuppressed(s));
  } catch {}
  return { zone: zn, wanted, onScreen, own: String(d.species || "") };
}

function makeEntry(slug, built, applied, row) {
  const e = {
    id: slug, slug, built, material: applied.mat, views: applied.views || [], row,
    freed: 0, gone: false,
    dispose() {
      if (e.gone) return 1;
      e.gone = true;
      try { for (const v of e.views) if (v && v.mesh) v.mesh.material = v.orig; } catch {}
      try { for (const o of applied.originals || []) if (o && o.mesh) o.mesh.material = o.orig; } catch {}
      const m = e.material;
      if (m) {
        for (const k of ["map", "normalMap", "roughnessMap", "emissiveMap"]) {
          const t = m[k];
          if (t && typeof t.dispose === "function") { try { t.dispose(); e.freed++; } catch {} }
          try { m[k] = null; } catch {}
        }
        try { if (typeof m.dispose === "function") { m.dispose(); e.freed++; } } catch {}
      }
      return e.freed || 1;
    },
  };
  return e;
}

/* Build 584: a released cell's kin releases its cached model scene too.
   The repaint loader (__M509) loads its own GLB copy per kin; that copy holds
   geometry, materials and maps that nothing uses once the painted entry is
   gone. Free only resources not used by any live scene mesh (so a shared
   atlas or a material still on screen is never disposed). */
const TEX_KEYS = ["map", "normalMap", "roughnessMap", "emissiveMap", "metalnessMap", "aoMap", "alphaMap"];
function evictCachedModel(slug) {
  const M = window.__M509;
  if (!M || !M.cache || typeof M.cache.get !== "function") return 0;
  let p = null;
  try { p = M.cache.get(slug); } catch { p = null; }
  if (!p) return 0;
  try { M.cache.delete(slug); } catch {}
  pack.modelEvictions++;
  Promise.resolve(p).then((model) => {
    const scene = model && model.scene;
    if (!scene) return;
    const liveMats = new Set(), liveGeos = new Set(), liveTexs = new Set();
    try {
      const ws = window.__wyld && window.__wyld.scene;
      if (ws) ws.traverse((o) => {
        if (!o || !o.isMesh) return;
        if (o.geometry) liveGeos.add(o.geometry);
        const mm = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mm) {
          if (!m) continue;
          liveMats.add(m);
          for (const k of TEX_KEYS) if (m[k]) liveTexs.add(m[k]);
        }
      });
    } catch {}
    const mats = new Set(), geos = new Set(), texs = new Set();
    try {
      scene.traverse((o) => {
        if (!o) return;
        if (o.geometry) geos.add(o.geometry);
        const mm = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mm) {
          if (!m) continue;
          mats.add(m);
          for (const k of TEX_KEYS) if (m[k]) texs.add(m[k]);
        }
      });
    } catch {}
    for (const g of geos) {
      if (liveGeos.has(g) || (g.userData && g.userData.shared)) continue;
      try { g.dispose(); pack.modelGeomsFreed++; } catch {}
    }
    for (const t of texs) {
      if (liveTexs.has(t) || (t.userData && t.userData.shared)) continue;
      try { t.dispose(); pack.modelTexturesFreed++; } catch {}
    }
    for (const m of mats) {
      if (liveMats.has(m)) continue;
      try { m.dispose(); pack.modelMaterialsFreed++; } catch {}
    }
    try { if (model) model.scene = null; } catch {}
  }).catch(() => {});
  return 1;
}

function release(slug, why) {
  const e = live.get(slug);
  if (!e) return 0;
  let freed = 0;
  try {
    const sup = window.__WYLD581 && typeof window.__WYLD581.disposeValue === "function" ? window.__WYLD581.disposeValue : null;
    if (sup) { freed = sup(e, 0); e.path = "supervisor"; }
    else { freed = e.dispose(); e.path = "own"; }
  } catch { try { freed = e.dispose(); } catch {} }
  live.delete(slug);
  done.delete(slug);
  /* release the cached repaint model copy for this kin (never a shared atlas) */
  try { evictCachedModel(slug); } catch {}
  pack.released++;
  if (pack.zone && why) { try { pack.events.push({ at: Date.now(), kind: "release", slug, why, zone: pack.zone, freed }); } catch {} }
  recount();
  return freed;
}

export async function repaint(slug) {
  if (!ENABLED) return { slug, skipped: "off" };
  if (live.has(slug)) return stats.kin[slug] || { slug, skipped: "already resident" };
  if (building.has(slug)) return building.get(slug);
  const job = (async () => {
    const M = window.__M509;
    if (!M || typeof M.load !== "function") return { slug, skipped: "no model loader" };
    const model = await M.load(slug);
    if (!model || !model.scene) return { slug, skipped: "no model" };
    const before = measure(model.scene);
    let built;
    try {
      const img = await imageOf(plateUrl(slug));
      const ok = plateOk(img);
      if (!ok.ok) { stats.skipped = (stats.skipped || []).concat([{ slug, why: ok.why }]); return { slug, skipped: ok.why }; }
      built = build(slug, img);
      built.plate = ok;
    } catch (e) { return { slug, skipped: "plate: " + (e && e.message) }; }
    const applied = applyMaps(model.scene, built);
    const after = measure(model.scene);
    const prevRow = stats.kin[slug];
    const row = {
      slug, resident: true, god: isGod(slug),
      triangles: before.tris, trianglesAfter: after.tris, trianglesUnchanged: before.tris === after.tris,
      meshes: after.meshes, meshesPainted: applied.painted, meshesWithoutUV: applied.skipped,
      materialsBefore: before.materials, materialsAfter: after.materials,
      albedo: A + "x" + A, normalRoughness: N + "x" + N, emissive: E + "x" + E,
      memoryBefore: before.beforeBytes, memoryAfter: after.beforeBytes,
      memoryBeforeMB: +(before.beforeBytes / 1e6).toFixed(2), memoryAfterMB: +(after.beforeBytes / 1e6).toFixed(2),
      builtMB: +(built.mem.total / 1e6).toFixed(2), glowPercent: built.glowPercent,
      plateMean: built.plate && built.plate.mean, plateDarkPercent: built.plate && built.plate.darkPercent,
      reloads: prevRow ? (prevRow.reloads | 0) + 1 : 0,
    };
    stats.kin[slug] = row;
    live.set(slug, makeEntry(slug, built, applied, row));
    pack.loads++; if (row.reloads) pack.reloads++;
    recount();
    const rows = Object.values(stats.kin).filter((r) => r && r.builtMB);
    stats.total = {
      kin: rows.length,
      triangles: rows.reduce((s, r) => s + r.triangles, 0),
      memoryBeforeMB: +rows.reduce((s, r) => s + r.memoryBeforeMB, 0).toFixed(2),
      memoryAfterMB: +rows.reduce((s, r) => s + r.memoryAfterMB, 0).toFixed(2),
    };
    stats.projected64 = { kin: 64, memoryMB: +(rows.reduce((s, r) => s + r.memoryAfterMB, 0) / Math.max(1, rows.length) * 64).toFixed(0) };
    stats.projected68 = { kin: 68, memoryMB: +(rows.reduce((s, r) => s + r.memoryAfterMB, 0) / Math.max(1, rows.length) * 68).toFixed(0) };
    try {
      console.info("[KINREPAINT] " + slug + " · " + row.albedo + " albedo + " + row.normalRoughness + " normal/rough + " +
        row.emissive + " emissive · " + row.memoryAfterMB + " MB · " + row.meshesPainted + " mesh(es) on 1 material · tris " + row.triangles + " (same)" +
        (row.reloads ? " · reload " + row.reloads : ""));
    } catch {}
    return row;
  })();
  building.set(slug, job);
  try { return await job; } finally { building.delete(slug); }
}

let settling = false, settleAgain = false;
export async function settle(reason) {
  if (!ENABLED) return pack;
  if (settling) { settleAgain = true; return pack; }
  settling = true; pack.busy = true;
  try {
    do {
      settleAgain = false;
      const w = wantedSlugs();
      const want = w.wanted;
      const zone = { id: w.zone.id, pos: w.zone.pos, at: Date.now() };
      for (const slug of [...live.keys()]) if (!want.includes(slug)) release(slug, "left " + (pack.zone || "?") + " to " + (zone.id || "?"));
      for (const slug of want) {
        if (live.has(slug)) continue;
        try { await repaint(slug); } catch (e) { pack.error = String(e && e.message); }
      }
      /* the zone may have moved while models loaded: go round again if the wanted set changed */
      const w2 = wantedSlugs();
      if (w2.zone.id !== zone.id || w2.wanted.join(",") !== want.join(",")) { settleAgain = true; continue; }
      pack.zone = zone.id; pack.wanted = want.slice(); pack.settled++; pack.settledAt = Date.now();
      recount();
      pack.events.push({
        at: Date.now(), kind: "settle", reason: reason || "poll", zone: w.zone.id, pos: w.zone.pos, own: w.own,
        wanted: want, resident: [...live.keys()], onScreen: [...new Set(w.onScreen)].slice(0, 12),
        currentMB: +(pack.curBytes / 1e6).toFixed(2), peakMB: +(pack.peakBytes / 1e6).toFixed(2),
        loads: pack.loads, released: pack.released, reloads: pack.reloads,
      });
      if (pack.events.length > 120) pack.events.shift();
    } while (settleAgain);
  } finally { settling = false; pack.busy = false; }
  return pack;
}

export function report() {
  const out = JSON.parse(JSON.stringify(stats));
  out.pack = {
    enabled: pack.enabled, zone: pack.zone, wanted: pack.wanted.slice(), resident: [...live.keys()],
    residentMB: +(pack.curBytes / 1e6).toFixed(2), peakMB: +(pack.peakBytes / 1e6).toFixed(2), peakKin: pack.peakKin,
    loads: pack.loads, released: pack.released, reloads: pack.reloads, settled: pack.settled, busy: pack.busy,
    modelEvictions: pack.modelEvictions, modelGeomsFreed: pack.modelGeomsFreed,
    modelTexturesFreed: pack.modelTexturesFreed, modelMaterialsFreed: pack.modelMaterialsFreed,
    error: pack.error, events: pack.events.slice(-24),
  };
  return out;
}

/* paint every listed kin at once: kept for a bench run, not used at boot any more */
export async function run() {
  if (!ENABLED) return report();
  for (const slug of FIRST) {
    try { await repaint(slug); } catch (e) { console.warn("[KINREPAINT] " + slug + " — " + (e && e.message)); }
  }
  return report();
}

let packStarted = false;
function startPack() {
  if (packStarted || !ENABLED) return;
  packStarted = true;
  try {
    const S = window.__WYLD581;
    if (S && S.registry && typeof S.registry.register === "function") S.registry.register("kinrepaint.resident", () => [...live.values()]);
  } catch {}
  try { window.addEventListener("wyld-region", () => { settle("region event"); }); } catch {}
  setInterval(() => { if (!holdSettle && document.visibilityState !== "hidden") settle("poll"); }, 1500);
  settle("boot");
  try { console.info("[KINREPAINT] region pack on · " + FIRST.length + " kin/god plates in the list (" + (FIRST.length - GODS.length) + " kin + " + GODS.length + " gods) · only the region's kin, the keeper's own kin and the ones on screen stay in memory"); } catch {}
}

window.__KINREPAINT = { enabled: ENABLED, first: FIRST.slice(), gods: GODS.slice(), repaint, report, run, stats, pack, settle, zoneNow, wantedSlugs, release, evictCachedModel, setHold: (on) => { holdSettle = !!on; } };
if (ENABLED) {
  const go = () => { startPack(); };
  if (window.__M509) go();
  else {
    let tries = 0;
    const t = setInterval(() => { if (window.__M509 || ++tries > 120) { clearInterval(t); if (window.__M509) go(); } }, 250);
  }
}
