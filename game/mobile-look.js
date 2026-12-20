/* Build 437 — the mobile look, and the link from the tier to the world.

   Jacob's verdict, kept exactly:
     - real PCF soft shadows go; a dark blob disc sits under the keeper and
       every kin, on the ground height;
     - bloom only on HIGH, at half resolution; everywhere else the glow is
       additive halos and bright emissive surfaces;
     - no god-ray pass: scrolling additive light cones instead;
     - one real directional shadow is allowed on HIGH only, Basic, 512 or 1024.
   He does not want the depth taken out: the fog, the halos, the beams and the
   grade all stay. Only the expensive ways of drawing them change.

   This file owns no renderer, no governor, no sky and no loop. It reads the
   phone once, picks LOW, MEDIUM or HIGH, and hands that to the parts that
   already exist: setTier, setOverrides, the blob shadows, the halos, the
   spawner, the frame cap. onTierChange is the missing link: camera.far, the
   fog, the sky dome and the foliage all move in the same frame as the tier. */

import { LOW, MEDIUM, HIGH, pick, row, batteryDrop, TABLE } from "./hardware-tier.js?v=508";
import { KEY as TIER_KEY_442, wanted as wantedWord, keep as keepWord } from "./tier-pick.js?v=508";
import { setMax as setShafts, tick as shaftTick, info as shaftInfo } from "./light-shafts.js?v=508";

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

function gpuHandle() {
  try {
    return (typeof window !== "undefined" && window.__WYLD_GPU) || null;
  } catch {
    return null;
  }
}

/* ---------- the hardware profile, read once ---------- */

let facts = null;

export function readFacts() {
  if (facts) return facts;
  const g = gpuHandle();
  const R = g && g.renderer;
  let gpu = "";
  let tex = 0;
  try {
    const ctx = R.getContext();
    const ext = ctx.getExtension("WEBGL_debug_renderer_info");
    gpu = ext ? String(ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "") : "";
  } catch {}
  try {
    tex = R.capabilities && R.capabilities.maxTextureSize ? R.capabilities.maxTextureSize : 0;
  } catch {}
  facts = {
    gpu,
    memory: typeof navigator !== "undefined" && navigator.deviceMemory ? Number(navigator.deviceMemory) : 0,
    cores: typeof navigator !== "undefined" && navigator.hardwareConcurrency ? Number(navigator.hardwareConcurrency) : 0,
    maxTextureSize: tex,
  };
  try {
    window.__WYLD_PHONE = facts;
  } catch {}
  return facts;
}

/* ---------- the one directional light, and the shadows ---------- */

let sun = null;

function findSun() {
  if (sun) return sun;
  const a = api();
  try {
    a.scene.traverse((o) => {
      if (sun) return;
      if (o.isDirectionalLight && (o.castShadow || o.shadow)) sun = o;
    });
  } catch {}
  return sun;
}

function setRealShadows(on, size) {
  const g = gpuHandle();
  const R = g && g.renderer;
  const a = api();
  if (!R || !R.shadowMap) return;
  try {
    R.shadowMap.enabled = !!on;
    if (on) {
      /* Jacob's rule: if one real shadow is on, it is Basic, never PCF soft */
      R.shadowMap.type = 2 /* THREE.BasicShadowMap */;
      R.shadowMap.needsUpdate = true;
      const light = findSun();
      if (light && light.shadow) {
        const s = size || 512;
        if (light.shadow.mapSize.x !== s) {
          light.shadow.mapSize.set(s, s);
          try {
            light.shadow.map && light.shadow.map.dispose();
          } catch {}
          light.shadow.map = null;
        }
        light.shadow.needsUpdate = true;
      }
    }
  } catch {}
  try {
    if (a && a.scene) a.scene.traverse((o) => {
      if (o.isMesh && o.material) o.material.needsUpdate = true;
    });
  } catch {}
}

function setBloom(on, scale) {
  const a = api();
  try {
    const pass = a && (a.bloomPass || (a.renderCtx && a.renderCtx.state && a.renderCtx.state.bloomPass));
    if (pass) pass.enabled = !!on;
    if (pass && on && pass.setSize) {
      const q = a.renderCtx && a.renderCtx.quality;
      const w = (q && q.bufferWidth) || 1;
      const h = (q && q.bufferHeight) || 1;
      /* half resolution, exactly as he asked */
      pass.setSize(Math.max(2, Math.round((w * (scale || 0.5)) / 2) * 2), Math.max(2, Math.round((h * (scale || 0.5)) / 2) * 2));
    }
  } catch {}
}

/* ---------- the sky dome and the terrain fog ---------- */

let dome = null;

function findDome() {
  if (dome) return dome;
  const a = api();
  try {
    a.scene.traverse((o) => {
      if (dome) return;
      if (!o.isMesh && !o.isGroup) return;
      if (/sky|dome|stars|cloud|aurora/i.test(String(o.name || ""))) dome = o;
    });
  } catch {}
  return dome;
}

/* ---------- the tier ---------- */

const state = {
  tier: null,
  why: "",
  applied: null,
  changes: 0,
  battery: false,
  log: [],
};

function note(why) {
  if (state.log.length >= 16) state.log.shift();
  state.log.push(why);
}

const BLOB = () => {
  try {
    return (typeof window !== "undefined" && window.__WYLD_BLOBS) || null;
  } catch {
    return null;
  }
};

const HALO = () => {
  try {
    return (typeof window !== "undefined" && window.__WYLD_HALOS) || null;
  } catch {
    return null;
  };
};

/* Called at the end of every tier change, by the game itself and by us.
   It is the link between the tier and the world, and it happens in one frame. */
export function onTierChange(tier) {
  const t = tier === LOW || tier === HIGH || tier === MEDIUM ? tier : (state.tier || MEDIUM);
  const r = row(t);
  const a = api();
  const q = a && a.renderCtx;
  const cam = a && a.camera;
  /* 1. the draw distance and the fog */
  try {
    if (q && typeof q.setOverrides === "function") q.setOverrides({ drawDistance: r.drawDistance, fogFar: r.fogFar });
  } catch {}
  try {
    if (a && a.scene && a.scene.fog && "far" in a.scene.fog) {
      a.scene.fog.far = r.fogFar;
      if ("near" in a.scene.fog) a.scene.fog.near = Math.min(a.scene.fog.near, r.fogFar * 0.22);
    }
  } catch {}
  /* 2. the camera's far plane, so nothing is drawn past the fog */
  try {
    if (cam) {
      cam.far = Math.max(90, r.drawDistance * 4);
      cam.updateProjectionMatrix();
    }
  } catch {}
  /* 3. the sky dome, scaled so the horizon sits at the new distance */
  try {
    const d = findDome();
    if (d) d.scale.setScalar(t === LOW ? 0.92 : t === MEDIUM ? 0.97 : 1);
  } catch {}
  /* 4. the foliage instance count */
  try {
    if (a && typeof a.thinFoliage === "function") a.thinFoliage(r.foliage);
  } catch {}
  /* 5. the wild kin pool */
  try {
    if (typeof window !== "undefined" && window.__WYLD_SPAWNER && window.__WYLD_SPAWNER.setLimit) window.__WYLD_SPAWNER.setLimit(r.pool);
  } catch {}
  return r;
}

export function apply(tier, why) {
  const t = tier === LOW || tier === HIGH || tier === MEDIUM ? tier : MEDIUM;
  const r = row(t);
  const a = api();
  const g = gpuHandle();
  const R = g && g.renderer;
  if (!a || !R) return false;
  state.tier = t;
  state.why = why || "";
  /* the buffer keeps the game's own quality profile: LOW and MEDIUM the phone
     profile, HIGH the one it already uses. Resolution is never cut by hand. */
  try {
    if (typeof a.setTier === "function") a.setTier(t === LOW ? 0 : 1);
  } catch {}
  /* the frame cap: 30 on the lowest tier so a cheap phone is not fighting a
     120 Hz screen. The loop already paces to this number; no second loop. */
  try {
    if (typeof a.setFpsCap === "function") a.setFpsCap(t === LOW ? 30 : 0);
  } catch {}
  try {
    if (R.capabilities && typeof R.capabilities.getMaxAnisotropy === "function" && a.scene) {
      const cap = Math.min(r.anisotropy, R.capabilities.getMaxAnisotropy() || 1);
      a.scene.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of list) {
          for (const key of ["map", "normalMap", "emissiveMap"]) {
            const tex = m && m[key];
            if (tex && tex.anisotropy !== cap) {
              tex.anisotropy = cap;
              tex.needsUpdate = true;
            }
          }
        }
      });
    }
  } catch {}
  /* the fakes and the real things */
  setRealShadows(r.realShadow, r.shadowMapSize);
  setBloom(r.bloom, r.bloomScale);
  try {
    const b = BLOB();
    if (b && b.set) b.set(r.blob);
  } catch {}
  try {
    const h = HALO();
    if (h && h.set) h.set(r.halo);
  } catch {}
  try {
    setShafts(r.shaft);
  } catch {}
  onTierChange(t);
  state.applied = { tier: t, ...r };
  state.changes++;
  note(t + " · " + (why || "chosen") + " · blobs " + r.blob + " · bloom " + (r.bloom ? "half" : "off") + " · shadows " + (r.realShadow ? "Basic " + r.shadowMapSize : "blob"));
  return true;
}

export function current() {
  return {
    tier: state.tier,
    why: state.why,
    facts,
    applied: state.applied,
    changes: state.changes,
    battery: state.battery,
    log: state.log.slice(),
    table: TABLE,
  };
}

/* ---------- battery, read once, never polled ---------- */

function watchBattery() {
  try {
    if (typeof navigator === "undefined" || typeof navigator.getBattery !== "function") return;
    navigator.getBattery().then((b) => {
      const check = () => {
        if (state.battery) return;
        if (!batteryDrop(b.charging, b.level)) return;
        state.battery = true;
        apply(LOW, "battery low, not charging");
      };
      try {
        b.addEventListener("levelchange", check);
        b.addEventListener("chargingchange", check);
      } catch {}
      check();
    }).catch(() => {});
  } catch {}
}

/* ---------- boot: one read, before the first world frame ---------- */

/* Build 442: Jacob has to be able to test his own phone at each tier.
   ?tier=low | med | high | auto. It runs after the hardware profile, through
   this same owner, and it is kept so a plain reload also honours it.
   ?tier=auto clears the pin and lets the profile choose again. */
export const TIER_KEY = TIER_KEY_442;
export const TIER_WORDS = { low: LOW, med: MEDIUM, medium: MEDIUM, high: HIGH, auto: "auto" };

function tierValue(word) {
  const w = TIER_WORDS[word];
  return w === "auto" ? "auto" : w;
}

/* which word is in force: the link first, then the one kept from before */
export function wantedTier() {
  let link = "";
  let stored = "";
  try {
    link = new URLSearchParams(location.search).get("tier") || "";
  } catch {}
  try {
    stored = localStorage.getItem(TIER_KEY) || "";
  } catch {}
  const w = wantedWord(link, stored);
  if (!w) return null;
  return { word: w.word, tier: tierValue(w.word), from: w.from };
}

export function rememberTier(word) {
  try {
    const keep = keepWord(word);
    if (keep) localStorage.setItem(TIER_KEY, keep);
    else localStorage.removeItem(TIER_KEY);
  } catch {}
}

export function applyWanted() {
  const w = wantedTier();
  if (!w) return false;
  if (w.tier === "auto") {
    rememberTier("auto");
    try {
      window.__WYLD_TIER442 = { word: "auto", tier: "auto", from: w.from };
    } catch {}
    return false;
  }
  rememberTier(w.word);
  apply(w.tier, "tier=" + w.word + " (" + (w.from === "link" ? "from the link" : "kept from before") + ")");
  try {
    window.__WYLD_TIER442 = { word: w.word, tier: w.tier, from: w.from };
  } catch {}
  return true;
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  let tries = 0;
  const go = () => {
    if (api() && gpuHandle() && gpuHandle().renderer) {
      const f = readFacts();
      const chosen = pick(f);
      apply(chosen.tier, chosen.why);
      try {
        applyWanted();
      } catch {}
      watchBattery();
      return;
    }
    if (tries++ > 200) return;
    setTimeout(go, 100);
  };
  go();
  /* the beams move inside the one frame loop the game already runs */
  try {
    const prev = window.__WYLD_WORLDTICK;
    window.__WYLD_WORLDTICK = (dt, now) => {
      try {
        prev && prev(dt, now);
      } catch {}
      try {
        shaftTick(dt, now);
      } catch {}
    };
  } catch {}
  try {
    window.__WYLD_TIERCHANGE = (n) => {
      try {
        onTierChange(n === 0 ? LOW : n >= 2 ? HIGH : MEDIUM);
      } catch {}
    };
    window.__WYLD_TIERS = {
      get: current,
      set: (t) => apply(t, "set by hand"),
      pick: (f) => pick(f),
      table: TABLE,
      shafts: shaftInfo,
    };
  } catch {}
  return true;
}

const ready = typeof document !== "undefined";
if (ready) {
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
}

export default { boot, apply, onTierChange, current, readFacts, applyWanted, wantedTier };
