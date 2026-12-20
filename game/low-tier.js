/* Build 432 — the LOW-PHONE tier.

   This is the lowest setting the game has, for a phone that cannot hold the
   approved look. It is OFF by default. Nothing here changes the picture until
   somebody asks for it, in the graphics menu or with ?tier=low.

   What it spends, in this order:
     1. the render buffer (pixel ratio down, the CSS layout untouched);
     2. real shadow maps (off — a blend shadow takes their place);
     3. the draw distance and the grass, through the game's own tier 0;
     4. only if that is still not enough, bloom (off).
   The colour grade, the sun shafts in the grade shader and the sky stay,
   because they are what makes the place look like itself.

   The blend shadows are one InstancedMesh, one texture and one material for
   every character. Six of them are stamped per frame, taking turns, and the
   height comes from the ground the game already knows. There is no raycast.

   The governor reads the frame time the game already publishes. It steps into
   this tier only after five seconds over budget, and back out only after
   twelve seconds of headroom. No second change inside twenty seconds, and no
   more than three drops a session, so it cannot flap. If the keeper chose the
   tier by hand, the governor never moves it.

   Everything 431 added — the clamp, the single frame loop, the guard, the
   pools, the 1% low rows, the sweep — is untouched. */

import * as THREE from "three";
import { BUDGET, newState, decide } from "./low-budget.js?v=508";

export { BUDGET, newState, decide };

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const WANT_LOW = /^(low|low-phone|lowphone|potato)$/i.test(q.get("tier") || "");

export const LABEL = "LOW-PHONE";

/* ---------- the game's handles ---------- */

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

function gpu() {
  try {
    return (typeof window !== "undefined" && window.__WYLD_GPU) || null;
  } catch {
    return null;
  }
}

function renderer() {
  const a = api();
  const g = gpu();
  return (g && g.renderer) || (a && a.renderer) || null;
}

function composer() {
  const a = api();
  const g = gpu();
  return (g && g.composer) || (a && a.composer) || null;
}

function bloom() {
  const a = api();
  const g = gpu();
  const state = g && g.renderCtx && g.renderCtx.state;
  return (state && state.bloomPass) || (a && a.bloomPass) || null;
}

function groundAt(x, z) {
  const a = api();
  try {
    if (a && a.terrain && typeof a.terrain.heightAt === "function") {
      const y = a.terrain.heightAt(x, z);
      if (isFinite(y)) return y;
    }
  } catch {}
  return 0;
}

/* ---------- blend shadows: one mesh, one texture, six stamps a frame ---------- */

const CAP = 256; /* build 437: one instanced draw for the whole crowd */
const NEAR = 34; /* past this a blend shadow is not drawn */
const PER_FRAME = 6; /* casters stamped every frame, besides the keeper and kin: 50+ kin never spike a frame */

/* build 437: the tier can ask for blob shadows without taking the whole
   LOW-PHONE tier. One switch, one cap, one draw call. */
let blobOn = false;
let blobMax = CAP;

const shadow = {
  mesh: null,
  tex: null,
  mat: null,
  geo: null,
  scene: null,
  list: [],
  cursor: 0,
  lastGather: -1e9,
  writes: 0,
};

const tmpV = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpC = new THREE.Color();

/* the same soft disc the contact shadows use: white in the middle, fading to
   the edge, so multiply blending darkens the middle and leaves the rim alone */
function blobTexture(size, core) {
  const n = Math.max(8, size | 0);
  const data = new Uint8Array(n * n * 4);
  const c = Math.max(0, Math.min(1, core));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = ((x + 0.5) / n) * 2 - 1;
      const dz = (((y + 0.5) / n) * 2 - 1) * 1.22;
      const d = Math.min(1, Math.hypot(dx, dz));
      const t = d <= c ? 0 : (d - c) / (1 - c);
      const s = t * t * (3 - 2 * t);
      const v = Math.round(255 * (0.3 + 0.7 * s));
      const i = (y * n + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function buildShadows() {
  if (shadow.mesh) return shadow.mesh;
  const a = api();
  const scene = a && a.scene;
  if (!scene) return null;
  try {
    shadow.tex = blobTexture(64, 0.32);
    shadow.geo = new THREE.PlaneGeometry(1, 1);
    shadow.geo.rotateX(-Math.PI / 2);
    shadow.mat = new THREE.MeshBasicMaterial({
      map: shadow.tex,
      blending: THREE.MultiplyBlending,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -4,
    });
    const mesh = new THREE.InstancedMesh(shadow.geo, shadow.mat, CAP);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = "low-phone-shadows";
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.setColorAt(0, tmpC.setRGB(1, 1, 1));
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    shadow.mesh = mesh;
    shadow.scene = scene;
  } catch {
    disposeShadows();
    return null;
  }
  return shadow.mesh;
}

function disposeShadows() {
  const m = shadow.mesh;
  if (m) {
    try {
      if (m.parent) m.parent.remove(m);
    } catch {}
    try {
      m.dispose();
    } catch {}
  }
  for (const k of ["geo", "mat", "tex"]) {
    try {
      if (shadow[k]) shadow[k].dispose();
    } catch {}
    shadow[k] = null;
  }
  shadow.mesh = null;
  shadow.scene = null;
  shadow.list.length = 0;
  shadow.cursor = 0;
}

function addCaster(list, obj, radius) {
  if (!obj || list.length >= CAP) return;
  for (let i = 0; i < list.length; i++) if (list[i].obj === obj) return;
  list.push({ obj, radius });
}

/* The casters, gathered twice a second: the keeper, the kin and the wild kin
   near the keeper. Slots follow the list order, so a slot can change owner at
   most every half second, and only six slots are rewritten in a frame. */
function gather(now) {
  const a = api();
  if (!a || !shadow.mesh) return;
  if (now - shadow.lastGather < 500) return;
  shadow.lastGather = now;
  const next = [];
  const player = a.player;
  const pos = player && player.pos;
  addCaster(next, player && player.root, 0.62);
  const kin = a.partner;
  try {
    if (kin && kin.visible !== false) addCaster(next, kin, 0.5);
  } catch {}
  const wilds = a.wilds || [];
  for (let i = 0; i < wilds.length && next.length < CAP; i++) {
    const w = wilds[i];
    if (!w || !w.group || w.group.visible === false || w.alive === false) continue;
    if (pos) {
      const dx = w.group.position.x - pos.x;
      const dz = w.group.position.z - pos.z;
      if (dx * dx + dz * dz > NEAR * NEAR) continue;
    }
    addCaster(next, w.group, 0.56);
  }
  shadow.list.length = 0;
  for (const c of next) shadow.list.push(c);
  const mesh = shadow.mesh;
  /* a region swap or a scene rebuild must not leave the shadows behind */
  if (a.scene && mesh.parent !== a.scene) {
    try {
      mesh.parent && mesh.parent.remove(mesh);
      a.scene.add(mesh);
    } catch {}
  }
  /* slots that lost their caster are folded away, not left behind */
  for (let i = shadow.list.length; i < CAP; i++) {
    tmpM.makeScale(0, 1, 0);
    tmpM.setPosition(0, -999, 0);
    mesh.setMatrixAt(i, tmpM);
  }
  mesh.count = shadow.list.length;
}

function stamp(i) {
  const mesh = shadow.mesh;
  const c = shadow.list[i];
  if (!mesh || !c || !c.obj) return;
  try {
    c.obj.getWorldPosition(tmpV);
  } catch {
    return;
  }
  const y = groundAt(tmpV.x, tmpV.z);
  const s = c.radius * 2;
  tmpM.makeScale(s, 1, s * 1.12);
  tmpM.setPosition(tmpV.x, y + 0.02, tmpV.z);
  mesh.setMatrixAt(i, tmpM);
  shadow.writes++;
}

function tick(now) {
  if (!blobOn && !(state.on && state.stage >= 1)) return;
  if (!shadow.mesh && !buildShadows()) return;
  gather(now);
  const list = shadow.list;
  const cap = Math.max(0, Math.min(CAP, blobOn ? blobMax : CAP));
  if (!list.length) {
    shadow.mesh.visible = false;
    return;
  }
  /* the keeper and the kin every frame, because the eye follows them */
  stamp(0);
  if (list.length > 1) stamp(1);
  for (let i = 0; i < PER_FRAME && list.length > 2; i++) {
    shadow.cursor = 2 + ((shadow.cursor + 1) % (list.length - 2));
    stamp(shadow.cursor);
  }
  const shown = Math.min(list.length, cap);
  if (!shown) { shadow.mesh.visible = false; return; }
  shadow.mesh.count = shown;
  shadow.mesh.visible = true;
  shadow.mesh.instanceMatrix.needsUpdate = true;
}

/* ---------- applying the tier ---------- */

const state = {
  ...newState(),
  applied: null,
  prevTier: null,
  prevMode: null,
  shadowWas: null,
  bloomWas: null,
  ratioWas: null,
  log: [],
};

function note(why) {
  if (state.log.length >= 12) state.log.shift();
  state.log.push(why);
}

function setRatio(r) {
  const R = renderer();
  if (!R || typeof R.getPixelRatio !== "function") return false;
  try {
    const now = R.getPixelRatio();
    if (!(now > 0)) return false;
    if (state.ratioWas == null) state.ratioWas = now;
    const size = { x: 0, y: 0 };
    R.getSize(size);
    R.setPixelRatio(r);
    if (size.x && size.y) R.setSize(size.x, size.y, false);
    const c = composer();
    if (c) {
      if (typeof c.setPixelRatio === "function") c.setPixelRatio(r);
      if (typeof c.setSize === "function") c.setSize(size.x || 1, size.y || 1);
    }
    return true;
  } catch {
    return false;
  }
}

function apply(stage) {
  const a = api();
  const R = renderer();
  if (!a || !R || typeof a.setTier !== "function") return false;
  const q0 = a.quality || {};
  if (state.prevTier == null) state.prevTier = q0.tier;
  if (state.prevMode == null) state.prevMode = q0.mode || "high";
  /* the game's own lowest tier first: draw distance, grass, shadow size and
     the bloom strength all follow from it */
  if (q0.tier !== 0) {
    try {
      a.setTier(0);
    } catch {}
  }
  state.on = true;
  state.stage = stage;
  state.changedAt = performance.now();

  /* 1. a smaller buffer. 0.7 of the phone's own ratio is soft, not blurred,
        and it is the cheapest frame the game can buy. */
  setRatio(0.7);

  /* 2. real shadows off; the blend shadows take over */
  try {
    if (state.shadowWas == null) state.shadowWas = R.shadowMap.enabled;
    R.shadowMap.enabled = false;
  } catch {}
  if (!buildShadows()) note("the blend shadows could not be built");

  /* 3. bloom only when the first three steps were not enough */
  const bp = bloom();
  if (bp) {
    if (state.bloomWas == null) state.bloomWas = bp.enabled;
    bp.enabled = stage >= 2 ? false : true;
  }
  state.applied = { stage, ratio: 0.7, shadows: false, bloom: !!(bp && bp.enabled) };
  a.lowTier = state.on;
  note("on · stage " + stage + " · shadows off · ratio 0.70" + (stage >= 2 ? " · bloom off" : " · bloom kept"));
  return true;
}

function restore() {
  const a = api();
  const R = renderer();
  const bp = bloom();
  state.on = false;
  state.stage = 0;
  state.changedAt = performance.now();
  if (bp && state.bloomWas != null) {
    try {
      bp.enabled = state.bloomWas;
    } catch {}
  }
  if (R && state.shadowWas != null) {
    try {
      R.shadowMap.enabled = state.shadowWas;
      R.shadowMap.needsUpdate = true;
    } catch {}
  }
  /* the game's own mode puts the buffer, the shadows and the bloom back */
  try {
    if (a && typeof a.setQualityMode === "function" && state.prevMode) a.setQualityMode(state.prevMode, false);
    else if (a && typeof a.setTier === "function" && state.prevTier != null) a.setTier(state.prevTier);
  } catch {}
  /* and if the mode was already the lowest, the buffer still needs its size */
  if (R && state.ratioWas != null) {
    try {
      const now = R.getPixelRatio();
      if (now < state.ratioWas - 0.001) setRatio(state.ratioWas);
    } catch {}
  }
  disposeShadows();
  if (a) a.lowTier = false;
  note("off · back to " + (state.prevMode || "the saved setting"));
}

export function setLowPhone(on, why) {
  const want = !!on;
  if (want === state.on) return state.on;
  if (want) {
    if (!apply(1)) {
      note("the game is not ready for this tier yet");
      return state.on;
    }
  } else {
    restore();
  }
  /* a choice by hand is never overruled by the governor, and it does not count
     against the three automatic drops */
  state.pinned = want;
  if (want) state.entries = 0;
  try {
    localStorage.setItem("wyld.lowphone", want ? "on" : "off");
  } catch {}
  paintButton();
  if (why) note(why);
  return state.on;
}

export function toggle() {
  return setLowPhone(!state.on, state.on ? "turned off by hand" : "turned on by hand");
}

/* ---------- the governor ---------- */

const SAMPLE_MS = 250;
let timer = 0;

/* build 437: the mobile look asks for N blob shadows and one draw call */
export function setBlobs(max, on) {
  blobMax = Math.max(0, Math.min(CAP, max | 0));
  blobOn = on === undefined ? (max | 0) > 0 : !!on;
  if (!blobOn && shadow.mesh) shadow.mesh.visible = false;
  if (blobOn && !shadow.mesh) buildShadows();
  return { on: blobOn, max: blobMax, cap: CAP };
}

export function governorTick(ms, now, dt) {
  const out = decide(state, ms, dt == null ? SAMPLE_MS : dt, BUDGET, now);
  if (out.action === "enter") {
    apply(1);
    state.entries++;
    state.pinned = false;
    paintButton();
    note("the frame rate was too low, so " + LABEL + " stepped in");
  } else if (out.action === "stage") {
    apply(2);
    paintButton();
    note("still slow, so bloom went too");
  } else if (out.action === "leave") {
    restore();
    state.pinned = false;
    paintButton();
    note("the frame rate recovered, so " + LABEL + " stepped back out");
  }
  return out;
}

function startGovernor() {
  if (timer) return;
  timer = setInterval(() => {
    try {
      if (document.hidden) return;
      if (!api()) return;
      if (state.pinned && state.on) return; /* a choice by hand is left alone */
      const ms = Number(window.__WYLD_FRAME_MS);
      if (!isFinite(ms) || ms <= 0) return;
      const now = performance.now();
      governorTick(ms, now, SAMPLE_MS);
    } catch {}
  }, SAMPLE_MS);
}

/* ---------- the button in the graphics menu ---------- */

function paintButton() {
  const b = document.getElementById("btnLowPhone");
  if (!b) return;
  b.textContent = "LOW-PHONE · " + (state.on ? "ON" : "OFF");
  b.setAttribute("aria-pressed", state.on ? "true" : "false");
  b.style.borderColor = state.on ? "#ffb06699" : "";
  b.style.color = state.on ? "#ffe6c4" : "";
}

function mountButton() {
  if (typeof document === "undefined" || document.getElementById("btnLowPhone")) return;
  const row = document.getElementById("resBar");
  const anchor = document.getElementById("btnQuality");
  if (!row || !anchor) return;
  const b = document.createElement("button");
  b.type = "button";
  b.id = "btnLowPhone";
  b.className = "ghost";
  b.title = "The lowest setting. Soft picture, no real shadows, shadows drawn as blends under the characters.";
  b.textContent = "LOW-PHONE · OFF";
  b.style.marginTop = "6px";
  b.onclick = () => toggle();
  if (anchor.parentNode) anchor.parentNode.insertBefore(b, anchor.nextSibling);
  else row.appendChild(b);
  paintButton();
}

/* picking any other setting in the menu turns this one off first, so the two
   buttons never disagree about what is on screen */
function guardQualityButton() {
  const b = document.getElementById("btnQuality");
  if (!b || b.__lowGuard) return;
  b.__lowGuard = true;
  b.addEventListener(
    "click",
    () => {
      if (state.on) {
        state.pinned = true;
        restore();
        state.pinned = false;
        try {
          localStorage.setItem("wyld.lowphone", "off");
        } catch {}
        paintButton();
      }
    },
    true,
  );
}

/* ---------- boot ---------- */

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined" || typeof document === "undefined") return false;
  booted = true;
  try {
    window.__WYLD_LOWTICK = tick;
    window.__WYLD_LOWTIER = {
      label: LABEL,
      get on() {
        return state.on;
      },
      get stage() {
        return state.stage;
      },
      set: (on) => setLowPhone(on, "set by hand"),
      toggle,
      decide,
      budget: BUDGET,
      state: () => ({
        on: state.on,
        stage: state.stage,
        pinned: state.pinned,
        entries: state.entries,
        hot: Math.round(state.hot),
        cool: Math.round(state.cool),
        applied: state.applied,
        log: state.log.slice(),
      }),
      measure: () => cost(),
    };
    window.__WYLD_BLOBS = {
      set: (max, on) => setBlobs(max, on),
      get: () => ({ on: blobOn, max: blobMax, cap: CAP, drawn: shadow.mesh && shadow.mesh.visible ? shadow.mesh.count : 0, draws: shadow.mesh && shadow.mesh.visible ? 1 : 0 }),
    };
  } catch {}

  const add = () => {
    mountButton();
    guardQualityButton();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add, { once: true });
  else add();

  /* the menu is built later, so look again after the world opens */
  const poll = setInterval(() => {
    try {
      mountButton();
      guardQualityButton();
      if (document.getElementById("btnLowPhone")) clearInterval(poll);
    } catch {}
  }, 1000);
  setTimeout(() => clearInterval(poll), 120000);

  startGovernor();

  const wanted = WANT_LOW || (() => {
    try {
      return localStorage.getItem("wyld.lowphone") === "on";
    } catch {
      return false;
    }
  })();

  if (wanted) {
    state.pinned = true;
    const wait = (n) => {
      if (api() && renderer() && apply(1)) {
        state.pinned = true;
        paintButton();
        note(WANT_LOW ? "asked for by the address (?tier=low)" : "asked for by the saved setting");
        return;
      }
      if (n > 240) return;
      setTimeout(() => wait(n + 1), 500);
    };
    setTimeout(() => wait(0), 600);
  }
  return true;
}

/* ---------- cost, from the counters the game already keeps ---------- */

export function cost() {
  const a = api();
  const R = renderer();
  const info = R && R.info;
  if (!info) return { measured: false, why: "no renderer counters yet" };
  const bp = bloom();
  let shadowCasters = 0;
  let shadowLights = 0;
  try {
    if (a && a.scene) {
      a.scene.traverse((o) => {
        if (o.isLight && o.castShadow) shadowLights++;
        if (o.castShadow && o.isMesh) shadowCasters++;
      });
    }
  } catch {}
  return {
    measured: true,
    tier: state.on ? LABEL + (state.stage >= 2 ? " · bare" : "") : (a && a.quality && a.quality.mode) || "unknown",
    on: state.on,
    stage: state.stage,
    calls: info.render ? info.render.calls : null,
    triangles: info.render ? info.render.triangles : null,
    pixelRatio: R ? +R.getPixelRatio().toFixed(2) : null,
    shadows: R ? !!R.shadowMap.enabled : null,
    shadowLights,
    shadowCasters,
    blendShadows: shadow.mesh && shadow.mesh.visible ? shadow.mesh.count : 0,
    blendDraws: shadow.mesh && shadow.mesh.visible ? 1 : 0,
    bloom: bp ? !!bp.enabled : null,
    drawsForShadows: 0,
  };
}

export default { boot, setLowPhone, toggle, decide, cost, setBlobs, BUDGET, LABEL };
