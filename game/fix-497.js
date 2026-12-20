/* Build 497 — the composite back, and where the triangles go.

   1. The composite. Build 496 dropped the whole post pipeline because the render
      target is a half-float one, which a software GL cannot keep — so it painted
      black. Now the target type follows the GL: half float on a real card, plain
      8-bit on software (`__WYLD_SOFT_GL`, set in index.html before any module).
      The composite is tried first. If it still paints black, the loop falls back
      for that session and says why in the console. Never silent.

   2. The cost. A walk over the scene, summed by object name: triangles and draw
      calls for each. Then a cull: everything small and far is switched off and
      comes back when it is near. No art is touched, no texture or resolution
      changes. The draw distance comes down on the low tier.

   No new art, no new draw call. */

const S = {
  booted: false,
  cullR: 60,
  hidden: 0,
  seen: {},
  top: [],
  topCalls: [],
  totals: null,
  steps: [],
  compositeTried: 0,
};

function scene() { try { return window.__WYLD_SCENE ? window.__WYLD_SCENE() : null; } catch { return null; } }
function renderer() { try { return window.__WYLD_RENDERER ? window.__WYLD_RENDERER() : null; } catch { return null; } }

/* ---- the attribution ------------------------------------------------------- */
export function survey(limit = 10) {
  const root = scene();
  if (!root) return null;
  const byNameTris = new Map(), byNameCalls = new Map();
  let tris = 0, calls = 0, meshes = 0;
  const add = (map, k, v) => map.set(k, (map.get(k) || 0) + v);
  root.traverse((o) => {
    if (!o || o.isLight || o.isCamera) return;
    const geo = o.geometry;
    if (!geo) return;
    let t = 0;
    try {
      if (geo.index) t = geo.index.count / 3;
      else if (geo.attributes && geo.attributes.position) t = geo.attributes.position.count / 3;
    } catch {}
    if (!t) return;
    const inst = o.isInstancedMesh && o.count ? o.count : 1;
    const total = t * inst;
    tris += total; calls += 1; meshes++;
    const name = String(o.name || (o.isInstancedMesh ? "instanced" : "unnamed")) + (o.isInstancedMesh ? " ×" + inst : "");
    add(byNameTris, name, total);
    add(byNameCalls, name, 1);
  });
  const top = [...byNameTris.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit)
    .map(([name, t]) => ({ name, tris: Math.round(t) }));
  const topCalls = [...byNameCalls.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit)
    .map(([name, c]) => ({ name, calls: c }));
  S.seen = { tris: Math.round(tris), calls, meshes };
  S.top = top; S.topCalls = topCalls;
  return { sceneTris: Math.round(tris), sceneCalls: calls, meshes, top, topCalls };
}

/* what the renderer says it drew on the last frame */
export function frameCost() {
  const r = renderer();
  if (!r || !r.info) return null;
  const i = r.info.render;
  return { calls: i.calls, tris: i.triangles, programs: r.info.programs ? r.info.programs.length : null,
    textures: r.info.memory ? r.info.memory.textures : null };
}

/* ---- the cull -------------------------------------------------------------- */
const KEEP = /keeper|player|hero|kin|partner|nest|egg|ground|terrain|sky|sun|moon|water|hollow|title|ui/i;

function cullPass() {
  const root = scene();
  const w = window.__wyld;
  if (!root || !w || !w.player) return;
  const px = w.player.pos.x, pz = w.player.pos.z;
  const near2 = S.cullR * S.cullR, back2 = (S.cullR + 12) * (S.cullR + 12);
  for (const o of root.children) {
    if (!o || o.isLight || o.isCamera) continue;
    const n = String(o.name || "");
    if (KEEP.test(n)) continue;
    const p = o.position || { x: 0, z: 0 };
    const d2 = (p.x - px) * (p.x - px) + (p.z - pz) * (p.z - pz);
    if (o.userData.__c497 == null) o.userData.__c497 = o.visible;
    if (d2 > near2) {
      if (o.visible) { o.visible = false; S.hidden++; }
    } else if (d2 < back2) {
      if (!o.visible && o.userData.__c497) { o.visible = true; }
    }
  }
}

export function setCull(r) {
  S.cullR = Math.max(12, Number(r) || 60);
  cullPass();
  return S.cullR;
}

export function probe() {
  return { ...S, softGL: !!window.__WYLD_SOFT_GL, gl: window.__WYLD_GL_NAME || "",
    composite: !window.__WYLD_NO_POST, cost: frameCost() };
}

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  /* the composite gets its chance with an 8-bit target on software GL */
  try {
    if (window.__WYLD_NO_POST) {
      window.__WYLD_NO_POST = 0;
      S.compositeTried = 1;
      console.warn("[497] the composite is tried again with an 8-bit target (GL: " + (window.__WYLD_GL_NAME || "unknown") + ")");
    }
  } catch {}
  try { window.__WYLD_FIX497 = { probe, survey, frameCost, setCull, survey10: () => S.top }; } catch {}
  setInterval(() => { try { cullPass(); } catch {} }, 1500);
  return true;
}
export default { boot, probe, survey, frameCost, setCull };
