/* Tour mode for build 411 — the game walks itself and photographs every part.

   Start it with ?tour=1 (add &host=1 when a browser driver will supply the
   full-page frames; the game still packs and saves the AIFR file itself).

   Legs (build 411)
   ----------------
   ?tour=1&leg=1   prologue: title, sex pick, every calling, nest, hatch
   ?tour=1&leg=2   the eight regions, road and off-road
   ?tour=1&leg=3   town and shop, pond and tackle shop, cast and catch,
                   the sea and a sea cast
   ?tour=1&leg=4   the ranch outside, fire ring, trough, ranch home, feed,
                   rest, night, dawn, the safe main road
   ?tour=1&leg=5   wild kin and a full fight, won
   ?tour=1&leg=6   every NPC with a name, then save and load

   Each leg writes tour-<build>-legN.bin and its log. Plain ?tour=1
   runs all six legs in order on one clean graphics context and writes
   tour-<build>.bin and tour-<build>-log.txt.

   If the graphics context is lost the tour stops taking frames, keeps the
   frames it already has and ends the leg cleanly, so a partial leg is still
   useful. Nothing here reads or writes the save except the save/load stops,
   which use the game's own buttons. */

import { createSession } from "./AISession.js?v=508";
import { breakdown, breakdownLine, flat } from "./draw-breakdown.js?v=508";
import * as Handover from "./tour-send.js?v=508";
import * as Capture from "./capture-476.js?v=508";

/* Build 438: his cap is 60 frames and 8 MB, and it now holds. The old file
   ran to 72 and the recorder dropped the earliest frames when it passed the
   cap, which silently lost the title and the prologue from a full run. Now the
   walk stops cleanly at 60 and the log names the stops it could not reach. */
const MAX_FRAMES = 60;
const W = 640;
const H = 360;

const params = new URLSearchParams(location.search);
const LEG = Math.max(0, Math.min(6, Math.round(+(params.get("leg") || 0)) || 0));
const HOST = /[?&]host=1/.test(location.search);
const LEG_NAME = {
  0: "all legs",
  1: "prologue",
  2: "regions",
  3: "towns and water",
  4: "ranch and light",
  5: "wild kin",
  6: "folk, save and load",
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const raf = () =>
  new Promise((r) => {
    let n = 0;
    const tick = () => (++n > 2 ? r() : requestAnimationFrame(tick));
    requestAnimationFrame(tick);
  });

function el(id) {
  return typeof document === "undefined" ? null : document.getElementById(id);
}

function shown(e) {
  if (!e) return false;
  const cs = getComputedStyle(e);
  const r = e.getBoundingClientRect();
  return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0.05 && r.width > 2 && r.height > 2;
}

function clickId(id) {
  const e = el(id);
  if (!e) return false;
  try {
    e.click();
    return true;
  } catch {
    return false;
  }
}

function clickSel(sel) {
  const e = document.querySelector(sel);
  if (!e) return false;
  try {
    e.click();
    return true;
  } catch {
    return false;
  }
}

function clickText(sel, re) {
  const list = [...document.querySelectorAll(sel)];
  const e = list.find((x) => re.test((x.textContent || "").trim()));
  if (!e) return false;
  try {
    e.click();
    return true;
  } catch {
    return false;
  }
}

/* A software renderer (SwiftShader, llvmpipe) cannot hold a second WebGL
   context, so the keeper preview is skipped there only. A phone or a desktop
   GPU keeps the real preview, which is what the art is for.
   It reads the name from the context the game already has: asking for a new
   one and throwing it away loses the game's own context on software GL. */
function softwareGL(api) {
  try {
    const gl = api && api.renderer && api.renderer.getContext();
    if (!gl) return false;
    const ext = gl.getExtension("WEBGL_debug_renderer_info");
    const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "").toLowerCase() : "";
    return /swiftshader|llvmpipe|softwarerender|software|swangle|basic render/.test(name);
  } catch {
    return false;
  }
}

function badge() {
  let b = el("tourBadge");
  if (!b) {
    b = document.createElement("div");
    b.id = "tourBadge";
    b.setAttribute(
      "style",
      [
        "position:fixed",
        "left:14px",
        "top:12px",
        "z-index:10060",
        "padding:6px 10px",
        "border-radius:8px",
        "background:rgba(10,6,4,.82)",
        "border:1px solid #ffcf8a66",
        "color:#ffe6b8",
        "font:600 12px/1.3 ui-monospace,monospace",
        "letter-spacing:.06em",
        "pointer-events:none",
        "white-space:pre",
      ].join(";"),
    );
    document.body.appendChild(b);
  }
  return b;
}

function setBadge(title, region, index, total) {
  const b = badge();
  b.textContent = `${String(index).padStart(2, "0")}/${total}  ${title}${region ? "  ·  " + region : ""}`;
  b.style.display = "block";
}

function hideBadge() {
  const b = el("tourBadge");
  if (b) b.style.display = "none";
}

/* Build 438: the caption names the place, the build and the tier, which the
   old one left out. Two small lines sit at the right of the bar. */
function drawLabel(ctx, title, region, index, total, mark) {
  const h = 34;
  ctx.fillStyle = "rgba(8,5,3,0.78)";
  ctx.fillRect(0, H - h, W, h);
  ctx.fillStyle = "#ffcf8a";
  ctx.font = "700 12px ui-monospace, monospace";
  ctx.textBaseline = "middle";
  ctx.fillText(String(index).padStart(2, "0") + "/" + total, 10, H - h / 2);
  ctx.fillStyle = "#ffe9cf";
  ctx.font = "600 13px ui-monospace, monospace";
  ctx.fillText(title.slice(0, 44), 62, H - h / 2);
  const right = W - 10;
  if (region) {
    ctx.fillStyle = "#c8b08c";
    ctx.font = "500 10px ui-monospace, monospace";
    const w = ctx.measureText(region.slice(0, 26)).width;
    ctx.fillText(region.slice(0, 26), right - w, H - h + 10);
  }
  if (mark) {
    ctx.fillStyle = "#ffb066";
    ctx.font = "700 9px ui-monospace, monospace";
    const w = ctx.measureText(mark).width;
    ctx.fillText(mark, right - w, H - h + 24);
  }
}

/* the build number and the tier, as the mark on every frame */
function frameMark() {
  let build = 0;
  let tier = "unknown";
  try {
    build = (window.__WYLD_DIAG && window.__WYLD_DIAG().build) || 0;
  } catch {}
  try {
    if (window.__WYLD_TIERS && window.__WYLD_TIERS.get) tier = String(window.__WYLD_TIERS.get().tier || "unknown").toUpperCase();
    else if (window.__wyld && window.__wyld.quality) tier = String(window.__wyld.quality.mode || "unknown").toUpperCase();
  } catch {}
  return "BUILD " + (build || "?") + " \u00B7 " + tier;
}

/* Build 441: the build number, read from one place, at module level. In 438-440
   this function lived inside startTour, so bootTour threw "buildNo is not
   defined" and no walk ever began. */
function buildNo441() {
  try {
    return (window.__WYLD_DIAG && window.__WYLD_DIAG().build) || window.__WYLD_BUILD || 0;
  } catch {
    return 0;
  }
}

/* Build 442: the tier the game is really running, for the file name */
function tierWord442() {
  try {
    if (window.__WYLD_TIERS && window.__WYLD_TIERS.get) return String(window.__WYLD_TIERS.get().tier || "auto").toLowerCase();
    if (window.__wyld && window.__wyld.quality) return String(window.__wyld.quality.mode || "auto").toLowerCase();
  } catch {}
  return "auto";
}

/* tour-442-high-leg3.bin: the build, the tier and the leg, so nothing is confused */
function legFileName(n) {
  return "tour-" + (buildNo441() || "dev") + "-" + tierWord442() + "-leg" + n + ".bin";
}

/* Boot from the game: wait for the live API, make the recorder on the real
   renderer, then start. Used by ?tour=1 at world ready. */
export function bootTour() {
  /* keep the stage until the context says it is a software renderer */
  window.__WYLD_TOUR_NO_STAGE = false;
  const loud = (e) => {
    /* build 442: the 441 class of bug must never fail quietly again */
    window.__TOUR_BOOT_ERROR = String((e && e.message) || e);
    try {
      console.error("[TOUR] the walk could not start:", window.__TOUR_BOOT_ERROR);
    } catch {}
    try {
      const b = badge();
      b.textContent = "THE WALK COULD NOT START \u00B7 " + window.__TOUR_BOOT_ERROR;
      b.style.display = "block";
      b.style.background = "rgba(70,10,10,.92)";
    } catch {}
    return null;
  };
  const begin = () => {
    try {
      const api = window.__wyld;
      if (!api || !api.renderer) {
        setTimeout(begin, 250);
        return;
      }
      try {
        window.__WYLD_TOUR_NO_STAGE = softwareGL(api);
        if (window.__WYLD_TOUR_NO_STAGE) console.info("[TOUR] software graphics: keeper preview skipped");
      } catch {}
      let session = window.__aiSession;
      if (!session) {
        session = createSession({
          renderer: api.renderer,
          fileName: legFileName(LEG || 1),
          getState: () => ({
            zone: api.save && api.save.region,
            timeOfDay: api.skyClock ? api.skyClock().t : null,
            playerHP: api.save && api.save.hp,
            draws: window.__WYLD_DRAWS || null,
          }),
        });
        window.__aiSession = session;
      }
      startTour({ session, api, host: HOST });
      window.__TOUR_BOOT_ERROR = null;
    } catch (e) {
      loud(e);
    }
  };
  begin();
}

export function startTour({ session, api, host = false } = {}) {
  const log = [];
  let lastShare = null;
  const errors = [];
  const t0 = performance.now();
  let stopped = false;
  let index = 0;
  let framesTotal = 0;
  let total = 72;
  let ctxLost = false;
  let resumed = false;

  if (!session) {
    console.warn("[TOUR] no recorder");
    return null;
  }
  try {
    session.session.maxFrames = MAX_FRAMES;
  } catch {}
  if (host) window.__WYLD_TOUR_HOST = true;

  /* ---------- frame rate counter (the build sets no window.__WYLD_FPS) ---------- */
  let fpsFrames = 0;
  let fpsLast = performance.now();
  let fpsNow = null;
  (function tick() {
    fpsFrames++;
    const t = performance.now();
    if (t - fpsLast >= 500) {
      fpsNow = Math.round((fpsFrames * 1000) / (t - fpsLast));
      try {
        window.__WYLD_FPS = fpsNow;
      } catch {}
      fpsFrames = 0;
      fpsLast = t;
    }
    if (!stopped) requestAnimationFrame(tick);
  })();

  /* ---------- graphics context guard ---------- */
  function watchContext() {
    try {
      const c = api.renderer.domElement;
      c.addEventListener(
        "webglcontextlost",
        () => {
          ctxLost = true;
          console.warn("[TOUR] the graphics context was lost at stop " + index + " · the leg will end cleanly");
        },
        false,
      );
    } catch {}
  }

  function contextGone() {
    if (ctxLost) return true;
    try {
      const gl = api.renderer.getContext();
      if (gl && typeof gl.isContextLost === "function" && gl.isContextLost()) {
        ctxLost = true;
        return true;
      }
    } catch {}
    return false;
  }

  function stats() {
    const info = api && api.renderer ? api.renderer.info : null;
    return {
      fps: fpsNow,
      calls: info ? info.render.calls : null,
      tris: info ? info.render.triangles : null,
      region: api && api.save ? api.save.region : null,
    };
  }

  function regionName() {
    try {
      const p = api.player.pos;
      let best = null;
      let bd = 1e9;
      for (const z of api.ZONES) {
        const d = Math.abs(z.x - p.x);
        if (d < bd) {
          bd = d;
          best = z;
        }
      }
      if (!best) return "";
      if (best.id === "hollow-deep") return best.n;
      return best.n + (best.town ? " · " + best.town : "");
    } catch {
      return "";
    }
  }

  function plannedTotal() {
    try {
      if (LEG === 0) return 69;
      if (LEG === 1) return 14;
      if (LEG === 2) return api.ZONES.length;
      if (LEG === 3) return 11;
      if (LEG === 4) return 11;
      if (LEG === 5) return 2;
      if (LEG === 6) return Math.max(5, api.npcs.filter((n) => !["shop", "infirmary", "tourney"].includes(n.id)).length + 5);
    } catch {}
    return 72;
  }

  /* Build 476: the tour and the phone use the same capture (capture-476.js).
     No dark fill, no placeholder: a frame that is only background is reported
     as a fault with its reason, and the stop says so in the log. */
  let hookSet = false;
  async function canvasShot(stop) {
    const src = api && api.renderer && api.renderer.domElement;
    if (!src) return null;
    if (!hookSet) hookSet = Capture.setRenderHook(Capture.hookFromPage());
    const shot = Capture.captureScene(src, { width: W, height: H, quality: 0.62 });
    lastShare = shot.share;
    if (!shot.ok) {
      errors.push({ stop: stop.name, error: "no picture: " + shot.reason });
      try {
        console.warn("[TOUR] no picture at " + stop.name + ": " + shot.reason);
      } catch {}
      return null;
    }
    /* the label goes on after the check, so the check sees the scene only */
    try {
      const cv = document.createElement("canvas");
      cv.width = shot.w;
      cv.height = shot.h;
      const ctx = cv.getContext("2d", { alpha: false });
      const img = new Image();
      img.src = "data:image/jpeg;base64," + btoa(String.fromCharCode.apply(null, shot.bytes));
      ctx.drawImage(img, 0, 0);
      drawLabel(ctx, stop.name, stop.region || regionName(), index, total, frameMark());
      const url = cv.toDataURL("image/jpeg", 0.62);
      const bin = atob(url.slice(url.indexOf(",") + 1));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    } catch {
      return shot.bytes;
    }
  }

  async function hostShot(stop) {
    const ask = { index, total, name: stop.name, region: stop.region || regionName() };
    return new Promise((resolve) => {
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        window.__TOUR_SHOT_ASK = null;
        resolve(v || null);
      };
      window.__tourShot = (b64) => {
        try {
          const bin = atob(String(b64 || "").replace(/^data:[^,]*,/, ""));
          const out = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
          finish(out);
        } catch {
          finish(null);
        }
      };
      window.__TOUR_SHOT_ASK = ask;
      window.dispatchEvent(new CustomEvent("wyld:tour-shot", { detail: ask }));
      /* the page's main thread blocks while the world renders, so the driver
         can be late; give it a wide window and fall back to the canvas after */
      setTimeout(() => finish(null), 30000);
    });
  }

  /* the chapter card ("The Breach" and the rest) drops over the world on
     travel; it must never stand in front of a frame */
  async function clearStoryCard(ms = 5000) {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const c = el("storyCard");
      if (!c) return true;
      try {
        c.click();
      } catch {}
      try {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }));
      } catch {}
      await wait(340);
    }
    return !el("storyCard");
  }

  async function shot(name, region, keep = false) {
    if (stopped) return;
    /* build 438: the cap is his 60. A stop past it is named in the log, so a
       short run says what it did not reach instead of dropping old frames. */
    if (framesTotal >= MAX_FRAMES) {
      errors.push({ stop: name, error: "the 60 frame cap was reached; this stop was not photographed" });
      return;
    }
    if (!keep) {
      close();
      try {
        const rc = el("regionCard");
        if (rc) rc.classList.remove("on");
        const cg = el("cg");
        if (cg) cg.classList.remove("on");
      } catch {}
      await wait(220);
    }
    await clearStoryCard();
    if (contextGone()) {
      errors.push({ stop: name, error: "graphics context lost before this frame" });
      return;
    }
    index += 1;
    const stop = { name, region: region || regionName() };
    setBadge(name, stop.region, index, total);
    /* the recorder line sits in the middle of the picture; keep it out */
    const line = el("aiSessionLine");
    const was = line ? line.style.display : "";
    if (line) line.style.display = "none";
    await raf();
    try {
      if (window.__fixColour411) window.__fixColour411();
    } catch {}
    await wait(120);
    let jpg = null;
    try {
      jpg = host ? await hostShot(stop) : null;
      if (!jpg) jpg = await canvasShot(stop);
    } catch (e) {
      errors.push({ stop: name, error: String((e && e.message) || e) });
    }
    if (line) line.style.display = was || "block";
    /* build 442: what the draw calls are made of, once per stop */
    let draws = null;
    let drawsLine = "";
    try {
      draws = breakdown(api && api.renderer, api && api.scene);
      drawsLine = breakdownLine(draws);
      window.__WYLD_DRAWS = flat(draws);
    } catch {}
    framesTotal++;
    const s = stats();
    let meta = null;
    try {
      meta = await session.capture(name, jpg);
    } catch (e) {
      errors.push({ stop: name, error: String((e && e.message) || e) });
    }
    const lineInfo = {
      n: index,
      stop: name,
      region: stop.region || s.region || "",
      fps: s.fps,
      drawCalls: s.calls,
      triangles: s.tris,
      draws: draws ? flat(draws) : null,
      drawsLine: drawsLine,
      bytes: jpg ? jpg.length : 0,
      sceneShare: lastShare,
      lost: contextGone(),
      frame: meta ? meta.frameId : null,
      error: errors.length ? errors[errors.length - 1].error : "",
    };
    log.push(lineInfo);
    try {
      console.log(
        `[TOUR] ${String(index).padStart(2, "0")} ${name} · ${lineInfo.region} · ${lineInfo.fps == null ? "?" : lineInfo.fps} fps · ${lineInfo.drawCalls == null ? "?" : lineInfo.drawCalls} calls · ${lineInfo.triangles == null ? "?" : lineInfo.triangles} tris${lineInfo.drawsLine ? " · " + lineInfo.drawsLine : ""}${lineInfo.error ? " · " + lineInfo.error : ""}`,
      );
    } catch {}
  }

  /* ---------- action helpers ---------- */

  async function until(fn, ms = 15000) {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      let ok = false;
      try {
        ok = !!fn();
      } catch {}
      if (ok) return true;
      await wait(200);
    }
    return false;
  }

  function panelOpen() {
    return shown(el("panel"));
  }

  async function travel(id) {
    const z = api.ZONES.find((x) => x.id === id);
    if (!z) return;
    try {
      api.travelToZone(z);
    } catch {}
    await wait(3000);
    await raf();
    await clearStoryCard();
  }

  function teleport(x, z) {
    try {
      api.teleport(x, z);
    } catch {}
  }

  function face(yaw) {
    try {
      if (api.player) {
        api.player.yaw = yaw;
        api.player.facing = yaw;
        if (api.player.root) api.player.root.rotation.y = yaw;
      }
    } catch {}
  }

  function close() {
    try {
      api.closePanel();
    } catch {}
    clickSel("#panelClose");
    clickSel("#csClose");
  }

  async function waitExplore(ms = 6000) {
    const end = performance.now() + ms;
    while (performance.now() < end) {
      const p = el("panel");
      if (api.phase === "explore" && (!p || !p.classList.contains("on"))) return true;
      await wait(120);
    }
    return false;
  }

  /* ---------- opening ---------- */

  async function opening() {
    await wait(900);
    if (shown(el("upSkip"))) clickId("upSkip");
    /* the title buttons stay disabled while the world is shaped; a click on a
       disabled button did nothing and the tour used to end at stop 1 */
    await until(() => {
      const b = el("btnStart");
      return !!b && !b.disabled && shown(b);
    }, 90000);
    await wait(300);
    try {
      console.log(
        "[TOUR] opening ",
        JSON.stringify({ title: shown(el("title")), skip: shown(el("upSkip")), start: shown(el("btnStart")), cont: shown(el("btnContinue")), hero: shown(el("hero")) }),
      );
    } catch {}
    if (shown(el("title"))) {
      await shot("Title screen", "Central City");
      const hit = clickId("btnStart") || clickText("#title button", /new|begin|start/i);
      await wait(900);
      try {
        console.log("[TOUR] after start", JSON.stringify({ hit, hero: shown(el("hero")), title: shown(el("title")), calling: shown(el("callingScreen")), panel: panelOpen(), text: (el("title") ? el("title").innerText : "").slice(0, 90).replace(/\s+/g, " ") }));
      } catch {}
    }
    if (shown(el("hero")) || (await until(() => shown(el("hero")), 4000))) {
      /* step 0 is the chapter card; step 1 is the keeper's sex */
      clickId("heroGo");
      await wait(700);
      try {
        const st = el("heroStage");
        if (st && !st.textContent.trim() && window.__WYLD_TOUR_NO_STAGE) {
          st.innerHTML = '<div style="display:flex;align-items:center;justify-content:center;height:100%;padding:18px;text-align:center;color:#c8b08c;font:13px/1.5 Verdana,sans-serif">Keeper preview is off on a software renderer.<br>A phone or a real graphics card shows the keeper here.</div>';
        }
      } catch {}
      await shot("Sex pick · the keeper", "Central City");
      clickSel('#hero .hletter[data-body="f"]');
      await wait(300);
      clickText("#hero button", /^(Next|Begin|Continue)$/i);
      await wait(800);
      await until(() => shown(el("callingScreen")) || panelOpen(), 12000);
    }
    if (el("callingScreen")) {
      /* every calling, one frame each */
      const n = document.querySelectorAll("#callingScreen .csDots i").length || 10;
      for (let i = 0; i < n; i++) {
        const name = (document.querySelector("#callingScreen .csName") || {}).textContent || "Calling " + (i + 1);
        await shot("Calling · " + name.trim(), "The Calling");
        clickSel("#callingScreen .csNext");
        await wait(380);
      }
      clickSel("#callingScreen .csPrev");
      await wait(200);
      clickSel("#callingScreen .csTake");
      await wait(1500);
      await until(() => panelOpen() || shown(el("storyCard")) || (api.phase && api.phase !== "title"), 12000);
    }
  }

  async function advancePrologue() {
    /* the chapter cutscene waits for a tap; walk it on until the nest shows */
    for (let i = 0; i < 26; i++) {
      const head = (document.querySelector("#panelBody h2") || {}).textContent || "";
      if (panelOpen() && /nest/i.test(head)) return true;
      try {
        for (const key of [" ", "Enter"]) {
          for (const t of [window, document, document.body]) {
            t.dispatchEvent(new KeyboardEvent("keydown", { key, code: key === " " ? "Space" : "Enter", bubbles: true }));
          }
        }
        await clearStoryCard(1200);
        for (const id of ["panel", "panelBody", "cg", "ui"]) {
          const e = el(id);
          if (e) e.click();
        }
        document.body.click();
      } catch {}
      await wait(800);
    }
    return false;
  }

  async function dismissElder() {
    /* the elder's card sits over the nest until its three lines are read */
    for (let i = 0; i < 16; i++) {
      const c = el("elderCard");
      if (!c || !shown(c)) return true;
      try {
        c.click();
      } catch {}
      await wait(600);
    }
    return !shown(el("elderCard"));
  }

  /* the hatch starts with a white flash; wait until the scene settles so the
     frame shows the kin and the place, not a blank bright screen */
  async function settle(ms = 12000) {
    const src = api && api.renderer && api.renderer.domElement;
    if (!src) return false;
    const cv = document.createElement("canvas");
    cv.width = 64;
    cv.height = 36;
    const cx = cv.getContext("2d", { alpha: false });
    const end = performance.now() + ms;
    let calm = 0;
    while (performance.now() < end) {
      try {
        cx.drawImage(src, 0, 0, 64, 36);
        const d = cx.getImageData(0, 0, 64, 36).data;
        let sum = 0;
        for (let i = 0; i < d.length; i += 4) sum += (d[i] + d[i + 1] + d[i + 2]) / 3;
        const avg = sum / (d.length / 4);
        if (avg < 170) calm++;
        else calm = 0;
      } catch {}
      if (calm >= 3) return true;
      await wait(320);
    }
    return false;
  }

  async function nest() {
    await advancePrologue();
    await dismissElder();
    if (!panelOpen()) return;
    const head = (document.querySelector("#panelBody h2") || {}).textContent || "";
    if (!/nest/i.test(head)) return;
    if (el("nestPick")) {
      const first = document.querySelector("#panelBody .nestEgg");
      if (first) first.click();
      await wait(400);
    }
    /* the elder's three lines drop on top of the egg list; clear them again
       after the pick, because a pick can start the next line */
    await dismissElder();
    await wait(300);
    await shot("The nest · eight eggs", "Central City");
    if (el("nestHatch")) clickId("nestHatch");
    else clickText("#panelBody button", /Hatch this one/i);
    /* the hatch runs in its own scene: wait for the panel to close, then let
       the white flash pass, so the frame shows the kin and the yard */
    await until(() => !panelOpen(), 25000);
    await dismissElder();
    await clearStoryCard(4000);
    await settle(14000);
    await shot("The hatch · a kin wakes", "Central City");
    await wait(1200);
    close();
    await wait(400);
  }

  /* ---------- world ---------- */

  async function regions() {
    /* one frame per region, taken just off the road so the road, the wilds and
       the landmark all read in the same picture */
    for (const z of api.ZONES) {
      if (contextGone()) return;
      await travel(z.id);
      await wait(700);
      teleport(z.x + 14, 26);
      face(-0.9);
      await wait(1100);
      await shot(z.n + (z.town ? " · " + z.town : "") + " — road and wilds", z.n);
    }
  }

  async function townAndShop() {
    await travel("desert");
    teleport(420, 16);
    await wait(900);
    await shot("Sunhollow · the town street", "Amber Dunes");
    try {
      api.openShop();
    } catch {}
    await wait(700);
    await shot("Inside the shop", "Amber Dunes", true);
    close();
    await wait(500);
  }

  async function pondAndFishing() {
    teleport(0, -26);
    face(Math.PI);
    await wait(1200);
    await shot("The pond", "Central City");
    try {
      api.openShop();
    } catch {}
    await wait(600);
    await shot("The tackle shop", "Central City", true);
    close();
    await wait(400);
    clickId("btnFish");
    await wait(1200);
    await shot("A fishing cast", "Central City");
    clickId("btnFish");
    await wait(1400);
    await shot("The catch", "Central City");
  }

  async function sea() {
    await travel("sea");
    teleport(2100, -18);
    face(Math.PI);
    await wait(1400);
    await shot("The sea", "Tidewater Coast");
    clickId("btnFish");
    await wait(1200);
    await shot("A sea cast", "Tidewater Coast");
    clickId("btnFish");
    await wait(600);
  }

  async function wildAndFight() {
    await travel("forest");
    teleport(1680 + 12, 26);
    face(-0.6);
    await wait(1200);
    await shot("Wild kin in the grass", "Thornwild Forest");
    let target = null;
    try {
      target = api.wilds.find((w) => w && w.alive && w.group && w.group.position.distanceTo(api.player.pos) < 60);
    } catch {}
    if (!target) {
      errors.push({ stop: "A fight, won", error: "no wild kin in reach" });
      return;
    }
    try {
      api.startBattle(target);
    } catch (e) {
      errors.push({ stop: "A fight, won", error: String((e && e.message) || e) });
      return;
    }
    await wait(1400);
    /* play the fight to the end: strike when the round is open, wait out the
       enemy turn, give up after a while and say so */
    let won = false;
    for (let i = 0; i < 60; i++) {
      if (!api.battle || !api.battle.on) {
        won = true;
        break;
      }
      const b = document.querySelector("#cbAttack") || document.querySelector("#skillCluster button") || document.querySelector("#btnStrike");
      if (b) {
        try {
          b.click();
        } catch {}
      }
      await wait(700);
    }
    await wait(700);
    await shot(won ? "A fight, won" : "A fight, still running", "Thornwild Forest");
    if (!won) errors.push({ stop: "A fight", error: "the fight did not finish in 60 turns" });
    if (api.battle && api.battle.on) {
      try {
        api.endBattle();
      } catch {}
    }
    await wait(600);
  }

  async function ranch() {
    teleport(0, -11);
    await wait(1200);
    await shot("The ranch, outside", "Central City");
    teleport(-3, -14);
    await wait(900);
    await shot("The fire ring", "Central City");
    teleport(4.5, -12.5);
    await wait(900);
    await shot("The trough", "Central City");
    try {
      api.inYard && api.inYard();
    } catch {}
    teleport(0, -18);
    face(0);
    await wait(900);
    await shot("The ranch home, inside", "Central City");
  }

  async function care() {
    try {
      api.openRaise();
    } catch {}
    await wait(900);
    await shot("Feeding a kin", "Central City", true);
    close();
    await wait(400);
    try {
      api.makeCamp();
    } catch {}
    await wait(900);
    await shot("Resting to recover energy", "Central City", true);
    close();
    await wait(500);
  }

  async function light() {
    try {
      api.setTime(0.92);
    } catch {}
    await wait(1400);
    await shot("Night", regionName());
    try {
      api.setTime(0.24);
    } catch {}
    await wait(1400);
    await shot("Dawn", regionName());
    await travel("hollow");
    teleport(0, 18);
    await wait(1200);
    await shot("The safe main road", "Central City");
    try {
      api.setTime(0.5);
    } catch {}
  }

  async function talks() {
    const folk = api.npcs.filter((n) => !["shop", "infirmary", "tourney"].includes(n.id));
    for (const n of folk) {
      if (contextGone()) return;
      try {
        teleport(n.x, n.z + 2.1);
        face(0);
        await wait(700);
        await clearStoryCard();
        api.talk();
        await wait(650);
        await clearStoryCard();
        const open = panelOpen();
        await shot("Talking · " + (n.name || n.id), regionName(), true);
        if (open) close();
        await wait(260);
      } catch (e) {
        errors.push({ stop: n.name, error: String((e && e.message) || e) });
      }
    }
  }

  async function saveLoad() {
    clickId("btnSave");
    await wait(900);
    await shot("The save", regionName(), true);
    close();
    await wait(400);
    try {
      api.showLoad();
    } catch {}
    await wait(900);
    await shot("The load", regionName(), true);
    close();
  }

  /* Build 438: the places the old walk never stood in. The gate is the edge
     of the town the game publishes, the well is the square the props are built
     around, and the tavern place comes from the game's own list. */
  async function townMarks() {
    await travel("desert");
    teleport(420 - 27, 19);
    face(1.57);
    await wait(1000);
    await shot("Sunhollow \u00B7 the town gate", "Amber Dunes");
    teleport(420 + 34, 19);
    face(-1.57);
    await wait(1000);
    await shot("Sunhollow \u00B7 the well and the stalls", "Amber Dunes");
    let t = null;
    try {
      t = (api.taverns && api.taverns[0]) || null;
    } catch {}
    if (!t) {
      errors.push({ stop: "The tavern", error: "the game exposed no tavern place, so this stop was skipped" });
      return;
    }
    teleport(t.x + 7, t.z + 7);
    face(-2.35);
    await wait(1100);
    await shot("The tavern", (t.town || "Amber Dunes") + " \u00B7 the tavern");
  }

  /* A night camp in the wilds with no tent: the offer must appear, and the
     camp must not start on its own. */
  async function nightCamp() {
    await travel("forest");
    teleport(1690, 30);
    face(-0.6);
    try {
      api.setTime(0.92);
    } catch {}
    await wait(1400);
    await shot("A camp in the wilds at night", "Thornwild Forest");
    try {
      api.makeCamp();
    } catch {}
    await wait(1200);
    await shot("The wilds \u00B7 no tent, the risky rest", "Thornwild Forest", true);
    close();
    await wait(400);
    try {
      api.setTime(0.5);
    } catch {}
  }

  /* the menus he opens from the action row: dex, pack, journal, menu */
  async function menus() {
    const list = [
      ["btnDex", "The dex"],
      ["btnInventory", "The pack"],
      ["btnJournal", "The journal"],
      ["btnMenu", "The menu"],
    ];
    for (const [id, name] of list) {
      if (contextGone()) return;
      if (!clickId(id)) {
        errors.push({ stop: name, error: "the button " + id + " is missing" });
        continue;
      }
      await wait(1000);
      await shot(name, regionName(), true);
      close();
      await wait(420);
    }
  }

  /* ---------- legs ---------- */

  const LEGS = {
    1: [opening, nest],
    2: [regions],
    3: [townAndShop, townMarks, pondAndFishing, sea],
    4: [ranch, care, nightCamp, light],
    5: [wildAndFight],
    6: [talks, menus, saveLoad],
  };

  async function resume() {
    const c = el("btnContinue");
    /* the title buttons stay disabled while the world is shaped */
    if (c) await until(() => el("btnContinue") && !el("btnContinue").disabled && shown(el("btnContinue")), 90000);
    if (c && shown(c) && !c.disabled) {
      c.click();
      await wait(2600);
      await clearStoryCard();
      await waitExplore(9000);
      resumed = true;
      return true;
    }
    return false;
  }

  /* Build 442: a leg ends by itself, keeps its file, and empties the recorder
     for the next leg. Nothing is downloaded here — the SEND button does that in
     one go when Jacob taps it. */
  const legFiles = [];
  function saveLeg(n) {
    try {
      const name = legFileName(n);
      session.setFileName(name);
      const bytes = session.save({ download: false });
      if (bytes && bytes.length) {
        Handover.addLeg(n, name, bytes, { tier: tierWord442(), stops: log.length });
        legFiles.push({ leg: n, name, bytes: bytes.length });
        console.log("[TOUR] leg " + n + " kept as " + name + " (" + (bytes.length / 1048576).toFixed(2) + " MB)");
      }
      session.reset();
    } catch (e) {
      errors.push({ stop: "leg " + n, error: String((e && e.message) || e) });
    }
  }

  function saveBin() {
    try {
      return session.save();
    } catch (e) {
      errors.push({ stop: "save", error: String((e && e.message) || e) });
      return null;
    }
  }

  function buildNo() {
    try {
      return (window.__WYLD_DIAG && window.__WYLD_DIAG().build) || 0;
    } catch {
      return 0;
    }
  }
  const fileStem = () => (LEG ? `tour-${buildNo() || "dev"}-leg${LEG}` : `tour-${buildNo() || "dev"}`);

  function writeLog() {
    const head = [
      `Living Wyld · build ${buildNo() || "?"} tour · leg ${LEG ? LEG + " (" + LEG_NAME[LEG] + ")" : "all (" + LEG_NAME[0] + ")"}`,
      `stops ${log.length} · frames ${session.count} · ${(session.bytes / 1048576).toFixed(2)} MB · file ${fileStem()}.bin · cap ${MAX_FRAMES} frames / 8 MB`,
      LEG === 0 ? "run on one graphics context, all six legs in order" : "run on its own, one leg per run",
      resumed ? "resumed from the save the prologue wrote" : "",
      ctxLost ? "THE GRAPHICS CONTEXT WAS LOST · the leg ended early with the frames it had" : "",
      "",
      "FRAME CAP",
      "--------",
      "60 frames and 8 MB, the brief's cap (MAX_FRAMES in game/tour.js).",
      "The walk stops cleanly at 60 and names the stops it did not reach; it",
      "never drops the earliest frames.",
      "",
      "STOPS RECORDED",
      "--------------",
    ]
      .filter((x) => x !== "")
      .join("\n");
    const rows = log
      .map(
        (l) =>
          `${String(l.n).padStart(2, "0")}｜${l.stop}｜${l.region}｜${l.fps == null ? "-" : l.fps} fps｜${l.drawCalls == null ? "-" : l.drawCalls} calls｜${l.triangles == null ? "-" : l.triangles} tris｜${l.drawsLine || "no breakdown"}｜${l.error || "ok"}`,
      )
      .join("\n");
    const errText = errors.length ? "\n\nFAULTS\n" + errors.map((e) => `${e.stop}: ${e.error}`).join("\n") : "";
    const text = `${head}\n${rows}${errText}\n`;
    try {
      const blob = new Blob([text], { type: "text/plain" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${fileStem()}-log.txt`;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => a.remove(), 3000);
    } catch {}
    return text;
  }

  async function run() {
    total = plannedTotal();
    watchContext();
    let finished = false;
    try {
      const legs = LEG ? [LEG] : [1, 2, 3, 4, 5, 6];
      /* every leg after the prologue needs the save the prologue writes */
      if (LEG !== 1) {
        const ok = await resume();
        if (!ok) {
          console.warn("[TOUR] no save to continue from · playing the prologue first");
          errors.push({ stop: "resume", error: "no save to continue from; the prologue ran first" });
          await opening();
          await nest();
          await waitExplore();
        }
      }
      for (const n of legs) {
        if (contextGone()) break;
        session.setFileName(legFileName(n));
        for (const step of LEGS[n]) {
          if (contextGone()) break;
          await step();
        }
        saveLeg(n);
      }
      finished = true;
    } catch (e) {
      errors.push({ stop: "tour", error: String((e && e.stack) || e) });
    }
    if (session.count > 0) saveLeg(LEG || 99);
    hideBadge();
    const bytes = null;
    const text = writeLog();
    window.__TOUR = {
      done: true,
      files: legFiles,
      handover: Handover.list(),
      bootError: window.__TOUR_BOOT_ERROR || null,
      leg: LEG || null,
      finished,
      resumed,
      ctxLost,
      log,
      errors,
      stops: log.length,
      frames: session.count,
      bytes: session.bytes,
      text,
      file: session.fileName,
      ms: Math.round(performance.now() - t0),
    };
    console.log("[TOUR] done", JSON.stringify({ leg: window.__TOUR.leg, stops: log.length, files: legFiles.length, lost: ctxLost }).slice(0, 300));
    try {
      const b = badge();
      b.textContent = legFiles.length + " leg file(s) ready · tap SEND THE WALK";
      b.style.display = "block";
    } catch {}
    return bytes;
  }

  window.__WYLD_TOUR = { run, get log() { return log; }, stop: () => { stopped = true; } };
  setTimeout(run, 400);
  return { run, stop: () => { stopped = true; } };
}
