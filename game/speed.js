/* Build 431 — the speed panel.

   One panel, one number that matters: the 1% low frame rate, because that is
   what a phone shows when it stutters. It also shows live FPS, frame time,
   draw calls, triangles, geometries, textures and memory.

   It keeps the frames it sees in a leg per place: the ranch, the town, each
   region in the game's own zone list, and a fight. A leg is picked from the
   game's own state, not from a timer, so a place is measured whenever the
   keeper is there — during a normal walk, a self-play run or the sweep.

   The 30-second sweep is run by game/selfplay.js, which already knows how to
   walk, travel and fight. This file asks for it through window.__WYLD_STRESS,
   so there is one run and one .bin, not a second profiler.

   F9 or ?perf=1 opens the panel. ?stress=1 opens it and starts the sweep.
   ?frames=0 still turns the recorder off; the panel then reads the live
   numbers only. Nothing here is added to a frame when the panel is closed. */

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const PERF = q.get("perf") === "1";
const STRESS = q.get("stress") === "1";

/* Up to two minutes of frames per leg at 60 fps: enough for a real 1% low,
   and a fixed size, so sampling never grows the heap. */
const CAP = 7200;
const SPIKE_MS = 250; /* a tab switch is not a frame of the game */
const LOW_FRACTION = 0.99;

/* ---------- the legs ---------- */

const RANCH = "The ranch";
const TOWN = "The town";
const FIGHT = "A fight";

export const LEG_ORDER = [RANCH, TOWN, FIGHT];

function zoneName(z) {
  return (z && (z.n || z.id)) || "A region";
}

/* The leg for one moment, from the game's own state. A fight wins over a
   place, because the fight is what the phone is doing. The ranch is a point
   in the home region and the town is the street of a region that has one, so
   both are picked from the position the game publishes. */
export function legFor(pos, inBattle, inYard, zones) {
  if (inBattle) return FIGHT;
  if (inYard) return RANCH;
  if (!pos || !zones || !zones.length) return "Elsewhere";
  let best = null;
  let near = Infinity;
  for (const z of zones) {
    const d = Math.abs((Number(z.x) || 0) - (Number(pos.x) || 0));
    if (d < near) {
      near = d;
      best = z;
    }
  }
  if (!best) return "Elsewhere";
  if (best.town && near < 45) return TOWN;
  return zoneName(best);
}

/* ---------- 1% low ---------- */

/* The 1% low: the mean of the slowest 1 frame in every 100, as a frame rate.
   That is the usual meaning — one bad frame in a hundred is enough to make a
   phone look like it stutters, so the worst hundredth is averaged, not picked
   from the middle of the sort. With fewer than 100 frames it is just the worst
   frame, and the report says so. */
export function lowFps(times, count) {
  const n = Math.min(count == null ? times.length : count, times.length);
  if (!n) return null;
  const copy = new Float64Array(n);
  for (let i = 0; i < n; i++) copy[i] = times[i];
  copy.sort();
  const worst = Math.max(1, Math.min(n, Math.round(n * (1 - LOW_FRACTION))));
  let sum = 0;
  for (let i = n - worst; i < n; i++) sum += copy[i];
  const ms = sum / worst;
  return ms > 0 ? Math.round((1000 / ms) * 10) / 10 : null;
}

export function meanFps(times, count) {
  const n = Math.min(count == null ? times.length : count, times.length);
  if (!n) return null;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += times[i];
  const ms = sum / n;
  return ms > 0 ? Math.round((1000 / ms) * 10) / 10 : null;
}

export function worstMs(times, count) {
  const n = Math.min(count == null ? times.length : count, times.length);
  let worst = 0;
  for (let i = 0; i < n; i++) if (times[i] > worst) worst = times[i];
  return Math.round(worst * 10) / 10;
}

/* ---------- the store ---------- */

function makeLeg(name) {
  return { name, times: new Float32Array(CAP), count: 0, total: 0, frames: 0 };
}

const legs = new Map();
const live = { fps: 0, ms: 0, low: null, calls: 0, tris: 0, geo: 0, tex: 0, heapMB: null };
const errors = [];
let sampling = false;
let rafId = 0;
let lastAt = 0;
let current = "";
let peak = { calls: 0, tris: 0, tex: 0, geo: 0 };

function leg(name) {
  let l = legs.get(name);
  if (!l) {
    l = makeLeg(name);
    legs.set(name, l);
  }
  return l;
}

function api() {
  return typeof window !== "undefined" ? window.__wyld || null : null;
}

function stateNow() {
  try {
    if (typeof window.__WYLD_STATE === "function") return window.__WYLD_STATE() || null;
  } catch {}
  return null;
}

function inBattle() {
  try {
    if (document.getElementById("battle") && document.getElementById("battle").classList.contains("on")) return true;
    const a = api();
    return !!(a && a.phase === "battle");
  } catch {
    return false;
  }
}

function inYard() {
  try {
    const a = api();
    if (a && typeof a.inYard === "function") return !!a.inYard();
    if (a && a.player && a.player.pos) {
      const dx = a.player.pos.x - 0;
      const dz = a.player.pos.z + 11;
      return dx * dx + dz * dz < 40;
    }
  } catch {}
  return false;
}

/* the tier the picture is drawn at, from the low-phone module or the game */
function tierNow() {
  try {
    const lt = window.__WYLD_LOWTIER;
    if (lt && lt.on) return lt.label + (lt.stage >= 2 ? " · bare" : "");
    const a = api();
    return (a && a.quality && a.quality.mode) || "unknown";
  } catch {
    return "unknown";
  }
}

function readGpu() {
  const g = typeof window !== "undefined" ? window.__WYLD_GPU : null;
  const r = g && g.renderer;
  const info = r && r.info;
  if (!info) return null;
  return {
    calls: info.render && info.render.calls ? info.render.calls : 0,
    tris: info.render && info.render.triangles ? info.render.triangles : 0,
    geo: info.memory ? info.memory.geometries : 0,
    tex: info.memory ? info.memory.textures : 0,
  };
}

function sample() {
  rafId = 0;
  if (!sampling) return;
  rafId = requestAnimationFrame(sample);
  const now = performance.now();
  const dt = lastAt ? now - lastAt : 0;
  lastAt = now;
  if (document.hidden || dt <= 0 || dt > SPIKE_MS) return;

  const a = api();
  const name = legFor(a && a.player && a.player.pos, inBattle(), inYard(), (a && a.ZONES) || []);
  current = name;
  const l = leg(name);
  if (l.count < CAP) {
    l.times[l.count] = dt;
    l.frames++;
  }
  l.count = Math.min(CAP, l.count + 1);
  l.total += dt;

  const g = readGpu();
  if (g) {
    live.calls = g.calls;
    live.tris = g.tris;
    live.geo = g.geo;
    live.tex = g.tex;
    if (g.calls > peak.calls) peak.calls = g.calls;
    if (g.tris > peak.tris) peak.tris = g.tris;
    if (g.tex > peak.tex) peak.tex = g.tex;
    if (g.geo > peak.geo) peak.geo = g.geo;
  }
  live.ms = dt;
  live.fps = dt > 0 ? Math.round((1000 / dt) * 10) / 10 : 0;
  const mem = typeof performance !== "undefined" && performance.memory ? performance.memory.usedJSHeapSize : null;
  live.heapMB = mem == null ? null : Math.round((mem / 1048576) * 10) / 10;
  /* the game owns __WYLD_FRAME_MS; this only publishes the rate */
  try {
    window.__WYLD_FPS = live.fps;
  } catch {}

  /* the panel repaints twice a second, never on every frame */
  if (panelEl && now - lastPaint > 500) {
    lastPaint = now;
    paint();
  }
}

function startSampling() {
  if (sampling) return false;
  sampling = true;
  lastAt = 0;
  rafId = requestAnimationFrame(sample);
  return true;
}

/* ---------- the report ---------- */

function order() {
  const names = [RANCH, TOWN];
  try {
    const a = api();
    for (const z of (a && a.ZONES) || []) {
      const n = zoneName(z);
      if (names.indexOf(n) < 0) names.push(n);
    }
  } catch {}
  names.push(FIGHT);
  return names;
}

export function report() {
  const rows = order().map((name) => {
    const l = legs.get(name);
    if (!l || !l.count) return { name, frames: 0, avg: null, low: null, worst: null, enough: false };
    const enough = l.count >= 100;
    return {
      name,
      frames: l.count,
      avg: meanFps(l.times, l.count),
      low: lowFps(l.times, l.count),
      worst: worstMs(l.times, l.count),
      enough,
    };
  });
  return { rows, current, peak: { ...peak }, errors: errors.slice(-5) };
}

export function reportText(title) {
  const r = report();
  const lines = [title || "Living Wyld · speed · build 432", ""];
  lines.push("1% LOW, BY PLACE   (1% low = the slowest 1 of every 100 frames)");
  for (const row of r.rows) {
    if (!row.frames) {
      lines.push("  " + row.name.padEnd(24) + " not measured");
      continue;
    }
    lines.push(
      "  " +
        row.name.padEnd(24) +
        " 1% low " +
        String(row.low).padStart(5) +
        " fps · avg " +
        String(row.avg).padStart(5) +
        " · worst " +
        String(row.worst).padStart(6) +
        " ms · " +
        row.frames +
        " frames" +
        (row.enough ? "" : " (too few for a true 1% low)"),
    );
  }
  lines.push("");
  lines.push("graphics: " + tierNow());
  lines.push("peak draw calls " + r.peak.calls + " · peak triangles " + r.peak.tris + " · textures " + r.peak.tex + " · geometries " + r.peak.geo);
  lines.push("console errors seen " + r.errors.length + (r.errors.length ? " · last: " + r.errors[r.errors.length - 1] : ""));
  return lines.join("\n");
}

/* ---------- the sweep: run by game/selfplay.js ---------- */

export function sweepAvailable() {
  return typeof window !== "undefined" && typeof window.__WYLD_STRESS === "function";
}

export async function runSweep() {
  if (!sweepAvailable()) return { ok: false, why: "no game to sweep" };
  try {
    const out = await window.__WYLD_STRESS();
    if (panelEl) paint();
    return out || { ok: true };
  } catch (e) {
    note("The sweep stopped: " + ((e && e.message) || e));
    return { ok: false, why: String((e && e.message) || e) };
  }
}

/* ---------- the panel ---------- */

let panelEl = null;
let bodyEl = null;
let rowsEl = null;
let sweepBtn = null;
let noteEl = null;
let lastPaint = 0;
let open = false;

const MONO = "ui-monospace,Menlo,Consolas,monospace";

function el(tag, style, text) {
  const n = document.createElement(tag);
  if (style) n.setAttribute("style", style);
  if (text != null) n.textContent = text;
  return n;
}

function note(text) {
  if (!noteEl) return;
  noteEl.textContent = text || "";
}

function row(label) {
  const r = el("div", "display:flex;gap:8px;align-items:baseline;font:11px/1.5 " + MONO + ";color:#e6dcc8");
  const a = el("span", "flex:0 0 118px;color:#9fbfa5;overflow:hidden;text-overflow:ellipsis;white-space:nowrap", label);
  const b = el("span", "flex:1 1 auto;text-align:right;white-space:pre", "—");
  r.appendChild(a);
  r.appendChild(b);
  rowsEl.appendChild(r);
  return b;
}

function buildPanel() {
  if (panelEl || typeof document === "undefined" || !document.body) return;
  panelEl = el(
    "div",
    [
      "position:fixed",
      "left:8px",
      "top:calc(8px + env(safe-area-inset-top,0px))",
      "z-index:9996",
      "width:min(320px,calc(100vw - 16px))",
      "max-height:76vh",
      "overflow:auto",
      "padding:9px 10px",
      "border-radius:10px",
      "background:rgba(12,10,18,.9)",
      "border:1px solid #ffcf8a44",
      "color:#e6dcc8",
      "box-shadow:0 8px 24px #000a",
      "display:none",
    ].join(";"),
  );
  panelEl.id = "speedPanel";
  const head = el("div", "display:flex;gap:8px;align-items:center");
  head.appendChild(el("div", "flex:1 1 auto;font:700 10px/1.2 " + MONO + ";letter-spacing:.14em;color:#ffb066", "SPEED · BUILD 432"));
  const hide = el("button", "border:1px solid #ffcf8a55;background:#1b1230;color:#ffe9cf;border-radius:6px;padding:3px 8px;font:600 10px/1.3 " + MONO, "HIDE");
  hide.type = "button";
  hide.onclick = () => toggle(false);
  head.appendChild(hide);
  panelEl.appendChild(head);

  bodyEl = el("div", "margin-top:6px");
  panelEl.appendChild(bodyEl);
  rowsEl = el("div");
  bodyEl.appendChild(rowsEl);

  const liveRows = {};
  liveRows.tier = row("graphics");
  liveRows.fps = row("now");
  liveRows.ms = row("frame time");
  liveRows.low = row("1% low · here");
  liveRows.calls = row("draw calls");
  liveRows.tris = row("triangles");
  liveRows.geo = row("geometries");
  liveRows.tex = row("textures");
  liveRows.mem = row("memory");
  bodyEl.appendChild(el("div", "height:6px"));
  bodyEl.appendChild(el("div", "font:700 9.5px/1.4 " + MONO + ";letter-spacing:.12em;color:#ffb066;margin:4px 0 2px", "1% LOW BY PLACE"));
  const legsWrap = el("div");
  bodyEl.appendChild(legsWrap);
  panelEl.__rows = { liveRows, legRows: {}, legsWrap, order: "" };

  const btns = el("div", "display:flex;gap:6px;margin-top:8px;flex-wrap:wrap");
  sweepBtn = el(
    "button",
    "flex:1 1 100%;min-height:38px;border-radius:8px;border:1px solid #ffcf8ecc;background:linear-gradient(#3a2656,#241539);color:#ffe9cf;font:700 10.5px/1.2 " + MONO + ";letter-spacing:.1em;cursor:pointer",
    "RUN 30-SECOND SWEEP",
  );
  sweepBtn.type = "button";
  sweepBtn.onclick = () => {
    if (sweepBtn.disabled) return;
    note("The sweep is running. Let it finish.");
    runSweep().then((r) => {
      note(r && r.ok ? "Sweep done. The numbers are in the list." : "The sweep could not run: " + ((r && r.why) || "no game"));
    });
  };
  btns.appendChild(sweepBtn);
  const copy = el(
    "button",
    "flex:1 1 auto;min-height:32px;border-radius:8px;border:1px solid #ffcf8a44;background:#1b1230;color:#ffe9cf;font:600 10px/1.2 " + MONO,
    "COPY TEXT",
  );
  copy.type = "button";
  copy.onclick = () => {
    const text = reportText();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(() => note("Copied."), () => note("The phone would not copy. The text is in the console."));
      }
    } catch {}
    try {
      console.log(text);
    } catch {}
  };
  btns.appendChild(copy);
  panelEl.appendChild(btns);

  noteEl = el("div", "margin-top:6px;font:11px/1.4 " + MONO + ";color:#cbbbd8");
  panelEl.appendChild(noteEl);
  document.body.appendChild(panelEl);
}

function fmt(n, suffix) {
  if (n == null || !isFinite(n)) return "—";
  return String(n) + (suffix || "");
}

/* the region rows are made from the game's zone list, which does not exist
   at the title: they are built again when the list appears */
function ensureLegRows() {
  const rows = panelEl.__rows;
  if (!rows || !rows.legsWrap) return rows ? rows.legRows : {};
  const names = order();
  const key = names.join("|");
  if (rows.order === key) return rows.legRows;
  rows.order = key;
  rows.legRows = {};
  rows.legsWrap.textContent = "";
  const keep = rowsEl;
  rowsEl = rows.legsWrap;
  for (const name of names) rows.legRows[name] = row(name);
  rowsEl = keep;
  return rows.legRows;
}

function paint() {
  if (!panelEl || !panelEl.__rows) return;
  const { liveRows } = panelEl.__rows;
  const legRows = ensureLegRows();
  const cur = legs.get(current);
  liveRows.tier.textContent = tierNow();
  liveRows.fps.textContent = fmt(live.fps, " fps");
  liveRows.ms.textContent = fmt(Math.round(live.ms * 10) / 10, " ms");
  liveRows.low.textContent = cur && cur.count ? fmt(lowFps(cur.times, cur.count), " fps") : "—";
  liveRows.calls.textContent = fmt(live.calls);
  liveRows.tris.textContent = fmt(live.tris);
  liveRows.geo.textContent = fmt(live.geo);
  liveRows.tex.textContent = fmt(live.tex);
  liveRows.mem.textContent = live.heapMB == null ? "not recorded" : fmt(live.heapMB, " MB");
  for (const name of Object.keys(legRows)) {
    const l = legs.get(name);
    const cell = legRows[name];
    if (!l || !l.count) {
      cell.textContent = "not measured";
      continue;
    }
    cell.textContent =
      "1% low " + fmt(lowFps(l.times, l.count)) + " · avg " + fmt(meanFps(l.times, l.count)) + " · " + l.count + "f";
  }
  if (sweepBtn) sweepBtn.disabled = !sweepAvailable();
}

function toggle(on) {
  open = on == null ? !open : !!on;
  if (open) {
    buildPanel();
    if (panelEl) panelEl.style.display = "block";
    startSampling();
    paint();
  } else if (panelEl) {
    panelEl.style.display = "none";
  }
  try {
    localStorage.setItem("wyld.speed", open ? "on" : "off");
  } catch {}
  return open;
}

/* a small door, so a phone with no F9 can open the panel */
function mountChip() {
  if (typeof document === "undefined" || !document.body || document.getElementById("speedChip")) return;
  const chip = document.createElement("button");
  chip.type = "button";
  chip.id = "speedChip";
  chip.textContent = "speed";
  chip.setAttribute(
    "style",
    "position:fixed;right:10px;top:calc(62px + env(safe-area-inset-top,0px));z-index:9996;padding:4px 9px;border-radius:999px;background:rgba(10,8,16,.55);border:1px solid #ffcf8a33;color:#e6dcc8;font:600 10px/1 ui-monospace,Menlo,Consolas,monospace;opacity:.62;cursor:pointer",
  );
  chip.onclick = () => toggle();
  document.body.appendChild(chip);
}

/* the title button: plain words, no jargon */
function mountTitle() {
  if (typeof document === "undefined") return;
  const title = document.getElementById("title");
  if (!title || document.getElementById("speedBtn")) return;
  const b = document.createElement("button");
  b.type = "button";
  b.id = "speedBtn";
  b.textContent = "CHECK SPEED";
  b.title = "Shows the frame rate and runs a 30-second test.";
  b.setAttribute(
    "style",
    [
      "position:relative",
      "z-index:3",
      "margin-top:4px",
      "min-height:40px",
      "padding:0 16px",
      "border-radius:999px",
      "border:1px solid #c9a15a66",
      "background:#0b07108c",
      "color:#e6cfae",
      "font:600 11px/1 Verdana,sans-serif",
      "letter-spacing:.14em",
      "text-transform:uppercase",
      "cursor:pointer",
    ].join(";"),
  );
  b.onclick = (e) => {
    try {
      e.stopPropagation();
      e.preventDefault();
    } catch {}
    toggle(true);
    if (!sweepAvailable()) note("Open the game first, then run the sweep.");
  };
  title.appendChild(b);
}

/* ---------- errors: record, never swallow ---------- */

function remember(what) {
  if (errors.length >= 20) errors.shift();
  errors.push(String(what).slice(0, 200));
  note("An error was seen: " + String(what).slice(0, 120));
}

/* ---------- the freeze guard ----------

   The frame chain stops itself when the page is put to sleep. If it is ever
   stopped while the page is awake, nothing on the screen moves again. This
   checks the game's own frame counter every 1.5 s and restarts the chain once
   when the counter has not moved. The 4 ms guard in the frame loop itself
   keeps two chains from running together, so a false alarm costs nothing. */

function watchdog() {
  let seen = -1;
  let still = 0;
  setInterval(() => {
    try {
      if (document.hidden || window.__WYLD_ASLEEP) {
        still = 0;
        return;
      }
      const tick = Number(window.__WYLD_TICK) || 0;
      if (tick === seen) {
        still += 1;
        if (still >= 2) {
          still = 0;
          remember("the frame loop had stopped; it was restarted");
          if (typeof window.__WYLD_WAKE === "function") window.__WYLD_WAKE();
        }
      } else {
        seen = tick;
        still = 0;
      }
    } catch {}
  }, 1500);
}

/* ---------- boot ---------- */

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined" || typeof document === "undefined") return false;
  booted = true;
  const add = () => {
    mountChip();
    mountTitle();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add, { once: true });
  else add();
  try {
    window.addEventListener("unhandledrejection", (e) => remember((e && e.reason && e.reason.message) || (e && e.reason) || "a promise failed"));
    window.addEventListener("error", (e) => remember((e && e.message) || "an error"));
  } catch {}
  watchdog();
  try {
    window.addEventListener("keydown", (e) => {
      if (e.key === "F9" || e.key === "f9") {
        e.preventDefault();
        toggle();
      }
    });
  } catch {}

  /* sampling also runs with the panel closed, but only after it is asked for:
     a run needs frames from the places it visits */
  const want = PERF || STRESS;
  if (want) {
    startSampling();
    const show = () => {
      toggle(true);
      if (STRESS) {
        note("The sweep starts on its own after the world opens.");
        const trySweep = (n) => {
          if (sweepAvailable()) {
            runSweep().then((r) => note(r && r.ok ? "Sweep done. The numbers are in the list." : "The sweep could not run: " + ((r && r.why) || "no game")));
            return;
          }
          if (n > 120) {
            note("There was no game to sweep.");
            return;
          }
          setTimeout(() => trySweep(n + 1), 500);
        };
        setTimeout(() => trySweep(0), 800);
      }
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", show, { once: true });
    else show();
  }

  try {
    window.__WYLD_SPEED = {
      open: () => toggle(true),
      close: () => toggle(false),
      toggle,
      report,
      text: reportText,
      sweep: runSweep,
      errors: () => errors.slice(),
      legs: () => [...legs.keys()],
    };
  } catch {}
  return true;
}

export default { boot, report, reportText, runSweep, legFor, lowFps, meanFps, worstMs, LEG_ORDER };
