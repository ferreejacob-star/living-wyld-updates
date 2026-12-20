/* Build 449, step 1 — the tag layer.

   Tags are written once, next to the line they belong to, in LINE_TAGS below.
   Each entry keeps the game's own text, copied exactly, and the tags that say how
   the line is delivered. `tagged` is the text with its inline tags; `strip()` on
   it must give back the game's text byte for byte, which is the test that matters
   most.

   The grammar is small on purpose:
     [m:calm]        mood — calm, warm, angry, frightened, sad, sly
     [v:quiet]       volume — quiet, level, sharp
     [p]             a real pause in the spoken line, at that point
     [a:she looks away]  one short action caption, at most one per line

   Nothing here speaks, draws or touches the game. It is the rules, so the game,
   the test and the note cannot drift apart. */

export const MOODS = Object.freeze({
  calm: { pitch: 1, rate: 1, note: "level, unhurried" },
  warm: { pitch: 1.04, rate: 0.97, note: "a little lower and slower" },
  angry: { pitch: 0.92, rate: 1.12, note: "lower and quicker, edges on the words" },
  frightened: { pitch: 1.16, rate: 1.18, note: "higher and quicker, breath under it" },
  sad: { pitch: 0.9, rate: 0.86, note: "lower and slower, words drawn out" },
  sly: { pitch: 1.06, rate: 0.94, note: "a shade up, and no hurry" },
});

export const VOLUMES = Object.freeze({
  quiet: 0.72,
  level: 1,
  sharp: 1.22,
});

export const PAUSE_MS = 420; /* one pause, long enough to hear */
export const CAPTION_MAX = 40; /* one short caption, never a sentence */

/* the tag block, written once, beside the line */
export const LINE_TAGS = Object.freeze([
  /* --- folk lines, copied exactly from the game's own data --- */
  {
    id: "folk-maren-greet",
    who: "Maren, tide-wolf, the coast",
    words: "Tide is turning. If you have business on the flats, have it now.",
    tags: "[m:calm][v:level]",
  },
  {
    id: "folk-colosseum-greet",
    who: "Wren, the ring",
    words: "The gate behind me is the colosseum. Ranked bouts pay, exhibition bouts teach. Which do you want?",
    tags: "[m:warm][p]",
    note: "the pause falls after 'colosseum.' so the question lands on its own",
  },
  {
    id: "folk-caravan-greet",
    who: "a caravan keeper",
    words: "You walked in from the road with a kin at your heel. Good. Caravans keep dying out here for the lack of exactly that.",
    tags: "[m:warm][a:it looks at your kin]",
  },
  {
    id: "folk-water-greet",
    who: "a water seller",
    words: "Water is cheap today. Water being cheap is how you know something worse is coming.",
    tags: "[m:sly][v:quiet][p]",
    note: "the pause falls after the first sentence: a beat, then the warning",
  },
  {
    id: "folk-frost-greet",
    who: "a Frostfall keeper",
    words: "Close the door behind you. Frost does not knock.",
    tags: "[m:sad][v:quiet]",
  },
  {
    id: "folk-warm-spot-greet",
    who: "a Snowline host",
    words: "You are standing in the only warm spot for a day in any direction. Enjoy it briefly.",
    tags: "[m:calm][v:sharp]",
  },
  /* --- the shop keepers, drawn in the stall panels (the panel strips first) --- */
  {
    id: "shop-sable",
    who: "Sable",
    words: "Sable will open a trade stall \u2014 meat, ember and tonics \u2014 but only for someone who has actually fought in the wild.",
    tags: "[m:sly][v:quiet]",
  },
  {
    id: "shop-orrin",
    who: "Orrin",
    words: "Orrin keeps an infirmary. He wants to see that you train your kin instead of dragging it from fight to fight.",
    tags: "[m:calm]",
  },
  {
    id: "shop-wren",
    who: "Wren",
    words: "Wren runs the ring. Bring proof that things follow you home, and she will put your name in the bracket.",
    tags: "[m:warm][v:sharp]",
  },
  /* --- story: hatch --- */
  {
    id: "story-hatch-0",
    who: "Elder Mara",
    words: "Do not blow on it. A coal that is blown on learns to fear the hand.",
    tags: "[m:calm]",
  },
  {
    id: "story-hatch-1",
    who: "Wren",
    words: "It is warm! Is it supposed to be warm?",
    tags: "[m:warm][v:sharp]",
  },
  {
    id: "story-hatch-2",
    who: "Elder Hob",
    words: "It is supposed to be warmer than you. That is the whole arrangement.",
    tags: "[m:sly]",
  },
  {
    id: "story-hatch-3",
    who: "the hatchling",
    words: "A low, certain sound, the first it has ever made.",
    tags: "[m:calm][v:quiet]",
  },
  /* --- story: firsts --- */
  {
    id: "story-firsts-0",
    who: "Elder Mara",
    words: "You will lose one. Lose it near the fire, not near the water.",
    tags: "[m:sad][v:quiet][p]",
  },
  {
    id: "story-firsts-1",
    who: "Tomas the guard",
    words: "Three is not many. Three is enough to be spoken to.",
    tags: "[m:calm]",
  },
  {
    id: "story-firsts-2",
    who: "your kin",
    words: "It stands between you and the grass, and does not look back for permission.",
    tags: "[m:calm][v:quiet]",
  },
  {
    id: "story-firsts-3",
    who: "Wren",
    words: "If it wins, do we get to keep the teeth?",
    tags: "[m:warm][v:sharp]",
  },
  /* --- story: three --- */
  {
    id: "story-three-0",
    who: "Sable",
    words: "I do not want a keeper who wins. I want one who comes back for the kin that did not.",
    tags: "[m:angry][v:sharp]",
  },
  {
    id: "story-three-1",
    who: "Orrin",
    words: "Bring me a number I can write down and I will bring you a town.",
    tags: "[m:sly]",
  },
  {
    id: "story-three-2",
    who: "Wren",
    words: "I already decided. I am only waiting for you to catch up.",
    tags: "[m:warm][v:sharp]",
  },
  {
    id: "story-three-3",
    who: "your kin",
    words: "It greets each of them in turn, in the order you met them.",
    tags: "[m:warm][v:quiet]",
  },
  /* --- story: road --- */
  {
    id: "story-road-0",
    who: "Elder Hob",
    words: "Walk the middle of it. The middle is the part that is still owed to somebody.",
    tags: "[m:calm][v:quiet][p]",
  },
  {
    id: "story-road-1",
    who: "Pell the merchant",
    words: "Gate is open. Gate is always open. That is what worries me.",
    tags: "[m:frightened]",
  },
  {
    id: "story-road-2",
    who: "your kin",
    words: "It stops at the gate line, sniffs the far side, and waits for you.",
    tags: "[m:calm]",
  },
  /* --- story: ring --- */
  {
    id: "story-ring-0",
    who: "Wren",
    words: "Three fights. No rest. I am allowed to say when it starts and I am saying it.",
    tags: "[m:warm][v:sharp]",
  },
  {
    id: "story-ring-1",
    who: "Sable",
    words: "If you go down, go down forward. The elders are watching the treeline, not the ground.",
    tags: "[m:angry][v:sharp]",
  },
  {
    id: "story-ring-2",
    who: "Elder Mara",
    words: "One of us is looking for a keeper. Do not make it obvious which.",
    tags: "[m:sly][v:quiet]",
  },
  /* --- story: elder --- */
  {
    id: "story-elder-0",
    who: "Elder Mara",
    words: "It will not come because you are good. It comes because you are still here.",
    tags: "[m:calm][v:quiet]",
  },
  {
    id: "story-elder-1",
    who: "Elder Hob",
    words: "Feed it by hand the first night. Not the second. The first.",
    tags: "[m:warm]",
  },
  {
    id: "story-elder-2",
    who: "your elder",
    words: "A long, low note that the whole yard stops to listen to.",
    tags: "[m:calm][v:quiet][p]",
  },
  /* --- story: gates --- */
  {
    id: "story-gates-0",
    who: "Vessa",
    words: "Gate three pays double. Gate three is also where the sensible keepers stop.",
    tags: "[m:sly][v:sharp]",
  },
  {
    id: "story-gates-1",
    who: "Bram the merchant",
    words: "Coin is coin. A name is worth three coins and lasts longer.",
    tags: "[m:calm]",
  },
  {
    id: "story-gates-2",
    who: "your kin",
    words: "It paces the gate line, counting the posts, and does not like the count.",
    tags: "[m:calm][v:quiet]",
  },
  /* --- story: hearth --- */
  {
    id: "story-hearth-0",
    who: "Elder Mara",
    words: "Twenty nights. Not twenty handfuls. Twenty nights.",
    tags: "[m:sad]",
  },
  {
    id: "story-hearth-1",
    who: "Little Wren",
    words: "Mine took the food and then bit me. Is that good?",
    tags: "[m:warm]",
  },
  {
    id: "story-hearth-2",
    who: "your kin",
    words: "It takes the food gently, and then leans its weight against your leg.",
    tags: "[m:warm][v:quiet]",
  },
  /* --- story: book --- */
  {
    id: "story-book-0",
    who: "Orrin",
    words: "Six kinds. I have written six. I do not write the seventh until I see it.",
    tags: "[m:calm]",
  },
  {
    id: "story-book-1",
    who: "Elder Hob",
    words: "A book with six pages is not finished. It is started.",
    tags: "[m:sad][v:quiet]",
  },
  {
    id: "story-book-2",
    who: "your kin",
    words: "It sniffs the new page, and the sound it makes is the one it makes at home.",
    tags: "[m:warm]",
  },
  /* --- story: towns --- */
  {
    id: "story-towns-0",
    who: "the fisher of Saltmarch",
    words: "You came down the ash road? Then you have earned the right to sit.",
    tags: "[m:warm]",
  },
  {
    id: "story-towns-1",
    who: "the smith of Cinderhold",
    words: "Everything here is hot. You get used to it or you leave.",
    tags: "[m:sly][v:sharp]",
  },
  {
    id: "story-towns-2",
    who: "a child of Whitestep",
    words: "The ice talks at night. Nobody believes me. You believe me?",
    tags: "[m:frightened][v:quiet]",
  },
  {
    id: "story-towns-3",
    who: "your kin",
    words: "It drinks from each town’s trough and refuses to drink from the last.",
    tags: "[m:calm][v:quiet]",
  },
  /* --- story: warden --- */
  {
    id: "story-warden-0",
    who: "Elder Mara",
    words: "It has kept the first ember since before the nest. It will not be polite about losing it.",
    tags: "[m:calm][v:quiet]",
  },
  {
    id: "story-warden-1",
    who: "Sable",
    words: "Go up with everything you raised. Not with everything you bought.",
    tags: "[m:angry][v:sharp]",
  },
  {
    id: "story-warden-2",
    who: "the warden",
    words: "A roar that comes up through the stair before the warden does.",
    tags: "[m:angry][v:sharp][p]",
  },
  /* --- story: coast --- */
  {
    id: "story-coast-0",
    who: "the inn keeper of Saltmarch",
    words: "Beds are upstairs. The tide is downstairs. Do not mix them up.",
    tags: "[m:warm]",
  },
  {
    id: "story-coast-1",
    who: "the fisher",
    words: "Pale things, no eyes. Best eating on the coast. I do not hold it against them.",
    tags: "[m:sly][v:quiet]",
  },
  {
    id: "story-coast-2",
    who: "your kin",
    words: "It stands in the surf up to its chest and will not be called out of it.",
    tags: "[m:warm][v:quiet]",
  },
  /* --- story: deep --- */
  {
    id: "story-deep-0",
    who: "Elder Hob",
    words: "Take a light. Not for the kin. For you, so you remember which way is up.",
    tags: "[m:frightened][v:quiet][p]",
  },
  {
    id: "story-deep-1",
    who: "your kin",
    words: "It growls at the dark ahead, quietly, the way it growls at weather.",
    tags: "[m:calm][v:quiet]",
  },
  {
    id: "story-deep-2",
    who: "a voice below",
    words: "Somebody down there has been counting the days out loud.",
    tags: "[m:frightened][v:quiet]",
  },
  /* --- story: secondfire --- */
  {
    id: "story-secondfire-0",
    who: "Elder Mara",
    words: "Six asked. Six answered. Now build something that outlives the asking.",
    tags: "[m:warm]",
  },
  {
    id: "story-secondfire-1",
    who: "Wren",
    words: "I am not a child in this one. I am the one who keeps the rope.",
    tags: "[m:warm][v:sharp]",
  },
  {
    id: "story-secondfire-2",
    who: "your kin",
    words: "It lies down by the new fire before the fire is lit.",
    tags: "[m:calm][v:quiet]",
  },
  /* --- build 452 depth: hatch --- */
  {
    id: "depth-452-hatch",
    who: "Wren",
    words: "I put my hand near it and it leaned. Nobody told it to lean.",
    tags: "[m:warm][v:sharp]",
  },
  /* --- build 452 depth: firsts --- */
  {
    id: "depth-452-firsts",
    who: "Tomas the guard",
    words: "When it comes at you crooked, let it come crooked. Straight is for fences.",
    tags: "[m:calm][v:level]",
  },
  /* --- build 452 depth: three --- */
  {
    id: "depth-452-three",
    who: "Orrin",
    words: "Sable signs in chalk, Wren in rope. I sign in numbers, and mine is the one that keeps.",
    tags: "[m:sly]",
  },
  /* --- build 452 depth: road --- */
  {
    id: "depth-452-road",
    who: "Pell the merchant",
    words: "Count the stones on the way out. You will want to know which one is missing when you come back.",
    tags: "[m:frightened][v:quiet]",
  },
  /* --- build 452 depth: ring --- */
  {
    id: "depth-452-ring",
    who: "Sable",
    words: "The rope is Wren's. The rules are mine, and losing by them still leaves the gate open.",
    tags: "[m:calm][v:sharp]",
  },
  /* --- build 452 depth: elder --- */
  {
    id: "depth-452-elder",
    who: "Elder Mara",
    words: "It will test the hand that fed it, where the whole yard can see.",
    tags: "[m:calm][v:quiet]",
  },
  /* --- build 452 depth: gates --- */
  {
    id: "depth-452-gates",
    who: "Bram the merchant",
    words: "Gate four keeps a man who buys the losers' gear. Watch what he pays and you will know the gate.",
    tags: "[m:sly][v:quiet]",
  },
  /* --- build 452 depth: hearth --- */
  {
    id: "depth-452-hearth",
    who: "Little Wren",
    words: "Mine eats from my palm now. It still checks my fingers first, every time.",
    tags: "[m:warm]",
  },
  /* --- build 452 depth: book --- */
  {
    id: "depth-452-book",
    who: "Orrin",
    words: "Page seven is blank. I leave the ink out, in case it writes itself.",
    tags: "[m:warm][v:quiet]",
  },
  /* --- build 452 depth: towns --- */
  {
    id: "depth-452-towns",
    who: "the smith of Cinderhold",
    words: "The ash road ends in my yard. Everything that walks it stops for a shoe, and pays.",
    tags: "[m:sly][v:sharp]",
  },
  /* --- build 452 depth: warden --- */
  {
    id: "depth-452-warden",
    who: "Sable",
    words: "The stair counts steps on the way up. You will count them again on the way down.",
    tags: "[m:calm][v:quiet][p]",
  },
  /* --- build 452 depth: coast --- */
  {
    id: "depth-452-coast",
    who: "the inn keeper of Saltmarch",
    words: "Leave your boots at the door. The tide takes what it finds.",
    tags: "[m:warm][v:level]",
  },
  /* --- build 452 depth: deep --- */
  {
    id: "depth-452-deep",
    who: "Elder Hob",
    words: "I came down here once. I came up counting, and I have not stopped.",
    tags: "[m:frightened][v:quiet][p]",
  },
  /* --- build 452 depth: secondfire --- */
  {
    id: "depth-452-secondfire",
    who: "Elder Mara",
    words: "Sable's chalk, Wren's rope, Orrin's numbers. Put a roof over all three and the fire has somewhere to live.",
    tags: "[m:warm][v:level]",
  },
]);

/* strip every tag, and nothing else */
export function strip(text) {
  return String(text == null ? "" : text).replace(/\[(?:m|v|a):[^\]]*\]|\[p\]/g, "");
}

/* one line, parsed: the words the player reads, and how it is delivered */
export function parse(text) {
  const raw = String(text == null ? "" : text);
  const words = strip(raw);
  const mood = (raw.match(/\[m:([a-z]+)\]/) || [])[1] || null;
  const vol = (raw.match(/\[v:([a-z]+)\]/) || [])[1] || null;
  const action = (raw.match(/\[a:([^\]]+)\]/) || [])[1] || null;
  const pauses = [];
  let at = 0;
  const re = /\[(?:m|v|a):[^\]]*\]|\[p\]/g;
  let m;
  while ((m = re.exec(raw))) {
    if (m[0] === "[p]") pauses.push(strip(raw.slice(0, m.index)).length);
  }
  at = pauses.length;
  return {
    words,
    mood: mood && MOODS[mood] ? mood : null,
    volume: vol && VOLUMES[vol] ? vol : null,
    action: action && action.length <= CAPTION_MAX ? action : null,
    pauses,
    clean: words === String(text == null ? "" : text),
  };
}

/* how the voice is driven: the mood and the volume move pitch and rate only */
export function voiceFor(mood, volume, base) {
  const b = base || {};
  const p = Number.isFinite(b.pitch) ? b.pitch : 1;
  const r = Number.isFinite(b.rate) ? b.rate : 1;
  const m = MOODS[mood] || MOODS.calm;
  const v = VOLUMES[volume] || VOLUMES.level;
  /* volume is felt as a small pitch and rate lean, not as a gain boost: the 434
     rule forbids crackle, so nothing here raises the level */
  return {
    pitch: +(p * m.pitch * (1 + (v - 1) * 0.35)).toFixed(3),
    rate: +(r * m.rate * (1 + (v - 1) * 0.5)).toFixed(3),
  };
}

/* the spoken line, cut at the pauses: one utterance per piece */
export function speechPlan(text, base) {
  const p = parse(text);
  const v = voiceFor(p.mood, p.volume, base);
  const cuts = p.pauses.slice();
  const pieces = [];
  let from = 0;
  for (const at of cuts) {
    pieces.push({ text: p.words.slice(from, at).trim(), pauseAfterMs: PAUSE_MS });
    from = at;
  }
  pieces.push({ text: p.words.slice(from).trim(), pauseAfterMs: 0 });
  return { ...v, pieces, words: p.words, action: p.action, mood: p.mood, volume: p.volume };
}

/* the words appear a few letters at a time; a tap finishes at once */
export function typingSchedule(words, lettersPerSecond) {
  const cps = Number.isFinite(lettersPerSecond) && lettersPerSecond > 0 ? lettersPerSecond : 32;
  const total = Math.max(1, Math.round((String(words || "").length / cps) * 1000));
  return { totalMs: total, cps, perLetterMs: +(1000 / cps).toFixed(1) };
}

/* a tap: the line is shown whole, the sound is not cut */
export function finishNow(state) {
  return { shown: true, chars: String((state && state.words) || "").length, soundCut: false };
}

/* a kin with no bones cannot open a mouth: it breathes and bobs when it calls,
   driven by its own sound, never by a whole-model shudder */
export const KIN_MOTION = Object.freeze({
  mouth: false,
  breath: true,
  bob: true,
  note: "one mesh, no bones: breath and a slow bob when its own sound plays",
});

export function kinCall(mood, size) {
  const m = MOODS[mood] || MOODS.calm;
  const big = Number(size) >= 0.7;
  return {
    pitch: +(m.pitch * (big ? 0.92 : 1.04)).toFixed(3),
    rate: +(m.rate * (big ? 0.94 : 1.02)).toFixed(3),
    bob: big ? 0.012 : 0.02,
    breath: big ? 0.7 : 1,
    mouth: false,
  };
}

/* what the speaker does: a jaw when the rig has one, breath when it does not */
export function mouthFor(rig) {
  const r = String(rig || "");
  if (/^(jaw|jaw_jnt|jawbone|jaw_bone|jaw1)$/.test(r)) return "jaw";
  return "none";
}

/* the list of LINE_TAGS ids, for the check */
export function taggedIds() {
  return LINE_TAGS.map((l) => l.id);
}

if (typeof window !== "undefined") {
  try {
    window.WyldDialogue449 = { MOODS, VOLUMES, PAUSE_MS, LINE_TAGS, strip, parse, voiceFor, speechPlan, typingSchedule, finishNow, KIN_MOTION, kinCall, mouthFor, taggedIds };
    window.__WYLD_DIALOGUE449 = () => LINE_TAGS.map((l) => ({ id: l.id, words: l.words, tags: l.tags }));
  } catch {}
}

export default { strip, parse, voiceFor, speechPlan, typingSchedule, finishNow, KIN_MOTION, kinCall, mouthFor, LINE_TAGS };
