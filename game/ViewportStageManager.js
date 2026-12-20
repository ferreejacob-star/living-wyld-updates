/* Build 517 — one owner of the 16:9 stage.

   The game is authored at 1280x720 and the page is scaled to fit. This module
   holds the only answer to "where is the stage, and what size is it". Everything
   else asks it. Nothing here changes gameplay, the camera or the grade.

   The stage is the body box (the authored 16:9 frame). It is centred, it honours
   the safe-area insets, and it keeps an exact 16:9 ratio: it is fitted by
   "contain", so it is never stretched and never cropped at an edge.

   One resize path runs in a fixed order:
     1. read the stage's own client width and height
     2. camera.aspect and updateProjectionMatrix
     3. pixel ratio, the smaller of the device ratio and the tier's cap
     4. renderer.setSize(w, h, false)
     5. composer.setSize and every pass, the bloom and the output pass included
*/
import * as THREE from "three";

const DESIGN_W = 1280;
const DESIGN_H = 720;
const RATIO = DESIGN_W / DESIGN_H;

const M = {
  ready: false,
  stage: null,
  width: DESIGN_W,
  height: DESIGN_H,
  left: 0,
  top: 0,
  scale: 1,
  dpr: 1,
  cap: 2,
  resizeCount: 0,
  lastOrder: [],
  passLog: [],
};

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* the safe-area insets the browser reports, in CSS pixels of the stage */
function insets() {
  const out = { top: 0, right: 0, bottom: 0, left: 0 };
  try {
    const s = getComputedStyle(document.documentElement);
    for (const k of ["top", "right", "bottom", "left"]) {
      const v = parseFloat(s.getPropertyValue("--wyld-safe-" + k));
      if (Number.isFinite(v)) out[k] = v;
    }
  } catch {}
  return out;
}

/* the pixel-ratio cap that belongs to the tier in play */
function tierCap() {
  let cap = 2;
  try {
    const g = window.__WYLD_GPU;
    const tier = (window.__wyld && window.__wyld.tier) || null;
    const mode = tier && (tier.mode || tier.name);
    if (mode === "low") cap = 1;
    else if (mode === "medium") cap = 1.5;
    else if (g && g.quality && g.quality.mode === "low") cap = 1;
  } catch {}
  return cap;
}

/* the stage's own size and place, in CSS pixels */
export function metrics() {
  const box = M.stage
    ? M.stage.getBoundingClientRect()
    : { left: 0, top: 0, width: DESIGN_W, height: DESIGN_H };
  M.left = box.left;
  M.top = box.top;
  M.width = Math.max(1, box.width);
  M.height = Math.max(1, box.height);
  M.scale = M.width / DESIGN_W;
  return { left: M.left, top: M.top, width: M.width, height: M.height, scale: M.scale, dpr: M.dpr };
}

/* one resize path, in one order */
function apply() {
  const order = [];
  const r = window.__WYLD_GPU && window.__WYLD_GPU.renderer
    ? window.__WYLD_GPU.renderer
    : (window.__WYLD_RENDERER && window.__WYLD_RENDERER()) || null;
  const cam = (window.__wyld && window.__wyld.camera) || null;
  const comp = (window.__wyld && window.__wyld.composer) || null;
  if (!r) return { ok: false, why: "no renderer yet" };

  /* 1. the stage's own size */
  const box = metrics();
  order.push("stage " + Math.round(box.width) + "x" + Math.round(box.height));

  /* 2. the camera */
  if (cam) {
    cam.aspect = box.width / box.height;
    if (typeof cam.updateProjectionMatrix === "function") cam.updateProjectionMatrix();
    order.push("camera.aspect " + cam.aspect.toFixed(4));
  }

  /* 3. the pixel ratio, never above the cap for this tier */
  const dev = typeof devicePixelRatio === "number" && devicePixelRatio > 0 ? devicePixelRatio : 1;
  M.cap = tierCap();
  M.dpr = clamp(Math.min(dev, M.cap), 0.5, 3);
  try { r.setPixelRatio(M.dpr); } catch {}
  order.push("ratio " + M.dpr.toFixed(2) + " of cap " + M.cap);

  /* 4. the drawing buffer: CSS size is left to the layout.
        Another module may size the buffer from the canvas or the window after
        this runs, which is how a phone ended up with a small, blurry buffer.
        The manager keeps the last word: any later setSize gets the stage size. */
  if (!r.__stageWrapped) {
    try {
      const orig = r.setSize.bind(r);
      r.__stageWrapped = true;
      r.setSize = function (w, h, upd) {
        if (M.internal) return orig(w, h, upd);
        return orig(M.width, M.height, false);
      };
      /* the ratio is the smaller of the device ratio and the tier cap, always */
      const origR = r.setPixelRatio ? r.setPixelRatio.bind(r) : null;
      if (origR) r.setPixelRatio = function (v) {
        if (M.internal) return origR(v);
        return origR(M.dpr);
      };
      M.wrapped = true;
    } catch (e) { order.push("wrap failed " + (e && e.message)); }
  }
  M.internal = true;
  try { r.setSize(box.width, box.height, false); } catch (e) { order.push("setSize failed " + (e && e.message)); }
  M.internal = false;
  order.push("setSize " + Math.round(box.width) + "x" + Math.round(box.height));

  /* 5. the composer and every pass, bloom and output included */
  const passes = [];
  if (comp) {
    try { comp.setPixelRatio && comp.setPixelRatio(M.dpr); } catch {}
    try { comp.setSize(box.width, box.height); } catch {}
    const list = Array.isArray(comp.passes) ? comp.passes : [];
    for (const p of list) {
      const name = (p && (p.name || p.constructor && p.constructor.name)) || "pass";
      try {
        if (p && typeof p.setSize === "function") p.setSize(box.width, box.height);
        if (p && p.resolution && p.resolution.set) p.resolution.set(box.width, box.height);
        passes.push(name + " ok");
      } catch (e) {
        passes.push(name + " failed: " + (e && e.message));
      }
    }
    order.push("composer " + list.length + " passes");
  } else {
    order.push("no composer yet");
  }
  if (comp && !passes.length) {
    /* the game keeps the bloom and the output pass beside the composer */
    for (const key of ["bloomPass", "gradePass"]) {
      const p = window.__wyld && window.__wyld[key];
      if (p && typeof p.setSize === "function") {
        try { p.setSize(box.width, box.height); passes.push(key + " ok"); } catch (e) { passes.push(key + " failed"); }
      }
    }
  }
  M.passLog = passes;
  M.lastOrder = order;
  M.resizeCount += 1;
  try {
    document.documentElement.style.setProperty("--stage-w", M.width.toFixed(2) + "px");
    document.documentElement.style.setProperty("--stage-h", M.height.toFixed(2) + "px");
    document.documentElement.style.setProperty("--stage-left", M.left.toFixed(2) + "px");
    document.documentElement.style.setProperty("--stage-top", M.top.toFixed(2) + "px");
    document.documentElement.style.setProperty("--stage-scale", M.scale.toFixed(5));
  } catch {}
  return { ok: true, order, passes, width: M.width, height: M.height, dpr: M.dpr };
}

/* ---- a clean root for every loaded model ------------------------------- */
const _bb = new THREE.Box3();
const boxArr = (b) => (b.isEmpty() ? null : [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z].map((n) => +n.toFixed(4)));

/* every loaded model goes inside a group at scale 1, with its feet at the
   group's own y = 0, so a bar, a shadow blob and a weapon all agree on "ground" */
export function wrapFeet(obj, label) {
  if (!obj) return null;
  if (obj.userData && obj.userData.__feetWrapped) return obj;
  const g = new THREE.Group();
  g.name = (label || obj.name || "model") + "-root";
  g.scale.set(1, 1, 1);
  g.rotation.set(0, 0, 0);
  g.position.set(0, 0, 0);
  g.add(obj);
  g.updateMatrixWorld(true);
  const before = _bb.setFromObject(obj);
  const beforeBox = boxArr(before);
  if (!before.isEmpty()) {
    obj.position.y -= before.min.y;
    g.updateMatrixWorld(true);
  }
  const afterBox = boxArr(_bb.setFromObject(g));
  g.userData.__feetWrapped = true;
  g.userData.boxBefore = beforeBox;
  g.userData.boxAfter = afterBox;
  g.userData.feetY = afterBox ? afterBox[1] : 0;
  g.userData.height = afterBox ? +(afterBox[4] - afterBox[1]).toFixed(4) : 0;
  return g;
}

/* ---- world to screen, one function ------------------------------------- */
const _v = new THREE.Vector3();
const _box = new THREE.Box3();

/* a head offset from the bounding box, never the local position */
export function headOffset(obj, out) {
  const o = out || { x: 0, y: 0, z: 0 };
  try {
    if (obj.updateWorldMatrix) obj.updateWorldMatrix(true, true);
    const b = _box.setFromObject(obj);
    /* build 520: a group can hold parts spread far apart, and its box is then
       useless for a head. When the box is not a body's size, use the pivot. */
    const wide = !b.isEmpty() && (b.max.x - b.min.x > 20 || b.max.z - b.min.z > 20 || b.max.y - b.min.y > 20);
    if (wide) {
      const p = new THREE.Vector3();
      obj.getWorldPosition(p);
      o.x = p.x; o.y = p.y + 1.6; o.z = p.z;
      return o;
    }
    if (!b.isEmpty()) {
      const p = new THREE.Vector3();
      obj.getWorldPosition(p);
      /* build 522: the model was wrapped with its feet at 0, so its own height is
         the truth. A group box can hold effects and say anything. */
      let h522 = 0;
      let n522 = obj;
      while (n522 && !h522) {
        if (n522.userData && n522.userData.height) h522 = n522.userData.height;
        n522 = n522.parent;
      }
      if (h522 > 0.2 && h522 < 8) { o.x = p.x; o.z = p.z; o.y = p.y + h522 * 0.9; return o; }
      /* a head cannot be more than 12 m over the model's own pivot: if the box
         says so, the box holds something that is not the body */
      if (b.max.y - p.y > 12) {
        o.x = p.x; o.y = p.y + 1.6; o.z = p.z;
        return o;
      }
      /* build 521: the head is the top of the body, but a group can hold a
         tall part (a beam, a marker) that is not the body. Cap the head at 3 m
         over the pivot, which is taller than any kin in the game. */
      /* build 521: the world pivot says where the body is; the box only says how
         tall it is. Using the box centre put the bar behind the camera when the
         box held parts spread around the whole zone. */
      o.x = p.x;
      o.z = p.z;
      o.y = Math.min(b.max.y, p.y + 3) + 0.12;
      return o;
    }
  } catch {}
  /* build 521: never the local position. A parent transform puts that metres
     away from where the model is drawn, and the bar then sits off screen. */
  try {
    const p = new THREE.Vector3();
    obj.getWorldPosition(p);
    o.x = p.x; o.y = p.y + 1.2; o.z = p.z;
  } catch {
    o.x = obj.position.x; o.y = obj.position.y + 1.2; o.z = obj.position.z;
  }
  return o;
}

/* the stage is the only size that matters here: the canvas carries the phone's
   pixel ratio, and that is what throws UI off the screen */
export function worldToStageCSS(worldPos, camera, el) {
  const cam = camera || (window.__wyld && window.__wyld.camera);
  /* build 521: a non-finite point is never a position. Use the world pivot. */
  if (!worldPos || !isFinite(worldPos.x) || !isFinite(worldPos.y) || !isFinite(worldPos.z)) {
    if (el) el.style.display = "none";
    return { x: 0, y: 0, visible: false, behind: false, inside: false, bad: true };
  }
  const out = { x: 0, y: 0, visible: false, behind: false, inside: false };
  if (!cam) { if (el) el.style.display = "none"; return out; }
  const box = metrics();
  try {
    _v.set(worldPos.x, worldPos.y, worldPos.z);
    /* the camera must be current before the overlay moves, or the bar lags a frame */
    /* build 521: .project() reads matrixWorldInverse, and that is only refreshed
       during a render. With a stepped loop it was stale, and a point 5 m ahead
       came back thousands of pixels away. Refresh it here, before the plot. */
    if (cam.updateMatrixWorld) cam.updateMatrixWorld(true);
    if (cam.parent && cam.parent.updateMatrixWorld) cam.parent.updateMatrixWorld(true);
    if (cam.matrixWorldInverse && cam.matrixWorld) cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    _v.project(cam);
  } catch { if (el) el.style.display = "none"; return out; }
  if (_v.z > 1) { out.behind = true; if (el) el.style.display = "none"; return out; }
  if (!isFinite(_v.x) || !isFinite(_v.y) || !isFinite(_v.z)) { if (el) el.style.display = "none"; return { x: 0, y: 0, visible: false, behind: false, inside: false, bad: true }; }
  out.x = ((_v.x + 1) / 2) * box.width;
  out.y = ((1 - _v.y) / 2) * box.height;
  /* build 522: a tall thing is on screen, so its bar pins to the top edge and
     stays visible. Hiding is only for behind the camera, or off to the side. */
  /* build 523: the projected y decides. A point inside the view keeps its own
     pixels; only a point outside is pinned to the edge. */
  out.pinned = false;
  const inX = out.x >= 0 && out.x <= box.width;
  if (out.y < 0) { out.y = 0; out.pinned = true; out.above = true; }
  else if (out.y > box.height) { out.y = box.height; out.pinned = true; out.below = true; }
  out.visible = inX && _v.z >= -1;
  out.inside = out.visible;
  if (el) {
    if (!out.visible) { el.style.display = "none"; }
    else {
      el.style.display = "";
      el.style.transform = "translate(-50%, -100%) translate(" + out.x.toFixed(1) + "px, " + out.y.toFixed(1) + "px)";
    }
  }
  return out;
}

/* ---- pointer, one function -------------------------------------------- */
export function clientToNDC(clientX, clientY, camera) {
  const box = metrics();
  const nx = ((clientX - box.left) / box.width) * 2 - 1;
  const ny = -(((clientY - box.top) / box.height) * 2 - 1);
  return { x: nx, y: ny, inside: Math.abs(nx) <= 1 && Math.abs(ny) <= 1, stage: box };
}

/* ---- boot -------------------------------------------------------------- */
let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  M.stage = document.body;
  M.ready = true;

  let t = 0;
  const debounce = (why) => {
    clearTimeout(t);
    t = setTimeout(() => { try { apply(); } catch (e) { try { console.warn("[STAGE] resize failed", e && e.message); } catch {} } }, 90);
    M.lastWhy = why;
  };

  try {
    if (typeof ResizeObserver === "function" && document.body) {
      const ro = new ResizeObserver(() => debounce("observer"));
      ro.observe(document.body);
      M.ro = ro;
    }
  } catch {}
  addEventListener("resize", () => debounce("resize"), { passive: true });
  addEventListener("orientationchange", () => debounce("orientation"), { passive: true });
  try { if (window.visualViewport) window.visualViewport.addEventListener("resize", () => debounce("visualViewport"), { passive: true }); } catch {}

  /* the game's own scaler runs first on a frame; this catches up after it */
  let n = 0;
  const tick = setInterval(() => {
    n += 1;
    if (window.__WYLD_GPU && window.__WYLD_GPU.renderer) { clearInterval(tick); apply(); }
    else if (n > 240) clearInterval(tick);
  }, 250);
  setTimeout(() => { try { apply(); } catch {} }, 1500);
  setTimeout(() => { try { apply(); } catch {} }, 4500);
  addEventListener("visibilitychange", () => { try { apply(); } catch {} });

  window.__STAGE517 = {
    metrics, apply, worldToStageCSS, clientToNDC, headOffset, wrapFeet,
    state: () => ({ ...M, stage: undefined, ro: undefined, passLog: M.passLog, order: M.lastOrder }),
  };
  return true;
}

export default { boot, apply, metrics, worldToStageCSS, clientToNDC, headOffset, wrapFeet };
