import * as THREE_474IMP from "../vendor/three.module.js?v=591";
/* Build 474 — the night air moves.

   Three cheap things, all fading in with the night, all taking the region's own
   colours from build 473, all moved by a shader from one time value:

   1. drifting motes and spores — one Points draw for the whole set, rising slowly
      and drifting with the game's wind. Density by region, none in town.
   2. glowing mushrooms near trees and rock — one InstancedMesh draw, placed once
      at load, never live.
   3. a low ground mist — one plane, following the keeper, brightest near him and
      fading with distance. No post effect.

   Two extra draws for the motes and the mushrooms, one for the mist. Every part
   has its own tier switch, so the 437 table can turn it off on its own. */

/* the three.js objects come from the game at boot, so this file has no import
   of its own and a test can hand it a stand-in */
let T474 = null;
import { PALETTES_473 } from "./night-ground-473.js?v=508";

/* how many motes a region wants, before the tier takes its share */
export const MOTES_474 = Object.freeze({
  forest: 900,
  underground: 1500,
  volcanic: 760,
  coastal: 640,
  alpine: 380,
  desert: 320,
  town: 0,
});

/* how many mushrooms a region wants */
export const SHROOMS_474 = Object.freeze({
  forest: 90,
  underground: 160,
  volcanic: 60,
  coastal: 40,
  alpine: 26,
  desert: 20,
  town: 8,
});

/* the tier takes this share of both */
export const TIER_SHARE_474 = Object.freeze({ LOW: 0.35, MED: 0.65, HIGH: 1 });
/* the mist is a band: LOW has none, MED a narrow one, HIGH the full one */
export const MIST_RADIUS_474 = Object.freeze({ LOW: 0, MED: 26, HIGH: 46 });
const MIST_HEIGHT_474 = 1.15;

/* ---------- small seeded noise, once, at load ---------- */
function rng474(seed) {
  let n = seed >>> 0 || 1;
  return () => {
    n ^= n << 13;
    n >>>= 0;
    n ^= n >> 17;
    n ^= n << 5;
    n >>>= 0;
    return n / 4294967296;
  };
}

/* The game does not publish a wind value (build 475 checked: `__wyld` has no
   `wind`), so the motes use their own drift: a slow sway in the shader, plus the
   wind slot below, which stays zero unless a later build hands one out. */

/* ---------- the mote and mist shaders: one time value moves them ---------- */

const MOTE_VERT = `
  uniform float uTime474;
  uniform float uNight474;
  uniform float uRise474;
  uniform vec3 uWind474;
  attribute float aSeed474;
  varying float vFade474;
  void main() {
    vec3 p = position;
    /* rise, and drift with the wind the game already has */
    p.y = mod( p.y + uTime474 * uRise474 * ( 0.6 + aSeed474 * 0.8 ), 26.0 );
    p.x += uWind474.x * uTime474 * 0.35 + sin( uTime474 * 0.37 + aSeed474 * 6.28 ) * 0.6;
    p.z += uWind474.z * uTime474 * 0.35 + cos( uTime474 * 0.31 + aSeed474 * 6.28 ) * 0.6;
    vec4 mv = modelViewMatrix * vec4( p, 1.0 );
    gl_Position = projectionMatrix * mv;
    gl_PointSize = ( 2.2 + aSeed474 * 2.6 ) * ( 220.0 / max( 1.0, -mv.z ) );
    vFade474 = uNight474 * ( 0.55 + 0.45 * sin( uTime474 * 0.9 + aSeed474 * 6.28 ) );
  }
`;

const MOTE_FRAG = `
  uniform vec3 uMoteA474;
  uniform vec3 uMoteB474;
  uniform float uNight474;
  varying float vFade474;
  void main() {
    vec2 d = gl_PointCoord - vec2( 0.5 );
    float r = 1.0 - smoothstep( 0.06, 0.5, length( d ) );
    if ( r <= 0.001 ) discard;
    vec3 tone = mix( uMoteA474, uMoteB474, gl_PointCoord.y );
    gl_FragColor = vec4( tone * vFade474, r * vFade474 );
  }
`;

const MIST_VERT = `
  varying vec3 vW474;
  void main() {
    vec4 w = modelMatrix * vec4( position, 1.0 );
    vW474 = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const MIST_FRAG = `
  uniform vec3 uMist474;
  uniform vec3 uPlayer474;
  uniform float uNight474;
  uniform float uTime474;
  uniform float uRadius474;
  varying vec3 vW474;
  void main() {
    float d = length( vW474.xz - uPlayer474.xz );
    float near = 1.0 - smoothstep( uRadius474 * 0.25, uRadius474, d );
    float drift = 0.6 + 0.4 * sin( vW474.x * 0.22 + uTime474 * 0.33 )
                      * cos( vW474.z * 0.19 - uTime474 * 0.27 );
    float a = near * drift * uNight474 * 0.5;
    if ( a <= 0.002 ) discard;
    gl_FragColor = vec4( uMist474 * a, a );
  }
`;

/* ---------- the mushroom: one small mesh, reused for every one ---------- */

function mushroomGeometry(T) {
  const cap = new T.SphereGeometry(0.16, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55);
  cap.scale(1, 0.6, 1);
  cap.translate(0, 0.16, 0);
  const stem = new T.CylinderGeometry(0.035, 0.05, 0.16, 6);
  stem.translate(0, 0.08, 0);
  /* two parts, one geometry: the cap and the stem, kept apart by the colour */
  const g = mergeTwo(T, cap, stem);
  return g;
}

function mergeTwo(T, a, b) {
  const pos = [];
  const nor = [];
  const idx = [];
  let base = 0;
  for (const geo of [a, b]) {
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const index = geo.index;
    if (index) for (let i = 0; i < index.count; i++) idx.push(index.getX(i) + base);
    else for (let i = 0; i < p.count; i++) idx.push(i + base);
    base += p.count;
  }
  const out = new T.BufferGeometry();
  out.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  out.setAttribute("normal", new T.Float32BufferAttribute(nor, 3));
  out.setIndex(idx);
  return out;
}

/* ---------- the state ---------- */

const state474 = {
  booted: false,
  tier: "MED",
  region: "forest",
  night: 0,
  motes: null,
  moteCount: 0,
  moteMax: 0,
  shrooms: null,
  shroomCount: 0,
  shroomMax: 0,
  mist: null,
  time: 0,
  draws: 0,
  scene: null,
  placed: false,
  wind: { x: 0, z: 0 },
};

export function tier474(name) {
  const t = String(name == null ? "" : name).toUpperCase();
  if (t === "LOW" || t === "LOW-PHONE") return "LOW";
  if (t === "HIGH" || t === "ULTRA") return "HIGH";
  return "MED";
}

/* the region share of each count, before the tier */
export function countsFor474(region, tierName) {
  const r = PALETTES_473[region] ? region : "forest";
  const share = TIER_SHARE_474[tier474(tierName)];
  const motes = Math.round((MOTES_474[r] || 0) * share);
  const shrooms = Math.round((SHROOMS_474[r] || 0) * share);
  const mist = MIST_RADIUS_474[tier474(tierName)] || 0;
  return { region: r, tier: tier474(tierName), motes, shrooms, mist, share };
}

/* ---------- the motes ---------- */

function buildMotes(region, tierName) {
  const want = countsFor474(region, tierName);
  const n = Math.max(0, want.motes);
  if (n === 0) return null;
  const geo = new T474.BufferGeometry();
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  const rand = rng474(0x474a);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = (rand() - 0.5) * 70;
    pos[i * 3 + 1] = rand() * 26;
    pos[i * 3 + 2] = (rand() - 0.5) * 70;
    seed[i] = rand();
  }
  geo.setAttribute("position", new T474.BufferAttribute(pos, 3));
  geo.setAttribute("aSeed474", new T474.BufferAttribute(seed, 1));
  geo.boundingSphere = new T474.Sphere(new T474.Vector3(0, 13, 0), 70);
  const mat = new T474.ShaderMaterial({
    uniforms: {
      uTime474: { value: 0 },
      uNight474: { value: 0 },
      uRise474: { value: 0.55 },
      uWind474: { value: new T474.Vector3(0, 0, 0) },
      uMoteA474: { value: new T474.Color(0x9fe9ff) },
      uMoteB474: { value: new T474.Color(0xd6a6ff) },
    },
    vertexShader: MOTE_VERT,
    fragmentShader: MOTE_FRAG,
    transparent: true,
    depthWrite: false,
    blending: T474.AdditiveBlending,
  });
  const pts = new T474.Points(geo, mat);
  pts.name = "night-motes-474";
  pts.frustumCulled = false;
  pts.renderOrder = 4;
  return pts;
}

/* ---------- the mushrooms ---------- */

function treeAnchors(scene) {
  const out = [];
  try {
    scene.traverse((o) => {
      if (!o || !o.isMesh || !o.geometry) return;
      const label = String(o.name || "").toLowerCase();
      if (!/tree|pine|trunk|canopy|rock|stone|cliff|boulder|grove/.test(label)) return;
      if (out.length >= 220) return;
      try {
        const p = new T474.Vector3();
        o.getWorldPosition(p);
        out.push([p.x, p.y, p.z]);
      } catch {}
    });
  } catch {}
  return out;
}

function buildShrooms(scene, region, tierName) {
  const want = countsFor474(region, tierName);
  const n = Math.max(0, want.shrooms);
  if (n === 0) return null;
  const anchors = treeAnchors(scene);
  const geo = mushroomGeometry(T474);
  const mat = new T474.MeshStandardMaterial({
    color: 0x2a2438,
    emissive: new T474.Color(0x6fe8d0),
    emissiveIntensity: 0,
    roughness: 0.7,
    metalness: 0.0,
  });
  mat.name = "shroom-474";
  const m = new T474.InstancedMesh(geo, mat, n);
  m.name = "night-shrooms-474";
  m.frustumCulled = false;
  m.renderOrder = 2;
  const rand = rng474(0x474b);
  const mat4 = new T474.Matrix4();
  const q = new T474.Quaternion();
  const s = new T474.Vector3();
  const p = new T474.Vector3();
  for (let i = 0; i < n; i++) {
    const a = anchors.length ? anchors[i % anchors.length] : [0, 0, 0];
    const ang = rand() * Math.PI * 2;
    const r = 0.5 + rand() * 2.2;
    p.set(a[0] + Math.cos(ang) * r, a[1] + 0.01, a[2] + Math.sin(ang) * r);
    q.setFromAxisAngle(new T474.Vector3(0, 1, 0), rand() * Math.PI * 2);
    const sc = 0.7 + rand() * 0.9;
    s.set(sc, sc, sc);
    mat4.compose(p, q, s);
    m.setMatrixAt(i, mat4);
  }
  m.instanceMatrix.needsUpdate = true;
  m.userData.shroom474 = { region, count: n };
  return m;
}

/* ---------- the mist ---------- */

function buildMist(region, tierName, scene) {
  const want = countsFor474(region, tierName);
  if (!want.mist) return null;
  const geo = new T474.PlaneGeometry(want.mist * 2, want.mist * 2, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new T474.ShaderMaterial({
    uniforms: {
      uMist474: { value: new T474.Color(0x8fe3ff) },
      uPlayer474: { value: new T474.Vector3(0, 0, 0) },
      uNight474: { value: 0 },
      uTime474: { value: 0 },
      uRadius474: { value: want.mist },
    },
    vertexShader: MIST_VERT,
    fragmentShader: MIST_FRAG,
    transparent: true,
    depthWrite: false,
    blending: T474.AdditiveBlending,
  });
  const mesh = new T474.Mesh(geo, mat);
  mesh.name = "night-mist-474";
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  mesh.visible = false;
  scene.add(mesh);
  return mesh;
}

/* ---------- the switches, one per thing, for the 437 table ---------- */

const switches474 = { motes: true, shrooms: true, mist: true };

export function setSwitch474(which, on) {
  if (!(which in switches474)) return false;
  switches474[which] = !!on;
  applySwitches474();
  return true;
}

export function switchesOf474() {
  return { ...switches474 };
}

function applySwitches474() {
  if (state474.motes) state474.motes.visible = switches474.motes && state474.night > 0.02;
  if (state474.shrooms) state474.shrooms.visible = switches474.shrooms && state474.night > 0.02;
  if (state474.mist) state474.mist.visible = switches474.mist && state474.night > 0.02 && (state474.mist.material.uniforms.uRadius474.value > 0);
}

/* ---------- boot: place them once ---------- */

export function boot474(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w || state474.booted) return state474.booted;
  T474 = w.THREE || THREE_474IMP;
  if (!T474) return false;
  const api = w.__wyld || null;
  const scene = api && api.scene;
  if (!scene) return false;
  state474.scene = scene;
  const quality = api && api.quality;
  const tierName = quality ? quality.tier || quality.name || quality.label || "MED" : "MED";
  state474.tier = tier474(tierName);
  const region = (w.__WYLD_REGION && String(w.__WYLD_REGION)) || "forest";
  state474.region = PALETTES_473[region] ? region : "forest";
  rebuild474();
  state474.booted = true;
  return true;
}

/* take everything down and put it back for the new region or tier */
export function rebuild474() {
  const scene = state474.scene;
  if (!scene) return false;
  for (const key of ["motes", "shrooms"]) {
    const old = state474[key];
    if (old) {
      try {
        scene.remove(old);
        old.geometry && old.geometry.dispose();
        old.material && old.material.dispose();
      } catch {}
    }
    state474[key] = null;
  }
  if (state474.mist) {
    try {
      state474.mist.parent && state474.mist.parent.remove(state474.mist);
      state474.mist.geometry.dispose();
      state474.mist.material.dispose();
    } catch {}
    state474.mist = null;
  }
  state474.motes = buildMotes(state474.region, state474.tier);
  state474.shrooms = buildShrooms(scene, state474.region, state474.tier);
  state474.mist = buildMist(state474.region, state474.tier, scene);
  if (state474.motes) scene.add(state474.motes);
  if (state474.shrooms) scene.add(state474.shrooms);
  const want = countsFor474(state474.region, state474.tier);
  state474.moteCount = state474.motes ? want.motes : 0;
  state474.shroomCount = state474.shrooms ? want.shrooms : 0;
  state474.draws = (state474.motes ? 1 : 0) + (state474.shrooms ? 1 : 0) + (state474.mist ? 1 : 0);
  applySwitches474();
  return true;
}

/* the region's colours, into the three things, no new colour per frame */
function dressColours474(pal) {
  const p = pal || PALETTES_473[state474.region] || PALETTES_473.forest;
  if (state474.motes) {
    const u = state474.motes.material.uniforms;
    u.uMoteA474.value.setHex(p.moss);
    u.uMoteB474.value.setHex(p.accent);
  }
  if (state474.shrooms) {
    const m = state474.shrooms.material;
    m.emissive.setHex(p.moss);
  }
  if (state474.mist) {
    state474.mist.material.uniforms.uMist474.value.setHex(p.moss);
  }
}

/* ---------- one frame ---------- */

export function tick474(dt, night, region, tierName) {
  if (!state474.booted && !boot474(typeof window !== "undefined" ? window : null)) return false;
  if (region && region !== state474.region) {
    state474.region = PALETTES_473[region] ? region : state474.region;
    rebuild474();
  }
  if (tierName) {
    const t = tier474(tierName);
    if (t !== state474.tier) {
      state474.tier = t;
      rebuild474();
    }
  }
  const d = Math.max(0, Math.min(0.1, Number(dt) || 0.016));
  state474.time += d;
  state474.night = Math.max(0, Math.min(1, Number(night) || 0));
  const api = typeof window !== "undefined" ? window.__wyld : null;
  const wind = (api && api.wind) || state474.wind;
  const wx = Number(wind && (wind.x !== undefined ? wind.x : wind.speed)) || 0;
  const wz = Number(wind && wind.z) || 0;
  const p = api && api.player && api.player.pos;
  if (state474.motes) {
    const u = state474.motes.material.uniforms;
    u.uTime474.value = state474.time;
    u.uNight474.value = state474.night;
    u.uWind474.value.set(wx * 0.35, 0, wz * 0.35);
  }
  if (state474.mist) {
    const u = state474.mist.material.uniforms;
    u.uTime474.value = state474.time;
    u.uNight474.value = state474.night;
    if (p) {
      u.uPlayer474.value.set(p.x, 0, p.z);
      state474.mist.position.set(p.x, (p.y || 0) + MIST_HEIGHT_474, p.z);
    }
  }
  if (state474.shrooms) {
    state474.shrooms.material.emissiveIntensity = 1.6 * state474.night + 0.02;
  }
  dressColours474();
  applySwitches474();
  return true;
}

export function stats474() {
  return {
    region: state474.region,
    tier: state474.tier,
    motes: state474.motes && state474.motes.visible ? state474.moteCount : 0,
    shrooms: state474.shrooms && state474.shrooms.visible ? state474.shroomCount : 0,
    mistRadius: state474.mist ? state474.mist.material.uniforms.uRadius474.value : 0,
    draws: state474.draws,
    night: state474.night,
    switches: switchesOf474(),
  };
}

try {
  if (typeof window !== "undefined") {
    window.__WYLD_AIR474 = {
      tick: tick474,
      boot: () => boot474(window),
      rebuild: rebuild474,
      stats: stats474,
      counts: countsFor474,
      set: setSwitch474,
      switches: switchesOf474,
    };
  }
} catch {}

export default {
  MOTES_474,
  SHROOMS_474,
  TIER_SHARE_474,
  MIST_RADIUS_474,
  countsFor474,
  tier474,
  boot474,
  tick474,
  rebuild474,
  setSwitch474,
  stats474,
};
