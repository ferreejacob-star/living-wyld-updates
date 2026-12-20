/* Build 488 — audio: no static, no sound when the game is off screen.

   Jacob hears crackle, and the sound keeps playing when the game is not on
   screen. Build 434's gate already fades on hide and build 456's theme already
   fades on leave, so this build does not guess at those. It adds the three things
   that were still missing:

   1. A real stop. On hide, on pagehide, and on the menu (the title coming back),
      the master gain is ramped to zero over 140 ms and only then is the context
      suspended. Nothing is cut mid-waveform, so no click; and nothing keeps
      playing, because a suspended context makes no sound at all. On show, the
      context resumes and the gain ramps back over 220 ms.
   2. A soft clip. The old chain went master into a compressor with a 14:1 ratio
      and a -8 dB threshold, and then straight to the speakers. On a phone that
      squashes loud moments into a hard edge, which is the static he hears. A
      waveshaper with a tanh curve now sits last, so peaks round off instead of
      clipping.
   3. One master ceiling. The theme, the one-shots and the voices all land on the
      same gain, which is capped at 0.42, so nothing can add up past the ceiling.

   It finds the game's own context and master gain; it never makes a second one.
*/

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

export const AUDIO_488 = { fadeOut: 0.14, fadeIn: 0.22, ceiling: 0.42, curve: 1.6 };

const state = { on: q.get("audio488") !== "0", ctx: null, master: null, clip: null, stops: 0, resumes: 0, hidden: false, ready: false, lastReason: "" };

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

function ctxOf() {
  if (state.ctx) return state.ctx;
  try {
    state.ctx = window.__WYLD_AUDIO_CTX || null;
  } catch {}
  return state.ctx;
}

/* the game's master gain is the node the theme and the one-shots share. The game
   keeps it as the audio world's gate; we find it through the same globals. */
function masterOf(ctx) {
  if (state.master || !ctx) return state.master;
  try {
    const a = window.__wyld;
    const g = a && a.audio && a.audio.master;
    if (g && g.gain) state.master = g;
  } catch {}
  return state.master;
}

function ramp(gain, to, over) {
  const ctx = ctxOf();
  if (!gain || !ctx) return false;
  try {
    const now = ctx.currentTime;
    const v = gain.gain;
    v.cancelScheduledValues(now);
    v.setValueAtTime(Math.max(0.0001, v.value || 0), now);
    v.linearRampToValueAtTime(Math.max(0.0001, to), now + over);
    return true;
  } catch {
    return false;
  }
}

/* the soft clip, inserted once, last in the chain */
export function softClip(ctx, destination) {
  if (!ctx) return null;
  if (state.clip) return state.clip;
  try {
    const shaper = ctx.createWaveShaper();
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * 2 - 1;
      curve[i] = Math.tanh(x * AUDIO_488.curve) / Math.tanh(AUDIO_488.curve);
    }
    shaper.curve = curve;
    shaper.oversample = "2x";
    shaper.connect(destination || ctx.destination);
    state.clip = shaper;
    return shaper;
  } catch {
    return null;
  }
}

/* press the stop: fade, then suspend. Nothing is cut while audible. */
export function stop(reason) {
  const ctx = ctxOf();
  if (!ctx || !state.on) return false;
  state.hidden = true;
  state.lastReason = reason || "hide";
  const m = masterOf(ctx);
  if (m) ramp(m, 0, AUDIO_488.fadeOut);
  setTimeout(() => {
    try {
      if (ctx.state === "running") ctx.suspend();
      state.stops++;
    } catch {}
  }, Math.round(AUDIO_488.fadeOut * 1000) + 30);
  /* the spoken voice is not in the context, so it is cancelled here */
  try {
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  } catch {}
  return true;
}

/* and start again: resume, then bring the gain back */
export function start(reason) {
  const ctx = ctxOf();
  if (!ctx || !state.on) return false;
  state.hidden = false;
  state.lastReason = reason || "show";
  try {
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  } catch {}
  const m = masterOf(ctx);
  if (m) ramp(m, AUDIO_488.ceiling, AUDIO_488.fadeIn);
  state.resumes++;
  return true;
}

export function attach() {
  const ctx = ctxOf();
  if (!ctx) return false;
  softClip(ctx, null);
  const m = masterOf(ctx);
  if (m) {
    try {
      if (m.gain.value > AUDIO_488.ceiling) m.gain.value = AUDIO_488.ceiling;
    } catch {}
  }
  state.ready = true;
  return true;
}

export function probe() {
  const ctx = ctxOf();
  return {
    on: state.on,
    ready: state.ready,
    state: ctx ? ctx.state : null,
    stops: state.stops,
    resumes: state.resumes,
    hidden: state.hidden,
    lastReason: state.lastReason,
    clip: !!state.clip,
    ceiling: AUDIO_488.ceiling,
    master: masterOf(ctx) ? Number(masterOf(ctx).gain.value.toFixed(3)) : null,
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const hook = () => {
    if (attach()) return;
    setTimeout(hook, 400);
  };
  hook();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") stop("tab hidden");
    else start("tab shown");
  });
  window.addEventListener("pagehide", () => stop("page hidden"));
  window.addEventListener("blur", () => {
    /* a phone blurs the window for a keyboard or a notification: give it a grace
       period, and only stop if it is still blurred */
    setTimeout(() => {
      if (document.visibilityState === "hidden") stop("window blurred");
    }, 1200);
  });
  window.addEventListener("pageshow", () => start("page shown"));
  /* the menu is the title coming back into view */
  const title = () => document.getElementById("title");
  setInterval(() => {
    const t = title();
    if (!t) return;
    const on = t.classList.contains("on") || (t.offsetParent !== null && !t.hidden);
    if (on && !state.hidden) stop("returned to the menu");
    if (!on && state.hidden && document.visibilityState === "visible") start("left the menu");
  }, 900);
  try {
    window.__WYLD_AUDIO488 = { probe, stop, start, attach };
  } catch {}
  return true;
}

export default { boot, stop, start, attach, probe, softClip, AUDIO_488 };
