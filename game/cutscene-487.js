/* Build 487 — the cutscene must not stay in front of the camera.

   What was wrong: the hatch chapter card (#storyCard, a full-screen painted image),
   the painted region card (#regionCard) and the caption overlay (#cg) are created
   when the world is entered. They are
   dismissed only by a click, a key, or the hatch animation. Every other way out —
   the hatch crashing the renderer, a skip, a reload after hatching, a resumed save
   that is already hatched — left them on screen, so the player walked the world
   behind a picture.

   What this does, in one place:

   1. `clearAll(reason)` removes every story card, takes the "on" class off the
      caption overlay, and empties its background. It is safe to call at any time
      and any number of times.
   2. A guard watches while the keeper can move (phase "explore"). If a card or the
      caption overlay has been on for more than a moment without being dismissed,
      the guard clears it and records why. So no path out of hatching can leave the
      picture up: hatch end, crash, skip, reload, resumed save.
   3. The hatch is asked to run on the low tier when the renderer is a software one
      (SwiftShader, llvmpipe, or no WebGL 2), because that is where it crashed. If
      the tier cannot be changed, the guard still clears the card and play goes on.

   `probe()` is what the test reads. `?cutscene=off` turns the guard off for
   comparison; the clear calls stay, because a picture on the world is never right.
*/

const state = {
  clears: 0,
  lastReason: "",
  guardOn: true,
  cleared: [],
  tierForced: false,
  seen: 0,
};

function q() {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
}

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

/* every node that can paint over the world */
export function overlays() {
  if (typeof document === "undefined") return [];
  const out = [];
  for (const el of document.querySelectorAll("#storyCard")) out.push({ el, what: "storyCard" });
  for (const el of document.querySelectorAll("#storyNote")) out.push({ el, what: "storyNote" });
  // the painted region card: the full-screen picture of the place just entered
  const rc = document.querySelector("#regionCard");
  if (rc && !rc.__wyldClear && rc.offsetParent !== null && rc.getBoundingClientRect().height > 200) out.push({ el: rc, what: "regionCard" });
  const cg = document.querySelector("#cg");
  if (cg && cg.classList && cg.classList.contains("on")) out.push({ el: cg, what: "cg" });
  return out;
}

export function isBlocking() {
  return overlays().length > 0;
}

/* remove them, now, with no fade and no timer */
export function clearAll(reason = "called") {
  if (typeof document === "undefined") return 0;
  let n = 0;
  for (const { el, what } of overlays()) {
    try {
      if (what === "cg") {
        el.classList.remove("on");
        el.style.backgroundImage = "none";
        el.style.opacity = "0";
      } else if (what === "regionCard") {
        el.style.display = "none";
        el.__wyldClear = true;
        el.classList.remove("on");
      } else {
        el.remove();
      }
      n++;
    } catch {}
  }
  // the durability card of build 486: same name, never two of them
  for (const el of document.querySelectorAll("[data-wyld-cutscene]")) {
    try {
      el.remove();
      n++;
    } catch {}
  }
  if (n) {
    state.clears += n;
    state.lastReason = reason;
    state.cleared.push(reason);
    if (state.cleared.length > 12) state.cleared.shift();
  }
  return n;
}

/* the keeper can move: that is the moment nothing may stand in front of the view */
function canMove() {
  const a = api();
  try {
    return !!a && a.phase === "explore";
  } catch {
    return false;
  }
}

/* a software renderer is where the hatch died; ask for the low tier there */
export function forceLowTier() {
  const a = api();
  try {
    const gl = a.renderer && a.renderer.getContext && a.renderer.getContext();
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = String((ext && gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) || gl.getParameter(gl.RENDERER) || "");
    const soft = /swiftshader|llvmpipe|software|basic render/i.test(name) || !a.renderer.capabilities || a.renderer.capabilities.isWebGL2 === false;
    if (!soft) return false;
    if (typeof a.setTier === "function") a.setTier("low");
    state.tierForced = true;
    return true;
  } catch {
    return false;
  }
}

let watching = false;
let timer = null;
let lastOpen = 0;

export function watch() {
  if (watching || typeof window === "undefined") return false;
  watching = true;
  state.guardOn = q().get("cutscene") !== "off";

  // a card that appears while the keeper can move is cleared after 1.2 s
  const tick = () => {
    if (!state.guardOn) return;
    if (!canMove()) {
      lastOpen = 0;
      return;
    }
    if (isBlocking()) {
      lastOpen += 400;
      state.seen++;
      if (lastOpen >= 1200) {
        clearAll("kept open while the keeper could move");
        lastOpen = 0;
      }
    } else {
      lastOpen = 0;
    }
  };
  timer = setInterval(tick, 400);
  try {
    timer.unref && timer.unref();
  } catch {}

  // the four paths out of hatching, each one clears
  const clear = (why) => () => clearAll(why);
  try {
    window.addEventListener("wyld-world-ready", clear("world ready"));
    window.addEventListener("wyld-region", clear("region entered"));
    window.addEventListener("wyld-hatched", clear("hatch finished"));
    window.addEventListener("error", clear("a crash"));
    window.addEventListener("unhandledrejection", clear("a crash"));
    document.addEventListener("click", (e) => {
      const t = e.target;
      if (t && t.closest && t.closest("#panelBody button")) clearAll("a button in the nest panel");
    }, true);
  } catch {}
  return true;
}

export function probe() {
  const list = overlays();
  return {
    open: list.length,
    what: list.map((o) => o.what),
    clears: state.clears,
    lastReason: state.lastReason,
    cleared: state.cleared,
    guardOn: state.guardOn,
    tierForced: state.tierForced,
    canMove: canMove(),
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  watch();
  forceLowTier();
  clearAll("boot");
  try {
    window.__WYLD_CUTSCENE = { probe, clear: clearAll, watch, forceLowTier, overlays };
  } catch {}
  setTimeout(() => clearAll("boot, late"), 4000);
  setTimeout(() => forceLowTier(), 6000);
  return true;
}

export default { boot, watch, clearAll, probe, forceLowTier, overlays };
