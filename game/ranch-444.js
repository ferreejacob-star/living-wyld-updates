/* Build 444 — the inside of the ranch home, and feeding at the ranch.

   What this owns:
   - one room's numbers: where the walls are, where the door is, what a person
     can walk into. The game builds the room from its own props and registers
     the same walls from here, so the test and the game cannot disagree;
   - the room is loaded when the player is near the door or inside, and dropped
     from the scene when the player walks away, so it costs no draw call in the
     world outside;
   - the window follows the day clock while the player is inside;
   - one prompt: walk up to the bowl inside, or the trough in the yard, with food
     in the pack, and a small button appears. Tap it and the feed scene plays in
     that place. Nothing is listed in a menu with no scene.

   Pure parts first (no THREE, no DOM), so the node test is real. */

export const HOME = { x: -5.8, z: -10.8, w: 5.8, d: 5, h: 2.8, doorHalf: 0.72 };
export const HOME_BOWL = { x: -3.55, z: -8.9 }; /* the bowl by the hearth, inside */
export const YARD_TROUGH = { x: 1.9, z: 2.6 }; /* the trough in the yard */
export const LOAD_NEAR = 9; /* the room loads this close to the door */
export const KEEP_NEAR = 11; /* and is kept until this far: no in-and-out flicker */
export const REACH = 2.3; /* how close a person must stand to use a bowl */
export const PROMPT_INSIDE = "Feed your kin at the hearth";
export const PROMPT_OUTSIDE = "Feed your kin at the trough";

export function bounds() {
  return {
    x0: HOME.x - HOME.w / 2,
    x1: HOME.x + HOME.w / 2,
    z0: HOME.z - HOME.d / 2,
    z1: HOME.z + HOME.d / 2,
  };
}

/* inside the room: the same margin the game's own Ai() uses */
export function inside(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return false;
  const b = bounds();
  return x > b.x0 + 0.2 && x < b.x1 - 0.05 && z > b.z0 + 0.2 && z < b.z1 - 0.2;
}

/* the five wall runs, with the gap in the east wall that is the door */
export function walls() {
  const b = bounds();
  const r = b.x0 + 0.2;
  const i = b.x1 - 0.2;
  const l = b.z0 + 0.2;
  const c = b.z1 - 0.2;
  const s = HOME.z;
  const half = HOME.doorHalf;
  const seg = (ax, az, bx, bz) => ({ ax, az, bx, bz, r: 0.13, h: HOME.h + 0.4, own: "home" });
  return [
    seg(b.x0, b.z0, b.x1, b.z0), /* the back wall, behind the bed */
    seg(b.x0, b.z1, b.x1, b.z1), /* the wall with the window */
    seg(b.x0, b.z0, b.x0, b.z1), /* the west wall */
    seg(b.x1, b.z0, b.x1, s - half), /* east wall, north of the door */
    seg(b.x1, s + half, b.x1, b.z1), /* east wall, south of the door */
  ];
}

/* the furniture a person cannot walk through, as circles */
export function furniture() {
  const b = bounds();
  const r = b.x0 + 0.2;
  const i = b.x1 - 0.2;
  const l = b.z0 + 0.2;
  const n = HOME.x;
  const s = HOME.z;
  return [
    { x: r + 0.85, z: s - 0.6, r: 0.95, h: 0.9, own: "home" }, /* the bed */
    { x: n + 1, z: s + 1.15, r: 0.78, h: 0.85, own: "home" }, /* the table */
    { x: n - 0.15, z: l + 0.2, r: 0.85, h: 1.4, own: "home" }, /* the hearth */
    { x: r + 0.75, z: s + 1.5, r: 0.5, h: 0.65, own: "home" }, /* the shelf */
    { x: n - 0.9, z: b.z1 - 0.28, r: 0.6, h: 1.7, own: "home" }, /* the shelf on the window wall */
    { x: HOME_BOWL.x, z: HOME_BOWL.z, r: 0.45, h: 0.55, own: "home" }, /* the bowl */
  ];
}

export function blockers() {
  return walls().concat(furniture());
}

/* the same test the game uses for a blocker: a segment, or a circle */
export function blocked(x, z, radius, list) {
  const rr = Number.isFinite(radius) ? radius : 0;
  for (const b of list || blockers()) {
    if (b.bx !== undefined) {
      const dx = b.bx - b.ax;
      const dz = b.bz - b.az;
      const len = dx * dx + dz * dz || 1;
      let t = ((x - b.ax) * dx + (z - b.az) * dz) / len;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = b.ax + dx * t;
      const pz = b.az + dz * t;
      const d2 = (x - px) * (x - px) + (z - pz) * (z - pz);
      const lim = (b.r || 0.13) + rr;
      if (d2 < lim * lim) return true;
    } else {
      const d = Math.hypot(x - b.x, z - b.z);
      if (d < (b.r || 0.2) + rr) return true;
    }
  }
  return false;
}

/* where a feed would happen: the room, the yard trough, or out in the wilds */
export function placeOf(x, z) {
  if (inside(x, z)) return "home";
  if (Math.hypot(x - YARD_TROUGH.x, z - YARD_TROUGH.z) < 6.2) return "trough";
  return "wild";
}

/* the prompt: only where a feed makes sense, and only with food in the pack */
export function promptFor(x, z, hasFood, taste) {
  if (!hasFood) return null;
  const tail = taste ? " · " + taste : "";
  if (inside(x, z)) return Math.hypot(x - HOME_BOWL.x, z - HOME_BOWL.z) < REACH ? PROMPT_INSIDE + tail : null;
  if (Math.hypot(x - YARD_TROUGH.x, z - YARD_TROUGH.z) < REACH) return PROMPT_OUTSIDE + tail;
  return null;
}

/* the door: the middle of the gap in the east wall */
export function doorPoint() {
  const b = bounds();
  return { x: b.x1, z: HOME.z };
}

export function distanceToDoor(x, z) {
  const d = doorPoint();
  return Math.hypot(x - d.x, z - d.z);
}

/* loaded near the door or inside, kept a little longer so a step back and
   forth does not load and drop the room again */
export function wantsRoom(x, z, wasShown) {
  if (inside(x, z)) return true;
  const d = distanceToDoor(x, z);
  return wasShown ? d < KEEP_NEAR : d < LOAD_NEAR;
}

/* the window: daylight when the sun is up, warm firelight at night */
export function windowLook(night) {
  const n = Math.max(0, Math.min(1, Number(night) || 0));
  return {
    opacity: +(0.3 + n * 0.5).toFixed(3),
    colour: n > 0.5 ? 0xdcb98f : 0xfde6a0,
    firelight: +(0.9 + n * 1.1).toFixed(2),
  };
}

/* the bed: where the rest scene looks, inside the room, unchanged otherwise */
export function bedSpot() {
  return { kind: "home", x: HOME.x, z: HOME.z, safe: true };
}

/* ---------- the browser wiring ---------- */

const api = () => {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
};

let state = { shown: false, loaded: false, lastAt: 0, prompt: null, ticks: 0, attaches: 0, detaches: 0, feeds: 0 };
let button = null;

/* the room enters and leaves the scene, so it costs nothing while he is out */
export function attach(group) {
  const a = api();
  const scene = a && a.scene;
  if (!group) return false;
  if (!scene) return false;
  if (state.shown) return true;
  scene.add(group);
  state.shown = true;
  state.attaches++;
  return true;
}

export function detach(group) {
  const a = api();
  const scene = a && a.scene;
  if (!group || !scene) return false;
  if (!state.shown) return true;
  if (scene.remove) scene.remove(group);
  else if (scene.children) {
    const i = scene.children.indexOf(group);
    if (i >= 0) scene.children.splice(i, 1);
  }
  state.shown = false;
  state.detaches++;
  return true;
}

function touch() {
  if (button && button.parentNode) return button;
  try {
    button = document.getElementById("ranch444");
    if (button) return button;
    button = document.createElement("button");
    button.id = "ranch444";
    button.type = "button";
    button.className = "btn ranch444";
    button.style.cssText =
      "position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:60;display:none;padding:10px 16px;border-radius:999px;font:600 14px/1 system-ui;background:#2a1f18;color:#ffe9c4;border:1px solid #7a5a3a;";
    button.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      const a = api();
      if (!a || !a.feedAny444) return;
      try {
        if (a.feedAny444()) state.feeds++;
      } catch {}
      show(null);
    });
    document.body.appendChild(button);
    return button;
  } catch {
    return null;
  }
}

function show(text) {
  const b = touch();
  if (!b) return;
  if (text) {
    if (b.textContent !== text) b.textContent = text;
    b.style.display = "block";
  } else {
    b.style.display = "none";
  }
  state.prompt = text || null;
}

function homeGroup() {
  const a = api();
  try {
    return a && a.home444 ? a.home444() : null;
  } catch {
    return null;
  }
}

/* one cheap pass, four times a second at most */
export function tick(nowMs) {
  const a = api();
  if (!a) return null;
  const t = Number.isFinite(nowMs) ? nowMs : Date.now();
  if (t - state.lastAt < 250) return null;
  state.lastAt = t;
  state.ticks++;
  const p = a.player444 ? a.player444() : null;
  if (!p) return null;

  /* the room is not even built until he is near the door: no meshes, no
     materials, no draw calls while he is out in the world */
  const want = wantsRoom(p.x, p.z, state.shown);
  if (want && !state.shown) {
    const home = homeGroup();
    if (home) attach(home);
  } else if (!want && state.shown) {
    const home = homeGroup();
    if (home) detach(home);
  }

  if (state.shown) {
    try {
      const look = windowLook(a.night444 ? a.night444() : 0);
      const h = a.home444info ? a.home444info() : null;
      if (h && h.winMat) {
        h.winMat.opacity = look.opacity;
        if (h.winMat.color && h.winMat.color.setHex) h.winMat.color.setHex(look.colour);
      }
      if (h && h.hearthLight) h.hearthLight.intensity = look.firelight;
    } catch {}
  }

  try {
    const food = !!(a.hasFood444 && a.hasFood444());
    show(promptFor(p.x, p.z, food, a.tasteWord444 ? a.tasteWord444() : ""));
  } catch {}
  return state;
}

export function diagnostics() {
  return {
    shown: state.shown,
    loadedOnce: state.attaches > 0,
    attaches: state.attaches,
    detaches: state.detaches,
    ticks: state.ticks,
    prompt: state.prompt,
    feeds: state.feeds,
    walls: walls().length,
  };
}

function boot() {
  if (typeof window === "undefined") return false;
  try {
    window.WyldRanch444 = {
      HOME,
      bounds,
      inside,
      walls,
      furniture,
      blockers,
      blocked,
      placeOf,
      promptFor,
      doorPoint,
      distanceToDoor,
      wantsRoom,
      windowLook,
      bedSpot,
      attach,
      detach,
      tick,
      diagnostics,
    };
    window.__WYLD_RANCH444 = diagnostics;
    const prev = window.__WYLD_WORLDTICK;
    window.__WYLD_WORLDTICK = (dt, nowMs) => {
      try {
        prev && prev(dt, nowMs);
      } catch {}
      try {
        tick(nowMs);
      } catch {}
    };
  } catch {}
  return true;
}

if (typeof window !== "undefined") {
  const go = () => boot();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", go, { once: true });
  else go();
}

export default { HOME, inside, walls, blocked, placeOf, promptFor, windowLook, tick, diagnostics };
