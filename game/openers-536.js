/* Build 536 — chapter openers as motion, not cards.

   Each opener takes the card art the game already has and moves it for eight
   seconds: a slow push from scale 1.00 to 1.10 with a few pixels of drift, a
   light film grain over it, a fade in from black and a fade out, letterboxed to
   the 16:9 stage. A tap, a key or a pointer skips it.

   The old fault is fixed here: `stop()` always runs — on skip, on the next
   chapter, on leaving the screen, on a page hide — and it removes the node, the
   timer and the grain loop. Nothing is left running.

   Numbers:
     duration          8.0 s
     scale             1.00 → 1.10 (ease-out)
     drift             ±6 px across the push
     grain             0.055 alpha, 6 frames a second, 1 px cells
     fade in           0.65 s
     fade out          0.75 s (starts at 7.25 s)
     letterbox         9.5 % top and bottom of the stage

   window.__CHAPTER536.play(n) · .stop() · .stats() · ?openers536=0
*/
const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("openers536") === "0";

const DURATION = 8000, SCALE0 = 1.0, SCALE1 = 1.1, DRIFT = 6, GRAIN = 0.055, FADE_IN = 650, FADE_OUT = 750;

let onResize = null;
const S = { plays: 0, playing: false, stopped: 0, chapter: null, startedAt: 0, raf: 0, grainTimer: 0, node: null, art: null };

/* the card art the game already has: its background image, or its <img> */
const MC_KEY = "wyld.opener.mc";

/* the choice kept with the save: the save object if it is reachable, else local */
export function mc() {
  try {
    const a = (typeof window !== "undefined" && window.__wyld) || null;
    const fromSave = a && a.save && (a.save.mc || (a.save.profile && a.save.profile.mc));
    if (fromSave === "male" || fromSave === "female") return fromSave;
  } catch {}
  try { const v = localStorage.getItem(MC_KEY); if (v === "male" || v === "female") return v; } catch {}
  return "male";
}

export function setMc(sex) {
  const v = sex === "female" ? "female" : "male";
  try { localStorage.setItem(MC_KEY, v); } catch {}
  try {
    const a = (typeof window !== "undefined" && window.__wyld) || null;
    if (a && a.save) { a.save.mc = v; if (a.save.profile) a.save.profile.mc = v; }
  } catch {}
  return v;
}

/* the game's own chapter data: the same array the story cards are built from.
   Chapter numbers start at 1; each entry carries `cg`, the card graphic. */
let CHAPTERS = null;
try { ({ CHAPTERS } = await import("./cutscenes.js?v=508")); } catch { CHAPTERS = null; }

function chapterRecord(chapter) {
  if (!Array.isArray(CHAPTERS)) return null;
  return CHAPTERS.find((c) => Number(c && c.number) === Number(chapter)) || CHAPTERS[Number(chapter) - 1] || null;
}

/* the card art path the game itself uses: ./art/cg/<file> */
function cardArtFor(chapter) {
  const rec = chapterRecord(chapter);
  const cg = rec && rec.cg;
  if (!cg) return null;
  const base = String(cg).startsWith("../") ? String(cg) : "./art/cg/" + String(cg).split("/").pop();
  return base;
}

/* the exact paths Jacob set: cinematics/chNN-mc-<sex>.mp4, then cinematics/chNN.mp4.
   One HEAD request each, so a missing file never lands as a console error. */
/* the known list, nothing guessed. Empty until the files are in the build; the
   asset loader fills it (window.__WYLD_CINEMATICS = { "01": ["male"], ... }).
   No request is made for a chapter that is not listed, so nothing 404s. */
function haveMedia(chapter, sex) {
  try {
    const m = (typeof window !== "undefined" && window.__WYLD_CINEMATICS) || null;
    if (!m) return false;
    const nn = String(chapter).padStart(2, "0");
    const row = m[nn] || m[String(Number(chapter))];
    if (!row) return false;
    if (row === true) return true;
    return Array.isArray(row) ? row.includes(sex) || row.includes("both") || row.includes("plain") : !!row[sex];
  } catch { return false; }
}

function mediaFor(chapter, sex) {
  if (!haveMedia(chapter, sex)) return Promise.resolve(null);
  const nn = String(chapter).padStart(2, "0");
  const list = sex === "female"
    ? ["cinematics/ch" + nn + "-mc-female.mp4", "cinematics/ch" + nn + ".mp4"]
    : ["cinematics/ch" + nn + "-mc-male.mp4", "cinematics/ch" + nn + ".mp4"];
  const test = (i) => {
    if (i >= list.length) return Promise.resolve(null);
    return fetch(list[i], { method: "HEAD" }).then((r) => (r && r.ok ? list[i] : test(i + 1))).catch(() => test(i + 1));
  };
  return test(0);
}

/* last resort: the story card that is on screen, if any */
function cardArtOnScreen() {
  const card = document.getElementById("storyCard") || document.getElementById("chapterCard");
  if (!card) return null;
  const img = card.querySelector("img");
  if (img && img.src) return img.src;
  return null;
}

function cardArt(chapter) { return cardArtFor(chapter) || cardArtOnScreen(); }

function grainLayer() {
  const c = document.createElement("canvas");
  c.width = 160; c.height = 90;
  const x = c.getContext("2d");
  const img = x.createImageData(c.width, c.height);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 255;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const el = document.createElement("canvas");
  el.width = c.width; el.height = c.height;
  el.style.cssText = "position:absolute;inset:0;width:100%;height:100%;opacity:" + GRAIN + ";mix-blend-mode:overlay;pointer-events:none;image-rendering:pixelated";
  el.__src = c;
  return el;
}

function stage() {
  const cv = document.querySelector("canvas");
  const box = (cv && cv.getBoundingClientRect()) || { left: 0, top: 0, width: innerWidth, height: innerHeight };
  return box;
}

/* the overlay takes its size from the canvas, on the first frame and on resize */
/* The game scales the whole body to fit the window, so a fixed child is scaled
   twice. Measure the canvas, then divide by the body's own scale so the overlay
   lands exactly on the frame. */
function fit(node) {
  const cv = document.querySelector("canvas");
  const body = document.body;
  const r = cv ? cv.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const br = body ? body.getBoundingClientRect() : { left: 0, top: 0, width: innerWidth, height: innerHeight };
  const ow = body ? body.offsetWidth : innerWidth;
  const scale = ow && br.width ? br.width / ow : 1;
  const k = scale > 0.05 ? scale : 1;
  const left = (r.left - br.left) / k, top = (r.top - br.top) / k;
  const width = r.width / k, height = r.height / k;
  node.style.left = Math.round(left) + "px";
  node.style.top = Math.round(top) + "px";
  node.style.width = Math.round(width) + "px";
  node.style.height = Math.round(height) + "px";
  S.box = [Math.round(left), Math.round(top), Math.round(width), Math.round(height), +k.toFixed(2)];
  return S.box;
}

/* wait for the picture itself, not for the request */
function preload(url) {
  return new Promise((resolve) => {
    const im = new Image();
    let done = false;
    const fin = () => { if (!done) { done = true; resolve(!!im.naturalWidth || true); } };
    im.onload = () => { if (im.decode) im.decode().then(fin).catch(fin); else fin(); };
    im.onerror = fin;
    im.src = url;
    setTimeout(fin, 4000);
  });
}

export async function play(chapter = 1, sex = null, opts = {}) {
  const dur = Number(opts && opts.duration) > 0 ? Number(opts.duration) : DURATION;
  const fadeOut = Number(opts && opts.fadeOut) > 0 ? Number(opts.fadeOut) : FADE_OUT;
  if (OFF) return S;
  stop();
  const who = sex === "female" || sex === "male" ? sex : mc();
  const media = await mediaFor(chapter, who).catch(() => null);
  const own = media;
  const art = media || cardArt(chapter);
  if (!art) { S.lastError = "no card art"; return S; }
  await preload(art);
  S.mc = who; S.ownArt = !!own; S.media = media || null; S.chapterArt = cardArtFor(chapter);
  const box = stage();
  const node = document.createElement("div");
  node.id = "opener536";
  node.style.cssText = "position:fixed;left:" + box.left + "px;top:" + box.top + "px;width:" + box.width + "px;height:" + box.height + "px;z-index:900;overflow:hidden;background:#000;pointer-events:auto;cursor:pointer;visibility:hidden";
  const layer = document.createElement("div");
  layer.style.cssText = "position:absolute;inset:0;background:url('" + art + "') center/cover no-repeat;transform:scale(" + SCALE0 + ");transition:transform " + dur + "ms cubic-bezier(.16,.7,.2,1);will-change:transform";
  node.appendChild(layer);
  /* letterbox, top and bottom */
  for (const [pos, h] of [["top", "9.5%"], ["bottom", "9.5%"]]) {
    const bar = document.createElement("div");
    bar.style.cssText = "position:absolute;left:0;right:0;" + pos + ":0;height:" + h + ";background:#000;pointer-events:none";
    node.appendChild(bar);
  }
  const grain = grainLayer();
  node.appendChild(grain);
  const fade = document.createElement("div");
  fade.style.cssText = "position:absolute;inset:0;background:#000;opacity:1;transition:opacity " + FADE_IN + "ms linear;pointer-events:none";
  node.appendChild(fade);
  const hint = document.createElement("div");
  hint.textContent = "tap to skip";
  hint.style.cssText = "position:absolute;right:3.2%;bottom:14%;font:600 11px/1 system-ui,sans-serif;letter-spacing:.08em;color:rgba(255,255,255,.66);pointer-events:none";
  node.appendChild(hint);
  document.body.appendChild(node);

  S.node = node; S.art = art; S.chapter = chapter; S.duration = dur; S.playing = true; S.plays += 1; S.startedAt = performance.now();

  /* measure the canvas on the first frame, then show the overlay */
  requestAnimationFrame(() => {
    if (!S.node) return;
    fit(node);
    node.style.visibility = "visible";
  });
  addEventListener("resize", onResize = () => { if (S.node) fit(S.node); });

  /* the push: start after one frame so the transition runs, with the drift */
  requestAnimationFrame(() => {
    if (!S.node) return;
    layer.style.transform = "scale(" + SCALE1 + ") translate(" + DRIFT / 10 + "px," + (-DRIFT / 14) + "px)";
    fade.style.opacity = "0";
  });

  /* one animation frame, driven by the clock, never by a count of steps */
  let fadedOut = false;
  const step = () => {
    if (!S.playing || !S.node) return;
    const t = performance.now() - S.startedAt;
    if (!fadedOut && t > dur - fadeOut) {
      fadedOut = true;
      try { fade.style.transition = "opacity " + fadeOut + "ms linear"; fade.style.opacity = "1"; } catch {}
    }
    if (t >= dur) { stop("done"); return; }
    S.raf = requestAnimationFrame(step);
  };
  S.raf = requestAnimationFrame(step);

  /* light grain: six different noise frames a second */
  S.grainTimer = setInterval(() => {
    if (!S.playing || !S.node) return;
    const cv = grain.__src;
    const x = cv.getContext("2d");
    const img = x.createImageData(cv.width, cv.height);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    grain.getContext("2d").drawImage(cv, 0, 0);
  }, 1000 / 6);

  const skip = (e) => { if (e) { try { e.preventDefault(); } catch {} } skipTo("skip"); };
  node.addEventListener("pointerdown", skip);
  node.__skip = skip;
  addEventListener("keydown", skip, true);

  return S;
}

/* everything that has to stop, stops here */
export function stop(reason = "leave") {
  try { if (S.node) { S.node.removeEventListener("pointerdown", S.node.__skip); S.node.remove(); } } catch {}
  try { if (S.node && S.node.__skip) removeEventListener("keydown", S.node.__skip, true); } catch {}
  try { if (onResize) { removeEventListener("resize", onResize); onResize = null; } } catch {}
  if (S.raf) { cancelAnimationFrame(S.raf); S.raf = 0; }
  if (S.grainTimer) { clearInterval(S.grainTimer); S.grainTimer = 0; }
  if (S.node || S.playing) S.stopped += 1;
  S.node = null; S.playing = false;
  return S;
}

function skipTo(reason) { stop(reason); }

export function stats() {
  return { ...S, node: !!S.node, mc: S.mc || mc(), ownArt: !!S.ownArt, duration: DURATION, scale: [SCALE0, SCALE1], drift: DRIFT, grain: GRAIN, fadeIn: FADE_IN, fadeOut: FADE_OUT };
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  try { window.__CHAPTER536 = { play, stop, stats, mc, setMc }; } catch {}
  /* leaving the screen stops it too */
  addEventListener("pagehide", () => stop("pagehide"));
  return true;
}

export default { boot, play, stop, stats };
