import * as Capture from "./capture-476.js?v=508";
/* Build 429 — the frame log. One file, one send button, no account.

   One .bin file, written in the game, growing all session. Same container the
   reader knows: "AIFR", meta length u32 LE, image length u32 LE, meta JSON,
   JPEG. Every record carries the numbers the ?perf=1 table shows plus where the
   keeper stands and what screen is open, so a picture and its numbers sit in
   one record.

   The bytes are kept in this page and in IndexedDB. One button, SEND FRAMES,
   hands the file to the phone: the share sheet with the file attached where the
   phone allows it, a plain download of the same file where it does not. No
   account, no sign-in, no consent, no popup, no call to any other host, and
   nothing that reloads or moves the page.

   ?frames=0 turns the whole recorder off.
*/

const FILE_NAME = "living-wyld-frames.bin";
const GRAB_MS = 1500;
const GRAB_WIDTH = 480;
const JPEG_Q = 0.55;
const DB = "wyld-frames";
const STORE = "log";

/* ?frames=0 — the recorder stays off. No panel, no button. */
const OFF = (() => {
  try {
    return new URLSearchParams(location.search).get("frames") === "0";
  } catch {
    return false;
  }
})();

const on = (() => {
  try {
    const q = new URLSearchParams(location.search);
    if (q.get("stats") === "1" || q.get("perf") === "1") return true;
    const saved = localStorage.getItem("wyld.stats");
    if (saved === "on") return true;
  } catch {}
  return false;
})();

const state = {
  started: false,
  build: null,
  canvas: null,
  visible: false,
  seq: 0,
  bytes: 0,
  records: 0,
  lastFps: 0,
  lastMs: 0,
  chunks: [],
  blob: null,
  send: "",
  busy: false,
};

/* the self-play run holds at a stop until the frame rate settles, then asks
   for one record here; the timed grab stands still while it does */
let paused = false;

/* ---------- small helpers ---------- */
const enc = new TextEncoder();
function u32(n) {
  return [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
}
function mb(bytes) {
  return (bytes / 1048576).toFixed(2) + " MB";
}
function idb() {
  return new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("no IndexedDB"));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { autoIncrement: true });
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error || new Error("IndexedDB refused"));
  });
}
async function putChunk(bytes) {
  try {
    const db = await idb();
    await new Promise((res, rej) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).add(bytes);
      tx.oncomplete = res;
      tx.onerror = () => rej(tx.error);
    });
    return true;
  } catch {
    return false;
  }
}
async function allChunks() {
  try {
    const db = await idb();
    return await new Promise((res) => {
      const out = [];
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) return res(out);
        out.push(c.value);
        c.continue();
      };
      req.onerror = () => res(out);
    });
  } catch {
    return [];
  }
}
/* the whole file, built from the chunks kept in this page. Synchronous on
   purpose: a tap must be able to open the share sheet before the phone forgets
   the tap. When the page was reloaded the chunks come back from IndexedDB once,
   before the panel is drawn. */
let hydrating = null;
function hydrate() {
  if (state.chunks.length || state.blob || hydrating) return;
  hydrating = blobOf().then((b) => {
    hydrating = null;
    if (b && b.size) {
      state.blob = b;
      paintPanel();
    }
  });
}
function fileNow() {
  if (!state.blob && !state.chunks.length) return null;
  if (!state.blob) state.blob = new Blob(state.chunks, { type: "application/octet-stream" });
  return state.blob;
}
async function blobOf() {
  if (state.chunks.length) return fileNow();
  const parts = await allChunks();
  if (!parts.length) return null;
  return new Blob(parts, { type: "application/octet-stream" });
}
function keep(rec) {
  state.chunks.push(rec);
  state.blob = null; /* rebuilt on the next tap, from the same references */
  state.records++;
  state.bytes += rec.length;
}

/* one record on demand, same bytes as the timed grab */
function record(extra) {
  if (OFF || !state.started) return null;
  const shot = grab(state.canvas);
  if (!shot || !shot.bytes || !shot.bytes.length) return null;
  const meta = Object.assign(
    numbers(),
    {
      build: state.build || null,
      t: Date.now(),
      size: [shot.w, shot.h],
      sceneShare: shot.share,
      index: state.records + 1,
    },
    extra || {},
  );
  if (!meta.leg) meta.leg = (meta.place && meta.place.zone) || "play";
  const rec = pack(meta, shot.bytes);
  keep(rec);
  putChunk(rec);
  return meta;
}

/* ---------- the record ---------- */
function numbers() {
  const gpu = (window.__WYLD_GPU && window.__WYLD_GPU.renderer) || null;
  const info = gpu && gpu.info;
  const mem = typeof performance !== "undefined" && performance.memory ? performance.memory.usedJSHeapSize : null;
  let place = null;
  let screen = "";
  try {
    if (typeof window.__WYLD_STATE === "function") {
      const s = window.__WYLD_STATE() || {};
      place = s.place || null;
      screen = s.screen || "";
    }
  } catch {}
  return {
    fps: Math.round(state.lastFps * 10) / 10,
    frameMs: Math.round(state.lastMs * 100) / 100,
    drawCalls: info ? info.render.calls : 0,
    triangles: info ? info.render.triangles : 0,
    programs: info && info.programs ? info.programs.length : 0,
    geometries: info ? info.memory.geometries : 0,
    textures: info ? info.memory.textures : 0,
    heapMB: mem == null ? null : Math.round((mem / 1048576) * 10) / 10,
    place,
    screen,
  };
}

function pack(meta, jpeg) {
  const m = enc.encode(JSON.stringify(meta));
  const out = new Uint8Array(12 + m.length + jpeg.length);
  out.set([65, 73, 70, 82], 0);
  out.set(u32(m.length), 4);
  out.set(u32(jpeg.length), 8);
  out.set(m, 12);
  out.set(jpeg, 12 + m.length);
  return out;
}

/* Build 476: one capture, shared with the tour. It draws a fresh frame, copies
   it, reads the pixels back and refuses a picture that is only background. */
let hookSet = false;
/* Build 509: a frame is only grabbed when the scene is the thing on screen.
   With a panel open the canvas is covered, the picture is empty, and every look
   back costs a full render plus a pixel read that blocks the page. So the log
   waits: no draw, no read, no record while a panel is up. */
function sceneCovered(canvas) {
  try {
    if (document.visibilityState === "hidden") return "the page is in the background";
    if (!canvas || !canvas.width || !canvas.height) return "there is no canvas to copy";
    const panel = document.querySelector("#panel");
    if (panel && panel.classList.contains("on")) return "a panel is open";
    if (!canvas.offsetWidth || !canvas.offsetHeight) return "the scene is not on screen";
  } catch {}
  return "";
}

function grab(canvas) {
  try {
    const covered = sceneCovered(canvas);
    if (covered) {
      state.lastGrabReason = covered;
      return null;
    }
    if (!hookSet) hookSet = Capture.setRenderHook(Capture.hookFromPage());
    /* Build 509: no fresh render, and the frame is only looked at on a device
       that has the time. A slow frame means the next record waits. */
    if (state.lastMs > 28) {
      state.lastGrabReason = "the frame is slow, so the log waits";
      return null;
    }
    const shot = Capture.captureScene(canvas, { width: GRAB_WIDTH, quality: JPEG_Q, redraw: false });
    if (!shot.ok) {
      state.lastGrabReason = shot.reason;
      try {
        console.warn("[FRAME] no picture: " + shot.reason);
      } catch {}
      return null;
    }
    state.lastGrabShare = shot.share;
    return { bytes: shot.bytes, w: shot.w, h: shot.h, share: shot.share };
  } catch (e) {
    state.lastGrabReason = String((e && e.message) || e);
    return null;
  }
}

/* ---------- the readout ---------- */
let outEl = null;
let chipEl = null;
let panelEl = null;

function readoutText() {
  const n = numbers();
  const heap = n.heapMB == null ? "mem -" : `mem ${n.heapMB} MB`;
  return `${n.fps.toFixed(0)} fps · ${n.frameMs.toFixed(1)} ms · ${n.drawCalls} calls · ${(n.triangles / 1000).toFixed(0)}k tris · ${heap}`;
}

function showReadout(v) {
  state.visible = !!v;
  try {
    localStorage.setItem("wyld.stats", v ? "on" : "off");
  } catch {}
  if (outEl) outEl.style.display = v ? "block" : "none";
  if (chipEl) chipEl.style.display = v ? "none" : "block";
}

function buildReadout() {
  if (!document.body) return;
  outEl = document.createElement("div");
  outEl.id = "wyldStats";
  outEl.setAttribute(
    "style",
    "position:fixed;left:50%;top:calc(4px + env(safe-area-inset-top,0px));transform:translateX(-50%);z-index:9997;padding:3px 8px;border-radius:8px;background:rgba(10,8,16,.62);border:1px solid #ffcf8a33;color:#e6dcc8;font:600 10px/1.25 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.02em;opacity:.75;pointer-events:auto;white-space:nowrap",
  );
  outEl.title = "Tap to hide the readout";
  outEl.addEventListener("click", () => showReadout(false));
  document.body.appendChild(outEl);

  chipEl = document.createElement("button");
  chipEl.type = "button";
  chipEl.id = "wyldStatsChip";
  chipEl.textContent = "stats";
  chipEl.setAttribute(
    "style",
    "position:fixed;right:10px;top:calc(30px + env(safe-area-inset-top,0px));z-index:9997;padding:4px 9px;border-radius:999px;background:rgba(10,8,16,.55);border:1px solid #ffcf8a33;color:#e6dcc8;font:600 10px/1 ui-monospace,Menlo,Consolas,monospace;opacity:.6;cursor:pointer",
  );
  chipEl.addEventListener("click", () => showReadout(true));
  document.body.appendChild(chipEl);
  showReadout(on);
}

/* ---------- send: the phone's share sheet, or a plain download ---------- */
function note(text) {
  state.send = text;
  paintPanel();
}

function download(blob) {
  try {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = FILE_NAME;
    a.rel = "noopener";
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try {
        a.remove();
        URL.revokeObjectURL(url);
      } catch {}
    }, 60000);
    note(`Saved as ${FILE_NAME} in your Downloads folder.`);
  } catch {
    note("The phone could not save the file. Try again.");
  }
}

/* One tap. Runs inside the tap handler and builds the file at once, so the
   share sheet gets the real file. Nothing here reloads, moves the page or
   touches the run. */
function sendFrames() {
  if (state.busy) return;
  const blob = fileNow();
  if (!blob || !blob.size) {
    note("No frames yet. Play for a few seconds, then tap again.");
    return;
  }
  state.busy = true;
  note("Opening the share sheet…");
  let file = null;
  try {
    file = new File([blob], FILE_NAME, { type: "application/octet-stream" });
  } catch {
    file = null;
  }
  const canShare = !!(file && navigator.canShare && navigator.share && navigator.canShare({ files: [file] }));
  if (!canShare) {
    state.busy = false;
    download(blob);
    return;
  }
  navigator
    .share({ files: [file], title: FILE_NAME })
    .then(() => note("Share sheet closed. The file went where you chose."))
    .catch((e) => {
      const m = String((e && e.name) || e);
      if (/abort/i.test(m)) note("Send cancelled. The frames are still here.");
      else download(blob);
    })
    .then(() => {
      state.busy = false;
    });
}

/* ---------- the panel: one big tap ---------- */
function paintPanel() {
  if (!panelEl) return;
  const size = fileNow();
  const has = !!(size && size.size);
  const line = has
    ? `${state.records} frames · ${mb(state.bytes)}`
    : "No frames yet. Play for a few seconds.";
  panelEl.innerHTML =
    `<div style="font-size:11px;letter-spacing:3px;color:#ffb066">FRAME LOG</div>` +
    `<h2 style="margin:4px 0 8px">Send frames</h2>` +
    `<p style="margin:0 0 4px;font-size:12.5px;line-height:1.5;color:#a897b6">${line}</p>` +
    `<p style="margin:0 0 12px;font-size:12.5px;line-height:1.5;color:#cbbbd8">File: <b style="color:#ffe9cf">${FILE_NAME}</b>${has ? " · " + mb(state.bytes) : ""}</p>` +
    `<button type="button" id="flSend" style="width:100%;min-height:60px;border-radius:14px;border:1px solid #ffcf8ecc;background:linear-gradient(#3a2656,#241539);color:#ffe9cf;font:700 15px/1.2 inherit;letter-spacing:1.6px;box-shadow:0 6px 18px #000a;cursor:pointer">SEND FRAMES</button>` +
    `<p style="margin:10px 0 0;font-size:13px;line-height:1.55;color:#cbbbd8">Opens your phone's share sheet with the file. No account and no sign-in.</p>` +
    (state.send ? `<p style="margin:8px 0 0;font-size:12.5px;line-height:1.5;color:#ffb08a">${state.send}</p>` : "") +
    `<p style="margin:12px 0 0;font-size:11.5px;line-height:1.45;color:#a897b6">Frames stay on this phone until you send them.</p>`;
  const b = panelEl.querySelector("#flSend");
  if (b) b.onclick = sendFrames;
}

function openPanel() {
  if (!panelEl) {
    panelEl = document.createElement("div");
    panelEl.id = "frameLogPanel";
    panelEl.setAttribute(
      "style",
      "position:fixed;inset:auto 0 0 0;z-index:10000;max-height:78vh;overflow:auto;padding:14px 16px calc(16px + env(safe-area-inset-bottom,0px));background:#140c22f2;border-top:1px solid #ffb06655;color:#ffe9c6;font:inherit;box-shadow:0 -10px 30px #000a",
    );
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = "Close";
    close.setAttribute("style", "float:right;min-height:34px;padding:0 12px;border-radius:999px;border:1px solid #ffcf8e66;background:#1b1230;color:#ffe9cf;font:700 11px/1 inherit");
    close.onclick = () => {
      panelEl.style.display = "none";
    };
    panelEl.appendChild(close);
    document.body.appendChild(panelEl);
  }
  panelEl.style.display = "block";
  paintPanel();
  hydrate();
}

/* ---------- the loop ---------- */
function start({ canvas, build } = {}) {
  if (OFF) {
    try {
      window.__WYLD_FRAMES = { off: true, state: () => ({ framesOff: true }) };
    } catch {}
    return;
  }
  if (state.started) return;
  state.started = true;
  state.build = build || null;
  state.canvas = canvas || null;
  buildReadout();
  try {
    localStorage.setItem("wyld.frames.build", String(build || ""));
  } catch {}

  /* the live readout, once a second */
  let shownAt = 0;
  let last = performance.now();
  let acc = 0;
  let frames = 0;
  const tick = (now) => {
    requestAnimationFrame(tick);
    const dt = now - last;
    last = now;
    if (dt > 0 && dt < 1000) {
      acc += dt;
      frames++;
    }
    if (now - shownAt > 900) {
      shownAt = now;
      if (acc > 0) {
        state.lastFps = 1000 / (acc / Math.max(1, frames));
        state.lastMs = acc / Math.max(1, frames);
      }
      acc = 0;
      frames = 0;
      if (state.visible && outEl) outEl.textContent = readoutText();
    }
    if (acc > 4000) {
      acc = 0;
      frames = 0;
    }
  };
  requestAnimationFrame(tick);

  /* build 517: this recorder copies the drawing buffer, which is not preserved,
     so on a normal page it only ever sees an empty frame and says so every 1.5 s.
     It is a debug tool: it runs only with ?frames=1. */
  if (!/[?&]frames=1/.test(location.search)) return;
  /* one record every 1.5 s, off the frame path */
  let grabbing = false;
  setInterval(() => {
    if (grabbing || paused) return;
    grabbing = true;
    try {
      const shot = grab(canvas);
      if (shot && shot.bytes && shot.bytes.length) {
        const n = numbers();
        const meta = Object.assign(n, {
          build: build || null,
          leg: (n.place && n.place.zone) || "play",
          t: Date.now(),
          size: [shot.w, shot.h],
      sceneShare: shot.share,
          index: state.records + 1,
        });
        const rec = pack(meta, shot.bytes);
        keep(rec);
        putChunk(rec);
        if (window.__WYLD_LAST_FRAME_RECORD !== undefined) window.__WYLD_LAST_FRAME_RECORD++;
      }
    } catch {}
    grabbing = false;
  }, GRAB_MS);

  window.__WYLD_FRAMES = {
    on: () => showReadout(true),
    off: () => showReadout(false),
    open: openPanel,
    send: sendFrames,
    state: () => ({
      started: state.started,
      framesOff: OFF,
      records: state.records,
      bytes: state.bytes,
      readout: state.visible,
      file: FILE_NAME,
      send: state.send,
      canShare: !!navigator.canShare,
    }),
    record: record,
    pause: () => {
      paused = true;
    },
    resume: () => {
      paused = false;
    },
    message: (text) => note(text),
    blob: blobOf,
    read: async () => {
      const b = await blobOf();
      return b ? b.arrayBuffer() : null;
    },
  };

  /* a clear door to the panel, left side above the stick stack, so the stick,
     the skills and the KIN button stay clear */
  const door = document.createElement("button");
  door.type = "button";
  door.id = "wyldFramesDoor";
  door.textContent = "SEND FRAMES";
  door.setAttribute(
    "style",
    "position:fixed;left:calc(18px + env(safe-area-inset-left,0px));bottom:calc(292px + env(safe-area-inset-bottom,0px));z-index:9997;min-height:46px;padding:0 14px;border-radius:10px;border:1px solid #ffcf8e77;background:linear-gradient(#2a1c40,#1b1230);color:#ffe9cf;font:700 11px/1.15 inherit;letter-spacing:1.1px;white-space:nowrap;box-shadow:0 3px 12px #000a;cursor:pointer;transform:scale(var(--ui-inv,1));transform-origin:bottom left",
  );
  door.onclick = openPanel;
  document.body.appendChild(door);

  /* the same door on the title screen, before a run */
  try {
    const title = document.getElementById("title");
    if (title && !title.querySelector("#wyldFramesTitle")) {
      const tb = document.createElement("button");
      tb.type = "button";
      tb.id = "wyldFramesTitle";
      tb.textContent = "Send frames";
      tb.setAttribute(
        "style",
        "position:relative;z-index:3;margin-top:2px;min-height:40px;padding:0 16px;border-radius:999px;border:1px solid #c9a15a66;background:#0b07108c;color:#e6cfae;font:600 11px/1 Verdana,sans-serif;letter-spacing:.14em;text-transform:uppercase;cursor:pointer",
      );
      tb.onclick = (e) => {
        try {
          e.stopPropagation();
        } catch {}
        openPanel();
      };
      title.appendChild(tb);
    }
  } catch {}
}

export { start, FILE_NAME };
export default { start, FILE_NAME };
