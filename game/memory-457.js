/* Build 457 — the people remember.

   A small memory per named person: a short list of things that happened with the
   keeper, written when they happen, in the game's own words, one short line each.
   Later, when you speak to that person again, one of their lines can be a recall
   line built from a memory, in their voice, tagged the way 449 tags every line.

   Rules this file keeps:
   - ten entries at most per person, oldest dropped first;
   - the same event is written once, never twice;
   - no numbers in the text;
   - the whole store stays small, and it lives in the save;
   - the raw list is never printed: it is spoken, not shown;
   - a person with nothing to recall says exactly what they say today. */

export const CAP_457 = 10;

/* the kinds of thing that can happen. Each one has a plain phrase the person can
   say back, with no numbers in it. */
export const KINDS_457 = Object.freeze({
  gift: { say: "You gave me something and did not ask for it back." },
  food: { say: "You brought me food from your own pack." },
  catch: { say: "You brought me a fish you caught yourself." },
  "fight-won": { say: "You won a fight I was watching." },
  "fight-lost": { say: "You lost a fight and came back anyway." },
  promise: { say: "You promised me something and kept it." },
  rest: { say: "You rested at my fire and did not rush off." },
  choice: { say: "You made a choice here that I still think about." },
  "walk-past": { say: "You walked past my gate without speaking." },
  "fed-by-hand": { say: "You fed your kin by hand, patiently, where I could see." },
});

/* the moods a recall line can carry, from the 449 set */
const MOOD_FOR = {
  gift: "warm",
  food: "warm",
  catch: "warm",
  "fight-won": "warm",
  "fight-lost": "sad",
  promise: "calm",
  rest: "calm",
  choice: "sly",
  "walk-past": "sad",
  "fed-by-hand": "warm",
};

/* a person's memory, as it sits in the save: { who: [ {k, d} ] } */
export function emptyStore457() {
  return {};
}

/* write one memory. Returns true only when something was written. */
export function remember457(store, who, kind, detail) {
  const s = store || emptyStore457();
  const id = String(who || "");
  if (!id || !KINDS_457[kind]) return false;
  const list = Array.isArray(s[id]) ? s[id] : (s[id] = []);
  const d = String(detail || "").trim().slice(0, 60);
  /* the same event, once */
  if (list.some((m) => m && m.k === kind && m.d === d)) return false;
  list.push({ k: kind, d });
  /* oldest dropped first */
  while (list.length > CAP_457) list.shift();
  return true;
}

/* the newest memory a person could speak about, or null */
export function newest457(store, who) {
  const list = (store && store[String(who || "")]) || [];
  for (let i = list.length - 1; i >= 0; i--) if (list[i] && KINDS_457[list[i].k]) return list[i];
  return null;
}

/* the recall line: one sentence, in their voice, tagged like every other line.
   The detail is the game's own words, so the line reads like the rest. */
export function recall457(store, who) {
  const m = newest457(store, who);
  if (!m) return null;
  const mood = MOOD_FOR[m.k] || "calm";
  const said = KINDS_457[m.k].say;
  const words = m.d ? said.replace(/\.$/, "") + " \u2014 " + m.d + "." : said;
  return {
    id: "recall-457-" + String(who || "") + "-" + m.k,
    who: String(who || ""),
    kind: m.k,
    words,
    tags: "[m:" + mood + "][v:level]",
    mood,
  };
}

/* the whole store, as bytes. Small on purpose. */
export function size457(store) {
  try {
    return JSON.stringify(store || {}).length;
  } catch {
    return 0;
  }
}

/* it lives in the save, so it has to survive a round trip */
export function pack457(store) {
  const out = {};
  for (const who of Object.keys(store || {})) {
    const list = (store[who] || []).filter((m) => m && KINDS_457[m.k]).slice(-CAP_457);
    if (list.length) out[who] = list.map((m) => ({ k: m.k, d: String(m.d || "").slice(0, 60) }));
  }
  return out;
}

export function unpack457(raw) {
  if (!raw || typeof raw !== "object") return emptyStore457();
  return pack457(raw);
}

/* the recall line only replaces a line when it fits: a person with nothing to
   recall keeps exactly the line they say today */
export function lineFor457(store, who, todayLine) {
  const r = recall457(store, who);
  if (!r) return { words: todayLine, tags: "", recall: false };
  return { words: r.words, tags: r.tags, recall: true, id: r.id };
}

/* the store lives in the same save storage the game already uses, under its own
   key, so it survives a save and a load and never grows the player object */
export const KEY_457 = "wyld.mem457";

export function load457(storage) {
  try {
    const st = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!st) return emptyStore457();
    return unpack457(JSON.parse(st.getItem(KEY_457) || "{}"));
  } catch {
    return emptyStore457();
  }
}

export function save457(store, storage) {
  try {
    const st = storage || (typeof localStorage !== "undefined" ? localStorage : null);
    if (!st) return false;
    st.setItem(KEY_457, JSON.stringify(pack457(store)));
    return true;
  } catch {
    return false;
  }
}

/* a small report, for the check and for the note */
export function report457(store) {
  const people = Object.keys(store || {}).length;
  let entries = 0;
  for (const who of Object.keys(store || {})) entries += (store[who] || []).length;
  return { people, entries, bytes: size457(store), cap: CAP_457 };
}

try {
  if (typeof window !== "undefined") {
    window.WyldMemory457 = { KINDS_457, CAP_457, KEY_457, remember457, recall457, lineFor457, size457, pack457, unpack457, load457, save457, report457 };
  }
} catch {}

export default { KINDS_457, CAP_457, KEY_457, remember457, recall457, lineFor457, size457, pack457, unpack457, load457, save457, report457 };
