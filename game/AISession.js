/* AI session recorder (build 410).
   One small file the game writes by itself so a phone can send it back.

   File layout, repeated per frame:
     "AIFR"  u32 metaLength  u32 imageLength  meta JSON  JPEG bytes
   Kept from build 385 so old readers still open new files. */

const MAGIC = [65, 73, 70, 82];
const FILE_PREFIX = "session-410-";

const SESSION = {
  maxFrames: 24,
  width: 640,
  height: 360,
  quality: 0.6,
  hardMaxBytes: 8 * 1024 * 1024,
  jpegCopies: 12,
};

let lineEl = null;
let shotsEl = null;

function line() {
  if (typeof document === "undefined") return null;
  if (lineEl && lineEl.isConnected) return lineEl;
  lineEl = document.getElementById("aiSessionLine");
  if (!lineEl) {
    lineEl = document.createElement("div");
    lineEl.id = "aiSessionLine";
    lineEl.setAttribute(
      "style",
      [
        "position:fixed",
        "left:50%",
        "bottom:14px",
        "transform:translateX(-50%)",
        "max-width:92vw",
        "padding:7px 12px",
        "border-radius:8px",
        "background:rgba(18,12,8,.86)",
        "border:1px solid #6b5a44",
        "color:#ffe6b8",
        "font:12px/1.35 ui-monospace,monospace",
        "text-align:center",
        "z-index:9998",
        "display:none",
        "pointer-events:none",
      ].join(";"),
    );
    document.body.appendChild(lineEl);
  }
  return lineEl;
}

function say(text) {
  const el = line();
  if (!el) return;
  el.textContent = text;
  el.style.display = text ? "block" : "none";
  el.style.pointerEvents = "none";
}

function stamp(d) {
  const p = (n) => String(n).padStart(2, "0");
  return (
    d.getFullYear() +
    p(d.getMonth() + 1) +
    p(d.getDate()) +
    "-" +
    p(d.getHours()) +
    p(d.getMinutes())
  );
}

function mb(bytes) {
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

export function packFrame(meta, image) {
  const m = new TextEncoder().encode(JSON.stringify(meta || {}));
  const img = image instanceof Uint8Array ? image : new Uint8Array(image || []);
  const out = new Uint8Array(12 + m.length + img.length);
  out.set(MAGIC, 0);
  const dv = new DataView(out.buffer);
  dv.setUint32(4, m.length, true);
  dv.setUint32(8, img.length, true);
  out.set(m, 12);
  out.set(img, 12 + m.length);
  return out;
}

function anchorDownload(bytes, name, type) {
  try {
    const blob = new Blob([bytes], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    a.style.position = "fixed";
    a.style.left = "-9999px";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 20000);
    return true;
  } catch {
    return false;
  }
}

function showJpegLinks(frames) {
  if (typeof document === "undefined") return;
  const list = frames.slice(-SESSION.jpegCopies);
  if (shotsEl && shotsEl.isConnected) shotsEl.remove();
  shotsEl = document.createElement("div");
  shotsEl.id = "aiSessionShots";
  shotsEl.setAttribute(
    "style",
    [
      "position:fixed",
      "left:8px",
      "right:8px",
      "bottom:58px",
      "max-height:38vh",
      "overflow:auto",
      "display:flex",
      "flex-wrap:wrap",
      "gap:6px",
      "padding:8px",
      "border-radius:8px",
      "background:rgba(18,12,8,.92)",
      "border:1px solid #6b5a44",
      "z-index:9999",
      "font:11px/1.2 ui-monospace,monospace",
    ].join(";"),
  );
  const title = document.createElement("div");
  title.textContent = "frames one by one — tap, then Save image";
  title.style.color = "#ffe6b8";
  title.style.width = "100%";
  shotsEl.appendChild(title);
  list.forEach((f, i) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([f.jpg], { type: "image/jpeg" }));
    a.download = "410-" + String(i + 1).padStart(2, "0") + ".jpg";
    a.textContent = "410-" + String(i + 1).padStart(2, "0");
    a.style.color = "#c8a781";
    a.style.padding = "4px 6px";
    a.style.border = "1px solid #4a3d2e";
    a.style.borderRadius = "5px";
    a.style.textDecoration = "none";
    shotsEl.appendChild(a);
  });
  const close = document.createElement("button");
  close.textContent = "close";
  close.style.cssText =
    "margin-left:auto;background:#2a2118;color:#ffe6b8;border:1px solid #6b5a44;border-radius:5px;padding:4px 8px;font:11px ui-monospace,monospace";
  close.onclick = () => shotsEl.remove();
  shotsEl.appendChild(close);
  document.body.appendChild(shotsEl);
}

export function createSession({ renderer, getState = () => null, onFrame = null, fileName = "" } = {}) {
  const frames = [];
  const canvas = document.createElement("canvas");
  canvas.width = SESSION.width;
  canvas.height = SESSION.height;
  const ctx = canvas.getContext("2d", { alpha: false });
  let saved = false;
  let lastName = "";
  let seq = 0;

  function grab() {
    const src = renderer && renderer.domElement;
    if (!src || !ctx) return Promise.resolve(null);
    // cover-crop the screen into 16:9 so nothing is squashed
    const sw = src.width || 640;
    const sh = src.height || 360;
    const target = SESSION.width / SESSION.height;
    const aspect = sw / sh;
    let cw = sw;
    let ch = sh;
    if (aspect > target) cw = sh * target;
    else ch = sw / target;
    const cx = (sw - cw) / 2;
    const cy = (sh - ch) / 2;
    try {
      ctx.drawImage(src, cx, cy, cw, ch, 0, 0, SESSION.width, SESSION.height);
    } catch {
      return Promise.resolve(null);
    }
    return new Promise((resolve) => {
      try {
        canvas.toBlob(
          (blob) => {
            if (!blob) return resolve(null);
            blob
              .arrayBuffer()
              .then((buf) => resolve(new Uint8Array(buf)))
              .catch(() => resolve(null));
          },
          "image/jpeg",
          SESSION.quality,
        );
      } catch {
        resolve(null);
      }
    });
  }

  function meta(leg) {
    const state = (() => {
      try {
        return getState() || {};
      } catch {
        return {};
      }
    })();
    const info = renderer && renderer.info;
    const fps = typeof window !== "undefined" && window.__WYLD_FPS ? window.__WYLD_FPS : null;
    let region = state.zone || null;
    if (!region && typeof window !== "undefined" && typeof window.__WYLD_REGION_AT === "function") {
      try {
        region = window.__WYLD_REGION_AT();
      } catch {
        region = null;
      }
    }
    return {
      frameId: ++seq,
      leg: leg || "manual",
      timestamp: Date.now(),
      fps: typeof fps === "number" ? +fps.toFixed(1) : null,
      drawCalls: info ? info.render.calls : null,
      triangles: info ? info.render.triangles : null,
      geometries: info ? info.memory.geometries : null,
      textures: info ? info.memory.textures : null,
      region: region || null,
      zone: state.zone || null,
      timeOfDay: state.timeOfDay !== undefined ? state.timeOfDay : null,
      playerHP: state.playerHP !== undefined ? state.playerHP : null,
      activeKin: state.activeKin || null,
      camPos: state.camPos || null,
      draws: state.draws || null,
      build: 411,
      size: [SESSION.width, SESSION.height],
      quality: SESSION.quality,
    };
  }

  function totalBytes() {
    let n = 0;
    for (const f of frames) n += f.packet.length;
    return n;
  }

  async function capture(leg = "manual", image = null) {
    /* tour mode may hand in a finished 640x360 JPEG (a full-page frame with
       the interface on it); it still goes through the same packer, caps and
       save path as a canvas grab */
    const jpg = image && image.length ? image : await grab();
    if (!jpg || !jpg.length) return null;
    const m = meta(leg);
    const packet = packFrame(m, jpg);
    frames.push({ meta: m, jpg, packet });
    while (frames.length > SESSION.maxFrames) frames.shift();
    while (totalBytes() > SESSION.hardMaxBytes && frames.length > 1) frames.shift();
    saved = false;
    const el = line();
    if (el) {
      if (el.dataset.mode !== "saved") {
        el.dataset.mode = "rec";
        say("recording " + frames.length + " frames, " + mb(totalBytes()));
        el.style.display = "block";
      }
    }
    if (onFrame) {
      try {
        onFrame(frames.length, totalBytes());
      } catch {}
    }
    return m;
  }

  function save(opts) {
    const download = !opts || opts.download !== false;
    if (!frames.length) {
      say("nothing recorded yet — hold the screen one second");
      return null;
    }
    const bytes = new Uint8Array(totalBytes());
    let at = 0;
    for (const f of frames) {
      bytes.set(f.packet, at);
      at += f.packet.length;
    }
    /* a tour leg names its own file (tour-411-leg2.bin); everything else keeps
       the session stamp so no two saves land on the same name */
    const name = fileName || FILE_PREFIX + stamp(new Date()) + ".bin";
    lastName = name;
    const ok = download ? anchorDownload(bytes, name, "application/octet-stream") : true;
    const el = line();
    if (el) {
      el.dataset.mode = "saved";
      lineEl.style.pointerEvents = "auto";
      lineEl.title = "tap to get the frames one by one";
      lineEl.onclick = () => showJpegLinks(frames);
    }
    say(
      (ok ? "saved " : "could not write ") +
        frames.length +
        " frames, " +
        mb(bytes.length) +
        (ok ? " — " + name + " · tap here for frames" : " — tap here for frames one by one"),
    );
    if (!ok) showJpegLinks(frames);
    saved = true;
    return bytes;
  }

  return {
    capture,
    save,
    /* build 442: one file per leg, so the recorder is emptied between legs */
    reset() {
      frames.length = 0;
      saved = false;
      seq = 0;
      try {
        const el = line();
        if (el) el.dataset.mode = "rec";
      } catch {}
    },
    setFileName(n) {
      fileName = n || fileName;
    },
    frames,
    get count() {
      return frames.length;
    },
    get bytes() {
      return totalBytes();
    },
    get saved() {
      return saved;
    },
    get fileName() {
      return lastName;
    },
    get shots() {
      return frames;
    },
    showLinks: () => showJpegLinks(frames),
    session: SESSION,
  };
}

/* ---- self play: twelve timed legs, one frame each, saves at the end ---- */

const LEGS = [
  ["walk · camp", 0, -0.7, null],
  ["sprint · road", 0, -0.9, "btnSprint"],
  ["calling screen", 0, 0, "call"],
  ["walk · eggs", 0.5, -0.6, null],
  ["walk · town edge", 0.9, -0.2, null],
  ["walk · pond", -0.9, -0.2, null],
  ["fishing cast", 0, 0, "btnFish"],
  ["fight", 0, -0.5, "btnStrike"],
  ["walk · ranch", 0, 0.75, null],
  ["night", 0, 0, "btnRest"],
  ["dawn road", -0.4, 0.5, null],
  ["back home", 0, -0.5, null],
];

function stick() {
  return typeof document === "undefined" ? null : document.getElementById("stick");
}

function pushStick(x, y) {
  const el = stick();
  if (!el) return false;
  const r = el.getBoundingClientRect();
  if (!r.width) return false;
  const cx = r.left + r.width / 2;
  const cy = r.top + r.height / 2;
  const m = r.width * 0.34;
  const send = (type, px, py) =>
    el.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 41001,
        pointerType: "touch",
        isPrimary: true,
        clientX: px,
        clientY: py,
      }),
    );
  if (!pushStick.down) {
    send("pointerdown", cx, cy);
    pushStick.down = true;
  }
  send("pointermove", cx + x * m, cy + y * m);
  return true;
}

function releaseStick() {
  const el = stick();
  if (el && pushStick.down) {
    try {
      el.dispatchEvent(
        new PointerEvent("pointerup", {
          bubbles: true,
          pointerId: 41001,
          pointerType: "touch",
          isPrimary: true,
        }),
      );
    } catch {}
  }
  pushStick.down = false;
}

function click(id) {
  const el = typeof document !== "undefined" ? document.getElementById(id) : null;
  if (!el) return false;
  try {
    el.click();
    return true;
  } catch {
    return false;
  }
}

function clickCalling() {
  const screen = document.getElementById("callingScreen");
  if (screen) {
    const b = screen.querySelector("button:not([disabled])");
    if (b) {
      b.click();
      return true;
    }
  }
  const menu = document.getElementById("btnMenu");
  if (menu) {
    menu.click();
    setTimeout(() => {
      const cand = [...document.querySelectorAll("button")].find((el) =>
        /calling/i.test(el.textContent || ""),
      );
      if (cand) cand.click();
    }, 600);
    return true;
  }
  return false;
}

function bootGate() {
  const start = document.getElementById("btnStart");
  const cont = document.getElementById("btnContinue");
  if (cont && cont.offsetParent) {
    cont.click();
    return true;
  }
  if (start && start.offsetParent) {
    start.click();
    return true;
  }
  return false;
}

export function startAiPlay({ session, getState = () => null, legMs = 5000 } = {}) {
  if (!session) return null;
  const log = [];
  let i = 0;
  const t0 = Date.now();
  const el = line();
  if (el) el.style.display = "block";
  say("AI play: waiting for the world");

  const gate = setInterval(() => {
    bootGate();
    if (document.getElementById("callingScreen")) clickCalling();
    const s = stick();
    const ready = s && s.getBoundingClientRect().width > 0;
    if (ready || Date.now() - t0 > 18000) {
      clearInterval(gate);
      setTimeout(runLeg, 1200);
    }
  }, 1200);

  function finish() {
    releaseStick();
    const bytes = session.save();
    log.push({ end: Date.now(), frames: session.count, bytes: session.bytes, file: session.fileName });
    if (typeof window !== "undefined") window.__AI_PLAY = { done: true, log, bytes: session.bytes };
    return bytes;
  }

  function runLeg() {
    if (i >= LEGS.length) return finish();
    const [name, x, y, action] = LEGS[i];
    say("AI play " + (i + 1) + "/" + LEGS.length + " · " + name);
    log.push({ leg: name, at: Date.now() });
    if (action === "call") clickCalling();
    else if (action) click(action);
    if (x || y) pushStick(x, y);
    else releaseStick();
    setTimeout(async () => {
      releaseStick();
      try {
        await session.capture(name);
      } catch {}
      i += 1;
      setTimeout(runLeg, 150);
    }, legMs);
  }

  return { stop: () => releaseStick(), log };
}
