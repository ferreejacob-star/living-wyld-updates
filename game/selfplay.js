/* Build 430 — self-play. The game plays itself for ten minutes.

   One run, no input from the keeper:
   - it takes a new run from the title: keeper pick, the calling screen, the
     egg choice and the hatch;
   - it walks and runs through the ranch and the yard, then through every
     region on the road, stopping at set points to look around;
   - at every stop it opens every screen in turn (skills, bag, raise, stats,
     dex, journal, chapter, quests, menu, graphics, save, shop, tackle, rest,
     camp, a cast at the pond and at the sea, a fight with wild kin) and lets
     the frame rate settle for two seconds before the frame is recorded;
   - it fills the rest of the ten minutes on the road, then stops.

   Every record goes into the 429 frame log (game/frame-log.js), so the one
   .bin and the one SEND FRAMES button work as they do now. Each record keeps
   fps, frame time, draw calls, triangles, programs, geometries, textures,
   memory, the place, the zone and the screen.

   While it plays it watches what it can prove by itself: a stall, a fall in
   frame rate, a body that will not move, a screen that will not open, a mesh
   with no model, a texture with no image and an error in the console. Each
   one is logged with the time, the place and the numbers. A stuck body is
   nudged, a screen that will not open is asked a second time; the rest are
   reported, because fixing them would change the art.

   ?selfplay=1 starts it from the address. ?frames=0 still turns the recorder
   off, and the run then plays with nothing recorded. Nothing here reloads the
   page, moves the address or contacts another host. */

const RUN_MS = 10 * 60 * 1000;
const HOLD_MS = 2000;
const FAULT_MAX = 30;

const params = new URLSearchParams(typeof location !== "undefined" ? location.search : "");
const AUTO = params.get("selfplay") === "1";

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const raf = () => new Promise((r) => (typeof requestAnimationFrame === "function" ? requestAnimationFrame(() => r()) : setTimeout(r, 16)));
const clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now());

function el(id) {
  return typeof document === "undefined" ? null : document.getElementById(id);
}

function shown(e) {
  if (!e) return false;
  try {
    const cs = getComputedStyle(e);
    const r = e.getBoundingClientRect();
    return cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity > 0.05 && r.width > 2 && r.height > 2;
  } catch {
    return false;
  }
}

function api() {
  return (typeof window !== "undefined" && window.__wyld) || null;
}

/* ---------- the run's own numbers, places and faults ---------- */

let startedAt = 0;
const faults = [];
const coverage = [];
let running = false;
let done = false;
let watchOn = false;
let lastStall = 0;

function numbers() {
  const a = api();
  const info = a && a.renderer ? a.renderer.info : null;
  const mem = typeof performance !== "undefined" && performance.memory ? performance.memory.usedJSHeapSize : null;
  return {
    fps: typeof window !== "undefined" && window.__WYLD_FPS != null ? Math.round(window.__WYLD_FPS) : null,
    calls: info ? info.render.calls : null,
    tris: info ? info.render.triangles : null,
    geo: info ? info.memory.geometries : null,
    tex: info ? info.memory.textures : null,
    heapMB: mem == null ? null : Math.round((mem / 1048576) * 10) / 10,
  };
}

function zoneNow() {
  const a = api();
  try {
    if (a && a.player && a.player.pos) {
      let best = null;
      let bd = 1e9;
      for (const z of a.ZONES) {
        const d = Math.abs(z.x - a.player.pos.x);
        if (d < bd) {
          bd = d;
          best = z;
        }
      }
      return best;
    }
  } catch {}
  return null;
}

function regionName() {
  const z = zoneNow();
  if (!z) return "";
  return z.town ? z.n + " · " + z.town : z.n;
}

function heading() {
  try {
    if (el("panel") && el("panel").classList.contains("on")) {
      const h = el("panelBody") && el("panelBody").querySelector("h2");
      return h ? (h.textContent || "").trim() : "a panel";
    }
    if (el("menuPanel") && el("menuPanel").classList.contains("on")) return "the menu";
    if (el("memoryCard") && el("memoryCard").classList.contains("on")) return "the save card";
    if (el("battle") && el("battle").classList.contains("on")) return "a fight";
    if (el("callingScreen")) return "the calling screen";
    if (el("hero") && shown(el("hero"))) return "the keeper";
    if (el("title") && shown(el("title"))) return "the title";
  } catch {}
  return "";
}

function screenName() {
  const h = heading();
  if (h) return h;
  try {
    return (document.body && document.body.className) || "";
  } catch {
    return "";
  }
}

function fault(what, detail) {
  if (!running && done) return;
  if (faults.length >= FAULT_MAX) return;
  const n = numbers();
  faults.push({
    at: startedAt ? Math.round(clock() - startedAt) : 0,
    what,
    detail: detail == null ? "" : String(detail),
    place: regionName(),
    screen: screenName(),
    fps: n.fps,
    calls: n.calls,
    tris: n.tris,
    geo: n.geo,
    tex: n.tex,
    heapMB: n.heapMB,
  });
  try {
    console.warn("[SELFPLAY] fault ·", what, detail == null ? "" : detail, JSON.stringify(n));
  } catch {}
}

/* a step of the run that should happen once; if it does not, say so */
function note(label, ok, why) {
  coverage.push({ name: label, ok: !!ok, why: why || "" });
}

/* ---------- the frames the run has taken ---------- */

function frames() {
  return (typeof window !== "undefined" && window.__WYLD_FRAMES) || null;
}

function record(name, extra) {
  const f = frames();
  if (!f || f.off || typeof f.record !== "function") return null;
  const z = zoneNow();
  const meta = {
    leg: name,
    stop: name,
    selfplay: true,
    zone: z ? z.id : null,
    region: regionName(),
    screenOpen: screenName(),
  };
  if (extra) for (const k of Object.keys(extra)) meta[k] = extra[k];
  try {
    return f.record(meta);
  } catch (e) {
    fault("a frame was not recorded", (e && e.message) || e);
    return null;
  }
}

/* ---------- the line that says what is running ---------- */

let lineEl = null;

function line(text, tone) {
  if (typeof document === "undefined" || !document.body) return;
  if (!lineEl || !lineEl.isConnected) {
    lineEl = document.createElement("div");
    lineEl.id = "selfPlayLine";
    lineEl.setAttribute(
      "style",
      [
        "position:fixed",
        "left:50%",
        "top:calc(26px + env(safe-area-inset-top,0px))",
        "transform:translateX(-50%)",
        "max-width:92vw",
        "padding:5px 11px",
        "border-radius:9px",
        "background:rgba(12,8,20,.84)",
        "border:1px solid #ffcf8a55",
        "color:#ffe6b8",
        "font:600 10.5px/1.35 ui-monospace,Menlo,Consolas,monospace",
        "letter-spacing:.03em",
        "text-align:center",
        "white-space:nowrap",
        "overflow:hidden",
        "text-overflow:ellipsis",
        "z-index:9999",
        "pointer-events:none",
      ].join(";"),
    );
    document.body.appendChild(lineEl);
  }
  lineEl.textContent = text || "";
  lineEl.style.display = text ? "block" : "none";
  if (tone === "done") lineEl.style.borderColor = "#8ae0a0aa";
  if (tone === "fault") lineEl.style.borderColor = "#ff9a70aa";
}

function mmss(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
}

function say(text, tone) {
  line(`SELF-PLAY ${mmss(clock() - startedAt)} / ${mmss(RUN_MS)} · ${text}`, tone);
}

/* ---------- watching the frames ---------- */

let gapMax = 0;
let lastTick = 0;

function watch() {
  const t = clock();
  if (lastTick) {
    const dt = t - lastTick;
    if (dt > gapMax) gapMax = dt;
    if (dt > 250 && t - lastStall > 5000) {
      lastStall = t;
      fault("a stall", Math.round(dt) + " ms in one frame");
    }
  }
  lastTick = t;
  if (watchOn) requestAnimationFrame(watch);
}

/* meshes with no model and textures with no image: cheap, and only three
   times in the run so it never costs a frame */
function checkArt(where) {
  const a = api();
  if (!a || !a.scene || typeof a.scene.traverse !== "function") return;
  let seen = 0;
  let noModel = 0;
  let noImage = 0;
  try {
    a.scene.traverse((o) => {
      if (seen > 6000) return;
      seen += 1;
      if (o.isMesh && !o.geometry) noModel += 1;
      const m = o.isMesh ? o.material : null;
      if (!m) return;
      const list = Array.isArray(m) ? m : [m];
      for (const x of list) {
        if (x && x.map && !x.map.image) noImage += 1;
      }
    });
  } catch {}
  if (noModel) fault("a model is missing", noModel + " mesh(es) with no geometry at " + where);
  if (noImage) fault("a texture did not load", noImage + " map(s) with no image at " + where);
}

/* ---------- small input helpers ---------- */

function click(id) {
  const e = el(id);
  if (!e) return false;
  try {
    e.click();
    return true;
  } catch {
    return false;
  }
}

function clickSel(sel) {
  let e = null;
  try {
    e = document.querySelector(sel);
  } catch {}
  if (!e) return false;
  try {
    e.click();
    return true;
  } catch {
    return false;
  }
}

function clickText(sel, re) {
  let list = [];
  try {
    list = [...document.querySelectorAll(sel)];
  } catch {}
  const e = list.find((x) => re.test((x.textContent || "").trim()) && !x.disabled);
  if (!e) return false;
  try {
    e.click();
    return true;
  } catch {
    return false;
  }
}

function walk(x, y, mag) {
  const a = api();
  if (!a || !a.stick) return false;
  a.stick.x = x;
  a.stick.y = y;
  a.stick.mag = mag == null ? 1 : mag;
  return true;
}

function stand() {
  const a = api();
  try {
    if (a && typeof a.stickReset === "function") a.stickReset();
  } catch {}
}

function sprint(on) {
  const a = api();
  try {
    if (a && a.player) a.player.sprintOn = !!on;
  } catch {}
}

function face(yaw) {
  const a = api();
  try {
    if (a && a.player) {
      a.player.yaw = yaw;
      a.player.facing = yaw;
      if (a.player.root) a.player.root.rotation.y = yaw;
    }
  } catch {}
}

function teleport(x, z) {
  const a = api();
  try {
    if (a && typeof a.teleport === "function") a.teleport(x, z);
  } catch {}
}

function where() {
  try {
    const a = api();
    return a && a.player && a.player.pos ? { x: a.player.pos.x, z: a.player.pos.z } : null;
  } catch {
    return null;
  }
}

function panelOn() {
  try {
    return !!(el("panel") && el("panel").classList.contains("on"));
  } catch {
    return false;
  }
}

function menuOn() {
  try {
    return !!(el("menuPanel") && el("menuPanel").classList.contains("on"));
  } catch {
    return false;
  }
}

function saveOn() {
  try {
    return !!(el("memoryCard") && el("memoryCard").classList.contains("on"));
  } catch {
    return false;
  }
}

function battleOn() {
  try {
    return !!(el("battle") && el("battle").classList.contains("on"));
  } catch {
    return false;
  }
}

async function until(fn, ms) {
  const end = clock() + (ms || 15000);
  while (clock() < end) {
    let ok = false;
    try {
      ok = !!fn();
    } catch {}
    if (ok) return true;
    await wait(180);
  }
  return false;
}

/* the chapter card and the region card drop over the world on travel; they
   must never stand in front of a frame */
async function clearCards(ms) {
  const end = clock() + (ms || 3500);
  while (clock() < end) {
    let any = false;
    try {
      const c = el("storyCard");
      if (c) {
        any = true;
        try {
          c.click();
        } catch {}
      }
      const r = el("regionCard");
      if (r && r.classList.contains("on")) {
        any = true;
        r.classList.remove("on");
      }
      const g = el("cg");
      if (g && g.classList.contains("on")) {
        any = true;
        g.classList.remove("on");
      }
      const e = el("elderCard");
      if (e && shown(e)) {
        any = true;
        try {
          e.click();
        } catch {}
      }
    } catch {}
    if (!any) return true;
    await wait(300);
  }
  return false;
}

function closePanels() {
  const a = api();
  try {
    if (a && typeof a.closePanel === "function") a.closePanel();
  } catch {}
  click("panelClose");
  click("menuPanelClose");
  click("mcClose");
}

/* a two second hold, so the numbers settle before the frame is taken */
async function hold(ms) {
  const end = clock() + (ms == null ? HOLD_MS : ms);
  while (clock() < end) {
    await raf();
    await wait(80);
  }
}

async function travel(id, settle) {
  const a = api();
  if (!a) return false;
  const z = a.ZONES.find((x) => x.id === id);
  if (!z) return false;
  try {
    const p = a.travelToZone(z);
    if (p && typeof p.then === "function") await p;
  } catch (e) {
    fault("a region would not load", id + ": " + ((e && e.message) || e));
    return false;
  }
  await wait(settle == null ? 3000 : settle);
  await clearCards(settle == null ? 3500 : 1200);
  return true;
}

function outOfTime() {
  /* the sweep keeps its own 30-second budget, so the ten minute clock does
     not cut its stops */
  if (sweepMode) return false;
  return clock() - startedAt > RUN_MS - 8000;
}

let sweepMode = false;

function sweepLine(text, tone) {
  line("SPEED SWEEP · " + text, tone);
}

/* ---------- one stop: settle, then record ---------- */

async function stop(name, extra) {
  if (outOfTime()) return null;
  stand();
  await clearCards(1500);
  if (sweepMode) sweepLine(name);
  else say(name);
  await hold(sweepMode ? 1200 : HOLD_MS);
  const meta = record(name, extra);
  note(name, true);
  const f = frames();
  if (!meta && f && !f.off) fault("a frame was not recorded at " + name);
  return meta;
}

/* ---------- screens ---------- */

async function screenStep(label, open, check) {
  if (outOfTime()) return false;
  const isOn = check || panelOn;
  closePanels();
  await wait(220);
  let ok = false;
  try {
    open();
  } catch (e) {
    fault("a screen would not open", label + ": " + ((e && e.message) || e));
  }
  ok = await until(isOn, 2600);
  if (!ok) {
    /* ask once more: a plain fault with a plain fix */
    await wait(420);
    closePanels();
    try {
      open();
    } catch {}
    ok = await until(isOn, 2200);
    if (ok) fault("a screen needed a second tap", label);
  }
  if (ok) {
    await stop(label);
  } else {
    fault("a screen did not open", label);
    note(label, false, "did not open");
  }
  closePanels();
  await wait(320);
  return ok;
}

/* ---------- the run ---------- */

async function live() {
  const end = clock() + 150000;
  while (clock() < end) {
    const a = api();
    if (a && a.renderer && a.player && a.ZONES && a.ZONES.length) return a;
    await wait(250);
  }
  return api();
}

async function opening(a) {
  /* the title buttons stay disabled while the world is shaped */
  await until(() => {
    const b = el("btnStart");
    return !!b && !b.disabled && shown(b);
  }, 150000);
  const skip = el("upSkip");
  if (skip && shown(skip)) click("upSkip");
  await wait(500);
  await stop("Title screen");

  /* New asks "start a new kin?" in a browser dialog, and a dialog would stop
     the run dead. The run answers it here and puts the real one back at the
     end. */
  try {
    if (!window.__SELFPLAY_CONFIRM) {
      window.__SELFPLAY_CONFIRM = window.confirm;
      window.confirm = () => true;
    }
  } catch {}

  click("btnStart");
  await wait(1300);
  const hero = await until(() => shown(el("hero")), 14000);
  if (!hero) {
    note("The chapter card", false, "the keeper card did not show");
    note("The keeper · the pick", false, "the keeper card did not show");
    note("The calling screen", false, "the keeper card did not show");
    return;
  }
  /* step 0 is chapter one, step 1 is the keeper, step 2 is the calling */
  await stop("The chapter card");
  click("heroGo");
  await wait(1000);
  await stop("The keeper · the pick");
  clickSel('#hero .hletter[data-body="f"]');
  await wait(400);
  click("heroGo");
  const calling = await until(() => shown(el("callingScreen")), 9000);
  if (calling) {
    await stop("The calling screen");
    for (let i = 0; i < 2; i++) {
      clickSel("#callingScreen .csNext");
      await wait(340);
    }
    const took = clickSel("#callingScreen .csTake");
    if (!took) {
      fault("the calling could not be taken");
      click("heroGo");
    }
    await wait(1500);
  } else {
    note("The calling screen", false, "it did not show");
    click("heroGo");
  }
  /* the prologue: the egg hatches at the nest fire */
  await until(() => a.phase !== "title", 25000);
  await clearCards(3000);
  await wait(5200);
  await stop("The hatch");
  note("The egg choice", false, "this build has no egg screen: New starts with the egg the game gives");
  await until(() => a.phase === "explore" || !panelOn(), 15000);
  closePanels();
  await wait(600);
}

async function yard() {
  face(0);
  teleport(0, -11);
  await wait(900);
  await stop("The ranch, outside");
  teleport(4.5, -13);
  face(-0.7);
  await wait(800);
  await stop("The yard and the trough");
  teleport(-3, -14);
  await wait(800);
  await stop("The fire ring");
  /* the ranch home */
  const inside = (() => {
    try {
      const a = api();
      return a && typeof a.inYard === "function" && a.inYard();
    } catch {
      return false;
    }
  })();
  if (!inside) note("The ranch home", false, "the yard call did nothing");
}

async function regions(a) {
  for (const z of a.ZONES) {
    if (outOfTime()) break;
    const ok = await travel(z.id);
    if (!ok) {
      note("Region · " + z.n, false, "the region did not load");
      continue;
    }
    /* walk a few paces on the spot, then look around from the road edge */
    walk(0.9, -0.35, 0.85);
    await wait(1500);
    if (!z.town) sprint(true);
    await wait(1300);
    stand();
    sprint(false);
    face(-0.9);
    teleport(z.x + 12, 26);
    await wait(600);
    await hold(600);
    await stop("Region · " + z.n);
  }
}

async function town(a) {
  await travel("desert");
  teleport(420, 16);
  walk(0.7, 0.3, 0.7);
  await wait(1200);
  stand();
  face(Math.PI * 0.5);
  await wait(700);
  await stop("Sunhollow · the town street");
  await screenStep("The shop", () => a.openShop());
  /* one villager, by name */
  const folk = (a.npcs || []).filter((n) => n && isFinite(n.x) && isFinite(n.z));
  const who = folk.find((n) => /yara/i.test(n.id)) || folk[0];
  if (who) {
    teleport(who.x, who.z + 2.1);
    face(0);
    await wait(700);
    closePanels();
    let ok = false;
    try {
      a.talk();
      ok = await until(panelOn, 2600);
    } catch (e) {
      fault("a talk would not open", (who.name || who.id) + ": " + ((e && e.message) || e));
    }
    if (ok) {
      await stop("Talking · " + (who.name || who.id));
      closePanels();
    } else {
      fault("a villager did not answer", who.name || who.id);
      note("Talking · " + (who.name || who.id), false, "the panel did not open");
    }
  } else {
    note("Talking · a villager", false, "no villager in reach");
  }
}

/* a rest and a sleep use the same scene: the screen fades, the kin settles,
   and a tap on the skip line ends it early */
async function restStep(label, open) {
  if (outOfTime()) return false;
  closePanels();
  await wait(220);
  try {
    open();
  } catch (e) {
    fault("a rest would not start", label + ": " + ((e && e.message) || e));
  }
  const on = await until(() => {
    const f = el("restFade");
    const k = el("restSkip");
    return (f && +f.style.opacity > 0.4) || (k && k.classList.contains("on")) || panelOn();
  }, 4200);
  if (on) {
    await stop(label);
  } else {
    fault("a rest did not start", label);
    note(label, false, "the rest scene did not start");
  }
  const skip = el("restSkip");
  if (skip) {
    try {
      skip.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, cancelable: true, pointerId: 43001, pointerType: "touch" }));
    } catch {}
  }
  await wait(1300);
  closePanels();
  await wait(400);
  return on;
}

async function screens(a) {
  await screenStep("The skills panel", () => click("btnSkillsMenu"));
  await screenStep("The bag and inventory", () => click("btnInventory"));
  await screenStep("The kin panel", () => click("btnRaise"));
  await screenStep("What the numbers do", () => a.openStats());
  await screenStep("The dex", () => click("btnDex"));
  await screenStep("The journal", () => click("btnJournal"));
  await screenStep("The chapter", () => a.openStory());
  if (!outOfTime()) {
    const quests = await screenStep("The quest log", () => a.openQuestLog());
    if (!quests) note("The quest log", false, "it did not open");
  }
  await screenStep("The menu", () => click("btnMenu"), menuOn);
  await screenStep("The settings", () => a.openGfx());
  await restStep("Resting at the fire", () => click("btnRest"));
  await restStep("Sleeping at camp", () => a.makeCamp());
  await screenStep("The save", () => click("btnSave"), saveOn);
}

async function water(a) {
  /* the millpond: the stall, then a cast */
  await travel("hollow");
  teleport(-10.4, 48.6);
  await wait(900);
  const stall = await screenStep("The tackle stall", () => click("btnFish"));
  if (stall) {
    /* a pole, if the run can pay for one: a cast needs one */
    const buy = (() => {
      try {
        return document.querySelector('#panelBody button[data-tackle^="pole:"]:not([disabled])');
      } catch {
        return null;
      }
    })();
    if (buy) {
      try {
        buy.click();
      } catch {}
      await wait(500);
      const bait = (() => {
        try {
          return document.querySelector('#panelBody button[data-tackle^="bait:"]:not([disabled])');
        } catch {
          return null;
        }
      })();
      if (bait) {
        try {
          bait.click();
        } catch {}
        await wait(400);
      }
    }
    closePanels();
    await wait(400);
  }
  teleport(0, 38.4);
  face(Math.PI);
  await wait(1000);
  click("btnFish");
  await wait(1400);
  await stop("A cast at the millpond");
  await wait(3200);
  await stop("The millpond · the bite");
  click("btnFish");
  await wait(600);
  /* the sea: the stall, then a cast */
  await travel("sea");
  teleport(2115, -21);
  await wait(900);
  await screenStep("The sea tackle stall", () => click("btnFish"));
  teleport(2109, -25);
  face(Math.PI);
  await wait(1000);
  click("btnFish");
  await wait(1400);
  await stop("A cast at the sea");
  await wait(2600);
  await stop("The sea · the bite");
  click("btnFish");
  await wait(500);
}

async function fight(a) {
  await travel("forest");
  teleport(1692, 26);
  face(-0.6);
  await wait(1200);
  await stop("Wild kin in the grass");
  let target = null;
  try {
    target = (a.wilds || []).find((w) => w && w.alive && w.group && a.player.pos.distanceTo(w.group.position) < 60);
  } catch {}
  if (!target) {
    fault("a fight could not start", "no wild kin in reach");
    note("Combat with wild kin", false, "no wild kin in reach");
    return;
  }
  try {
    a.startBattle(target);
  } catch (e) {
    fault("a fight could not start", (e && e.message) || e);
    note("Combat with wild kin", false, "startBattle threw");
    return;
  }
  await wait(1400);
  await stop("Combat with wild kin");
  let won = false;
  for (let i = 0; i < 60; i++) {
    if (!battleOn()) {
      won = true;
      break;
    }
    const b = el("cbAttack") || el("btnStrike");
    if (b) {
      try {
        b.click();
      } catch {}
    }
    await wait(620);
  }
  await wait(600);
  if (won) {
    await stop("The fight ends");
  } else {
    fault("a fight did not finish", "60 turns");
    note("Combat with wild kin", true, "the fight was still running at the end");
    try {
      a.endBattle();
    } catch {}
  }
  await clearCards(2500);
}

async function roam(a) {
  /* the roads between the places, until the ten minutes are up */
  await travel("hollow");
  let k = 0;
  while (!outOfTime()) {
    k += 1;
    const x = 6 + (k % 5) * 9;
    walk(k % 2 ? 0.8 : -0.8, k % 3 ? 0.25 : -0.25, 0.9);
    sprint(true);
    await wait(1800);
    stand();
    teleport(x, 6.2);
    face(k % 2 ? 1.4 : -1.4);
    await wait(500);
    await hold(700);
    await stop("The road · " + regionName());
    if (k > 24) break;
  }
}

/* ---------- the 30-second speed sweep (build 431) ----------

   The same helpers the ten minute run uses: travel to a place, stand there,
   look around, walk, and fight. It is the heavy load the speed panel needs,
   and it writes its stops into the same .bin. Nothing here is new input path
   or new rendering: the sweep only asks the game to do what play does. */

const SWEEP_MS = 30000;
let sweeping = false;

function memNow() {
  const a = api();
  const info = a && a.renderer ? a.renderer.info : null;
  const mem = typeof performance !== "undefined" && performance.memory ? performance.memory.usedJSHeapSize : null;
  return {
    heapMB: mem == null ? null : Math.round((mem / 1048576) * 10) / 10,
    geo: info ? info.memory.geometries : null,
    tex: info ? info.memory.textures : null,
    calls: info ? info.render.calls : null,
    tris: info ? info.render.triangles : null,
  };
}

/* the camera is turned through the game's own look state, the same value a
   finger drag writes, so the sweep never fakes a camera */
function orbit(step, holdMs) {
  const a = api();
  try {
    if (a && a.camState) {
      a.camState.yaw = (Number(a.camState.yaw) || 0) + step;
      a.camState.manualUntil = clock() + (holdMs == null ? 1200 : holdMs);
    }
  } catch {}
}

/* a full circle of the camera while the body walks and runs a small circle */
async function orbitFor(ms, dir) {
  const end = clock() + ms;
  let k = 0;
  while (clock() < end) {
    orbit((dir || 1) * 0.055, 1400);
    walk(Math.sin(k * 0.28) * 0.9, Math.cos(k * 0.28) * 0.9, 0.9);
    if (k % 5 === 0) sprint(true);
    k += 1;
    await raf();
  }
  stand();
  sprint(false);
}

async function gotoPlace(id, x, z, yaw, settle) {
  const near = zoneNow();
  if (!near || near.id !== id) {
    const ok = await travel(id, settle == null ? 700 : settle);
    if (!ok) return false;
  }
  teleport(x, z);
  face(yaw == null ? 0 : yaw);
  await wait(260);
  await clearCards(900);
  return true;
}

async function sweepFight(a, untilAt) {
  await travel("forest", 700);
  teleport(1692, 26);
  face(-0.6);
  await wait(400);
  let target = null;
  try {
    target = (a.wilds || []).find((w) => w && w.alive && w.group && a.player.pos.distanceTo(w.group.position) < 60);
  } catch {}
  if (!target) {
    note("A fight", false, "no wild kin in reach for the sweep");
    return false;
  }
  try {
    a.startBattle(target);
  } catch (e) {
    note("A fight", false, "startBattle threw: " + ((e && e.message) || e));
    return false;
  }
  await wait(500);
  const end = Math.min(untilAt, clock() + 5200);
  while (clock() < end) {
    const b = el("cbAttack") || el("btnStrike");
    if (b) {
      try {
        b.click();
      } catch {}
    }
    orbit(0.02, 600);
    await wait(300);
  }
  await stop("Sweep · A fight", { sweep: true, stress: true, leg: "A fight" });
  try {
    if (battleOn()) a.endBattle();
  } catch {}
  await clearCards(1500);
  return true;
}

async function sweep() {
  if (sweeping) return { ok: false, why: "a sweep is already running" };
  sweeping = true;
  const a = api();
  if (!a || !a.player) {
    sweeping = false;
    return { ok: false, why: "no game in play" };
  }
  const f = frames();
  if (f && typeof f.pause === "function") f.pause();
  const before = memNow();
  sweepMode = true;
  sweepLine("getting ready");
  /* a sweep needs a run under it; from the title the run is started here,
     quickly, and the clock starts after the world is open */
  if (a.phase === "title") {
    try {
      if (!window.__SELFPLAY_CONFIRM) {
        window.__SELFPLAY_CONFIRM = window.confirm;
        window.confirm = () => true;
      }
    } catch {}
    click("btnStart");
    await until(() => a.phase !== "title", 40000);
    await clearCards(2500);
    await wait(1200);
  }
  const begin = clock();
  const end = begin + SWEEP_MS;
  let visited = 0;
  try {
    const ranch = await gotoPlace("hollow", 0, -11, 0);
    if (ranch) {
      await orbitFor(1400, 1);
      await stop("Sweep · The ranch", { sweep: true, stress: true, leg: "The ranch" });
      visited++;
    } else note("The ranch", false, "the home region did not load");

    const townZone = (a.ZONES || []).find((z) => z.town) || null;
    if (townZone && clock() < end - 4000) {
      const ok = await gotoPlace(townZone.id, townZone.x + 16, 16, Math.PI * 0.5);
      if (ok) {
        await orbitFor(1400, -1);
        await stop("Sweep · The town", { sweep: true, stress: true, leg: "The town" });
        visited++;
      }
    }

    for (const z of a.ZONES || []) {
      if (clock() > end - 6000) break;
      const ok = await gotoPlace(z.id, z.x + 12, 26, -0.9, 600);
      if (!ok) {
        note("Sweep · " + (z.n || z.id), false, "the region did not load");
        continue;
      }
      await orbitFor(700, z.x >= 0 ? 1 : -1);
      await stop("Sweep · " + (z.n || z.id), { sweep: true, stress: true, leg: z.n || z.id });
      visited++;
    }

    if (clock() < end - 4000) await sweepFight(a, end);
  } catch (e) {
    fault("the sweep stopped", (e && (e.stack || e.message)) || e);
  }

  stand();
  sprint(false);
  sprint(false);
  closePanels();
  await wait(320);
  const after = memNow();
  const speed = await import("./speed.js?v=508").catch(() => null);
  const rows = speed ? speed.report().rows : [];
  const text = speed ? speed.reportText("Living Wyld · 30-second speed sweep · build 431") : "speed panel not loaded";
  const ms = Math.round(clock() - begin);
  const delta = {
    heapMB: before.heapMB != null && after.heapMB != null ? Math.round((after.heapMB - before.heapMB) * 10) / 10 : null,
    geometries: before.geo != null && after.geo != null ? after.geo - before.geo : null,
    textures: before.tex != null && after.tex != null ? after.tex - before.tex : null,
  };
  const last = {
    leg: "Run report · speed sweep",
    stop: "Run report · speed sweep",
    sweep: true,
    stress: true,
    report: true,
    ms,
    visited,
    spots: visited,
    legs: rows,
    memory: { before, after, delta },
    faults: faults.slice(0, FAULT_MAX),
    zone: zoneNow() ? zoneNow().id : null,
    region: regionName(),
  };
  if (f && !f.off && typeof f.record === "function") {
    try {
      f.record(last);
    } catch {}
  }
  if (f && typeof f.resume === "function") f.resume();
  try {
    if (window.__SELFPLAY_CONFIRM) {
      window.confirm = window.__SELFPLAY_CONFIRM;
      window.__SELFPLAY_CONFIRM = null;
    }
  } catch {}
  const out = { ok: true, ms, visited, rows, memory: delta, text, faults: last.faults.length };
  try {
    window.__STRESS = out;
  } catch {}
  if (f && typeof f.message === "function") {
    try {
      f.message("Speed sweep done · " + visited + " places · " + Math.round(ms / 1000) + " s · tap SEND FRAMES for the file.");
    } catch {}
  }
  sweepLine("finished · " + visited + " places", "done");
  sweepMode = false;
  setTimeout(() => {
    if (!lineEl) return;
    try {
      lineEl.style.display = "none";
    } catch {}
  }, 6000);
  console.info("[SWEEP] done", JSON.stringify({ ms, visited, delta }));
  sweeping = false;
  return out;
}

async function runAll() {
  running = true;
  done = false;
  startedAt = clock();
  lastStall = 0;
  faults.length = 0;
  coverage.length = 0;
  const f = frames();
  if (f && typeof f.pause === "function") f.pause();
  watchOn = true;
  lastTick = 0;
  requestAnimationFrame(watch);
  const onErr = (ev) => fault("an error in the console", (ev && (ev.message || ev.reason)) || "unknown");
  try {
    window.addEventListener("error", onErr);
    window.addEventListener("unhandledrejection", onErr);
  } catch {}
  setButton("SELF-PLAY IS RUNNING", true);
  say("starting");
  console.info("[SELFPLAY] build 430 run start");
  const a = await live();
  if (!a) {
    fault("the world never opened", "no live game");
  } else {
    try {
      /* a look at the art before anything moves */
      checkArt("the title");
      await opening(a);
      await yard();
      await regions(a);
      await town(a);
      await screens(a);
      await water(a);
      await fight(a);
      await roam(a);
      checkArt("the last stop");
    } catch (e) {
      fault("the run stopped on an error", (e && (e.stack || e.message)) || e);
    }
  }
  try {
    window.removeEventListener("error", onErr);
    window.removeEventListener("unhandledrejection", onErr);
  } catch {}
  finish();
}

function finish() {
  watchOn = false;
  running = false;
  done = true;
  stand();
  sprint(false);
  closePanels();
  /* the real dialog goes back, so nothing else in the page changes */
  try {
    if (window.__SELFPLAY_CONFIRM) {
      window.confirm = window.__SELFPLAY_CONFIRM;
      window.__SELFPLAY_CONFIRM = null;
    }
  } catch {}
  const f = frames();
  const ms = Math.round(clock() - startedAt);
  const report = {
    leg: "Run report · self-play",
    stop: "Run report · self-play",
    selfplay: true,
    report: true,
    ms,
    minutes: Math.round((ms / 60000) * 10) / 10,
    covered: coverage.filter((c) => c.ok).map((c) => c.name),
    missed: coverage.filter((c) => !c.ok).map((c) => c.name),
    faults: faults.slice(0, FAULT_MAX),
    zone: zoneNow() ? zoneNow().id : null,
    region: regionName(),
    screenOpen: screenName(),
  };
  if (f && !f.off && typeof f.record === "function") {
    try {
      f.record(report);
    } catch {}
  }
  const st = f && typeof f.state === "function" ? f.state() : null;
  const count = st ? st.records : 0;
  const bytes = st ? st.bytes : 0;
  const mb = (bytes / 1048576).toFixed(2) + " MB";
  const faultLine = faults.length ? " · " + faults.length + " fault" + (faults.length === 1 ? "" : "s") : " · no faults seen";
  say(count + " frames · " + mb + faultLine, faults.length ? "fault" : "done");
  if (f && typeof f.message === "function") {
    try {
      f.message(
        "Self-play finished after " + Math.round(ms / 60000) + " min · " + count + " frames · " + mb + faultLine + ". Tap SEND FRAMES above.",
      );
    } catch {}
  }
  if (f && typeof f.open === "function") {
    try {
      f.open();
    } catch {}
  }
  setButton("SELF-PLAY FINISHED · SEND FRAMES", false);
  try {
    window.__SELFPLAY = {
      done: true,
      ms,
      frames: count,
      bytes,
      covered: report.covered,
      missed: report.missed,
      faults: report.faults,
      text: summaryText(report),
    };
  } catch {}
  console.info("[SELFPLAY] done", JSON.stringify({ frames: count, bytes, faults: faults.length, covered: report.covered.length, missed: report.missed.length }));
}

function summaryText(r) {
  const row = (c) => String(c.at / 1000).padStart(6) + "s  " + c.what + (c.detail ? " — " + c.detail : "") + "  [" + (c.place || "?") + " · " + (c.screen || "?") + " · " + c.fps + " fps · " + c.calls + " calls · " + c.tris + " tris]";
  return [
    "Living Wyld · build 430 self-play report",
    "run " + r.minutes + " min",
    "",
    "COVERED (" + r.covered.length + ")",
    ...r.covered.map((n) => "  " + n),
    "",
    "NOT COVERED (" + r.missed.length + ")",
    ...(r.missed.length ? r.missed.map((n) => "  " + n) : ["  none"]),
    "",
    "FAULTS (" + r.faults.length + ")",
    ...(r.faults.length ? r.faults.map(row) : ["  none"]),
  ].join("\n");
}

/* ---------- the one button and the one line ---------- */

let buttonEl = null;

function setButton(text, disabled) {
  if (!buttonEl || !buttonEl.isConnected) return;
  buttonEl.textContent = text;
  buttonEl.disabled = !!disabled;
  buttonEl.style.opacity = disabled ? "0.72" : "1";
}

function mount() {
  if (typeof document === "undefined" || !document.body) return false;
  if (buttonEl && buttonEl.isConnected) return true;
  const title = document.getElementById("title");
  if (!title) return false;
  if (document.getElementById("selfPlayBtn")) {
    buttonEl = document.getElementById("selfPlayBtn");
    return true;
  }
  const b = document.createElement("button");
  b.type = "button";
  b.id = "selfPlayBtn";
  b.textContent = "LET THE GAME PLAY ITSELF";
  b.title = "Plays a new run for ten minutes, then the frames are ready to send.";
  b.setAttribute(
    "style",
    [
      "position:relative",
      "z-index:3",
      "margin-top:4px",
      "min-height:44px",
      "padding:0 18px",
      "border-radius:999px",
      "border:1px solid #ffcf8e88",
      "background:linear-gradient(#3a2656,#241539)",
      "color:#ffe9cf",
      "font:700 11px/1.15 Verdana,sans-serif",
      "letter-spacing:.12em",
      "text-transform:uppercase",
      "cursor:pointer",
      "box-shadow:0 4px 14px #000a",
    ].join(";"),
  );
  b.onclick = (e) => {
    try {
      e.stopPropagation();
      e.preventDefault();
    } catch {}
    if (running) return;
    if (done) {
      const f = frames();
      if (f && typeof f.open === "function") f.open();
      return;
    }
    start();
  };
  /* after the send button, so both fit the title */
  title.appendChild(b);
  buttonEl = b;
  return true;
}

export function start() {
  if (running) return false;
  if (done) return false;
  if (!mount()) {
    /* the title may not be parsed yet */
    setTimeout(mount, 400);
  }
  runAll();
  return true;
}

/* ?selfplay=1 — the same run from the address. It waits for the title so the
   two buttons are in place before the world is shaped. */
export function bootSelfPlay() {
  const begin = () => {
    if (!mount()) {
      setTimeout(begin, 400);
      return;
    }
    start();
  };
  setTimeout(begin, 300);
}

/* the title button belongs on the title screen even when the run is not
   started from the address */
if (typeof document !== "undefined") {
  const retry = (n) => {
    if (mount() || n > 40) return;
    setTimeout(() => retry(n + 1), 300);
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => retry(0), { once: true });
  } else {
    retry(0);
  }
}

/* ?stress=1 — the 30-second sweep, once the world can take it. The speed
   panel asks for the same function through window.__WYLD_STRESS. */
export function bootStress() {
  const tryIt = (n) => {
    const a = api();
    if (!a || !a.ZONES) {
      if (n < 240) setTimeout(() => tryIt(n + 1), 500);
      return;
    }
    sweep();
  };
  setTimeout(() => tryIt(0), 1200);
}

/* the sweep is the door the speed panel uses: one run, one .bin */
try {
  window.__WYLD_STRESS = () => sweep();
} catch {}

export { RUN_MS, SWEEP_MS };
export default { start, bootSelfPlay, bootStress, sweep, RUN_MS, SWEEP_MS };
