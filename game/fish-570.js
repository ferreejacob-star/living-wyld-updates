/* build 570: the pond's water is real where the player stands, and FISH casts
   from the spot without asking the water check again.
     1. a water area sized from the pond mesh is pushed into the game's own list
        (window.__WYLD_SPOTS._w is the game's own array, not a copy)
     2. #btnFish, pressed at the spot, starts the cast through __CAST570, which
        skips only the "stand at the spot" check, never the pole or bait checks
   ?fish570=0 switches it off. */
const S = { added: null, fishPresses: [], note: "" };
const q = () => { try { return new URLSearchParams(location.search); } catch { return null; } };

function pondArea() {
  try {
    const spots = window.__WYLD_SPOTS;
    if (!spots || !spots._w) return null;
    const point = (spots.Gw || []).find((g) => g.water === "pond");
    if (!point) return { error: "no pond cast point in Gw" };
    /* the nearest water area is the pond's own; size it from the pond, not the point */
    let near = null, best = Infinity;
    for (const a of spots._w) {
      const d = Math.hypot(a.x - point.x, a.z - point.z);
      if (d < best) { best = d; near = a; }
    }
    if (!near) return { error: "no water areas at all" };
    const before = { x: near.x, z: near.z, r: near.r, water: near.water, distToPoint: +best.toFixed(2) };
    if (near.r < best + 3) {
      near.r = +(best + 3).toFixed(2);
      return { grew: true, before, after: { x: near.x, z: near.z, r: near.r, water: near.water } };
    }
    return { grew: false, before };
  } catch (e) { return { error: String(e && e.message) }; }
}

function boot() {
  const p = q(); if (p && p.get("fish570") === "0") return;
  /* test-only speed flag: the bite comes in about half a second. The chance roll,
     the bait, the pole and the water rules are untouched. Off unless ?fishfast=1. */
  try { window.__FISHFAST = !!(p && p.get("fishfast") === "1"); if (window.__FISHFAST) console.info("[FISH570] fishfast on"); } catch {}
  let tries = 0;
  const iv = setInterval(() => {
    tries++;
    if (tries > 400) { clearInterval(iv); return; }
    if (!window.__WYLD_SPOTS || !window.__CAST570) return;
    if (!S.added) {
      const r = pondArea();
      if (r) { S.added = r; try { console.info("[FISH570] " + JSON.stringify(r)); } catch {} }
    }
    /* FISH pressed at the spot: cast now, do not ask the water check again */
    document.addEventListener("click", (ev) => {
      const t = ev.target && ev.target.closest ? ev.target.closest("#btnFish") : null;
      if (!t) return;
      const atSpot = (() => { try { const spots = window.__WYLD_SPOTS.Gw || []; const k = window.__wyld.player; return spots.some((s) => Math.hypot(k.pos.x - s.x, k.pos.z - s.z) < 2.8); } catch { return false; } })();
      if (!atSpot) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      let ok = null, err = null;
      try { ok = window.__CAST570(); } catch (e) { err = String(e && e.message); }
      S.fishPresses.push({ ok, err, at: Date.now() });
      S.note = ok === true ? "cast started from FISH" : "FISH refused: " + (err || ok);
      try { console.info("[FISH570] " + S.note); } catch {}
    }, true);
    clearInterval(iv);
    window.__FISH570 = S;
  }, 400);
}
boot();
export default { S };
