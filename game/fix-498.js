/* Build 498 — which render path ran, and the thinning of far foliage.

   1. The path. A software renderer (SwiftShader, llvmpipe, a VM) cannot draw the
      composite: its target comes back black. So the path is chosen by the GL, said
      out loud in the log every run, and shown in `__WYLD_PATH`:
        - software: the scene is drawn straight, and a page-level three-band tint
          stands in for the grade. No bloom (it needs the target).
        - real GPU: the full composite, bloom and grade, as built.
      If the composite ever paints black on a real GPU, the loop's guard falls back
      and logs it — never silent.

   2. The waste. The foliage is instanced but it carries 1.9 M triangles in instance
      COUNT. `thinFar(k)` sorts each foliage mesh by distance from the world centre
      and keeps the nearest k of them. Nothing is re-modelled: same geometry, same
      material, same texture, fewer distant blades. `restore()` puts them all back.

   No new art, no new material, no new draw call. */

const S = { booted: false, path: "", why: "", thinned: [], base: null, log: [] };

function scene() { try { return window.__WYLD_SCENE ? window.__WYLD_SCENE() : null; } catch { return null; } }
function renderer() { try { return window.__WYLD_RENDERER ? window.__WYLD_RENDERER() : null; } catch { return null; } }
function cost() { const r = renderer(); if (!r || !r.info) return null;
  const i = r.info.render; return { calls: i.calls, tris: i.triangles }; }

const FOLIAGE = /^foliage-(grass|fern|broadleaf|flower|shrub|reed)/i;

/* ---- 1. the path ----------------------------------------------------------- */
function pickPath() {
  if (window.__WYLD_NO_POST) { S.path = "straight"; S.why = "the composite guard saw a black frame"; return; }
  if (window.__WYLD_SOFT_GL) { S.path = "straight"; S.why = "software GL (" + (window.__WYLD_GL_NAME || "unknown") + ") cannot hold the composite target"; return; }
  S.path = "composite"; S.why = "real GPU (" + (window.__WYLD_GL_NAME || "unknown") + "), bloom and grade on";
}

/* the grade as a page tint, for the straight path only */
function pageTint() {
  if (document.querySelector("#grade498")) return;
  const d = document.createElement("div");
  d.id = "grade498";
  d.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:1;mix-blend-mode:soft-light;" +
    "background:linear-gradient(180deg,rgba(255,196,132,.34) 0%,rgba(255,255,255,0) 46%,rgba(28,44,92,.42) 100%)";
  document.body.appendChild(d);
}

export function pathInfo() { return { path: S.path, why: S.why, softGL: !!window.__WYLD_SOFT_GL,
  gl: window.__WYLD_GL_NAME || "", compositeFlag: !window.__WYLD_NO_POST, pixel: null }; }

/* ---- 2. the thinning ------------------------------------------------------- */
export function thinFar(k = 0.55) {
  const root = scene(); if (!root) return null;
  const out = [];
  root.traverse((o) => {
    if (!o.isInstancedMesh || !o.geometry || !o.count) return;
    const name = String(o.name || "");
    if (!FOLIAGE.test(name)) return;
    if (!o.userData.__all498) {
      o.userData.__all498 = { count: o.count, matrix: Float32Array.from(o.instanceMatrix.array) };
    }
    const all = o.userData.__all498;
    const m = all.matrix, n = all.count, pos = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = m[i * 16 + 12], z = m[i * 16 + 14];
      pos[i] = x * x + z * z;
    }
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => pos[a] - pos[b]);
    const keep = Math.max(1, Math.min(n, Math.round(n * k)));
    const arr = o.instanceMatrix.array;
    for (let j = 0; j < keep; j++) {
      const src = order[j] * 16, dst = j * 16;
      for (let c = 0; c < 16; c++) arr[dst + c] = m[src + c];
    }
    o.count = keep;
    o.instanceMatrix.needsUpdate = true;
    out.push({ name, was: n, now: keep });
  });
  S.thinned = out;
  return { k, meshes: out, cost: cost() };
}

export function restore() {
  const root = scene(); if (!root) return null;
  root.traverse((o) => {
    const all = o.userData && o.userData.__all498;
    if (!all || !o.instanceMatrix) return;
    o.instanceMatrix.array.set(all.matrix);
    o.count = all.count;
    o.instanceMatrix.needsUpdate = true;
  });
  S.thinned = [];
  return cost();
}

export function probe() { return { ...S, cost: cost() }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  setTimeout(() => {
    try {
      pickPath();
      if (S.path === "straight") { try { pageTint(); } catch {} }
      const msg = "[498] render path: " + S.path + " — " + S.why;
      S.log.push(msg); console.info(msg);
      try { window.__WYLD_PATH = pathInfo(); } catch {}
    } catch (e) { console.warn("[498] path pick failed", e); }
  }, 2500);
  try { window.__WYLD_FIX498 = { probe, pathInfo, thinFar, restore }; } catch {}
  return true;
}
export default { boot, probe, pathInfo, thinFar, restore };
