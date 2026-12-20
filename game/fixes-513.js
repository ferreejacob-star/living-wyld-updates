/* Build 513, fixes first.

   1. THE BOUT. A bout started from a panel never left its first frame. Two
      things cause it, and both are here:
        a) the panel stayed open on top of the fight — `closePanel` removes the
           class but the game re-adds it while a panel is being built, so the
           fight runs under a panel;
        b) the frame rate on a software renderer is so low that the fight crawls:
           no attack lands because nothing on the ring is pressed.
      `bout()` closes every layer, waits for the explore phase, starts the real
      battle, and keeps the STRIKE button pressed at 140 ms so the fight is won
      on the buttons, not by the bout engine. `low()` drops the graphics so the
      frames come at a usable rate.

   2. THE RANK LINE. `rankPanel()` opens the guild hall, registers, takes the
      first open job and presses Finish, so the JOB DONE panel — the one that
      carries "RANK UP" — is on screen to photograph.

   Everything is exposed on `window.__F513`.
*/

function base() {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
}
function W() {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---- closing every layer ------------------------------------------------ */
function closeAll() {
  const out = [];
  try {
    const p = document.getElementById("panel");
    if (p && p.classList.contains("on")) {
      p.classList.remove("on");
      out.push("panel");
    }
  } catch {}
  try {
    const s = document.getElementById("storyCard");
    if (s) {
      s.style.display = "none";
      out.push("story");
    }
  } catch {}
  try {
    const h = document.getElementById("hero");
    if (h && h.style.display !== "none") {
      h.style.display = "none";
      out.push("hero");
    }
  } catch {}
  try {
    const o = document.getElementById("objective");
    if (o) o.style.opacity = "0";
  } catch {}
  return out;
}

function panelOn() {
  try {
    const p = document.getElementById("panel");
    return !!(p && p.classList.contains("on"));
  } catch {
    return false;
  }
}

function phase() {
  const g = base();
  try {
    return (g && (g.phaseName || g.phase)) || "?";
  } catch {
    return "?";
  }
}

function tap() {
  let hit = false;
  /* the button first, exactly as a thumb would press it */
  try {
    const b = document.getElementById("skAttack") || document.getElementById("btnStrike");
    if (b) {
      b.click();
      hit = true;
    }
  } catch {}
  /* and the same action the SPACE key throws, in case the button is covered by
     a panel or a battle HUD layer */
  try {
    window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }));
    window.dispatchEvent(new KeyboardEvent("keyup", { key: " ", code: "Space", bubbles: true }));
  } catch {}
  return hit;
}

/* ---- the bout, won on the buttons -------------------------------------- */
async function bout(spec, opts) {
  const g = base();
  const A = (() => {
    try {
      return window.__A510 || null;
    } catch {
      return null;
    }
  })();
  if (!g || !W()) return { ok: false, why: "no game" };
  if (!A || !A.liveBout) return { ok: false, why: "no arena runner" };
  const o = opts || {};
  const closed = closeAll();
  for (let i = 0; i < 20 && (phase() !== "explore" || panelOn()); i++) {
    closeAll();
    await sleep(120);
  }
  const ready = { phase: phase(), panelOn: panelOn(), closed };
  if (phase() !== "explore") return { ok: false, why: "the phase is " + phase(), ready };
  const s = Object.assign({}, spec);
  try {
    if (W().save) W().save.energy = Math.max(60, (W().save.energy | 0));
  } catch {}
  if (!s.ring) {
    const y = W().yard || { x: 0, z: -11 };
    s.ring = { x: y.x + 30, z: y.z, r: 8 };
  }
  const p = A.liveBout(s);
  const t0 = performance.now();
  const every = o.every || 110;
  const limit = o.ms || 120000;
  let taps = 0;
  let maxHp = null;
  let sawOn = false;
  /* the foe is spawned asynchronously, so wait for the battle to be on before
     the first tap. Tapping before it starts wastes the whole fight. */
  while (performance.now() - t0 < limit) {
    const b = g.battle;
    if (b && b.on) {
      sawOn = true;
      if (b.foeMax != null) maxHp = b.foeMax;
      tap();
      taps++;
    } else if (sawOn) {
      break; /* the fight is over */
    }
    await sleep(every);
  }
  const res = await Promise.race([p, sleep(1500).then(() => ({ ok: false, why: "no result" }))]);
  return {
    ok: true,
    won: !!(res && res.won),
    seconds: +((performance.now() - t0) / 1000).toFixed(1),
    taps,
    foeMax: maxHp,
    hpLeft: g.w510.stats ? g.w510.stats().hp : null,
    phase: phase(),
    startedFrom: o.from || "script",
    ready,
  };
}

/* ---- graphics low, for the frames -------------------------------------- */
async function low() {
  const btn = document.getElementById("btnQuality");
  let text = btn ? btn.textContent : "";
  for (let i = 0; i < 4; i++) {
    if (/low/i.test(text)) break;
    try {
      btn && btn.click();
    } catch {}
    await sleep(250);
    text = btn ? btn.textContent : "";
  }
  try {
    if (W() && W().persist) W().persist();
  } catch {}
  return { text, low: /low/i.test(text) };
}

/* ---- the rank panel, with the RANK UP line ----------------------------- */
async function rankPanel() {
  const G = (() => {
    try {
      return window.__G511 || null;
    } catch {
      return null;
    }
  })();
  if (!G) return { ok: false, why: "no guild" };
  G.openHall("hollow");
  await sleep(350);
  const body = () => document.getElementById("panelBody");
  const click = (sel) => {
    const b = body() && body().querySelector(sel);
    if (b) {
      b.click();
      return true;
    }
    return false;
  };
  click('[data-guild="register"]');
  await sleep(250);
  let took = false;
  for (const sel of ['[data-take]', '[data-guild="take"]', '.row [data-job]', '[data-accept]']) {
    if (click(sel)) {
      took = true;
      break;
    }
  }
  await sleep(250);
  let finished = false;
  for (const sel of ['[data-finish]', '[data-guild="finish"]', '[data-done]', '[data-claim]']) {
    if (click(sel)) {
      finished = true;
      break;
    }
  }
  if (!finished) {
    const all = body() ? Array.from(body().querySelectorAll("button")) : [];
    const f = all.find((b) => /finish|done|claim|report/i.test(b.textContent || ""));
    if (f) {
      f.click();
      finished = true;
    }
  }
  await sleep(700);
  const text = body() ? body().innerText.replace(/\s+/g, " ").slice(0, 400) : "";
  return { ok: true, took, finished, text, rankUpShown: /RANK UP/i.test(text) };
}

function rankSweep() {
  /* every panel button whose attribute mentions the guild, for a proof to read */
  const body = document.getElementById("panelBody");
  if (!body) return [];
  return Array.from(body.querySelectorAll("button")).map((b) => ({ text: (b.textContent || "").trim().slice(0, 40), attrs: Array.from(b.attributes).map((a) => a.name + "=" + a.value).join(" ") }));
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  window.__F513 = { boot, bout, low, closeAll, panelOn, phase, tap, rankPanel, rankSweep };
  /* the old bridge's closePanel is kept, but this one closes every layer */
  try {
    if (window.__wyld && window.__wyld.w510) window.__wyld.w510.closePanel = closeAll;
  } catch {}
  return true;
}

export default { boot, bout, low, closeAll, rankPanel };
