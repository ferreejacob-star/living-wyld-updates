/* Build 459 — the writes, from the outside.

   The eight events all put words on the screen: a rest overlay, a feed prompt, a
   catch line, a fight result, a promise, a story choice, a line spoken by a
   person. Rather than rewrite the minified game, this file watches the words the
   game already writes and turns each one into one memory write, through the
   hooks from 458 — same six-metre rule, same per-scene guard, same cap.

   Nothing polls. A MutationObserver fires only when the game changes the text,
   which is the moment the event happens. */

import { createHooks458 } from "./memory-hooks-458.js?v=508";

/* the words the game already shows, and the memory each one means */
export const SIGNS_459 = Object.freeze([
  { kind: "rest", re: /\brest(ed|s)?\b|\bslept\b|\bwake(s|d)? (up|refreshed)\b/i, detail: "Rested at my fire" },
  { kind: "food", re: /\b(fed|feed|gives?|gave|handed)\b[^.]{0,40}\b(food|meat|meal|berry|fish)\b/i, detail: "Brought me food from your own pack" },
  { kind: "fed-by-hand", re: /\bby hand\b|\bhand[- ]fed\b/i, detail: "Fed your kin by hand, patiently" },
  { kind: "catch", re: /\b(caught|landed|reeled in|hooked)\b/i, detail: "Brought me a fish you caught yourself" },
  { kind: "fight-won", re: /\b(you win|victory|won the (fight|bout|ring)|the ring is yours)\b/i, detail: "Won a fight I was watching" },
  { kind: "fight-lost", re: /\b(you lose|defeat|beaten|knocked out)\b/i, detail: "Lost a fight and came back anyway" },
  { kind: "promise", re: /\b(i promise|promised|you have my word|i will keep)\b/i, detail: "Promised me something and kept it" },
  { kind: "choice", re: /\b(you chose|your choice|you decided|that is your answer)\b/i, detail: "Made a choice here that I still think about" },
]);

/* which memory, if any, a piece of text means */
export function kindFor459(text) {
  const t = String(text || "");
  if (!t) return null;
  for (const s of SIGNS_459) if (s.re.test(t)) return s;
  return null;
}

/* watch the words the game writes, and write one memory per event */
export function observe459(opts) {
  const o = opts || {};
  const doc = o.doc || (typeof document !== "undefined" ? document : null);
  const hooks = o.hooks || (typeof window !== "undefined" ? window.__WYLD_MEMORY458 : null);
  if (!doc || !hooks) return null;
  const nodes = o.nodes || ["wyldLine", "panelBody", "toast"]
    .map((id) => doc.getElementById(id))
    .filter(Boolean);
  if (!nodes.length) return null;
  const seen = new Set();
  let writes = 0;
  const onText = (text) => {
    const sign = (typeof window !== "undefined" && window.__WYLD_KIND460) || kindFor459;
    const hit = sign(text);
    if (!hit) return;
    const key = hooks.stats.writes + "|" + hit.kind + "|" + text.slice(0, 40);
    if (seen.has(key)) return;
    seen.add(key);
    if (seen.size > 200) seen.clear();
    const wrote = hooks.event(hit.kind, hit.detail, o.where ? o.where() : undefined);
    if (wrote) writes++;
  };
  const obs = new MutationObserver((list) => {
    for (const m of list) {
      const el = m.target && (m.target.nodeType === 1 ? m.target : m.target.parentElement);
      if (el) onText(el.textContent || "");
    }
  });
  for (const n of nodes) obs.observe(n, { childList: true, characterData: true, subtree: true });
  return {
    stop: () => obs.disconnect(),
    get writes() {
      return writes;
    },
    onText,
    nodes: nodes.length,
  };
}

/* boot: wait for the hooks and the page, then watch */
export function boot459(opts) {
  const o = opts || {};
  const w = o.win || (typeof window !== "undefined" ? window : null);
  const d = o.doc || (typeof document !== "undefined" ? document : null);
  if (!w || !d) return null;
  let tries = 0;
  let watcher = null;
  const look = () => {
    tries++;
    if (w.__WYLD_MEMORY458) {
      watcher = observe459({ doc: d, hooks: w.__WYLD_MEMORY458, where: o.where });
      if (watcher) w.__WYLD_OBSERVE459 = watcher;
      return true;
    }
    if (tries > 60) return true;
    return false;
  };
  if (look()) return watcher;
  const id = setInterval(() => {
    if (look()) clearInterval(id);
  }, 500);
  if (id && typeof id.unref === "function") id.unref();
  return null;
}

try {
  if (typeof window !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => boot459(), { once: true });
    else boot459();
  }
} catch {}

export default { SIGNS_459, kindFor459, observe459, boot459 };
