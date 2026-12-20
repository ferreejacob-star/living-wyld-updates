/* Build 496 — the kin's life.
   One game day is 24 real minutes. Age is kept in minutes on the save, so a
   closed tab is not a life and a long session is.

   Fledgling 0 · Seasoned day 20 · Legendary day 60 · Mythic day 120 · the end day 200.
   A stage is earned by care, not by the clock: the clock opens a door, care opens it.
   God is a rare ascent from Mythic in days 180 to 199, never announced, never bought.

   No art, no scene object: numbers and one small line of text.
*/

export const MIN_PER_DAY = 24;      /* one game day = 24 real minutes */
export const HOURS_PER_DAY = MIN_PER_DAY / 60;
export const DAY_END = 200;
export const WARN_DAYS = 10;

export const STAGES = [
  { id: "fledgling", at: 0, gate: 0, label: "Fledgling" },
  { id: "seasoned", at: 20, gate: 0.18, label: "Seasoned" },
  { id: "legendary", at: 60, gate: 0.42, label: "Legendary" },
  { id: "mythic", at: 120, gate: 0.82, label: "Mythic" },
];
export const GOD = { from: 130, to: 199, chance: 0.0015, joy: 70, disc: 70, bond: 95, care: 0.96 };

const n = (v, d = 0) => (typeof v === "number" && isFinite(v) ? v : d);
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/* care: the only way up. right food and care, fights beside you, the bond, and
   the two numbers a careless keeper lets fall — joy and discipline. */
export function care(save) {
  const s = save || {};
  const c = clamp01(n(s.care) / 16);
  const f = clamp01(n(s.wins) / 12);
  const b = clamp01(n(s.bond) / 100);
  const j = clamp01(n(s.joy, 55) / 100);
  const q = clamp01(n(s.disc, 35) / 100);
  const t = clamp01(n(s.trained) / 10);
  return 0.32 * c + 0.16 * f + 0.26 * b + 0.09 * j + 0.09 * q + 0.08 * t;
}

export function dayOf(save) {
  return Math.floor(n(save && save.ageMin) / MIN_PER_DAY);
}
export function ageText(save) {
  const m = n(save && save.ageMin);
  const d = Math.floor(m / MIN_PER_DAY);
  const h = Math.floor(((m % MIN_PER_DAY) / MIN_PER_DAY) * 24);
  return d + (d === 1 ? " day" : " days") + " · " + h + " h";
}
export function stageIndex(save) {
  const day = dayOf(save), care_ = care(save);
  let i = 0;
  for (let k = 1; k < STAGES.length; k++) if (day >= STAGES[k].at && care_ >= STAGES[k].gate) i = k;
  return i;
}
export function nextGate(save) {
  const i = stageIndex(save), day = dayOf(save), care_ = care(save);
  for (let k = i + 1; k < STAGES.length; k++) {
    const s = STAGES[k];
    const needDay = Math.max(0, s.at - day), needCare = Math.max(0, s.gate - care_);
    if (needDay > 0 || needCare > 0) return { stage: s, needDay, needCare, day, care: care_ };
  }
  return null;
}
export function hoursTo(day) { return +(day * HOURS_PER_DAY).toFixed(1); }

/* god: only from Mythic, only in days 90 to 100, only with the numbers held. */
export function godEligible(save) {
  const s = save || {};
  if (!s.godWanted && false) return false;
  const day = dayOf(s), st = stageIndex(s);
  if (st < 3 || s.lifeStage !== "mythic") return false;
  if (day < GOD.from || day >= GOD.to) return false;
  if (n(s.joy, 55) < GOD.joy || n(s.disc, 35) < GOD.disc) return false;
  if (n(s.bond) < GOD.bond) return false;
  if (care(s) < GOD.care) return false;
  return true;
}
export function godRoll(rand, save) {
  if (!godEligible(save)) return false;
  return (rand == null ? Math.random() : rand) < GOD.chance;
}

/* the tick: age in real minutes, at most 10 a call, scaled by the debug scale */
export function advance(save, realMs, scale) {
  const s = save;
  if (!s) return { mins: 0, day: 0 };
  const k = typeof scale === "number" && scale > 0 ? scale : 1;
  const add = (Math.max(0, realMs) / 60000) * k;
  s.ageMin = n(s.ageMin) + add;
  return { mins: add, day: dayOf(s) };
}

export function stageLabel(save) {
  if (save && save.lifeGod) return "God";
  if (save && save.lifeEnded) return "Ascended";
  return STAGES[stageIndex(save)].label;
}

/* ---- the page side ---------------------------------------------------------- */
const S = { booted: false, scale: 1, lastRollDay: -1, last: 0, godTries: 0, ends: 0, stones: 0 };

function save() { try { return window.__wyld && window.__wyld.save; } catch { return null; } }

function kinPanel() {
  try { return document.getElementById("kinCard") || document.getElementById("panelBody"); } catch { return null; }
}

function paint() {
  const d = save();
  const host = kinPanel();
  if (!d || !host) return;
  let el = document.getElementById("age496");
  if (!el || !el.isConnected) {
    el = document.createElement("div");
    el.id = "age496";
    el.style.cssText = "margin:6px 0 2px;font:11px/1.5 Verdana,sans-serif;letter-spacing:.06em;color:#c9b8a0";
    try { host.appendChild(el); } catch { return; }
  }
  const day = dayOf(d);
  const warn = day >= DAY_END - WARN_DAYS;
  el.textContent = "AGE " + ageText(d) + " · " + stageLabel(d).toUpperCase() +
    (warn ? " · " + (DAY_END - day) + " DAYS LEFT" : "");
  el.style.color = warn ? "#e8b47a" : "#c9b8a0";
}

/* the end: a glow, then a record. The chronicle keeps the name, the ranch keeps a stone. */
function endLife(d) {
  if (!d || d.lifeEnded) return false;
  d.lifeEnded = true;
  d.lifeEndedDay = dayOf(d);
  d.stones = d.stones || [];
  const stone = {
    name: d.name || "A kin",
    species: d.species || "",
    stage: stageLabel(d),
    days: dayOf(d),
    colour: d.colour || d.tint || null,
  };
  d.stones.push(stone);
  if (d.stones.length > 24) d.stones.shift();
  S.stones = d.stones.length;
  try { window.__WYLD_LIFE_NOTE && window.__WYLD_LIFE_NOTE({ kind: "end", stone }); } catch {}
  try {
    const g = document.createElement("div");
    g.id = "lifeEnd496";
    g.style.cssText = "position:fixed;inset:0;background:radial-gradient(circle at 50% 60%,rgba(255,214,160,.35),rgba(12,7,22,.92) 60%);z-index:24;pointer-events:none;transition:opacity 2.4s ease;opacity:1";
    (document.body || document.documentElement).appendChild(g);
    setTimeout(() => { g.style.opacity = "0"; }, 2600);
    setTimeout(() => { try { g.remove(); } catch {} }, 5400);
  } catch {}
  S.ends++;
  return true;
}

export function lifeTick(dtMs) {
  const d = save();
  if (!d) return null;
  const r = advance(d, dtMs, S.scale);
  const st = STAGES[stageIndex(d)];
  if (d.lifeStage !== st.id) {
    if (st.id !== "fledgling" || !d.lifeStage) {
      d.lifeStage = st.id;
      try { window.__WYLD_LIFE_NOTE && window.__WYLD_LIFE_NOTE({ kind: "stage", stage: st.id, day: dayOf(d) }); } catch {}
    }
  }
  /* one roll a day, never more: 3% a day in the window */
  if (!d.lifeGod && dayOf(d) !== S.lastRollDay) {
    S.lastRollDay = dayOf(d);
    if (godEligible(d)) { S.godTries++; if (godRoll(null, d)) { d.lifeGod = d.lifeGod || "the wyld"; d.lifeGodDay = dayOf(d); } }
  }
  if (dayOf(d) >= DAY_END) { d.ageMin = Math.min(d.ageMin, DAY_END * MIN_PER_DAY); if (!d.lifeEnded) endLife(d); }
  paint();
  return { day: dayOf(d), stage: stageLabel(d), care: +care(d).toFixed(3), god: !!d.lifeGod };
}

export function probe() {
  const d = save() || {};
  return { booted: S.booted, scale: S.scale, day: dayOf(d), ageMin: +(n(d.ageMin)).toFixed(1), stage: stageLabel(d),
    care: +care(d).toFixed(3), next: nextGate(d), godEligible: godEligible(d), godTries: S.godTries, god: !!d.lifeGod,
    ended: !!d.lifeEnded, stones: S.stones, ends: S.ends, warn: dayOf(d) >= DAY_END - WARN_DAYS };
}
export function setScale(k) { S.scale = Math.max(0.0001, Number(k) || 1); return S.scale; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  try { window.__WYLD_LIFE = { probe, setScale, care, dayOf, stageLabel, stageIndex, STAGES, GOD, endLife, advance, godRoll, godEligible, hoursTo }; } catch {}
  let last = performance.now();
  setInterval(() => {
    const now = performance.now();
    const dt = Math.min(120000, now - last);
    last = now;
    try { lifeTick(dt); } catch {}
  }, 1000);
  return true;
}
export default { boot, probe, setScale, care, dayOf, stageLabel, stageIndex, STAGES, GOD, endLife, advance, godRoll, godEligible, hoursTo };
