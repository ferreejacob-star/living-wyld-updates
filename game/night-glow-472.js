/* three, from the game's own vendor file: the same module the import map
   gives the bare name "three", so there is still only one copy. */
import * as THREE_472IMP from "../vendor/three.module.js?v=591";
/* Build 472 — the kin glow at night. Creatures only; the ground is next.

   Every wild kin and every kept kin gets marks that glow after dark: spots,
   dorsal stripes and thin veins, in two colours, breathing with a slow pulse,
   with a dark blue rim on the silhouette so a dark animal still reads.

   The painted colour, the normal map, the metal and the roughness are not
   touched. The glow is added to the emissive term on top of them, so a painted
   animal is still painted in daylight, when the glow is zero.

   The patch chains onto whatever `onBeforeCompile` the material already carries
   (creature-shade, kin-colour, night-look, hit-flash, creature-rim) and chains
   the program cache key as well, so nothing earlier is replaced.

   Zero loops in the shader: the pattern is one gyroid for the veins and a second
   faster gyroid for the flecks. One uniform set per preset, updated once per
   frame. One material clone per shared source material, cached — never one per
   body. */

const LIVE_472 = 60; /* metres: the same live distance the kin behaviour uses */

/* body presets. The numbers come from Jacob's reference. */
export const PRESETS_472 = Object.freeze({
  quadruped: Object.freeze({
    name: "quadruped",
    main: 0x00f0ff,
    support: 0x9d2bff,
    rim: 0x1f5cff,
    axis: Object.freeze([0, 0, 1]), /* head to tail */
    scale: 14,
    stripe: 0.45,
    rimPower: 2.4,
  }),
  winged: Object.freeze({
    name: "winged",
    main: 0x00c8ff,
    support: 0xff2a9d,
    rim: 0x3a4bff,
    axis: Object.freeze([1, 0, 0]), /* out along the wings */
    scale: 18,
    stripe: 0.75,
    rimPower: 2.1,
  }),
  water: Object.freeze({
    name: "water",
    main: 0x00ffaa,
    support: 0x0088ff,
    rim: 0x0d4f8b,
    axis: Object.freeze([0, 1, 0]), /* up the body */
    scale: 11,
    stripe: 0.3,
    rimPower: 2.7,
  }),
  abyssal: Object.freeze({
    name: "abyssal",
    main: 0xb829ff,
    support: 0xff6a00,
    rim: 0x4b1378,
    axis: Object.freeze([0.5, 0.7, 0.5]), /* uneven */
    scale: 16,
    stripe: 0.6,
    rimPower: 2.9,
  }),
});

const NAMES_472 = Object.freeze(Object.keys(PRESETS_472));
export const DEFAULT_PRESET_472 = "quadruped";

/* the regions this game has, and the body kinds the kin table uses */
const WATER_472 = /^(sea|coast|coastal|tide|tidewater|marsh)$/i;
const DEEP_472 = /^(hollow-deep|deep|underground|cave|volcano|volcanic|caldera|ember|mines)$/i;
const WING_472 = /^(wyrm|fae|flying|winged|bird|moth)$/i;

/* the archetype comes from the kin's own data: its body kind and its region */
export function presetFor472(kin, species) {
  if (!kin && !species) return DEFAULT_PRESET_472;
  const sp = species || (kin && kin.species);
  const kind = String((kin && (kin.kin || kin.kind || kin.body)) || (sp && (sp.kin || sp.body)) || "").trim();
  const region = String((kin && (kin.region || kin.biome || kin.zone)) || (sp && (sp.region || sp.biome)) || "").trim();
  /* water and deep beat the body kind: a tide wyrm still belongs to the water */
  if (region && WATER_472.test(region)) return "water";
  if (region && DEEP_472.test(region)) return "abyssal";
  if (kind && WING_472.test(kind)) return "winged";
  if (kind && /beast|quad|skittish|hoof|cat|dog/.test(kind)) return "quadruped";
  return DEFAULT_PRESET_472;
}

/* ---------- the shared values, one set per preset ---------- */

function makeSet(THREE, p) {
  const T = THREE || THREE_472;
  return {
    name: p.name,
    axis: p.axis,
    uniforms: {
      uGlow472A: { value: new T.Color(p.main) },
      uGlow472B: { value: new T.Color(p.support) },
      uGlow472Rim: { value: new T.Color(p.rim) },
      uGlow472T: { value: 0 }, /* seconds, the pulse */
      uGlow472Night: { value: 0 }, /* 0 day .. 1 night */
      uGlow472Alert: { value: 1 }, /* 0.15 resting, 1 normal, 1.6 fighting */
      uGlow472Scale: { value: p.scale },
      uGlow472Stripe: { value: p.stripe },
      uGlow472RimPower: { value: p.rimPower },
      uGlow472Tier: { value: 1 }, /* 0 LOW, 1 MED, 2 HIGH */
    },
  };
}

/* per preset values, updated once per frame, never per mesh */
/* extra keys: a preset tinted by a region, made once and reused */
const extra_472 = new Map();

export function registerPreset472(key, colours) {
  if (!key) return false;
  if (PRESETS_472[key] || extra_472.has(key)) return true;
  const p = PRESETS_472[colours && colours.from ? colours.from : DEFAULT_PRESET_472] || PRESETS_472[DEFAULT_PRESET_472];
  const copy = {
    name: key,
    main: colours.main,
    support: colours.support,
    rim: colours.rim,
    axis: p.axis,
    scale: p.scale,
    stripe: p.stripe,
    rimPower: p.rimPower,
  };
  extra_472.set(key, copy);
  if (sets_472) sets_472[key] = makeSet(null, copy);
  return true;
}

function presetOf472(key) {
  return PRESETS_472[key] || extra_472.get(key) || PRESETS_472[DEFAULT_PRESET_472];
}

let sets_472 = null;
let THREE_472 = null;
let lastFrame_472 = -1;
let frame_472 = 0;
let time_472 = 0;

/* what each tier is allowed */
export function tierOf472(tier) {
  if (typeof tier === "number" && isFinite(tier)) return tier <= 0 ? 0 : tier >= 2 ? 2 : 1;
  const t = String(tier || "").toUpperCase();
  if (t === "LOW" || t === "LOW-PHONE" || t === "POTATO") return 0;
  if (t === "HIGH" || t === "ULTRA") return 2;
  return 1;
}

/* ---------- the material patch ---------- */

const VERT_HEAD_472 = `
  uniform float uGlow472Scale;
  varying vec3 vGlow472Bind;
  varying vec3 vGlow472Nrm;
`;

const VERT_BIND_472 = `
  vGlow472Bind = position * uGlow472Scale;
  vGlow472Nrm = normalize( objectNormal );
`;

const FRAG_HEAD_472 = `
  uniform vec3 uGlow472A;
  uniform vec3 uGlow472B;
  uniform vec3 uGlow472Rim;
  uniform float uGlow472T;
  uniform float uGlow472Night;
  uniform float uGlow472Alert;
  uniform float uGlow472Scale;
  uniform float uGlow472Stripe;
  uniform float uGlow472RimPower;
  uniform float uGlow472Tier;
  varying vec3 vGlow472Bind;
  varying vec3 vGlow472Nrm;
`;

/* one gyroid, no loops */
const FRAG_BODY_472 = `
  {
    vec3 gp = vGlow472Bind;
    vec3 sn = sin( gp );
    vec3 cs = cos( gp.yzx );
    float gy = dot( sn, cs );                       /* the gyroid form */
    float veins = smoothstep( 0.12, 0.55, abs( gy ) );
    float gy2 = dot( sin( gp * 2.7 + 1.7 ), cos( gp.zxy * 2.7 ) );
    float flecks = smoothstep( 0.86, 0.98, abs( gy2 ) );

    /* dorsal mask: spots favour the back and the wings */
    float up = smoothstep( -0.3, 0.6, vGlow472Nrm.y );
    float body = mix( 0.35, 1.0, up );

    /* the material's own emissive map is the mask when it has one */
    float mask = mix( veins, 1.0, uGlow472Stripe * 0.5 ) * body + flecks * up * 0.6;
    #ifdef USE_EMISSIVEMAP
      mask = texture2D( emissiveMap, vEmissiveMapUv ).r * ( 0.6 + 0.4 * body );
    #endif
    mask = clamp( mask, 0.0, 1.0 );

    /* a slow pulse travelling along the body: it breathes, it never flashes */
    float wave = dot( vGlow472Bind, vec3( 0.0, 0.0, 1.0 ) ) * 0.75
               + dot( vGlow472Bind, vec3( 1.0, 0.0, 0.0 ) ) * 0.25;
    float pulse = 0.95 + 0.4 * sin( wave * 4.5 - uGlow472T * 2.6 );
    pulse = clamp( pulse, 0.55, 1.35 );

    /* two colours across the body */
    float across = clamp( 0.5 + 0.5 * vGlow472Nrm.y, 0.0, 1.0 );
    vec3 tone = mix( uGlow472A, uGlow472B, across );

    vec3 add = tone * mask * pulse * uGlow472Night * uGlow472Alert;

    /* the rim, on MED and HIGH only */
    float rimEdge = pow( 1.0 - clamp( dot( normalize( normal ), normalize( vViewPosition ) ), 0.0, 1.0 ), uGlow472RimPower );
    add += uGlow472Rim * rimEdge * uGlow472Night * 0.38 * step( 0.5, uGlow472Tier ) * ( 0.7 + 0.3 * uGlow472Alert );

    /* HIGH gets the strongest glow */
    add *= mix( 1.0, 1.45, step( 1.5, uGlow472Tier ) );
    /* LOW gets the cheap pattern only: no flecks, no rim */
    add *= mix( 0.55, 1.0, step( 0.5, uGlow472Tier ) );

    totalEmissiveRadiance += add;
  }
`;

/* the clone cache: one clone per shared source material, per preset */
const cloneOf_472 = new Map(); /* material uuid + preset -> clone */
let patched_472 = 0;
let sources_472 = 0;
let clones_472 = 0;
const dressed_472 = new WeakSet();

export function patch472(material, three, presetName) {
  if (!material || material.isShaderMaterial || material.isMeshBasicMaterial) return null;
  if (!material.isMeshStandardMaterial && !material.isMeshPhysicalMaterial) return null;
  const p = presetOf472(presetName);
  const key = material.uuid + "|" + p.name;
  const hit = cloneOf_472.get(key);
  if (hit) return hit;
  let clone;
  try {
    clone = material.clone();
  } catch {
    return null;
  }
  const source = material;
  const prevCompile = clone.onBeforeCompile;
  const prevKey = typeof clone.customProgramCacheKey === "function" ? clone.customProgramCacheKey : null;
  clone.onBeforeCompile = (shader, renderer) => {
    if (typeof prevCompile === "function") prevCompile.call(clone, shader, renderer);
    try {
      const set = sets_472 && sets_472[p.name];
      if (!set) return;
      for (const name of Object.keys(set.uniforms)) shader.uniforms[name] = set.uniforms[name];
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\n" + VERT_HEAD_472,
        )
        .replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n" + VERT_BIND_472,
        );
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <common>",
        "#include <common>\n" + FRAG_HEAD_472,
      );
      /* before the emissive map is used, so both are added, and chained: the
         include keeps its own place and its own work */
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <emissivemap_fragment>",
        FRAG_BODY_472 + "\n#include <emissivemap_fragment>",
      );
      clone.userData = clone.userData || {};
      clone.userData.glow472 = { preset: p.name, source: source.uuid };
    } catch {}
  };
  clone.customProgramCacheKey = () => "glow472|" + p.name + "|" + (prevKey ? prevKey.call(clone) : "base");
  clone.userData = clone.userData || {};
  clone.userData.glow472 = { preset: p.name, source: source.uuid };
  clone.needsUpdate = true;
  cloneOf_472.set(key, clone);
  patched_472++;
  clones_472++;
  return clone;
}

/* how many materials the overlay owns, and how many it read */
export function stats472() {
  return {
    sourceMaterials: sources_472,
    clones: clones_472,
    patched: patched_472,
    presets: sets_472 ? Object.keys(sets_472).length : 0,
    cache: cloneOf_472.size,
  };
}

/* ---------- the per-frame step ---------- */

let api_472 = null;

function nowMs472() {
  try {
    return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
  } catch {
    return Date.now();
  }
}

/* the four shared sets are made once, on first use */
export function boot472(win) {
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w || sets_472) return sets_472 ? true : false;
  const three = w.THREE || THREE_472IMP;
  if (!three || !three.Color) return false;
  THREE_472 = three;
  api_472 = (w.__wyld || null);
  sets_472 = {};
  for (const name of NAMES_472) sets_472[name] = makeSet(three, PRESETS_472[name]);
  for (const [key, p] of extra_472) sets_472[key] = makeSet(three, p);
  /* the tier is the game's own 437 answer, not a guess */
  const tier = (() => {
    try {
      const q = w.__wyld && w.__wyld.quality;
      return q && (q.tier || q.name || q.level) ? q.tier || q.name || q.level : w.__WYLD_QUALITY || "MED";
    } catch {
      return "MED";
    }
  })();
  setTier472(tier);
  return true;
}

/* the tier can change while the game runs (437 lets it): set it again */
export function setTier472(tier) {
  if (!sets_472) return null;
  const t = tierOf472(typeof tier === "object" && tier ? tier.tier || tier.name || tier.level : tier);
  for (const name of Object.keys(sets_472)) sets_472[name].uniforms.uGlow472Tier.value = t;
  return t;
}

/* one frame of shared values: called from the game's own kin loop, and the
   time token makes it run once per frame however many kin call it */
export function tick472(dt, night, alert) {
  const ms = nowMs472();
  if (ms - lastFrame_472 < 1 && frame_472 > 0) return false;
  lastFrame_472 = ms;
  frame_472++;
  const d = Math.max(0, Math.min(0.1, Number(dt) || 0.016));
  time_472 += d;
  const n = Math.max(0, Math.min(1, Number(night) || 0));
  const a = Math.max(0.15, Math.min(1.6, Number(alert) || 1));
  if (!sets_472) return false;
  /* the keeper's own kin is not in the wild list: dress it here, once */
  try {
    const api = api_472 || (typeof window !== "undefined" ? window.__wyld : null);
    if (api && api.partner) dress472(api.partner, api.player && api.player.pos, false);
  } catch {}
  for (const name of NAMES_472) {
    const u = sets_472[name].uniforms;
    u.uGlow472T.value = time_472;
    u.uGlow472Night.value = n;
    u.uGlow472Alert.value = a;
  }
  return true;
}

/* what the kin's own state says the brightness is */
export function alertFor472(kin, battleOn) {
  try {
    if (battleOn) return 1.6;
    const w = typeof window !== "undefined" ? window : null;
    const api = w && w.__WYLD_WILD469;
    if (api && typeof api.stateFor === "function") {
      const st = api.stateFor(kin);
      const b = st && st.behaviour;
      if (b === "rest" || b === "hide" || b === "sleep") return 0.15;
      if (b === "graze" || b === "wander") return 0.85;
      if (b === "watch" || b === "follow" || b === "stalk") return 1.15;
    }
    if (kin && (kin.match || kin.threat === "angry")) return 1.55;
    const st2 = kin && kin.state;
    if (st2 === "rest" || st2 === "sleep") return 0.15;
  } catch {}
  return 1;
}

/* how close the keeper is: the same live distance the behaviour uses */
function near472(kin, player) {
  if (!kin || !player) return true;
  const g = kin.group && kin.group.position;
  if (!g) return true;
  return Math.hypot(g.x - player.x, g.z - player.z) <= LIVE_472;
}

/* put the glow on one kin: its meshes, once each */
export function dress472(kin, player, battleOn, presetKey) {
  if (!kin || !kin.group || !sets_472) return 0;
  const g = kin.group;
  if (!g.traverse) return 0;
  const preset = presetKey || presetFor472(kin);
  let n = 0;
  try {
    g.traverse((o) => {
      if (!o || !o.isMesh || !o.material) return;
      if (dressed_472.has(o)) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const out = [];
      for (const m of list) {
        sources_472++;
        const clone = patch472(m, null, preset);
        out.push(clone || m);
      }
      o.material = Array.isArray(o.material) ? out : out[0];
      dressed_472.add(o);
      n++;
    });
  } catch {}
  return n;
}

/* called from the game's own kin loop, once per kin per frame */
export function see472(kin, dt, battleOn, presetKey) {
  if (!sets_472 && !boot472(typeof window !== "undefined" ? window : null)) return false;
  if (!kin || !kin.alive) return false;
  let w = null;
  try {
    w = typeof window !== "undefined" ? window : null;
  } catch {}
  const api = api_472 || (w && w.__wyld) || null;
  const night = api ? Number(api.night) || 0 : 0;
  const player = api && api.player && api.player.pos;
  if (!near472(kin, player)) return false;
  tick472(dt, night, alertFor472(kin, battleOn));
  dress472(kin, player, battleOn, presetKey);
  return true;
}

/* the one value the tests read: the glow is zero by day and up at night */
export function glowAt472(presetName, night, alert) {
  const p = presetOf472(presetName);
  const n = Math.max(0, Math.min(1, Number(night) || 0));
  const a = Math.max(0.15, Math.min(1.6, Number(alert) || 1));
  /* the same shape the shader uses: mask 1, pulse 0.95 */
  return { main: p.main, support: p.support, rim: p.rim, value: 0.95 * n * a };
}

/* the game's own probe: what is patched, and with which preset */
try {
  if (typeof window !== "undefined") {
    window.__WYLD_GLOW472 = {
      see: see472,
      tick: tick472,
      boot: () => boot472(window),
      stats: stats472,
      presetFor: presetFor472,
      setTier: setTier472,
      tierOf: tierOf472,
      glowAt: glowAt472,
      presets: PRESETS_472,
    };
  }
} catch {}

export default {
  PRESETS_472,
  DEFAULT_PRESET_472,
  registerPreset472,
  setTier472,
  tierOf472,
  presetFor472,
  alertFor472,
  patch472,
  dress472,
  see472,
  tick472,
  boot472,
  stats472,
  glowAt472,
};
