/* Draw-call and frame-time watchdog. Loaded only when the page has ?perf=1,
   and it checks the flag again so a stale import can never switch it on.
   It reads the renderer's own counters and the frame time the game already
   publishes, keeps the worst value per leg, and prints one table when the run
   ends. Outside ?perf=1 nothing here runs and nothing is added to a frame. */

const ON = /[?&]perf=1/.test(typeof location !== "undefined" ? location.search : "");

if (!ON) {
  window.__WYLD_PERF = { off: true };
} else {
  const legs = [];
  let current = null;
  let raf = 0;
  let printed = false;

  function startLeg(id, region) {
    current = { id: String(id || "run"), region: String(region || ""), frames: 0, worstCalls: 0, worstMs: 0 };
    legs.push(current);
    return current;
  }

  function gpuCalls() {
    const gpu = window.__WYLD_GPU;
    const info = gpu && gpu.renderer && gpu.renderer.info;
    return info && info.render ? info.render.calls : 0;
  }

  function sample() {
    raf = requestAnimationFrame(sample);
    if (!current) startLeg("start", "");
    const ms = Number(window.__WYLD_FRAME_MS);
    const calls = gpuCalls();
    current.frames++;
    if (calls > current.worstCalls) current.worstCalls = calls;
    if (isFinite(ms) && ms > current.worstMs) current.worstMs = ms;
  }

  function snapshot() {
    const rows = [];
    let frames = 0;
    let worstCalls = 0;
    let worstMs = 0;
    for (const leg of legs) {
      frames += leg.frames;
      if (leg.worstCalls > worstCalls) worstCalls = leg.worstCalls;
      if (leg.worstMs > worstMs) worstMs = leg.worstMs;
      rows.push({
        leg: leg.id,
        region: leg.region,
        frames: leg.frames,
        worstCalls: leg.worstCalls,
        worstMs: Math.round(leg.worstMs * 10) / 10,
      });
    }
    return { rows, total: { frames, worstCalls, worstMs: Math.round(worstMs * 10) / 10 } };
  }

  function report() {
    const snap = snapshot();
    if (!snap.rows.length) return snap;
    for (const row of snap.rows) {
      console.log(
        "[PERF] " +
          row.leg +
          (row.region ? " (" + row.region + ")" : "") +
          " | " +
          row.frames +
          " frames | worst " +
          row.worstCalls +
          " draw calls | worst " +
          row.worstMs +
          " ms"
      );
    }
    console.log(
      "[PERF] all legs | " +
        snap.total.frames +
        " frames | worst " +
        snap.total.worstCalls +
        " draw calls | worst " +
        snap.total.worstMs +
        " ms"
    );
    printed = true;
    return snap;
  }

  function finish() {
    if (!raf) return;
    cancelAnimationFrame(raf);
    raf = 0;
    if (!printed) report();
  }

  window.addEventListener("wyld-region", (event) => {
    const detail = (event && event.detail) || {};
    startLeg(detail.id || "region", detail.id || "");
  });
  window.addEventListener("pagehide", finish);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) finish();
  });

  startLeg("start", "");
  raf = requestAnimationFrame(sample);

  /* one small chip, in perf mode only: it is the door to the frame report,
     and it is the only thing this file adds to the page. */
  let chip = null;
  let opening = false;
  function openFrames() {
    if (opening) return;
    opening = true;
    import("./frame-report.js?v=508")
      .then((mod) => {
        opening = false;
        mod.openReport({ log: false });
      })
      .catch(() => {
        opening = false;
      });
  }
  function addChip() {
    if (chip || !document.body) return;
    chip = document.createElement("button");
    chip.type = "button";
    chip.textContent = "frames";
    chip.title = "Read a recorded .bin frame file";
    chip.setAttribute(
      "style",
      "position:fixed;left:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:9998;background:rgba(12,16,12,.82);color:#dfe7dc;border:1px solid #3a4a3c;border-radius:999px;padding:6px 12px;font:600 12px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:.02em;cursor:pointer"
    );
    chip.addEventListener("click", openFrames);
    document.body.appendChild(chip);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", addChip, { once: true });
  else addChip();

  window.__WYLD_PERF = {
    off: false,
    report: () => (printed ? snapshot() : report()),
    snapshot,
    printed: () => printed,
    frames: openFrames,
  };
}
