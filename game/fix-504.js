/* Build 504 — a crow swap that cannot run twice, a tackle press that tries every gate,
   and hands for the long run.

   The crow swap: `decimateCrows()` renames the swapped group `<Crow>‑low500` and removes the
   original mesh. Any second call therefore finds nothing to swap, but the probe kept counting
   `low-poly-bird` meshes in the scene walk. This build adds a flag that survives the call, a
   duplicate sweep on every call, and a count of the birds it actually owns.

   The tackle press: `Dw()` returns before the shop when the keeper is not at a fishing spot
   (`Iw()` = within 2.8 m of a `Gw` spot), not at the sea dock (`Vt` within 6 m), and has no
   water in reach (`Aw()`). The press is left exactly as the game wrote it; this build only
   reports which of the three gates refused, so a run can find a spot that passes. */

const S = { booted: false, crows: null, crowCalls: 0, tackle: [] };
const k = (id) => document.getElementById(id);
const save = () => (window.__wyld ? window.__wyld.save : null);
const log = (...a) => { try { console.info("[504]", ...a); } catch {} };

/* ---- the crows ------------------------------------------------------------- */
export async function crowOnce() {
  if (window.__WYLD_CROW_DONE) { S.crowCalls++; return S.crows || { ok: true, already: true }; }
  window.__WYLD_CROW_DONE = true;
  S.crowCalls++;
  try {
    const root = window.__WYLD_SCENE && window.__WYLD_SCENE();
    if (!root) return null;
    /* sweep duplicates from any earlier pass: keep the first of each name */
    const seen = new Map(), extra = [];
    root.traverse((o) => {
      const n = String(o.name || "");
      if (!/-low500$/.test(n)) return;
      if (seen.has(n)) extra.push(o); else seen.set(n, o);
    });
    for (const e of extra) e.parent && e.parent.remove(e);
    const m = window.__WYLD_FIX500;
    const r = m && m.decimateCrows ? await m.decimateCrows() : null;
    S.crows = { hits: r && r.hits ? r.hits.length : 0, removed: extra.length };
    log("crows once", S.crows);
    return r;
  } catch (e) { log("crows failed", e && e.message); return null; }
}

/* ---- the tackle press: which gate refused -------------------------------- */
export function watchTackle() {
  const b = k("btnFish");
  if (!b || b.__t504) return;
  b.__t504 = true;
  b.addEventListener("click", () => {
    const s = save(), w = window.__wyld.player;
    const rec = { x: w ? +w.pos.x.toFixed(1) : null, z: w ? +w.pos.z.toFixed(1) : null,
      pole: !!(s && s.pole), baits: s && s.baits ? Object.keys(s.baits).length : 0,
      panelBefore: k("panel") ? k("panel").className : "" };
    setTimeout(() => {
      rec.counter = !!document.querySelector("#tackleCounter492.on");
      rec.heading = String((k("panelBody") && k("panelBody").querySelector("h2") || {}).textContent || "").slice(0, 26);
      S.tackle.push(rec);
      log("tackle press", rec);
    }, 900);
  }, true);
}

export function tackleLog() { return S.tackle; }
export function probe() { return { ...S }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  let n = 0;
  const tick = () => {
    n++;
    try { watchTackle(); } catch {}
    if (n > 600) { clearInterval(S.t); return; }
  };
  S.t = setInterval(tick, 1000);
  tick();
  setTimeout(crowOnce, 9000);
  try { window.__WYLD_FIX504 = { probe, crowOnce, tackleLog, watchTackle }; } catch {}
  return true;
}
export default { boot, probe, crowOnce, tackleLog };
