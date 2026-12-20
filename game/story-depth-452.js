/* Build 452 — depth inside the fourteen chapters.

   This file adds one spoken beat to each chapter and changes nothing that is
   already there. It appends to the beats the chapter already has, so the order
   of events, the chapter names and the chapter count stay as they are, and
   `story-chapters.js` keeps every one of its own words, byte for byte.

   Each line does one job:
   - shows the place through what a person is doing in it, not through a
     narrator;
   - gives the speaker a want, a worry or a habit that shows in how they talk;
   - carries a consequence forward, by naming something the keeper did before.

   The tags live in the one table in `dialogue-449.js`, like every other line.

   Build 471: every line below is rebuilt from that one tag table, word for word,
   and the game now speaks the last beat of a chapter as well as its first, so
   these lines are heard instead of sitting unread at the end of the list. */

import { CHAPTER_DEPTH } from "./story-chapters.js?v=508";
import { LINE_TAGS, strip } from "./dialogue-449.js?v=508";

/* who: the speaker as the game names them. kind picks the voice.
   line: the words, exactly as they will be spoken. */
export const DEPTH_452 = Object.freeze({
  hatch: [
    {
      who: "Wren",
      sex: "f",
      kind: "child",
      line: "I put my hand near it and it leaned. Nobody told it to lean.",
    },
  ],
  firsts: [
    {
      who: "Tomas the guard",
      sex: "m",
      kind: "warrior",
      line: "When it comes at you crooked, let it come crooked. Straight is for fences.",
    },
  ],
  three: [
    {
      who: "Orrin",
      sex: "m",
      kind: "keeper",
      line: "Sable signs in chalk, Wren in rope. I sign in numbers, and mine is the one that keeps.",
    },
  ],
  road: [
    {
      who: "Pell the merchant",
      sex: "m",
      kind: "merchant",
      line: "Count the stones on the way out. You will want to know which one is missing when you come back.",
    },
  ],
  ring: [
    {
      who: "Sable",
      sex: "f",
      kind: "warrior",
      line: "The rope is Wren's. The rules are mine, and losing by them still leaves the gate open.",
    },
  ],
  elder: [
    {
      who: "Elder Mara",
      sex: "f",
      kind: "elder",
      line: "It will test the hand that fed it, where the whole yard can see.",
    },
  ],
  gates: [
    {
      who: "Bram the merchant",
      sex: "m",
      kind: "merchant",
      line: "Gate four keeps a man who buys the losers' gear. Watch what he pays and you will know the gate.",
    },
  ],
  hearth: [
    {
      who: "Little Wren",
      sex: "f",
      kind: "child",
      line: "Mine eats from my palm now. It still checks my fingers first, every time.",
    },
  ],
  book: [
    {
      who: "Orrin",
      sex: "m",
      kind: "keeper",
      line: "Page seven is blank. I leave the ink out, in case it writes itself.",
    },
  ],
  towns: [
    {
      who: "the smith of Cinderhold",
      sex: "m",
      kind: "keeper",
      line: "The ash road ends in my yard. Everything that walks it stops for a shoe, and pays.",
    },
  ],
  warden: [
    {
      who: "Sable",
      sex: "f",
      kind: "warrior",
      line: "The stair counts steps on the way up. You will count them again on the way down.",
    },
  ],
  coast: [
    {
      who: "the inn keeper of Saltmarch",
      sex: "f",
      kind: "keeper",
      line: "Leave your boots at the door. The tide takes what it finds.",
    },
  ],
  deep: [
    {
      who: "Elder Hob",
      sex: "m",
      kind: "elder",
      line: "I came down here once. I came up counting, and I have not stopped.",
    },
  ],
  secondfire: [
    {
      who: "Elder Mara",
      sex: "f",
      kind: "elder",
      line: "Sable's chalk, Wren's rope, Orrin's numbers. Put a roof over all three and the fire has somewhere to live.",
    },
  ],
});

/* the new line for one chapter, in the shape the chapter's own beats use */
export function depthBeats(chapter) {
  return (DEPTH_452[chapter] || []).map((b) => ({ ...b }));
}

let done = false;

/* append once, at load, to the beats each chapter already has */
export function installDepth(depth) {
  if (done) return 0;
  const w = depth || CHAPTER_DEPTH;
  if (!w) return 0;
  let n = 0;
  for (const id of Object.keys(DEPTH_452)) {
    const chapter = w[id];
    if (!chapter || !Array.isArray(chapter.beats)) continue;
    for (const b of depthBeats(id)) {
      /* never add the same words twice, and never touch an existing beat */
      if (chapter.beats.some((x) => x.line === b.line)) continue;
      chapter.beats.push(b);
      n++;
    }
  }
  done = true;
  return n;
}

/* a new line must strip back to itself and must be in the one tag table */
export function checkDepth(lines) {
  const table = lines || LINE_TAGS;
  const bad = [];
  let tagged = 0;
  for (const id of Object.keys(DEPTH_452)) {
    for (const b of DEPTH_452[id]) {
      const row = table.find((t) => t.words === b.line);
      if (!row) bad.push("no tags for: " + b.line.slice(0, 40));
      else {
        tagged++;
        if (strip(row.tags + row.words) !== b.line) bad.push("does not strip back: " + row.id);
      }
      if (/[\[\]]/.test(b.line)) bad.push("a tag is in the words: " + b.line.slice(0, 40));
    }
  }
  return { tagged, bad, total: Object.values(DEPTH_452).reduce((n, x) => n + x.length, 0) };
}

try {
  installDepth();
  if (typeof window !== "undefined") {
    window.__WYLD_DEPTH452 = () => ({
      chapters: Object.keys(DEPTH_452).length,
      lines: Object.values(DEPTH_452).reduce((n, x) => n + x.length, 0),
      report: checkDepth(),
    });
  }
} catch {}

export default { DEPTH_452, depthBeats, installDepth, checkDepth };
