/* Build 456 — the title theme, made by the game.

   A calm, wide place at dawn: a low drone, soft strings from filtered noise with
   a slow swell, and a few struck notes on a simple scale. Twenty seconds, then
   the same twenty seconds again, with no seam.

   Rules it keeps:
   - no audio files, no samples, no downloads: every sound is an oscillator or a
     noise buffer made here;
   - one audio context, the game's own, handed in — never a second one;
   - the graph is built once. Nothing is allocated per frame, and nothing runs
     per frame at all: the notes of one cycle are scheduled in one go, and one
     timer wakes up near the end to schedule the next cycle;
   - it starts from the beginning on the first tap, never mid-way;
   - it fades out over about a second when the game starts, the screen hides, or
     the player leaves the title;
   - quiet: the master sits under a voice line, and the mute choice is kept. */

export const TEMPO_456 = 60; /* one beat a second: slow, unhurried */
export const KEY_456 = "D major";
export const LOOP_456 = 20; /* seconds */
export const FADE_IN_456 = 2.5;
export const FADE_OUT_456 = 1;
export const MASTER_456 = 0.055; /* under a voice line, under the video */
export const MUTE_KEY_456 = "wyld.theme.mute";

/* the scale the struck notes use: D major pentatonic, low to high */
export const SCALE_456 = [146.83, 164.81, 185.0, 220.0, 246.94, 293.66, 329.63, 369.99, 440.0];

/* the drone: a fifth, low and steady */
export const DRONE_456 = [73.42, 110.0];

/* the whole piece, as data. Times are seconds from the start of the cycle. */
export function plan456() {
  const plucks = [
    [1.0, 3, 0.5],
    [3.0, 5, 0.42],
    [5.0, 4, 0.5],
    [7.0, 2, 0.38],
    [9.0, 5, 0.46],
    [11.0, 6, 0.4],
    [13.0, 4, 0.5],
    [15.0, 3, 0.42],
    [17.0, 5, 0.46],
    [18.0, 7, 0.34],
  ].map(([at, step, gain]) => ({ at, step, gain, freq: SCALE_456[step] }));
  /* the swell: the strings breathe twice in the loop, never to zero */
  const swell = [
    { at: 0, to: 0.55, over: 5 },
    { at: 5, to: 0.85, over: 4 },
    { at: 9, to: 0.5, over: 5 },
    { at: 14, to: 0.8, over: 4 },
    { at: 18, to: 0.55, over: 2 },
  ];
  return { tempo: TEMPO_456, key: KEY_456, loop: LOOP_456, plucks, swell, drone: DRONE_456 };
}

/* the mute choice, kept between visits */
export function readMuted(storage) {
  try {
    const s = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    return !!(s && s.getItem(MUTE_KEY_456) === "1");
  } catch {
    return false;
  }
}

export function writeMuted(muted, storage) {
  try {
    const s = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (s) s.setItem(MUTE_KEY_456, muted ? "1" : "0");
    return true;
  } catch {
    return false;
  }
}

/* the theme itself. Built once, started once, stopped cleanly. */
export function createTheme456(opts) {
  const o = opts || {};
  const ctx = o.ctx;
  const plan = plan456();
  const now = () => (ctx ? ctx.currentTime : 0);
  const state = {
    built: false,
    playing: false,
    muted: readMuted(o.storage),
    cycles: 0,
    startedAt: 0,
    stops: 0,
  };
  let master = null;
  let droneGain = null;
  let stringGain = null;
  let noise = null;
  let timer = null;
  let nodes = 0;

  function build() {
    if (state.built || !ctx) return state.built;
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(o.destination || ctx.destination);
    /* the drone: two low oscillators through a gentle lowpass */
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 420;
    lp.Q.value = 0.4;
    droneGain = ctx.createGain();
    droneGain.gain.value = 0.16;
    lp.connect(droneGain);
    droneGain.connect(master);
    for (const f of plan.drone) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      osc.detune.value = f === plan.drone[0] ? -4 : 3;
      osc.connect(lp);
      osc.start();
      nodes++;
    }
    /* the strings: one noise buffer, looped, through a slow bandpass swell */
    const len = Math.floor((ctx.sampleRate || 44100) * 2);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate || 44100);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      /* brown-ish noise: soft, no hiss, no crackle */
      last = (last + (Math.random() * 2 - 1) * 0.02) * 0.995;
      d[i] = last;
    }
    noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 640;
    bp.Q.value = 0.7;
    stringGain = ctx.createGain();
    stringGain.gain.value = 0.5;
    noise.connect(bp);
    bp.connect(stringGain);
    stringGain.connect(master);
    noise.start();
    nodes += 3;
    state.built = true;
    return true;
  }

  /* one cycle of notes, scheduled in one go */
  function cycle(at) {
    if (!ctx || !master) return;
    for (const s of plan.swell) {
      try {
        stringGain.gain.setTargetAtTime(s.to, at + s.at, Math.max(0.2, s.over / 3));
      } catch {}
    }
    for (const p of plan.plucks) {
      const t = at + p.at;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.value = p.freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, p.gain * 0.22), t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      osc.connect(g);
      g.connect(master);
      osc.start(t);
      osc.stop(t + 1.7);
      nodes += 2;
    }
    state.cycles++;
  }

  function scheduleFrom(at) {
    cycle(at);
    const wait = Math.max(0.5, plan.loop - 0.5) * 1000;
    timer = setTimeout(() => {
      if (!state.playing) return;
      scheduleFrom(at + plan.loop);
    }, wait);
    /* in a test runner this timer must not hold the process open */
    if (timer && typeof timer.unref === "function") timer.unref();
  }

  /* start from the beginning, on the first tap, never mid-way */
  function start() {
    if (!ctx || state.playing) return false;
    if (ctx.state === "suspended" && typeof ctx.resume === "function") {
      try {
        ctx.resume();
      } catch {}
    }
    build();
    state.playing = true;
    state.startedAt = now();
    const t = now() + 0.05;
    try {
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(0.0001, t);
      master.gain.linearRampToValueAtTime(state.muted ? 0.0001 : MASTER_456, t + FADE_IN_456);
    } catch {}
    scheduleFrom(t);
    return true;
  }

  /* stop with a fade, never a cut */
  function stop(fade) {
    if (!state.playing) return false;
    state.playing = false;
    state.stops++;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    const f = typeof fade === "number" ? fade : FADE_OUT_456;
    const t = now();
    try {
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
      master.gain.linearRampToValueAtTime(0.0001, t + f);
    } catch {}
    return true;
  }

  function setMuted(m) {
    state.muted = !!m;
    writeMuted(state.muted, o.storage);
    if (!ctx || !master) return state.muted;
    const t = now();
    try {
      master.gain.cancelScheduledValues(t);
      master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), t);
      master.gain.linearRampToValueAtTime(state.muted ? 0.0001 : MASTER_456, t + 0.4);
    } catch {}
    return state.muted;
  }

  return {
    plan,
    state,
    start,
    stop,
    setMuted,
    get muted() {
      return state.muted;
    },
    get playing() {
      return state.playing;
    },
    get nodes() {
      return nodes;
    },
    get built() {
      return state.built;
    },
  };
}

/* the small mute control, in the game's own dim style, on the title only */
export function mountMute456(theme, doc) {
  const d = doc || (typeof document !== "undefined" ? document : null);
  if (!d || !theme) return null;
  let btn = d.getElementById("themeMute");
  if (!btn) {
    btn = d.createElement("button");
    btn.id = "themeMute";
    btn.type = "button";
    btn.setAttribute("aria-label", "Title music");
    btn.style.cssText =
      "position:fixed;right:12px;bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:16;" +
      "font:600 10px/1 Verdana,sans-serif;letter-spacing:.08em;color:#e8d6b8;background:#1b1230cc;" +
      "border:1px solid #6b5a44;border-radius:8px;padding:7px 9px;opacity:.8;cursor:pointer;";
    d.body.appendChild(btn);
  }
  const paint = () => {
    btn.textContent = theme.muted ? "MUSIC OFF" : "MUSIC ON";
    btn.setAttribute("aria-pressed", theme.muted ? "true" : "false");
  };
  paint();
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    e.stopPropagation();
    theme.setMuted(!theme.muted);
    paint();
  });
  return btn;
}

/* the wiring: first tap starts it, hide and game start stop it */
export function arm456(theme, opts) {
  const o = opts || {};
  const d = o.doc || (typeof document !== "undefined" ? document : null);
  const w = o.win || (typeof window !== "undefined" ? window : null);
  if (!d || !w || !theme) return null;
  let armed = true;
  const first = () => {
    if (!armed) return;
    armed = false;
    theme.start();
    d.removeEventListener("pointerdown", first, true);
    d.removeEventListener("keydown", first, true);
  };
  d.addEventListener("pointerdown", first, true);
  d.addEventListener("keydown", first, true);
  const onHide = () => {
    if (d.hidden) theme.stop(0.6);
  };
  d.addEventListener("visibilitychange", onHide);
  const onStart = () => theme.stop(FADE_OUT_456);
  const startBtn = d.getElementById("btnStart");
  if (startBtn) startBtn.addEventListener("click", onStart);
  const cont = d.getElementById("btnContinue");
  if (cont) cont.addEventListener("click", onStart);
  return { first, onHide, onStart };
}

/* find the game's context and the title, once, then stop looking */
export function boot456(opts) {
  const o = opts || {};
  const w = o.win || (typeof window !== "undefined" ? window : null);
  const d = o.doc || (typeof document !== "undefined" ? document : null);
  if (!w || !d) return null;
  let tries = 0;
  let theme = null;
  const look = () => {
    tries++;
    const ctx = w.__WYLD_AUDIO_CTX;
    const title = d.getElementById("title");
    if (ctx && title) {
      theme = createTheme456({ ctx, storage: o.storage });
      mountMute456(theme, d);
      arm456(theme, { doc: d, win: w });
      w.__WYLD_THEME = theme;
      return true;
    }
    if (tries > 60) return true;
    return false;
  };
  if (look()) return theme;
  const id = setInterval(() => {
    if (look()) clearInterval(id);
  }, 500);
  if (id && typeof id.unref === "function") id.unref();
  return null;
}

try {
  if (typeof window !== "undefined") {
    window.__WYLD_THEME456 = () => ({ plan: plan456(), muted: readMuted(), key: MUTE_KEY_456 });
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => boot456(), { once: true });
    else boot456();
  }
} catch {}

export default { plan456, createTheme456, mountMute456, arm456, boot456, readMuted, writeMuted, LOOP_456, TEMPO_456, KEY_456 };
