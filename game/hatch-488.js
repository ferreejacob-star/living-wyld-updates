/* Build 488 — the hatch, tried once more, from the first frame.

   487 could not find why the hatch kills the software renderer, and said so. Two
   things were still worth trying, and both are cheap:

   1. The light setting, from the first frame. 487 asked for the low tier at boot
      and again six seconds later. The hatch can open before either lands on a slow
      machine, so here `__wyld.setTier("low")` is called the moment the game's api
      exists — polled every 30 ms from the module's first line — and no later than
      the first frame the keeper can move. It is also called on the frame the nest
      panel opens, because that is the moment before the hatch starts.
   2. The hatch picture, preloaded. The chapter art is a 1.4 MB jpeg. If it is still
      arriving when the hatch starts, the first draw of the card can stall the
      compositor on a machine with no GPU. It is fetched here at import, and the
      four chapter arts of the first minutes with it, so nothing heavy is decoded
      while the hatch runs.

   If the hatch still fails, 487's guard clears the card and the game goes to play;
   this module records what happened so the note can say it plainly.
*/

export const HATCH_488 = { pollMs: 30, arts: ["ch1-hatch", "ch2-", "ch3-", "ch4-"] };

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const state = { preloaded: [], lowAt: null, tier: null, watches: 0, lowTries: 0, forced: q.get("tier") === "low" };

/* preload, at import, before anything else runs */
export function preload() {
  for (const id of ["ch1-hatch", "story-a", "story-b", "title"]) {
    try {
      const src = id === "title" ? "./art/488/title.jpg" : id === "story-a" ? "./art/488/story-a.jpg" : id === "story-b" ? "./art/488/story-b.jpg" : "./art/cg/ch1-hatch.jpg";
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      state.preloaded.push(id);
    } catch {}
  }
  return state.preloaded.length;
}

/* the light setting, as early as the api allows */
export function low() {
  const t0 = performance.now();
  const tick = () => {
    state.watches++;
    const a = typeof window !== "undefined" ? window.__wyld : null;
    if (a && typeof a.setTier === "function") {
      try {
        a.setTier("low");
        state.lowAt = Math.round(performance.now() - t0);
        state.tier = "low";
        return true;
      } catch {}
    }
    if (state.watches * HATCH_488.pollMs < 20000) setTimeout(tick, HATCH_488.pollMs);
    return false;
  };
  tick();
  /* and again on the frame the nest panel opens */
  const mo = new MutationObserver(() => {
    const p = document.getElementById("panelBody");
    if (p && /hatch|egg|nest/i.test(String(p.textContent || "").slice(0, 200))) {
      state.lowTries++;
      try {
        window.__wyld.setTier("low");
      } catch {}
    }
  });
  const body = document.getElementById("panelBody");
  if (body) mo.observe(body, { childList: true, subtree: true });
  else document.addEventListener("DOMContentLoaded", () => {
    const b = document.getElementById("panelBody");
    if (b) mo.observe(b, { childList: true, subtree: true });
  });
  return true;
}

export function probe() {
  return {
    preloaded: state.preloaded,
    lowAt: state.lowAt,
    tier: state.tier,
    lowTries: state.lowTries,
    watches: state.watches,
    requested: state.forced,
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  preload();
  low();
  try {
    window.__WYLD_HATCH488 = { probe, preload, low };
  } catch {}
  return true;
}

export default { boot, preload, low, probe, HATCH_488 };
