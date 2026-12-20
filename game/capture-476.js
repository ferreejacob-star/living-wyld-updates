/* Build 476 — one capture, for the phone and for the tour.

   Jacob's rule: a snapshot that is blank, black, or not the game scene is a
   fault to find, not a limit to accept. So this module never hands back a
   picture it has not looked at.

   The four ways a capture comes out empty, and what this does about each:

     1. taken before a frame was drawn, or after the buffer was cleared
        -> it asks the game to draw a fresh frame first (setRenderHook), and
           copies in that same turn, before the browser composites;
     2. the drawing buffer not preserved
        -> the renderer is made with preserveDrawingBuffer: true (see
           renderer/renderer-setup.js), so the pixels are still there to copy;
     3. an exception in the draw step, so no frame exists
        -> the hook is wrapped; a throw is reported as a reason, not a picture;
     4. the capture size or the pixel ratio set to zero
        -> a zero canvas is reported as a reason, not a picture.

   And then it reads the pixels back and counts the share of the frame that is
   not the background. Under MIN_SHARE it draws again and looks once more; if it
   still empty it returns ok:false with the reason. There is no dark fill and no
   placeholder in this file: a fault is named, never painted over. */

export const MIN_SHARE = 0.02; // 2% of the frame must be something other than the background
/* Build 509: the empty check reads a small copy, not the full picture. The
   question "is this all background?" is answered just as well at 96 px wide and
   the read back costs about a twenty-fifth of the full one. */
export const LOOK_W = 96;
export const JPEG_Q = 0.62;
export const MAX_W = 1280;

let renderHook = null;

/* the game hands in () => renderer.render(scene, camera) */
export function setRenderHook(fn) {
  renderHook = typeof fn === "function" ? fn : null;
  return !!renderHook;
}

/* the page's own draw, built from what the page publishes. Guarded: if the
   renderer or the scene is not there yet, the hook is null and the capture says
   so in its reason instead of guessing. */
export function hookFromPage() {
  const gpu = (typeof window !== "undefined" && window.__WYLD_GPU) || null;
  const api = (typeof window !== "undefined" && window.__wyld) || null;
  const ctx = gpu && gpu.renderCtx;
  const scene = api && api.scene;
  const camera = api && api.camera;
  if (!ctx || typeof ctx.render !== "function" || !scene || !camera) return null;
  return () => ctx.render(scene, camera);
}

export function hasRenderHook() {
  return !!renderHook;
}

function drawNow() {
  if (!renderHook) return { drew: false, error: "" };
  try {
    renderHook();
    return { drew: true, error: "" };
  } catch (e) {
    return { drew: false, error: String((e && e.message) || e) };
  }
}

/* the share of the frame that is not the background colour.
   The background is taken from the top-left pixel, which is sky or fog at every
   stop; a picture that is all one colour scores 0. */
export function shareOfScene(ctx, w, h) {
  let data;
  try {
    data = ctx.getImageData(0, 0, w, h).data;
  } catch {
    return { share: null, reason: "the pixels could not be read back" };
  }
  const r0 = data[0];
  const g0 = data[1];
  const b0 = data[2];
  let other = 0;
  const total = w * h;
  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - r0;
    const dg = data[i + 1] - g0;
    const db = data[i + 2] - b0;
    if (dr > 10 || dr < -10 || dg > 10 || dg < -10 || db > 10 || db < -10) other++;
  }
  return { share: total ? other / total : 0, reason: "" };
}

function copy(canvas, w, h) {
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext("2d", { alpha: false });
  if (!ctx) return { ctx: null, cv: null, error: "no 2d context to copy into" };
  try {
    ctx.drawImage(canvas, 0, 0, w, h);
  } catch (e) {
    return { ctx: null, cv: null, error: "the copy failed: " + String((e && e.message) || e) };
  }
  return { ctx, cv, error: "" };
}

/* captureScene(canvas, { width, height, quality, label })
   -> { ok, bytes, w, h, share, reason, drew } */
export function captureScene(canvas, opts = {}) {
  const out = { ok: false, bytes: null, w: 0, h: 0, share: null, reason: "", drew: false };

  if (!canvas) {
    out.reason = "there is no canvas to copy";
    return out;
  }
  const sw = Math.round(Number(canvas.width) || 0);
  const sh = Math.round(Number(canvas.height) || 0);
  if (!sw || !sh) {
    out.reason = "the capture size is zero (" + sw + "x" + sh + ")";
    return out;
  }

  const wantW = Math.max(2, Math.round(Number(opts.width) || Math.min(MAX_W, sw)));
  const wantH = Math.max(2, Math.round(Number(opts.height) || Math.round((wantW * sh) / sw)));

  const lookW = Math.max(8, Math.min(LOOK_W, sw));
  const lookH = Math.max(2, Math.round((lookW * sh) / sw));
  /* opts.redraw === false: the caller knows a frame is already in the buffer
     (the game keeps preserveDrawingBuffer on), so no extra render is asked for.
     A fresh render of a heavy scene is the most expensive part of a capture and
     it is only needed when the buffer may have been cleared. */
  const redraw = opts.redraw !== false;
  for (let attempt = 0; attempt < (redraw ? 2 : 1); attempt++) {
    const drew = redraw ? drawNow() : { drew: false, error: "" };
    if (attempt === 0) out.drew = drew.drew;
    if (drew.error) {
      out.reason = "the draw step threw, so there is no frame to copy: " + drew.error;
      return out;
    }
    const small = copy(canvas, lookW, lookH);
    if (!small.ctx) {
      out.reason = small.error;
      return out;
    }
    const look = shareOfScene(small.ctx, lookW, lookH);
    if (look.share === null) {
      out.reason = look.reason;
      return out;
    }
    out.share = Math.round(look.share * 1000) / 1000;
    if (look.share >= MIN_SHARE) break;
  }

  if (out.share === null || out.share < MIN_SHARE) {
    out.reason =
      "the frame is empty: only " +
      (out.share === null ? "?" : Math.round(out.share * 100) + "%") +
      " of it is not the background" +
      (out.drew ? " (a fresh frame was drawn first)" : " (no render hook was set)");
    return out;
  }

  const last = copy(canvas, wantW, wantH);
  if (!last.ctx) {
    out.reason = last.error;
    return out;
  }

  let url;
  try {
    url = last.cv.toDataURL("image/jpeg", Number(opts.quality) || JPEG_Q);
  } catch (e) {
    out.reason = "the picture could not be encoded: " + String((e && e.message) || e);
    return out;
  }
  const at = url.indexOf(",");
  if (at < 0) {
    out.reason = "the encoder gave nothing back";
    return out;
  }
  try {
    const bin = atob(url.slice(at + 1));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    out.bytes = bytes;
    out.w = wantW;
    out.h = wantH;
    out.ok = bytes.length > 0;
    if (!out.ok) out.reason = "the encoder gave an empty picture";
  } catch (e) {
    out.reason = "the picture could not be decoded: " + String((e && e.message) || e);
  }
  return out;
}

export default { captureScene, setRenderHook, hookFromPage, hasRenderHook, shareOfScene, MIN_SHARE, LOOK_W, JPEG_Q };
