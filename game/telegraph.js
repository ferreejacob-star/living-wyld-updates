/* Incoming strike telegraph and hit recoil, on one shared lean channel.

   The ring: a warm ring on the ground where an enemy blow will fall.
   The recoil: the kin that takes the blow leans back and settles.

   One quad, one material, one draw call, reused for every attack and never
   rebuilt. Both channels write rotation.x of a kin through the same small
   fixed set of channel records, so a telegraph lean and a recoil on the same
   kin add up instead of fighting, and every channel stores the exact angle it
   found so it can put it back.

   The frame loop runs only while a ring or a recoil is live. */

import * as THREE from "three";
import {
  progress,
  ringScale,
  ringAlpha,
  leanAngle,
  shouldTelegraph,
  expiry,
  recoilAngle,
  clampWeight,
  weightOf,
  RECOIL_MS,
} from "./telegraph-math.js?v=508";

const COLOUR = 0xffe6bd; /* the light end of the palette: warm, not white */
const MAX_LEAN = 0.13;
const MAX_RECOIL = 0.26;
const CHANNELS = 4;

const VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAG = `
  uniform vec3 uColour;
  uniform float uAlpha, uSoft;
  varying vec2 vUv;
  void main() {
    float d = length(vUv * 2.0 - 1.0);
    float inner = smoothstep(0.52, 0.70, d);
    float outer = 1.0 - smoothstep(0.86, 1.0, d);
    float band = inner * outer;
    /* the soft edge is the first thing a phone tier gives up */
    float edge = mix(step(0.001, band), band, uSoft);
    if (uAlpha <= 0.001 || edge <= 0.001) discard;
    gl_FragColor = vec4(uColour * (0.75 + 0.45 * d), uAlpha * edge);
  }
`;

const state = {
  mesh: null,
  material: null,
  geometry: null,
  armed: false,
  start: 0,
  impact: 0,
  radius: 1,
  ringGroup: null,
  reason: "",
  raf: 0,
  soft: 1,
  alpha: 0,
  scale: 1,
  built: 0,
  fired: 0,
  lean: 0,
};

/* fixed pool: a kin is picked up on first use and dropped when it settles */
const channels = [];
for (let i = 0; i < CHANNELS; i++) {
  channels.push({ group: null, base: 0, lean: 0, recoil: 0, at: 0, dur: 0, weight: 0, on: false });
}

const tmpPos = new THREE.Vector3();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

function tierNow() {
  try {
    const q = window.__WYLD_GPU && window.__WYLD_GPU.quality;
    if (q && q.tier) return q.tier;
  } catch {}
  return "pc";
}

function channelFor(group) {
  if (!group) return null;
  for (const c of channels) if (c.group === group) return c;
  for (const c of channels) {
    if (!c.group) {
      c.group = group;
      c.base = Number(group.rotation && group.rotation.x) || 0;
      c.lean = 0;
      c.recoil = 0;
      c.on = false;
      return c;
    }
  }
  return null; /* four kin at once is already more than one fight has */
}

function dropChannel(c) {
  if (!c || !c.group) return;
  try {
    c.group.rotation.x = c.base;
  } catch {}
  c.group = null;
  c.lean = 0;
  c.recoil = 0;
  c.on = false;
}

function writeChannel(c) {
  if (!c || !c.group) return;
  try {
    c.group.rotation.x = c.base + c.lean + c.recoil;
  } catch {}
}

function ringParent(group) {
  return (group && group.parent) || null;
}

function build(parent) {
  if (!state.mesh) {
    state.geometry = new THREE.PlaneGeometry(2, 2);
    state.material = new THREE.ShaderMaterial({
      uniforms: {
        uColour: { value: new THREE.Color(COLOUR) },
        uAlpha: { value: 0 },
        uSoft: { value: 1 },
      },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      fog: false,
      toneMapped: false,
    });
    state.mesh = new THREE.Mesh(state.geometry, state.material);
    state.mesh.name = "strike-telegraph";
    state.mesh.rotation.x = -Math.PI / 2;
    state.mesh.renderOrder = 3;
    state.mesh.frustumCulled = false;
    state.mesh.visible = false;
    state.mesh.matrixAutoUpdate = true;
    state.built++;
  }
  if (parent && state.mesh.parent !== parent) {
    if (state.mesh.parent) state.mesh.parent.remove(state.mesh);
    parent.add(state.mesh);
  }
}

function stopRing(reason) {
  const was = state.armed;
  state.armed = false;
  state.alpha = 0;
  state.lean = 0;
  state.reason = String(reason || "clear");
  if (state.material) state.material.uniforms.uAlpha.value = 0;
  if (state.mesh) state.mesh.visible = false;
  const ch = channelFor(state.ringGroup);
  if (ch) {
    ch.lean = 0;
    writeChannel(ch);
  }
  state.ringGroup = null;
  return was;
}

function clear(reason) {
  return stopRing(reason || "clear");
}

function clearAll(reason) {
  stopRing(reason || "clear-all");
  for (const c of channels) dropChannel(c);
  if (state.raf) {
    try {
      cancelAnimationFrame(state.raf);
    } catch {}
    state.raf = 0;
  }
}

function frame(now) {
  state.raf = 0;
  const t = typeof now === "number" ? now : performance.now();
  let busy = false;

  if (state.armed) {
    if (t >= expiry(state.impact)) {
      clear("expire");
    } else {
      const p = progress(t, state.start, state.impact);
      const soft = state.soft > 0.5;
      state.scale = ringScale(p);
      state.alpha = ringAlpha(p, soft);
      const s = state.radius * 2 * state.scale;
      if (state.mesh) {
        state.mesh.scale.set(s, s, 1);
        state.mesh.visible = true;
        if (state.material) {
          state.material.uniforms.uAlpha.value = state.alpha;
          state.material.uniforms.uSoft.value = soft ? 1 : 0;
        }
      }
      const ringCh = channelFor(state.ringGroup);
      if (ringCh) {
        state.lean = leanAngle(p, MAX_LEAN);
        ringCh.lean = state.lean;
        writeChannel(ringCh);
      }
      if (t >= state.impact) clear("land");
      else busy = true;
    }
  }

  for (const c of channels) {
    if (!c.group || !c.on) continue;
    const p = progress(t, c.at, c.at + c.dur);
    c.recoil = recoilAngle(p, c.weight, MAX_RECOIL);
    writeChannel(c);
    if (p >= 1) {
      c.recoil = 0;
      c.on = false;
      if (c.lean === 0) {
        dropChannel(c);
      } else {
        writeChannel(c);
      }
    } else {
      busy = true;
    }
  }

  if (busy && !state.raf) state.raf = requestAnimationFrame(frame);
}

function arm({ group, at, radius = 1, impactAt = 0, leadMs } = {}) {
  if (!group || !at) return false;
  const tier = tierNow();
  state.soft = tier === "mobile" ? 0 : 1;
  try {
    group.getWorldPosition(tmpPos);
    const dx = Number(at.x) - tmpPos.x;
    const dz = Number(at.z) - tmpPos.z;
    const dist = Math.hypot(dx, dz);
    if (!isFinite(dist) || dist < 1e-4) return false;
    group.getWorldQuaternion(tmpQuat);
    tmpEuler.setFromQuaternion(tmpQuat, "YXZ");
    /* the game faces a kin with rotation.y = atan2(dx, dz), so +Z is its front */
    const fx = Math.sin(tmpEuler.y);
    const fz = Math.cos(tmpEuler.y);
    const dot = (fx * dx + fz * dz) / dist;
    if (!shouldTelegraph({ dot, dist })) return false;
  } catch {
    return false;
  }
  const parent = ringParent(group);
  if (!parent) return false;
  const now = performance.now();
  const lead = Number(leadMs) > 0 ? Number(leadMs) : Math.max(120, Number(impactAt) - now);
  const impact = Number(impactAt) > now ? Number(impactAt) : now + lead;
  build(parent);
  if (!state.mesh) return false;
  const ch = channelFor(group);
  if (!ch) return false;
  state.armed = true;
  state.ringGroup = group;
  state.start = now;
  state.impact = impact;
  state.radius = Math.max(0.35, Number(radius) || 1);
  state.reason = "armed";
  state.lean = 0;
  ch.lean = 0;
  try {
    const local = new THREE.Vector3(Number(at.x) || 0, Number(at.y) || 0, Number(at.z) || 0);
    parent.worldToLocal(local);
    local.y += 0.02;
    state.mesh.position.copy(local);
  } catch {}
  state.mesh.visible = true;
  state.mesh.scale.setScalar(state.radius * 2 * ringScale(0));
  if (state.material) {
    state.material.uniforms.uAlpha.value = ringAlpha(0, state.soft > 0.5);
    state.material.uniforms.uSoft.value = state.soft > 0.5 ? 1 : 0;
  }
  state.fired++;
  if (!state.raf) state.raf = requestAnimationFrame(frame);
  return true;
}

/* one blow landing on one kin */
function recoil({ group, weight = 0.6 } = {}) {
  if (!group || !group.rotation) return false;
  const ch = channelFor(group);
  if (!ch) return false;
  ch.at = performance.now();
  ch.dur = RECOIL_MS;
  ch.weight = clampWeight(weight);
  ch.on = true;
  ch.recoil = 0;
  if (!state.raf) state.raf = requestAnimationFrame(frame);
  return true;
}

function probe() {
  let leaning = 0;
  let recoiling = 0;
  for (const c of channels) {
    if (c.group && c.lean !== 0) leaning++;
    if (c.group && c.on) recoiling++;
  }
  return {
    armed: state.armed,
    reason: state.reason,
    alpha: Math.round(state.alpha * 1000) / 1000,
    scale: Math.round(state.scale * 1000) / 1000,
    lean: Math.round(state.lean * 1000) / 1000,
    soft: state.soft,
    built: state.built,
    fired: state.fired,
    visible: !!(state.mesh && state.mesh.visible),
    leaning,
    recoiling,
    channels: channels.filter((c) => c.group).length,
  };
}

function dispose() {
  clearAll("dispose");
  if (state.mesh && state.mesh.parent) state.mesh.parent.remove(state.mesh);
  try {
    state.geometry && state.geometry.dispose();
    state.material && state.material.dispose();
  } catch {}
  state.mesh = null;
  state.material = null;
  state.geometry = null;
  state.ringGroup = null;
}

try {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearAll("hidden");
  });
  window.addEventListener("pagehide", () => clearAll("pagehide"));
  window.addEventListener("wyld-region", () => clearAll("region"));
} catch {}

window.__WYLD_TELEGRAPH = { arm, clear, clearAll, recoil, probe, dispose, weightOf };

export { arm, clear, clearAll, recoil, probe, dispose, weightOf };
