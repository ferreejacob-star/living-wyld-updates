/* Build 433 — keep the phone awake while Jacob plays, and let it sleep when
   the game is off screen.

   The screen wake lock is the browser's own. Some browsers have none: then
   nothing happens and nothing breaks. The lock is dropped when the page goes
   hidden and asked for again when it comes back, which is what the browser
   requires anyway. `?awake=0` turns it off. */

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const ON = q.get("awake") !== "0";

const state = {
  sentinel: null,
  wanted: false,
  asked: 0,
  granted: 0,
  failed: 0,
  why: "",
};

function supported() {
  try {
    return typeof navigator !== "undefined" && "wakeLock" in navigator && !!navigator.wakeLock;
  } catch {
    return false;
  }
}

async function enable() {
  state.wanted = true;
  if (!ON || !supported() || state.sentinel) return false;
  state.asked++;
  try {
    const sentinel = await navigator.wakeLock.request("screen");
    state.sentinel = sentinel;
    state.granted++;
    state.why = "";
    try {
      sentinel.addEventListener("release", () => {
        state.sentinel = null;
      });
    } catch {}
    return true;
  } catch (e) {
    state.failed++;
    state.why = (e && e.name) || "refused";
    return false;
  }
}

async function disable() {
  state.wanted = false;
  const s = state.sentinel;
  state.sentinel = null;
  if (!s) return false;
  try {
    await s.release();
  } catch {}
  return true;
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined" || typeof document === "undefined") return false;
  booted = true;
  try {
    window.__WYLD_AWAKE = {
      on: () => !!state.sentinel,
      state: () => ({ ...state, sentinel: !!state.sentinel, supported: supported(), allowed: ON }),
      enable,
      disable,
    };
  } catch {}
  if (!ON) return true;

  const wake = () => {
    if (!document.hidden) enable();
  };
  try {
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) disable();
      else wake();
    });
    window.addEventListener("pagehide", () => disable());
  } catch {}

  /* asking at once is allowed once the page is visible; a first touch is the
     safest moment on a phone, so it is asked again then */
  wake();
  try {
    window.addEventListener("pointerdown", wake, { once: true, passive: true });
    window.addEventListener("keydown", wake, { once: true });
  } catch {}
  return true;
}

export default { boot, enable, disable };
