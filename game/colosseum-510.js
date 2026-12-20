/* Build 510, step 3 — the colosseum.

   Jacob's words: a colosseum in its own building in town, Monster Rancher style.
   Classes E, D, C, B, A and S; you enter a class and win it to open the next.
   Eight entrants, seeded, and every entrant is a named kin with an owner name
   and a win record — never a blank wave. I fight my own bout in real time; the
   other three bouts of the round are simulated and shown on the bracket screen.
   Entry costs coins, winning pays a purse and a title, and the title stays on
   the kin and shows on its badge. Events fall on set days, so there is training
   time between them. All of it wraps the arena runner of step 1.

   What this file does not own: the fight itself (`arena-510.js` and the game's
   own battle), the panel's look (the game's), and the training and the dungeon
   (other files).

   The building stands on the flat ground beside the ranch yard: an open bowl of
   stone, a sand floor with a painted crest, three tiers of benches, a crowd of
   townsfolk, a gate arch, braziers and a banner sign that carries the class that
   meets today and the kin's last title. Every piece is made here from plain
   shapes; no picture file is added.
*/

import * as THREE from "three";
import { ringSpec, statLine, simulateBout, liveBout, rng } from "./arena-510.js";

const WYLD = () => (typeof window !== "undefined" && window.__wyld && window.__wyld.w510) || null;

/* ---- the six classes ------------------------------------------------------ */
export const CLASSES = [
  { id: "E", fee: 50, purse: 200, title: "Sand-Scarred", foe: 0.8, kin: 4 },
  { id: "D", fee: 120, purse: 450, title: "Ring-Sworn", foe: 0.95, kin: 5 },
  { id: "C", fee: 260, purse: 900, title: "Dune Champion", foe: 1.05, kin: 5 },
  { id: "B", fee: 520, purse: 1800, title: "Crownbreaker", foe: 1.15, kin: 6 },
  { id: "A", fee: 900, purse: 3200, title: "Arena Lord", foe: 1.25, kin: 6 },
  { id: "S", fee: 1500, purse: 6000, title: "Grand Champion", foe: 1.4, kin: 7 },
];
const CIDX = Object.fromEntries(CLASSES.map((c, i) => [c.id, i]));
const DAYS_BETWEEN = 3; /* an event every third day */

/* ---- names --------------------------------------------------------------- */
const KIN_NAMES = [
  "Brack", "Marla", "Sable", "Odren", "Tavi", "Vex", "Hallin", "Yura", "Dorn", "Pell",
  "Ivo", "Kesh", "Rill", "Oona", "Garrick", "Nema", "Toll", "Vasha", "Corin", "Bex",
  "Halda", "Sorn", "Mirra", "Dace", "Kova", "Tamsin", "Orlo", "Wren", "Fenn", "Gilda",
];
const OWNERS = [
  "Marla Vane", "Old Hallin", "the Low Field", "Sera Dorn", "the Salt Rows", "Tobin Hask",
  "Widow Pell", "Ines of the Gate", "Garrick Sorn", "the Lantern Yard", "Kade Mirra",
  "Oona Rill", "the North Stair", "Tamsin Wren", "Dace Orlo", "the Ember Close",
];
const EPITHET = [
  "the Younger", "the Red", "of the Low Field", "the Patient", "of the Gate", "the Quick",
  "two-scars", "the Still", "of the Salt Rows", "the Loud", "of the Long Road", "the Quiet",
];

/* ---- save ---------------------------------------------------------------- */
function save() {
  const wy = WYLD();
  return wy && wy.save ? wy.save : null;
}
export function data() {
  const d = save();
  if (!d) return null;
  const c = d.colo510;
  if (!c || typeof c !== "object") d.colo510 = { open: ["E"], won: {}, titles: [], record: { wins: 0, losses: 0 } };
  const s = d.colo510;
  if (!Array.isArray(s.open) || !s.open.length) s.open = ["E"];
  if (!s.won || typeof s.won !== "object") s.won = {};
  if (!Array.isArray(s.titles)) s.titles = [];
  if (!s.record || typeof s.record !== "object") s.record = { wins: 0, losses: 0 };
  s.record.wins = s.record.wins | 0;
  s.record.losses = s.record.losses | 0;
  return s;
}

/* one game day is 1 440 s of clock (day-clock.js); the kin's age is seconds */
export function dayOf(d) {
  const s = d || save();
  return Math.max(0, Math.floor(((s && s.age) || 0) / 1440));
}
export function isEventDay(cls, d) {
  const i = CIDX[cls] == null ? 0 : CIDX[cls];
  return (dayOf(d) + i) % DAYS_BETWEEN === 0;
}
export function nextEventDay(cls, d) {
  const i = CIDX[cls] == null ? 0 : CIDX[cls];
  const today = dayOf(d);
  for (let k = 0; k < DAYS_BETWEEN * 2; k++) if ((today + k + i) % DAYS_BETWEEN === 0) return today + k;
  return today;
}
export function openClasses() {
  const c = data();
  return c ? c.open.slice() : ["E"];
}
export function badge() {
  const c = data();
  return c && c.titles.length ? c.titles[c.titles.length - 1].title : null;
}

/* ---- the entrants -------------------------------------------------------- */
function pool() {
  const wy = WYLD();
  const kin = (wy && wy.kin) || (typeof window !== "undefined" ? window.__wyld && window.__wyld.KIN : null) || {};
  const order = (typeof window !== "undefined" && window.__wyld && window.__wyld.KIN_ORDER) || [];
  const names = (order.length ? order : Object.keys(kin)).filter((k) => kin[k]);
  return names.length ? names : Object.keys(kin);
}

export function buildBracket(cls, opts) {
  const o = opts || {};
  const s = data();
  const d = save();
  const wy = WYLD();
  const idx = CIDX[cls] == null ? 0 : CIDX[cls];
  const day = o.day != null ? o.day : dayOf(d);
  const rand = rng(o.seed != null ? o.seed : day * 977 + idx * 131 + 11);
  const me = (wy && wy.stats ? wy.stats() : { level: 1, name: "your kin" }) || {};
  const myLevel = Math.max(1, (d && d.level) | 0 || me.level || 1);
  const names = pool();
  const levels = CLASSES[idx];
  const list = [];

  /* seven rivals: a species, a name of its own, an owner and a record */
  const taken = new Set();
  for (let i = 0; i < 7; i++) {
    let sp = names[Math.floor(rand() * names.length) % names.length] || "ember-drake";
    let guard = 0;
    while (taken.has(sp) && guard++ < 40) sp = names[Math.floor(rand() * names.length) % names.length] || sp;
    taken.add(sp);
    const wins = 1 + Math.floor(rand() * 11);
    const losses = Math.floor(rand() * 5);
    list.push({
      name: KIN_NAMES[Math.floor(rand() * KIN_NAMES.length) % KIN_NAMES.length] + " " + EPITHET[Math.floor(rand() * EPITHET.length) % EPITHET.length],
      species: sp,
      owner: OWNERS[Math.floor(rand() * OWNERS.length) % OWNERS.length],
      level: Math.max(2, Math.round(myLevel * levels.foe + rand() * 2 - 1)),
      wins,
      losses,
    });
  }

  /* me: my kin, my name, my record */
  const rec = s ? s.record : { wins: 0, losses: 0 };
  list.push({
    name: (d && d.name) || me.name || "your kin",
    species: (d && d.species) || "ember-drake",
    owner: (d && d.tamer) || "you",
    level: myLevel,
    wins: rec.wins,
    losses: rec.losses,
    mine: true,
  });

  /* seeds: wins count double, a loss takes one off, and the level helps */
  list.forEach((e) => {
    e.rating = e.wins * 2 - e.losses + e.level * 0.5;
  });
  list.sort((a, b) => b.rating - a.rating);
  list.forEach((e, i) => {
    e.seed = i + 1;
  });
  return { cls, day, round: 0, entrants: list, pairs: pairsOf(list), results: [], done: false };
}

/* 1 v 8, 2 v 7, 3 v 6, 4 v 5 */
function pairsOf(list) {
  const out = [];
  for (let i = 0; i < list.length / 2; i++) out.push([list[i], list[list.length - 1 - i]]);
  return out;
}
const ROUND_NAMES = ["Round of eight", "Semi-final", "The final"];

/* ---- one entrant as a fighter -------------------------------------------- */
function fighter(e) {
  if (e.mine) return { mine: true, name: e.name, level: e.level };
  return { species: e.species, level: e.level, title: e.name, owner: e.owner };
}

/* the state of the day's event */
const S = {
  cls: null,
  day: 0,
  bracket: null,
  round: 0,
  live: false,
  last: null,
  caller: "",
  log: [],
};

export function state() {
  const s = data();
  const b = S.bracket;
  return {
    cls: S.cls,
    day: dayOf(),
    open: s ? s.open.slice() : [],
    badge: badge(),
    live: S.live,
    round: S.round,
    roundName: b ? ROUND_NAMES[S.round] || "The final" : null,
    entrants: b
      ? b.entrants.map((e) => ({ seed: e.seed, name: e.name, species: e.species, owner: e.owner, wins: e.wins, losses: e.losses, level: e.level, mine: !!e.mine }))
      : [],
    results: b ? b.results.slice() : [],
    done: b ? b.done : false,
    last: S.last,
    titles: s ? s.titles.slice() : [],
    record: s ? { ...s.record } : { wins: 0, losses: 0 },
    caller: S.caller,
  };
}

/* ---- the lobby screen ---------------------------------------------------- */
function coin() {
  const d = save();
  return (d && d.coins) | 0;
}

export function openScreen() {
  const wy = WYLD();
  if (!wy || !wy.show) return false;
  const s = data();
  if (!s) return false;
  const today = dayOf();
  const rows = CLASSES.map((c) => {
    const open = s.open.indexOf(c.id) >= 0;
    const won = !!s.won[c.id];
    const ev = isEventDay(c.id);
    const nx = nextEventDay(c.id);
    return (
      `<div class="row"><span style="flex:1"><b>Class ${c.id}</b>${won ? " \xB7 won" : ""}<br>` +
      `<span class="mu" style="font-size:11.5px">${open ? "open" : "locked"} \xB7 entry ${c.fee} coins \xB7 purse ${c.purse} coins \xB7 title ${c.title}` +
      `${open ? ` \xB7 ${ev ? "meets today" : "next meet on day " + nx}` : ""}</span></span>` +
      `${open && ev ? `<button class="warm" data-colo="${c.id}">Enter</button>` : `<span class="mu">${open ? "day " + nx : "\u2014"}</span>`}</div>`
    );
  }).join("");
  const last = s.titles.length ? s.titles[s.titles.length - 1] : null;
  wy.show(
    `<h2>THE COLOSSEUM</h2>` +
      `<div class="row" style="display:block"><span class="mu">Eight kin in the sand. You fight your own bout while the other three are called. ` +
      `Win a class and the next one opens. Meets fall every ${DAYS_BETWEEN} days \u2014 today is day ${today}.` +
      `${last ? `<br><b>\u25C6 ${last.title}</b> \xB7 won in class ${last.cls} on day ${last.day}` : ""}</span></div>` +
      rows +
      `<div class="row"><span class="mu">Coins: <b>${coin()}</b> \xB7 record ${s.record.wins}\u2013${s.record.losses}</span></div>` +
      `<div class="row"><span class="mu" style="font-size:11px">A class only meets on its day. Train in between \u2014 or wait for the next meet.</span></div>` +
      (S.bracket && !S.bracket.done ? `<div class="row"><button class="warm" data-coloview="1">Back to the bracket</button></div>` : ""),
  );
  const body = document.getElementById("panelBody");
  if (body) {
    body.querySelectorAll("button[data-colo]").forEach((b) => {
      b.onclick = () => enter(b.dataset.colo, {});
    });
    const v = body.querySelector("button[data-coloview]");
    if (v) v.onclick = () => panelBracket();
  }
  return true;
}

/* ---- enter a class ------------------------------------------------------- */
export async function enter(cls, opts) {
  const o = opts || {};
  const wy = WYLD();
  const d = save();
  const s = data();
  if (!wy || !d || !s) return { ok: false, why: "no game" };
  if (CIDX[cls] == null) return { ok: false, why: "no class " + cls };
  if (s.open.indexOf(cls) < 0) return { ok: false, why: "class " + cls + " is still locked" };
  if (!o.force && !isEventDay(cls, d)) {
    wy.toast && wy.toast(`Class ${cls} does not meet today. Next meet: day ${nextEventDay(cls, d)}.`);
    return { ok: false, why: "not an event day", next: nextEventDay(cls, d) };
  }
  const c = CLASSES[CIDX[cls]];
  if ((d.coins | 0) < c.fee) {
    wy.toast && wy.toast(`${c.fee} coins to enter. You have ${d.coins | 0}.`);
    return { ok: false, why: "not enough coins", fee: c.fee, coins: d.coins | 0 };
  }
  if (S.bracket && !S.bracket.done) return { ok: false, why: "a bracket is already running" };
  d.coins = (d.coins | 0) - c.fee;
  wy.persist && wy.persist();
  S.cls = cls;
  S.day = dayOf(d);
  S.bracket = buildBracket(cls, { day: S.day, seed: o.seed });
  S.round = 0;
  S.last = null;
  S.log = [];
  S.caller = `The caller shouts: class ${cls} \u2014 eight kin, one sand.`;
  panelBracket();
  return { ok: true, fee: c.fee, coins: d.coins | 0, bracket: S.bracket.entrants.map((e) => ({ seed: e.seed, name: e.name, owner: e.owner, wins: e.wins, losses: e.losses, level: e.level, mine: !!e.mine })) };
}

/* ---- the bracket screen -------------------------------------------------- */
export function panelBracket() {
  const wy = WYLD();
  const b = S.bracket;
  if (!wy || !wy.show || !b) return false;
  const c = CLASSES[CIDX[b.cls]];
  const roundName = ROUND_NAMES[S.round] || "The final";
  const rows = b.entrants
    .map((e) => {
      const out = b.results.find((r) => r.loser === e.name);
      const through = b.results.some((r) => r.winner === e.name);
      return (
        `<div class="row"><span class="mu" style="width:22px">${e.seed}</span>` +
        `<span style="flex:1"><b>${e.name}</b>${e.mine ? " \xB7 <b style=\"color:#ffb066\">you</b>" : ""}<br>` +
        `<span class="mu" style="font-size:11px">${e.species} \xB7 owner ${e.owner} \xB7 ${e.wins}\u2013${e.losses} \xB7 Lv ${e.level}</span></span>` +
        `<span class="mu">${out ? "out" : through ? "\u2713" : "\u2014"}</span></div>`
      );
    })
    .join("");
  const pairs = b.pairs
    .map((p) => {
      const r = b.results.find((x) => x.round === S.round && (x.winner === p[0].name || x.winner === p[1].name));
      const a = r && r.winner === p[0].name;
      return `<div class="row"><span style="flex:1"><b>${p[0].name}</b> vs <b>${p[1].name}</b><br><span class="mu" style="font-size:11px">${r ? `${r.winner} wins in ${r.seconds}s` : "not called yet"}</span></span><span class="mu">${r ? (a ? ">" : "<") : "\xB7"}</span></div>`;
    })
    .join("");
  wy.show(
    `<h2>CLASS ${b.cls} \xB7 ${roundName.toUpperCase()}</h2>` +
      `<div class="row" style="display:block"><span class="mu">${S.caller || ""}</span></div>` +
      `<div class="row" style="display:block"><span class="mu">Entry ${c.fee} coins \xB7 purse ${c.purse} \xB7 title ${c.title} \xB7 coins now <b>${coin()}</b></span></div>` +
      `<div class="row" style="display:block"><span class="mu" style="letter-spacing:.14em;font-size:11px">THE EIGHT</span></div>` +
      rows +
      `<div class="row" style="display:block"><span class="mu" style="letter-spacing:.14em;font-size:11px">THIS ROUND</span></div>` +
      pairs +
      (b.done
        ? `<div class="row"><button class="warm" data-coloclose="1">Leave the sand</button></div>`
        : S.live
          ? `<div class="row"><span class="mu">Your bout is on the sand \u2014 fight it.</span></div>`
          : `<div class="row"><button class="warm" data-colofight="1">Fight your bout</button></div>`),
  );
  const body = document.getElementById("panelBody");
  if (body) {
    const f = body.querySelector("button[data-colofight]");
    if (f) f.onclick = () => playRound();
    const cl = body.querySelector("button[data-coloclose]");
    if (cl) cl.onclick = () => {
      try {
        wy.closePanel && wy.closePanel();
      } catch {}
    };
  }
  return true;
}

/* ---- the round: my bout real, the other three called --------------------- */
export async function playRound() {
  const wy = WYLD();
  const b = S.bracket;
  if (!wy || !b || b.done) return { ok: false };
  if (S.live) return { ok: false, why: "already fighting" };
  const ring = buildingRing();
  const me = b.entrants.find((e) => e.mine);
  const pair = b.pairs.find((p) => p[0] === me || p[1] === me);
  if (!pair) return { ok: false, why: "not in this round" };
  const foe = pair[0] === me ? pair[1] : pair[0];
  S.live = true;
  S.caller = `The caller: "${me.name}, owned by ${me.owner}, against ${foe.name} of ${foe.owner}!"`;
  panelBracket();
  wy.toast && wy.toast(`${me.name} vs ${foe.name} \u2014 fight!`);

  let mineResult;
  const live = b.cls === "E" || b.cls === "D" || b.cls === "C" || b.cls === "B" || b.cls === "A" || b.cls === "S";
  if (live) {
    const r = await liveBout({ ring, species: foe.species, level: foe.level, title: foe.name, waitMs: 150000 });
    mineResult = {
      round: S.round,
      winner: r.ok && r.won ? me.name : foe.name,
      loser: r.ok && r.won ? foe.name : me.name,
      seconds: r.seconds || 0,
      live: true,
      mine: true,
      ok: !!r.ok,
      why: r.why || null,
    };
  } else {
    const r = simulateBout(fighter(me), fighter(foe), 7 + S.round);
    mineResult = { round: S.round, winner: r.winner === "mine" ? me.name : foe.name, loser: r.winner === "mine" ? foe.name : me.name, seconds: r.seconds, live: false, mine: true };
  }
  b.results.push(mineResult);
  S.live = false;
  S.log.push(mineResult);

  /* the other three bouts of the round */
  for (const p of b.pairs) {
    if (p === pair) continue;
    const r = simulateBout(fighter(p[0]), fighter(p[1]), 13 + S.round * 5 + b.results.length);
    const winner = r.winner === "mine" ? p[0] : p[1];
    const loser = winner === p[0] ? p[1] : p[0];
    b.results.push({ round: S.round, winner: winner.name, loser: loser.name, seconds: r.seconds, live: false, mine: false });
  }

  if (mineResult.winner === foe.name) {
    /* I am out */
    b.done = true;
    const s = data();
    if (s) {
      s.record.losses++;
      wy.persist && wy.persist();
    }
    S.caller = `The caller: "${foe.name} takes it. Class ${b.cls} closes for you."`;
    S.last = { cls: b.cls, won: false, round: S.round, coins: coin() };
    panelBracket();
    return { ok: true, won: false, bracket: state() };
  }

  /* I go through */
  const winners = b.pairs.map((p) => {
    const r = b.results.find((x) => x.round === S.round && (x.winner === p[0].name || x.winner === p[1].name));
    return r.winner === p[0].name ? p[0] : p[1];
  });
  if (S.round >= 2) {
    /* the final is won */
    b.done = true;
    const c = CLASSES[CIDX[b.cls]];
    const d = save();
    const s = data();
    d.coins = (d.coins | 0) + c.purse;
    if (s) {
      s.record.wins++;
      s.won[b.cls] = (s.won[b.cls] | 0) + 1;
      s.titles.push({ cls: b.cls, title: c.title, day: dayOf(d) });
      const next = CLASSES[CIDX[b.cls] + 1];
      if (next && s.open.indexOf(next.id) < 0) s.open.push(next.id);
    }
    wy.persist && wy.persist();
    try {
      wy.sfx && wy.sfx("evolve");
    } catch {}
    S.caller = `The caller: "${me.name} wins class ${b.cls}! ${c.purse} coins and the title ${c.title}!"`;
    S.last = { cls: b.cls, won: true, purse: c.purse, title: c.title, coins: coin(), opened: s ? s.open.slice() : [] };
    panelBracket();
    return { ok: true, won: true, purse: c.purse, title: c.title, coins: d.coins | 0, opened: s ? s.open.slice() : [], bracket: state() };
  }

  /* next round */
  S.round++;
  b.pairs = pairsOf(winners);
  S.caller = `The caller: "${ROUND_NAMES[S.round]}. ${me.name} goes on."`;
  panelBracket();
  return { ok: true, won: true, round: S.round, bracket: state() };
}

/* ---- probe for a test ---------------------------------------------------- */
export function probe() {
  const s = data();
  const st = state();
  const c = CLASSES[CIDX[st.cls] || 0];
  return {
    day: dayOf(),
    classes: CLASSES.map((x) => {
      const idx = CIDX[x.id];
      return { id: x.id, open: s ? s.open.indexOf(x.id) >= 0 : false, fee: x.fee, purse: x.purse, title: x.title, eventDay: (dayOf() + idx) % DAYS_BETWEEN === 0, nextEventDay: nextEventDay(x.id) };
    }),
    class: st.cls,
    fee: c ? c.fee : null,
    purse: c ? c.purse : null,
    title: c ? c.title : null,
    bracket: st.entrants,
    round: st.round,
    roundName: st.roundName,
    results: st.results,
    live: st.live,
    done: st.done,
    last: st.last,
    caller: st.caller,
    badge: st.badge,
    titles: st.titles,
    record: st.record,
    coins: coin(),
    ring: buildingRing(),
    lot: TOWN_LOT || null, /* build 513: where it stands, and the clear air round it */
    building: BUILD.at || null,
  };
}

/* ---- the building -------------------------------------------------------- */
const BUILD = { at: null, group: null, door: null, sign: null, badgeMesh: null, board: null, crowd: 0, tri: 0 };
let RING = null;

/* Build 511 — the colosseum stands inside the town, on a street lot, not beside
   the ranch yard. The town's own prop group is the origin; the lot is the first
   free spot on the town's east side, and the door faces the street.

   The building is smaller now (R 5, sand r 3.6) so the bowl, its wall, the crowd
   and the gate fit inside the town's 19.5 m ring with a street between it and
   the houses. */
let TOWN_LOT = null;
export function townLot() {
  if (TOWN_LOT) return TOWN_LOT;
  const wy = WYLD();
  let g = null;
  try {
    g = wy && wy.scene ? wy.scene.getObjectByName("town-props") : null;
  } catch {}
  const base = g ? { x: g.position.x, z: g.position.z } : { x: 0, z: 0 };
  const R = 5;
  const segDist = (px, pz, b) => {
    const dx = b.bx - b.ax;
    const dz = b.bz - b.az;
    const len = dx * dx + dz * dz;
    let t = len > 0 ? ((px - b.ax) * dx + (pz - b.az) * dz) / len : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (b.ax + dx * t), pz - (b.az + dz * t));
  };
  /* build 513: `wy.blockers()` does not exist in this build, so the town's own
     props are read from the scene: every visible mesh inside the town ring is a
     blocker, except the colosseum's own group and the flat ground. */
  const props = [];
  try {
    const m = new THREE.Vector3();
    wy.scene.traverse((o) => {
      if (!o || !o.isMesh || o.visible === false) return;
      let root = o;
      while (root.parent && root.parent !== wy.scene) root = root.parent;
      if (root.name === "colosseum-group" || root.name === "colosseum-sign") return;
      o.getWorldPosition(m);
      if (m.y < 0.2 || m.y > 6) return;
      const d = Math.hypot(m.x - base.x, m.z - base.z);
      if (d < 2 || d > 30) return;
      props.push({ x: m.x, z: m.z });
    });
  } catch {}
  const clearance = (x, z) => {
    let best = 99;
    for (const p of props) {
      const d = Math.hypot(p.x - x, p.z - z);
      if (d < best) best = d;
    }
    return best;
  };
  /* a lot inside the town ring: walk a ring of radii and angles, keep the spot
     with the most room, and never take one the town's own props already use */
  let best = null;
  let bestAny = null;
  for (let rad = 6; rad <= 17; rad += 0.5) {
    for (let a = 0; a < 48; a++) {
      const th = (a / 48) * Math.PI * 2;
      const x = base.x + Math.cos(th) * rad;
      const z = base.z + Math.sin(th) * rad;
      const c = clearance(x, z);
      /* the door opens at z + 10.4; the street beyond it must be clear too */
      const doorZ = z + 10.4;
      const d1 = clearance(x, doorZ + 1.5);
      const d2 = clearance(x, doorZ + 4);
      const d3 = clearance(x, doorZ + 7);
      const street = Math.min(d1, d2, d3);
      const score = Math.min(c, street * 1.15) + rad * 0.05;
      if (!bestAny || c > bestAny.c) bestAny = { x, z, c, street, rad };
      if (c < R + 2.2) continue;   /* nothing inside 7.2 m of the ring centre */
      if (street < 2.6) continue;  /* the door opens onto open street */
      if (!best || score > best.score) best = { x, z, c, street, score, rad };
    }
  }
  const spot = best || bestAny || { x: base.x + 11, z: base.z + 2, c: clearance(base.x + 11, base.z + 2), street: 0, rad: 11 };
  TOWN_LOT = {
    x: +spot.x.toFixed(2),
    z: +spot.z.toFixed(2),
    r: R,
    base,
    clearance: +spot.c.toFixed(2),
    street: +(spot.street || 0).toFixed(2),
    props: props.length,
    meetsRule: !!best,
    fromTown: +Math.hypot(spot.x - base.x, spot.z - base.z).toFixed(2),
  };
  return TOWN_LOT;
}

function center() {
  const lot = townLot();
  return { x: lot.x, z: lot.z };
}

export function buildingRing() {
  if (!RING) {
    const c = center();
    RING = ringSpec({ x: c.x, z: c.z, r: 3.6, name: "The Colosseum", region: "town", slots: 3 });
    RING.gate = { x: 0, z: 5 + 4 };
  }
  return RING;
}

function canvasTex(w, h, draw) {
  try {
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const g = cv.getContext("2d");
    draw(g, w, h);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  } catch {
    return null;
  }
}

/* the painted crest on the sand: rings, spokes and a crowned kin head */
function crestTexture() {
  return canvasTex(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const cx = w / 2;
    const cy = h / 2;
    g.fillStyle = "#d9c9a3";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#8e2a24";
    g.lineWidth = 16;
    g.beginPath();
    g.arc(cx, cy, 236, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 7;
    g.beginPath();
    g.arc(cx, cy, 196, 0, Math.PI * 2);
    g.stroke();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      g.beginPath();
      g.moveTo(cx + Math.cos(a) * 200, cy + Math.sin(a) * 200);
      g.lineTo(cx + Math.cos(a) * 232, cy + Math.sin(a) * 232);
      g.stroke();
    }
    g.fillStyle = "#8e2a24";
    g.beginPath();
    g.arc(cx, cy, 120, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e8d9b4";
    g.beginPath();
    g.arc(cx, cy, 104, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#8e2a24";
    /* two horns and a snout: a kin head, cut in the sand */
    g.beginPath();
    g.moveTo(cx - 50, cy - 20);
    g.quadraticCurveTo(cx, cy - 110, cx + 50, cy - 20);
    g.quadraticCurveTo(cx + 20, cy + 10, cx, cy + 10);
    g.quadraticCurveTo(cx - 20, cy + 10, cx - 50, cy - 20);
    g.fill();
    g.beginPath();
    g.ellipse(cx, cy + 34, 44, 24, 0, 0, Math.PI * 2);
    g.fill();
  });
}

function signTexture(title, cls) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = "#241a16";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#c9a227";
    g.lineWidth = 10;
    g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = "#f0d48a";
    g.font = "bold 62px Georgia, serif";
    g.textAlign = "center";
    g.fillText("THE COLOSSEUM", w / 2, 96);
    g.fillStyle = "#cbbbd8";
    g.font = "600 28px Verdana, sans-serif";
    g.fillText(cls ? `CLASS ${cls} MEETS TODAY` : "NEXT MEET SOON", w / 2, 150);
    g.fillStyle = "#ffb066";
    g.font = "bold 30px Georgia, serif";
    g.fillText(title ? `\u25C6 ${title}` : "no title yet", w / 2, 206);
  });
}

function buildBuilding() {
  const wy = WYLD();
  if (!wy || !wy.scene) return false;
  if (BUILD.group) return true;
  const c = center();
  const y = (wy.ground && wy.ground(c.x, c.z)) || 0;
  const R = 5; /* build 511: a town building, so the bowl is 5 m, not 9 */
  const g = new THREE.Group();
  g.name = "colosseum-group"; /* build 513: the lot search skips its own meshes */
  g.name = "colo-510";

  const stone = new THREE.MeshStandardMaterial({ color: 0xb9a68a, roughness: 0.95, metalness: 0 });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0x8c7b64, roughness: 1, metalness: 0 });
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd9c39a, roughness: 1, metalness: 0 });
  const bannerMat = new THREE.MeshStandardMaterial({ color: 0x7d241f, roughness: 0.85, metalness: 0 });

  /* the sand floor */
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 48), sandMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(c.x, y + 0.03, c.z);
  g.add(floor);

  /* the crest on the sand */
  const crest = crestTexture();
  if (crest) {
    const cm = new THREE.MeshBasicMaterial({ map: crest, transparent: true, opacity: 0.95, depthWrite: false });
    const decal = new THREE.Mesh(new THREE.CircleGeometry(6.6, 48), cm);
    decal.rotation.x = -Math.PI / 2;
    decal.position.set(c.x, y + 0.05, c.z);
    g.add(decal);
  }

  /* the wall: a ring of stone blocks, and a gate arch on the near side */
  const blockGeo = new THREE.BoxGeometry(1.5, 1.5, 0.7);
  const N = 44;
  const wall = new THREE.InstancedMesh(blockGeo, stoneDark, N);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  let i = 0;
  for (let k = 0; k < N; k++) {
    const a = (k / N) * Math.PI * 2;
    /* leave the gate gap */
    if (Math.abs(((a + Math.PI / 2) % (Math.PI * 2)) - 0) < 0.16) continue;
    const px = c.x + Math.cos(a) * (R + 0.5);
    const pz = c.z + Math.sin(a) * (R + 0.5);
    q.setFromAxisAngle(up, -a + Math.PI / 2);
    m4.compose(new THREE.Vector3(px, y + 0.75, pz), q, new THREE.Vector3(1, 1, 1));
    wall.setMatrixAt(i++, m4);
  }
  wall.count = i;
  wall.instanceMatrix.needsUpdate = true;
  g.add(wall);

  /* three tiers of benches, each a shallow ring */
  for (let t = 0; t < 3; t++) {
    const rr = R + 2.2 + t * 1.8;
    const step = new THREE.Mesh(new THREE.CylinderGeometry(rr, rr, 0.75, 40, 1, true), t % 2 ? stone : stoneDark);
    step.position.set(c.x, y + 0.35 + t * 0.7, c.z);
    step.material.side = THREE.DoubleSide;
    g.add(step);
  }

  /* the crowd: twenty-four townsfolk on the benches */
  const bodies = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.22, 0.5, 3, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 24);
  const heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 6, 5), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), 24);
  const col = new THREE.Color();
  const cols = [0x8f3b31, 0x39506b, 0x5c6b39, 0x6a4a2c, 0x7a6a86, 0x9c7b3a];
  let ci = 0;
  const rnd = rng(4242);
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2 + rnd() * 0.12;
    const tier = Math.floor(rnd() * 3);
    const rr = R + 2.2 + tier * 1.8;
    const px = c.x + Math.cos(a) * rr;
    const pz = c.z + Math.sin(a) * rr;
    const py = y + 0.75 + tier * 0.7;
    q.setFromAxisAngle(up, -a + Math.PI);
    m4.compose(new THREE.Vector3(px, py + 0.45, pz), q, new THREE.Vector3(1, 1, 1));
    bodies.setMatrixAt(ci, m4);
    bodies.setColorAt(ci, col.setHex(cols[k % cols.length]));
    m4.compose(new THREE.Vector3(px, py + 0.92, pz), q, new THREE.Vector3(1, 1, 1));
    heads.setMatrixAt(ci, m4);
    heads.setColorAt(ci, col.setHex(0xd8b48f));
    ci++;
  }
  bodies.instanceMatrix.needsUpdate = true;
  if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  heads.instanceMatrix.needsUpdate = true;
  if (heads.instanceColor) heads.instanceColor.needsUpdate = true;
  g.add(bodies, heads);
  BUILD.crowd = ci;

  /* the gate arch and the door */
  const gateZ = c.z + R + 4;
  const legGeo = new THREE.BoxGeometry(1.1, 4.2, 1.1);
  for (const dx of [-1.9, 1.9]) {
    const leg = new THREE.Mesh(legGeo, stone);
    leg.position.set(c.x + dx, y + 2.1, gateZ);
    g.add(leg);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.9, 1.3), stone);
  lintel.position.set(c.x, y + 4.5, gateZ);
  g.add(lintel);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.9), new THREE.MeshStandardMaterial({ color: 0x2b1a14, roughness: 0.9 }));
  door.position.set(c.x, y + 1.95, gateZ + 0.05);
  g.add(door);
  BUILD.door = { x: c.x, z: gateZ + 1.4, y };

  /* two banners on the arch, and two braziers on the sand */
  for (const dx of [-3.4, 3.4]) {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.6), bannerMat);
    b.position.set(c.x + dx, y + 3.2, gateZ + 0.2);
    g.add(b);
  }
  for (const [dx, dz] of [[-6, 4], [6, 4]]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.32, 0.6, 8), stoneDark);
    bowl.position.set(c.x + dx, y + 0.9, c.z + dz);
    g.add(bowl);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.9, 6), new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.85 }));
    flame.position.set(c.x + dx, y + 1.5, c.z + dz);
    g.add(flame);
  }

  /* the sign over the gate: today's class and the kin's last title */
  const tex = signTexture(badge(), openClasses().slice(-1)[0]);
  if (tex) {
    BUILD.sign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
    BUILD.sign.name = "colosseum-sign";
    /* build 512: the sign hangs to the side of the gate, low, so the street
       sight line to the bowl and the ring is clear */
    BUILD.sign.position.set(c.x - 4.6, y + 4.1, gateZ - 0.2);
    BUILD.sign.rotation.y = -0.42;
    g.add(BUILD.sign);
  }

  /* the caller: one figure by the gate with an arm up */
  const callerMat = new THREE.MeshStandardMaterial({ color: 0x5b2a48, roughness: 0.9 });
  const caller = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.7, 3, 7), callerMat);
  caller.position.set(c.x - 3.2, y + 0.95, gateZ - 1.2);
  g.add(caller);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), callerMat);
  arm.position.set(c.x - 2.9, y + 1.75, gateZ - 1.2);
  arm.rotation.z = -0.7;
  g.add(arm);
  BUILD.board = caller;

  let tri = 0;
  g.traverse((o) => {
    const geo = o.geometry;
    if (!geo) return;
    tri += (geo.index ? geo.index.count : (geo.attributes.position ? geo.attributes.position.count : 0)) / 3 * (o.isInstancedMesh ? o.count : 1);
  });
  BUILD.tri = Math.round(tri);
  BUILD.at = { x: c.x, z: c.z, r: R, door: BUILD.door, tri: BUILD.tri, crowd: BUILD.crowd };
  g.position.y = 0;
  wy.scene.add(g);
  BUILD.group = g;
  return true;
}

/* keep the sign true: class of the day and the last title */
function repaintSign() {
  if (!BUILD.sign) return;
  const tex = signTexture(badge(), openClasses().slice(-1)[0]);
  if (tex) {
    BUILD.sign.material.map = tex;
    BUILD.sign.material.needsUpdate = true;
  }
}

/* ---- the door prompt ----------------------------------------------------- */
let prompt = null;
let near = false;
let booted = false;
let poll = 0;

function ensurePrompt() {
  if (prompt || typeof document === "undefined") return prompt;
  prompt = document.createElement("div");
  prompt.id = "coloPrompt";
  prompt.setAttribute(
    "style",
    "position:fixed;left:50%;transform:translateX(-50%);bottom:96px;z-index:40;display:none;padding:8px 14px;" +
      "border:1px solid #ffb06666;border-radius:12px;background:#1b1230e8;color:#ffe9c6;" +
      "font:600 12px/1.4 Verdana,sans-serif;letter-spacing:.09em;pointer-events:none",
  );
  prompt.textContent = "\u25C6 COLOSSEUM \u2014 press E";
  document.body.appendChild(prompt);
  return prompt;
}

function tick() {
  const page = typeof window !== "undefined" ? window.__wyld : null;
  const p = page && page.player && page.player.pos;
  if (!p || !BUILD.door) {
    if (prompt) prompt.style.display = "none";
    near = false;
    return;
  }
  const dd = Math.hypot(p.x - BUILD.door.x, p.z - BUILD.door.z);
  const isNear = dd < 4.5;
  if (isNear !== near) {
    near = isNear;
    const el = ensurePrompt();
    if (el) el.style.display = isNear ? "block" : "none";
  }
}

function onKey(e) {
  if (!near) return;
  const k = e.key;
  if (k === "e" || k === "E") {
    e.preventDefault();
    openScreen();
  }
}

/* the game's bridge has no `scene` key. This adds the page's own scene to every
   read of the bridge (the arena runner needs it to place a foe), without a touch
   on game.js. It is a getter swap on `window.__wyld` only. */
function patchBridge() {
  try {
    const wy = typeof window !== "undefined" && window.__wyld;
    if (!wy || !wy.w510) return false;
    const desc = Object.getOwnPropertyDescriptor(wy, "w510");
    if (!desc || !desc.get || desc.get.__c510) return true;
    const orig = desc.get;
    const get = function () {
      const base = orig.call(wy) || {};
      if (!base.scene && wy.scene) base.scene = wy.scene;
      return base;
    };
    get.__c510 = true;
    Object.defineProperty(wy, "w510", { get: get, configurable: true, enumerable: true });
    return true;
  } catch {
    return false;
  }
}

export function boot() {
  if (booted || typeof window === "undefined" || typeof document === "undefined") return false;
  booted = true;
  patchBridge();
  const start = () => {
    if (buildBuilding()) {
      repaintSign();
      clearInterval(poll);
    }
  };
  start();
  poll = setInterval(start, 1500);
  setTimeout(() => clearInterval(poll), 120000);
  setInterval(tick, 250);
  window.addEventListener("keydown", onKey);
  try {
    window.__C510 = { CLASSES, openScreen, buildBracket, enter, state, probe, playRound, panelBracket, boot };
  } catch {}
  return true;
}

export default { CLASSES, boot, openScreen, buildBracket, enter, playRound, state, probe, data, dayOf, isEventDay, nextEventDay, buildingRing };
