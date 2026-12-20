/* The frame report screen. Opens only from the ?perf=1 table.

   It reads a file the game itself wrote, shows the speed numbers as plain
   text, and can show the two worst frames as pictures. Every object URL it
   makes is remembered and freed on close, and no more than two are alive at
   once. Nothing here runs in play: the module is imported only when the perf
   table is asked for it. */

import { readFrames, summarise, worstTwo, frameLabel } from "./frame-reader.js?v=508";
import { budgetSummary, overBudget, CEILINGS } from "./frame-budget.js?v=508";

export const MAX_URLS = 2;

let live = null;

function el(tag, style, text) {
  const node = document.createElement(tag);
  if (style) node.setAttribute("style", style);
  if (text != null) node.textContent = text;
  return node;
}

function fmt(n) {
  if (typeof n !== "number" || !isFinite(n)) return "not recorded";
  return n.toLocaleString("en-US");
}

function revokeAll(state) {
  if (!state) return;
  for (const url of state.urls) {
    try {
      URL.revokeObjectURL(url);
    } catch {}
  }
  state.urls.length = 0;
}

function freeExtra(state) {
  while (state.urls.length > MAX_URLS - 1) {
    const old = state.urls.shift();
    try {
      URL.revokeObjectURL(old);
    } catch {}
  }
}

function addLine(state, label, value, muted) {
  const row = el(
    "div",
    "display:flex;gap:10px;padding:2px 0;font:13px/1.45 ui-monospace,Menlo,Consolas,monospace;color:" + (muted ? "#9a978c" : "#e6e1d2")
  );
  row.appendChild(el("span", "flex:0 0 92px;color:#8fae95", label));
  row.appendChild(el("span", "flex:1 1 auto;white-space:pre-wrap;word-break:break-word", value));
  state.body.appendChild(row);
}

function render(state) {
  const s = state.summary;
  state.body.textContent = "";
  if (!s) {
    addLine(state, "file", state.name || "no file chosen", true);
    return;
  }
  addLine(state, "file", s.name + " · " + fmt(s.bytes) + " bytes");
  addLine(
    state,
    "frames",
    fmt(s.frames) + (s.complete ? " · complete" : " · stops early: " + (s.stopReason || "cut")),
    !s.complete
  );
  addLine(state, "legs", s.legs.length ? s.legs.join(" → ") : "not recorded");
  addLine(state, "build", s.build == null ? "not recorded" : String(s.build), s.build == null);

  addLine(
    state,
    "worst fps",
    s.worstFps
      ? "frame " + s.worstFps.index + " · " + s.worstFps.value + " fps" + (s.worstFps.leg ? " · " + s.worstFps.leg : "")
      : "not recorded (this writer leaves fps empty)",
    !s.worstFps
  );
  addLine(
    state,
    "peak draws",
    s.peakDraws ? "frame " + s.peakDraws.index + " · " + fmt(s.peakDraws.value) + " draw calls" : "not recorded",
    !s.peakDraws
  );
  addLine(
    state,
    "peak tris",
    s.peakTris ? "frame " + s.peakTris.index + " · " + fmt(s.peakTris.value) + " triangles" : "not recorded",
    !s.peakTris
  );

  const f = s.frozen;
  const delta = f.deltaRecorded ? f.deltaLow + " below the recorder's " + 0.35 + " mark" : "pixel difference not recorded";
  addLine(state, "frozen", f.identical + " identical pictures · " + f.repeatedCounters + " repeated counters · " + delta, !f.deltaRecorded);

  /* the budget watchdog: name every frame that is over a ceiling */
  const budget = budgetSummary(state.parsed);
  for (const tier of ["phone", "desktop"]) {
    const row = budget.tiers[tier];
    const c = row.ceiling;
    const worst = row.over
      ? budget.named.find((n) => n.tier === tier).over.reduce((a, b) => (b.worst.value / b.worst.ceiling > a.worst.value / a.worst.ceiling ? b : a))
      : null;
    addLine(
      state,
      tier + " budget",
      row.measured === 0
        ? "not recorded (file has no draw calls or triangles)"
        : row.over +
          " of " +
          row.frames +
          " frames over " +
          c.calls +
          " calls / " +
          fmt(c.triangles) +
          " tris / " +
          c.frameMs +
          " ms" +
          (worst ? " · worst frame " + worst.index + " · " + worst.worst.field : ""),
      row.over > 0 || !row.measured
    );
  }
  const named = [];
  for (const frame of state.parsed.frames) {
    const check = overBudget(frame, "phone");
    if (!check.over.length) continue;
    const leg = frameLabel(frame.meta) || "frame " + frame.index;
    named.push(frame.index + " " + leg);
  }
  if (named.length) addLine(state, "over ceiling", named.slice(0, 6).join(" · ") + (named.length > 6 ? " · +" + (named.length - 6) + " more" : ""), true);

  const g = s.growth.geometries;
  addLine(state, "geometry", g ? fmt(g.from) + " → " + fmt(g.to) + " (" + (g.delta >= 0 ? "+" : "") + fmt(g.delta) + ")" : "not recorded", !g);
  const t = s.growth.textures;
  addLine(state, "textures", t ? fmt(t.from) + " → " + fmt(t.to) + " (" + (t.delta >= 0 ? "+" : "") + fmt(t.delta) + ")" : "not recorded", !t);

  if (s.missing.length) addLine(state, "note", "not in this file: " + s.missing.join(", "), true);
}

function read(state, buffer, name) {
  state.buffer = buffer;
  state.name = name || "file";
  state.parsed = readFrames(buffer);
  state.summary = summarise(state.parsed, { name: state.name, bytes: buffer });
  state.body.textContent = "";
  render(state);
}

function showFrames(state) {
  if (!state.parsed || !state.parsed.frames.length) return;
  const picks = worstTwo(state.parsed);
  const bytes = state.parsed.frames;
  const raw = state.buffer instanceof Uint8Array ? state.buffer : new Uint8Array(state.buffer);
  state.shots.textContent = "";
  let shown = 0;
  for (const pick of picks) {
    if (shown >= MAX_URLS) break;
    const frame = pick.frame;
    if (!frame.imageLength) continue;
    freeExtra(state);
    let url = "";
    try {
      const view = raw.subarray(frame.imageOffset, frame.imageOffset + frame.imageLength);
      url = URL.createObjectURL(new Blob([view], { type: "image/jpeg" }));
    } catch {
      continue;
    }
    state.urls.push(url);
    const card = el("div", "display:flex;flex-direction:column;gap:4px;max-width:46%");
    const img = el("img", "width:100%;height:auto;border:1px solid #3a3f36;background:#000");
    img.src = url;
    img.alt = "frame " + frame.index;
    const cap = frameLabel(frame.meta) || "frame";
    card.appendChild(img);
    card.appendChild(el("div", "font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#c9c4b4", "frame " + frame.index + " · " + pick.why + (cap ? " · " + cap : "")));
    state.shots.appendChild(card);
    shown++;
  }
  state.shotButton.disabled = shown === 0;
}

export function closeReport() {
  if (!live) return false;
  revokeAll(live);
  try {
    live.root.remove();
  } catch {}
  try {
    document.removeEventListener("keydown", live.onKey, true);
  } catch {}
  live.buffer = null;
  live.parsed = null;
  live.summary = null;
  const done = live.onClose;
  live = null;
  if (typeof done === "function") {
    try {
      done();
    } catch {}
  }
  return true;
}

export function isOpen() {
  return !!live;
}

export function openReport({ buffer = null, name = "", log = false, onClose = null } = {}) {
  closeReport();
  const root = el(
    "div",
    "position:fixed;inset:0;z-index:99999;background:rgba(6,8,7,.86);display:flex;align-items:center;justify-content:center;padding:12px"
  );
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-label", "Frame report");
  const panel = el(
    "div",
    "width:min(680px,100%);max-height:92vh;overflow:auto;background:#12150f;color:#e6e1d2;border:1px solid #3a3f36;border-radius:10px;padding:14px 16px;box-shadow:0 10px 40px rgba(0,0,0,.5)"
  );
  const head = el("div", "display:flex;align-items:center;gap:10px;margin-bottom:8px");
  head.appendChild(el("div", "flex:1 1 auto;font:600 15px/1.2 system-ui,sans-serif", "Recorded frames"));
  const close = el("button", "background:#22271f;color:#e6e1d2;border:1px solid #3a3f36;border-radius:6px;padding:6px 10px;font:13px system-ui,sans-serif", "Close");
  head.appendChild(close);
  panel.appendChild(head);

  const body = el("div", "margin:6px 0 10px");
  panel.appendChild(body);
  const shots = el("div", "display:flex;gap:10px;flex-wrap:wrap;margin:8px 0 12px");
  panel.appendChild(shots);

  const row = el("div", "display:flex;gap:8px;flex-wrap:wrap;align-items:center");
  const shotButton = el("button", "background:#22271f;color:#e6e1d2;border:1px solid #3a3f36;border-radius:6px;padding:6px 10px;font:13px system-ui,sans-serif", "Show worst two frames");
  const pick = el("button", "background:#22271f;color:#e6e1d2;border:1px solid #3a3f36;border-radius:6px;padding:6px 10px;font:13px system-ui,sans-serif", "Choose a .bin");
  const input = el("input");
  input.type = "file";
  input.accept = ".bin,application/octet-stream";
  input.style.display = "none";
  const hint = el("span", "font:12px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#8f8b7e", buffer ? "" : "Pick a frame file the game wrote.");
  row.appendChild(shotButton);
  row.appendChild(pick);
  row.appendChild(input);
  row.appendChild(hint);
  panel.appendChild(row);
  root.appendChild(panel);

  const state = { root, body, shots, urls: [], buffer: null, name, parsed: null, summary: null, shotButton, onClose, onKey: null };
  live = state;

  state.onKey = (e) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      closeReport();
    }
  };
  document.addEventListener("keydown", state.onKey, true);
  close.addEventListener("click", () => closeReport());
  root.addEventListener("pointerdown", (e) => {
    if (e.target === root) closeReport();
  });
  pick.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        hint.textContent = "";
        state.shots.textContent = "";
        revokeAll(state);
        read(state, reader.result, file.name);
        shotButton.disabled = false;
        if (log) console.log("[FRAMES]", JSON.stringify(state.summary));
      } catch (e) {
        body.textContent = "";
        addLine(state, "file", file.name + " · could not be read: " + String((e && e.message) || e), true);
      }
    };
    reader.onerror = () => {
      body.textContent = "";
      addLine(state, "file", file.name + " · could not be read", true);
    };
    reader.readAsArrayBuffer(file);
  });
  shotButton.addEventListener("click", () => showFrames(state));

  document.body.appendChild(root);

  if (buffer) {
    try {
      read(state, buffer, name || "buffer");
      shotButton.disabled = false;
      if (log) console.log("[FRAMES]", JSON.stringify(state.summary));
    } catch (e) {
      addLine(state, "file", "could not be read: " + String((e && e.message) || e), true);
    }
  } else {
    render(state);
    shotButton.disabled = true;
  }

  return {
    close: closeReport,
    summary: () => (live ? live.summary : null),
    urls: () => (live ? live.urls.slice() : []),
  };
}

export { readFrames, summarise };
