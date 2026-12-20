import * as THREE_473IMP from "../vendor/three.module.js?v=591";
/* Build 473 — the ground glows, and the night changes colour by region.

   Part A: one shared patch, chained onto the ground, the cliffs, the rocks, the
   trees, the grass, the grove and the instanced foliage. It adds glow on top of
   the paint, in world space, with two zero-loop gyroid layers, a slope mask, a
   breathing wave, and a soft ring at the keeper's feet. It is exactly zero by day.

   Part B: one controller owns the night colours and blends them when the keeper
   crosses into another region. It copies into the live colour objects with the
   weight squared by night, so daylight is untouched, and the fog density never
   goes below its floor. Blending uses alpha = 1 - exp(-speed * dt), which settles
   in about a second and a half.

   Part C: a wild kin blends its own glow colours toward the palette of the land it
   came from, and keeps them when it follows the keeper into the next region.
   Three scratch colours are reused, and the sets are made once per (preset,
   region), never per frame.

   No new draw call, no new loop, one bloom and it stays on HIGH only. */

export const FOG_FLOOR_473 = 0.004;
const BLEND_SPEED_473 = 3.2; /* 1 - exp(-3.2 * t) is 95% at 0.94 s, 99% at 1.44 s */
export const RING_RADIUS_473 = Object.freeze({ LOW: 0, MED: 1.6, HIGH: 2.2 });
export const RANGE_473 = Object.freeze({ LOW: 22, MED: 40, HIGH: 70 });

/* ---------- the palettes, exactly as Jacob's file lists them ---------- */

export const PALETTES_473 = Object.freeze({
  forest: Object.freeze({
    fog: 0x060c22,
    sky: 0x13265c,
    dir: 0x527dff,
    moss: 0x00f5d4,
    vein: 0x3b66ff,
    accent: 0xd926ff,
    density: 0.0,
    glow: 1.0,
  }),
  volcanic: Object.freeze({
    fog: 0x18090d,
    sky: 0x4a1622,
    dir: 0xff6b4a,
    moss: 0xff5500,
    vein: 0xb81d5e,
    accent: 0xffb700,
    density: 0.003,
    glow: 1.15,
  }),
  coastal: Object.freeze({
    fog: 0x041724,
    sky: 0x0d3b54,
    dir: 0x47c8ff,
    moss: 0x00ffd5,
    vein: 0x0077ff,
    accent: 0x8854ff,
    density: -0.002,
    glow: 1.05,
  }),
  alpine: Object.freeze({
    fog: 0x0b122b,
    sky: 0x253875,
    dir: 0x8ab4ff,
    moss: 0x7af5ff,
    vein: 0x5c7cfa,
    accent: 0xd9a6ff,
    density: 0.001,
    glow: 0.95,
  }),
  desert: Object.freeze({
    fog: 0x141024,
    sky: 0x2a2340,
    dir: 0x9a7bd6,
    moss: 0xd8a24a,
    vein: 0x7a5cff,
    accent: 0x38e0c8,
    density: 0.001,
    glow: 1.05,
  }),
  underground: Object.freeze({
    fog: 0x05070f,
    sky: 0x0a0d1c,
    dir: 0x2a4a8a,
    moss: 0x18e0d0,
    vein: 0x2f6bff,
    accent: 0xb02fff,
    density: 0.006,
    glow: 1.25,
  }),
  town: Object.freeze({
    fog: 0x0d1020,
    sky: 0x141a2e,
    dir: 0x8fa6c8,
    moss: 0x8fa6c8,
    vein: 0x4a5fa8,
    accent: 0xffb066,
    density: 0.001,
    glow: 0.55,
  }),
});

export const FALLBACK_473 = "forest";

/* the game's own zone ids, mapped to the seven palettes */
export const ZONE_473 = Object.freeze({
  forest: "forest",
  hollow: "forest",
  mire: "forest",
  volcanic: "volcanic",
  caldera: "volcanic",
  sea: "coastal",
  coast: "coastal",
  coastal: "coastal",
  snow: "alpine",
  alpine: "alpine",
  desert: "desert",
  "hollow-deep": "underground",
  deep: "underground",
  underground: "underground",
  town: "town",
});

/* the region a zone belongs to. Nothing known falls back to forest. */
export function regionFor473(zone) {
  const id = String(zone == null ? "" : zone).trim().toLowerCase();
  if (!id) return FALLBACK_473;
  if (ZONE_473[id]) return ZONE_473[id];
  /* a zone with a palette in its own name still counts */
  if (PALETTES_473[id]) return id;
  return FALLBACK_473;
}

/* ---------- Part A: the ground patch ---------- */

/* Jacob's four roles: scale, density, vein weight */
export const ROLES_473 = Object.freeze({
  ground: Object.freeze({ scale: 0.45, density: 0.55, vein: 0.7 }),
  foliage: Object.freeze({ scale: 1.35, density: 0.75, vein: 0.35 }),
  rock: Object.freeze({ scale: 0.3, density: 0.35, vein: 0.9 }),
  waterEdge: Object.freeze({ scale: 0.8, density: 0.85, vein: 0.5 }),
});

const VERT_HEAD_473 = `
  varying vec3 vWorld473;
  varying vec3 vWorldN473;
`;
const VERT_BODY_473 = `
  transformed; /* the instance matrix is already applied by this point */
  vWorld473 = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  vWorldN473 = normalize( mat3( modelMatrix ) * objectNormal );
`;

const FRAG_HEAD_473 = `
  uniform vec3 uMoss473;
  uniform vec3 uVein473;
  uniform vec3 uAccent473;
  uniform vec3 uPlayer473;
  uniform float uNight473;
  uniform float uGlow473;
  uniform float uScale473;
  uniform float uDensity473;
  uniform float uVeinW473;
  uniform float uRing473;
  uniform float uRange473;
  uniform float uTier473;
  uniform float uTime473;
  varying vec3 vWorld473;
  varying vec3 vWorldN473;
`;

const FRAG_BODY_473 = `
  {
    vec3 wp = vWorld473;
    float far = smoothstep( uRange473, uRange473 * 0.35, length( wp.xz - uPlayer473.xz ) );
    float gy1 = dot( sin( wp * uScale473 ), cos( wp.zxy * uScale473 ) );
    float gy2 = dot( sin( wp * uScale473 * 2.7 + 1.3 ), cos( wp.yzx * uScale473 * 2.7 ) );

    float veins = smoothstep( 0.30, 0.92, abs( gy1 ) );
    float flecks = smoothstep( 0.80, 0.99, abs( gy2 ) ) * uDensity473;

    float slope = smoothstep( 0.42, 0.86, vWorldN473.y );
    float moss = mix( veins * 0.35, flecks + veins * 0.45, slope );
    float mineral = mix( veins, flecks * 0.4, 1.0 - slope ) * uVeinW473;

    float breathe = 0.82 + 0.18 * sin( wp.x * 0.12 + wp.z * 0.09 - uTime473 * 0.55 );
    vec3 tone = mix( uVein473, uMoss473, slope ) * breathe;
    tone += uAccent473 * flecks * 0.35 * slope;

    float glowMask = mix( mineral, moss, slope );
    float near = far;
    vec3 add = tone * glowMask * near * uNight473 * uGlow473;

    /* the ring at the keeper's feet: zero on LOW, a short ring on MED, broad on HIGH */
    float ring = 0.0;
    if ( uRing473 > 0.01 ) {
      float d = length( wp.xz - uPlayer473.xz );
      ring = ( 1.0 - smoothstep( 0.35, uRing473, d ) ) * uNight473;
      ring *= mix( 0.55, 1.0, step( 1.5, uTier473 ) );
    }
    add += ( uMoss473 * 0.55 + uAccent473 * 0.25 ) * ring * 0.55 * uGlow473;

    totalEmissiveRadiance += add;
  }
`;

/* one patch per material, in place: no clone, so the count does not grow */
const patched_473 = new Map(); /* material -> role */

function patchMaterial473(material, role, uniforms) {
  if (!material || material.isShaderMaterial || material.isMeshBasicMaterial) return false;
  if (!material.isMeshStandardMaterial && !material.isMeshPhysicalMaterial) return false;
  if (patched_473.has(material)) return false;
  const r = ROLES_473[role] || ROLES_473.ground;
  const prevCompile = material.onBeforeCompile;
  const prevKey = typeof material.customProgramCacheKey === "function" ? material.customProgramCacheKey : null;
  material.onBeforeCompile = function (shader, renderer) {
    if (typeof prevCompile === "function") prevCompile.call(this, shader, renderer);
    try {
      shader.uniforms.uMoss473 = uniforms.uMoss473;
      shader.uniforms.uVein473 = uniforms.uVein473;
      shader.uniforms.uAccent473 = uniforms.uAccent473;
      shader.uniforms.uPlayer473 = uniforms.uPlayer473;
      shader.uniforms.uNight473 = uniforms.uNight473;
      shader.uniforms.uGlow473 = uniforms.uGlow473;
      shader.uniforms.uRing473 = uniforms.uRing473;
      shader.uniforms.uRange473 = uniforms.uRange473;
      shader.uniforms.uTier473 = uniforms.uTier473;
      shader.uniforms.uTime473 = uniforms.uTime473;
      shader.uniforms.uScale473 = { value: r.scale };
      shader.uniforms.uDensity473 = { value: r.density };
      shader.uniforms.uVeinW473 = { value: r.vein };
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\n" + VERT_HEAD_473)
        .replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERT_BODY_473);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\n" + FRAG_HEAD_473)
        .replace("#include <emissivemap_fragment>", FRAG_BODY_473 + "\n#include <emissivemap_fragment>");
    } catch {}
  };
  material.customProgramCacheKey = () => "ground473|" + role + "|" + (prevKey ? prevKey.call(material) : "base");
  material.userData = material.userData || {};
  material.userData.ground473 = { role };
  material.needsUpdate = true;
  patched_473.set(material, role);
  return true;
}

/* which role a piece of the world plays */
export function roleFor473(obj) {
  const ud = (obj && obj.userData) || {};
  const label = String((obj && obj.name) || "").toLowerCase() + " " + String(ud.slug || ud.role || ud.kind || "").toLowerCase();
  const matLabel = (() => {
    try {
      const m = obj && obj.material;
      const one = Array.isArray(m) ? m[0] : m;
      return String((one && (one.name || one.userData && one.userData.slug)) || "").toLowerCase();
    } catch {
      return "";
    }
  })();
  const s = label + " " + matLabel;
  if (/water|shore|surf|wave|tide|foam/.test(s)) return "waterEdge";
  if (/cliff|rock|stone|boulder|scree|crag|mineral/.test(s)) return "rock";
  if (/foliage|grass|leaf|leaves|tree|trunk|canopy|bush|grove|fern|blade|shrub|pine|sprout/.test(s)) return "foliage";
  /* the ground, by its own names: the layers the world builds, and the road */
  if (/layer|terrain|ground|road|path|dirt|sand|scrub|floor|field|hill|flat/.test(s)) return "ground";
  /* nothing else glows: an unknown piece is better dark than wrongly lit */
  return "none";
}

/* every mesh in the world, and the role it got: the counts, and the names that
   got none, so a wrong one can be fixed by name and not by guess */
export function roleTable473(scene) {
  const counts = { ground: 0, foliage: 0, rock: 0, waterEdge: 0, none: 0 };
  const none = [];
  const byRole = { ground: [], foliage: [], rock: [], waterEdge: [] };
  let meshes = 0;
  if (scene && scene.traverse) {
    try {
      scene.traverse((o) => {
        if (!o || !o.isMesh || !o.material) return;
        meshes++;
        const label = String(o.name || "") || "(unnamed)";
        if (o.isSkinnedMesh) return;
        if (/kin|wild|hero|player|foe|creature|halo|mote|glow/.test(label.toLowerCase())) return;
        const role = roleFor473(o);
        counts[role] = (counts[role] || 0) + 1;
        if (role === "none") {
          if (none.length < 200) none.push(label);
        } else if (byRole[role].length < 60) byRole[role].push(label);
      });
    } catch {}
  }
  return { meshes, counts, none, byRole };
}

/* ---------- the state ---------- */

let THREE_473 = null;
let uniforms_473 = null;
let current_473 = null; /* the palette being blended to */
let live_473 = null; /* the palette as it is now, blended */
let started_473 = false;

function makeUniforms(THREE) {
  return {
    uMoss473: { value: new THREE.Color(PALETTES_473.forest.moss) },
    uVein473: { value: new THREE.Color(PALETTES_473.forest.vein) },
    uAccent473: { value: new THREE.Color(PALETTES_473.forest.accent) },
    uPlayer473: { value: new THREE.Vector3(0, 0, 0) },
    uNight473: { value: 0 },
    uGlow473: { value: 1 },
    uRing473: { value: RING_RADIUS_473.MED },
    uRange473: { value: RANGE_473.MED },
    uTier473: { value: 1 },
    uTime473: { value: 0 },
  };
}

/* ---------- the tier: the game's own answer, not a stand-in ---------- */

export function tierRank473(tier) {
  const t = String(tier == null ? "" : tier).toUpperCase();
  if (t === "LOW" || t === "LOW-PHONE" || t === "POTATO" || t === "0") return 0;
  if (t === "HIGH" || t === "ULTRA" || t === "2") return 2;
  return 1;
}

/* the game keeps its quality answer in __wyld.quality; read every field it has */
export function tierNameOf473(quality) {
  if (quality == null) return "MED";
  if (typeof quality === "string") return quality;
  const cand = [quality.tier, quality.name, quality.label, quality.level, quality.id, quality.bucket];
  for (const c of cand) if (c != null && c !== "") return c;
  return "MED";
}

function applyTier473(rank) {
  const name = rank === 0 ? "LOW" : rank === 2 ? "HIGH" : "MED";
  uniforms_473.uTier473.value = rank;
  uniforms_473.uRing473.value = RING_RADIUS_473[name];
  uniforms_473.uRange473.value = RANGE_473[name];
  return { tier: name, ring: RING_RADIUS_473[name], range: RANGE_473[name] };
}

/* ---------- the scene ---------- */

const dressed_473 = new WeakSet();
let scene_473 = null;
let scanned_473 = 0;
let meshes_473 = 0;

export function dressScene473(scene, roles) {
  if (!scene || !scene.traverse || !uniforms_473) return 0;
  dressScene473.scene = scene;
  scene_473 = scene;
  let n = 0;
  try {
    scene.traverse((o) => {
      if (!o || !o.isMesh || !o.material) return;
      if (dressed_473.has(o)) return;
      /* never a character: the glow at night for those is build 472's job */
      if (o.isSkinnedMesh) return;
      const label = String(o.name || "").toLowerCase();
      if (/kin|wild|hero|player|foe|creature|halo|mote|glow/.test(label)) return;
      const role = roles && roles[o.uuid] ? roles[o.uuid] : roleFor473(o);
      dressed_473.add(o);
      meshes_473++;
      /* no role means no glow: it is not lit by the wrong one */
      if (role === "none") return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) if (patchMaterial473(m, role, uniforms_473)) n++;
    });
  } catch {}
  scanned_473++;
  return n;
}

/* ---------- the night controller (Part B) ---------- */

const ctrl_473 = {
  region: FALLBACK_473,
  from: FALLBACK_473,
  target: FALLBACK_473,
  blending: false,
  progress: 0,
  fog: null,
  hemi: null,
  dir: null,
  baseDensity: 0,
  hemiTaken: false,
  dirTaken: false,
  lastZone: "",
  applied: null,
};

/* three scratch colours and one more for hex reads, made once at boot */
const scratch_473 = {
  a: null,
  b: null,
  c: null,
  hex: null,
  fogFrom: null,
  fogTo: null,
  dayFog: null,
  daySky: null,
  dayGround: null,
  dayDir: null,
};

function makeScratch473(THREE) {
  for (const k of Object.keys(scratch_473)) scratch_473[k] = new THREE.Color(0);
  scratch_473.daySky.setHex(0x87ceeb);
  scratch_473.dayGround.setHex(0x040714);
  scratch_473.dayDir.setHex(0xfff0d8);
}

function findLights473(scene) {
  if (!scene || !scene.traverse) return;
  try {
    scene.traverse((o) => {
      if (!o) return;
      if (!ctrl_473.hemi && o.isHemisphereLight) ctrl_473.hemi = o;
      if (!ctrl_473.dir && o.isDirectionalLight) ctrl_473.dir = o;
    });
  } catch {}
}

/* the blob of values the controller owns, read from the live objects */
function readLive473() {
  const p = live_473 || PALETTES_473[FALLBACK_473];
  return p;
}

/* every frame: one blend step, and one copy into the live objects */
export function tickNight473(dt, night, zone) {
  if (!uniforms_473) return false;
  const d = Math.max(0, Math.min(0.1, Number(dt) || 0.016));
  const n = Math.max(0, Math.min(1, Number(night) || 0));

  /* the game's own zone changes the target */
  const zid = zone == null ? "" : String(zone);
  if (zid !== ctrl_473.lastZone) {
    ctrl_473.lastZone = zid;
    const reg = regionFor473(zid);
    if (reg !== ctrl_473.region) {
      ctrl_473.from = ctrl_473.region;
      ctrl_473.target = reg;
      ctrl_473.region = reg;
      ctrl_473.blending = true;
      ctrl_473.progress = 0;
    }
  }

  /* the palette as it is now: a copy-free blend into the three scratch colours */
  const want = PALETTES_473[ctrl_473.target] || PALETTES_473[FALLBACK_473];
  const have = PALETTES_473[ctrl_473.from] || PALETTES_473[FALLBACK_473];
  let alpha = 1;
  if (ctrl_473.blending) {
    ctrl_473.progress += d * BLEND_SPEED_473;
    alpha = 1 - Math.exp(-ctrl_473.progress);
    if (ctrl_473.progress > 6) {
      ctrl_473.blending = false;
      alpha = 1;
    }
  }
  const w = alpha; /* the blend weight */
  /* squared by night: daytime is untouched */
  const wn = n * n;            /* how far into the night it is, squared */
  const regionW = w * wn;      /* how much of the region palette shows */
  /* write the glow colours straight into the live uniforms, no new colours */
  uniforms_473.uMoss473.value.setHex(have.moss).lerp(scratch_473.a.setHex(want.moss), w);
  uniforms_473.uVein473.value.setHex(have.vein).lerp(scratch_473.b.setHex(want.vein), w);
  uniforms_473.uAccent473.value.setHex(have.accent).lerp(scratch_473.c.setHex(want.accent), w);
  uniforms_473.uGlow473.value = (have.glow + (want.glow - have.glow) * w) * Math.max(0.35, regionW + (1 - n));
  uniforms_473.uNight473.value = n;
  uniforms_473.uTime473.value += d;
  if (!ctrl_473.blending) {
    /* the palette has settled: it is the new "have" from now on */
    live_473 = want;
    ctrl_473.from = ctrl_473.target;
  }

  /* the fog, the sky and the sun tint: copy into the live objects only */
  try {
    const scene = scene_473;
    const fog = ctrl_473.fog || (scene && scene.fog) || null;
    ctrl_473.fog = fog;
    const fogCol = newColor473(fog && fog.color);
    if (fog && fogCol) {
      /* the day colour is taken once, before the night ever touches it */
      if (!ctrl_473.dayFogTaken) {
        scratch_473.dayFog.copy(fog.color);
        ctrl_473.dayFogTaken = true;
      }
      const fromFog = scratch_473.fogFrom.setHex(have.fog);
      const toFog = scratch_473.fogTo.setHex(want.fog);
      if (!ctrl_473.baseDensity) ctrl_473.baseDensity = Number(fog.density) || 0.012;
      const dayDensity = ctrl_473.baseDensity;
      const nightDensity = Math.max(FOG_FLOOR_473, dayDensity + (want.density + have.density) * 0.5 * 0.5);
      const targetDensity = dayDensity + (nightDensity - dayDensity) * wn;
      /* the night colour first, then the day colour is what it is blended from */
      const nightFog = fromFog.lerp(toFog, w);
      fog.color.copy(scratch_473.dayFog).lerp(nightFog, wn);
      fog.density = Math.max(FOG_FLOOR_473, targetDensity);
    }
    if (!ctrl_473.hemi) findLights473(scene);
    const hemi = ctrl_473.hemi;
    if (hemi && hemi.color) {
      hemi.color.copy(scratch_473.daySky).lerp(scratchColor473(want.sky), wn * 0.9);
      if (!ctrl_473.dayHemiTaken) {
        ctrl_473.dayHemi = hemi.intensity;
        ctrl_473.dayHemiTaken = true;
      }
      hemi.intensity = ctrl_473.dayHemi * (1 - wn * 0.8);
      if (hemi.groundColor) hemi.groundColor.copy(scratch_473.dayGround).lerp(scratchColor473(want.fog), wn * 0.5);
    }
    const dir = ctrl_473.dir;
    if (dir && dir.color) {
      dir.color.copy(scratch_473.dayDir).lerp(scratchColor473(want.dir), wn * 0.75);
    }
  } catch {}

  /* the keeper's feet */
  try {
    const api = typeof window !== "undefined" ? window.__wyld : null;
    const p = api && api.player && api.player.pos;
    if (p) uniforms_473.uPlayer473.value.set(p.x, api.player.pos.y || 0, p.z);
  } catch {}

  /* the night air is ticked from here: one frame, one place */
  try {
    const air = typeof window !== "undefined" && window.__WYLD_AIR474;
    if (air && typeof air.tick === "function") air.tick(d, n, ctrl_473.target);
  } catch {}

  ctrl_473.applied = { region: ctrl_473.target, weight: +regionW.toFixed(3), night: +wn.toFixed(3), blending: ctrl_473.blending };
  return true;
}

function newColor473(c) {
  return c && c.setHex ? c : null;
}
function scratchColor473(hex) {
  return scratch_473.hex.setHex(hex);
}

/* ---------- Part C: a kin keeps the colours of its land ---------- */

const kinSets_473 = new Map(); /* preset@region -> { uniforms } */
const kinScratch_473 = { a: null, b: null, c: null };
let kinTinted_473 = 0;

/* the three scratch colours again, for the kin tint: reused every frame */
const kinCols473 = { main: null, support: null, rim: null };

export function tintKin473(presetName, region, weight) {
  const w = Math.max(0, Math.min(1, weight == null ? 0.68 : weight));
  const pal = PALETTES_473[region] || PALETTES_473[FALLBACK_473];
  const base = {
    quadruped: [0x00f0ff, 0x9d2bff, 0x1f5cff],
    winged: [0x00c8ff, 0xff2a9d, 0x3a4bff],
    water: [0x00ffaa, 0x0088ff, 0x0d4f8b],
    abyssal: [0xb829ff, 0xff6a00, 0x4b1378],
  }[presetName] || [0x00f0ff, 0x9d2bff, 0x1f5cff];
  const main = kinCols473.main.setHex(base[0]).lerp(scratchColor473(pal.moss), w);
  const support = kinCols473.support.setHex(base[1]).lerp(scratchColor473(pal.accent), w);
  const rim = kinCols473.rim.setHex(base[2]).lerp(scratchColor473(pal.vein), w);
  return { main, support, rim, region, preset: presetName, weight: w };
}

/* a whole number from a colour, for the 472 register call */
function hexSmart473(c) {
  return Math.round(Math.max(0, Math.min(1, c.r)) * 255) << 16 | Math.round(Math.max(0, Math.min(1, c.g)) * 255) << 8 | Math.round(Math.max(0, Math.min(1, c.b)) * 255);
}

/* dress one wild kin in the colours of the land it came from, through 472 */
export function seeKin473(kin, dt, battleOn, see472, presetFor472) {
  if (!uniforms_473 && !boot473(typeof window !== "undefined" ? window : null)) return false;
  /* the ground moves once per frame, whoever calls first */
  tick473(dt, null, null);
  if (!kin || !kin.alive || !see472) return false;
  const preset = presetFor472 ? presetFor472(kin) : "quadruped";
  const land = landFor473(kin);
  const key = preset + "@" + land;
  if (!kinSets_473.has(key)) {
    const tint = tintKin473(preset, land, 0.68);
    const colours = { from: preset, main: hexSmart473(tint.main), support: hexSmart473(tint.support), rim: hexSmart473(tint.rim) };
    try {
      if (typeof registerPreset472 === "function") registerPreset472(key, colours);
    } catch {}
    kinSets_473.set(key, colours);
    kinTinted_473++;
  }
  return see472(kin, dt, battleOn, key);
}

/* the region a kin carries: taken once, at first sight, and kept */
export function landFor473(kin) {
  if (!kin) return FALLBACK_473;
  if (kin.__land473) return kin.__land473;
  const r = regionFor473((kin.region || kin.biome || kin.zone || "") || ctrl_473.lastZone);
  kin.__land473 = r;
  return r;
}

export function kinSet473(preset, region) {
  const key = preset + "@" + region;
  const hit = kinSets_473.get(key);
  if (hit) return hit;
  const pal = PALETTES_473[region] || PALETTES_473[FALLBACK_473];
  const base = { quadruped: [0x00f0ff, 0x9d2bff], winged: [0x00c8ff, 0xff2a9d], water: [0x00ffaa, 0x0088ff], abyssal: [0xb829ff, 0xff6a00] }[preset] || [0x00f0ff, 0x9d2bff];
  const main = kinScratch_473.a || (kinScratch_473.a = uniforms_473.uMoss473.value.clone());
  const supp = kinScratch_473.b || (kinScratch_473.b = uniforms_473.uVein473.value.clone());
  const set = {
    key,
    main: main.setHex(base[0]).lerp(scratchColor473(pal.moss), 0.68),
    support: supp.setHex(base[1]).lerp(scratchColor473(pal.accent), 0.68),
    region,
    preset,
  };
  kinSets_473.set(key, set);
  kinTinted_473++;
  return set;
}

export function stats473() {
  return {
    groundMaterials: patched_473.size,
    meshes: meshes_473,
    scans: scanned_473,
    kinSets: kinSets_473.size,
    tier: uniforms_473 ? uniforms_473.uTier473.value : null,
    ring: uniforms_473 ? uniforms_473.uRing473.value : 0,
    range: uniforms_473 ? uniforms_473.uRange473.value : 0,
    region: ctrl_473.target,
  };
}

/* ---------- boot and the one frame step ---------- */

let lastFrame_473 = -1;

export function boot473(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w || uniforms_473) return Boolean(uniforms_473);
  const THREE = w.THREE || THREE_473IMP;
  if (!THREE || !THREE.Color) return false;
  THREE_473 = THREE;
  makeScratch473(THREE);
  kinCols473.main = new THREE.Color(0);
  kinCols473.support = new THREE.Color(0);
  kinCols473.rim = new THREE.Color(0);
  uniforms_473 = makeUniforms(THREE);
  live_473 = PALETTES_473[FALLBACK_473];
  ctrl_473.region = FALLBACK_473;
  ctrl_473.from = FALLBACK_473;
  ctrl_473.target = FALLBACK_473;
  const api = w.__wyld || null;
  applyTier473(tierRank473(tierNameOf473(api && api.quality)));
  if (api && api.scene) dressScene473(api.scene);
  started_473 = true;
  return true;
}

/* the tier can change while the game runs (437 lets it), so it is read again */
export function setTier473(name) {
  if (!uniforms_473) return null;
  return applyTier473(tierRank473(name));
}

export function tick473(dt, night, zone) {
  if (!uniforms_473 && !boot473(typeof window !== "undefined" ? window : null)) return false;
  const ms = (() => {
    try {
      return performance.now();
    } catch {
      return Date.now();
    }
  })();
  if (ms === lastFrame_473) return false;
  lastFrame_473 = ms;
  const api = typeof window !== "undefined" ? window.__wyld : null;
  const z = zone != null ? zone : (typeof window !== "undefined" && window.__WYLD_REGION) || "";
  return tickNight473(dt, night != null ? night : api && api.night, z);
}

/* the game's probe */
try {
  if (typeof window !== "undefined") {
    window.__WYLD_GROUND473 = {
      tick: tick473,
      boot: () => boot473(window),
      stats: stats473,
      region: () => ctrl_473.target,
      regionFor: regionFor473,
      palettes: PALETTES_473,
      setTier: setTier473,
      seeKin: seeKin473,
      tintKin: tintKin473,
      land: landFor473,
      dress: () => (window.__wyld && window.__wyld.scene ? dressScene473(window.__wyld.scene) : 0),
      roles: () => roleTable473(window.__wyld && window.__wyld.scene),
    };
  }
} catch {}

export default {
  PALETTES_473,
  ROLES_473,
  RING_RADIUS_473,
  RANGE_473,
  regionFor473,
  roleFor473,
  roleTable473,
  tierRank473,
  tierNameOf473,
  dressScene473,
  tick473,
  boot473,
  setTier473,
  stats473,
  landFor473,
  seeKin473,
  tintKin473,
};
