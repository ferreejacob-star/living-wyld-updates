/* Build 449, step 1 — the speak path reads the tags.

   The game already has one voice object (`WyldVoice.createVoices`) and one mouth
   driver (`WyldMouth`). This file does not add a second of either. It wraps the
   voice object the game already uses, once, and:

   - strips every tag before anything is spoken or drawn, so no word the player
     reads or hears changes;
   - turns a mood into the pitch and rate lean the existing voice tables already
     give, through the speaker's own flavour (sad -> the drawn-out flavour,
     frightened -> the bright one, angry -> the steady one). No new voice rules;
   - cuts the line at each pause and speaks the pieces with 420 ms of silence
     between them, so the pause is a real break in the voice;
   - stops the whole line, and the mouth with it, through the voice object's own
     stop, which is what the mouth already watches.

   The wrapper is installed once, on the object the game publishes. Callers do not
   change: they still call the same speak. */

import { LINE_TAGS, speechPlan, strip, parse, MOODS } from "./dialogue-449.js?v=508";

/* the existing flavours, chosen by mood. This is the whole mood-to-voice map. */
export const MOOD_FLAVOUR = Object.freeze({
  calm: null,
  warm: "sultry",
  sad: "sultry",
  sly: "sultry",
  frightened: "cute",
  angry: "leader",
});

let installed = null;
let queue = null;

/* the tags for one line, from the table written once in dialogue-449.js */
export function tagsFor(text) {
  const words = String(text || "");
  const hit = LINE_TAGS.find((l) => l.words === words);
  return hit ? hit.tags : "";
}

/* the same speak, with the tags read first */
export function wrapVoice(voice, opts) {
  if (!voice || typeof voice.speak !== "function") return null;
  if (voice.__wyld449) return voice;
  const o = opts || {};
  const say = o.setTimeout || ((fn, ms) => setTimeout(fn, ms));
  const clear = o.clearTimeout || ((id) => clearTimeout(id));
  const original = voice.speak.bind(voice);
  const stop = typeof voice.stop === "function" ? voice.stop.bind(voice) : () => 0;

  function planFor(text) {
    const tags = tagsFor(text);
    return speechPlan(tags + String(text || ""));
  }

  function speak(text, kind, spatial, speaker) {
    const plan = planFor(text);
    queue && clear(queue);
    queue = null;
    /* nothing tagged: exactly the call the game made before */
    if (!plan.mood && !plan.action && !plan.volume && plan.pieces.length === 1) {
      return original(plan.words, kind, spatial, speaker);
    }
    const fl = MOOD_FLAVOUR[plan.mood] || null;
    const spk = speaker && typeof speaker === "object" ? { ...speaker, flavour: fl || speaker.flavour } : speaker;
    const pieces = plan.pieces.filter((p) => p.text);
    if (!pieces.length) return 0;
    const first = original(pieces[0].text, kind, spatial, spk);
    let i = 1;
    const next = () => {
      if (i >= pieces.length) {
        queue = null;
        return;
      }
      const piece = pieces[i++];
      original(piece.text, kind, spatial, spk);
      queue = say(next, piece.pauseAfterMs || 0);
    };
    if (pieces[0].pauseAfterMs) queue = say(next, pieces[0].pauseAfterMs);
    else next();
    return first;
  }

  function halt() {
    if (queue) clear(queue);
    queue = null;
    return stop();
  }

  voice.speak = speak;
  voice.stop = halt;
  voice.__wyld449 = true;
  return voice;
}

/* the game publishes the object; this finds it once and wraps it */
let tries = 0;
function look() {
  if (installed) return installed;
  let v = null;
  try {
    v = window.__wyldVoice || null;
  } catch {}
  if (v) {
    installed = wrapVoice(v);
    try {
      window.__WYLD_SPEAK449 = () => ({ wrapped: !!(installed && installed.__wyld449), lines: LINE_TAGS.length });
    } catch {}
    return installed;
  }
  return null;
}

export function poll() {
  if (installed) return true;
  if (tries > 200) return false;
  tries++;
  return !!look();
}

if (typeof window !== "undefined") {
  const go = () => {
    try {
      const prev = window.__WYLD_WORLDTICK;
      window.__WYLD_WORLDTICK = (dt, nowMs) => {
        try {
          prev && prev(dt, nowMs);
        } catch {}
        try {
          poll();
        } catch {}
      };
      poll();
    } catch {}
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}

export default { wrapVoice, tagsFor, MOOD_FLAVOUR, poll, strip, parse, MOODS };
