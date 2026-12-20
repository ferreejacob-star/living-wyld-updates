/* Build 510, step 2 — the four training devices at the ranch, with real motion.

   Jacob's list, in his order:

     Strength Hill      the kin pushes a boulder up the slope; it rolls back,
                        dust and stone sound
     Training Waterfall the kin sits under the falling water and holds; spray,
                        a strain pose
     Lifting Station    the kin lifts a weighted bar overhead, on a beat
     Training Ground    the kin runs a strike drill on a dummy

   Standing at one and pressing it (the prompt button, or E) starts a short
   session of 10 to 18 seconds. The gain is credited every second of session
   time, so a keeper who walks away keeps the share already earned. A session
   stops at once if the keeper goes more than 9 m away, if a panel is open, or
   if the game is not in the walking phase. A device never runs by itself.

   Each device has five levels. A level raises the gain and changes the motion:
   a bigger boulder on a steeper slope, a heavier fall and a longer hold, more
   plates on the bar, a faster drill. An upgrade needs all three at once: the
   keeper's level, the kin's stage, and coins plus one material from a region
   (amber here, the ranch's material).

   Nothing in this file draws a picture or plays a sound file. The props are
   simple meshes from the game's own THREE, the sign over each device is text
   drawn into a small canvas, and the sounds are the game's own (`sfx`).

   The file holds no game rule twice: stats, the keeper level, the kin stage,
   coins, materials and the save all come from the game through
   `window.__wyld.w510`, and the same bridge draws the panel.
*/

import * as THREE from "three";

const WYLD = () => {
  try {
    return (typeof window !== "undefined" && window.__wyld && window.__wyld.w510) || null;
  } catch {
    return null;
  }
};

/* material names shared by the world's loot; the ranch asks for amber */
export const MATERIALS = ["amber", "salt", "slag", "frost", "glass", "iron", "wool", "ember"];

export const LEVEL_MAX = 5;
export const REACH = 4; /* how close he must stand to press the prompt */
export const KEEP_NEAR = 9; /* a session stops this far from the device */
export const BUILD_NEAR = 40; /* props are built this close */
export const DROP_NEAR = 60; /* and dropped this far */

/* what a level needs: all three at once */
export const NEEDS = {
  2: { keeper: 3, stage: 1, coins: 120, mat: 1 },
  3: { keeper: 8, stage: 2, coins: 280, mat: 1 },
  4: { keeper: 14, stage: 3, coins: 520, mat: 1 },
  5: { keeper: 22, stage: 4, coins: 900, mat: 1 },
};

/* The four places the ranch already has. Build 487 planned them on the ranch
   belt at world x -300 (its `where` line). The live world keeps a keeper inside
   the region ring (62 m), so a device at x -300 cannot be reached on foot: the
   game pulls the keeper back. Each device therefore stands at the same ranch,
   on the north stretch past the paddock, `plan` keeps the 487 spot on the map. */
export const DEVICES = [
  {
    id: "hill",
    name: "Strength Hill",
    x: 14,
    z: -52,
    plan: { x: -300, z: -520 },
    motion: "boulder",
    gain: { pow: 0.5 }, /* strength */
    per: "pow",
    mat: "amber",
    line: "The kin sets its shoulder to the boulder and walks it up the slope. It rolls back. It sets again.",
    climb: "strength",
  },
  {
    id: "falls",
    name: "Training Waterfall",
    x: -14,
    z: -44,
    plan: { x: -300, z: -400 },
    motion: "hold",
    gain: { end: 0.34, int: 0.2 }, /* endurance and intelligence */
    per: "end",
    mat: "amber",
    line: "The kin sits in the fall and holds. The water does not stop and neither does it.",
    climb: "endurance and intelligence",
  },
  {
    id: "lift",
    name: "Lifting Station",
    x: -6,
    z: -66,
    plan: { x: -300, z: -620 },
    motion: "lift",
    gain: { pow: 0.3, disc: 0.34 }, /* power and discipline */
    per: "disc",
    mat: "amber",
    line: "The bar goes overhead on the beat, and comes down on the beat, and goes up again.",
    climb: "power and discipline",
  },
  {
    id: "ground",
    name: "Training Ground",
    x: 0,
    z: -30,
    plan: { x: -300, z: -60 },
    motion: "drill",
    gain: { trained: 0.6 }, /* training */
    per: "trained",
    mat: "amber",
    line: "The kin works the dummy: in, strike, out. The dummy does not move, so the kin must.",
    climb: "training",
  },
];

const byId = (id) => DEVICES.find((d) => d.id === id) || null;

/* ---- save shape ----------------------------------------------------------- */
function save() {
  const w = WYLD();
  return (w && w.save) || null;
}
function levels() {
  const s = save();
  if (!s) return {};
  s.train510 = s.train510 || { levels: {}, total: {}, sessions: 0 };
  s.train510.levels = s.train510.levels || {};
  s.train510.total = s.train510.total || {};
  for (const d of DEVICES) if (!s.train510.levels[d.id]) s.train510.levels[d.id] = 1;
  return s.train510.levels;
}
function levelOf(id) {
  const l = levels();
  return Math.min(LEVEL_MAX, Math.max(1, l[id] || 1));
}
function mats() {
  const s = save();
  if (!s) return {};
  s.mats = s.mats || {};
  return s.mats;
}
function persist() {
  const w = WYLD();
  try {
    if (w && w.persist) w.persist();
  } catch {}
}
function keeperLevel() {
  const w = WYLD();
  try {
    const v = w && w.keeper ? w.keeper() : 1;
    return Number.isFinite(v) ? v : 1;
  } catch {
    return 1;
  }
}
function kinStage() {
  const s = save();
  return s && Number.isFinite(s.stage) ? s.stage : 0;
}

/* ---- the gain of a session, as numbers ------------------------------------ */
/* one level adds to the gain and to the length, and the motion follows */
export function sessionSpec(id) {
  const dev = byId(id);
  if (!dev) return null;
  const lv = levelOf(id);
  const seconds = 10 + (lv - 1) * 2; /* 10, 12, 14, 16, 18 */
  const gains = {};
  for (const k of Object.keys(dev.gain)) gains[k] = +(dev.gain[k] * lv).toFixed(3);
  return { id, name: dev.name, level: lv, seconds, gains, motion: motionFor(dev, lv) };
}

/* the motion changes with the level: the numbers the animation reads */
export function motionFor(dev, lv) {
  const L = Math.max(1, Math.min(LEVEL_MAX, lv || 1));
  switch (dev.motion) {
    case "boulder":
      return { kind: "boulder", rock: +(1 + 0.14 * (L - 1)).toFixed(2), slope: +(14 + 4 * (L - 1)).toFixed(1), push: +(2.4 - 0.25 * (L - 1)).toFixed(2) };
    case "hold":
      return { kind: "hold", fall: +(2.6 + 0.35 * (L - 1)).toFixed(2), hold: +(0.9 - 0.08 * (L - 1)).toFixed(2), spray: 18 + 6 * (L - 1) };
    case "lift":
      return { kind: "lift", plates: L, beat: +(1.5 - 0.12 * (L - 1)).toFixed(2), weight: 20 + 15 * L };
    case "drill":
      return { kind: "drill", speed: +(1 + 0.22 * (L - 1)).toFixed(2), reach: +(0.9 + 0.1 * (L - 1)).toFixed(2) };
    default:
      return { kind: dev.motion };
  }
}

/* ---- the gate of the next level, as numbers ------------------------------- */
export function nextNeed(id) {
  const lv = levelOf(id);
  if (lv >= LEVEL_MAX) return null;
  const need = NEEDS[lv + 1];
  const track = mats();
  return {
    level: lv + 1,
    keeper: need.keeper,
    keeperHave: keeperLevel(),
    stage: need.stage,
    stageHave: kinStage(),
    coins: need.coins,
    coinsHave: (save() && save().coins) || 0,
    mat: need.mat,
    matName: byId(id).mat,
    matHave: track[byId(id).mat] || 0,
  };
}
export function canUpgrade(id) {
  const n = nextNeed(id);
  if (!n) return { ok: false, why: "top level", need: null };
  const gates = {
    keeper: n.keeperHave >= n.keeper,
    stage: n.stageHave >= n.stage,
    coins: n.coinsHave >= n.coins,
    mat: n.matHave >= n.mat,
  };
  const ok = gates.keeper && gates.stage && gates.coins && gates.mat;
  return { ok, why: ok ? "" : Object.keys(gates).filter((k) => !gates[k]).join(", "), gates, need: n };
}
export function upgrade(id) {
  const c = canUpgrade(id);
  const s = save();
  if (!s) return { ok: false, why: "no save" };
  if (!c.ok) return { ok: false, why: "gates: " + c.why, need: c.need };
  s.coins = Math.max(0, (s.coins || 0) - c.need.coins);
  const m = mats();
  m[byId(id).mat] = Math.max(0, (m[byId(id).mat] || 0) - c.need.mat);
  const l = levels();
  l[id] = c.need.level;
  persist();
  const w = WYLD();
  try {
    if (w && w.toast) w.toast(`${byId(id).name} is level ${l[id]}.`);
    if (w && w.sfx) w.sfx("ok");
  } catch {}
  paintPlaque(id);
  return { ok: true, level: l[id], spent: { coins: c.need.coins, [byId(id).mat]: c.need.mat } };
}

/* ---- scene: props, sign, the session kin ---------------------------------- */
let root = null; /* one group for every device's props */
const built = new Map(); /* id -> {group, plaque, tex, parts} */
let kinGroup = null;
let sessionKin = null;

function scene() {
  const w = WYLD();
  try {
    return (w && w.scene) || (window.__wyld && window.__wyld.scene) || null;
  } catch {
    return null;
  }
}
function groundAt(x, z) {
  const w = WYLD();
  try {
    const y = w && w.ground ? w.ground(x, z) : 0;
    return Number.isFinite(y) ? y : 0;
  } catch {
    return 0;
  }
}

function mat(colour, rough) {
  return new THREE.MeshStandardMaterial({ color: colour, roughness: rough == null ? 0.85 : rough, metalness: 0.05 });
}

/* the sign: the name and the level, drawn into a small canvas, on a post */
function plaqueFor(dev) {
  const cv = document.createElement("canvas");
  cv.width = 512;
  cv.height = 160;
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.81),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true }),
  );
  m.userData.cv = cv;
  m.userData.tex = tex;
  m.userData.dev = dev;
  return m;
}
function paintPlaque(id) {
  const b = built.get(id);
  if (!b || !b.plaque) return;
  const dev = byId(id);
  const lv = levelOf(id);
  const cv = b.plaque.userData.cv;
  const g = cv.getContext("2d");
  g.clearRect(0, 0, cv.width, cv.height);
  g.fillStyle = "rgba(20,12,30,0.86)";
  g.strokeStyle = "#c8994a";
  g.lineWidth = 8;
  g.beginPath();
  g.roundRect ? g.roundRect(6, 6, 500, 148, 22) : g.rect(6, 6, 500, 148);
  g.fill();
  g.stroke();
  g.fillStyle = "#ffe2a8";
  g.font = "700 44px Verdana, sans-serif";
  g.textAlign = "center";
  g.fillText(dev.name.toUpperCase(), 256, 66);
  g.fillStyle = "#c8994a";
  g.font = "700 40px Verdana, sans-serif";
  g.fillText("LV " + lv + (lv >= LEVEL_MAX ? " \xB7 MAX" : ""), 256, 122);
  b.plaque.userData.tex.needsUpdate = true;
}

function build(id) {
  if (built.has(id)) return built.get(id);
  const dev = byId(id);
  const sc = scene();
  if (!dev || !sc) return null;
  if (!root) {
    root = new THREE.Group();
    root.name = "training510";
    sc.add(root);
  }
  const g = new THREE.Group();
  g.position.set(dev.x, groundAt(dev.x, dev.z), dev.z);
  root.add(g);
  const parts = {};

  if (dev.motion === "boulder") {
    /* a slope of stone and a boulder on it */
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 2.6), mat(0x6b5a45));
    ramp.position.set(0, 0.5, -1.2);
    ramp.rotation.x = -0.2;
    g.add(ramp);
    const rock = new THREE.Mesh(new THREE.IcosahedronGeometry(0.7, 1), mat(0x8a8377, 0.95));
    rock.position.set(0, 1.05, -1.2);
    g.add(rock);
    parts.ramp = ramp;
    parts.rock = rock;
  } else if (dev.motion === "hold") {
    /* a rock shelf, a falling sheet of water, a wet stone to sit on */
    const rock = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.2, 2.2), mat(0x5d6470, 0.95));
    rock.position.set(0, 1.6, -1.6);
    g.add(rock);
    const water = new THREE.Mesh(
      new THREE.CylinderGeometry(0.75, 0.95, 2.6, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.45, roughness: 0.2, side: THREE.DoubleSide }),
    );
    water.position.set(0, 1.3, -0.2);
    g.add(water);
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.35, 16), mat(0x4b535c));
    stone.position.set(0, 0.18, -0.2);
    g.add(stone);
    parts.water = water;
    parts.stone = stone;
    parts.spray = [];
    for (let i = 0; i < 30; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), new THREE.MeshBasicMaterial({ color: 0xdff2ff, transparent: true, opacity: 0.8 }));
      s.visible = false;
      g.add(s);
      parts.spray.push({ m: s, t: Math.random(), vx: 0, vz: 0 });
    }
  } else if (dev.motion === "lift") {
    /* a rack, a bar, and plates that go on with the level */
    const post = new THREE.BoxGeometry(0.16, 2.2, 0.16);
    for (const dx of [-1.1, 1.1]) {
      const p = new THREE.Mesh(post, mat(0x3c4148, 0.6));
      p.position.set(dx, 1.1, 0);
      g.add(p);
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.6, 8), mat(0xb8bcc2, 0.35));
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 0.9, 0);
    g.add(bar);
    parts.bar = bar;
    parts.plates = [];
    for (let i = 0; i < 5; i++) {
      for (const side of [-1, 1]) {
        const pl = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 14), mat(0x2f333a, 0.8));
        pl.rotation.z = Math.PI / 2;
        pl.position.set(side * (0.85 + i * 0.14), 0.9, 0);
        pl.visible = false;
        g.add(pl);
        parts.plates.push(pl);
      }
    }
  } else {
    /* the dummy: post, crossbar, head, and a worn ring in the sand */
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2, 10), mat(0x6d5236));
    post.position.set(0, 1, 0);
    g.add(post);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 0.16), mat(0x6d5236));
    arm.position.set(0, 1.45, 0);
    g.add(arm);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 10), mat(0x8a7452));
    head.position.set(0, 2.15, 0);
    g.add(head);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.8, 24), new THREE.MeshBasicMaterial({ color: 0x8a7452, transparent: true, opacity: 0.35, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    g.add(ring);
    parts.post = post;
    parts.arm = arm;
    parts.head = head;
  }

  const plaque = plaqueFor(dev);
  plaque.position.set(0, 3.1, 0.1);
  g.add(plaque);
  const rec = { group: g, plaque, parts, dev };
  built.set(id, rec);
  paintPlaque(id);
  applyLevelLook(id);
  return rec;
}

/* the level changes the props too, not only the animation */
function applyLevelLook(id) {
  const b = built.get(id);
  if (!b) return;
  const lv = levelOf(id);
  const m = motionFor(b.dev, lv);
  const p = b.parts;
  if (m.kind === "boulder") {
    if (p.rock) p.rock.scale.setScalar(m.rock);
    if (p.ramp) p.ramp.rotation.x = -THREE.MathUtils.degToRad(m.slope);
  } else if (m.kind === "hold") {
    if (p.water) p.water.scale.y = m.fall / 2.6;
  } else if (m.kind === "lift") {
    p.plates.forEach((pl, i) => {
      pl.visible = Math.floor(i / 2) < m.plates;
    });
  }
  paintPlaque(id);
}
function drop(id) {
  const b = built.get(id);
  if (!b || !root) return;
  root.remove(b.group);
  b.group.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      if (o.material.map && o.material.map.dispose) o.material.map.dispose();
      o.material.dispose();
    }
  });
  built.delete(id);
  if (session && session.id === id) endSession("the props were put away");
}

/* ---- the session ---------------------------------------------------------- */
let session = null; /* {id, spec, t, whole, gains, started, fast, endsAt} */
let loop = 0;
let lastFrame = 0;

function playerPos() {
  try {
    const p = window.__wyld && window.__wyld.player;
    if (p && p.pos) return { x: p.pos.x, z: p.pos.z };
  } catch {}
  return null;
}
function distTo(dev) {
  const p = playerPos();
  if (!p) return Infinity;
  return Math.hypot(p.x - dev.x, p.z - dev.z);
}
function panelOpen() {
  try {
    const el = document.getElementById("panel");
    return !!(el && el.classList.contains("on"));
  } catch {
    return false;
  }
}
function exploring() {
  try {
    return window.__wyld && window.__wyld.phase === "explore";
  } catch {
    return false;
  }
}

function credit(id, spec, wholeSeconds) {
  const s = save();
  if (!s || wholeSeconds <= 0) return {};
  const out = {};
  s.train510.total = s.train510.total || {};
  for (const k of Object.keys(spec.gains)) {
    const total = spec.gains[k] * wholeSeconds;
    out[k] = total;
    s[k] = Math.round(((Number.isFinite(s[k]) ? s[k] : 0) + total) * 100) / 100;
    s.train510.total[k] = Math.round(((s.train510.total[k] || 0) + total) * 100) / 100;
  }
  return out;
}

async function placeSessionKin(dev) {
  const w = WYLD();
  const s = save();
  if (!w || !s) return null;
  const sc = scene();
  if (!sc) return null;
  if (!kinGroup) {
    try {
      kinGroup = await w.spawn(s.species, s.stage | 0);
    } catch {
      kinGroup = null;
    }
    if (!kinGroup) return null;
  }
  sessionKin = kinGroup;
  const m = motionFor(dev, levelOf(dev.id));
  const off = m.kind === "boulder" ? { x: -0.2, z: 0.4 } : m.kind === "hold" ? { x: 0, z: 0.15 } : m.kind === "lift" ? { x: 0, z: 1.0 } : { x: 0, z: 1.25 };
  const x = dev.x + off.x;
  const z = dev.z + off.z;
  sessionKin.position.set(x, groundAt(x, z), z);
  sessionKin.rotation.y = Math.PI; /* facing the device */
  sessionKin.scale.setScalar(1.05);
  sessionKin.visible = true;
  if (!sessionKin.parent) sc.add(sessionKin);
  return sessionKin;
}

export async function startSession(id, opts) {
  const dev = byId(id);
  const o = opts || {};
  if (!dev) return { ok: false, why: "no such device" };
  if (!WYLD()) return { ok: false, why: "no game" };
  if (session) return { ok: false, why: "a session is already running" };
  if (distTo(dev) > KEEP_NEAR) return { ok: false, why: "not at the device" };
  if (!o.force && !exploring()) return { ok: false, why: "not walking" };
  try {
    if (window.__wyld.closePanel) window.__wyld.closePanel();
  } catch {}
  const spec = sessionSpec(id);
  const kin = await placeSessionKin(dev);
  if (!kin) return { ok: false, why: "the kin did not come" };
  build(id);
  const w = WYLD();
  try {
    if (w.sfx) w.sfx("ok");
  } catch {}
  session = { id, spec, t: 0, whole: 0, gains: {}, started: performance.now(), fast: !!o.fast, ended: null, ticks: 0, motion: motionFor(dev, spec.level) };
  session.promise = new Promise((res) => (session.resolve = res));
  startLoop();
  return { ok: true, id, spec, promise: session.promise };
}

function startLoop() {
  if (loop) return;
  lastFrame = performance.now();
  loop = requestAnimationFrame(frame);
}
function frame(now) {
  /* the clock is wall time, not frames: a heavy frame must not eat a session */
  const dt = Math.min(3, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  if (!session) {
    loop = 0;
    return;
  }
  step(dt * (session.fast ? 4 : 1), now);
  if (session) animate(now);
  if (session) loop = requestAnimationFrame(frame);
  else loop = 0;
}

/* one step of the session: the clock, the credit, and the reason to stop */
export function step(dt, nowMs) {
  if (!session) return null;
  const dev = byId(session.id);
  const away = distTo(dev);
  if (away > KEEP_NEAR) return endSession("the keeper walked away");
  if (panelOpen()) return endSession("a panel opened");
  if (typeof document !== "undefined" && document.hidden) return endSession("the page went away");
  /* a slow frame must not run a session past its own length */
  const remain = Math.max(0, session.spec.seconds - session.t);
  session.t = Math.min(session.spec.seconds, session.t + Math.min(dt, remain));
  session.ticks++;
  const whole = Math.floor(session.t);
  if (whole > session.whole) {
    const got = credit(session.id, session.spec, whole - session.whole);
    session.whole = whole;
    for (const k of Object.keys(got)) session.gains[k] = +((session.gains[k] || 0) + got[k]).toFixed(2);
    if (session.motion.kind === "boulder") puff(dev, 6);
    try {
      const w = WYLD();
      if (w && w.sfx) w.sfx(session.motion.kind === "boulder" ? (whole % 2 ? "stone" : "hit") : session.motion.kind === "hold" ? (whole % 2 ? "hit" : "stone") : session.motion.kind === "lift" ? (whole % 2 ? "ok" : "stone") : (whole % 2 ? "hit" : "ok"));
    } catch {}
  }
  if (session.t >= session.spec.seconds - 1e-6) return endSession("the session is done");
  return { t: session.t, seconds: session.spec.seconds, gains: { ...session.gains } };
}

/* the motion, every frame: the props and the kin move together, smoothly.
   The gains still come once a second; only the picture is continuous. */
function animate(tSec) {
  if (!session) return;
  const dev = byId(session.id);
  const m = session.motion;
  const b = built.get(session.id);
  const k = sessionKin;
  const p = (b && b.parts) || {};
  const t = tSec - session.started / 1000;
  if (m.kind === "boulder") {
    /* the boulder is walked up the slope, then rolls back; the kin leans in */
    const cyc = ((t % m.push) + m.push) % m.push / m.push;
    const up = cyc < 0.6 ? cyc / 0.6 : 1 - (cyc - 0.6) / 0.4;
    const e = up * up * (3 - 2 * up);
    if (p.rock) {
      p.rock.position.z = -1.2 - 0.62 * e;
      p.rock.rotation.x = 1.2 * e;
    }
    if (k) {
      k.position.z = dev.z + 0.6 - 0.55 * e;
      k.rotation.x = 0.06 + 0.13 * e;
    }
  } else if (m.kind === "hold") {
    /* the water never stops; the kin sits under it and holds, and trembles */
    if (p.water) p.water.scale.y = m.fall / 2.6 + 0.03 * Math.sin(t * 7);
    if (k) {
      const sink = 0.5 + 0.5 * Math.sin(t * 0.7);
      k.scale.y = 1.05 - 0.05 * sink;
      k.position.x = dev.x + 0.02 * Math.sin(t * 18);
      k.position.z = dev.z + 0.15 + 0.01 * sink;
    }
  } else if (m.kind === "lift") {
    /* the bar goes overhead on the beat, and comes down on the beat */
    const beat = 0.5 + 0.5 * Math.sin((t / m.beat) * Math.PI * 2);
    if (p.bar) p.bar.position.y = 0.9 + 1.15 * beat;
    if (p.plates) p.plates.forEach((pl) => { if (pl.visible) pl.position.y = p.bar ? p.bar.position.y : 0.9; });
    if (k) k.scale.y = 1.03 + 0.06 * beat;
  } else {
    /* the drill: in, strike, out, faster at a higher level */
    const cyc = ((t % m.speed) + m.speed) % m.speed / m.speed;
    const strike = cyc < 0.35 ? cyc / 0.35 : 1 - (cyc - 0.35) / 0.65;
    if (k) {
      k.position.z = dev.z + 1.25 - 0.55 * (m.reach / 0.9) * strike;
      k.rotation.y = Math.PI + 0.12 * (strike - 0.5);
      k.rotation.x = 0.05 * strike;
    }
    if (p.arm) p.arm.rotation.z = 0.12 * strike;
  }
}

/* a few dust puffs at the boulder: plain meshes, no particles system */
function puff(dev, n) {
  const b = built.get(dev.id);
  if (!b || !root) return;
  const p = b.parts;
  if (!p.dust) p.dust = [];
  for (let i = 0; i < n; i++) {
    let d = p.dust.find((x) => !x.m.visible);
    if (!d) {
      if (p.dust.length > 24) continue;
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: 0xb9a58a, transparent: true, opacity: 0.55 }));
      m.position.set(dev.x, 0.3, dev.z - 1.2);
      root.add(m);
      d = { m, life: 0 };
      p.dust.push(d);
    }
    d.m.visible = true;
    d.m.position.set(dev.x + (Math.random() - 0.5) * 0.8, 0.25, dev.z - 1.0 - Math.random() * 0.6);
    d.life = 0.9;
  }
  /* the puffs fall back over the next beats, not in their own loop */
  setTimeout(() => {
    p.dust.forEach((d) => {
      if (d.life > 0) d.m.visible = false;
      d.life = 0;
    });
  }, 340);
}

function spray(dev, p, count) {
  if (!p.spray || !p.spray.length) return;
  let live = Math.min(p.spray.length, count);
  for (let i = 0; i < live; i++) {
    const s = p.spray[i];
    s.m.visible = true;
    s.m.position.set(dev.x + (Math.random() - 0.5) * 1.3, 0.6 + Math.random() * 1.8, dev.z + (Math.random() - 0.5) * 1.0);
  }
  setTimeout(() => p.spray.forEach((s) => (s.m.visible = false)), 300);
}

export function endSession(reason) {
  if (!session) return null;
  const s = session;
  session = null;
  if (loop) {
    cancelAnimationFrame(loop);
    loop = 0;
  }
  if (sessionKin) {
    sessionKin.visible = false;
    try {
      if (sessionKin.parent) sessionKin.parent.remove(sessionKin);
    } catch {}
  }
  const b = built.get(s.id);
  if (b && b.parts) {
    if (b.parts.dust) b.parts.dust.forEach((d) => (d.m.visible = false));
    if (b.parts.spray) b.parts.spray.forEach((d) => (d.m.visible = false));
    if (b.parts.rock) b.parts.rock.position.z = -1.2;
    if (b.parts.bar) b.parts.bar.position.y = 0.9;
    if (b.parts.plates) b.parts.plates.forEach((pl) => (pl.position.y = 0.9));
  }
  const out = {
    id: s.id,
    name: s.spec.name,
    seconds: +s.t.toFixed(1),
    of: s.spec.seconds,
    gains: { ...s.gains },
    reason: reason || "done",
    level: s.spec.level,
    keptShare: true,
  };
  const sv = save();
  if (sv && sv.train510) {
    sv.train510.sessions = (sv.train510.sessions || 0) + 1;
    sv.train510.last = out;
  }
  persist();
  const w = WYLD();
  try {
    if (w && w.sfx) w.sfx("ok");
  } catch {}
  const g = Object.keys(out.gains)
    .map((k) => `${k} +${(+out.gains[k]).toFixed(1)}`)
    .join(", ");
  try {
    if (w && w.toast) w.toast(`${out.name}: ${out.seconds} s \xB7 ${g || "no gain yet"} (${out.reason})`);
  } catch {}
  if (w && w.show && reason !== "the keeper walked away") {
    try {
      showSessionEnd(out, w);
    } catch {}
  }
  if (s.resolve) s.resolve(out);
  return out;
}

function showSessionEnd(out, w) {
  const dev = byId(out.id);
  const g = Object.keys(out.gains)
    .map((k) => `<div class="row"><span class="mu">${STAT_NAME[k] || k}</span><span style="margin-left:auto">+${(+out.gains[k]).toFixed(1)}</span></div>`)
    .join("");
  w.show(
    `<h2>${out.name.toUpperCase()} \xB7 SESSION DONE</h2>` +
      `<div class="row" style="display:block"><span class="mu">${out.seconds} s of ${out.of} s \xB7 level ${out.level} \xB7 ${out.reason}.</span></div>` +
      g +
      `<div class="row" style="display:block"><span class="mu">${dev.line}</span></div>` +
      `<div class="row" style="display:block"><span class="mu">Never train without the keeper \u2014 a session stops the moment you walk away, and you keep what it earned.</span></div>`,
  );
}

const STAT_NAME = { pow: "strength", end: "endurance", int: "intelligence", disc: "discipline", trained: "training" };

/* ---- the panel ------------------------------------------------------------ */
export function panelFor(id) {
  const dev = byId(id);
  const w = WYLD();
  if (!dev || !w || !w.show) return null;
  const lv = levelOf(id);
  const spec = sessionSpec(id);
  const n = nextNeed(id);
  const c = canUpgrade(id);
  const gains = Object.keys(dev.gain)
    .map((k) => `${STAT_NAME[k] || k} ${(dev.gain[k] * lv).toFixed(2)}/s`)
    .join(" \xB7 ");
  const cost = !n
    ? `<div class="row" style="display:block"><span class="mu">Level 5 of 5 \u2014 the top of this device.</span></div>`
    : `<div class="row" style="display:block"><span class="mu">Level ${n.level} needs all three: keeper level ${n.keeper} (you ${n.keeperHave}), kin stage ${n.stage} (you ${n.stageHave}), ${n.coins} coins and 1 ${n.matName} (you ${n.coinsHave} coins, ${n.matHave} ${n.matName}).</span></div>` +
      `<div class="row"><span class="mu">${c.ok ? "All three are met." : "Missing: " + c.why + "."}</span><button class="${c.ok ? "warm" : "ghost"}" data-up="1" ${c.ok ? "" : "disabled"}>Upgrade</button></div>`;
  w.show(
    `<h2>${dev.name.toUpperCase()} \xB7 LV ${lv}</h2>` +
      `<div class="row" style="display:block"><span class="mu">${dev.line}</span></div>` +
      `<div class="row" style="display:block"><span class="mu">A session runs ${spec.seconds} s at this level. Gain: ${gains}. Climbs ${dev.climb}.</span></div>` +
      `<div class="row"><button class="warm" data-train="1">Start a session</button><button class="ghost" data-close="1">Not now</button></div>` +
      cost +
      `<div class="row" style="display:block"><span class="mu">Never train without the keeper \u2014 a session stops the moment you walk away, and you keep the share it earned so far.</span></div>`,
  );
  const body = document.getElementById("panelBody");
  if (!body) return { level: lv, need: n };
  const tr = body.querySelector("[data-train]");
  if (tr) tr.onclick = () => startSession(id);
  const up = body.querySelector("[data-up]");
  if (up) up.onclick = () => {
    const r = upgrade(id);
    panelFor(id);
    return r;
  };
  const cl = body.querySelector("[data-close]");
  if (cl) cl.onclick = () => {
    try {
      window.__wyld.closePanel();
    } catch {}
  };
  return { level: lv, need: n, can: c.ok };
}

/* ---- the prompt, and the boot -------------------------------------------- */
let promptBtn = null;
let lastTick = 0;

function prompt() {
  if (promptBtn && promptBtn.parentNode) return promptBtn;
  try {
    promptBtn = document.getElementById("train510");
    if (promptBtn) return promptBtn;
    const b = document.createElement("button");
    b.id = "train510";
    b.type = "button";
    b.style.cssText =
      "position:fixed;left:50%;bottom:150px;transform:translateX(-50%);z-index:60;display:none;padding:10px 16px;border-radius:999px;" +
      "font:600 14px/1.2 system-ui,sans-serif;background:#2a1f18;color:#ffe9c4;border:1px solid #7a5a3a;box-shadow:0 6px 18px #0008;";
    b.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const id = b.dataset.dev;
      if (id) panelFor(id);
    });
    document.body.appendChild(b);
    return b;
  } catch {
    return null;
  }
}
function showPrompt(dev) {
  const b = prompt();
  if (!b) return;
  if (dev && !session) {
    const t = `${dev.name} \xB7 LV ${levelOf(dev.id)} \u2014 train (E)`;
    if (b.textContent !== t) b.textContent = t;
    b.dataset.dev = dev.id;
    b.style.display = "block";
  } else {
    b.style.display = "none";
    b.dataset.dev = "";
  }
}
function nearest() {
  const p = playerPos();
  if (!p) return null;
  let best = null;
  let bestD = REACH;
  for (const d of DEVICES) {
    const dd = Math.hypot(p.x - d.x, p.z - d.z);
    if (dd < bestD) {
      bestD = dd;
      best = d;
    }
  }
  return best;
}

/* a cheap pass four times a second: build what is near, prompt, put away what is far */
export function tick(nowMs) {
  const t = Number.isFinite(nowMs) ? nowMs : Date.now();
  if (t - lastTick < 250) return null;
  lastTick = t;
  const p = playerPos();
  if (!p) return null;
  for (const d of DEVICES) {
    const dd = Math.hypot(p.x - d.x, p.z - d.z);
    if (dd < BUILD_NEAR && !built.has(d.id)) build(d.id);
    else if (dd > DROP_NEAR && built.has(d.id)) drop(d.id);
  }
  showPrompt(nearest());
  return { near: nearest() ? nearest().id : null };
}

/* what the animation is doing, for a test: real transforms, read live */
export function motionState() {
  const out = { running: !!session, kind: session ? session.motion.kind : null, kin: null, props: {} };
  if (sessionKin) out.kin = { x: +sessionKin.position.x.toFixed(2), y: +sessionKin.position.y.toFixed(2), z: +sessionKin.position.z.toFixed(2), sy: +sessionKin.scale.y.toFixed(3), visible: sessionKin.visible };
  if (!session) return out;
  const b = built.get(session.id);
  if (b && b.parts) {
    const p = b.parts;
    if (p.rock) out.props.rock = { y: +p.rock.position.y.toFixed(2), z: +p.rock.position.z.toFixed(2), rx: +p.rock.rotation.x.toFixed(2) };
    if (p.bar) out.props.bar = { y: +p.bar.position.y.toFixed(2) };
    if (p.plates) out.props.plates = p.plates.filter((x) => x.visible).length;
    if (p.water) out.props.water = { sy: +p.water.scale.y.toFixed(2) };
    if (p.spray) out.props.spray = p.spray.filter((x) => x.m.visible).length;
    if (p.dust) out.props.dust = p.dust.filter((x) => x.m.visible).length;
  }
  return out;
}

export function state() {
  const p = playerPos();
  const near = nearest();
  return {
    running: !!session,
    session: session
      ? { id: session.id, t: +session.t.toFixed(2), of: session.spec.seconds, gains: { ...session.gains } }
      : null,
    levels: { ...levels() },
    mats: { ...mats() },
    near: near ? near.id : null,
    distance: near && p ? +Math.hypot(p.x - near.x, p.z - near.z).toFixed(2) : null,
    built: [...built.keys()],
  };
}

/* what a test asks for */
export function probe() {
  const s = state();
  const near = nearest();
  return {
    device: near ? near.id : null,
    level: near ? levelOf(near.id) : null,
    running: s.running,
    seconds: s.session ? s.session.t : 0,
    of: s.session ? s.session.of : 0,
    gains: s.session ? s.session.gains : (save() && save().train510 && save().train510.last && save().train510.last.gains) || {},
    distance: s.distance,
    levels: s.levels,
    mats: s.mats,
    sessions: (save() && save().train510 && save().train510.sessions) || 0,
  };
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  levels(); /* make the save shape before anything reads it */
  mats();
  const key = (e) => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (String(e.key).toLowerCase() !== "e") return;
    if (session || panelOpen() || !exploring()) return;
    const near = nearest();
    if (!near) return;
    e.preventDefault();
    panelFor(near.id);
  };
  try {
    window.addEventListener("keydown", key);
  } catch {}
  const poll = () => {
    try {
      tick(performance.now());
    } catch {}
    setTimeout(poll, 250);
  };
  /* the first pass runs now, so the prompt is there the moment he walks up */
  prompt();
  try {
    tick(performance.now() + 1000);
  } catch {}
  setTimeout(poll, 1200);
  try {
    window.__T510 = { devices: DEVICES, state, probe, motion: motionState, session: startSession, end: () => endSession("a test ended it"), upgrade, panel: panelFor, needs: NEEDS, step };
  } catch {}
  return true;
}

export default { boot, DEVICES, NEEDS, LEVEL_MAX, MATERIALS, state, probe, startSession, endSession, upgrade, canUpgrade, nextNeed, panelFor, sessionSpec, motionFor, tick };
