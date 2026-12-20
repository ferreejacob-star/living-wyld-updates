/* Build 515 — the runtime audit: console, shader logs, draw counts, frames.

   The pre-flight step here is static (tools/audit-515.mjs parses every module).
   This module holds the second half: what the browser says while the game runs.

     __A515.counts()      errors, warnings, shader logs, 404s
     __A515.gl()          programs, draw calls, triangles, geometries, textures
     __A515.tier()        the quality tier in use
     __A515.fps(seconds)  real frames over real seconds (before the harness)
     __A515.text()        the whole console log as text
*/

const rec = { errors: [], warns: [], shader: [], net: [], logs: 0, startedAt: 0 };

function str(a) {
  try {
    if (a instanceof Error) return a.message + " @ " + (a.stack || "").split("\n")[1];
    if (typeof a === "string") return a;
    if (a && typeof a === "object") return JSON.stringify(a).slice(0, 300);
    return String(a);
  } catch {
    return "?";
  }
}

let hooked = false;
function hook() {
  if (hooked || typeof window === "undefined") return false;
  hooked = true;
  rec.startedAt = Date.now();
  for (const level of ["error", "warn"]) {
    const orig = console[level].bind(console);
    console[level] = (...args) => {
      const line = args.map(str).join(" ").slice(0, 400);
      if (level === "error") rec.errors.push(line);
      else {
        if (/shader|program|GLSL|WebGL|uniform/i.test(line)) rec.shader.push(line);
        else rec.warns.push(line);
      }
      return orig(...args);
    };
  }
  window.addEventListener("error", (e) => {
    rec.errors.push("window.error: " + str(e.message || e.error) + (e.filename ? " @ " + e.filename.split("/").pop() + ":" + e.lineno : ""));
  });
  window.addEventListener("unhandledrejection", (e) => rec.errors.push("unhandled rejection: " + str(e.reason)));
  if (typeof PerformanceObserver !== "undefined") {
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) rec.net.push({ name: e.name.split("/").pop(), status: e.responseStatus });
      }).observe({ type: "resource", buffered: true });
    } catch {}
  }
  return true;
}

function counts() {
  const bad = rec.net.filter((n) => n.status >= 400);
  return {
    errors: rec.errors.length,
    warnings: rec.warns.length,
    shaderLogs: rec.shader.length,
    http: rec.net.length,
    httpBad: bad.length,
    badList: bad.slice(0, 15),
    texts: { errors: rec.errors.slice(0, 20), warnings: rec.warns.slice(0, 20), shader: rec.shader.slice(0, 20) },
    seconds: Math.round((Date.now() - rec.startedAt) / 1000),
  };
}

function gl() {
  const g = (typeof window !== "undefined" && window.__wyld) || null;
  const r = g && g.renderer;
  const i = r && r.info;
  return {
    ok: !!(r && i),
    programs: i ? i.programs.length : null,
    calls: i ? i.render.calls : null,
    triangles: i ? i.render.triangles : null,
    points: i ? i.render.points : null,
    geometries: i ? i.memory.geometries : null,
    textures: i ? i.memory.textures : null,
    toneMapping: r ? r.toneMapping : null,
    toneMappingExposure: r ? r.toneMappingExposure : null,
    pixelRatio: r ? r.getPixelRatio() : null,
  };
}

function tier() {
  const g = (typeof window !== "undefined" && window.__wyld) || null;
  return (g && (g.quality || g.tier || (g.w510 && g.w510.quality))) || null;
}

/** real frames over real seconds — call this BEFORE the harness takes the loop */
function fps(seconds) {
  return new Promise((resolve) => {
    const secs = Number(seconds) || 3;
    let frames = 0;
    let worst = 0;
    let last = performance.now();
    const t0 = last;
    const tick = (t) => {
      const dt = t - last;
      last = t;
      if (dt > worst) worst = dt;
      frames++;
      if (t - t0 < secs * 1000) requestAnimationFrame(tick);
      else resolve({ seconds: +((t - t0) / 1000).toFixed(2), frames, fps: +(frames / ((t - t0) / 1000)).toFixed(1), worstFrameMs: +worst.toFixed(1) });
    };
    requestAnimationFrame(tick);
  });
}

function text() {
  const c = counts();
  const lines = ["BUILD 515 CONSOLE", "errors: " + c.errors, "warnings: " + c.warnings, "shader logs: " + c.shaderLogs, "http: " + c.http + " (bad " + c.httpBad + ")"];
  for (const e of c.texts.errors) lines.push("ERR  " + e);
  for (const w of c.texts.warnings) lines.push("WARN " + w);
  for (const s of c.texts.shader) lines.push("SHAD " + s);
  return lines.join("\n");
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  hook();
  window.__A515 = { counts, gl, tier, fps, text, reset: () => { rec.errors.length = 0; rec.warns.length = 0; rec.shader.length = 0; } };
  return true;
}

export default { boot, counts, gl, fps, text };
