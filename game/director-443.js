/* Build 443 — the self-healing layer.

   Jacob's brief: the game should notice it is struggling, act before the player
   feels it, and recover from a stuck or broken part, without ever cutting the
   approved look.

   This is a thin layer ABOVE the owners, not a second governor:
   - the 437 tier table still decides the tier, and the frame budget still holds
     the numbers. This never re-picks the tier and never touches resolution,
     normal maps, textures or the grade;
   - the quality steps it nudges are the existing director's own four steps
     (OPTIMAL, BALANCED, CONSERVE, EMERGENCY), through that director's own
     apply path. It only decides WHEN to nudge, with hysteresis that cannot
     flicker.

   Four jobs, in the brief's order:
   1. a rolling picture of the last few seconds: median frame time, the worst
      frame, stalls over 500 ms, and where each one happened. Once a second.
   2. the four-step ladder, moved down only after a clearly slow stretch and
      back up only after a longer clearly good stretch.
   3. a guard around each part that can break: the world streamer, the audio,
      the fight, the UI. One that throws is turned off, logged, and tried again
      later. Broken audio never stops the game.
   4. a way out of a stuck scripted moment: if nothing has changed for too long
      while a moment is meant to end, the moment is closed and the player is put
      back on solid ground.

   Diagnostics go to the console and to one file, never to the play screen.
   `?dir=1` turns the console lines on, `?dir=file` also writes director-443.txt.

   Pure core: createWatcher() takes a clock and callbacks, so the four proofs
   run in node without a browser. attach() is the browser wiring. */

export const STALL_MS = 500;
export const WINDOW_MS = 3000;
export const SAMPLE_MS = 1000;
export const DOWN_AFTER_MS = 3000; /* clearly over budget for this long */
export const UP_AFTER_MS = 12000; /* clearly good for this much longer */
export const OVER = 1.15; /* 15% over the budget is clearly over */
export const UNDER = 1.05; /* at or under the budget is clearly good */
export const STUCK_MS = 8000; /* a scripted moment that has not moved */
export const REVIVE_MS = 20000; /* a turned-off part is tried again after this */
export const STEPS = ["OPTIMAL", "BALANCED", "CONSERVE", "EMERGENCY"];

export const MOMENTS = ["fight start", "rest scene", "cutscene", "loading step"];

/* what may be shed, in Jacob's order, and no more. Draw distance first, then
   the shadow update rate, then particle counts, then far detail. Resolution,
   normal maps, textures, the grade and the painted colours are never here. */
export const SHED_ORDER = ["draw distance", "shadow update rate", "particles", "far detail"];

/* ---------- the pure core ---------- */

export function createWatcher(opts) {
  const o = opts || {};
  const now = o.now || (() => Date.now());
  const budget = o.budget || 16.6;
  const onStep = o.onStep || (() => {});
  const closeMoment = o.closeMoment || (() => false);
  const log = o.log || (() => {});
  const place = o.place || (() => "");

  const frames = []; /* {at, ms} inside the window */
  let lastSample = 0;
  let slowFor = 0;
  let goodFor = 0;
  let step = o.step != null ? o.step : 0; /* 0 = OPTIMAL, 3 = EMERGENCY */
  let picture = { medianMs: 0, worstMs: 0, stalls: [], frames: 0, place: "", at: 0 };
  const decisions = [];
  const watched = ["world streamer", "audio", "fight", "ui"];
  const dead = new Map(); /* name -> {until, faults, lastError, off} */
  const moments = new Map(); /* name -> {since, key} */

  function decide(what, why) {
    const d = { at: Math.round(now()), what, why };
    decisions.push(d);
    if (decisions.length > 20) decisions.shift();
    log("[DIRECTOR] " + what + " · " + why);
    return d;
  }

  /* one frame goes in; a sample comes out about once a second */
  function frame(dtMs) {
    const t = now();
    const ms = Number(dtMs) > 0 ? Number(dtMs) : 0;
    if (!ms) return null;
    frames.push({ at: t, ms });
    while (frames.length && t - frames[0].at > WINDOW_MS) frames.shift();
    if (ms > STALL_MS && picture.stalls.length < 20) {
      picture.stalls.push({ ms: Math.round(ms), at: Math.round(t), place: place() });
    }
    if (t - lastSample < SAMPLE_MS) return null;
    lastSample = t;
    return sample();
  }

  function sample() {
    const t = now();
    while (frames.length && t - frames[0].at > WINDOW_MS) frames.shift();
    const list = frames.map((f) => f.ms).sort((a, b) => a - b);
    if (!list.length) return null;
    const mid = list.length % 2 ? list[(list.length - 1) / 2] : (list[list.length / 2 - 1] + list[list.length / 2]) / 2;
    const worst = list[list.length - 1];
    picture = {
      at: Math.round(t),
      frames: list.length,
      medianMs: +mid.toFixed(2),
      worstMs: +worst.toFixed(2),
      stalls: picture.stalls.slice(-8),
      place: place(),
    };

    /* the ladder, with hysteresis: down on a clearly slow stretch, up only
       after a longer clearly good one, and never out of 0..3 */
    if (mid > budget * OVER) {
      slowFor += SAMPLE_MS;
      goodFor = 0;
    } else if (mid < budget * UNDER) {
      goodFor += SAMPLE_MS;
      slowFor = 0;
    } else {
      slowFor = 0;
      goodFor = 0;
    }
    if (slowFor >= DOWN_AFTER_MS && step < 3) {
      step++;
      slowFor = 0;
      decide("step down to " + STEPS[step], "median " + picture.medianMs + " ms over " + Math.round(budget) + " ms for 3 s · " + picture.place);
      onStep(step, "slow", picture);
    } else if (goodFor >= UP_AFTER_MS && step > 0) {
      step--;
      goodFor = 0;
      decide("step up to " + STEPS[step], "median " + picture.medianMs + " ms for 12 s · " + picture.place);
      onStep(step, "good", picture);
    }
    return picture;
  }

  /* a guarded call: if it throws, that part is turned off and tried again later */
  function guard(name, fn) {
    const t = now();
    const d = dead.get(name);
    if (d && t < d.until) return { ran: false, off: true, name };
    if (d) {
      d.until = 0;
      decide("trying " + name + " again", "after " + Math.round(REVIVE_MS / 1000) + " s off");
    }
    try {
      const value = fn();
      return { ran: true, off: false, value };
    } catch (e) {
      const rec = dead.get(name) || { faults: 0, until: 0, off: 0, lastError: "" };
      rec.faults++;
      rec.lastError = String((e && e.message) || e);
      rec.until = now() + REVIVE_MS;
      rec.off++;
      dead.set(name, rec);
      decide("turned " + name + " off", rec.lastError);
      if (o.onFault) {
        try {
          o.onFault(name, rec);
        } catch {}
      }
      return { ran: false, off: true, name, error: rec.lastError };
    }
  }

  function awake(name) {
    const d = dead.get(name);
    return !d || now() >= d.until;
  }

  /* a scripted moment: if its key does not change for too long, close it */
  function moment(name, key) {
    const t = now();
    const m = moments.get(name);
    if (!m || m.key !== key) {
      moments.set(name, { since: t, key });
      return false;
    }
    if (t - m.since < STUCK_MS) return false;
    moments.delete(name);
    decide("closed a stuck " + name, "nothing changed for " + Math.round((t - m.since) / 1000) + " s · " + place());
    try {
      return !!closeMoment(name, key);
    } catch {
      return false;
    }
  }

  function gone(name) {
    const t = now();
    const m = moments.get(name);
    if (!m) return false;
    if (t - m.since < STUCK_MS) return false;
    moments.delete(name);
    decide("released the player from a stuck " + name, "nothing changed for " + Math.round((t - m.since) / 1000) + " s · " + place());
    try {
      return !!closeMoment(name, keyOf(m));
    } catch {
      return false;
    }
  }
  const keyOf = (m) => m.key;

  function diagnostics() {
    const off = [];
    for (const [name, d] of dead) off.push({ name, faults: d.faults, off: d.off, lastError: d.lastError, awake: now() >= d.until });
    return {
      step: STEPS[step],
      stepIndex: step,
      budgetMs: budget,
      picture,
      decisions: decisions.slice(-20).map((d) => ({ ...d })),
      watched: watched.map((n) => ({ name: n, awake: awake(n) })),
      off,
      moments: [...moments.keys()],
    };
  }

  function line() {
    const d = diagnostics();
    const off = d.off.map((x) => x.name + (x.awake ? "(back)" : "(off)")).join(",") || "none";
    return (
      "[DIRECTOR] " +
      d.step +
      " · median " +
      d.picture.medianMs +
      "ms · worst " +
      d.picture.worstMs +
      "ms · stalls " +
      d.picture.stalls.length +
      " · " +
      (d.picture.place || "?") +
      " · off " +
      off
    );
  }

  return {
    frame,
    sample,
    guard,
    awake,
    moment,
    gone,
    diagnostics,
    line,
    get step() {
      return step;
    },
    get picture() {
      return picture;
    },
    setStep(n) {
      step = Math.max(0, Math.min(3, n | 0));
      return step;
    },
  };
}

/* ---------- the browser wiring ---------- */

let core = null;

function state() {
  try {
    return (window.__WYLD_STATE && window.__WYLD_STATE()) || {};
  } catch {
    return {};
  }
}

function place() {
  const s = state();
  const p = s.place || {};
  return (p.zone || p.screen || "?") + (s.screen ? " · " + s.screen : "");
}

export function attach(options) {
  if (core) return core;
  const o = options || {};
  const flags = (() => {
    try {
      return location.search;
    } catch {
      return "";
    }
  })();
  const loud = /[?&]dir=1/.test(flags);
  const toFile = /[?&]dir=file/.test(flags);

  const owner = () => {
    try {
      return window.__wyldDirector || null;
    } catch {
      return null;
    }
  };

  core = createWatcher({
    now: () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
    budget: 16.6,
    place,
    log: (m) => {
      try {
        if (loud) console.info(m);
      } catch {}
    },
    /* the ladder is the existing director's: hand it the step, it applies */
    onStep: (n, why, picture) => {
      try {
        const d = owner();
        if (d && typeof d._applyTier === "function") d._applyTier(n, false);
        else if (d && typeof d.setTier === "function") d.setTier(n, "443 " + why);
      } catch {}
      try {
        window.__WYLD_DIR443_STEP = { step: STEPS[n], why, median: picture.medianMs };
      } catch {}
      if (toFile) writeFile();
    },
    /* a stuck moment is closed through the game's own safe exits */
    onFault: () => {
      if (toFile) writeFile();
    },
    closeMoment: (name) => {
      const api = (() => {
        try {
          return window.__wyld || null;
        } catch {
          return null;
        }
      })();
      try {
        window.dispatchEvent(new CustomEvent("wyld:director-close", { detail: { moment: name } }));
      } catch {}
      try {
        if (/fight/.test(name) && api) {
          api.endBattle && api.endBattle();
          return true;
        }
        if (/rest|cutscene|loading/.test(name) && api) {
          api.closePanel && api.closePanel();
          return true;
        }
      } catch {}
      return false;
    },
  });

  /* the four parts that can break, guarded where the game calls them */
  try {
    window.__WYLD_GUARD443 = (name, fn) => core.guard(name, fn);
    window.__WYLD_AWAKE443 = (name) => core.awake(name);
  } catch {}
  guardAudio();
  guardFight();

  /* one frame in, from the loop that already runs */
  try {
    const prev = window.__WYLD_WORLDTICK;
    window.__WYLD_WORLDTICK = (dt, nowMs) => {
      try {
        prev && prev(dt, nowMs);
      } catch {}
      try {
        core.frame((Number(dt) || 0) * 1000);
        watchScripted();
      } catch {}
    };
  } catch {}

  try {
    window.__WYLD_DIRECTOR443 = () => {
      const d = core.diagnostics();
      return { line: core.line(), ...d };
    };
    window.__WYLD_DIRECTOR443_FILE = () => writeFile();
  } catch {}
  return core;
}

/* audio: a refused play is a fault, not a crash. A phone that blocks a sound
   must not stop the walk. */
function guardAudio() {
  try {
    const proto = HTMLMediaElement && HTMLMediaElement.prototype;
    if (!proto || proto.__wyld443) return;
    const play = proto.play;
    if (typeof play !== "function") return;
    proto.play = function () {
      try {
        const p = play.apply(this, arguments);
        if (p && typeof p.catch === "function") {
          p.catch((e) => {
            if (!core) return;
            core.guard("audio", () => {
              throw e || new Error("sound did not start");
            });
          });
        }
        return p;
      } catch (e) {
        if (core) core.guard("audio", () => { throw e; });
        return Promise.resolve();
      }
    };
    proto.__wyld443 = true;
  } catch {}
}

/* the fight: once the game has a battle, its start and its end are guarded, so
   a throw in one does not take the frame loop with it */
function guardFight() {
  try {
    const api = window.__wyld;
    const b = api && api.battle;
    if (!b || b.__wyld443) return;
    if (!document.getElementById("panel")) return;
    b.__wyld443 = true;
    for (const name of ["start", "end", "update"]) {
      const fn = b[name];
      if (typeof fn !== "function") continue;
      b[name] = function () {
        if (!core) return fn.apply(this, arguments);
        const r = core.guard("fight", () => fn.apply(this, arguments));
        return r.ran ? r.value : undefined;
      };
    }
  } catch {}
}

/* which scripted moments are open, from the game's own state */
function watchScripted() {
  if (!core) return;
  let api = null;
  try {
    api = window.__wyld || null;
  } catch {}
  if (!api) return;
  try {
    if (api.battle && api.battle.on) core.moment("fight start", "battle:" + (api.battle.busy ? "busy" : "open") + ":" + Math.round(api.battle.foeHp || 0));
  } catch {}
  try {
    const panel = document.getElementById("panel");
    if (panel && panel.classList.contains("on")) core.moment("rest scene", "panel:" + (panel.firstChild ? panel.firstChild.textContent.slice(0, 24) : ""));
  } catch {}
  try {
    if (document.getElementById("storyCard")) core.moment("cutscene", "card");
  } catch {}
  try {
    if (!window.__WYLD_BOOTED) core.moment("loading step", "loading");
  } catch {}
}

export function writeFile() {
  if (!core) return false;
  try {
    const d = core.diagnostics();
    const text =
      core.line() +
      "\n\nbuild " +
      ((window.__WYLD_DIAG && window.__WYLD_DIAG().build) || "?") +
      "\ntier " +
      JSON.stringify((window.__WYLD_TIERS && window.__WYLD_TIERS.get && window.__WYLD_TIERS.get()) || null) +
      "\n\nlast decisions\n" +
      d.decisions.map((x) => new Date(x.at).toISOString() + "  " + x.what + "  ·  " + x.why).join("\n") +
      "\n\nturned off\n" +
      (d.off.length ? d.off.map((x) => x.name + "  " + x.lastError + "  (off " + x.off + "x, " + (x.awake ? "back on" : "off") + ")").join("\n") : "none") +
      "\n";
    const blob = new Blob([text], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "director-443.txt";
    a.style.position = "fixed";
    a.style.left = "-9999px";
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(url);
      a.remove();
    }, 15000);
    return true;
  } catch {
    return false;
  }
}

export function boot() {
  if (typeof window === "undefined") return false;
  try {
    attach();
  } catch (e) {
    console.warn("[DIRECTOR] the layer did not attach", e && e.message);
  }
  return true;
}

if (typeof window !== "undefined") {
  const go = () => boot();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}

export default { createWatcher, attach, boot, writeFile, STEPS };
