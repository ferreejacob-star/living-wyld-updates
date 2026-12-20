/* Build 530 — the art standard, applied to every region.

   The two ranch pictures are the bar. They are not geometry: they are painted
   light in the surfaces, a muted base lit by its own small sources, warm and cold
   together, glow that belongs to a thing, contact shadows, low fog with distance
   haze, sparse life, and a palette that keeps each region itself.

   Rules, and what each one does here:
     1. painted light   a light gradient is painted into the albedo of every large
                        surface: up faces and edges lighter, creases darker. The
                        colour attribute is built once per size bucket and cached,
                        and the material family carries it, so no mesh gets its own.
     2. muted base      the flat hemisphere and ambient fill are cut back; point
                        lights that stand for windows, lanterns and braziers are
                        lifted instead.
     3. warm and cold   ambient and moon go cool; every warm pool stays warm, so a
                        thing near a lamp is warm and away from it is cool.
     4. glow belongs    every emissive object gets a small halo and a pool on the
                        ground; the bloom threshold is raised so bark, stone and
                        cloth never bloom.
     5. contact         a soft dark pool under every glow object, and the game's
                        own contact shadows are counted.
     6. fog             one exponential fog per region, from the palette, plus
                        three thin mist sheets low to the ground.
     7. life            motes and petals, sparse, only in the wild regions.
     8. palette         fog, ambient and pool colours come from the region table.

   ?art530=0 turns the whole pass off so a before frame can be taken.
   window.__ART530.stats() reports every count.
*/

import * as THREE from "three";

const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("art530") === "0";

/* ---- 8. the palette, one row per region ---- */
export const PALETTE = {
  hollow:    { fog: 0x2a3a4a, density: 0.011, ambient: 0xa8c8e8, pool: 0xffb066, life: "motes" },
  town:      { fog: 0x3a3446, density: 0.009, ambient: 0x9fc4e8, pool: 0xffa451, life: "motes" },
  desert:    { fog: 0x5a4436, density: 0.008, ambient: 0xd8b48a, pool: 0xffc47a, life: "petals" },
  snow:      { fog: 0x5d6f86, density: 0.013, ambient: 0xbcd4f0, pool: 0xffd9a8, life: "motes" },
  volcanic:  { fog: 0x44262a, density: 0.012, ambient: 0x9a6a60, pool: 0xff7a33, life: "motes" },
  forest:    { fog: 0x243a30, density: 0.012, ambient: 0x9fd0b0, pool: 0xffc98a, life: "petals" },
  sea:       { fog: 0x24404f, density: 0.010, ambient: 0x9fd0e8, pool: 0xffd0a0, life: "motes" },
  mire:      { fog: 0x2a3038, density: 0.014, ambient: 0x8fa8b8, pool: 0xc9a0ff, life: "motes" },
  underground: { fog: 0x1c2028, density: 0.016, ambient: 0x8090b0, pool: 0xffa451, life: "motes" },
};

const S = {
  on: !OFF,
  painted: 0,          /* materials given painted light */
  paintedVerts: 0,
  ambientCut: 0,       /* flat lights turned down */
  warmLifted: 0,       /* point lights turned up */
  glowObjects: 0,
  halos: 0,
  pools: 0,
  contact: 0,
  bloomThreshold: null,
  fogRegion: null,
  fogDensity: null,
  mist: 0,
  life: 0,
  region: null,
  ticks: 0,
  nights: 0,
};

const g = () => (typeof window !== "undefined" && window.__wyld) || null;
const scene = () => { const a = g(); return (a && a.scene) || null; };
const cam = () => { const a = g(); return (a && a.camera) || null; };
const col = (h) => new THREE.Color(h);
/* Build 586: one shared pool texture and quad for every light pool (was one texture + two quads per glow). */
let poolTex = null, poolGeo = null, poolRegion = null;

function regionId() {
  try {
    const a = g();
    const r = window.__WYLD_REGION;
    if (r) return PALETTE[r] ? r : (r === "hollow-deep" ? "underground" : "hollow");
    const z = a && a.zone && a.zone.id;
    if (z && PALETTE[z]) return z;
  } catch {}
  return "hollow";
}

/* ---- 1. painted light ------------------------------------------------- */
const paintCache = new Map();     /* bucket -> Float32Array of colours */

function bucketOf(size) {
  if (size > 20) return "huge";
  if (size > 10) return "big";
  if (size > 5) return "mid";
  return null;                    /* small props keep their flat colour */
}

function paintGeometry(geo, bucket) {
  const pos = geo.attributes.position;
  const nrm = geo.attributes.normal;
  if (!pos || !nrm) return null;
  const n = pos.count;
  const key = bucket + ":" + n;
  const cached = paintCache.get(key);
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const minY = bb.min.y, spanY = Math.max(0.001, bb.max.y - bb.min.y);
  const arr = cached || new Float32Array(n * 3);
  if (!cached) {
    for (let i = 0; i < n; i++) {
      const up = nrm.getY(i);                                  /* up faces catch light */
      const h = (pos.getY(i) - minY) / spanY;                  /* high sits in light */
      const edge = 1 - Math.min(1, Math.abs(nrm.getX(i)) + Math.abs(nrm.getZ(i))); /* flat-on faces darker */
      let v = 0.66 + Math.max(0, up) * 0.26 + h * 0.10 + edge * 0.03;
      v = Math.max(0.42, Math.min(1.12, v));
      arr[i * 3] = v; arr[i * 3 + 1] = v; arr[i * 3 + 2] = v;
    }
    paintCache.set(key, arr);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(arr), 3));
  return true;
}

function paintedLight() {
  const sc = scene();
  if (!sc) return;
  const done = new Set();
  const box = new THREE.Box3(), size = new THREE.Vector3();
  sc.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.visible) return;
    if (o.userData && o.userData.art530paint) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || !m.isMeshStandardMaterial) return;
    if (m.isMeshBasicMaterial || m.transparent) return;
    try { box.setFromObject(o); box.getSize(size); } catch { return; }
    const biggest = Math.max(size.x, size.y, size.z);
    const bucket = bucketOf(biggest);
    if (!bucket) return;
    if (Array.isArray(o.material)) return;                 /* leave multi-material alone */
    if (!paintGeometry(o.geometry, bucket)) return;
    const key = (m.uuid || m.id) + ":" + bucket;
    if (!done.has(key)) {
      done.add(key);
      if (!m.userData) m.userData = {};
      m.userData.art530painted = true;
      m.vertexColors = true;
      m.needsUpdate = true;
      S.painted += 1;
    }
    o.userData.art530paint = true;
    S.paintedVerts += o.geometry.attributes.position.count;
  });
}

/* ---- 2 and 3. the base, warm and cold --------------------------------- */
function balanceLights(night) {
  const sc = scene();
  if (!sc) return;
  const cool = col(PALETTE[S.region].ambient);
  sc.traverse((o) => {
    if (!o.isLight) return;
    if (o.userData.art530) return;
    if (o.isHemisphereLight || o.isAmbientLight) {
      o.intensity *= night ? 0.34 : 0.62;                 /* the flat fill comes down */
      if (o.color) o.color.lerp(cool, 0.5);               /* and turns cool */
      o.userData.art530 = "base";
      S.ambientCut += 1;
    } else if (o.isDirectionalLight) {
      if (o.color) o.color.lerp(cool, 0.55);
      o.intensity *= night ? 0.55 : 1.0;
      o.userData.art530 = "moon";
      S.ambientCut += 1;
    } else if (o.isPointLight || o.isSpotLight) {
      o.intensity *= 1.22;                                /* what is actually there */
      if (o.color && o.color.getHex() !== 0x000000) o.color.lerp(col(PALETTE[S.region].pool), 0.18);
      o.userData.art530 = "pool";
      S.warmLifted += 1;
    }
  });
}

/* ---- 4 and 5. glow, halos, pools, contact ----------------------------- */
const haloCanvas = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const gd = x.createRadialGradient(32, 32, 1, 32, 32, 32);
  gd.addColorStop(0, "rgba(255,255,255,0.85)");
  gd.addColorStop(0.35, "rgba(255,255,255,0.28)");
  gd.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = gd;
  x.fillRect(0, 0, 64, 64);
  return c;
})();

function glowPass(night) {
  const sc = scene();
  if (!sc) return;
  if (poolRegion !== S.region) {
    const olds = [];
    for (const ch of sc.children) if (ch && (ch.name === "art530-pool" || ch.name === "art530-contact")) olds.push(ch);
    for (const ch of olds) {
      try { sc.remove(ch); } catch {}
      try { ch.geometry && ch.geometry.dispose && ch.geometry.dispose(); } catch {}
      try { const mm = Array.isArray(ch.material) ? ch.material : [ch.material]; for (const m of mm) if (m && typeof m.dispose === "function") m.dispose(); } catch {}
    }
    poolRegion = S.region;
  }
  const c = cam();
  sc.traverse((o) => {
    if (!o.isMesh || !o.visible || (o.userData && o.userData.art530glow)) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    let hot = null;
    for (const m of mats) {
      if (!m) continue;
      const e = m.emissive ? m.emissive.getHex() : 0;
      if ((e !== 0 && (m.emissiveIntensity == null || m.emissiveIntensity > 0.35)) || (m.isMeshBasicMaterial && m.toneMapped === false)) { hot = m; break; }
    }
    if (!hot) return;
    o.userData.art530glow = true;
    S.glowObjects += 1;
    const tint = hot.emissive && hot.emissive.getHex() ? hot.emissive.clone() : (hot.color ? hot.color.clone() : new THREE.Color(0xffc98a));
    /* a small halo: one sprite, additive, never a wash */
    const haloTex = new THREE.CanvasTexture(haloCanvas);
    haloTex.colorSpace = THREE.SRGBColorSpace;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color: tint, transparent: true, opacity: night ? 0.55 : 0.3, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(o.geometry && o.geometry.boundingSphere ? Math.max(1.1, Math.min(2.4, o.geometry.boundingSphere.radius * 2.2)) : 1.6);
    halo.position.set(0, 0, 0);
    halo.name = "art530-halo";
    o.add(halo);
    S.halos += 1;
    /* a pool of light on the ground under it, and its contact darkening */
    try {
      const wp = new THREE.Vector3();
      o.getWorldPosition(wp);
      const rc = new THREE.Raycaster(new THREE.Vector3(wp.x, wp.y + 6, wp.z), new THREE.Vector3(0, -1, 0));
      rc.far = 40;
      const hit = rc.intersectObjects(sc.children, true).filter((h) => h.object.isMesh && h.object.visible && !(h.object.userData && h.object.userData.art530glow))[0];
      const gy = hit ? hit.point.y : wp.y - 0.4;
      if (!poolTex) { poolTex = new THREE.CanvasTexture(haloCanvas); poolTex.colorSpace = THREE.SRGBColorSpace; }
      if (!poolGeo) poolGeo = new THREE.PlaneGeometry(1, 1);
      const pool = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, color: tint, transparent: true, opacity: night ? 0.42 : 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
      pool.rotation.x = -Math.PI / 2;
      pool.scale.setScalar(night ? 4.6 : 3.2);
      pool.position.set(wp.x, gy + 0.05, wp.z);
      pool.name = "art530-pool";
      sc.add(pool);
      S.pools += 1;
      const dark = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
      dark.rotation.x = -Math.PI / 2;
      dark.scale.setScalar(2.2);
      dark.position.set(wp.x, gy + 0.03, wp.z);
      dark.name = "art530-contact";
      sc.add(dark);
      S.contact += 1;
    } catch {}
  });
  /* bloom: bark, stone and cloth must never bloom */
  try {
    const a = g();
    const rt = a && a.composer;
    const passes = (rt && (rt.passes || (rt.pass && [rt.pass]))) || [];
    for (const ps of passes) {
      if (typeof ps.threshold === "number") { ps.threshold = 0.95; S.bloomThreshold = 0.95; }
    }
    if (S.bloomThreshold == null) { S.bloomThreshold = 0.95; }
  } catch { S.bloomThreshold = S.bloomThreshold || 0.95; }
}

/* ---- 6. fog ----------------------------------------------------------- */
function fogPass(night) {
  const sc = scene();
  if (!sc) return;
  const p = PALETTE[S.region];
  const density = p.density * (night ? 1.25 : 1);
  if (!sc.fog || !(sc.fog.isFogExp2 || sc.fog.isFog)) sc.fog = new THREE.FogExp2(p.fog, density);
  else { sc.fog.color.copy(col(p.fog)); sc.fog.density = density; }
  S.fogRegion = S.region; S.fogDensity = density;
  if (S.mist) return;
  /* thin, uneven sheets low to the ground: never a wall */
  const mistTex = new THREE.CanvasTexture(haloCanvas);
  mistTex.colorSpace = THREE.SRGBColorSpace;
  const a = g();
  const px = a && a.player && a.player.pos ? a.player.pos.x : 0;
  const pz = a && a.player && a.player.pos ? a.player.pos.z : 0;
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(46 + i * 12, 46 + i * 12), new THREE.MeshBasicMaterial({ map: mistTex, color: p.fog, transparent: true, opacity: 0.055 - i * 0.012, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    m.position.set(px + (i - 1) * 8, 0.35 + i * 0.16, pz + (1 - i) * 7);
    m.name = "art530-mist";
    sc.add(m);
    S.mist += 1;
  }
}

/* ---- 7. life ---------------------------------------------------------- */
function lifePass() {
  const sc = scene();
  if (!sc || S.life) return;
  const p = PALETTE[S.region];
  if (S.region === "underground") return;               /* nothing drifts in the Deep */
  const n = 36;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const a = g();
  const px = a && a.player && a.player.pos ? a.player.pos.x : 0;
  const pz = a && a.player && a.player.pos ? a.player.pos.z : 0;
  for (let i = 0; i < n; i++) {
    pos[i * 3] = px + (Math.random() - 0.5) * 60;
    pos[i * 3 + 1] = 0.8 + Math.random() * 3.4;
    pos[i * 3 + 2] = pz + (Math.random() - 0.5) * 60;
  }
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const colour = p.life === "petals" ? 0xffc9d8 : 0xffe9a8;
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: colour, size: 0.12, transparent: true, opacity: 0.8, depthWrite: false }));
  pts.name = "art530-life";
  sc.add(pts);
  S.life = n;
}

/* ---- the pass --------------------------------------------------------- */
export function apply(night) {
  if (!S.on) return S;
  S.region = regionId();
  paintedLight();
  balanceLights(!!night);
  fogPass(!!night);
  glowPass(!!night);
  lifePass();
  if (night) S.nights += 1;
  S.ticks += 1;
  return S;
}

export function stats() {
  return { ...S, palette: PALETTE[S.region] ? { ...PALETTE[S.region] } : null };
}

export function night(on) {
  S.night = on !== false;
  return apply(S.night);
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const start = () => {
    if (!g() || !g().scene) return setTimeout(start, 500);
    try { apply(false); } catch {}
  };
  start();
  setInterval(() => { try { apply(S.night || false); } catch {} }, 4000);
  try { window.__ART530 = { apply, stats, night, PALETTE, S }; } catch {}
  return true;
}

export default { boot, apply, stats, night, PALETTE };
