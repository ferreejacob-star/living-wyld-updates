/* Build 508 — sound. Ambience per region, footsteps per ground, short UI sounds, NPC voices,
   and one rule that matters: a voice is never blanketed. While an NPC speaks the ambience, the UI
   and the music duck 8 dB, then come back. No cloud voices: `speechSynthesis` with the device's own
   English voices only.

   `window.__A508` exposes the numbers the build note quotes. */

const S = {
  booted: false, ctx: null, master: null,
  bus: { amb: null, ui: null, music: null, voice: null },
  base: { amb: 0.32, ui: 0.5, music: 0.22, voice: 1.0 },
  duckDb: -8, duckFactor: Math.pow(10, -8 / 20),
  speaking: false, region: null, voiceOf: {}, voices: [], lines: 0,
  measure: { ambBefore: null, ambDuring: null, ambAfter: null, ducked: null },
  /* build 579: one limiter at the master out, one meter after it, and one stop
     that really stops. Nothing here is started twice. */
  limiter: null, an: null, peak: 0, peakDb: -Infinity, over: 0,
  stopped: false, hidden: false, starts: 0, stops: 0, resumes: 0,
};

const k = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
const log = (...a) => { try { console.info("[508]", ...a); } catch {} };

function noiseBuffer(ctx, sec) {
  const b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  const d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) {
    const w = Math.random() * 2 - 1;
    last = (last + 0.02 * w) / 1.02;
    d[i] = last * 3.5;
  }
  return b;
}

/* each region gets its own quiet bed: wind, water, cave, fire, market */
const BEDS = {
  forest:  { type: "bandpass", f: 620, q: 0.8, gain: 0.55, rate: 0.9, drift: 0.9 },
  volcanic:{ type: "lowpass",  f: 240, q: 0.7, gain: 0.5,  rate: 1.4, drift: 1.6 },
  sea:     { type: "highpass", f: 900, q: 0.5, gain: 0.4,  rate: 0.5, drift: 0.6 },
  alpine:  { type: "bandpass", f: 1400, q: 1.2, gain: 0.3,  rate: 1.2, drift: 1.1 },
  desert:  { type: "bandpass", f: 300, q: 0.6, gain: 0.35, rate: 0.7, drift: 0.5 },
  underground: { type: "lowpass", f: 160, q: 0.9, gain: 0.6, rate: 2.0, drift: 2.2 },
  town:    { type: "bandpass", f: 800, q: 0.7, gain: 0.28, rate: 1.0, drift: 0.8 },
  ranch:   { type: "bandpass", f: 520, q: 0.6, gain: 0.3,  rate: 0.8, drift: 0.7 },
};

export function init() {
  if (S.ctx) return S.ctx;
  const AC = (typeof window !== "undefined") && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return null;
  const ctx = new AC();
  /* the master out: gain, then a hard limiter, then the meter, then the speaker.
     The limiter is what stops a clipped gain from reaching the ears. */
  const master = ctx.createGain();
  master.gain.value = 0.7;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 0;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.25;
  const an = ctx.createAnalyser();
  an.fftSize = 2048;
  an.smoothingTimeConstant = 0;
  master.connect(limiter);
  limiter.connect(an);
  an.connect(ctx.destination);
  for (const key of Object.keys(S.bus)) {
    const g = ctx.createGain();
    g.gain.value = S.base[key];
    g.connect(master);
    S.bus[key] = g;
  }
  S.ctx = ctx; S.master = master; S.limiter = limiter; S.an = an;
  watchPeak();
  return ctx;
}

let ambNodes = null;
export function ambience(region) {
  const ctx = init(); if (!ctx) return null;
  const bed = BEDS[region] || BEDS.forest;
  const want = BEDS[region] ? region : "forest";
  /* one bed at a time: the same region does not start a second copy */
  if (ambNodes && S.region === want && !S.stopped) return { region: S.region, base: S.base.amb, gain: ambNodes.bed.gain, already: true };
  S.region = want;
  if (ambNodes) {
    try { ambNodes.src.stop(); ambNodes.node.disconnect(); } catch {}
    ambNodes = null;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 4);
  src.loop = true;
  src.playbackRate.value = bed.rate;
  const filt = ctx.createBiquadFilter();
  filt.type = bed.type; filt.frequency.value = bed.f; filt.Q.value = bed.q;
  const g = ctx.createGain();
  g.gain.value = bed.gain;
  src.connect(filt); filt.connect(g); g.connect(S.bus.amb);
  g.gain.value = 0;
  g.gain.linearRampToValueAtTime(bed.gain, ctx.currentTime + 0.5);   /* no pop on the way in */
  src.start();
  S.starts++;
  /* a slow drift so the bed is not a flat hiss */
  const lfo = ctx.createOscillator(); const lg = ctx.createGain();
  lfo.frequency.value = 0.07 * bed.drift; lg.gain.value = bed.gain * 0.35;
  lfo.connect(lg); lg.connect(g.gain); lfo.start();
  ambNodes = { src, filt, g, node: filt, lfo, bed };
  return { region: S.region, base: S.base.amb, gain: bed.gain };
}

export function footstep(ground) {
  const ctx = init(); if (!ctx) return null;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, 0.12);   /* never shorter than the clip that plays it */
  const f = ctx.createBiquadFilter();
  const G = { stone: 900, snow: 2400, sand: 700, wood: 480, grass: 1200, cave: 380, water: 1700, dirt: 800 };
  f.type = "bandpass"; f.frequency.value = G[ground] || 900; f.Q.value = 1.1;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.12, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.085);
  src.connect(f); f.connect(g); g.connect(S.bus.ui);
  src.start(t); src.stop(t + 0.1);
  return { ground: ground || "stone", freq: f.frequency.value };
}

const UI = { open: [520, 780, 0.1], close: [640, 380, 0.1], pick: [880, 880, 0.06], confirm: [660, 990, 0.13], cancel: [420, 300, 0.12] };
export function ui(kind) {
  const ctx = init(); if (!ctx) return null;
  const spec = UI[kind]; if (!spec) return null;
  const t = ctx.currentTime;
  const o = ctx.createOscillator(); o.type = "triangle";
  o.frequency.setValueAtTime(spec[0], t);
  o.frequency.exponentialRampToValueAtTime(spec[1], t + spec[2]);
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.09, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + spec[2] + 0.03);
  o.connect(g); g.connect(S.bus.ui);
  o.start(t); o.stop(t + spec[2] + 0.05);
  return { kind, from: spec[0], to: spec[1] };
}

/* ---------- the duck ---------- */
function rampTo(node, value, seconds) {
  const t = S.ctx.currentTime;
  node.gain.cancelScheduledValues(t);
  node.gain.setValueAtTime(node.gain.value, t);
  node.gain.linearRampToValueAtTime(value, t + seconds);
}

export function duck() {
  if (!S.ctx || S.speaking) return false;
  S.speaking = true;
  const f = S.duckFactor;
  rampTo(S.bus.amb,   S.base.amb   * f, 0.22);
  rampTo(S.bus.ui,    S.base.ui    * f, 0.22);
  rampTo(S.bus.music, S.base.music * f, 0.22);
  setTimeout(() => { S.measure.ambDuring = dbOf(S.bus.amb); }, 500);
  return true;
}

export function unduck() {
  if (!S.ctx) return false;
  S.speaking = false;
  rampTo(S.bus.amb,   S.base.amb,   0.32);
  rampTo(S.bus.ui,    S.base.ui,    0.32);
  rampTo(S.bus.music, S.base.music, 0.32);
  return true;
}

function dbOf(gain) {
  const v = gain && gain.gain ? gain.gain.value : 0;
  return v <= 0 ? -Infinity : Math.round(20 * Math.log10(v) * 100) / 100;
}

/* ---------- voices: device English, one per NPC, soft women, deep men ---------- */
const CAST = {
  herbalist: { sex: "f" }, apprentice: { sex: "f" }, elder: { sex: "m" },
  smith: { sex: "m" }, fisher: { sex: "f" }, merchant: { sex: "m" },
  ranger: { sex: "f" }, keeper: { sex: "m" },
  /* build 579: the ten people of the town, the street, the gate and the quay */
  "villager-woman": { sex: "f", mood: "soft" },
  "villager-man": { sex: "m", mood: "brusque" },
  "child-boy": { sex: "m", mood: "cute" },
  "child-girl": { sex: "f", mood: "cute" },
  "town-guard": { sex: "m", mood: "brusque" },
  "guild-clerk": { sex: "m", mood: "level" },
  "kin-trainer": { sex: "f", mood: "brusque" },
  innkeep: { sex: "m", mood: "soft" },
  "maren-vail": { sex: "f", mood: "sultry" },
};

function englishVoices() {
  if (typeof window === "undefined" || !window.speechSynthesis) return [];
  const all = window.speechSynthesis.getVoices() || [];
  const en = all.filter((v) => /^en[-_]/i.test(v.lang || ""));
  return en.length ? en : all;
}

export function pickVoices() {
  const en = englishVoices();
  S.voices = en.map((v) => v.name);
  const women = en.filter((v) => /female|samantha|karen|serena|victoria|zira|aria|jenny|emma|sonia|amy|nova/i.test(v.name));
  const men = en.filter((v) => /male|daniel|alex|fred|david|george|guy|ryan|tom|arthur|oliver/i.test(v.name));
  const wPool = women.length ? women : en;
  const mPool = men.length ? men : en;
  let wi = 0, mi = 0;
  const out = {};
  for (const id of Object.keys(CAST)) {
    const sex = CAST[id].sex;
    const pool = sex === "f" ? wPool : mPool;
    const shared = pool.length ? pool[(sex === "f" ? wi++ : mi++) % pool.length] : null;
    /* the mood sets the lean: soft and sultry low and slow, cute high and quick,
       brusque low and quick, level in the middle. The sex sets the base. */
    const mood = (CAST[id] && CAST[id].mood) || (sex === "f" ? "soft" : "brusque");
    const lean = {
      soft:    { dp: 0.0,   dr: -0.06, v: 0.72 },
      sultry:  { dp: -0.06, dr: -0.12, v: 0.78 },
      cute:    { dp: 0.16,  dr: 0.06,  v: 0.8 },
      brusque: { dp: -0.08, dr: 0.02,  v: 0.9 },
      level:   { dp: 0.02,  dr: 0.0,   v: 0.84 },
    }[mood] || { dp: 0, dr: 0, v: 0.8 };
    out[id] = {
      sex, mood,
      voice: shared,
      pitch: Math.round(((sex === "f" ? 1.18 : 0.8) + lean.dp) * 1000) / 1000,
      rate: Math.round(((sex === "f" ? 0.96 : 0.9) + lean.dr) * 1000) / 1000,
      volume: lean.v,
    };
  }
  /* two NPCs on one device voice must differ in pitch and rate */
  const groups = {};
  for (const id of Object.keys(out)) {
    const key = (out[id].voice && out[id].voice.name) || "device-default";
    (groups[key] = groups[key] || []).push(id);
  }
  const clamp = (v, lo, hi) => Math.round(Math.min(hi, Math.max(lo, v)) * 1000) / 1000;
  for (const key of Object.keys(groups)) {
    const ids = groups[key];
    ids.forEach((id, i) => {
      /* every voice in one pool is spread inside a small, safe window: pitch and
         rate always stay speakable, and no two of them land on the same pair */
      const sign = CAST[id] && CAST[id].sex === "f" ? 1 : -1;
      /* the window is divided by the number sharing the voice, so nobody lands
         on the same pitch, and the clamp only ever bites at the very edges */
      const same = ids.filter((x) => (CAST[x] && CAST[x].sex === "f" ? 1 : -1) === sign);
      const at = same.indexOf(id);
      const step = same.length > 1 ? 0.7 / (same.length - 1) : 0;
      const off = (at - (same.length - 1) / 2) * step * sign;
      out[id].pitch = clamp(out[id].pitch + off, 0.6, 1.9);
      out[id].rate = clamp(out[id].rate + (at % 4) * 0.03 * sign, 0.75, 1.35);
      /* the clamp can flatten two voices onto the same number: nudge until free */
      const taken = new Set(same.slice(0, at).map((x) => out[x] && out[x].pitch));
      let guard = 0;
      while (taken.has(out[id].pitch) && guard++ < 12) out[id].pitch = clamp(out[id].pitch + 0.05, 0.6, 1.9);
      out[id].shared = key;
    });
  }
  S.voiceOf = out;
  return out;
}

export function speak(npcId, text, opts = {}) {
  const ctx = init();
  const cast = S.voiceOf[npcId] || pickVoices()[npcId] || { voice: null, pitch: 1, rate: 1, volume: 0.85, sex: "f" };
  S.lines++;
  const before = dbOf(S.bus.amb);
  S.measure.ambBefore = before;
  duck();
  const done = () => {
    unduck();
    setTimeout(() => { S.measure.ambAfter = dbOf(S.bus.amb); }, 600);
  };
  let spoke = false;
  try {
    if (typeof window !== "undefined" && window.speechSynthesis && window.SpeechSynthesisUtterance) {
      const u = new SpeechSynthesisUtterance(text);
      if (cast.voice) { u.voice = cast.voice; u.lang = cast.voice.lang; }
      u.pitch = cast.pitch; u.rate = cast.rate; u.volume = cast.volume;
      u.onend = done; u.onerror = () => {};
      window.speechSynthesis.speak(u);
      spoke = true;
    }
  } catch { spoke = false; }
  /* a device without a voice still holds the duck for the length of the line */
  const ms = Math.max(1200, Math.min(9000, String(text || "").length * 55));
  setTimeout(() => { if (S.speaking) done(); }, ms + 400);
  return { npc: npcId, voice: cast.voice ? cast.voice.name : null, pitch: cast.pitch, rate: cast.rate, usedDeviceVoice: spoke, holdMs: ms };
}

/* ---------- the live wiring ---------- */
/* ---------- the stop and the resume (build 579) ---------- */
function fadeTo(node, value, seconds) {
  if (!S.ctx || !node) return;
  const t = S.ctx.currentTime;
  try {
    node.gain.cancelScheduledValues(t);
    node.gain.setValueAtTime(node.gain.value, t);
    node.gain.linearRampToValueAtTime(value, t + seconds);
  } catch {}
}

/* stop every sound, then let the context sleep. A fade comes first, so there is
   no pop; the sources are stopped, so nothing plays to a hidden tab. */
export function stopAll(why) {
  if (!S.ctx) return false;
  S.stops++;
  S.stopped = true;
  S.stopReason = why || "stop";
  try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch {}
  fadeTo(S.master, 0.0, 0.12);
  const ctx = S.ctx;
  setTimeout(() => {
    try {
      if (ambNodes) { ambNodes.src.stop(); ambNodes.lfo.stop(); ambNodes = null; }
    } catch {}
    try { if (ctx.state === "running") ctx.suspend(); } catch {}
  }, 150);
  return true;
}

/* start again from silence, and ramp up: no pop on the way back */
export function resumeAll(why) {
  if (!S.ctx) return false;
  if (!S.stopped) return false;
  S.resumes++;
  S.stopped = false;
  S.resumeReason = why || "resume";
  const ctx = S.ctx;
  const go = () => {
    try { ctx.resume(); } catch {}
    fadeTo(S.master, 0.7, 0.25);
    if (!ambNodes) ambience(regionOf());
  };
  if (ctx.state === "suspended") go();
  else setTimeout(go, 30);
  return true;
}

/* read the master out 20 times a second: the loudest sample since the last read */
let peakTimer = 0;
function watchPeak() {
  if (peakTimer) return;
  const buf = new Float32Array(2048);
  peakTimer = setInterval(() => {
    if (!S.an) return;
    try { S.an.getFloatTimeDomainData(buf); } catch { return; }
    let m = 0;
    for (let i = 0; i < buf.length; i++) { const v = Math.abs(buf[i]); if (v > m) m = v; }
    if (m > S.peak) { S.peak = m; S.peakDb = Math.round(20 * Math.log10(Math.max(1e-6, m)) * 100) / 100; }
    if (m >= 0.999) S.over++;
  }, 50);
  try { peakTimer.unref && peakTimer.unref(); } catch {}
}

/* the three ways sound must stop: hidden tab, minimised title, back to the menu */
function watchVisibility() {
  const hide = (why) => {
    S.hidden = true;
    stopAll(why);
  };
  const show = () => {
    if (!S.hidden) return;
    S.hidden = false;
    /* the user is back: the next gesture or the next explore tick resumes */
    const a = (typeof window !== "undefined" && window.__wyld) || null;
    if (a && a.phase === "explore") resumeAll("visible");
  };
  try {
    document.addEventListener("visibilitychange", () => (document.hidden ? hide("hidden") : show()));
    window.addEventListener("pagehide", () => hide("pagehide"));
    window.addEventListener("blur", () => hide("blur"));
    window.addEventListener("focus", show);
    window.addEventListener("pointerdown", () => { if (S.stopped && !S.hidden) resumeAll("gesture"); }, true);
  } catch {}
  /* the menu, and the title, are silence too */
  let last = null;
  setInterval(() => {
    const a = (typeof window !== "undefined" && window.__wyld) || null;
    if (!a) return;
    const ph = a.phase;
    if (ph === last) return;
    last = ph;
    if (ph !== "explore") stopAll("menu:" + ph);
    else if (S.stopped && !S.hidden) resumeAll("explore");
  }, 600);
}

export function regionOf() {
  try {
    const z = window.__wyld && window.__wyld.zone;
    const id = String((z && (z.id || z.kind)) || "forest").toLowerCase();
    return BEDS[id] ? id : "forest";
  } catch { return "forest"; }
}

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  try { window.__A508 = { init, ambience, footstep, ui, duck, unduck, speak, pickVoices, probe, me: () => S.measure, BEDS, CAST, stopAll, resumeAll }; } catch {}
  try { watchVisibility(); } catch {}
  const start = () => {
    init();
    const r = regionOf();
    if (!ambNodes || S.region !== r) ambience(r);
    pickVoices();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => pickVoices();
  };
  /* audio needs one gesture on most browsers */
  const once = () => { start(); window.removeEventListener("pointerdown", once); window.removeEventListener("keydown", once); };
  window.addEventListener("pointerdown", once);
  window.addEventListener("keydown", once);
  setInterval(() => {
    if (!S.ctx) return;
    const r = regionOf();
    if (r !== S.region) ambience(r);
  }, 4000);
  return true;
}

export function probe() {
  const shared = {};
  for (const id of Object.keys(S.voiceOf)) {
    const v = S.voiceOf[id];
    const key = (v.voice && v.voice.name) || "device-default";
    (shared[key] = shared[key] || []).push({ id, pitch: v.pitch, rate: v.rate });
  }
  return {
    region: S.region, duckDb: S.duckDb, duckFactor: S.duckFactor,
    base: { ...S.base }, speaking: S.speaking, lines: S.lines,
    voices: S.voices.length, cast: Object.keys(S.voiceOf).length,
    measure: { ...S.measure },
    peak: Math.round(S.peak * 1000) / 1000, peakDb: S.peakDb, over: S.over,
    stopped: S.stopped, stopReason: S.stopReason || null, resumeReason: S.resumeReason || null,
    starts: S.starts, stops: S.stops, resumes: S.resumes,
    ctxState: S.ctx ? S.ctx.state : null,
    limiter: S.limiter ? { threshold: S.limiter.threshold.value, ratio: S.limiter.ratio.value } : null,
    master: S.master ? Math.round(S.master.gain.value * 100) / 100 : null,
    voiceRows: Object.keys(S.voiceOf).map((id) => ({ id, sex: S.voiceOf[id].sex, mood: S.voiceOf[id].mood, voice: (S.voiceOf[id].voice || {}).name || null, pitch: S.voiceOf[id].pitch, rate: S.voiceOf[id].rate })),
    shared,
  };
}

export default { boot, probe, ambience, footstep, ui, speak, duck, unduck };
