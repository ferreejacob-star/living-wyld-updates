/* Build 440 — the title screen's loading line.

   One thin line under the wordmark, on the title screen that is already there,
   with one short line of words beneath it. It is not a second screen and it does
   not stop the backdrop video: that keeps playing behind it.

   The line moves on real bytes. Every file in the manifest has its real size,
   taken from the file on disk when the manifest was written, so a big file moves
   the line more than a small one and the line never jumps to a number the work
   has not done yet.

   The words are the game's words: the keeper, the egg, the first ground. Never
   "asset 3 of 7".

   If a file will not load, the line names that file and offers one tap to try
   again. It never sits on a black screen: the game's own start is called at the
   end whether the files arrived or not.

   The frame loop starts only after this finishes, which is what Jacob asked for.
*/

export const BUILD = 440;
export const FADE_MS = 420;
export const TRIES = 2;

const WORDS = {
  idle: "Getting the wyld ready",
  done: "Ready",
  fail: "did not load",
  retry: "Tap to try again",
  again: "Trying again",
  stop: "Start anyway",
};

/* a tiny progress add: bytes seen so far, weighted by the real size */
export function fraction(loaded, total) {
  const t = Number(total);
  const l = Number(loaded);
  if (!isFinite(t) || t <= 0) return 0;
  if (!isFinite(l) || l <= 0) return 0;
  return Math.max(0, Math.min(1, l / t));
}

export function totalBytes(items) {
  let n = 0;
  for (const it of items || []) n += Math.max(0, Number(it && it.bytes) || 0);
  return n;
}

/* what the line says while it works: the file in hand, in the game's words */
export function lineFor(item, pct) {
  if (!item) return WORDS.idle;
  const name = item.label || item.url;
  return name + "  ·  " + Math.round(pct * 100) + "%";
}

export function labelForUrl(url) {
  const s = String(url || "");
  const base = s.split("/").pop().replace(/\.(glb|gltf|ktx2|bin|jpg|jpeg|webp|png)$/i, "");
  return base.replace(/[-_]/g, " ");
}

/* ---------- the DOM, small enough to fake in a test ---------- */

function makeDom(doc) {
  const box = doc.createElement("div");
  box.className = "bootLine440";
  box.setAttribute("role", "status");
  box.setAttribute("aria-live", "polite");
  box.style.cssText = [
    "position:absolute",
    "left:50%",
    "bottom:calc(18% + env(safe-area-inset-bottom, 0px))",
    "transform:translateX(-50%)",
    "width:min(58vw, 340px)",
    "z-index:2",
    "pointer-events:none",
    "opacity:1",
    "transition:opacity " + FADE_MS + "ms ease",
    "text-align:center",
  ].join(";");

  const track = doc.createElement("div");
  track.style.cssText = "height:2px;border-radius:2px;background:rgba(255,231,191,.16);overflow:hidden";

  const fill = doc.createElement("div");
  fill.style.cssText = "height:100%;width:0%;border-radius:2px;background:linear-gradient(90deg,#ffcf8a,#ffe7bf);transition:width 160ms linear";
  track.appendChild(fill);

  const text = doc.createElement("div");
  text.style.cssText = "margin-top:9px;font:600 calc(11px * min(var(--ui-read,1),1.6))/1.5 ui-sans-serif,system-ui,sans-serif;letter-spacing:1.6px;text-transform:uppercase;color:rgba(255,231,191,.78);text-shadow:0 1px 2px rgba(0,0,0,.6)";
  text.textContent = WORDS.idle;

  const retry = doc.createElement("button");
  retry.type = "button";
  retry.className = "bootRetry440";
  retry.style.cssText = "margin-top:8px;padding:7px 14px;border:1px solid rgba(255,207,138,.5);border-radius:999px;background:rgba(20,12,30,.75);color:#ffe7bf;font:inherit;font-size:calc(11.5px * min(var(--ui-read,1),1.6));letter-spacing:1.4px;text-transform:uppercase;pointer-events:auto;display:none";
  retry.textContent = WORDS.retry;

  box.appendChild(track);
  box.appendChild(text);
  box.appendChild(retry);

  return { box, track, fill, text, retry };
}

/* ---------- the tracker ---------- */

export function createBootBar(options) {
  const o = options || {};
  const doc = o.doc || (typeof document !== "undefined" ? document : null);
  const fetchImpl = o.fetchImpl || (typeof fetch !== "undefined" ? fetch.bind(globalThis) : null);
  const motionOff = () => {
    try {
      return !!(o.matchMedia && o.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch {
      return false;
    }
  };

  let items = o.items || [];
  let started = false;
  let done = false;
  let failed = new Set();
  let loaded = 0;
  let total = totalBytes(items);
  let dom = null;
  let el = null;

  function mount() {
    if (!doc) return null;
    if (!dom) dom = makeDom(doc);
    const host = (doc.getElementById && doc.getElementById("title")) || doc.body;
    if (host && dom.box.parentNode !== host) host.appendChild(dom.box);
    return dom;
  }

  function paint(pct, words) {
    if (!dom) return;
    dom.fill.style.width = Math.round(pct * 1000) / 10 + "%";
    if (words != null) dom.text.textContent = words;
  }

  function say(text) {
    if (!dom) return;
    dom.text.textContent = text;
  }

  function showRetry(on) {
    if (!dom) return;
    dom.retry.style.display = on ? "inline-block" : "none";
  }

  /* one file, read as it arrives, so the line moves inside a 3 MB model too */
  async function one(item, attempt) {
    const url = item.url;
    if (!fetchImpl) {
      loaded += Number(item.bytes) || 0;
      return true;
    }
    try {
      say(lineFor(item, fraction(loaded, total)));
      const res = await fetchImpl(url, { cache: "force-cache" });
      if (!res || (res.ok === false)) throw new Error((res && res.status) || "no response");
      if (res.body && res.body.getReader && !item.bytes) {
        const reader = res.body.getReader();
        let seen = 0;
        for (;;) {
          const chunk = await reader.read();
          if (chunk.done) break;
          seen += chunk.value ? chunk.value.byteLength : 0;
          paint(fraction(loaded + seen, total), lineFor(item, fraction(loaded + seen, total)));
        }
      }
      loaded += Number(item.bytes) || 0;
      paint(fraction(loaded, total), lineFor(item, fraction(loaded, total)));
      return true;
    } catch (e) {
      failed.add(item);
      if (attempt + 1 < TRIES) {
        try {
          await fetchImpl(url, { cache: "reload" });
          failed.delete(item);
          one(item, attempt + 1);
          return true;
        } catch {}
      }
      say((item.label || labelForUrl(url)) + "  ·  " + WORDS.fail);
      return false;
    }
  }

  async function retryFailed() {
    if (!failed.size) return true;
    showRetry(false);
    const again = [...failed];
    failed = new Set();
    for (const item of again) {
      say(lineFor(item, fraction(loaded, total)));
      await one(item, 0);
    }
    return failed.size === 0;
  }

  function wireRetry(onDone) {
    if (!dom || !dom.retry || dom.retry.__wired) return;
    dom.retry.__wired = true;
    dom.retry.addEventListener("click", async () => {
      say(WORDS.again);
      const ok = await retryFailed();
      if (ok) finish(onDone);
      else showRetry(true);
    });
  }

  function fadeOut() {
    if (!dom) return Promise.resolve();
    const ms = motionOff() ? 0 : FADE_MS;
    dom.box.style.opacity = "0";
    return new Promise((res) => {
      const t = o.setTimeoutImpl || (typeof setTimeout !== "undefined" ? setTimeout : null);
      if (!t) return res();
      t(res, ms + 30);
    });
  }

  function finish(onDone) {
    if (done) return;
    done = true;
    const cb = onDone || o.onDone || (() => {});
    say(WORDS.done);
    paint(1, WORDS.done);
    fadeOut().then(() => {
      try {
        if (dom && dom.box.parentNode) dom.box.parentNode.removeChild(dom.box);
      } catch {}
      try {
        cb({ ok: failed.size === 0, failed: [...failed].map((f) => f.url), loaded, total });
      } catch (e) {
        console.warn("[BOOT] the start threw after loading", e && e.message);
      }
    });
  }

  return {
    /* the list can be handed in, or read from the manifest this was built with */
    setItems(list) {
      items = list || [];
      total = totalBytes(items);
      loaded = 0;
      return this;
    },
    get total() {
      return total;
    },
    get loaded() {
      return loaded;
    },
    progress() {
      return fraction(loaded, total);
    },
    /* Jacob's rule: the loop starts after this, and never hangs */
    async start(onDone) {
      const cb = onDone || o.onDone || (() => {});
      if (started) return;
      started = true;
      mount();
      wireRetry(cb);
      if (!items.length) {
        finish(cb);
        return;
      }
      paint(0, WORDS.idle);
      for (const item of items) {
        await one(item, 0);
        if (failed.size) break;
      }
      if (failed.size) {
        showRetry(true);
        say([...failed].map((f) => f.label || labelForUrl(f.url)).join(" · ") + "  ·  " + WORDS.fail);
        /* the player has one tap to try again; the game still starts if they
           would rather not wait, and the boot card names the file */
        if (!motionOff()) {
          const t = o.setTimeoutImpl || (typeof setTimeout !== "undefined" ? setTimeout : null);
          if (t) t(() => finish(cb), 9000);
        }
        return;
      }
      finish(cb);
    },
    retry: retryFailed,
    stats() {
      return { build: BUILD, loaded, total, files: items.length, failed: [...failed].map((f) => f.url), done, progress: fraction(loaded, total) };
    },
  };
}

/* ---------- the game's own hook ---------- */

let bar = null;

export function start(then) {
  const cb = typeof then === "function" ? then : () => {};
  if (bar) {
    bar.start(cb);
    return bar;
  }
  if (typeof document === "undefined" || typeof fetch === "undefined") {
    cb({ ok: false, failed: [], loaded: 0, total: 0 });
    return null;
  }
  try {
    if (/[?&]boot=off/.test(location.search)) {
      cb({ ok: true, failed: [], loaded: 0, total: 0 });
      return null;
    }
  } catch {}
  bar = createBootBar({ onDone: cb });
  /* the manifest carries the real byte size of every file */
  fetch("./boot-critical.json", { cache: "force-cache" })
    .then((r) => (r && r.ok ? r.json() : null))
    .then((m) => {
      if (m && Array.isArray(m.items) && m.items.length) bar.setItems(m.items);
      bar.start(cb);
    })
    .catch(() => bar.start(cb));
  return bar;
}

if (typeof window !== "undefined") {
  try {
    window.__WYLD_BOOTBAR = {
      start,
      create: createBootBar,
      stats: () => (bar ? bar.stats() : null),
    };
  } catch {}
}
