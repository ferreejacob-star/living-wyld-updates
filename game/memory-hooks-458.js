/* Build 458 — the hooks that make the memory live.

   The game already has one speak path, and 449 wrapped it. This file wraps the
   same object again, once, and does two things there:

   1. when a person starts a conversation and holds a memory, their first line is
      a recall line built from it, in their own voice, tagged the way 449 tags
      every line, and spoken through the same box, the same typing and the same
      voice — no new UI;
   2. the events that happen while a person is near are written once each, at the
      moment they happen, with a distance rule and a per-scene guard so a rest
      that fires twice still writes once.

   Nothing here polls. Nothing here runs per frame. The writes are calls from the
   places the events already fire. */

import {
  recall457,
  lineFor457,
  load457,
  save457,
  pack457,
  size457,
  CAP_457,
  KINDS_457,
} from "./memory-457.js?v=508";

/* how near a person must be to see or hear what happened. The game's own talk
   range is about four metres, so a witness is anyone inside six. */
export const NEAR_458 = 6;

/* the same event twice in one scene is one memory */
export function createHooks458(opts) {
  const o = opts || {};
  const store = o.store || load457(o.storage);
  const near = typeof o.near === "function" ? o.near : () => [];
  const save = typeof o.save === "function" ? o.save : () => save457(store, o.storage);
  const scene = { id: 0, seen: new Set() };
  const stats = { writes: 0, refused: 0, recalls: 0 };

  function newScene() {
    scene.id++;
    scene.seen.clear();
  }

  /* who can see this: the people within the distance, and nobody else */
  function witnesses(where) {
    const list = near(where) || [];
    return list
      .filter((p) => p && p.id && (p.dist === undefined || Number(p.dist) <= NEAR_458))
      .map((p) => p.id);
  }

  /* one call per event, from the place the event already fires */
  function event(kind, detail, where) {
    if (!KINDS_457[kind]) return 0;
    const who = witnesses(where);
    let wrote = 0;
    for (const id of who) {
      const key = scene.id + "|" + id + "|" + kind + "|" + String(detail || "");
      if (scene.seen.has(key)) {
        stats.refused++;
        continue;
      }
      scene.seen.add(key);
      /* the per-scene guard above is the "once" rule; a rest in a new scene is a
         new event, so the store takes it even when the words are the same */
      const list = Array.isArray(store[id]) ? store[id] : (store[id] = []);
      list.push({ k: kind, d: String(detail || "").trim().slice(0, 60) });
      while (list.length > CAP_457) list.shift();
      wrote++;
      stats.writes++;
    }
    if (wrote) save();
    return wrote;
  }

  /* the opening line of a conversation: a recall line when there is one, and
     today's line, untouched, when there is not */
  function opening(who, todayLine) {
    const out = lineFor457(store, who, todayLine);
    if (out.recall) stats.recalls++;
    return out;
  }

  return {
    store,
    stats,
    event,
    opening,
    newScene,
    recall: (who) => recall457(store, who),
    size: () => size457(store),
    pack: () => pack457(store),
    cap: CAP_457,
    near: NEAR_458,
  };
}

/* wrap the one voice object the game publishes, once, the way 449 did */
export function wrapVoice458(voice, hooks, opts) {
  if (!voice || typeof voice.speak !== "function" || !hooks) return null;
  if (voice.__wyld458) return voice;
  const o = opts || {};
  const original = voice.speak.bind(voice);
  const said = new Set();
  voice.speak = function speak458(text, kind, spatial, speaker) {
    try {
      const id = speaker && speaker.id ? String(speaker.id) : "";
      /* a person opens with their memory, once per conversation */
      if (id && !said.has(id)) {
        said.add(id);
        const out = hooks.opening(id, String(text || ""));
        if (out.recall) return original(out.tags + out.words, kind, spatial, speaker);
      }
    } catch {}
    return original(text, kind, spatial, speaker);
  };
  voice.__wyld458 = true;
  return voice;
}

/* find the voice object and the hooks, once, then stop looking */
export function boot458(opts) {
  const o = opts || {};
  const w = o.win || (typeof window !== "undefined" ? window : null);
  if (!w) return null;
  let tries = 0;
  let hooks = null;
  const look = () => {
    tries++;
    const voice = w.__wyldVoice;
    if (voice && w.WyldMemory457) {
      hooks = createHooks458({ storage: o.storage });
      wrapVoice458(voice, hooks);
      w.__WYLD_MEMORY458 = hooks;
      return true;
    }
    if (tries > 60) return true;
    return false;
  };
  if (look()) return hooks;
  const id = setInterval(() => {
    if (look()) clearInterval(id);
  }, 500);
  if (id && typeof id.unref === "function") id.unref();
  return null;
}

try {
  if (typeof window !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => boot458(), { once: true });
    else boot458();
  }
} catch {}

export default { createHooks458, wrapVoice458, boot458, NEAR_458 };
