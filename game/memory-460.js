/* Build 460 — the last gap, safer signs, and a way to look.

   Three things, all outside the minified game:

   1. walk-past: the talk prompt is a button the game shows and hides. When it
      appears and then goes away without a click, that is a walk-past. The button
      carries no name, so the person comes from a provider; with no person there
      is no write, never a guess.
   2. signs that need both a verb and its context, plus a table of real game
      lines that must never write.
   3. one console call that prints a person's memories in plain order, and a
      recall that mostly takes the newest memory but sometimes an older one. */

import { createHooks458 } from "./memory-hooks-458.js?v=508";
import { CAP_457, KINDS_457 } from "./memory-457.js?v=508";

/* ---------- 1. the signs, tightened ----------
   Each sign needs a verb AND a context word in the same line. A line with only
   one of them is ignored. */
export const SIGNS_460 = Object.freeze([
  { kind: "rest", verb: /\b(rest|rested|resting|slept|sleep|woke|wake)\b/i, ctx: /\b(fire|inn|tent|ranch|bed|night|energy|refreshed|restored)\b/i, detail: "Rested at my fire" },
  { kind: "food", verb: /\b(gave|give|given|handed|hand|fed|feed)\b/i, ctx: /\b(meat|meal|food|berry|berries|fish|bread|stew|pack)\b/i, detail: "Brought me food from your own pack" },
  { kind: "fed-by-hand", verb: /\b(fed|feed|hand-fed)\b/i, ctx: /\b(by hand|hand-fed|patiently|gently)\b/i, detail: "Fed your kin by hand, patiently" },
  { kind: "catch", verb: /\b(caught|landed|reeled|hooked)\b/i, ctx: /\b(fish|roach|carp|pike|eel|crane|trout|catch|line|pond|river)\b/i, detail: "Brought me a fish you caught yourself" },
  { kind: "fight-won", verb: /\b(won|win|victory|beat|defeated)\b/i, ctx: /\b(fight|bout|ring|match|duel|round|opponent)\b/i, detail: "Won a fight I was watching" },
  { kind: "fight-lost", verb: /\b(lost|lose|defeat|beaten|knocked)\b/i, ctx: /\b(fight|bout|ring|match|duel|round|opponent)\b/i, detail: "Lost a fight and came back anyway" },
  { kind: "promise", verb: /\b(promise|promised|swore|sworn|word)\b/i, ctx: /\b(i|you|my|your|keep|kept|bring|return|come back)\b/i, detail: "Promised me something and kept it" },
  { kind: "choice", verb: /\b(chose|choose|chosen|decided|decision)\b/i, ctx: /\b(to|it|them|him|her|answer|path|way|side|stay|leave|go|for)\b/i, detail: "Made a choice here that I still think about" },
]);

/* real game text that must never write a memory */
export const MUST_NOT_460 = Object.freeze([
  "Beds are upstairs. The tide is downstairs.",
  "Gate is open. Gate is always open.",
  "A wrapped cut from the market. Feeds a kin and steadies its nerve.",
  "Reed rod \u00b7 tier 2 \u00b7 flex in the tip, so fewer come off. +12% landed, a little bigger.",
  "No energy left. Rest \u2014 an inn, the ranch, or a tent.",
  "Walk up to a station to drill.",
  "That save could not be read. Choose an egg to begin again.",
  "Written by hand",
  "Saved.",
  "Tier 3 \u00b7 heat-cured cane, a reel that does not seize.",
  "Choose a slot.",
  "Rest here?",
  "You have 3 kin.",
  "Press talk to speak.",
]);

/* a line writes only when a verb and its context are both there, and the line is
   not one of the lines that must never write */
export function kindFor460(text) {
  const t = String(text || "").trim();
  if (!t || t.length > 220) return null;
  for (const no of MUST_NOT_460) if (t === no || t.includes(no)) return null;
  for (const s of SIGNS_460) if (s.verb.test(t) && s.ctx.test(t)) return s;
  return null;
}

/* ---------- 2. walk-past ----------
   The prompt is #btnTalk. It shows, then hides. A click is a talk; a hide with no
   click is a walk-past. The button has no name, so the person comes from who();
   with no person, nothing is written. */
export function watchTalk460(opts) {
  const o = opts || {};
  const doc = o.doc || (typeof document !== "undefined" ? document : null);
  const hooks = o.hooks || (typeof window !== "undefined" ? window.__WYLD_MEMORY458 : null);
  if (!doc || !hooks) return null;
  const btn = doc.getElementById("btnTalk");
  if (!btn) return null;
  const who = typeof o.who === "function" ? o.who : () => "";
  const shown = () => btn.style.display !== "none" && !btn.hidden;
  let open = false;
  let talked = false;
  let writes = 0;
  let refusals = 0;
  const click = btn.onclick;
  btn.onclick = function talk460(e) {
    talked = true;
    return typeof click === "function" ? click.call(this, e) : undefined;
  };
  const check = () => {
    const now = shown();
    if (now && !open) {
      open = true;
      talked = false;
    } else if (!now && open) {
      open = false;
      if (talked) return;
      const id = String(who() || "");
      if (!id) {
        refusals++;
        return;
      }
      if (hooks.event("walk-past", "Walked past me after I said hello")) writes++;
    }
  };
  const obs = new MutationObserver(check);
  obs.observe(btn, { attributes: true, attributeFilter: ["style", "class", "hidden"] });
  check();
  return {
    stop: () => obs.disconnect(),
    check,
    get writes() {
      return writes;
    },
    get refusals() {
      return refusals;
    },
  };
}

/* ---------- 3. the console call ----------
   Prints one person's memories in plain order and nothing else. Console only. */
export function print460(hooks, who) {
  const id = String(who || "");
  const list = hooks && hooks.store && Array.isArray(hooks.store[id]) ? hooks.store[id] : [];
  if (!id) return "no name given";
  if (!list.length) return id + ": no memories";
  const lines = list.map((m, i) => i + 1 + ". " + m.k + " \u2014 " + m.d);
  return id + " (" + list.length + " of " + CAP_457 + ")\n" + lines.join("\n");
}

/* ---------- 4. a recall that is not always the newest ----------
   The newest memory takes most of the weight; the rest share what is left. */
export function pick460(list, rand) {
  const n = Array.isArray(list) ? list.length : 0;
  if (!n) return null;
  const r = (typeof rand === "function" ? rand() : Math.random()) * 100;
  /* newest first: 60, then 20, 10, 5, and the tail shares 5 */
  const weights = [];
  let left = 100;
  for (let i = 0; i < n; i++) {
    const w = i === 0 ? 60 : i === 1 ? 20 : i === 2 ? 10 : i === 3 ? 5 : 0;
    weights.push(w);
    left -= w;
  }
  if (left > 0) for (let i = 0; i < n; i++) weights[i] += left / n;
  let acc = 0;
  for (let i = 0; i < n; i++) {
    acc += weights[i];
    if (r < acc) return list[n - 1 - i];
  }
  return list[n - 1];
}

/* ---------- 5. the line, from the chosen memory ---------- */
export function recallFor460(store, who, rand) {
  const list = (store && store[String(who || "")]) || [];
  const m = pick460(list, rand);
  if (!m || !KINDS_457[m.k]) return null;
  const mood = MOOD_FOR_460[m.k] || "calm";
  const said = KINDS_457[m.k].say;
  const words = m.d ? said.replace(/\.$/, "") + " \u2014 " + m.d + "." : said;
  return { who: String(who || ""), kind: m.k, words, tags: "[m:" + mood + "][v:level]", mood };
}

export function lineFor460(store, who, todayLine, rand) {
  const r = recallFor460(store, who, rand);
  if (!r) return { words: todayLine, tags: "", recall: false };
  return { words: r.words, tags: r.tags, recall: true, id: "recall-457-" + r.who + "-" + r.kind };
}

/* the same moods the 457 layer uses */
const MOOD_FOR_460 = { gift: "warm", food: "warm", catch: "warm", "fight-won": "warm", "fight-lost": "sad", promise: "calm", rest: "calm", choice: "sly", "walk-past": "sad", "fed-by-hand": "warm" };

/* ---------- 6. boot: tighten the signs, watch the talk prompt, keep the recall ---------- */
export function boot460(opts) {
  const o = opts || {};
  const w = o.win || (typeof window !== "undefined" ? window : null);
  const d = o.doc || (typeof document !== "undefined" ? document : null);
  if (!w || !d) return null;
  w.__WYLD_KIND460 = kindFor460;
  const hooks = w.__WYLD_MEMORY458;
  if (!hooks) return null;
  if (!hooks.__wyld460) {
    hooks.__wyld460 = true;
    /* the recall may reach back, but the newest is most likely */
    hooks.opening = (who, today) => lineFor460(hooks.store, who, today, o.rand);
    const watcher = watchTalk460({
      doc: d,
      hooks,
      who: () => (typeof w.__WYLD_LAST_TALK_ID === "string" ? w.__WYLD_LAST_TALK_ID : ""),
    });
    if (watcher) w.__WYLD_TALK460 = watcher;
    /* console only: the player never sees this */
    try {
      w.__wyldMem460 = (who) => {
        const out = print460(hooks, who);
        console.log(out);
        return out;
      };
    } catch {}
  }
  return hooks;
}

try {
  if (typeof window !== "undefined") {
    window.__WYLD_KIND460 = kindFor460;
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => boot460(), { once: true });
    else boot460();
  }
} catch {}

export default { SIGNS_460, MUST_NOT_460, kindFor460, watchTalk460, print460, pick460 };
