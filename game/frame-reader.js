/* Reader for the game's own frame files.

   Byte layout, straight from the writer in game/AISession.js (and the same
   container in game/AIDebugRecorder.js):

     "AIFR"                    4 bytes
     meta length, uint32 LE    4 bytes
     image length, uint32 LE   4 bytes
     meta JSON                 meta length bytes
     JPEG                      image length bytes

   Records follow each other until the file ends. There is no trailing footer
   and no per-record checksum, so a file that stops in the middle of a record
   is reported as cut at the last whole record.

   This file has no DOM and no three, so it runs in Node and can be checked
   against real files. It never reads past the end of the buffer. */

export const MAGIC = "AIFR";
export const HEADER_BYTES = 12;
export const NOT_RECORDED = "not recorded";
export const FROZEN_DELTA = 0.35;

function bytesOf(input) {
  if (input instanceof Uint8Array) return input;
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  if (input && input.buffer instanceof ArrayBuffer) return new Uint8Array(input.buffer, input.byteOffset || 0, input.byteLength);
  return null;
}

function findMagic(bytes, from) {
  for (let i = Math.max(0, from); i + 4 <= bytes.length; i++) {
    if (bytes[i] === 65 && bytes[i + 1] === 73 && bytes[i + 2] === 70 && bytes[i + 3] === 82) return i;
  }
  return -1;
}

function u32(bytes, at) {
  return (bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16) | (bytes[at + 3] << 24)) >>> 0;
}

function decodeMeta(bytes, from, length) {
  try {
    const text = new TextDecoder().decode(bytes.subarray(from, from + length));
    const meta = JSON.parse(text);
    if (!meta || typeof meta !== "object") return { meta: {}, metaError: "meta is not an object" };
    return { meta, metaError: "" };
  } catch (e) {
    return { meta: {}, metaError: String((e && e.message) || e) };
  }
}

/* returns the frames it could read, plus exactly why it stopped */
export function readFrames(input) {
  const bytes = bytesOf(input);
  if (!bytes) return { bytes: 0, frames: [], complete: false, stopReason: "no bytes", stopAt: 0, skipped: 0 };
  if (bytes.length === 0) return { bytes: 0, frames: [], complete: false, stopReason: "empty file", stopAt: 0, skipped: 0 };

  const frames = [];
  let at = 0;
  let skipped = 0;
  let stopReason = "";

  while (at < bytes.length) {
    if (at + HEADER_BYTES > bytes.length) {
      stopReason = "cut inside a header";
      break;
    }
    if (bytes[at] !== 65 || bytes[at + 1] !== 73 || bytes[at + 2] !== 70 || bytes[at + 3] !== 82) {
      const next = findMagic(bytes, at + 1);
      if (next < 0) {
        stopReason = frames.length ? "junk after the last frame" : "not a frame file";
        break;
      }
      skipped += next - at;
      at = next;
      if (at + HEADER_BYTES > bytes.length) {
        stopReason = "cut inside a header";
        break;
      }
    }
    const metaLength = u32(bytes, at + 4);
    const imageLength = u32(bytes, at + 8);
    const imageAt = at + HEADER_BYTES + metaLength;
    const end = imageAt + imageLength;
    if (!isFinite(metaLength) || !isFinite(imageLength) || metaLength > bytes.length || imageLength > bytes.length) {
      stopReason = "record length is not believable";
      break;
    }
    if (end > bytes.length) {
      stopReason = "cut inside a frame";
      break;
    }
    const { meta, metaError } = decodeMeta(bytes, at + HEADER_BYTES, metaLength);
    frames.push({ index: frames.length + 1, meta, metaError, imageOffset: imageAt, imageLength, offset: at, length: end - at });
    at = end;
  }

  return {
    bytes: bytes.length,
    frames,
    complete: at === bytes.length && !stopReason,
    stopReason: stopReason || (at === bytes.length ? "" : "stopped early"),
    stopAt: at,
    skipped,
  };
}

function num(v) {
  const n = typeof v === "string" ? Number(v) : v;
  return typeof n === "number" && isFinite(n) ? n : null;
}

function pick(meta, names) {
  for (const name of names) {
    if (!meta) continue;
    const parts = name.split(".");
    let v = meta;
    for (const p of parts) {
      if (v == null || typeof v !== "object") {
        v = undefined;
        break;
      }
      v = v[p];
    }
    const n = num(v);
    if (n !== null) return n;
  }
  return null;
}

function label(meta) {
  const leg = meta && typeof meta.leg === "string" ? meta.leg : "";
  if (leg) return leg;
  if (meta && typeof meta.catchReason === "string") return meta.catchReason;
  return "";
}

/* the same picture twice is a real measurement: the JPEG bytes are compared */
function sameImage(a, b) {
  if (!a || !b) return false;
  if (a.imageLength !== b.imageLength || a.imageLength === 0) return false;
  return true; /* compared by the caller against the actual bytes */
}

export function summarise(parsed, { name = "file", bytes = null } = {}) {
  const frames = (parsed && parsed.frames) || [];
  const raw = bytes && bytesOf(bytes) ? bytesOf(bytes) : null;

  const legs = [];
  for (const f of frames) {
    const l = label(f.meta);
    if (l && legs.indexOf(l) < 0) legs.push(l);
  }

  let worstFps = null;
  let peakDraws = null;
  let peakTris = null;
  let identical = 0;
  let repeated = 0;
  let deltaLow = 0;
  let deltaRecorded = false;
  let metaErrors = 0;

  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const m = f.meta || {};
    if (f.metaError) metaErrors++;

    const fps = pick(m, ["fps", "renderInfo.fps", "state.fps"]);
    if (fps !== null && (worstFps === null || fps < worstFps.value)) worstFps = { index: f.index, leg: label(m), value: fps };

    const calls = pick(m, ["drawCalls", "renderInfo.calls"]);
    if (calls !== null && (peakDraws === null || calls > peakDraws.value)) peakDraws = { index: f.index, leg: label(m), value: calls };

    const tris = pick(m, ["triangles", "renderInfo.triangles"]);
    if (tris !== null && (peakTris === null || tris > peakTris.value)) peakTris = { index: f.index, leg: label(m), value: tris };

    const delta = pick(m, ["pixels.delta", "delta"]);
    if (delta !== null) {
      deltaRecorded = true;
      if (delta < FROZEN_DELTA) deltaLow++;
    }

    if (i > 0) {
      const prev = frames[i - 1];
      if (raw && sameImage(f, prev)) {
        let equal = true;
        for (let k = 0; k < f.imageLength; k++) {
          if (raw[f.imageOffset + k] !== raw[prev.imageOffset + k]) {
            equal = false;
            break;
          }
        }
        if (equal) identical++;
      }
      const keys = ["drawCalls", "triangles", "geometries", "textures"];
      let allSame = true;
      let any = false;
      for (const key of keys) {
        const a = pick(f.meta, [key, "renderInfo." + key]);
        const b = pick(prev.meta, [key, "renderInfo." + key]);
        if (a !== null && b !== null) {
          any = true;
          if (a !== b) {
            allSame = false;
            break;
          }
        }
      }
      if (any && allSame) repeated++;
    }
  }

  const first = frames.length ? frames[0] : null;
  const last = frames.length ? frames[frames.length - 1] : null;
  const grow = (key) => {
    const a = first ? pick(first.meta, [key, "gpu." + key, "renderInfo.memory." + key]) : null;
    const b = last ? pick(last.meta, [key, "gpu." + key, "renderInfo.memory." + key]) : null;
    if (a === null || b === null) return null;
    return { from: a, to: b, delta: b - a };
  };

  const missing = [];
  if (worstFps === null) missing.push("fps");
  if (!deltaRecorded) missing.push("pixel difference");
  const growth = { geometries: grow("geometries"), textures: grow("textures"), triangles: grow("triangles"), drawCalls: grow("drawCalls") };

  return {
    name,
    bytes: parsed ? parsed.bytes : 0,
    frames: frames.length,
    complete: !!(parsed && parsed.complete),
    stopReason: (parsed && parsed.stopReason) || "",
    skipped: (parsed && parsed.skipped) || 0,
    metaErrors,
    legs,
    build: first && first.meta && first.meta.build != null ? first.meta.build : null,
    size: first && first.meta && first.meta.size ? first.meta.size : null,
    worstFps,
    peakDraws,
    peakTris,
    frozen: { identical, repeatedCounters: repeated, deltaLow: deltaRecorded ? deltaLow : null, deltaRecorded },
    growth,
    missing,
    firstIndex: first ? first.index : null,
    lastIndex: last ? last.index : null,
  };
}

/* the two frames worth looking at: the slowest and the heaviest */
export function worstTwo(parsed) {
  const frames = (parsed && parsed.frames) || [];
  if (!frames.length) return [];
  const rows = frames.map((f, order) => ({
    frame: f,
    order,
    fps: pick(f.meta, ["fps", "renderInfo.fps"]),
    calls: pick(f.meta, ["drawCalls", "renderInfo.calls"]),
    tris: pick(f.meta, ["triangles", "renderInfo.triangles"]),
  }));
  const out = [];
  const push = (row, why) => {
    if (row && !out.some((o) => o.frame.index === row.frame.index)) out.push({ frame: row.frame, why });
  };
  /* a slow frame first when the writer recorded fps, then the heaviest */
  let slow = null;
  for (const r of rows) if (r.fps !== null && (!slow || r.fps < slow.fps)) slow = r;
  push(slow, "slowest");
  const byCalls = rows.slice().sort((a, b) => (b.calls ?? -1) - (a.calls ?? -1) || (b.tris ?? -1) - (a.tris ?? -1) || a.order - b.order);
  push(byCalls[0], "heaviest");
  push(byCalls[1], "next heaviest");
  for (const r of rows) push(r, "frame");
  return out.slice(0, 2);
}

export { label as frameLabel };
