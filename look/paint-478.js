/* Build 478 — the paint pass.

   It changes how the world looks and nothing else. No new page, no new art, no
   new feature, no new geometry. It reads the scene the game already built and
   sets five things:

     1. the cel ramp: three bands, 0.06 m of soft edge between them
     2. matte surfaces: skin, cloth, bark and stone inside 0.75 to 0.90
     3. the rim: 0.25 LOW, 0.32 MED, 0.38 HIGH, on the keeper, the kin and props
     4. the sky: one painted cloud-band texture laid over the game's own sky
     5. the haze: the fog colour only, cool behind the middle distance and warm
        near fire, never an extra pass

   Every step is guarded: if the scene does not have what a step needs, that
   step reports why and the rest carry on. `?paint478=0` turns the whole pass
   off. The numbers live in paint-478-core.js. */

import * as THREE from "three";
import { bandAt, rampBytes, RAMP_SIZE, BAND_EDGE, matteRoughness, rimFor, sceneFor, RINGS, ringReach, TOTAL } from "./paint-478-core.js?v=508";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const ON = q.get("paint478") !== "0";

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

function tierNow() {
  try {
    if (typeof window !== "undefined" && window.__WYLD_TIER) return String(window.__WYLD_TIER);
    const a = api();
    const m = a && a.quality && a.quality.mode;
    if (m) return String(m);
  } catch {}
  return "high";
}

function regionNow() {
  try {
    const a = api();
    const r = a && (a.region || (a.state && a.state.region));
    if (r) return String(r);
  } catch {}
  return "forest";
}

function nightNow() {
  try {
    const a = api();
    const c = a && typeof a.skyClock === "function" ? a.skyClock() : null;
    if (c && isFinite(c.night)) return Math.min(1, Math.max(0, c.night));
  } catch {}
  return 0;
}

/* ------------------------------------------------------------- the ramp */

let rampTex = null;

export function softRampTexture() {
  if (rampTex) return rampTex;
  const tex = new THREE.DataTexture(rampBytes(), RAMP_SIZE, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  rampTex = tex;
  return tex;
}

/* --------------------------------------------------------- the sky bands */

/* One texture, drawn once: a vertical gradient with painted cloud bands. The
   bands are three sines at different speeds and a smooth threshold, so the sky
   reads as brush bands, not as noise. */
export function skyBandTexture(scene, size = 256) {
  const top = new THREE.Color(scene.sky.top);
  const mid = new THREE.Color(scene.sky.mid);
  const hor = new THREE.Color(scene.sky.horizon);
  const n = size | 0 || 256;
  const data = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const v = i / (n - 1); // 0 at the top of the sky, 1 at the horizon
    const c = v < 0.55 ? top.clone().lerp(mid, v / 0.55) : mid.clone().lerp(hor, (v - 0.55) / 0.45);
    // painted bands: wider toward the horizon, thinner at the top
    const band = 0.5 + 0.5 * Math.sin(v * 21.0 + Math.sin(v * 7.3) * 1.6 + Math.sin(v * 3.1) * 2.2);
    const paint = Math.pow(band, 6) * (0.16 + 0.34 * v);
    const lift = 1 + paint;
    data[i * 4] = Math.round(Math.min(255, c.r * 255 * lift));
    data[i * 4 + 1] = Math.round(Math.min(255, c.g * 255 * lift));
    data[i * 4 + 2] = Math.round(Math.min(255, c.b * 255 * lift));
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, 1, n, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/* The game's own sky dome is a shader with uSky and uSkyTime. The bands go in
   as one sampler and one mix before the shader writes its colour; the dome's
   own gradient, sun and stars are left exactly as they are. If the dome is not
   that shader, nothing is touched and the probe says so. */
function patchSky(a, scene) {
  const dome = a && a.skyDome;
  const mat = dome && dome.material;
  if (!mat || !mat.isShaderMaterial || !mat.fragmentShader) return { ok: false, why: "the scene has no sky shader to paint" };
  if (!mat.uniforms || !mat.uniforms.uSky) return { ok: false, why: "the sky shader is not the game's own" };
  if (mat.userData && mat.userData.cloud478) return { ok: true, why: "already painted" };
  let tex;
  try {
    tex = skyBandTexture(scene);
  } catch {
    return { ok: false, why: "the sky colours are not readable" };
  }
  const src = mat.fragmentShader;
  const at = src.lastIndexOf("gl_FragColor");
  if (at < 0) return { ok: false, why: "the sky shader has no colour write to paint over" };
  /* the band runs up the dome, so the shader must already pass a uv through */
  if (!/varying\s+vec2\s+vUv\b/.test(src)) return { ok: false, why: "the sky shader passes no uv for the band" };
  try {
    mat.uniforms.uCloud478 = { value: tex };
    mat.uniforms.uCloudAmt478 = { value: 0.5 };
    const inject =
      "uniform sampler2D uCloud478;\nuniform float uCloudAmt478;\n" +
      "vec3 wyldCloud478(vec3 base, float up) {\n" +
      "  float band = texture2D(uCloud478, vec2(0.5, clamp(1.0 - up, 0.0, 1.0))).r;\n" +
      "  return base + vec3(band * 0.06 * uCloudAmt478);\n" +
      "}\n";
    let next = src.replace("void main()", inject + "void main()");
    next = next.slice(0, next.lastIndexOf("gl_FragColor")) + "gl_FragColor.rgb = wyldCloud478(gl_FragColor.rgb, vUv.y);\n  " + next.slice(next.lastIndexOf("gl_FragColor"));
    mat.fragmentShader = next;
    mat.userData = mat.userData || {};
    mat.userData.cloud478 = true;
    mat.needsUpdate = true;
    return { ok: true, why: "painted: one texture, one draw" };
  } catch {
    return { ok: false, why: "the sky shader would not take the band" };
  }
}

/* ------------------------------------------------------------ materials */

const rampCache = new WeakSet();
const matteDone = new WeakSet();

function kindOf(material) {
  const u = material.userData || {};
  if (typeof u.kind === "string") return u.kind;
  if (typeof u.surfaceKind === "string") return u.surfaceKind;
  if (u.charSurface) return u.charSurface;
  const n = String(material.name || "").toLowerCase();
  for (const k of ["metal", "crystal", "pipe", "buckle", "bark", "stone", "cloth", "skin", "hide", "leather", "foliage"]) {
    if (n.includes(k)) return k;
  }
  return "";
}

function paintMaterial(m, out) {
  if (!m) return;
  // 1. the soft ramp replaces the hard three-step ramp on anything toon shaded
  if (m.isMeshToonMaterial && !rampCache.has(m)) {
    m.gradientMap = softRampTexture();
    m.needsUpdate = true;
    rampCache.add(m);
    out.ramps++;
  }
  // 2. matte, unless it is one of the few metal kinds
  const rough = m.roughness != null ? Number(m.roughness) : m.userData && m.userData.surface ? Number(m.userData.surface.roughness) : null;
  if (rough != null && !matteDone.has(m)) {
    const kind = kindOf(m);
    const got = matteRoughness(kind, rough);
    if (got.changed) {
      try {
        m.roughness = got.value;
        if (m.userData && m.userData.surface) m.userData.surface.roughness = got.value;
        m.needsUpdate = true;
        out.matte++;
      } catch {}
    }
  }
  // 3. the rim strength the tier asks for, on anything already carrying a rim
  const cr = m.userData && m.userData.creatureRim;
  const u = cr && cr.uniforms;
  if (u && u.uRimStrength && u.uRimStrength.value) {
    const want = rimFor(tierNow());
    if (u.uRimStrength.value.value !== want) {
      u.uRimStrength.value.value = want;
      out.rims++;
    }
  }
}

function paintScene(a, out) {
  const scene = a && a.scene;
  if (!scene || typeof scene.traverse !== "function") return;
  let seen = 0;
  try {
    scene.traverse((o) => {
      if (seen > 6000) return;
      if (!o || !o.material) return;
      seen++;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) paintMaterial(m, out);
    });
  } catch {}
}

/* ---------------------------------------------------------------- the haze */

/* Fog colour only. Cool behind the middle distance, warm near fire and lava;
   no pass, no second fog, and the near/far of the game's own fog is untouched. */
function paintHaze(a, look, out) {
  const scene = a && a.scene;
  const fog = scene && scene.fog;
  if (!fog || !fog.color) return { ok: false, why: "the scene has no fog colour" };
  const warm = look.haze && look.haze.near === "warm";
  const want = new THREE.Color(warm ? look.haze.warm : look.haze.cool);
  try {
    fog.color.copy(want);
    out.haze = want.getHexString();
    return { ok: true, why: warm ? "warm haze near the fire" : "cool haze behind the middle distance" };
  } catch {
    return { ok: false, why: "the fog colour would not take" };
  }
}

/* --------------------------------------------------------------- the pass */

const state = {
  ran: 0,
  lastRun: -1e9,
  out: { ramps: 0, matte: 0, rims: 0, haze: "", sky: "", tier: "", region: "", look: "" },
  on: ON,
};

const RESCAN_MS = 4000;

export function run(force) {
  if (!state.on) return state.out;
  const now = typeof performance !== "undefined" ? performance.now() : Date.now();
  if (!force && now - state.lastRun < RESCAN_MS) return state.out;
  state.lastRun = now;
  const a = api();
  if (!a || !a.scene) return state.out;
  const tier = tierNow();
  const region = regionNow();
  const night = nightNow();
  const look = sceneFor(region, night);
  const out = { ramps: 0, matte: 0, rims: 0, haze: "", sky: "", tier, region, look: look.name };
  try {
    paintScene(a, out);
  } catch {}
  try {
    const h = paintHaze(a, look, out);
    out.haze = h.ok ? h.why : "none: " + h.why;
  } catch {}
  try {
    const s = patchSky(a, look);
    out.sky = (s.ok ? "ok: " : "none: ") + s.why;
  } catch {}
  state.out = out;
  state.ran++;
  return out;
}

export function probe() {
  const a = api();
  const look = sceneFor(regionNow(), nightNow());
  return {
    on: state.on,
    runs: state.ran,
    ...state.out,
    rim: rimFor(tierNow()),
    bands: 3,
    edge: BAND_EDGE,
    bandAt: [0, 0.36, 0.5, 0.72, 1].map((x) => +bandAt(x).toFixed(3)),
    look: look.name,
    picture: look.picture,
    accentBudget: look.accentBudget,
    rings: { near: RINGS.near.calls, mid: RINGS.mid.calls, far: RINGS.far.calls, total: TOTAL.calls },
    reach: ringReach(tierNow()),
    sceneReady: !!(a && a.scene),
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const kick = () => {
    try {
      run(true);
    } catch {}
  };
  try {
    window.addEventListener("wyld-world-ready", kick);
    window.addEventListener("wyld-region", kick);
    window.addEventListener("wyld-tier", kick);
  } catch {}
  try {
    window.__WYLD_PAINT478 = { probe, run: (f) => run(f !== false), set: (on) => ((state.on = !!on), run(true)), rim: () => rimFor(tierNow()) };
    window.__WYLD_PAINT_RIM = () => rimFor(tierNow());
  } catch {}
  setTimeout(kick, 1200);
  setTimeout(kick, 4000);
  const poll = setInterval(() => {
    try {
      if (document.hidden) return;
      run(false);
    } catch {}
  }, 3000);
  setTimeout(() => clearInterval(poll), 180000);
  return true;
}

export default { boot, run, probe, softRampTexture, skyBandTexture };
