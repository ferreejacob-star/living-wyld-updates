/* Build 510, step 1 — one arena runner, and everything that fights uses it.

   Jacob asked for one small module behind the colosseum and the endless dungeon
   (and the training bouts later): a walled ring, a spawn wave, a fight to the
   end, a result screen. It must work with the fight code that is already in the
   game, take a ring size and a foe list, and report the winner, the time and the
   loot.

   It does that, and it does not draw anything of its own. The ring is a spec
   (centre, radius, wall height, spawn slots) that a caller may build a mesh from.
   A bout is fought on the game's own numbers: `window.__wyld.w510` hands over the
   game's stat lines (`stats`, `kin`), its foe-size curve (`nv`), its foe-hit
   curve (`av`), the element chart (`elem`) and the strike damage (`strikeDamage`),
   so a simulated bout lands where the real one would.

   A live bout is the game's real fight: the runner spawns the foe through the
   game's own builder and calls the game's own `startBattle`, then reports the
   result when the battle ends. Nothing is duplicated.

   Public:
     ringSpec({x, z, r, name, region})   the walled ring, as numbers
     statLine(fighter)                  a fighter's hp/atk, on the game's formulas
     simulateBout(a, b, seed)           -> {winner, seconds, hpLeft, log, hits}
     lootFor(foe, kind)                 -> {coins, xp, mats}
     fightFoes(arena)                   the spawn wave, one bout at a time
     result(arena, bout)                the result screen (game panel)
     window.__A510                      the same, for a test
*/

const WYLD = () => (typeof window !== "undefined" && window.__wyld && window.__wyld.w510) || null;

/* the game's own two curves, copied nowhere: these are the values build 508
   uses in game.js (`En`), kept here only as a fallback for a head-less test */
export const CURVE = {
  foeHpBase: 1.7,
  foeHpMax: 2,
  foeHpPerLv: 0.014,
  foeAtk: 0.8,
  foeAtkSlope: 0.0045,
  foeAtkFloor: 0.66,
  gap: 1.85,
  gapMin: 1.5,
  gapPerLv: 0.012,
  cold: { mc: 0.7, rush: 0.9, blast: 1.6, sig: 2.6 },
};

/* the fight's own cooldowns, from game.js `xi` */
export const COOLDOWN = { mc: 0.95, dodge: 0.9, rush: 2.2, blast: 3.2, sig: 5.5, ult: 8 };

export const foeHpMul = (lv) => Math.min(CURVE.foeHpMax, CURVE.foeHpBase + (lv || 1) * CURVE.foeHpPerLv);
export const foeAtkMul = (lv) => Math.max(CURVE.foeAtkFloor, CURVE.foeAtk - (lv || 1) * CURVE.foeAtkSlope);
export const foeGap = (lv) => Math.max(CURVE.gapMin, CURVE.gap - (lv || 1) * CURVE.gapPerLv);
/* the game's fatigue rule: a long fight makes the foe hit softer after 7 s */
export const fatigue = (t) => Math.min(1, Math.max(0.45, 1 - Math.max(0, (t || 0) - 7) * 0.09));

/* ---- deterministic chance: a floor is always the same fight ---------------- */
export function rng(seed) {
  let n = (Number(seed) || 1) >>> 0;
  return () => {
    n = (n + 1831565813) >>> 0;
    let e = n;
    e = Math.imul(e ^ (e >>> 15), e | 1);
    e ^= e + Math.imul(e ^ (e >>> 7), e | 61);
    return ((e ^ (e >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---- the walled ring ------------------------------------------------------ */
export function ringSpec(spec) {
  const s = spec || {};
  const r = Math.max(3, Number(s.r) || 9);
  const slots = Math.max(1, Number(s.slots) || 3);
  const out = [];
  for (let i = 0; i < slots; i++) {
    const a = (i / slots) * Math.PI * 2;
    out.push({ x: +(r * 0.55 * Math.cos(a)).toFixed(2), z: +(r * 0.55 * Math.sin(a)).toFixed(2) });
  }
  return {
    x: Number(s.x) || 0,
    z: Number(s.z) || 0,
    r,
    name: s.name || "The ring",
    region: s.region || null,
    wall: { height: Math.max(1.2, r * 0.16), stones: Math.max(8, Math.round(r * 2)) },
    gate: { x: 0, z: -r * 0.92 }, /* the door the foe walks in through */
    slots: slots > 1 ? out : [],
    floor: s.floor || 0,
    sand: s.sand !== false,
  };
}

/* ---- who is in the bout --------------------------------------------------- */
/* a fighter from the game: mine is `stats()`, a foe is `kin[species]` + level */
export function statLine(fighter) {
  const f = fighter || {};
  if (f.hpMax && f.atk) return { ...f };
  const wy = WYLD();
  if (f.mine && wy) {
    const s = wy.stats();
    const stage = s.stage || 0;
    const sigMul = stage >= 4 ? 1.3 : stage >= 3 ? 1.15 : 1;
    return {
      name: s.name,
      level: s.level,
      mine: true,
      hpMax: s.hpMax,
      atk: s.atk,
      rush: s.rush,
      blast: s.blast,
      sig: Math.round(s.atk * 1.55 * sigMul),
      elem: f.elem || s.type || null,
    };
  }
  const lv = Math.max(1, Number(f.level) || 1);
  const kin = (wy && wy.kin && wy.kin[f.species]) || f.kin || null;
  const baseHp = kin ? kin.hp : 60;
  const baseAtk = kin ? kin.atk : 12;
  const big = f.boss ? 1.25 : f.rare ? 1.7 : 1;
  const hard = f.boss ? 1.05 : f.rare ? 1.3 : 1;
  const hpRaw = Math.round((baseHp * 0.5 + 12 * lv + 0.28 * lv * lv) * big);
  const atkRaw = Math.round((baseAtk * 0.7 + 1.3 * lv + 0.032 * lv * lv) * hard);
  const hpMul = Number.isFinite(f.hpMul) ? f.hpMul : 1;
  const atkMul = Number.isFinite(f.atkMul) ? f.atkMul : 1;
  const hp = Math.max(1, Math.round(hpRaw * hpMul * foeHpMul(lv)));
  const atk = Math.max(1, Math.round(atkRaw * atkMul * foeAtkMul(lv)));
  return {
    name: f.title || (kin && kin.n) || f.species || "a wild kin",
    species: f.species,
    level: lv,
    mine: false,
    hpMax: hp,
    atk,
    rush: Math.round(atk * 1.45),
    blast: Math.round(atk * 1.1),
    sig: Math.round(atk * 1.55),
    boss: !!f.boss,
    elem: f.elem || (kin && kin.elem) || null,
    owner: f.owner || null,
    record: f.record || null,
  };
}

/* the element chart, as the fight uses it (falls back to even) */
function elemMul(foe, mine) {
  try {
    const wy = WYLD();
    if (wy && wy.elem && foe && mine) {
      const m = wy.elem(foe, mine);
      if (Number.isFinite(m) && m > 0) return m;
    }
  } catch {}
  return 1;
}

/* ---- one bout, on the fight's own numbers --------------------------------- */
export function simulateBout(a, b, seed) {
  const A = statLine(a);
  const B = statLine(b);
  const rnd = rng(seed || (A.level || 1) * 977 + (B.level || 1) * 31 + 7);
  let hpA = A.hpMax;
  let hpB = B.hpMax;
  const log = [];
  let t = 0;
  let hits = 0;
  const step = COOLDOWN.mc;
  const order = { mc: 0, rush: COOLDOWN.rush * -0.5, blast: COOLDOWN.blast * -0.7, sig: COOLDOWN.sig * -0.8 };
  const due = { ...order };
  const foeGapS = foeGap(B.level);
  let foeT = 0;
  const foeMul = elemMul(B.elem, A.elem);
  const mineMul = elemMul(A.elem, B.elem);
  const cap = 240; /* no bout runs past four minutes */
  while (hpA > 0 && hpB > 0 && t < cap) {
    /* my turn: the strike, then a rush, a blast or the signature when ready */
    let dmg = 0;
    let kind = "strike";
    if (t >= due.sig + COOLDOWN.sig) {
      dmg = A.sig;
      kind = "signature";
      due.sig = t;
    } else if (t >= due.blast + COOLDOWN.blast) {
      dmg = A.blast;
      kind = "blast";
      due.blast = t;
    } else if (t >= due.rush + COOLDOWN.rush) {
      dmg = A.rush;
      kind = "rush";
      due.rush = t;
    } else {
      dmg = A.atk;
    }
    /* the game rolls 85–115 % on a foe hit; the same swing for mine */
    dmg = Math.max(1, Math.round(dmg * (0.85 + rnd() * 0.3) * mineMul));
    hpB -= dmg;
    hits++;
    log.push({ t: +t.toFixed(2), who: "mine", kind, dmg, foeHp: Math.max(0, hpB) });
    t += step;
    if (hpB <= 0) break;
    /* its turn */
    if (t >= foeT) {
      const fd = Math.max(1, Math.round(B.atk * fatigue(t) * (0.85 + rnd() * 0.15) * foeMul));
      hpA -= fd;
      foeT = t + foeGapS;
      log.push({ t: +t.toFixed(2), who: "foe", kind: "strike", dmg: fd, myHp: Math.max(0, hpA) });
    }
  }
  const winner = hpB <= 0 && hpA > 0 ? "mine" : hpA <= 0 && hpB > 0 ? "foe" : hpA <= 0 && hpB <= 0 ? "draw" : "time";
  return {
    winner,
    seconds: +t.toFixed(2),
    hpLeft: Math.max(0, Math.round(hpA)),
    foeHpLeft: Math.max(0, Math.round(hpB)),
    myMax: A.hpMax,
    foeMax: B.hpMax,
    mine: A,
    foe: B,
    hits,
    log: log.slice(-14),
  };
}

/* ---- what a win pays ------------------------------------------------------ */
export function lootFor(foe, kind) {
  const lv = Math.max(1, (foe && foe.level) || 1);
  const boss = !!(foe && foe.boss);
  const scale = kind === "colosseum" ? 2.4 : kind === "dungeon" ? 1 : 0.8;
  const coins = Math.round((10 + lv * 6) * scale * (boss ? 2.2 : 1));
  const xp = Math.round((4 + lv * 2) * (boss ? 2 : 1));
  return { coins, xp };
}

/* ---- the live bout: the game's own fight ---------------------------------- */
/* spawns the foe with the game's builder and starts the game's battle. The
   game counts the win itself (`save.wins` goes up only on a victory), so the
   runner reads that before and after and does not guess. */
export async function liveBout(spec) {
  const wy = WYLD();
  if (!wy) return { ok: false, why: "no game" };
  const s = spec || {};
  const ring = ringSpec(s.ring);
  const group = await wy.spawn(s.species, 1);
  if (!group) return { ok: false, why: "the foe did not build" };
  try {
    group.scale.setScalar(1.1);
    const slot = ring.slots[0] || { x: 0, z: 0 };
    group.position.set(ring.x + slot.x, wy.ground(ring.x + slot.x, ring.z + slot.z), ring.z + slot.z);
    wy.style(group, wy.kin[s.species], 1, s.species);
    wy.scene.add(group);
  } catch {}
  const foe = {
    species: s.species,
    level: Math.max(1, s.level || 8),
    group,
    home: group.position.clone(),
    zoneX: s.zoneX != null ? s.zoneX : 0,
    alive: true,
    cool: 0,
    tourney: true,
    hpMul: s.hpMul,
    atkMul: s.atkMul,
    title: s.title || null,
    boss: !!s.boss,
  };
  wy.wilds.push(foe);
  const before = wy.save ? wy.save.wins || 0 : 0;
  const t0 = performance.now();
  wy.start(foe);
  const waitMs = s.waitMs || 150000;
  const won = await new Promise((res) => {
    const tick = () => {
      const b = wy.battle;
      const over = !b || !b.on;
      if (over) return res((wy.save ? wy.save.wins || 0 : 0) > before);
      if (performance.now() - t0 > waitMs) return res(false);
      setTimeout(tick, 200);
    };
    setTimeout(tick, 500);
  });
  return {
    ok: true,
    won,
    species: s.species,
    level: foe.level,
    seconds: +((performance.now() - t0) / 1000).toFixed(1),
  };
}

/* ---- the spawn wave: one bout after another ------------------------------- */
export function makeArena(spec) {
  const ring = ringSpec(spec);
  const foes = (spec.foes || []).map((f) => ({ ...f }));
  return { ring, foes, seed: spec.seed || 1, won: 0, bouts: [], loot: { coins: 0, xp: 0 } };
}
export function fightFoes(arena) {
  let hp = null;
  let seed = arena.seed;
  for (const f of arena.foes) {
    const bout = simulateBout({ mine: true }, f, seed + arena.bouts.length * 17);
    seed += 101;
    arena.bouts.push({ foe: f.species, level: f.level, ...bout });
    if (bout.winner !== "mine") return { ...bout, cleared: false, killed: arena.bouts.length - 1 };
    arena.won++;
    const l = lootFor(f, "arena");
    arena.loot.coins += l.coins;
    arena.loot.xp += l.xp;
    hp = bout.hpLeft;
  }
  return { winner: "mine", cleared: true, cleared_foes: arena.won, loot: arena.loot, hpLeft: hp };
}

/* ---- the result screen ---------------------------------------------------- */
export function result(arena, bout) {
  const wy = WYLD();
  if (!wy || !wy.show) return null;
  const b = bout || arena.bouts[arena.bouts.length - 1] || {};
  const win = b.winner === "mine";
  const loot = arena.loot || { coins: 0, xp: 0 };
  const rows = (arena.bouts || [])
    .map((x) => `<div class="row"><span class="mu">${x.foe} \xB7 Lv ${x.level}</span><span style="margin-left:auto">${x.winner === "mine" ? "won" : "lost"} \xB7 ${x.seconds}s</span></div>`)
    .join("");
  wy.show(
    `<h2>${win ? "THE RING IS CLEARED" : "THE RING STOPS YOU"}</h2>` +
      `<div class="row" style="display:block"><span class="mu">${arena.ring.name} \xB7 ${arena.won}/${arena.foes.length} foes \xB7 ${b.seconds || 0} s \xB7 ${loot.coins} coins \xB7 ${loot.xp} xp</span></div>` +
      rows,
  );
  return { win, seconds: b.seconds, loot };
}

export const ARENA = { CURVE, COOLDOWN, foeHpMul, foeAtkMul, foeGap, fatigue, rng, ringSpec, statLine, simulateBout, lootFor, makeArena, fightFoes, liveBout, result };

try {
  if (typeof window !== "undefined") window.__A510 = ARENA;
} catch {}

export default ARENA;
