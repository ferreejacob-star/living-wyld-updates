/* The auto-throttle.

   Every 1.5 s it looks at the average frame rate. If that average is under
   55 FPS it takes one step down, in this order:
     1. render pixel ratio (the render buffer, never the CSS layout);
     2. shadow map size;
     3. a non-essential pass (bloom).
   It never lowers the base resolution, a material, a normal map or the colour
   grade to gain a frame. Steps are one-way within a session and are recorded
   so the frame report can say what was given up.

   Idle cost: one accumulator and one division per frame. */

const WINDOW_MS = 1500;
const FLOOR_FPS = 55;
const PIXEL_RATIO_MIN = 0.75;
const SHADOW_MIN = 512;

export const THROTTLE_STEPS = ["pixel ratio", "shadow size", "bloom pass"];

let armed = false;
let acc = 0;
let frames = 0;
let step = 0;
let lastFps = 0;
let done = false;
const log = [];

function ctx() {
  const gpu = window.__WYLD_GPU;
  return gpu || null;
}

function lowerPixelRatio(gpu) {
  const renderer = gpu.renderer;
  if (!renderer || typeof renderer.getPixelRatio !== "function") return "no renderer";
  const now = renderer.getPixelRatio();
  if (!(now > PIXEL_RATIO_MIN)) return "already at " + now;
  const next = Math.max(PIXEL_RATIO_MIN, Math.round((now - 0.15) * 100) / 100);
  try {
    const size = { x: 0, y: 0 };
    renderer.getSize(size);
    renderer.setPixelRatio(next);
    if (size.x && size.y) renderer.setSize(size.x, size.y, false);
    if (gpu.composer && typeof gpu.composer.setPixelRatio === "function") gpu.composer.setPixelRatio(next);
  } catch {
    return "pixel ratio failed";
  }
  return now + " -> " + next;
}

function lowerShadows(gpu) {
  const api = window.__wyld;
  const scene = (api && api.scene) || (gpu.renderCtx && gpu.renderCtx.scene) || null;
  if (!scene) return "no scene";
  let changed = 0;
  let size = SHADOW_MIN;
  scene.traverse((o) => {
    if (!o.isLight || !o.shadow || !o.shadow.mapSize) return;
    const now = Math.min(o.shadow.mapSize.x || 0, o.shadow.mapSize.y || 0);
    if (now <= SHADOW_MIN) return;
    size = Math.max(SHADOW_MIN, Math.round(now / 2));
    o.shadow.mapSize.set(size, size);
    if (o.shadow.map) {
      try {
        o.shadow.map.dispose();
      } catch {}
      o.shadow.map = null;
    }
    changed++;
  });
  return changed ? changed + " shadow map(s) -> " + size : "no shadow maps above " + SHADOW_MIN;
}

function dropBloom(gpu) {
  let off = false;
  try {
    const composer = gpu.composer;
    const state = gpu.renderCtx && gpu.renderCtx.state;
    const pass = (state && state.bloomPass) || (composer && composer.bloomPass) || null;
    if (pass) {
      pass.enabled = false;
      off = true;
    }
    if (gpu.renderCtx && gpu.renderCtx.bloom && gpu.renderCtx.bloom.enabled != null) {
      gpu.renderCtx.bloom.enabled = false;
      off = true;
    }
  } catch {}
  return off ? "bloom off" : "no bloom pass found";
}

function take(why) {
  if (step >= THROTTLE_STEPS.length) return null;
  const gpu = ctx();
  if (!gpu) return null;
  const name = THROTTLE_STEPS[step];
  const detail = name === "pixel ratio" ? lowerPixelRatio(gpu) : name === "shadow size" ? lowerShadows(gpu) : dropBloom(gpu);
  step++;
  const entry = { step, name, detail, why, at: Math.round(performance.now()) };
  log.push(entry);
  if (step >= THROTTLE_STEPS.length) done = true;
  return entry;
}

function sample(now) {
  /* build 583: the performance pipeline owns tier changes while it is on */
  if (typeof window !== "undefined" && window.__PERF583_ACTIVE) return;
  const gpu = ctx();
  if (!gpu || !gpu.renderer || typeof gpu.renderer.getPixelRatio !== "function") return;
  if (document.hidden) return;
  const ms = Number(window.__WYLD_FRAME_MS);
  const dt = isFinite(ms) && ms > 0 ? ms : 0;
  if (!dt) return;
  acc += dt;
  frames++;
  if (acc < WINDOW_MS) return;
  lastFps = Math.round((frames / acc) * 1000 * 10) / 10;
  const avg = lastFps;
  acc = 0;
  frames = 0;
  if (done || avg >= FLOOR_FPS) return;
  take("average " + avg + " fps over " + WINDOW_MS / 1000 + " s");
}

export function arm() {
  if (armed) return false;
  armed = true;
  return true;
}

export function throttleState() {
  return { armed, step, done, fps: lastFps, steps: THROTTLE_STEPS.slice(0, step), log: log.slice() };
}

export function resetThrottle() {
  step = 0;
  done = false;
  acc = 0;
  frames = 0;
  lastFps = 0;
  log.length = 0;
}

if (typeof window !== "undefined") {
  arm();
  const loop = () => {
    requestAnimationFrame(loop);
    try {
      sample();
    } catch {}
  };
  requestAnimationFrame(loop);
}
