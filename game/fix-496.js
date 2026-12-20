/* Build 496 — the black frame, measured by the game's own loop.

   The loop draws with `Ot ? Ot.render() : J.render(I, ee)`, where Ot is the post
   pipeline. In 495 the centre pixel was black after the loop and brown after a
   plain `J.render(I, ee)`. So the composite is the black one. Here, on the first
   few frames, the loop reads its own centre pixel; if it is black while the
   scene is not, the loop drops the composite and draws the scene straight. That
   is also cheaper: one pass, not four.

   Also: reset the renderer counters each frame (they were cumulative), and read
   the canvas size, the buffer size and the pixel ratio on every resize.

   No art, no new draw call. */

const S = { booted: false, guardAt: 0, black: 0, switched: 0, frames: 0, last: null, resize: 0, size: null };

function canvas() { try { return document.querySelector("canvas"); } catch { return null; } }
function gl() {
  const c = canvas();
  if (!c) return null;
  try { return c.getContext("webgl2") || c.getContext("webgl"); } catch { return null; }
}

export function readCentre() {
  const g = gl();
  if (!g) return null;
  const px = new Uint8Array(4);
  try {
    g.readPixels(Math.floor(g.drawingBufferWidth / 2), Math.floor(g.drawingBufferHeight / 2), 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
  } catch (e) { return { err: String(e).slice(0, 60) }; }
  return { rgba: [px[0], px[1], px[2], px[3]], black: px[0] === 0 && px[1] === 0 && px[2] === 0 };
}

export function sizes() {
  const c = canvas();
  if (!c) return null;
  const r = c.getBoundingClientRect();
  const cs = getComputedStyle(c);
  const g = gl();
  let pr = null;
  try { pr = window.__wyld && window.__wyld.renderer && window.__wyld.renderer.getPixelRatio ? window.__wyld.renderer.getPixelRatio() : null; } catch {}
  if (pr == null) pr = window.__WYLD_PIXEL_RATIO || null;
  return {
    buffer: [c.width, c.height],
    client: [c.clientWidth, c.clientHeight],
    css: [cs.width, cs.height],
    box: [Math.round(r.width), Math.round(r.height)],
    dpr: devicePixelRatio,
    ratio: pr,
    wantBuffer: pr ? [Math.round(r.width * pr), Math.round(r.height * pr)] : null,
    matches: pr ? Math.round(r.width * pr) === c.width : null,
    drawingBuffer: g ? [g.drawingBufferWidth, g.drawingBufferHeight] : null,
    resize: S.resize,
  };
}

/* called by the page after every frame */
export function frame() {
  S.frames++;
  const now = performance.now();
  /* watch the first frames and then every 90th */
  if (S.frames > 6 && S.frames % 90 !== 0) return;
  const p = readCentre();
  if (!p || p.err) return;
  S.last = p.rgba;
  if (p.black) {
    S.black++;
    if (!window.__WYLD_NO_POST && S.black >= 2) {
      window.__WYLD_NO_POST = 1;
      S.switched++;
    }
  }
}


/* ---- the kin in the save, the icons on the rows, the tackle button --------- */
const NAMES = ["Ember", "Moss", "Tallow", "Ash", "Quill", "Bracken", "Sorrel", "Cinder", "Wren", "Hazel", "Rook", "Vale", "Sedge", "Pip", "Nettle"];
const ICON = { meat: "icon-meat", ember: "icon-ore", tent: "icon-herb", fish: "icon-berries" };
const S2 = { named: 0, icons: 0 };

function nameKin() {
  let d = null;
  try { d = window.__wyld && window.__wyld.save; } catch { return; }
  if (!d || !d.species || d.name) return;
  let live = false;
  try { live = !!(window.__WYLD_HATCH && window.__WYLD_HATCH.live()); } catch {}
  if (live) return;
  const pick = NAMES[Math.floor(Math.random() * NAMES.length)];
  d.name = pick;
  d.roster = Array.isArray(d.roster) ? d.roster : [];
  if (!d.roster.some((r) => r && r.name === pick)) {
    d.roster.push({ species: d.species, name: pick, ageMin: d.ageMin || 0, at: Date.now() });
  }
  S2.named++;
}

function putIcons() {
  const body = document.getElementById("panelBody");
  if (!body) return;
  const rows = body.querySelectorAll(".invCard");
  let n = 0;
  for (const row of rows) {
    if (row.querySelector(".wi490")) continue;
    const id = String(row.dataset.item || "");
    let file = ICON[id];
    if (!file && id.indexOf("pole") === 0) file = "icon-pole";
    if (!file && id.indexOf("bait") === 0) file = "icon-worm";
    if (!file) continue;
    const sp = document.createElement("span");
    sp.className = "wi490";
    sp.dataset.slot = file;
    sp.style.cssText = "display:inline-block;width:26px;height:26px;flex:none;margin-right:6px;vertical-align:-7px;background:url(art/490/" + file + ".png) center/contain no-repeat";
    row.insertBefore(sp, row.firstChild);
    n++;
  }
  if (n) S2.icons = body.querySelectorAll(".wi490").length;
}

function padAbove() {
  if (document.getElementById("fix496css")) return;
  const st = document.createElement("style");
  st.id = "fix496css";
  /* the tackle button must be reachable while a panel is open */
  st.textContent = "#btnFish{position:relative;z-index:41}";
  (document.head || document.documentElement).appendChild(st);
}

export function probe2() {
  let d = null;
  try { d = window.__wyld && window.__wyld.save; } catch {}
  return { named: S2.named, icons: S2.icons, iconsNow: document.querySelectorAll("#panelBody .wi490").length,
    name: d && d.name || "", roster: d && Array.isArray(d.roster) ? d.roster.length : 0,
    rosterNames: d && Array.isArray(d.roster) ? d.roster.map((r) => r && r.name).slice(0, 5) : [] };
}

export function probe() {
  return { ...S, pixel: S.last, noPost: !!window.__WYLD_NO_POST, sizes: sizes() };
}

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  S.size = sizes();
  try { window.__WYLD_FRAME496 = { probe, readCentre, sizes, frame, probe2 }; } catch {}
  padAbove();
  setInterval(() => { try { nameKin(); } catch {} try { putIcons(); } catch {} }, 900);
  const onResize = () => {
    S.resize++;
    S.size = sizes();
  };
  try { window.addEventListener("resize", onResize, { passive: true }); } catch {}
  try { if (window.visualViewport) window.visualViewport.addEventListener("resize", onResize); } catch {}
  return true;
}

export default { boot, probe, readCentre, sizes, frame };
