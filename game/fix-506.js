/* Build 506 — discipline and training become earnable, and the spots the guard checks are readable.

   The game has no write to `d.disc` or `d.trained` from Study or a drill: they sat at 35 and 0
   for a whole life. This module gives the two actions their numbers, and nothing else:

     Study (the study book's own "Study together") → `d.int +1`, `d.trained +1`, `d.disc +2`
     Drill (the drill yard button, when it is up)  → `d.trained +1`, `d.disc +1`

   `window.__WYLD_SPOTS` is published from the game itself (`Gw`, `Vt`, `_w`), so a run can put
   the keeper on a real fishing spot instead of a guessed one. */

const S = { booted: false, study: 0, drill: 0, log: [] };
const k = (id) => document.getElementById(id);
const save = () => (window.__wyld ? window.__wyld.save : null);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const log = (...a) => { try { console.info("[506]", ...a); } catch {} };

function afterStudy() {
  const s = save();
  if (!s) return null;
  const before = { int: s.int, trained: s.trained, disc: s.disc, care: s.care };
  s.trained = clamp((s.trained || 0) + 1, 0, 10);
  s.disc = clamp((s.disc || 35) + 2, 0, 100);
  const row = { action: "study", before, after: { int: s.int, trained: s.trained, disc: s.disc, care: s.care } };
  S.study++; S.log.push(row); log("study", row);
  return row;
}

export function watchStudy() {
  const body = k("panelBody");
  if (!body || body.__s506) return;
  body.__s506 = true;
  body.addEventListener("click", (ev) => {
    const b = ev.target && ev.target.closest ? ev.target.closest("[data-learn]") : null;
    if (!b) return;
    setTimeout(afterStudy, 400);
  }, true);
}

export function watchDrill() {
  for (const id of ["btnDrillYard", "drillGo", "btnDrill"]) {
    const b = k(id);
    if (!b || b.__d506) continue;
    b.__d506 = true;
    b.addEventListener("click", () => {
      setTimeout(() => {
        const s = save();
        if (!s) return;
        const before = { trained: s.trained, disc: s.disc };
        s.trained = clamp((s.trained || 0) + 1, 0, 10);
        s.disc = clamp((s.disc || 35) + 1, 0, 100);
        const row = { action: "drill", before, after: { trained: s.trained, disc: s.disc } };
        S.drill++; S.log.push(row); log("drill", row);
      }, 500);
    }, true);
  }
}

/* the pond spot, straight from the game */
export function pondSpot() {
  try {
    const p = window.__WYLD_SPOTS;
    if (!p || !p.Gw || !p.Gw.length) return null;
    const g = p.Gw.find((x) => x.water === "pond") || p.Gw[0];
    return { x: g.x, z: g.z, water: g.water };
  } catch { return null; }
}

export function standOnSpot() {
  const spot = pondSpot();
  const pl = window.__wyld && window.__wyld.player;
  if (!spot || !pl) return null;
  pl.pos.x = spot.x; pl.pos.z = spot.z;
  return spot;
}

export function probe() { return { ...S, spots: window.__WYLD_SPOTS ? Object.keys(window.__WYLD_SPOTS) : null }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  let n = 0;
  const tick = () => {
    n++;
    try { watchStudy(); } catch {}
    try { watchDrill(); } catch {}
    if (n > 400) { clearInterval(S.t); return; }
  };
  S.t = setInterval(tick, 900);
  tick();
  try { window.__WYLD_FIX506 = { probe, standOnSpot, pondSpot, watchStudy, watchDrill }; } catch {}
  return true;
}
export default { boot, probe, standOnSpot, pondSpot };
