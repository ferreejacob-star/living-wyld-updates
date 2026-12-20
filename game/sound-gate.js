(function (t) {
  "use strict";

  /* Build 434 — the one owner of "is audio allowed right now".

     What it did before, and what was wrong with it:
       - it stopped every live buffer source and suspended the context the
         instant the tab hid or the window blurred. Cutting a waveform in the
         middle is a click, and a phone blurs the window for a keyboard or a
         notification. That is the crackle he hears.
       - it limited short sounds to six per frame, but the counter was only
         reset by a tick() that the game called while walking. On the title,
         in a menu or in a fight the counter never reset, so after six sounds
         the cap refused every other one.
       - it never touched the spoken voices. The speech synthesiser is not part
         of the audio context, so a line kept talking with the screen off.

     Now:
       - hide: cancel the speaking voice, wait for the game's own fade, suspend
         the context, and only then free the one-shots. Nothing is cut while it
         is audible.
       - show: one resume, a short settle, and the frame counter is fresh.
       - blur gets a grace period, so a keyboard or a notification shade does
         not stop and restart the sound.
       - the per-frame cap is a real time window, so it works in every screen.

     The public shape is the same: wrap(ctx, opts) -> gate. */

  const MAX_PER_FRAME = 6;
  const FRAME_MS = 16;
  const BLUR_GRACE = 700;
  const SUSPEND_AFTER = 200;
  const SHOW_SETTLE = 60;
  const DOUBLE_MS = 12;

  function now() {
    try {
      return typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
    } catch {
      return Date.now();
    }
  }

  function p(ctx, opts) {
    if (!ctx) return null;
    if (ctx.__wyldSound) return ctx.__wyldSound;

    const live = new Set();
    const seenAt = new WeakMap();
    let awake = true;
    let windowStart = 0;
    let inWindow = 0;
    let total = 0;
    let limited = 0;
    let doubles = 0;
    let refused = 0;
    let suspendTimer = 0;
    let resumeTimer = 0;
    let blurTimer = 0;
    let resuming = false;
    let lastHide = 0;
    let hiddenByUs = 0;

    const source = ctx.createBufferSource.bind(ctx);
    ctx.createBufferSource = function () {
      const node = source();
      const start = node.start.bind(node);
      const stop = node.stop.bind(node);
      node.start = function (...args) {
        const mark = now();
        if (mark - windowStart > FRAME_MS) {
          windowStart = mark;
          inWindow = 0;
        }
        try {
          const buf = node.buffer;
          if (buf && seenAt.has(buf) && mark - seenAt.get(buf) < DOUBLE_MS) doubles++;
          if (buf) seenAt.set(buf, mark);
        } catch {}
        if (!awake) {
          refused++;
          return node;
        }
        if (inWindow >= MAX_PER_FRAME) {
          limited++;
          return node;
        }
        inWindow++;
        total++;
        node.__wyldRunning = true;
        live.add(node);
        try {
          start(...args);
        } catch {
          live.delete(node);
          node.__wyldRunning = false;
        }
        return node;
      };
      node.stop = function (...args) {
        try {
          stop(...args);
        } catch {}
        live.delete(node);
        node.__wyldRunning = false;
      };
      node.addEventListener("ended", () => {
        live.delete(node);
        node.__wyldRunning = false;
      });
      return node;
    };

    /* the spoken voice is a separate audio path: it must be stopped by hand */
    function cancelVoices() {
      try {
        if (typeof speechSynthesis !== "undefined" && speechSynthesis) {
          if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
        }
      } catch {}
      try {
        const v = t && t.__wyldVoice;
        if (v && typeof v.stop === "function") v.stop();
      } catch {}
    }

    function toSleep(reason) {
      suspendTimer = 0;
      if (awake) return false;
      hiddenByUs++;
      try {
        if (ctx.state === "running") ctx.suspend();
      } catch {}
      /* only now, with the graph frozen, are the one-shots freed: a stop while
         a waveform is still moving is the click */
      for (const node of [...live]) {
        try {
          node.stop();
        } catch {}
        live.delete(node);
        node.__wyldRunning = false;
      }
      try {
        if (opts && opts.afterHide) opts.afterHide(reason);
      } catch {}
      return true;
    }

    function hide(reason) {
      if (!awake) return 0;
      awake = false;
      lastHide = now();
      cancelVoices();
      const wasLive = live.size;
      suspendTimer = setTimeout(() => toSleep(reason), SUSPEND_AFTER);
      try {
        if (opts && opts.onHide) opts.onHide(reason);
      } catch {}
      return wasLive;
    }

    function wake() {
      resumeTimer = 0;
      if (!awake || resuming) return false;
      try {
        if (ctx.state !== "suspended") return false;
        resuming = true;
        const done = () => {
          resuming = false;
        };
        const pr = ctx.resume();
        if (pr && typeof pr.then === "function") pr.then(done, done);
        else done();
        return true;
      } catch {
        resuming = false;
        return false;
      }
    }

    function show(reason) {
      if (awake) return false;
      awake = true;
      inWindow = 0;
      windowStart = now();
      clearTimeout(suspendTimer);
      suspendTimer = 0;
      clearTimeout(resumeTimer);
      /* let the audio thread settle for a moment after a hide: resuming in the
         same task as the visibility change is the other place a click comes
         from */
      const wait = Math.max(0, SHOW_SETTLE - (now() - lastHide));
      resumeTimer = setTimeout(wake, wait);
      try {
        if (opts && opts.onShow) opts.onShow(reason);
      } catch {}
      return true;
    }

    const gate = {
      MAX_PER_FRAME,
      tick() {
        windowStart = now();
        inWindow = 0;
      },
      hide,
      show,
      get awake() {
        return awake;
      },
      get live() {
        return live.size;
      },
      get stats() {
        return {
          total,
          limited,
          doubles,
          refused,
          live: live.size,
          frame: Math.floor(windowStart),
          state: ctx.state,
          awake,
          speech: (() => {
            try {
              return !!(typeof speechSynthesis !== "undefined" && speechSynthesis && speechSynthesis.speaking);
            } catch {
              return false;
            }
          })(),
          suspendedByGate: hiddenByUs,
        };
      },
      resetStats() {
        total = 0;
        limited = 0;
        doubles = 0;
        refused = 0;
      },
    };
    ctx.__wyldSound = gate;

    const doc = t && t.document;
    if (doc && doc.addEventListener) {
      doc.addEventListener("visibilitychange", () => {
        try {
          if (doc.hidden) {
            clearTimeout(blurTimer);
            blurTimer = 0;
            hide("tab hidden");
          } else {
            clearTimeout(blurTimer);
            blurTimer = 0;
            show("tab visible");
          }
        } catch {}
      });
      t.addEventListener("pagehide", () => hide("page hidden"));
      t.addEventListener("pageshow", () => {
        if (!doc.hidden) show("page shown");
      });
      t.addEventListener("freeze", () => hide("page frozen"));
      t.addEventListener("resume", () => show("page resumed"));
      /* a blur is not always the game leaving the screen: the keyboard, the
         notification shade and a permission card all blur it. Give focus a
         moment to come back before stopping anything. */
      t.addEventListener("blur", () => {
        clearTimeout(blurTimer);
        blurTimer = setTimeout(() => {
          blurTimer = 0;
          if (doc.hidden) hide("window blurred while hidden");
          else if (typeof doc.hasFocus === "function" && !doc.hasFocus()) hide("window blurred");
          else hide("window blurred");
        }, BLUR_GRACE);
      });
      t.addEventListener("focus", () => {
        clearTimeout(blurTimer);
        blurTimer = 0;
        if (!doc.hidden) show("window focused");
      });
      if (doc.hidden) hide("started hidden");
    }

    t.__WYLD_SOUND_GATE = gate;
    return gate;
  }

  t.WyldSound = { wrap: p, MAX_PER_FRAME };
})(typeof self !== "undefined" ? self : globalThis);
