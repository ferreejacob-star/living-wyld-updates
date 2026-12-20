/* Build 583 — one performance pipeline for Living Wyld.
   ?pipeline=0 does nothing at all: the build 582 behaviour is kept.

   One call, createPerformancePipeline(), makes and connects:
     SelfHealingQualityDirector, QualityHudPill, ViewFrustumCellStreamer,
     InstancedContactShadowPool, VFXDistanceFader,
     StaticPropLODSimplifier and InstancedPropBatcher.

   Jacob's art floor: the tier ladder never lowers pixel ratio or resolution,
   never removes normal maps, colour maps, the grade, additive halos, mesh light
   shafts, blob shadows, or the 2048 atlas. It sheds draw distance / fog, shadow
   update rate, then non-essential particles and instanced density.
*/
import * as THREE from "three";
import { SimplifyModifier } from "../vendor/addons/modifiers/SimplifyModifier.js?v=583";

const Q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
export const PIPELINE_ON = Q.get("pipeline") !== "0";
export const GRAPHICS_KEY = "wyld.graphics";

const TIER_ORDER = ["ULTRA", "HIGH", "MEDIUM", "LOW", "SURVIVAL"];
const TIERS = {
  ULTRA: {
    name: "ULTRA", gameMode: "ultra", gameTier: 3, rank: 0,
    draw: 1, fog: 1, shadowEvery: 1, particles: 1, density: 1, radius: 3,
    realShadow: true, bloom: true, maxVfx: 150,
  },
  HIGH: {
    name: "HIGH", gameMode: "high", gameTier: 2, rank: 1,
    draw: 0.90, fog: 0.92, shadowEvery: 1, particles: 1, density: 1, radius: 2,
    realShadow: true, bloom: true, maxVfx: 125,
  },
  MEDIUM: {
    name: "MEDIUM", gameMode: "medium", gameTier: 1, rank: 2,
    draw: 0.80, fog: 0.84, shadowEvery: 2, particles: 0.80, density: 0.85, radius: 2,
    realShadow: false, bloom: false, maxVfx: 100,
  },
  LOW: {
    name: "LOW", gameMode: "smooth", gameTier: 0, rank: 3,
    draw: 0.65, fog: 0.70, shadowEvery: 3, particles: 0.55, density: 0.65, radius: 1,
    realShadow: false, bloom: false, maxVfx: 78,
  },
  SURVIVAL: {
    name: "SURVIVAL", gameMode: "smooth", gameTier: 0, rank: 4,
    draw: 0.50, fog: 0.56, shadowEvery: 5, particles: 0.30, density: 0.45, radius: 1,
    realShadow: false, bloom: false, maxVfx: 58,
  },
};
const BUDGET = { fps60: 48, fps30: 25, drawCalls: 85, up60: 55, up30: 28, upMs: 12000, downMs: 1500, lockMs: 30000 };
const CELL = 48;
const BUBBLE = 26 + CELL / 2; /* 50 m: always on around the keeper */

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const round2 = (v) => Math.round(v * 100) / 100;
const nowMs = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function modeToTier(mode) {
  const m = String(mode || "").toLowerCase();
  if (m === "ultra") return "ULTRA";
  if (m === "high") return "HIGH";
  if (m === "medium" || m === "med") return "MEDIUM";
  if (m === "smooth") return "LOW";
  if (m === "low") return "LOW";
  return "MEDIUM";
}
function tierFromGame(a) {
  try {
    const q = a && a.quality;
    if (!q) return "MEDIUM";
    const m = String(q.mode || "").toLowerCase();
    if (TIER_ORDER.includes(String(q.tierName || "").toUpperCase())) return String(q.tierName).toUpperCase();
    if (m) return modeToTier(m);
    if (q.tier >= 3) return "ULTRA";
    if (q.tier >= 2) return "HIGH";
    if (q.tier >= 1) return "MEDIUM";
    return "LOW";
  } catch { return "MEDIUM"; }
}
function urlTierWord() {
  const w = String(Q.get("tier") || "").toLowerCase();
  if (["ultra", "high", "med", "medium", "low", "smooth"].includes(w)) return w === "med" ? "medium" : w;
  return "";
}

/* ---------- saved preferences: the SAME key the game has used since 432 ---------- */

function readPrefs() {
  let raw = null;
  try { raw = localStorage.getItem(GRAPHICS_KEY); } catch {}
  if (!raw) return null;
  const s = String(raw).trim();
  if (s.charAt(0) === "{") {
    try {
      const o = JSON.parse(s);
      if (!o || typeof o !== "object") return null;
      const tier = TIER_ORDER.includes(String(o.tier || "").toUpperCase()) ? String(o.tier).toUpperCase() : modeToTier(o.mode);
      const fps = Number(o.fps) === 30 ? 30 : 60;
      return { tier, mode: String(o.mode || TIERS[tier].gameMode), fps, auto: o.auto !== false, raw: s };
    } catch { return null; }
  }
  return { tier: modeToTier(s), mode: s, fps: 60, auto: true, raw: s };
}
function writePrefs(p) {
  const def = TIERS[p.tier];
  const rec = { v: 583, mode: def.gameMode, tier: def.name, fps: p.pacerFps === 30 ? 30 : 60, auto: !!p.autoMode, at: Date.now() };
  try { localStorage.setItem(GRAPHICS_KEY, JSON.stringify(rec)); } catch {}
  return rec;
}

/* ====================================================================== */
/* 1. SelfHealingQualityDirector                                          */
/* ====================================================================== */

class SelfHealingQualityDirector {
  constructor(ctx) {
    this.ctx = ctx;
    this.enabled = true;
    this.active = false;
    this.tier = "MEDIUM";
    this.baseTier = "MEDIUM";
    this.autoMode = true;
    this.drsEnabled = false;
    this.drsScale = 1;
    this.pacerFps = 60;
    this.paused = true;
    this.loading = true;
    this.contextLost = false;
    this.lastChangeAt = 0;
    this.lastDownAt = 0;
    this.lastUpAt = 0;
    this.downgrades = [];
    this.ceilingLocked = null;
    this.ceiling = "ULTRA";
    this.goodSince = 0;
    this.frames = 0;
    this._win1 = { t: 0, n: 0, fps: 0 };
    this._win3 = { t: 0, n: 0, fps: 0, start: 0, frames: 0 };
    this._fps3 = 0;
    this._fps1 = 0;
    this._peakTextures = 0;
    this._peakGeometries = 0;
    this._peakDrawCalls = 0;
    this._peakTriangles = 0;
    this._shadowFrame = 0;
    this._lastReport = 0;
    this._lastAuto = 0;
    this._lastLock = 0;
    this._lastPrefs = 0;
    this._tierApplyCount = 0;
    this._wasLoading = true;
    this.telemetry = { fps1: 0, fps3: 0, drawCalls: 0, triangles: 0, textures: 0, geometries: 0 };
    this.baseline = null;
    this._captureBaseline();
    this._bindContext();
  }

  _captureBaseline() {
    const { renderer, scene, camera, composer, sunLight } = this.ctx;
    const size = renderer.getSize(new THREE.Vector2());
    const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
    const tex = this._artCounts();
    this.baseline = {
      pixelRatio: renderer.getPixelRatio(),
      width: size.x, height: size.y,
      bufferWidth: buffer.x, bufferHeight: buffer.y,
      cameraFar: camera.far,
      fogNear: scene.fog ? scene.fog.near : null,
      fogFar: scene.fog ? scene.fog.far : null,
      realShadow: !!(sunLight && sunLight.castShadow),
      shadowMapEnabled: !!renderer.shadowMap.enabled,
      bloom: !!(this.ctx.bloomPass && this.ctx.bloomPass.enabled),
      textures: tex.textures, textures2048: tex.textures2048, normalMaps: tex.normalMaps, colourMaps: tex.colourMaps,
      additiveHalos: tex.additiveHalos, lightShafts: tex.lightShafts,
      grade: !!(this.ctx.gradePass && this.ctx.gradePass.enabled !== false),
    };
    this._peakTextures = renderer.info.memory.textures || 0;
    this._peakGeometries = renderer.info.memory.geometries || 0;
  }

  _artCounts() {
    const scene = this.ctx.scene;
    const texs = new Map();
    let normalMaps = 0, colourMaps = 0, additiveHalos = 0, lightShafts = 0, textures2048 = 0;
    const seen = new Set();
    try {
      scene.traverse((o) => {
        try {
          if (!o) return;
          const name = String(o.name || "").toLowerCase();
          if (/halo/.test(name)) additiveHalos++;
          if (/shaft|light-shaft|godray/.test(name)) lightShafts++;
          const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
          for (const m of mats) {
            if (!m || seen.has(m.uuid)) continue;
            seen.add(m.uuid);
            if (m.map) { colourMaps++; texs.set(m.map.uuid, m.map); }
            if (m.normalMap) { normalMaps++; texs.set(m.normalMap.uuid, m.normalMap); }
            if (m.emissiveMap) texs.set(m.emissiveMap.uuid, m.emissiveMap);
            if (m.roughnessMap) texs.set(m.roughnessMap.uuid, m.roughnessMap);
            if (m.blending === THREE.AdditiveBlending) additiveHalos++;
          }
        } catch (e) { this._artErr = String(e && e.message || e); }
      });
      for (const t of texs.values()) {
        const w = t && t.image && (t.image.width || t.image.videoWidth || 0);
        const h = t && t.image && (t.image.height || t.image.videoHeight || 0);
        if (Math.max(w || 0, h || 0) >= 2048) textures2048++;
      }
    } catch {}
    return { textures: texs.size, textures2048, normalMaps, colourMaps, additiveHalos, lightShafts };
  }

  _bindContext() {
    const canvas = this.ctx.renderer && this.ctx.renderer.domElement;
    try {
      canvas.addEventListener("webglcontextlost", (e) => {
        this.contextLost = true;
        this.paused = true;
        this._applyTier("SURVIVAL", "context lost fallback", { record: false });
      }, false);
      canvas.addEventListener("webglcontextrestored", () => {
        this.contextLost = false;
        this.paused = false;
        this._applyTier(this._restoreTier || this.tier, "context restored", { record: false });
      }, false);
    } catch {}
  }

  _isLoading() {
    try {
      if (!window.__WYLD_WORLD_READY) return true;
      const a = window.__wyld;
      const ph = a && a.phase;
      if (!ph) return true;
      return !(ph === "explore" || ph === "battle" || ph === "battleOn");
    } catch { return true; }
  }

  _below() {
    if (this.pacerFps === 30) return this._fps1 > 0 && this._fps1 < BUDGET.fps30;
    return this._fps1 > 0 && this._fps1 < BUDGET.fps60;
  }
  _overBudget() {
    const calls = this.ctx.renderer.info.render.calls || 0;
    return calls > BUDGET.drawCalls;
  }
  _atTarget() {
    if (this.pacerFps === 30) return this._fps1 >= BUDGET.up30;
    return this._fps1 >= BUDGET.up60;
  }

  _tierDef(name) { return TIERS[name] || TIERS.MEDIUM; }

  _rebase() {
    /* the game changes resolution and draw distance while it boots: take the real
       play-time values as the fixed baseline before any tier decision is made */
    try {
      const { renderer, camera, scene, sunLight } = this.ctx;
      const size = renderer.getSize(new THREE.Vector2());
      const buffer = renderer.getDrawingBufferSize(new THREE.Vector2());
      this.baseline.pixelRatio = renderer.getPixelRatio();
      this.baseline.width = size.x; this.baseline.height = size.y;
      this.baseline.bufferWidth = buffer.x; this.baseline.bufferHeight = buffer.y;
      if (camera) this.baseline.cameraFar = camera.far;
      if (scene && scene.fog) { this.baseline.fogNear = scene.fog.near; this.baseline.fogFar = scene.fog.far; }
      this.baseline.realShadow = !!(sunLight && sunLight.castShadow);
      this.baseline.shadowMapEnabled = !!renderer.shadowMap.enabled;
      this.baseline.bloom = !!(this.ctx.bloomPass && this.ctx.bloomPass.enabled);
      const arts = this._artCounts();
      if (arts.normalMaps > 0) this.baseline.normalMaps = arts.normalMaps;
      if (arts.colourMaps > 0) this.baseline.colourMaps = arts.colourMaps;
      if (arts.textures2048 > 0) this.baseline.textures2048 = arts.textures2048;
      if (arts.additiveHalos > 0) this.baseline.additiveHalos = arts.additiveHalos;
      if (arts.lightShafts > 0) this.baseline.lightShafts = arts.lightShafts;
      this._peakTextures = Math.max(this._peakTextures, renderer.info.memory.textures || 0);
      this._peakGeometries = Math.max(this._peakGeometries, renderer.info.memory.geometries || 0);
      this._applyTier(this.tier, "rebase at play", { record: false });
    } catch {}
  }

  _applyTier(name, why, opts = {}) {
    const prev = this.tier;
    const def = this._tierDef(name);
    this.tier = def.name;
    this._tierApplyCount++;
    const { scene, camera, renderer, sunLight } = this.ctx;
    const base = this.baseline;
    if (!base) return;

    /* 1. draw distance, camera far and fog */
    try {
      if (camera) {
        camera.far = base.cameraFar * def.draw;
        camera.updateProjectionMatrix();
      }
      if (scene && scene.fog) {
        if (base.fogNear != null) scene.fog.near = base.fogNear * (0.9 + 0.1 * def.draw);
        if (base.fogFar != null) scene.fog.far = base.fogFar * def.fog;
      }
    } catch {}

    /* 2. shadow update rate; real shadows High-only, blobs stay every tier */
    try {
      if (sunLight) sunLight.castShadow = !!def.realShadow;
      if (renderer && renderer.shadowMap) {
        renderer.shadowMap.enabled = !!def.realShadow;
        renderer.shadowMap.autoUpdate = def.shadowEvery === 1;
        renderer.shadowMap.needsUpdate = true;
      }
      this._shadowFrame = 0;
    } catch {}
    try {
      if (this.ctx.bloomPass) this.ctx.bloomPass.enabled = !!def.bloom;
      if (this.ctx.renderCtx && this.ctx.renderCtx.bloom && this.ctx.renderCtx.bloom.enabled != null) this.ctx.renderCtx.bloom.enabled = !!def.bloom;
    } catch {}

    /* 3. non-essential particles and instanced density (flora, motes, spores) */
    this.ctx.density.apply(def);

    /* resolution is fixed: no tier change may lower it */
    this._lockResolution(true);

    if (!opts.record) return;
    this.lastChangeAt = nowMs();
    if (opts.down) this.lastDownAt = this.lastChangeAt;
    try { window.__WYLD_TIERCHANGE && window.__WYLD_TIERCHANGE(def.gameTier); } catch {}
    void prev;
    void why;
  }

  _lockResolution(force) {
    if (this.drsEnabled) return true;
    const { renderer, composer } = this.ctx;
    const base = this.baseline;
    if (!base || !renderer) return true;
    const size = renderer.getSize(new THREE.Vector2());
    const pr = renderer.getPixelRatio();
    const changed = Math.abs(pr - base.pixelRatio) > 0.0001;
    if (!force && !changed) return true;
    try {
      if (changed) renderer.setPixelRatio(base.pixelRatio);
      if (Math.abs(size.x - base.width) > 0.5 || Math.abs(size.y - base.height) > 0.5) {
        /* keep the current CSS size; the pixel ratio stays the baseline */
        renderer.setSize(size.x, size.y, false);
      }
      if (composer && typeof composer.setPixelRatio === "function") composer.setPixelRatio(base.pixelRatio);
    } catch {}
    return true;
  }

  applyStoredOrUrlTier() {
    const url = urlTierWord();
    if (url && url !== "auto") {
      this.baseTier = modeToTier(url);
      return this.baseTier;
    }
    const p = readPrefs();
    if (p && TIER_ORDER.includes(p.tier)) return p.tier;
    return tierFromGame(this.ctx.api);
  }

  start() {
    if (this.active) return;
    this.active = true;
    this.tier = "MEDIUM";
    const prefs = readPrefs();
    const url = urlTierWord();
    this.pacerFps = prefs && prefs.fps === 30 && !url ? 30 : 60;
    this.autoMode = !(prefs && prefs.auto === false && !url);
    this.baseTier = this.applyStoredOrUrlTier();
    this.tier = url && url !== "auto" ? modeToTier(url) : (prefs && TIER_ORDER.includes(prefs.tier) ? prefs.tier : tierFromGame(this.ctx.api));
    this.ceiling = this.baseTier;
    this.loading = true;
    this.paused = true;
    this._applyTier(this.tier, "boot");
    try {
      const a = this.ctx.api;
      if (a && typeof a.setFpsCap === "function") a.setFpsCap(this.pacerFps);
      if (a && a.quality) a.quality.autoScale = 1;
    } catch {}
    writePrefs(this);
  }

  forceTier(name, opts = {}) {
    const key = String(name || "").toUpperCase();
    if (!TIER_ORDER.includes(key)) return { ok: false, why: "unknown tier", tier: this.tier };
    /* manual lock stays inside the art floor: never goes to a tier that is already below it */
    this._restoreTier = key;
    this.tier = key;
    this.autoMode = false;
    this.ceiling = key;
    this.ceilingLocked = key;
    this.goodSince = 0;
    this._applyTier(key, "manual force", { record: true });
    writePrefs(this);
    return { ok: true, tier: key, pixelRatio: this.ctx.renderer.getPixelRatio(), floor: this.floorCheck() };
  }

  setAutoMode(on) {
    this.autoMode = !!on;
    if (this.autoMode) {
      this.ceilingLocked = null;
      this.baseTier = "ULTRA";
      this.ceiling = "ULTRA";
      this.goodSince = nowMs();
    }
    this.lastChangeAt = nowMs();
    writePrefs(this);
    return this.autoMode;
  }

  setPacer(fps) {
    const n = Number(fps) === 30 ? 30 : 60;
    this.pacerFps = n;
    try { const a = this.ctx.api; if (a && typeof a.setFpsCap === "function") a.setFpsCap(n); } catch {}
    writePrefs(this);
    return n;
  }

  setDrsEnabled(on) {
    this.drsEnabled = !!on;
    if (!this.drsEnabled) {
      this.drsScale = 1;
      const { renderer } = this.ctx;
      try {
        renderer.setPixelRatio(this.baseline.pixelRatio);
        const s = renderer.getSize(new THREE.Vector2());
        renderer.setSize(s.x, s.y, false);
        if (this.ctx.composer && typeof this.ctx.composer.setPixelRatio === "function") this.ctx.composer.setPixelRatio(this.baseline.pixelRatio);
      } catch {}
    }
    return this.drsEnabled;
  }

  _resetFpsWindows(t) {
    this._win1 = { t, n: 0, fps: 0 };
    this._win3 = { t, n: 0, fps: 0 };
  }

  tick(t) {
    if (!this.active) return;
    const dt = this._lastT == null ? 0 : Math.max(0, t - this._lastT);
    this._lastT = t;
    this.frames++;

    const loading = this._isLoading();
    const __wasLoading = this._wasLoading;
    this._wasLoading = loading;
    this.loading = loading;
    this.paused = loading || this.contextLost || (typeof document !== "undefined" && document.hidden);
    if (__wasLoading && !loading) this._rebase();
    const { renderer } = this.ctx;
    const calls = renderer.info.render.calls || 0;
    const tris = renderer.info.render.triangles || 0;
    const textures = renderer.info.memory.textures || 0;
    const geometries = renderer.info.memory.geometries || 0;
    this.telemetry.drawCalls = calls;
    this.telemetry.triangles = tris;
    this.telemetry.textures = textures;
    this.telemetry.geometries = geometries;
    if (textures > this._peakTextures) this._peakTextures = textures;
    if (geometries > this._peakGeometries) this._peakGeometries = geometries;
    if (calls > this._peakDrawCalls) this._peakDrawCalls = calls;
    if (tris > this._peakTriangles) this._peakTriangles = tris;

    if (this.paused) {
      /* loading-state pause: no FPS samples, no tier moves */
      this._resetFpsWindows(t);
      return;
    }
    if (!this._win1.t) this._resetFpsWindows(t);
    this._win1.n++;
    this._win3.n++;
    const w1 = t - this._win1.t;
    if (w1 >= 1000) {
      this._fps1 = Math.round((this._win1.n / (w1 / 1000)) * 10) / 10;
      this.telemetry.fps1 = this._fps1;
      this._win1.t = t; this._win1.n = 0;
    }
    const w3 = t - this._win3.t;
    if (w3 >= 3000) {
      this._fps3 = Math.round((this._win3.n / (w3 / 1000)) * 10) / 10;
      this.telemetry.fps3 = this._fps3;
      this._win3.t = t; this._win3.n = 0;
    }

    /* shadow update cadence */
    const def = this._tierDef(this.tier);
    if (def.realShadow && def.shadowEvery > 1) {
      this._shadowFrame++;
      if (this._shadowFrame % def.shadowEvery === 0) {
        try { renderer.shadowMap.needsUpdate = true; } catch {}
      }
    }

    if (t - (this._lastEnforce || 0) > 350) { this._lastEnforce = t; this._enforceTier(); }

    /* fixed resolution guard (unless DRS is switched on by hand) */
    if (!this.drsEnabled) {
      if (t - this._lastLock > 250) {
        this._lastLock = t;
        this._lockResolution(false);
        try { const a = this.ctx.api; if (a && a.quality && a.quality.autoScale !== 1) a.quality.autoScale = 1; } catch {}
      }
    } else {
      this._tickDrs(t, dt);
    }

    /* self-healing decision */
    if (this.autoMode && t - this._lastAuto > 500) {
      this._lastAuto = t;
      this._autoDecide(t);
    }
    /* keep the saved key coherent with the current choice */
    if (t - this._lastPrefs > 5000) { this._lastPrefs = t; writePrefs(this); }
  }

  _enforceTier() {
    try {
      const def = this._tierDef(this.tier);
      const { camera, scene, renderer, sunLight } = this.ctx;
      const base = this.baseline;
      if (!base) return;
      if (camera) {
        const wantFar = base.cameraFar * def.draw;
        if (Math.abs(camera.far - wantFar) > 0.01) { camera.far = wantFar; camera.updateProjectionMatrix(); }
      }
      if (scene && scene.fog) {
        if (base.fogNear != null) { const n = base.fogNear * (0.9 + 0.1 * def.draw); if (Math.abs(scene.fog.near - n) > 0.01) scene.fog.near = n; }
        if (base.fogFar != null) { const f = base.fogFar * def.fog; if (Math.abs(scene.fog.far - f) > 0.01) scene.fog.far = f; }
      }
      if (sunLight && !!sunLight.castShadow !== !!def.realShadow) sunLight.castShadow = !!def.realShadow;
      if (renderer && renderer.shadowMap) {
        if (renderer.shadowMap.enabled !== !!def.realShadow) renderer.shadowMap.enabled = !!def.realShadow;
        const auto = def.shadowEvery === 1;
        if (renderer.shadowMap.autoUpdate !== auto) renderer.shadowMap.autoUpdate = auto;
      }
      if (this.ctx.bloomPass && this.ctx.bloomPass.enabled !== !!def.bloom) this.ctx.bloomPass.enabled = !!def.bloom;
      this.ctx.density.apply(def);
    } catch {}
  }

  _tickDrs(t, dt) {
    if (!this.drsEnabled || !this.autoMode) return;
    const bad = this._below() || this._overBudget();
    const { renderer, composer } = this.ctx;
    const base = this.baseline;
    if (bad && this._fps3 > 0) {
      this.drsScale = Math.max(0.7, this.drsScale - 0.05);
    } else if (!bad && this._fps3 >= (this.pacerFps === 30 ? BUDGET.up30 : BUDGET.up60)) {
      this.drsScale = Math.min(1, this.drsScale + 0.02);
    }
    const pr = Math.max(0.5, base.pixelRatio * this.drsScale);
    try {
      if (Math.abs(renderer.getPixelRatio() - pr) > 0.005) {
        renderer.setPixelRatio(pr);
        const s = renderer.getSize(new THREE.Vector2());
        renderer.setSize(s.x, s.y, false);
        if (composer && typeof composer.setPixelRatio === "function") composer.setPixelRatio(pr);
      }
    } catch {}
  }

  _autoDecide(t) {
    const idx = TIER_ORDER.indexOf(this.tier);
    const down = this._below() || this._overBudget();
    const def = this._tierDef(this.tier);

    if (down) {
      this.goodSince = 0;
      if (idx < TIER_ORDER.length - 1 && t - this.lastChangeAt >= BUDGET.downMs) {
        this.downgrades = this.downgrades.filter((d) => t - d < BUDGET.lockMs);
        this.downgrades.push(t);
        const next = TIER_ORDER[idx + 1];
        this._restoreTier = next;
        this.ceilingLocked = next;
        this._applyTier(next, down ? "fps below target" : "draw calls over budget", { record: true, down: true });
        if (this.downgrades.length >= 2) this.ceilingLocked = next;
      }
      void def;
      return;
    }
    if (this._atTarget()) {
      if (!this.goodSince) this.goodSince = t;
      if (idx > 0 && t - this.goodSince >= BUDGET.upMs && t - this.lastChangeAt >= BUDGET.upMs) {
        const upName = TIER_ORDER[idx - 1];
        const ceilingIdx = TIER_ORDER.indexOf(this.ceilingLocked || this.ceiling || "ULTRA");
        const upIdx = TIER_ORDER.indexOf(upName);
        if (!this.ceilingLocked || upIdx >= ceilingIdx) {
          this._restoreTier = upName;
          this._applyTier(upName, "at target for 12 s", { record: true });
          this.goodSince = t;
        }
      }
    } else {
      this.goodSince = 0;
    }
  }

  floorCheck() {
    const { renderer, composer, gradePass } = this.ctx;
    const base = this.baseline;
    const size = renderer.getSize(new THREE.Vector2());
    const pr = renderer.getPixelRatio();
    const arts = this._artCounts();
    const shadow = this.ctx.shadows ? this.ctx.shadows.stats() : null;
    const pix = Math.abs(pr - base.pixelRatio) <= 0.0001;
    const res = Math.abs(size.x - base.width) <= 0.5 && Math.abs(size.y - base.height) <= 0.5;
    const maps = arts.normalMaps >= base.normalMaps && arts.colourMaps >= base.colourMaps;
    const grade = !gradePass || gradePass.enabled !== false;
    const atlas = arts.textures2048 >= base.textures2048;
    const blobs = !!(shadow && (shadow.present || shadow.count > 0));
    return {
      pixelRatioKept: pix, resolutionKept: res, mapsKept: maps, gradeKept: grade, atlasKept: atlas,
      blobShadowsKept: blobs,
      pixelRatio: round2(pr), baselinePixelRatio: base.pixelRatio,
      width: Math.round(size.x), height: Math.round(size.y),
      normalMaps: arts.normalMaps, baselineNormalMaps: base.normalMaps,
      colourMaps: arts.colourMaps, baselineColourMaps: base.colourMaps,
      textures2048: arts.textures2048, baselineTextures2048: base.textures2048,
      additiveHalos: arts.additiveHalos, baselineAdditiveHalos: base.additiveHalos,
      lightShafts: arts.lightShafts, baselineLightShafts: base.lightShafts,
      blobShadows: shadow ? shadow.count : 0,
      artError: this._artErr || null,
      ok: pix && res && maps && grade && atlas && blobs,
    };
  }

  getReport() {
    const { renderer } = this.ctx;
    const def = this._tierDef(this.tier);
    return {
      enabled: this.enabled,
      active: this.active,
      tier: this.tier,
      tierIndex: TIER_ORDER.indexOf(this.tier),
      tiers: TIER_ORDER.slice(),
      auto: this.autoMode,
      baseTier: this.baseTier,
      ceiling: this.ceilingLocked || this.ceiling,
      ceilingLocked: !!this.ceilingLocked,
      pacerFps: this.pacerFps,
      targetFps: this.pacerFps,
      drsEnabled: this.drsEnabled,
      drsScale: round2(this.drsScale),
      paused: this.paused,
      loading: this.loading,
      contextLost: this.contextLost,
      error: (this.ctx.errors && this.ctx.errors.director) || null,
      errors: (this.ctx.errors && Object.assign({}, this.ctx.errors)) || null,
      fps: { w1: this._fps1, w3: this._fps3, target: this.pacerFps },
      thresholds: { stepDown60: BUDGET.fps60, stepDown30: BUDGET.fps30, drawCalls: BUDGET.drawCalls, stepUpMs: BUDGET.upMs, lockMs: BUDGET.lockMs },
      telemetry: {
        fps1s: this._fps1, fps3s: this._fps3,
        drawCalls: this.telemetry.drawCalls, triangles: this.telemetry.triangles,
        textures: this.telemetry.textures, geometries: this.telemetry.geometries,
        peakTextures: this._peakTextures, peakGeometries: this._peakGeometries,
        peakDrawCalls: this._peakDrawCalls, peakTriangles: this._peakTriangles,
      },
      resolution: {
        pixelRatio: round2(renderer.getPixelRatio()), baselinePixelRatio: this.baseline ? this.baseline.pixelRatio : null,
        size: (() => { const s = renderer.getSize(new THREE.Vector2()); return { width: Math.round(s.x), height: Math.round(s.y) }; })(),
        buffer: (() => { const b = renderer.getDrawingBufferSize(new THREE.Vector2()); return { width: b.x, height: b.y }; })(),
        fixed: !this.drsEnabled,
      },
      tierSettings: {
        drawDistanceScale: def.draw, fogScale: def.fog, shadowEvery: def.shadowEvery,
        particles: def.particles, instancedDensity: def.density, cellRadius: def.radius,
        realShadow: def.realShadow, bloom: def.bloom, maxVfx: def.maxVfx,
      },
      downgradesIn30s: this.downgrades.filter((d) => nowMs() - d < BUDGET.lockMs).length,
      lastChangeAt: this.lastChangeAt,
      floor: this.floorCheck(),
      components: {
        streamer: this.ctx.streamer ? this.ctx.streamer.stats() : null,
        shadows: this.ctx.shadows ? this.ctx.shadows.stats() : null,
        vfx: this.ctx.vfx ? this.ctx.vfx.stats() : null,
        lod: this.ctx.lod ? this.ctx.lod.stats() : null,
        batcher: this.ctx.batcher ? this.ctx.batcher.stats() : null,
        pill: this.ctx.pill ? this.ctx.pill.stats() : null,
      },
    };
  }
}

/* ====================================================================== */
/* 2. QualityHudPill                                                      */
/* ====================================================================== */

class QualityHudPill {
  constructor(ctx) {
    this.ctx = ctx;
    this.visible = true;
    this.open = false;
    this.hiddenByStats = Q.get("stats") === "0";
    this.root = null;
    this.panel = null;
    this._last = 0;
    this._build();
  }

  _build() {
    if (this.hiddenByStats) return;
    try {
      const style = document.createElement("style");
      style.id = "qpill583-style";
      style.textContent = `
        #qpill583 { position: fixed; left: 50%; top: calc(6px + env(safe-area-inset-top, 0px));
          z-index: 72; display: inline-flex; align-items: center; gap: 8px; box-sizing: border-box; min-height: 44px; padding: 6px 14px; transform-origin: top center; transform: translateX(-50%) scale(var(--wyld-inv, 1));
          border-radius: 999px; border: 1px solid rgba(255,214,150,.38); background: rgba(18,12,22,.86);
          color: #ffe9c8; font: 700 13px/1.2 system-ui, sans-serif; letter-spacing: .02em;
          box-shadow: 0 4px 14px rgba(0,0,0,.45); touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
        #qpill583 button { min-width: 48px; min-height: 44px; padding: 0 12px; border-radius: 12px;
          border: 1px solid rgba(255,214,150,.35); background: rgba(34,24,42,.95); color: #ffe9c8;
          font: 700 13px/1 system-ui, sans-serif; touch-action: manipulation; -webkit-tap-highlight-color: transparent; }
        #qpill583 button.on { border-color: #ffcf8a; background: rgba(110,72,30,.95); color: #fff6e2; }
        #qpill583Panel { position: fixed; left: 50%; top: calc(56px + env(safe-area-inset-top, 0px)); transform-origin: top center; transform: translateX(-50%) scale(var(--wyld-inv, 1));
          z-index: 73; display: none; box-sizing: border-box; width: min(520px, calc((100vw - 16px) * var(--wyld-inv, 1))); max-height: calc((100dvh - 80px) * var(--wyld-inv, 1));
          overflow: auto; overscroll-behavior: contain; padding: 10px; border-radius: 16px;
          border: 1px solid rgba(255,214,150,.4); background: rgba(18,12,22,.96); color: #ffe9c8;
          font: 600 12px/1.3 system-ui, sans-serif; box-shadow: 0 14px 36px rgba(0,0,0,.6); }
        #qpill583Panel.on { display: block; }
        #qpill583Panel .qpRow { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin: 0 0 8px; }
        #qpill583Panel .qpRow:last-child { margin-bottom: 0; }
        #qpill583Panel .qpLbl { width: 78px; color: #cdb995; font-size: 11px; letter-spacing: .08em; text-transform: uppercase; }
        #qpill583Panel .qpStat { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        #qpill583Panel .qpStat b { display: block; font-size: 15px; color: #fff3da; }
        #qpill583Panel .qpStat span { font-size: 10px; color: #bfae92; letter-spacing: .06em; }
      `;
      document.head.appendChild(style);

      const pill = document.createElement("button");
      pill.id = "qpill583";
      pill.type = "button";
      pill.setAttribute("aria-label", "Quality");
      pill.innerHTML = `<span id="qpill583Mode">AUTO</span><span>·</span><span id="qpill583Tier">MEDIUM</span><span>·</span><span id="qpill583Fps">— FPS / 60</span><span>·</span><span id="qpill583Tris">— tris</span>`;
      document.body.appendChild(pill);
      this.root = pill;

      const panel = document.createElement("div");
      panel.id = "qpill583Panel";
      panel.innerHTML = `
        <div class="qpRow"><span class="qpLbl">Rate</span><button type="button" data-fps="30">30 FPS</button><button type="button" data-fps="60">60 FPS</button><button type="button" data-auto="1">AUTO</button></div>
        <div class="qpRow"><span class="qpLbl">Tier</span>${TIER_ORDER.map((t) => `<button type="button" data-tier="${t}">${t}</button>`).join("")}</div>
        <div class="qpRow qpStat">
          <div><span>DRAW CALLS</span><b id="qpill583Calls">—</b></div>
          <div><span>TRIANGLES</span><b id="qpill583Tri">—</b></div>
          <div><span>TEXTURES</span><b id="qpill583Tex">—</b></div>
        </div>`;
      document.body.appendChild(panel);
      this.panel = panel;

      pill.addEventListener("click", () => {
        this.open = !this.open;
        panel.classList.toggle("on", this.open);
        this.refresh(true);
      });
      panel.addEventListener("click", (e) => {
        const b = e.target && e.target.closest ? e.target.closest("button") : null;
        if (!b) return;
        const d = this.ctx.director;
        if (b.dataset.fps) d.setPacer(Number(b.dataset.fps));
        else if (b.dataset.auto) d.setAutoMode(true);
        else if (b.dataset.tier) d.forceTier(b.dataset.tier);
        this.refresh(true);
      });
    } catch {}
  }

  refresh(force) {
    const t = nowMs();
    if (!force && t - this._last < 350) return;
    this._last = t;
    if (!this.root || !this.panel) return;
    const d = this.ctx.director;
    const rep = d.getReport();
    const fps = rep.fps.w1 || rep.fps.w3 || 0;
    const tris = rep.telemetry.triangles || 0;
    const set = (id, txt) => { const e = document.getElementById(id); if (e) e.textContent = txt; };
    set("qpill583Mode", rep.auto ? "AUTO" : "MANUAL");
    set("qpill583Tier", rep.tier);
    set("qpill583Fps", Math.round(fps) + " FPS / " + rep.pacerFps);
    set("qpill583Tris", (tris / 1e6).toFixed(2) + "M tris");
    set("qpill583Calls", String(rep.telemetry.drawCalls));
    set("qpill583Tri", (tris / 1e6).toFixed(2) + "M");
    set("qpill583Tex", String(rep.telemetry.textures));
    this.panel.querySelectorAll("button[data-fps]").forEach((b) => b.classList.toggle("on", Number(b.dataset.fps) === rep.pacerFps));
    this.panel.querySelectorAll("button[data-tier]").forEach((b) => b.classList.toggle("on", b.dataset.tier === rep.tier && !rep.auto));
    const auto = this.panel.querySelector("button[data-auto]");
    if (auto) auto.classList.toggle("on", rep.auto);
  }

  setHidden(hidden) {
    this.visible = !hidden;
    if (this.root) this.root.style.display = hidden ? "none" : "flex";
    if (this.panel && hidden) { this.open = false; this.panel.classList.remove("on"); }
  }

  stats() {
    const r = this.root ? this.root.getBoundingClientRect() : null;
    return {
      present: !!this.root, visible: !!(this.root && this.root.style.display !== "none" && !this.hiddenByStats),
      hiddenByStats: this.hiddenByStats, open: this.open,
      rect: r ? { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) } : null,
      text: this.root ? this.root.textContent : "",
      buttons: this.panel ? this.panel.querySelectorAll("button").length : 0,
      minButton: 44,
    };
  }
}

/* ====================================================================== */
/* 3. ViewFrustumCellStreamer                                             */
/* ====================================================================== */

class ViewFrustumCellStreamer {
  isSuppressed(slug) { return this.suppressed.has(slug); }

  constructor(ctx) {
    this.ctx = ctx;
    this.radius = TIERS.MEDIUM.radius;
    this.suppressed = new Set();
    this.cells = new Map();
    this.frustum = new THREE.Frustum();
    this._projScreen = new THREE.Matrix4();
    this._box = new THREE.Box3();
    this._v = new THREE.Vector3();
    this._fwd = new THREE.Vector3();
    this.frameNo = 0;
    this.built = 0;
    this.unloaded = 0;
    this.textureReleases = 0;
    this.textureReloads = 0;
    this.releaseLog = [];
    this.buildLog = [];
    this.queueLog = [];
    this.failed = 0;
    this.retried = 0;
    this.slugCell = new Map();
    this.releasedOnce = new Set();
    this._lastHomeScan = 0;
    this._failNext = 0;
    this.simulateFailureOnce = false;
  }

  key(ix, iz) { return ix + "," + iz; }
  cellOf(x, z) { return { ix: Math.floor(x / CELL), iz: Math.floor(z / CELL) }; }
  center(ix, iz) { return { x: (ix + 0.5) * CELL, z: (iz + 0.5) * CELL }; }

  playerPos() {
    try {
      const a = this.ctx.api;
      if (a && a.player && a.player.pos) return { x: a.player.pos.x, z: a.player.pos.z };
    } catch {}
    try { const c = this.ctx.camera; return { x: c.position.x, z: c.position.z }; } catch { return { x: 0, z: 0 }; }
  }

  setTier(name) {
    const def = TIERS[String(name || "").toUpperCase()] || TIERS.MEDIUM;
    this.radius = def.radius;
    return this.radius;
  }

  priority(ix, iz, px, pz, fx, fz) {
    const c = this.center(ix, iz);
    const dx = c.x - px, dz = c.z - pz;
    const dist = Math.hypot(dx, dz);
    const dot = dist > 0.001 ? (dx * fx + dz * fz) / dist : 1;
    return { score: dist * 0.65 + (1 - dot) * CELL * 0.85, dist, dot: round2(dot) };
  }

  _forward() {
    try {
      const c = this.ctx.camera;
      c.getWorldDirection(this._fwd);
      return { x: this._fwd.x, z: this._fwd.z };
    } catch { return { x: 0, z: -1 }; }
  }

  _slugsOfCell(ix, iz) {
    const out = new Set();
    try {
      const k = window.__KINREPAINT;
      const first = (k && Array.isArray(k.first) && k.first) || [];
      const a = this.ctx.api;
      const list = (a && typeof a.wildKin === "function" ? a.wildKin() : (a && a.wilds)) || [];
      const x0 = ix * CELL, x1 = x0 + CELL, z0 = iz * CELL, z1 = z0 + CELL;
      for (const w of list) {
        if (!w) continue;
        const sp = w.species || w.slug || w.def && w.def.species || w.model;
        if (!sp || (first.length && !first.includes(sp))) continue;
        let p = null;
        try { p = w.group && w.group.position ? w.group.position : (w.pos || w); } catch {}
        if (!p || !isFinite(p.x) || !isFinite(p.z)) continue;
        if (p.x >= x0 && p.x < x1 && p.z >= z0 && p.z < z1) out.add(String(sp));
      }
    } catch {}
    return out;
  }

  _bindKinHomes(t) {
    if (t - this._lastHomeScan < 700) return;
    this._lastHomeScan = t;
    try {
      const k = window.__KINREPAINT;
      if (!k || !k.pack) return;
      const resident = k.pack.resident || [];
      const own = (this.ctx.api && this.ctx.api.save && this.ctx.api.save.species) || "";
      const p = this.playerPos();
      const pc = this.cellOf(p.x, p.z);
      const first = k.first || [];
      for (const slug of resident) {
        if (this.slugCell.has(slug)) continue;
        if (slug === own) { this.slugCell.set(slug, null); continue; }
        let home = null;
        try {
          const list = (this.ctx.api && typeof this.ctx.api.wildKin === "function" ? this.ctx.api.wildKin() : []) || [];
          for (const w of list) {
            const sp = w && (w.species || w.slug || w.def && w.def.species);
            if (sp !== slug) continue;
            const gp = w.group && w.group.position ? w.group.position : null;
            if (gp && isFinite(gp.x) && isFinite(gp.z)) { const c = this.cellOf(gp.x, gp.z); home = this.key(c.ix, c.iz); break; }
          }
        } catch {}
        if (!home) {
          /* no wild body on screen: bind by a stable slot in the active ring */
          let h = 2166136261;
          for (let i = 0; i < slug.length; i++) { h ^= slug.charCodeAt(i); h = Math.imul(h, 16777619); }
          const n = this.radius * 2 + 1;
          const ox = (Math.abs(h) % n) - this.radius;
          const oz = (Math.floor(Math.abs(h) / 7) % n) - this.radius;
          home = this.key(pc.ix + ox, pc.iz + oz);
        }
        this.slugCell.set(slug, home);
        const c = this.cells.get(home);
        if (c) c.slugs.add(slug);
      }
      void first;
    } catch {}
  }

  _build(ix, iz, frame, pr, tier) {
    const key = this.key(ix, iz);
    const cell = {
      key, ix, iz, state: "loading", builtAtFrame: frame, readyAtFrame: 0, fails: 0, retry: false,
      group: null, slugs: new Set(), visible: false, builtTier: tier, score: pr.score, dot: pr.dot, dist: pr.dist,
    };
    this.cells.set(key, cell);
    try {
      if (this.simulateFailureOnce && !this._failNext) { this._failNext = 1; this.simulateFailureOnce = false; throw new Error("simulated cell build failure"); }
      const g = new THREE.Group();
      g.name = "cell_" + key;
      g.userData.pipelineCell = key;
      g.matrixAutoUpdate = false;
      this.ctx.scene.add(g);
      cell.group = g;
      const wild = this._slugsOfCell(ix, iz);
      for (const s of wild) cell.slugs.add(s);
      for (const [slug, home] of this.slugCell) if (home === key) cell.slugs.add(slug);
      cell.state = "ready";
      cell.readyAtFrame = frame;
      this.built++;
      this.buildLog.push({ key, frame, score: round2(pr.score), dot: pr.dot, dist: round2(pr.dist), tier, slugs: [...cell.slugs] });
      if (this.buildLog.length > 240) this.buildLog.shift();
      /* repaint this cell's kin again on return */
      const k = window.__KINREPAINT;
      if (k && typeof k.repaint === "function") {
        const resident = new Set((k.pack && k.pack.resident) || []);
        const own = (this.ctx.api && this.ctx.api.save && this.ctx.api.save.species) || "";
        for (const slug of cell.slugs) {
          const wasSuppressed = this.suppressed.delete(slug);
          if (slug === own || resident.has(slug)) continue;
          if (this.releasedOnce.has(slug) || wasSuppressed) this.textureReloads++;
          Promise.resolve(k.repaint(slug)).catch(() => {});
        }
      }
      return cell;
    } catch (e) {
      cell.state = "failed";
      cell.fails = (cell.fails || 0) + 1;
      cell.error = String(e && e.message || e);
      if (cell.fails <= 1) { cell.retry = true; cell.retryAtFrame = frame + 2; this.retried++; this.failed++; }
      else { cell.state = "failed-final"; this.failed++; }
      if (cell.group) { try { this.ctx.scene.remove(cell.group); } catch {} cell.group = null; }
      this.buildLog.push({ key, frame, failed: true, error: cell.error, retry: cell.retry });
      if (this.buildLog.length > 240) this.buildLog.shift();
      return cell;
    }
  }

  _unload(cell, tier) {
    if (!cell || cell.state === "unloading") return;
    const key = cell.key;
    cell.state = "unloading";
    if (cell.group) { try { this.ctx.scene.remove(cell.group); } catch {} cell.group = null; }
    const k = window.__KINREPAINT;
    const own = (this.ctx.api && this.ctx.api.save && this.ctx.api.save.species) || "";
    if (k && typeof k.release === "function" && cell.slugs && cell.slugs.size) {
      const live = new Set((k.pack && k.pack.resident) || []);
      for (const slug of cell.slugs) {
        if (slug === own) continue;
        if (!live.has(slug)) continue;
        /* another ready cell still needs this kin: keep it */
        let shared = false;
        for (const c of this.cells.values()) {
          if (c === cell || c.state !== "ready") continue;
          if (c.slugs && c.slugs.has(slug)) { shared = true; break; }
        }
        if (shared) continue;
        try {
          const freed = k.release(slug, "cell " + key + " unloaded");
          const stillResident = !!(k.pack && Array.isArray(k.pack.resident) && k.pack.resident.includes(slug));
          if (freed || !stillResident) {
            this.textureReleases++;
            this.releasedOnce.add(slug);
            this.suppressed.add(slug);
            /* keep slugCell so the cell rebuild repaints and reloads this kin on return */
            this.releaseLog.push({ key, slug, freed, tier, frame: this.frameNo });
            if (this.releaseLog.length > 120) this.releaseLog.shift();
          }
        } catch {}
      }
    }
    this.cells.delete(key);
    this.unloaded++;
  }

  resetScene() {
    for (const c of this.cells.values()) { try { if (c.group && c.group.parent) c.group.parent.remove(c.group); } catch {} }
    this.cells.clear();
    this._cellScene = this.ctx.scene;
  }

  frame(t) {
    this.frameNo++;
    if (this._cellScene !== this.ctx.scene) this.resetScene();
    const p = this.playerPos();
    const pc = this.cellOf(p.x, p.z);
    const fw = this._forward();
    const fl = Math.hypot(fw.x, fw.z) || 1;
    const fx = fw.x / fl, fz = fw.z / fl;
    const R = this.radius;

    /* cells past radius + 1 are unloaded (the ring at radius+1 is dropped) */
    for (const cell of [...this.cells.values()]) {
      const d = Math.max(Math.abs(cell.ix - pc.ix), Math.abs(cell.iz - pc.iz));
      if (d > R) this._unload(cell, this.ctx.director ? this.ctx.director.tier : "MEDIUM");
    }

    /* queue unbuilt cells inside the radius, sorted by the same view-cone score used to build */
    const queued = [];
    for (let dx = -R; dx <= R; dx++) {
      for (let dz = -R; dz <= R; dz++) {
        const ix = pc.ix + dx, iz = pc.iz + dz;
        const key = this.key(ix, iz);
        const c = this.cells.get(key);
        if (c && c.state !== "failed") continue;
        if (c && c.state === "failed") {
          if (!c.retry || this.frameNo < (c.retryAtFrame || 0)) continue;
          if (c.fails > 1) continue;
          this.cells.delete(key);
        }
        const pr = this.priority(ix, iz, p.x, p.z, fx, fz);
        queued.push({ ix, iz, key, ...pr });
      }
    }
    queued.sort((a, b) => (a.score - b.score) || (a.dist - b.dist) || (a.key < b.key ? -1 : 1));
    if (queued.length) {
      this.queueLog.push({ frame: this.frameNo, keys: queued.map((q) => q.key), scores: queued.map((q) => round2(q.score)) });
      if (this.queueLog.length > 80) this.queueLog.shift();
    }
    const tier = this.ctx.director ? this.ctx.director.tier : "MEDIUM";
    if (queued.length) {
      const q = queued[0];
      this._build(q.ix, q.iz, this.frameNo, q, tier);
    }

    /* visibility: keeper bubble always on; other ready cells only in the camera frustum */
    try {
      const cam = this.ctx.camera;
      cam.updateMatrixWorld();
      this._projScreen.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
      this.frustum.setFromProjectionMatrix(this._projScreen);
    } catch {}
    for (const cell of this.cells.values()) {
      if (cell.state !== "ready" || !cell.group) continue;
      const x0 = cell.ix * CELL, x1 = x0 + CELL, z0 = cell.iz * CELL, z1 = z0 + CELL;
      /* nearest point of the cell to the keeper, for the 50 m bubble */
      const nx = clamp(p.x, x0, x1), nz = clamp(p.z, z0, z1);
      const d = Math.hypot(nx - p.x, nz - p.z);
      let vis = d <= BUBBLE;
      if (!vis) {
        this._box.min.set(x0, -8, z0);
        this._box.max.set(x1, 90, z1);
        try { vis = this.frustum.intersectsBox(this._box); } catch { vis = true; }
      }
      cell.visible = vis;
      cell.group.visible = vis;
    }
    /* keep kin repaint ownership bound to the cells in the ring */
    this._bindKinHomes(t);
  }

  stats() {
    let ready = 0, queuedOrLoading = 0, visible = 0, failed = 0;
    for (const c of this.cells.values()) {
      if (c.state === "ready") { ready++; if (c.visible) visible++; }
      else if (c.state === "loading" || c.state === "queued") queuedOrLoading++;
      else failed++;
    }
    const p = this.playerPos();
    const pc = this.cellOf(p.x, p.z);
    let pending = 0;
    for (let dx = -this.radius; dx <= this.radius; dx++) for (let dz = -this.radius; dz <= this.radius; dz++) {
      const c = this.cells.get(this.key(pc.ix + dx, pc.iz + dz));
      if (!c || c.state !== "ready") pending++;
    }
    return {
      cellSize: CELL, bubble: BUBBLE, radius: this.radius, playerCell: this.key(pc.ix, pc.iz),
      cells: this.cells.size, ready, visible, pending, queue: queuedOrLoading, failed,
      built: this.built, unloaded: this.unloaded, retried: this.retried,
      textureReleases: this.textureReleases, textureReloads: this.textureReloads,
      releaseLog: this.releaseLog.slice(-20), buildLog: this.buildLog.slice(-30), queueLog: this.queueLog.slice(-10),
      building: [...this.cells.values()].filter((c) => c.state === "loading").map((c) => c.key),
      cellKeys: [...this.cells.keys()],
      slugCells: Object.fromEntries(this.slugCell),
    };
  }
}

/* ====================================================================== */
/* 4. InstancedContactShadowPool                                          */
/* ====================================================================== */

class InstancedContactShadowPool {
  constructor(ctx) {
    this.ctx = ctx;
    this.max = 256;
    this.tracked = [];
    this.mesh = null;
    this.tex = null;
    this.geo = null;
    this.mat = null;
    this.hidden = [];
    this._tmpV = new THREE.Vector3();
    this._tmpM = new THREE.Matrix4();
    this._tmpC = new THREE.Color();
    this._last = 0;
    this._build();
  }

  /* the paste was missing this: a soft radial gradient texture */
  _createRadialShadowTexture(size = 64, core = 0.3) {
    const n = Math.max(8, size | 0);
    const data = new Uint8Array(n * n * 4);
    const c = clamp(core, 0, 1);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const dx = ((x + 0.5) / n) * 2 - 1;
        const dz = (((y + 0.5) / n) * 2 - 1) * 1.22;
        const d = Math.min(1, Math.hypot(dx, dz));
        const t = d <= c ? 0 : (d - c) / (1 - c);
        const s = t * t * (3 - 2 * t);
        const v = Math.round(255 * (0.28 + 0.72 * s));
        const i = (y * n + x) * 4;
        data[i] = v; data[i + 1] = v; data[i + 2] = v; data[i + 3] = 255;
      }
    }
    const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return tex;
  }

  _build() {
    try {
      this.tex = this._createRadialShadowTexture(64, 0.3);
      this.geo = new THREE.PlaneGeometry(1, 1);
      this.geo.rotateX(-Math.PI / 2);
      this.mat = new THREE.MeshBasicMaterial({
        map: this.tex, blending: THREE.MultiplyBlending, transparent: true,
        depthWrite: false, depthTest: true, fog: false, toneMapped: false,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
      });
      const mesh = new THREE.InstancedMesh(this.geo, this.mat, this.max);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.renderOrder = 2;
      mesh.count = 0;
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.name = "pipeline-contact-shadows";
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      mesh.setColorAt(0, this._tmpC.setRGB(1, 1, 1));
      if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.ctx.scene.add(mesh);
      this.mesh = mesh;
    } catch { this.mesh = null; }
  }

  _hideOld() {
    try {
      this.ctx.scene.traverse((o) => {
        if (!o || !o.name) return;
        if (o.name === "contact-shadows" || o.name === "low-phone-shadows") {
          if (!this.hidden.includes(o)) this.hidden.push(o);
          o.visible = false;
        }
      });
      let sc = document.getElementById("pipelineContactCss");
      if (sc) sc.remove();
    } catch {}
  }

  _collect() {
    const out = [];
    const add = (obj, radius, opacity) => {
      if (!obj || !obj.isObject3D) return;
      for (const x of out) if (x.object === obj) return;
      out.push({ object: obj, radius: radius || 0.55, opacity: opacity == null ? 0.55 : opacity });
    };
    try {
      const a = this.ctx.api;
      const keeper = window.__KEEPER_GROUP || (a && a.player && (a.player.root || a.player.group || a.player.mesh)) || null;
      add(keeper, 0.52, 0.5);
      if (a && a.partner) add(a.partner, 0.55, 0.55);
      const wild = (a && typeof a.wildKin === "function" ? a.wildKin() : (a && a.wilds)) || [];
      for (const w of wild) {
        if (!w) continue;
        const g = w.group || w.root || null;
        if (g) add(g, 0.5, 0.5);
      }
      const npcs = (a && (a.npcs || a.NPCS)) || [];
      if (Array.isArray(npcs)) for (const n of npcs) {
        const g = n && (n.group || n.root || n.obj || null);
        if (g) add(g, 0.5, 0.45);
      }
    } catch {}
    return out.slice(0, this.max);
  }

  attach() {
    const scene = this.ctx.scene;
    if (scene && this.mesh && this.mesh.parent !== scene) { try { scene.add(this.mesh); } catch {} }
  }

  update(t) {
    if (!this.mesh) return 0;
    this.attach();
    this._hideOld();
    if (t - this._last < 33) return this.mesh.count;
    this._last = t;
    const list = this._collect();
    this.tracked = list;
    const a = this.ctx.api;
    const ground = (x, z) => {
      try {
        if (a && a.groundAt && typeof a.groundAt === "function") { const y = a.groundAt(x, z); if (isFinite(y)) return y; }
        if (a && a.terrain && typeof a.terrain.heightAt === "function") { const y = a.terrain.heightAt(x, z); if (isFinite(y)) return y; }
      } catch {}
      return 0;
    };
    let n = 0;
    for (const s of list) {
      if (n >= this.max) break;
      try {
        s.object.getWorldPosition(this._tmpV);
        const gy = ground(this._tmpV.x, this._tmpV.z);
        const h = Math.max(0, this._tmpV.y - gy);
        const dim = clamp(1 - h * 0.22, 0.18, 1);        /* hovering / jumping dims the blob */
        const shrink = clamp(1 - h * 0.10, 0.55, 1);      /* and narrows it */
        const op = clamp(s.opacity * dim, 0, 1);
        const size = s.radius * 2 * shrink;
        this._tmpM.makeScale(size, 1, size * 0.8);
        this._tmpM.setPosition(this._tmpV.x, gy + 0.012, this._tmpV.z);
        this.mesh.setMatrixAt(n, this._tmpM);
        const g = 1 - 0.72 * op;
        this.mesh.setColorAt(n, this._tmpC.setRGB(g, g, g));
        n++;
      } catch {}
    }
    this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (n > 0) {
      this.mesh.instanceMatrix.needsUpdate = true;
      if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    }
    return n;
  }

  stats() {
    const present = !!this.mesh;
    return {
      present, count: this.mesh ? this.mesh.count : 0, tracked: this.tracked.length,
      drawCalls: present && this.mesh.visible && this.mesh.count > 0 ? 1 : 0,
      oneInstancedMesh: true, opacityByHeight: true, texture: present ? "radial-gradient 64" : null,
      hiddenOld: this.hidden.length, everyTier: true,
    };
  }

  dispose() {
    try { if (this.mesh && this.mesh.parent) this.mesh.parent.remove(this.mesh); } catch {}
    try { this.geo && this.geo.dispose(); } catch {}
    try { this.mat && this.mat.dispose(); } catch {}
    try { this.tex && this.tex.dispose(); } catch {}
    for (const o of this.hidden) { try { o.visible = true; } catch {} }
  }
}

/* ====================================================================== */
/* 5. VFXDistanceFader                                                    */
/* ====================================================================== */

class VFXDistanceFader {
  constructor(ctx) {
    this.ctx = ctx;
    this.targets = [];
    this.cloned = 0;
    this.faded = 0;
    this.culled = 0;
    this._lastScan = 0;
    this._lastUpdate = 0;
    this._v = new THREE.Vector3();
    this._box = new THREE.Box3();
  }

  _isProtected(name) {
    return /halo|shaft|hero|keeper|player|art530-contact|contact-shadow|low-phone/.test(name);
  }
  _isTarget(o, name) {
    if (!o || this._isProtected(name)) return false;
    if (!(o.isPoints || o.isSprite || o.isMesh)) return false;
    if (o === this.ctx.shadows.mesh) return false;
    return /aurora|ribbon|heat-ring|heatring|companion|fire-trail|smoke-bank|smoke|^air-|air-mote|mote|spore|pollen|ember|glitter|dust|snow|weather|firefly|mist|grit|spray|drizzle|drip|ash/.test(name);
  }

  scan() {
    const scene = this.ctx.scene;
    const have = new Set(this.targets.map((t) => t.object));
    const companion = (this.ctx.api && this.ctx.api.partner) || null;
    scene.traverse((o) => {
      if (!o || have.has(o)) return;
      const name = String(o.name || "").toLowerCase();
      if (!this._isTarget(o, name)) return;
      let mat = o.material;
      if (!mat) return;
      /* shared materials are cloned per object before opacity is touched */
      const wasShared = !mat.userData || !mat.userData.__vfx583;
      try {
        if (Array.isArray(mat)) mat = mat[0];
        mat = mat.clone();
        mat.userData = Object.assign({}, mat.userData, { __vfx583: true });
        if ("transparent" in mat) mat.transparent = true;
        if ("opacity" in mat) mat.opacity = mat.opacity == null ? 1 : mat.opacity;
        o.material = mat;
        this.cloned++;
      } catch { return; }
      let isCompanion = false;
      try {
        let p = o;
        while (p) { if (companion && p === companion) { isCompanion = true; break; } p = p.parent; }
      } catch {}
      if (/companion|partner/.test(name)) isCompanion = true;
      this.targets.push({ object: o, material: mat, baseOpacity: mat.opacity == null ? 1 : mat.opacity, isCompanion, name, wasShared });
    });
  }

  update(t, tierName) {
    if (t - this._lastScan > 3000) { this._lastScan = t; this.scan(); }
    if (t - this._lastUpdate < 80) return;
    this._lastUpdate = t;
    const def = TIERS[tierName] || TIERS.MEDIUM;
    const cam = this.ctx.camera;
    let faded = 0, culled = 0;
    for (const tg of this.targets) {
      try {
        const o = tg.object;
        if (!o || !o.parent) continue;
        let cx, cy, cz;
        if (o.isPoints || o.isSprite) { o.getWorldPosition(this._v); cx = this._v.x; cy = this._v.y; cz = this._v.z; }
        else {
          this._box.setFromObject(o);
          this._box.getCenter(this._v);
          cx = this._v.x; cy = this._v.y; cz = this._v.z;
        }
        const d = Math.hypot(cx - cam.position.x, cz - cam.position.z);
        let max = def.maxVfx * (tg.isCompanion ? 1.35 : 1);
        /* the keeper's own fire / halo / shafts are never faded at normal range */
        if (/hero|keeper|halo|shaft/.test(tg.name)) max = Math.max(max, 1000);
        if (d >= max) {
          o.visible = false; culled++;
          continue;
        }
        o.visible = true;
        const fade = d <= max * 0.72 ? 1 : 1 - smoothstep(max * 0.72, max, d);
        if (tg.material && "opacity" in tg.material) tg.material.opacity = tg.baseOpacity * fade;
        if (fade < 0.999) faded++;
      } catch {}
    }
    this.faded = faded; this.culled = culled;
  }

  stats() {
    return {
      targets: this.targets.length, clonedMaterials: this.cloned, faded: this.faded, culled: this.culled,
      companionRangeScale: 1.35, protected: ["hero", "keeper", "halo", "shaft"],
      names: this.targets.slice(0, 16).map((t) => t.name || t.object.type),
    };
  }
}

/* ====================================================================== */
/* 6. StaticPropLODSimplifier + InstancedPropBatcher                      */
/* ====================================================================== */

class InstancedPropBatcher {
  constructor(ctx) {
    this.ctx = ctx;
    this.batches = [];
    this.addedDrawCalls = 0;
    this._lastScan = 0;
  }

  scan() {
    const scene = this.ctx.scene;
    const found = [];
    try {
      scene.traverse((o) => {
        if (!o || !o.isInstancedMesh) return;
        if (o === this.ctx.shadows.mesh) return;
        const name = String(o.name || "");
        if (/contact-shadow|low-phone|pipeline-contact|air-|mote|spore|halo|kin|keeper|hero|particle|shadow/i.test(name)) return;
        if (!(/batch|prop|town|scenery|static/i.test(name) || (o.userData && o.userData.staticBatch))) return;
        found.push(o);
      });
    } catch {}
    if (found.length !== this.batches.length) this.batches = found;
    return this.batches;
  }

  stats() {
    let instances = 0;
    for (const b of this.batches) instances += b.count || 0;
    return { batches: this.batches.length, instances, addedDrawCalls: this.addedDrawCalls, keptInstancing: true };
  }
}

class StaticPropLODSimplifier {
  constructor(ctx) {
    this.ctx = ctx;
    this.candidates = [];
    this.simplified = new Map();
    this.queue = [];
    this.attempted = new Set();
    this.failed = 0;
    this.failedLog = [];
    this.fallbackFullDetail = 0;
    this.simplifiedCount = 0;
    this.swappedFar = 0;
    this.active = false;
    this._lastScan = 0;
    this._frame = 0;
    this._lastIdle = 0;
    this._modifier = null;
    this.near = 46;
    this.far = 62;
  }

  _isStaticProp(o) {
    if (!o || !o.isInstancedMesh) return false;
    const name = String(o.name || "");
    if (/contact-shadow|low-phone|pipeline-contact|air-|mote|spore|halo|kin|keeper|hero|particle|shadow|foliage|grass/i.test(name)) return false;
    return /batch|prop|town|scenery|static/i.test(name) || !!(o.userData && o.userData.staticBatch);
  }

  scan() {
    const scene = this.ctx.scene;
    const have = new Set(this.candidates.map((c) => c.mesh));
    scene.traverse((o) => {
      if (!o || have.has(o) || !this._isStaticProp(o)) return;
      if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      const pos = o.geometry.attributes.position;
      const tris = o.geometry.index ? o.geometry.index.count / 3 : pos.count / 3;
      if (tris < 80 || pos.count > 1400) return; /* keep the idle cut short: large prop shells stay full */
      this.candidates.push({ mesh: o, orig: o.geometry, tris, swapped: false, center: new THREE.Vector3(0, 0, 0), radius: 10, bounds: true });
    });
    /* cache bounds in world space */
    for (const c of this.candidates) {
      if (!c.bounds) continue;
      c.bounds = false;
      try {
        let bs = null;
        if (typeof c.mesh.computeBoundingSphere === "function") { c.mesh.computeBoundingSphere(); bs = c.mesh.boundingSphere; }
        if (!bs) { c.mesh.geometry.computeBoundingSphere(); bs = c.mesh.geometry.boundingSphere; }
        if (bs) { c.center.copy(bs.center); c.radius = bs.radius; }
        c.mesh.updateMatrixWorld();
        c.center.applyMatrix4(c.mesh.matrixWorld);
      } catch {}
    }
  }

  setTier(name, t) {
    const key = String(name || "").toUpperCase();
    this.active = !(key === "HIGH" || key === "ULTRA");
    if (!this.active) this.restoreAll();
    if (this.active && t - this._lastScan > 3500) {
      this._lastScan = t;
      this.scan();
    }
  }

  restoreAll() {
    for (const c of this.candidates) {
      if (c.swapped) { try { c.mesh.geometry = c.orig; } catch {} c.swapped = false; }
    }
    this.swappedFar = 0;
  }

  _idleSlice(t) {
    if (!this.active || !this.queue.length) return;
    if (this.ctx.director && this.ctx.director.paused) return;
    if (this.simplifiedCount + this.failed >= 16) { this.queue.length = 0; return; }
    if (t - this._lastIdle < 900) return; /* one small geometry per idle slice */
    this._lastIdle = t;
    const c = this.queue.shift();
    if (c) c.queued = false;
    if (!c || this.simplified.has(c.orig) || this.attempted.has(c.orig)) return;
    this.attempted.add(c.orig);
    try {
      if (!this._modifier) this._modifier = new SimplifyModifier();
      const pos = c.orig.attributes && c.orig.attributes.position;
      if (!pos || pos.count < 40) return;
      const remove = Math.max(4, Math.floor(pos.count * 0.38));
      const sg = this._modifier.modify(c.orig, remove);
      sg.computeBoundingSphere();
      sg.userData = Object.assign({}, c.orig.userData, { simplified583: true });
      this.simplified.set(c.orig, sg);
      this.simplifiedCount++;
    } catch (e) {
      this.failed++;
      this.fallbackFullDetail++;
      this.simplified.set(c.orig, null);
      /* keep the full-detail geometry: a bad candidate never leaves a hole */
      if (c.swapped) { try { c.mesh.geometry = c.orig; } catch {} c.swapped = false; }
      const msg = String(e && e.message || e || "SimplifyModifier failed");
      if (this.failedLog.length < 12) this.failedLog.push({ mesh: c.mesh && c.mesh.name || "?", tris: c.tris || 0, error: msg });
      try { console.info("[LOD584] fallback to full mesh · " + (c.mesh && c.mesh.name || "?") + " · " + (c.tris || 0) + " tris · " + msg); } catch {}
    }
  }

  _matFor(c) {
    if (!c.mat || c.mat === c.mesh.material) return;
    c.mesh.material = c.mat;
  }

  update(t, tierName) {
    if (t - this._lastScan > 3500) { this._lastScan = t; this.scan(); }
    this._frame++;
    const tier = String(tierName || "").toUpperCase();
    this.active = !(tier === "HIGH" || tier === "ULTRA");
    if (!this.active) { this.restoreAll(); return; }
    const cam = this.ctx.camera;
    let swapped = 0;
    for (const c of this.candidates) {
      try {
        const d = Math.hypot(c.center.x - cam.position.x, c.center.z - cam.position.z) - (c.radius || 0) * 0.25;
        const wantFar = d > this.far;
        if (wantFar) {
          if (!this.simplified.has(c.orig) && !this.attempted.has(c.orig) && !c.queued) { c.queued = true; this.queue.push(c); }
          const sg = this.simplified.get(c.orig);
          if (sg && !c.swapped) { c.mesh.geometry = sg; c.swapped = true; }
          else if (this.simplified.has(c.orig) && !sg && c.swapped) { c.mesh.geometry = c.orig; c.swapped = false; }
        } else if (d < this.near && c.swapped) {
          c.mesh.geometry = c.orig; c.swapped = false;
        }
        if (c.swapped) swapped++;
      } catch {}
    }
    this.swappedFar = swapped;
    /* idle slices: one decimation at a time, never a hitch */
    this._idleSlice(t);
  }

  stats() {
    return {
      active: this.active, skippedHighAndAbove: !this.active,
      candidates: this.candidates.length, simplified: this.simplifiedCount,
      swappedFar: this.swappedFar, queued: this.queue.length, failed: this.failed,
      failedLog: this.failedLog.slice(), fallbackFullDetail: this.fallbackFullDetail,
      drawCallsAdded: 0, near: this.near, far: this.far,
      approach: "swap geometry on the existing InstancedMesh batches; no new meshes",
    };
  }
}

/* ====================================================================== */
/* density controller (part of the director's ladder)                     */
/* ====================================================================== */

class DensityController {
  constructor(ctx) {
    this.ctx = ctx;
    this.items = [];
    this._lastScan = 0;
    this._lastDensity = 1;
  }
  _scan() {
    const scene = this.ctx.scene;
    const seen = new Set(this.items.map((i) => i.obj));
    scene.traverse((o) => {
      if (!o || seen.has(o)) return;
      const name = String(o.name || "").toLowerCase();
      const isAir = /^air-|mote|spore|pollen|ember|glitter|dust|drizzle|mist|smoke|weather/.test(name);
      const isFlora = /flora|foliage|grass|fern|bush|flower|undergrowth/.test(name);
      if (o.isInstancedMesh && (isAir || isFlora)) {
        if (o === this.ctx.shadows.mesh) return;
        this.items.push({ obj: o, kind: "instances", orig: o.count, items: seen });
      } else if (o.isPoints && isAir) {
        const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
        if (pos && pos.count) this.items.push({ obj: o, kind: "points", orig: pos.count });
        else if (o.geometry && typeof o.geometry.drawRange === "object") this.items.push({ obj: o, kind: "points", orig: 0 });
      } else if (o.isMesh && isFlora && !o.isInstancedMesh) {
        const pos = o.geometry && o.geometry.attributes && o.geometry.attributes.position;
        if (pos && pos.count) this.items.push({ obj: o, kind: "points", orig: pos.count });
      }
      if (seen) seen.add(o);
    });
  }
  apply(def) {
    const t = nowMs();
    if (t - this._lastScan > 4000) { this._lastScan = t; this._scan(); }
    const density = clamp(Number(def.density) || 1, 0.1, 1);
    const particles = clamp(Number(def.particles) || 1, 0.1, 1);
    for (const it of this.items) {
      try {
        if (it.kind === "instances") {
          const n = Math.max(1, Math.floor(it.orig * density));
          it.obj.count = n;
        } else if (it.kind === "points" && it.orig > 0) {
          const n = Math.max(1, Math.floor(it.orig * particles));
          it.obj.geometry.setDrawRange(0, n);
        }
      } catch {}
    }
    this._lastDensity = density;
  }
  restore() {
    for (const it of this.items) {
      try {
        if (it.kind === "instances") it.obj.count = it.orig;
        else if (it.kind === "points" && it.orig > 0) it.obj.geometry.setDrawRange(0, it.orig);
      } catch {}
    }
  }
  stats() {
    return { items: this.items.length, density: this._lastDensity };
  }
}

/* ====================================================================== */
/* pipeline factory                                                       */
/* ====================================================================== */

class PerformancePipeline {
  constructor(opts = {}) {
    this.enabled = true;
    this.opts = opts;
    this.api = window.__wyld || null;
    /* live getters: the game swaps scene / camera / passes when the world starts */
    for (const key of ["scene", "camera", "renderer", "composer", "bloomPass", "gradePass", "sunLight", "renderCtx"]) {
      Object.defineProperty(this, key, { configurable: true, get: () => { (void 0); const a = window.__wyld; return (a && a[key]) || null; } });
    }
    this._sceneSeen = this.ctx ? this.ctx.scene : null;
    this._raf = null;
    this._last = 0;
    this._disposed = false;
    this.errors = {};

    this.director = new SelfHealingQualityDirector(this);
    this.density = new DensityController(this);
    this.shadows = new InstancedContactShadowPool(this);
    this.streamer = new ViewFrustumCellStreamer(this);
    this.vfx = new VFXDistanceFader(this);
    this.batcher = new InstancedPropBatcher(this);
    this.lod = new StaticPropLODSimplifier(this);
    this.pill = new QualityHudPill(this);

    this._installWindowApi();
    this.director.start();
    this.streamer.setTier(this.director.tier);
    this.lod.setTier(this.director.tier, nowMs());
    this.pill.refresh(true);
    this._loop = this._loop.bind(this);
    this._raf = requestAnimationFrame(this._loop);
  }

  _installWindowApi() {
    const self = this;
    window.__PERF583_ACTIVE = true;
    window.__QUALITY_DIRECTOR__ = {
      getReport: () => self.director.getReport(),
      forceTier: (name) => self.forceTier(name),
      setAutoMode: (on) => self.director.setAutoMode(on),
      setPacer: (fps) => self.director.setPacer(fps),
      setDrsEnabled: (on) => self.director.setDrsEnabled(on),
      getDrsEnabled: () => self.director.drsEnabled,
      getTier: () => self.director.tier,
      floorCheck: () => self.director.floorCheck(),
      pipeline: () => self.report(),
    };
    window.__WYLD_PIPELINE = this;
  }

  forceTier(name) {
    const res = this.director.forceTier(name);
    this.streamer.setTier(this.director.tier);
    this.lod.setTier(this.director.tier, nowMs());
    this.director._applyTier(this.director.tier, "force finalize", { record: false });
    this.streamer.setTier(this.director.tier);
    this.pill.refresh(true);
    return res;
  }

  _syncTierSideEffects() {
    const tier = this.director.tier;
    this.streamer.setTier(tier);
    this.lod.setTier(tier, nowMs());
    this.director.ctx.density.apply(this.director._tierDef(tier));
  }

  _loop(t) {
    if (this._disposed) return;
    this._raf = requestAnimationFrame(this._loop);
    const call = (name, fn) => {
      try { fn(); } catch (e) {
        this.errors[name] = String(e && e.stack || e).slice(0, 400);
        this._error = name + ': ' + String(e && e.message || e);
      }
    };
    const liveScene = this.scene;
    if (liveScene && liveScene !== this._sceneSeen) {
      this._sceneSeen = liveScene;
      call('sceneSwap', () => {
        if (this.streamer.resetScene) this.streamer.resetScene();
        if (this.shadows.attach) this.shadows.attach();
        this.vfx._lastScan = 0; this.lod._lastScan = 0; this.batcher._lastScan = 0;
        if (this.director && this.director._rebase) this.director._rebase();
      });
    }
    call('director', () => this.director.tick(t));
    /* if the tier changed inside tick (auto), sync the other components */
    if (!this._lastTier || this._lastTier !== this.director.tier) {
      this._lastTier = this.director.tier;
      call('sync', () => this._syncTierSideEffects());
    }
    if (!this.director.paused && !this.director.loading) {
      if (!this._liveAt) this._liveAt = t;
      call('shadows', () => this.shadows.update(t));
      call('streamer', () => this.streamer.frame(t));
      if (t - this._liveAt > 1500) {
        call('vfx', () => this.vfx.update(t, this.director.tier));
        call('lod', () => this.lod.update(t, this.director.tier));
        if (this.lod._frame % 12 === 0) call('batcher', () => this.batcher.scan());
      }
    }
    call('pill', () => this.pill.refresh(false));
  }

  report() {
    const rep = this.director.getReport();
    const shadows = this.shadows.stats();
    rep.components = {
      streamer: this.streamer.stats(),
      shadows,
      vfx: this.vfx.stats(),
      lod: this.lod.stats(),
      batcher: this.batcher.stats(),
      pill: this.pill.stats(),
      density: this.density.stats(),
    };
    rep.errors = Object.assign({}, this.errors);
    rep.pipeline = { enabled: this.enabled, error: this._error || null, switch: "?pipeline=0", bootedAt: this._bootedAt || null };
    return rep;
  }

  dispose() {
    this._disposed = true;
    try { cancelAnimationFrame(this._raf); } catch {}
    try { window.__PERF583_ACTIVE = false; } catch {}
    try { this.shadows.dispose(); } catch {}
    try { this.density.restore(); } catch {}
    try { this.lod.restoreAll(); } catch {}
    try { if (this.pill.root) this.pill.root.remove(); if (this.pill.panel) this.pill.panel.remove(); } catch {}
  }
}

export function createPerformancePipeline(opts = {}) {
  if (!PIPELINE_ON) return null;
  if (window.__WYLD_PIPELINE) return window.__WYLD_PIPELINE;
  try {
    if (!window.__wyld || !window.__wyld.scene || !window.__wyld.renderer || !window.__wyld.camera) return null;
    const p = new PerformancePipeline(opts);
    p._bootedAt = Date.now();
    return p;
  } catch (e) {
    try { console.error("[PIPELINE583] boot failed", e && e.message); } catch {}
    return null;
  }
}

/* auto-boot: wait for the game's own handles, then do ONE call */
if (PIPELINE_ON && typeof window !== "undefined") {
  const start = () => {
    if (window.__WYLD_PIPELINE) return;
    if (createPerformancePipeline()) return;
    let tries = 0;
    const iv = setInterval(() => {
      if (window.__WYLD_PIPELINE) { clearInterval(iv); return; }
      if (createPerformancePipeline() || ++tries > 1200) clearInterval(iv);
    }, 200);
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}

export { SelfHealingQualityDirector, QualityHudPill, ViewFrustumCellStreamer, InstancedContactShadowPool, VFXDistanceFader, StaticPropLODSimplifier, InstancedPropBatcher, PerformancePipeline, TIERS, TIER_ORDER };
export default { createPerformancePipeline, TIERS, TIER_ORDER, GRAPHICS_KEY };
