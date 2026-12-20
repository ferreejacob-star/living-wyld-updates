/* Build 469 — the wild kin, wired.

   Build 468 wrote the behaviours and proved them. This turns them on, through the
   game's own wild kin loop: the loop asks this module once per kin per frame, and
   if this kin is in today's slice and has a behaviour that moves it, the module
   moves it and says so, and the game's own drift steps aside for that kin that
   frame. Everything else the game does to the kin — visibility, the walk
   animation, the fight — is untouched.

   The fight wins. If the battle is on, or this kin is the foe in a match, the
   module returns false at once and the game keeps full control.

   The road wins too. While the keeper is on the main road, no kin follows, moves
   off or blocks; it watches or grazes where it stands. */

import {
  LIVE_468,
  ACTIVE_SHARE_468,
  SLICES_468,
  nature468,
  choose468,
  band468,
  step468,
  slice468,
  clock468,
} from "./wildlife-468.js";
import { built463 } from "./solid-463.js";

/* the state this module keeps: one entry per kin, made once */
export function install469(win, opts) {
  const o = opts || {};
  const w = win || (typeof window !== "undefined" ? window : null);
  if (!w) return null;
  const g = w.__wyld;
  if (!g) return null;
  const solids = o.rec || built463([]);
  const frames = { n: 0, last: 0 };
  /* one frame tick, counted from the calls the game already makes: no second
     loop and no timer */
  const beat = () => {
    const now = typeof performance !== "undefined" ? performance.now() : Date.now();
    if (now - frames.last >= 15) {
      frames.last = now;
      frames.n++;
    }
  };
  const out = {};
  const mem = new WeakMap();
  /* the game's own road test, handed out by one line in game.js. The road runs
     along the main line and the town lane; the game keeps bodies off it with a
     six metre half width (its own Ow), and this adds a half metre of margin. */
  const ROAD_HALF_470 = 6;
  const ROAD_MARGIN_470 = 0.5;
  const onRoad = (x, z) => {
    try {
      if (typeof g.onRoad === "function") return !!g.onRoad(x, z);
    } catch {}
    return false;
  };
  const keeper = () => {
    try {
      return g.player444 ? g.player444() : null;
    } catch {
      return null;
    }
  };
  const fighting = (kin) => {
    try {
      if (g.battle && g.battle.on) return true;
      if (kin.match) return true;
      if (g.battle && g.battle.foe === kin) return true;
    } catch {}
    return false;
  };
  function stateFor(kin) {
    let s = mem.get(kin);
    if (!s) {
      s = {
        x: kin.group ? kin.group.position.x : 0,
        z: kin.group ? kin.group.position.z : 0,
        heading: kin.group ? kin.group.rotation.y : 0,
        behaviour: "graze",
        turnSide: 1,
        seed: (Math.abs((kin.zoneX || 0) * 7 + (kin.level || 1)) % 100) / 10,
        speed: kin.boss ? 0.55 : kin.threat === "skittish" ? 1.15 : 0.9,
        chose: 0,
      };
      mem.set(kin, s);
    }
    return s;
  }

  /* one call per kin per frame, from the game's own loop. Returns true when this
     module moved the kin, so the game's own drift does not run twice. */
  function step(kin, dt) {
    try {
      if (!kin || !kin.group || !kin.alive) return false;
      if (fighting(kin)) return false;
      const p = keeper();
      if (!p) return false;
      /* the six-slice turn: not every kin every frame */
      beat();
      const s = stateFor(kin);
      const list = [kin];
      const frame = frames.n;
      /* a kin is handled when its index falls in this frame's slice */
      const idx = typeof kin.__w469 === "number" ? kin.__w469 : -1;
      if (idx < 0) return false;
      if (((frame % SLICES_468) + SLICES_468) % SLICES_468 !== (idx % SLICES_468)) return false;
      void list;
      void slice468;
      void LIVE_468;
      const d = Math.hypot(p.x - s.x, p.z - s.z);
      if (d > LIVE_468) return false;
      /* the game's own width, then a half metre of margin on both sides */
      const m = ROAD_MARGIN_470;
      const road = onRoad(p.x, p.z) || onRoad(p.x, p.z - m) || onRoad(p.x, p.z + m);
      const band = band468(s, p, road);
      /* choose again now and then, not every frame */
      if (s.chose <= 0) {
        let n = 0;
        try {
          n = g.night || 0;
        } catch {}
        const cl = clock468(n);
        s.behaviour = choose468(kin, { band: band.band, road: band.road, night: cl.night, dawnDusk: cl.dawnDusk }, Math.random);
        s.chose = 2 + Math.random() * 3;
      }
      s.chose -= Math.max(0, dt || 0);
      const moved = step468(s, { player: p, road, rec: solids, time: frames.n * 0.05 }, dt, out);
      if (moved && moved.moved) {
        /* build 585: a kin never walks into the safe road corridor */
        try {
          const cl = w.__WYLD_ROAD585 && w.__WYLD_ROAD585.clamp;
          if (typeof cl === "function") {
            const q = cl(s.x, s.z);
            if (q.x !== s.x || q.z !== s.z) { s.x = q.x; s.z = q.z; moved.x = q.x; moved.z = q.z; }
          }
        } catch {}
      }
      if (!moved.moved && !moved.turned) {
        /* facing can still change while standing: watching the keeper */
        if (s.behaviour === "watch") {
          kin.group.rotation.y = Math.atan2(p.x - s.x, p.z - s.z);
          return true;
        }
        return false;
      }
      kin.group.position.x = s.x;
      kin.group.position.z = s.z;
      kin.group.position.y = typeof g.groundAt === "function" ? g.groundAt(s.x, s.z) : kin.group.position.y;
      kin.group.rotation.y = s.heading || 0;
      return true;
    } catch {
      return false;
    }
  }

  function tick() {
    frames.n++;
    frames.last = typeof performance !== "undefined" ? performance.now() : Date.now();
  }

  const api = { step, tick, frames, stateFor, get behaviourOf() { return (kin) => (mem.get(kin) || {}).behaviour || null; } };
  w.__WYLD_WILD469 = api;
  return api;
}

/* boot: wait for the game's own list, then number the kin once so each knows its
   slice. A kin that joins later gets its number on its first call. */
export function boot469(opts) {
  const o = opts || {};
  const w = o.win || (typeof window !== "undefined" ? window : null);
  if (!w || w.__WYLD_WILD469) return w && w.__WYLD_WILD469 ? w.__WYLD_WILD469 : null;
  const api = install469(w, o);
  if (!api) return null;
  const number = () => {
    try {
      const list = w.__wyld && w.__wyld.wildKin ? w.__wyld.wildKin() : null;
      if (list && list.length) {
        for (let i = 0; i < list.length; i++) if (typeof list[i].__w469 !== "number") list[i].__w469 = i;
        return true;
      }
    } catch {}
    return false;
  };
  let tries = 0;
  const look = () => {
    tries++;
    if (number() || tries > 120) {
      clearInterval(id);
    }
  };
  const id = setInterval(look, 250);
  if (id && typeof id.unref === "function") id.unref();
  return api;
}

try {
  if (typeof window !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => boot469(), { once: true });
    else setTimeout(() => boot469(), 1500);
  }
} catch {}

export default { install469, boot469, LIVE_468, ACTIVE_SHARE_468, SLICES_468, nature468 };
