/* Build 514 — the headless sim harness.

   The machine draws 0.1 to 3.9 frames a second, so anything that waits for real
   frames cannot finish. This harness takes the game's own loop away from the
   browser: `requestAnimationFrame` becomes a queue, `performance.now` becomes a
   virtual clock, and the draw is turned off. A step then costs the game's update
   only, and the clock moves exactly 16.6 ms.

   It re-implements no rule. The same loop, the same battle, the same panels run.

     __SIM.install()          take the loop, draw off, virtual clock
     __SIM.step(n)            n steps at once
     __SIM.pump(n, yieldMs)   the same, in chunks, so real timers can fire
     __SIM.waitReal(ms)       step while real time passes, for timed scenes
     __SIM.speed()            steps a second
     __SIM.report()           every run, with its numbers
*/

const STEP = 16.6;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now0 = typeof performance !== "undefined" ? performance.now.bind(performance) : () => Date.now();

const sim = { on: false, queue: [], vtime: 0, t0: 0, startReal: 0, steps: 0, errors: [], reports: [], renderOff: false, draw: null, realNow: now0 };

const G = () => (typeof window !== "undefined" && window.__wyld) || null;
const W = () => {
  const g = G();
  return g && g.w510 ? g.w510 : null;
};
const D = () => (typeof window !== "undefined" && window.__D513) || null;
const M = () => (typeof window !== "undefined" && window.__M513) || null;
const C = () => (typeof window !== "undefined" && window.__C513) || null;
const R = () => (typeof window !== "undefined" && window.__R512) || null;
const F = () => (typeof window !== "undefined" && window.__F513) || null;
const CO = () => (typeof window !== "undefined" && window.__C510) || null;
const P = () => (typeof window !== "undefined" && window.__P514) || null;

function install() {
  const g = G();
  if (!g) return { ok: false, why: "no game" };
  if (sim.on) return { ok: true, already: true, draw: sim.renderOff ? "off" : "on" };
  sim.t0 = now0();
  sim.startReal = sim.t0;
  sim.vtime = sim.t0;
  try {
    Object.defineProperty(performance, "now", { value: () => sim.vtime, configurable: true, writable: true });
  } catch (e) {
    sim.errors.push("clock: " + e.message);
  }
  sim.queue = [];
  window.requestAnimationFrame = (cb) => {
    sim.queue.push(cb);
    return sim.queue.length;
  };
  window.cancelAnimationFrame = () => {};
  drawOff();
  sim.on = true;
  return { ok: true, clock: "virtual", draw: sim.renderOff ? "off" : "on" };
}

function drawOff() {
  const g = G();
  try {
    if (g && g.renderer && !sim.renderOff) {
      sim.draw = sim.draw || g.renderer.render.bind(g.renderer);
      g.renderer.render = () => {};
      sim.renderOff = true;
    }
  } catch (e) {
    sim.errors.push("draw: " + e.message);
  }
  return sim.renderOff;
}

function restoreRender() {
  const g = G();
  try {
    if (g && g.renderer && sim.renderOff) {
      g.renderer.render = sim.draw || (() => {});
      sim.renderOff = false;
    }
  } catch {}
  return !sim.renderOff;
}

function step(n) {
  const count = Math.max(1, n | 0);
  let ran = 0;
  for (let i = 0; i < count; i++) {
    const due = sim.queue.splice(0, sim.queue.length);
    /* the clock runs on the steps, and never falls behind the wall clock: a
       scene that waits on a timer of its own still comes round. */
    sim.vtime = Math.max(sim.vtime + STEP, sim.t0 + (now0() - sim.startReal));
    sim.steps++;
    for (const cb of due) {
      try {
        cb(sim.vtime);
        ran++;
      } catch (e) {
        if (sim.errors.length < 40) sim.errors.push(String((e && e.message) || e).slice(0, 180));
      }
    }
  }
  return { steps: count, callbacks: ran, seconds: seconds(), tick: window.__WYLD_TICK };
}

async function pump(n, yieldMs) {
  const total = Math.max(1, n | 0);
  let done = 0;
  while (done < total) {
    const k = Math.min(80, total - done);
    step(k);
    done += k;
    if (yieldMs === 0) await Promise.resolve();
    else await sleep(yieldMs || 1);
  }
  return done;
}

/* step while real time passes: a scene drawn on setTimeout can finish too */
async function waitReal(ms) {
  const t = now0();
  while (now0() - t < ms) {
    step(20);
    await sleep(20);
  }
  return +((now0() - t) / 1000).toFixed(2);
}

const seconds = () => +((sim.vtime - sim.t0) / 1000).toFixed(2);

/* ---- the buttons ------------------------------------------------------ */
function pressStrike() {
  /* the battle bar's own Tamer strike. The bar disables the button while it
     cools; the handler behind it still holds the real rule (it checks the
     cooldown), so it is called the way a press calls it. */
  let hit = false;
  try {
    const bm = document.querySelector('#bMoves [data-m="mc"]');
    if (bm) {
      if (typeof bm.onclick === "function") {
        bm.onclick();
        hit = true;
      } else if (!bm.disabled) {
        bm.click();
        hit = true;
      }
    }
  } catch {}
  try {
    const b = document.getElementById("skAttack") || document.getElementById("btnStrike");
    if (b) b.click();
  } catch {}
  return hit;
}

function pressSkill(k) {
  try {
    const b = document.getElementById("sk" + k.charAt(0).toUpperCase() + k.slice(1));
    if (b) {
      b.click();
      return true;
    }
  } catch {}
  return false;
}

/* ---- getting a wild kin in front of you ------------------------------- */
async function openBout(spec) {
  const g = G();
  const A = (() => {
    try {
      return window.__A510 || null;
    } catch {
      return null;
    }
  })();
  if (!g || !W() || !A) return { ok: false, why: "no arena runner" };
  if (!sim.on) install();
  try {
    F() && F().closeAll();
  } catch {}
  try {
    for (const id of ["dexPanel", "storyCard"]) {
      const e = document.getElementById(id);
      if (e) e.style.display = "none";
    }
  } catch {}
  await sleep(250);
  const y = W().yard || { x: 0, z: -11 };
  const s = Object.assign({ species: "glass-frog", level: 3, ring: { x: y.x + 30, z: y.z, r: 8 }, waitMs: 200000 }, spec || {});
  W().save.energy = Math.max(80, W().save.energy | 0);
  try {
    A.liveBout(s).catch(() => {});
  } catch (e) {
    return { ok: false, why: "no bout: " + e.message };
  }
  for (let i = 0; i < 40; i++) {
    step(20);
    await sleep(15);
    if (g.battle && g.battle.on) {
      /* the bout's own opening panel keeps the keys out: shut it, then a beat */
      try {
        F() && F().closeAll();
      } catch {}
      try {
        for (const id of ["dexPanel", "storyCard"]) {
          const e = document.getElementById(id);
          if (e) e.style.display = "none";
        }
      } catch {}
      await sleep(200);
      step(10);
      return { ok: true, s, panel: (document.getElementById("panel") || {}).className || "" };
    }
  }
  return { ok: false, why: "the battle never turned on" };
}

/* ---- 1. a fight, pressed with the STRIKE button ----------------------- */
async function fight(opts) {
  const g = G();
  if (!g || !W()) return { run: "fight", ok: false, why: "no game" };
  const o = Object.assign({ maxSteps: 9000, every: 8, skills: true, level: 3 }, opts || {});
  const opened = await openBout({ species: o.species || "glass-frog", level: o.level });
  if (!opened.ok) {
    const r = { run: "fight", ok: false, why: opened.why };
    sim.reports.push(r);
    return r;
  }
  const d = W().save;
  const wins0 = d.wins | 0;
  const coins0 = d.coins | 0;
  const xp0 = d.xp | 0;
  const hp0 = W().stats ? W().stats().hp : null;
  const foeMax = g.battle.foeMax;
  let steps = 0;
  let strikes = 0;
  let hits = 0;
  let guard = 0;
  const cast = {};
  while (steps < o.maxSteps && g.battle && g.battle.on) {
    const before = g.battle.foeHp;
    pressStrike();
    strikes++;
    if (o.skills && strikes % 6 === 0) {
      const k = ["focus", "guard", "dodge", "ult", "sig", "blast"][(strikes / 6) % 6 | 0];
      if (pressSkill(k)) cast[k] = (cast[k] | 0) + 1;
    }
    /* the battle's own beat: the strike lands after its wind-up */
    await waitReal(o.beat || 520);
    steps += 40;
    const after = g.battle && g.battle.on ? g.battle.foeHp : null;
    if (after != null && before != null && after < before) hits++;
    if (++guard > 400) break;
  }
  await pump(400, 1);
  await sleep(600);
  step(60);
  const r = {
    run: "fight",
    ok: true,
    won: (d.wins | 0) > wins0,
    foe: g.battle && g.battle.foe ? g.battle.foe.species : o.species,
    foeMax,
    steps,
    seconds: seconds(),
    strikes,
    hits,
    skillCasts: cast,
    hpBefore: hp0,
    hpLeft: W().stats ? W().stats().hp : null,
    coins: (d.coins | 0) - coins0,
    xp: ((d.xp | 0) || 0) - xp0,
    wins: d.wins | 0,
  };
  sim.reports.push(r);
  return r;
}

/* ---- 2. the dungeon: down, camp, cook, rest, crystal, out ------------- */
async function dungeon(opts) {
  const o = Object.assign({ floors: 6, city: "hollow" }, opts || {});
  const d = D();
  if (!d) return { run: "dungeon", ok: false, why: "no dungeon" };
  if (!sim.on) install();
  const save = W().save;
  save.pantry = save.pantry && typeof save.pantry === "object" ? save.pantry : {};
  save.pantry.mudcarp = Math.max(3, save.pantry.mudcarp | 0);
  const enter = d.enter(o.city, { silent: true });
  await pump(500, 1);
  const out = { run: "dungeon", ok: true, city: o.city, seed: null, floors: [], camp: null, cook: null, rest: null, crystal: null, best: 0, coinsRun: 0, xpRun: 0, gear: [], climbs: 0 };
  const st0 = d.state();
  out.seed = st0.run ? st0.run.seed : null;
  for (let i = 1; i <= o.floors; i++) {
    const res = await d.descend();
    await pump(400, 1);
    const st = d.state();
    const last = (res && res.result) || (st.run && st.run.last) || null;
    out.floors.push({
      floor: last ? last.floor : i,
      won: !!(last && last.won),
      foes: last ? last.foes.map((f) => f.species + " L" + f.level + (f.boss ? " boss" : "")) : [],
      coins: last ? last.coins : 0,
      xp: last ? last.xp : 0,
      seconds: last ? last.seconds : 0,
      mode: st.run ? st.run.mode : null,
    });
    if (st.run && st.run.mode === "camp") {
      out.camp = { atFloor: st.run.floor, title: (document.querySelector("#panelBody h2") || {}).textContent || null };
      out.cook = d.cook("mudcarp");
      await pump(200, 1);
      out.rest = d.rest();
      await pump(300, 1);
      const goOn = document.querySelector('#panelBody [data-d513="deeper"]');
      if (goOn) goOn.click();
      await pump(200, 1);
    }
    if (st.run && st.run.mode === "over") break;
  }
  const st = d.state();
  out.best = st.best;
  out.coinsRun = st.run ? st.run.coins : 0;
  out.xpRun = st.run ? st.run.xp : 0;
  out.gear = st.run ? st.run.gear : [];
  out.floor = st.run ? st.run.floor : 0;
  out.crystal = d.crystal();
  await pump(500, 1);
  const st2 = d.state();
  out.crystalLeft = st2.crystal;
  out.bestAfter = st2.best;
  out.coinsSave = W().save.coins | 0;
  /* out of the dungeon, then a second trip with another seed, to show the floors shuffle */
  out.secondSeed = null;
  if (d.enter) {
    d.enter(o.city, { silent: true });
    await pump(300, 1);
    const s2 = d.state();
    out.secondSeed = s2.run ? s2.run.seed : null;
    out.secondFloor1 = s2.run && s2.run.last ? null : null;
    const r2 = await d.descend();
    await pump(300, 1);
    const st3 = d.state();
    out.secondFloor = st3.run && st3.run.last ? { foes: st3.run.last.foes.map((f) => f.species), level: st3.run.last.foes[0].level } : null;
    d.leave(false);
    await pump(200, 1);
  }
  sim.reports.push(out);
  return out;
}

/* ---- 3. the meadow, and the BREAK buff -------------------------------- */
async function meadow() {
  const m = M();
  if (!m) return { run: "meadow", ok: false, why: "no meadow" };
  if (!sim.on) install();
  const kind = m.kindOf ? m.kindOf("glass-frog") : "crawler";
  const played = m.play(kind);
  await waitReal(6500);
  await pump(200, 1);
  const r = { run: "meadow", ok: true, kind, played: !!played, state: m.state(), buff: m.buff(), joyLoss: m.joyLoss ? { ten: m.joyLoss(10) } : null, seconds: seconds() };
  sim.reports.push(r);
  return r;
}

/* ---- 4. the chalkboard, to its last line ------------------------------ */
async function chalk(reason) {
  const c = C();
  if (!c) return { run: "chalk", ok: false, why: "no chalkboard" };
  if (!sim.on) install();
  const sent = c.send(reason || "food");
  await waitReal(2200);
  await pump(200, 1);
  const st = c.state();
  const r = { run: "chalk", ok: !!sent && sent.ok !== false, sent, line: st.last, writes: st.writes, kin: st.kin, before: st.before, after: st.after, seconds: seconds() };
  sim.reports.push(r);
  return r;
}

/* ---- 5. her act cap across a day turn --------------------------------- */
async function cap() {
  const r0 = R();
  const w = W();
  if (!r0 || !w) return { run: "cap", ok: false, why: "no ranch" };
  if (!sim.on) install();
  const d = w.save;
  const y = w.yard || { x: 0, z: -11 };
  try {
    if (G().player && G().player.pos) {
      G().player.pos.x = y.x;
      G().player.pos.z = y.z;
    }
  } catch {}
  const out = { run: "cap", ok: true, joined: r0.state().joined };
  /* she works from the pantry: give her something to work with */
  d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  d.pantry.mudcarp = Math.max(6, d.pantry.mudcarp | 0);
  d.pantry.saltfin = Math.max(4, d.pantry.saltfin | 0);
  const care1 = r0.care(6);
  const s1 = r0.state();
  out.first = { acts: care1 && care1.out ? care1.out.length : null, why: care1 && care1.why || null, actions: s1.actions, cap: s1.cap, coins: d.coins | 0 };
  /* a game day is age / 1440, as the colosseum counts it */
  const dayOf = () => Math.floor((Number(d.age) || 0) / 1440);
  const day0 = dayOf();
  let spent = 0;
  while (dayOf() === day0 && spent < 240000) {
    await pump(2000, 1);
    spent += 2000;
  }
  r0.state();
  const s2 = r0.state();
  out.day = { from: day0, to: dayOf(), steps: spent, seconds: seconds() };
  out.after = { actions: s2.actions, cap: s2.cap };
  out.reset = s2.actions === 0;
  const care2 = r0.care(2);
  out.second = { acts: care2 && care2.out ? care2.out.length : null, why: care2 && care2.why || null, actions: r0.state().actions };
  sim.reports.push(out);
  return out;
}

/* ---- 6. a guild job, and a colosseum class, to a winner --------------- */
async function guildJob() {
  const f = F();
  if (!f || !f.rankPanel) return { run: "guild", ok: false, why: "no guild panel" };
  if (!sim.on) install();
  const toastText = () => {
    try {
      const t = document.getElementById("toast");
      return t ? (t.textContent || "").trim().slice(0, 160) : "";
    } catch {
      return "";
    }
  };
  const out = { run: "guild", ok: true, tries: [] };
  for (let i = 0; i < 8; i++) {
    const res = await f.rankPanel();
    await pump(200, 2);
    const body = document.getElementById("panelBody");
    /* a job that is taken but still open: press the button by its words */
    if (body) {
      const doIt = [...body.querySelectorAll("button")].find((b) => /do the job|finish|claim|report/i.test(b.textContent || ""));
      if (doIt) {
        doIt.click();
        await pump(300, 3);
      }
    }
    const d = W().save;
    const g = d.guild511 || {};
    out.tries.push({ took: !!(res && res.took), finished: !!(res && res.finished), rankUp: !!(res && res.rankUpShown), rank: g.rank || null, done: g.done | 0, toast: toastText() });
    if (/RANK UP/i.test((document.getElementById("panelBody") || {}).innerText || "")) break;
    if ((g.done | 0) > 0) break;
    await waitReal(400);
  }
  const d = W().save;
  const g = d.guild511 || {};
  out.rank = g.rank || null;
  out.done = g.done | 0;
  out.rankUp = out.tries.some((t) => t.rankUp);
  out.text = (document.getElementById("panelBody") || {}).innerText || "";
  out.buttons = f.rankSweep ? f.rankSweep() : null;
  out.seconds = seconds();
  sim.reports.push(out);
  return out;
}

async function colosseum(cls) {
  const c = CO();
  if (!c) return { run: "colosseum", ok: false, why: "no colosseum" };
  if (!sim.on) install();
  const d = W().save;
  d.coins = Math.max(800, d.coins | 0);
  const out = { run: "colosseum", ok: true, cls: cls || "E", rounds: [] };
  /* build 516: the rounds were driven with real timers, and a stopped render
     loop never resolved them, so the class sat live for ever. Drive the round
     with steps instead, and cap every wait so it cannot hang. */
  const guard = (pr, ms) => Promise.race([pr, new Promise((r) => setTimeout(() => r({ timedOut: true }), ms))]);
  const e = await guard(c.enter(cls || "E", { force: true }), 20000);
  await pump(400, 1);
  out.enter = e;
  for (let round = 0; round < 6; round++) {
    if (c.state().done) break;
    const r = await guard(c.playRound(), 20000);
    await pump(300, 1);
    let strikes = 0;
    while (c.state().live && strikes < 60) {
      pressStrike();
      strikes++;
      await pump(60, 1);
    }
    await pump(600, 2);
    const st = c.state();
    out.rounds.push({ round, ok: !!(r && r.ok), live: st.live, mine: (st.results || []).slice(-1)[0] || null, strikes, late: !!(r && r.timedOut) });
    await pump(120, 1);
  }
  const st = c.state();
  out.done = !!st.done;
  out.record = st.record;
  out.results = st.results;
  out.titles = st.titles;
  out.badge = st.badge;
  out.coins = W().save.coins | 0;
  out.seconds = seconds();
  sim.reports.push(out);
  return out;
}

/* the state a failed roll did not give us, forced so the day cap and the
   chalkboard can be run end to end */
async function forceKin() {
  const r0 = R();
  const w = W();
  if (!r0 || !w) return { run: "force-kin", ok: false, why: "no ranch" };
  if (!sim.on) install();
  const d = w.save;
  d.ranch512 = d.ranch512 && typeof d.ranch512 === "object" ? d.ranch512 : {};
  const keys = Object.keys(w.kin || {});
  const species = ["moss-hare", "glass-frog", "stone-boar"].find((k) => keys.indexOf(k) >= 0) || keys[0] || "moss-hare";
  const y = w.yard || { x: 0, z: -11 };
  d.ranch512.kin = Object.assign({
    species,
    level: 6,
    born: Math.max(1, (Number(d.age) || 0) / 1440 - 2),
    joy: 55,
    disc: 22,
    hunger: 40,
    stage: 1,
    pace: 0.5,
    name: (w.kin[species] && w.kin[species].n) || "kin",
    at: { x: y.x + 2.5, z: y.z + 1.5 },
  }, d.ranch512.kin || {});
  d.ranch512.kin.joy = d.ranch512.kin.joy | 0 || 55;
  d.ranch512.kin.disc = d.ranch512.kin.disc | 0 || 22;
  if (!d.ranch512.joined) d.ranch512.joined = true;
  try {
    if (G().player && G().player.pos) { G().player.pos.x = y.x; G().player.pos.z = y.z; }
  } catch {}
  await pump(200, 2);
  const st = r0.state();
  const out = { run: "force-kin", ok: !!(st.kin), kin: st.kin && { species: st.kin.species, joy: st.kin.joy, disc: st.kin.disc }, joined: st.joined, cap: st.cap, actions: st.actions };
  sim.reports.push(out);
  return out;
}

/* the meal and the rest, with the cap in view */
async function cookRest() {
  const d0 = D();
  const w = W();
  if (!d0 || !w) return { run: "cook-rest", ok: false, why: "no dungeon" };
  if (!sim.on) install();
  const d = w.save;
  d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  d.pantry.mudcarp = Math.max(2, d.pantry.mudcarp | 0);
  const before = { energy: d.energy | 0, cap: 20 };
  d.energy = 4; /* a keeper who has walked a while */
  const low = { energy: d.energy | 0 };
  const meal = d0.cook("mudcarp");
  await pump(200, 1);
  const mid = { energy: d.energy | 0 };
  const rest = d0.rest();
  await pump(200, 1);
  const after = { energy: d.energy | 0 };
  const again = d0.cook("mudcarp");
  const out = { run: "cook-rest", ok: true, savedEnergy: before, low, meal, afterMeal: mid, rest, afterRest: after, fullMeal: again, cap: d0.state().energyMax };
  sim.reports.push(out);
  return out;
}

/* ---- 7. a kin tamed, and the ranch cap --------------------------------- */
async function tame(opts) {
  const r0 = R();
  if (!r0) return { run: "tame", ok: false, why: "no ranch" };
  if (!sim.on) install();
  const d = W().save;
  d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  const food = Object.keys(d.pantry).find((k) => (d.pantry[k] | 0) > 0) || "mudcarp";
  d.pantry[food] = Math.max(3, d.pantry[food] | 0);
  const out = { run: "tame", ok: true, tries: [] };
  for (let t = 0; t < 6; t++) {
    const opened = await openBout({ species: "stone-boar", level: 2 });
    if (!opened.ok) {
      out.why = opened.why;
      break;
    }
    const b = G().battle;
    const low = Math.max(2, Math.round(b.foeMax * 0.3));
    let guard = 0;
    while (G().battle && G().battle.on && G().battle.foeHp > low && guard++ < 60) {
      pressStrike();
      await waitReal(520);
    }
    const c = r0.canOffer();
    out.tries.push({ at: { hp: G().battle.foeHp, max: b.foeMax }, ok: c.ok, why: c.why });
    if (c.ok) {
      const res = r0.tame(food);
      out.tries[out.tries.length - 1].tame = res;
      if (res && res.ok) {
        out.kin = res.kin || r0.state().kin;
        out.joinedKin = !!out.kin;
        break;
      }
    }
    while (G().battle.on && guard++ < 500) {
      pressStrike();
      step(6);
    }
    await pump(300, 1);
  }
  out.state = r0.state();
  out.seconds = seconds();
  sim.reports.push(out);
  return out;
}

/* the refusal: three already stand at the ranch, so a fourth cannot be asked */
async function capRefusal() {
  const r0 = R();
  if (!r0) return { run: "cap-refusal", ok: false, why: "no ranch" };
  if (!sim.on) install();
  const d = W().save;
  const keep = (d.roster || []).slice();
  d.roster = [{ species: "moss-hare", level: 3 }, { species: "stone-boar", level: 3 }, { species: "glass-frog", level: 3 }];
  d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  d.pantry.mudcarp = Math.max(3, d.pantry.mudcarp | 0);
  const opened = await openBout({ species: "stone-boar", level: 2 });
  const out = { run: "cap-refusal", ok: true, roster: 3, standby: d.roster.length, follower: d.partner ? 1 : 1 };
  if (opened.ok) {
    const b = G().battle;
    let guard = 0;
    while (G().battle && G().battle.on && G().battle.foeHp > Math.max(2, b.foeMax * 0.35) && guard++ < 60) {
      pressStrike();
      await waitReal(520);
    }
    out.hp = { now: G().battle.foeHp, max: b.foeMax };
    const c = r0.canOffer();
    out.canOffer = c;
    out.refused = !c.ok;
    out.line = c.why;
    out.tame = r0.tame("mudcarp");
    while (G().battle && G().battle.on && guard++ < 200) {
      pressStrike();
      await waitReal(520);
    }
    await pump(300, 1);
  }
  d.roster = keep;
  out.seconds = seconds();
  sim.reports.push(out);
  return out;
}

/* ---- 8. the pond ----------------------------------------------------- */
async function pond() {
  const p = P();
  if (!p) return { run: "pond", ok: false, why: "no pond" };
  if (!sim.on) install();
  const d = W().save;
  d.pantry = d.pantry && typeof d.pantry === "object" ? d.pantry : {};
  Object.assign(d.pantry, { mudcarp: 4, saltfin: 2, moonbream: 2, tideBass: 2 });
  d.level = Math.max(14, d.level | 0);
  d.coins = Math.max(600, d.coins | 0);
  const out = { run: "pond", ok: true, tier1: p.state().tier };
  out.slotOne = p.slot(0, "mudcarp");
  d.age = (Number(d.age) || 0) + 1;
  out.breed = p.breed();
  out.homeFish = p.fish();
  out.upgradeTwo = p.upgrade();
  out.slotTwo = p.slot(1, "saltfin");
  out.upgradeThree = p.upgrade();
  out.slotThree = p.slot(2, "moonbream");
  out.state = p.state();
  out.refuseDuplicate = p.slot(0, "mudcarp");
  out.refuseNotCarried = p.slot(0, "tideBass");
  sim.reports.push(out);
  return out;
}

/* ---- the report ------------------------------------------------------ */
function report() {
  return {
    installed: sim.on,
    steps: sim.steps,
    seconds: seconds(),
    draw: sim.renderOff ? "off" : "on",
    errors: sim.errors.slice(0, 8),
    summary: sim.reports.map((r) => `${r.run}: ${r.ok === false ? "FAILED (" + (r.why || "?") + ")" : r.won === true ? "won" : r.won === false ? "lost" : "finished"} \xB7 ${r.steps || 0} steps \xB7 ${r.seconds || 0}s`),
    runs: sim.reports,
  };
}

function speed() {
  const t = now0();
  const s0 = sim.steps;
  for (let i = 0; i < 300; i++) step(1);
  const dt = (now0() - t) / 1000;
  return { stepsPerSecond: Math.round((sim.steps - s0) / Math.max(0.0001, dt)), msPerStep: +((dt * 1000) / 300).toFixed(3) };
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  window.__SIM = {
    install, step, pump, waitReal, now: seconds, report, speed, fight, dungeon, meadow, chalk, cap, guildJob, colosseum, tame, capRefusal, pond, forceKin, cookRest,
    openBout, pressStrike, pressSkill, drawOff, restoreRender, state: () => ({ installed: sim.on, steps: sim.steps, seconds: seconds(), draw: sim.renderOff ? "off" : "on" }),
  };
  return true;
}

export default { boot, install, step, pump, fight };
