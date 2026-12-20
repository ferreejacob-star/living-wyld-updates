/* Build 513, step 5 — THE CHALKBOARD beside the ranch.

   Jacob's words: when a kin misbehaves it is sent to the board and writes lines
   on it in a short scene, chalk squeaking, the words filling in on the slate.
   Discipline up, joy down, and the written line is readable.

   What this file owns:
     - one board in the world: a green slate in a wooden frame on two posts, a
       chalk tray with two chalks and an eraser, standing at yard + (6, 4) and
       turned to face the paddock where the second kin stands;
     - `send(reason)` for the three misbehaviours: "food" (a disliked food),
       "lost" (a lost bout) and "low" (a day of low discipline). Five copies of
       one line are written, left to right, about 250 ms apart, with a chalk
       squeak on each line;
     - afterwards discipline +4 (cap 100) and joy -6 (floor 0), both written to
       `save.d.ranch512.kin`, and one line of it in `save.d.ranch512.last`;
     - `due(state)` for the caller: a kin that has gone a game day with
       discipline under 30 is due for the board. This module never writes on its
       own timer; the caller sends the kin.

   Save: `save.chalk513 = { writes, last, reason, lines, dayChecked }`.
   One scene at a time: a guard drops any send within 8 s of the last one.

   Public: boot(), send(reason), due(state), probation(), view(), state(),
   probe(), LINES, REASONS.
*/

import * as THREE from "three";

const W = () => {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
};
const base = () => {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
};

/* the three misbehaviours, and the line each one writes */
export const LINES = {
  food: "I will not turn my nose up at good food.",
  lost: "I will finish what I start.",
  low: "I will mind my keeper.",
};
export const REASONS = ["food", "lost", "low"];
const COPIES = 5; /* the line is written five times, as Jacob asked */
const LINE_MS = 250; /* per line */
const GUARD_MS = 8000; /* one scene at a time */

const AT = { x: 6, z: 4 }; /* from the yard centre */
const BOARD_W = 2.4;
const BOARD_H = 1.5;

function yard() {
  const w = W();
  return (w && w.yard) || { x: 0, z: -11, r: 8.4 };
}

function ground(x, z) {
  const w = W();
  try {
    if (w && w.ground) return w.ground(x, z);
  } catch {}
  return 0;
}

function persist() {
  const w = W();
  try {
    if (w && w.persist) w.persist();
  } catch {}
}

function toast(t) {
  const w = W();
  try {
    if (w && w.toast) w.toast(t);
  } catch {}
}

function show(html) {
  const w = W();
  try {
    if (w && w.show) w.show(html);
  } catch {}
}

function sfx(name) {
  const w = W();
  try {
    if (w && w.sfx) w.sfx(name);
  } catch {}
}

function data() {
  const w = W();
  const d = w && w.save ? w.save : null;
  if (!d) return null;
  if (!d.chalk513 || typeof d.chalk513 !== "object") {
    d.chalk513 = { writes: 0, last: "", reason: null, lines: [], dayChecked: null };
  }
  const c = d.chalk513;
  if (!Array.isArray(c.lines)) c.lines = [];
  return c;
}

function ranch() {
  const w = W();
  const d = w && w.save ? w.save : null;
  return d && d.ranch512 && typeof d.ranch512 === "object" ? d.ranch512 : null;
}

/* ---- the board in the world --------------------------------------------- */
const board = { group: null, tex: null, canvas: null, ctx: null, drawn: 0, lines: [], built: false, spot: null };

function makeCanvasTexture() {
  if (!board.canvas) {
    const cv = document.createElement("canvas");
    cv.width = 512;
    cv.height = 320;
    board.canvas = cv;
    board.ctx = cv.getContext("2d");
    const tex = new THREE.CanvasTexture(cv);
    if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
    board.tex = tex;
  }
  return board.tex;
}

/* the slate as it looks with nothing written on it */
function slateBase(progressLines, chars) {
  const c = board.ctx;
  if (!c) return;
  const cv = board.canvas;
  c.fillStyle = "#1e3a2e"; /* dark green slate */
  c.fillRect(0, 0, cv.width, cv.height);
  /* the faint rule lines of a school board */
  c.strokeStyle = "rgba(232,244,236,0.10)";
  c.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = 96 + i * 40;
    c.beginPath();
    c.moveTo(24, y + 4);
    c.lineTo(cv.width - 24, y + 4);
    c.stroke();
  }
  /* the frame shadow inside the slate, so it reads as a board and not a panel */
  c.strokeStyle = "rgba(0,0,0,0.35)";
  c.lineWidth = 10;
  c.strokeRect(5, 5, cv.width - 10, cv.height - 10);
  c.fillStyle = "rgba(232,244,236,0.55)";
  c.font = "600 20px Georgia, serif";
  c.fillText("LINES", 26, 54);
  /* the chalk is white, and a little uneven, like chalk */
  const lines = progressLines || [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const y = 96 + i * 40;
    const shownChars = i === lines.length - 1 ? Math.min(line.text.length, chars | 0) : line.text.length;
    const text = line.text.slice(0, shownChars);
    c.fillStyle = "rgba(240,248,242,0.94)";
    c.font = "18px Georgia, serif";
    c.fillText(text, 30, y);
    /* the tiny broken chips of chalk at the end of a finished line */
    if (shownChars >= line.text.length) {
      c.fillStyle = "rgba(240,248,242,0.35)";
      c.fillRect(30 + c.measureText(text).width + 4, y - 4, 3, 2);
    }
  }
  if (board.tex) board.tex.needsUpdate = true;
}

function build() {
  const w = W();
  if (!w || !w.scene || board.built) return board.built;
  const T = THREE;
  const y0 = yard();
  const x = y0.x + AT.x;
  const z = y0.z + AT.z;
  const gy = ground(x, z);
  const g = new T.Group();
  g.name = "chalkboard-513";
  /* every part is placed in the group's own frame, so a turn of the group turns
     the whole board: posts, frame, slate, tray and the chalk on it */
  const g0 = new T.Group();

  const post = new T.MeshStandardMaterial({ color: 0x5a4126, roughness: 0.92 });
  const frame = new T.MeshStandardMaterial({ color: 0x7a5a34, roughness: 0.85 });
  const tray = new T.MeshStandardMaterial({ color: 0x6b4c2c, roughness: 0.9 });

  for (const dx of [-1.18, 1.18]) {
    const p = new T.Mesh(new T.BoxGeometry(0.16, 2.5, 0.16), post);
    p.position.set(dx, 1.25, 0);
    g0.add(p);
  }
  const back = new T.Mesh(new T.BoxGeometry(BOARD_W + 0.34, BOARD_H + 0.34, 0.1), frame);
  back.position.set(0, 1.62, 0);
  g0.add(back);
  for (const dy of [-(BOARD_H / 2 + 0.1), BOARD_H / 2 + 0.1]) {
    const edge = new T.Mesh(new T.BoxGeometry(BOARD_W + 0.36, 0.12, 0.14), tray);
    edge.position.set(0, 1.62 + dy, 0.01);
    g0.add(edge);
  }
  for (const dx of [-(BOARD_W / 2 + 0.1), BOARD_W / 2 + 0.1]) {
    const edge = new T.Mesh(new T.BoxGeometry(0.12, BOARD_H + 0.24, 0.14), tray);
    edge.position.set(dx, 1.62, 0.01);
    g0.add(edge);
  }
  const tex = makeCanvasTexture();
  slateBase([], 0);
  const slate = new T.Mesh(new T.PlaneGeometry(BOARD_W, BOARD_H), new T.MeshBasicMaterial({ map: tex }));
  slate.name = "chalkboard-slate";
  slate.position.set(0, 1.62, 0.06);
  g0.add(slate);

  /* the chalk tray, two chalks and an eraser */
  const t = new T.Mesh(new T.BoxGeometry(BOARD_W + 0.2, 0.06, 0.26), tray);
  t.position.set(0, 0.8, 0.14);
  g0.add(t);
  const chalkMat = new T.MeshStandardMaterial({ color: 0xf2f0e6, roughness: 0.98 });
  for (const dx of [-0.5, 0.42]) {
    const ch = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.22, 6), chalkMat);
    ch.rotation.z = Math.PI / 2;
    ch.position.set(dx, 0.87, 0.16);
    g0.add(ch);
  }
  const eraser = new T.Mesh(new T.BoxGeometry(0.34, 0.07, 0.12), new T.MeshStandardMaterial({ color: 0x2f3a44, roughness: 0.9 }));
  eraser.position.set(0.06, 0.9, 0.2);
  g0.add(eraser);

  g.add(g0);
  g.position.set(x, gy, z);
  const paddock = { x: y0.x + 7, z: y0.z - 6 };
  g.rotation.y = Math.atan2(paddock.x - x, paddock.z - z);
  w.scene.add(g);
  board.group = g;
  board.built = true;
  board.spot = { x, z, y: gy, facing: g.rotation.y };
  return true;
}

function kin() {
  const g = base();
  try {
    return g && g.scene ? g.scene.getObjectByName("ranch-kin-512") : null;
  } catch {
    return null;
  }
}

/* put the kin at the board for the scene, and put it back afterwards */
function standAtBoard() {
  const k = kin();
  if (!k || !board.spot) return null;
  const keep = { x: k.position.x, y: k.position.y, z: k.position.z, r: k.rotation.y };
  const s = board.spot;
  const fx = s.x + Math.sin(s.facing) * 1.7;
  const fz = s.z + Math.cos(s.facing) * 1.7;
  k.position.set(fx, ground(fx, fz), fz);
  k.rotation.y = s.facing + Math.PI; /* facing the slate */
  return () => {
    try {
      k.position.set(keep.x, keep.y, keep.z);
      k.rotation.y = keep.r;
    } catch {}
  };
}

/* ---- the scene ---------------------------------------------------------- */
let busy = false;
let lastAt = 0;

export function send(reason) {
  const why = REASONS.indexOf(String(reason)) >= 0 ? String(reason) : "low";
  const c = data();
  const r = ranch();
  if (!c) return { ok: false, why: "no save" };
  if (!r || !r.kin) return { ok: false, why: "there is no second kin at the ranch to send" };
  const now = Date.now();
  if (busy) return { ok: false, why: "the chalk is still moving" };
  if (now - lastAt < GUARD_MS) return { ok: false, why: "one scene at a time: " + Math.round((GUARD_MS - (now - lastAt)) / 1000) + " s to wait" };
  build();
  busy = true;
  lastAt = now;
  /* a watchdog: if a scene ever stops halfway, the chalk is free again */
  setTimeout(() => {
    busy = false;
  }, 12000);
  const text = LINES[why];
  const stopStand = standAtBoard();
  const lines = Array.from({ length: COPIES }, () => ({ text, reason: why }));
  board.lines = lines;
  let i = 0;
  const step = () => {
    if (i >= lines.length) {
      /* the writing is done: the lesson is learned, and it costs the kin */
      const k = r.kin;
      const before = { disc: k.disc | 0, joy: k.joy | 0 };
      k.disc = Math.min(100, (k.disc | 0) + 4);
      k.joy = Math.max(0, (k.joy | 0) - 6);
      r.last =
        why === "food"
          ? "Sent to the board for turning its nose up at food. Discipline is up, joy is down."
          : why === "lost"
            ? "Sent to the board for a lost bout. It wrote the line five times."
            : "Sent to the board for a low day. Discipline is up, joy is down.";
      c.writes = (c.writes | 0) + 1;
      c.last = text;
      c.reason = why;
      c.lines = lines.map((l) => l.text);
      c.before = before;
      c.after = { disc: k.disc, joy: k.joy };
      persist();
      if (stopStand) stopStand();
      busy = false;
      toast("The kin writes the line five times. Discipline " + before.disc + " \u2192 " + k.disc + ", joy " + before.joy + " \u2192 " + k.joy + ".");
      return { ok: true, reason: why, text, writes: c.writes, before, after: { disc: k.disc, joy: k.joy } };
    }
    const line = lines[i];
    let chars = 0;
    sfx("page"); /* the squeak of the chalk, once per line */
    const write = () => {
      chars += 3;
      try {
        slateBase(board.lines.slice(0, i + 1), chars);
      } catch {}
      if (chars < line.text.length) {
        setTimeout(write, Math.max(16, LINE_MS / Math.ceil(line.text.length / 3)));
      } else {
        i++;
        setTimeout(step, 120);
      }
    };
    write();
    return null;
  };
  /* run the first line now; the rest chain themselves */
  const started = step();
  return started || { ok: true, started: true, reason: why, text, seconds: +(COPIES * (LINE_MS + 120) / 1000).toFixed(2), async: true };
}

/* ---- the day rule ------------------------------------------------------- */
export function due(state) {
  const c = data();
  const r = ranch();
  const w = W();
  const d = w && w.save ? w.save : null;
  if (!c || !r || !r.kin || !d) return { due: false, why: "no kin" };
  const day = Math.floor((Number(d.age) || 0) / 1440);
  const last = c.dayChecked == null ? null : Math.floor(Number(c.dayChecked));
  if (last != null && day <= last) return { due: false, why: "the day has not turned" };
  const low = (r.kin.disc | 0) < 30;
  c.dayChecked = day;
  persist();
  return low ? { due: true, reason: "low", day, disc: r.kin.disc | 0 } : { due: false, reason: null, day, disc: r.kin.disc | 0 };
}

export function probation() {
  const r = ranch();
  const c = data();
  if (!r || !r.kin) return null;
  return {
    disc: r.kin.disc | 0,
    underThirty: (r.kin.disc | 0) < 30,
    lastReason: c ? c.reason : null,
    lastText: c ? c.last : null,
    dayChecked: c ? c.dayChecked : null,
  };
}

/* ---- the panel: what the board says, and a way to send the kin ---------- */
export function view() {
  const c = data();
  const r = ranch();
  if (!c || !r) return null;
  const rows = (c.lines && c.lines.length ? c.lines : Array.from({ length: COPIES }, () => LINES[c.reason] || LINES.low))
    .map((t) => `<div class="row" style="display:block"><span style="font-family:Georgia,serif;color:#e9f2e9">${t}</span></div>`)
    .join("");
  show(
    `<h2>THE CHALKBOARD</h2>` +
      `<div class="row" style="display:block"><span class="mu">${r.kin ? r.kin.species.replace(/-/g, " ") : "no kin"} \xB7 discipline ${r.kin ? r.kin.disc | 0 : 0} \xB7 ${c.writes | 0} visits</span></div>` +
      `<div class="row" style="display:block;background:#1e3a2e;border-radius:10px;padding:10px 12px">${rows}</div>` +
      `<div class="row">${REASONS.map((x) => `<button class="ghost" data-chalk513="${x}">Send: ${x}</button>`).join("")}</div>` +
      `<div class="row"><span class="mu">${r.last || "nothing written yet."}</span></div>`,
  );
  const body = typeof document !== "undefined" ? document.getElementById("panelBody") : null;
  if (body)
    body.querySelectorAll("[data-chalk513]").forEach((b) => {
      b.onclick = () => {
        const res = send(b.dataset.chalk513);
        toast(res.ok ? "The scene is running on the board." : res.why);
        if (res.async) setTimeout(view, 2000);
      };
    });
  return { lines: c.lines, writes: c.writes | 0, reason: c.reason };
}

export function state() {
  const c = data();
  const r = ranch();
  const w = W();
  const d = w && w.save ? w.save : null;
  return {
    built: board.built,
    spot: board.spot,
    writes: c ? c.writes | 0 : 0,
    last: c ? c.last : "",
    reason: c ? c.reason : null,
    lines: c ? c.lines : [],
    before: c ? c.before || null : null,
    after: c ? c.after || null : null,
    kin: r && r.kin ? { species: r.kin.species, disc: r.kin.disc | 0, joy: r.kin.joy | 0 } : null,
    busy,
    day: d ? Math.floor((Number(d.age) || 0) / 1440) : 0,
    lastAt,
  };
}

export function probe() {
  const w = W();
  const g = base();
  const k = kin();
  return {
    built: board.built,
    spot: board.spot,
    inScene: !!(w && w.scene && board.group && board.group.parent),
    kinAtBoard: k && board.spot ? +Math.hypot(k.position.x - board.spot.x, k.position.z - board.spot.z).toFixed(2) : null,
    triangle: board.group ? (() => { let n = 0; board.group.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.index) n += o.geometry.index.count / 3; else if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) n += o.geometry.attributes.position.count / 3; }); return Math.round(n); })() : 0,
    phase: g && (g.phaseName || g.phase) ? g.phaseName || g.phase : null,
    size: { w: BOARD_W, h: BOARD_H },
  };
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const go = () => {
    try {
      if (!W() || !W().scene) return false;
      build();
      return board.built;
    } catch {
      return false;
    }
  };
  if (!go()) {
    const iv = setInterval(() => {
      if (go()) clearInterval(iv);
    }, 500);
    setTimeout(() => clearInterval(iv), 30000);
  }
  try {
    window.__C513 = { boot, send, due, probation, view, state, probe, LINES, REASONS };
  } catch {}
  return true;
}

export default { boot, send, due, probation, view, state, probe, LINES, REASONS };
