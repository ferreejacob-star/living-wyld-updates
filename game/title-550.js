/* Build 550 — the title screen: the clip back, the furniture out of the way,
   and the page that takes the screen.

   - the 10 s loop is forced on as the title backdrop, filling the frame;
   - on the title only the title block, its subtitle, the credits line and
     NEW / CONTINUE / SAVED RUNS stay: every other visible piece of game
     furniture is hidden by name and put back when the title is left;
   - the page asks for full screen on the first touch, and the 16:9 frame stays
     centred when full screen is refused.
*/
const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("title550") === "0";
const S = { on: !OFF, video: null, playing: false, hidden: [], restored: 0, fullscreen: "not asked" };

/* the furniture that must not appear on the title, matched by its own words */
const FURNITURE = [
  "LET THE GAME PLAY ITSELF", "let the game play itself",
  "THE WALK IS NOT FINISHED", "The walk is not finished",
  "SHAPING THE WORLD", "Shaping the world",
  "Raise", "Study", "MAP",
];

const CSS = `
  /* the clip is the backdrop, whatever tier the title is in */
  #titleScene { display: block !important; }
  #titleScene video { display: block !important; opacity: 1 !important; visibility: visible !important; }
  #title.calm #titleScene video { display: block !important; }
  #titleScene video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* the 16:9 frame stays centred when full screen cannot be had */
  html, body { margin: 0; }
  #c, canvas#c { margin-left: auto; margin-right: auto; }
  @media (max-aspect-ratio: 16/9) {
    #c, canvas#c { max-width: 100vw !important; max-height: calc(100vw * 9 / 16) !important; }
  }
  @media (min-aspect-ratio: 16/9) {
    #c, canvas#c { max-height: 100vh !important; max-width: calc(100vh * 16 / 9) !important; }
  }
`;

function injectCss() {
  if (document.getElementById("title550Css")) return;
  const st = document.createElement("style");
  st.id = "title550Css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

const isTitle = () => { try { return !!(window.__wyld && window.__wyld.phase === "title"); } catch { return false; } };

function clip() {
  return document.getElementById("titleClip");
}

function playClip() {
  const v = clip();
  if (!v) return false;
  try {
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    if (v.paused) {
      const pr = v.play();
      if (pr && pr.catch) pr.catch(() => {});
    }
    S.playing = !v.paused;
    S.video = { duration: +(+v.duration || 0).toFixed(2), currentTime: +(+v.currentTime || 0).toFixed(2), paused: v.paused, readyState: v.readyState };
    return S.playing;
  } catch { return false; }
}

function stopClip() {
  const v = clip();
  if (!v) return;
  try { v.pause(); } catch {}
  S.playing = false;
}

/* hide the furniture, by its own words, and remember each one */
function hideFurniture() {
  const seen = new Set();
  const all = document.querySelectorAll("body *");
  for (const el of all) {
    /* the keep-list only: the title block, subtitle, credits and the menu buttons */
    if (el.matches("#btnStart, #btnContinue, #btnMemory, #btnSave, #heroTitle, #titleBlock")) continue;
    if (el.closest("#btnStart, #btnContinue, #btnMemory")) continue;
    if (el.querySelector("#btnStart, #btnContinue")) continue;
    if (el.dataset.t550) { seen.add(el); continue; }
    if (!el.getClientRects().length) continue;
    const txt = (el.textContent || "").trim().replace(/\s+/g, " ");
    if (!txt || txt.length > 90) continue;
    const low = txt.toLowerCase();
    if (!FURNITURE.some((f) => low.includes(f.toLowerCase()))) continue;
    if (el.querySelector("#btnStart, #btnContinue")) continue;   /* never hide the menu itself */
    el.dataset.t550was = el.style.visibility || "";
    el.style.setProperty("visibility", "hidden", "important");
    el.style.setProperty("pointer-events", "none", "important");
    el.dataset.t550 = "1";
    seen.add(el);
    S.hidden.push(el.id || txt.slice(0, 24));
  }
  return seen.size;
}

function restoreFurniture() {
  let n = 0;
  for (const el of document.querySelectorAll("[data-t550]")) {
    el.style.removeProperty("visibility");
    el.style.removeProperty("pointer-events");
    delete el.dataset.t550;
    n++;
  }
  S.restored = n;
  return n;
}

/* full screen on the first touch, once */
let asked = false;
function askFullscreen() {
  if (asked) return;
  asked = true;
  try {
    const d = document.documentElement;
    const fn = d.requestFullscreen || d.webkitRequestFullscreen;
    if (!fn) { S.fullscreen = "not supported"; return; }
    const r = fn.call(d);
    if (r && r.then) r.then(() => { S.fullscreen = "on"; }).catch(() => { S.fullscreen = "refused"; });
    else S.fullscreen = "asked";
  } catch { S.fullscreen = "refused"; }
}

function tick() {
  if (OFF) return;
  if (isTitle()) {
    playClip();
    hideFurniture();
  } else {
    if (S.playing || S.video) stopClip();
    if (document.querySelector("[data-t550]")) restoreFurniture();
  }
}

if (!OFF) {
  injectCss();
  const start = () => {
    tick();
    setInterval(tick, 500);
    ["pointerdown", "touchstart", "keydown", "click"].forEach((e) =>
      addEventListener(e, () => { askFullscreen(); playClip(); }, { capture: true, passive: true }));
    window.__TITLE550 = S;
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
  window.__TITLE550 = S;
}
export default { S };
