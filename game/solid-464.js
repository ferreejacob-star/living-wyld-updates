/* Build 464 — the three wires.

   WIRE 1  the grove trunks join the area's blocker list, and are dropped when
           the keeper leaves.
   WIRE 2  the keeper's move goes through the slide. The walk lives in the
           physics body (`playerBody.step(phys, dt)` inside the frame step), so
           it is wrapped, exactly the way 449 and 458 wrapped other things: run
           the step, then ask the solid check, then slide or push out. Speed,
           camera and input are not touched.
   WIRE 3  a kin's follower step goes through the go-round rule.

   What is solid, by Jacob's rules:
   - nothing walks through walls, buildings, bushes or fences;
   - a bush is solid at its visible footprint, whatever its size;
   - a low prop is solid only when it is at least HALF A METRE high and stands
     on the ground. A rug, a patch, a pebble or a fallen petal never stops you;
   - a doorway, a path gap and the egg ring stay passable exactly as they are. */

import { built463, blocks464, slideWith464, kinWith464, SOLID_H_464, OPEN_464 } from "./solid-464-core.js";
import { trees462, TRUNK_R_462, live462, GROVE_462 } from "../world/blossom-grove-462.js";

/* things that lie flat on the ground and never stop you */
export const FLAT_464 = Object.freeze(["rug", "patch", "petalPatch", "petal", "pebble", "decal", "carpet", "path"]);

export { SOLID_H_464, OPEN_464 };

/* ---------- the solid list for one area ---------- */

/* a bush is solid at its footprint, whatever its size: the game marks bushes
   `own:"bush"` with a radius already set to the visible footprint. */
export function keep464(b) {
  if (!b) return false;
  /* a doorway, a path gap and the egg ring stay passable */
  if (b.own && OPEN_464.includes(String(b.own))) return false;
  if (b.open === true) return false;
  /* a bush is solid at its visible footprint, whatever its size */
  if (b.own === "bush") return true;
  /* a rug, a patch, a pebble, a fallen petal: never solid */
  if (b.own && FLAT_464.includes(String(b.own))) return false;
  /* low things: only knee high and standing on the ground */
  if (b.bx === undefined && isFinite(b.h) && b.h < SOLID_H_464) return false;
  if (b.flat === true) return false;
  return true;
}

/* the grove trunks in the game's own blocker shape */
export function groveBlockers464() {
  const out = [];
  for (const t of trees462()) out.push({ x: t.x, z: t.z, r: TRUNK_R_462, h: 3.4, own: "blossom" });
  return out;
}

/* build once, for the area that is loaded now */
export function area464(base, opt) {
  const o = opt || {};
  const list = [];
  for (const b of base || []) if (keep464(b)) list.push(b);
  if (o.grove !== false) for (const b of groveBlockers464()) list.push(b);
  const rec = built463(list, { own: o.own || "" });
  rec.area = o.own || "";
  rec.trunks = o.grove !== false ? GROVE_462.trees : 0;
  return rec;
}

/* ---------- wire 2: the keeper ---------- */

/* the keeper's move, wrapped once. pos is the physics body's own position
   vector, so nothing else in the game needs to know. */
export function wrapKeeper464(body, phys, recFor, opt) {
  if (!body || typeof body.step !== "function") return null;
  if (body.__wyld464) return body;
  const o = opt || {};
  const original = body.step.bind(body);
  const out = { x: 0, z: 0, blocked: false, slid: false };
  const push = { x: 0, z: 0, pushed: false };
  body.step = function step464(p, dt) {
    const rec = typeof recFor === "function" ? recFor() : recFor;
    let x0 = 0;
    let z0 = 0;
    try {
      x0 = p.pos.x;
      z0 = p.pos.z;
    } catch {}
    const r = original(p, dt);
    if (!rec || !rec.list || !rec.list.length) return r;
    try {
      const x1 = p.pos.x;
      const z1 = p.pos.z;
      const dx = x1 - x0;
      const dz = z1 - z0;
      if (!dx && !dz) {
        /* stood still: only a push-out if it somehow ended inside something */
        if (blocks464(rec, x1, z1, 0.4)) {
          slideWith464(rec, x1, z1, 0, 0, out, 0.4);
          p.pos.x = out.x;
          p.pos.z = out.z;
        }
        return r;
      }
      /* ask the solid check once, then slide or push out */
      if (body.__wyldChecks !== undefined) body.__wyldChecks++;
      const hit = blocks464(rec, x1, z1, 0.4);
      if (hit) {
        slideWith464(rec, x0, z0, dx, dz, out, 0.4);
        p.pos.x = out.x;
        p.pos.z = out.z;
        /* bleed the speed that went into the face, keep the rest */
        try {
          if (p.vel) {
            const vx = p.vel.x;
            const vz = p.vel.z;
            p.vel.x = (out.x - x0) / Math.max(dt, 1e-4);
            p.vel.z = (out.z - z0) / Math.max(dt, 1e-4);
            if (!isFinite(p.vel.x)) p.vel.x = vx;
            if (!isFinite(p.vel.z)) p.vel.z = vz;
          }
        } catch {}
      }
    } catch {}
    void push;
    return r;
  };
  body.__wyld464 = true;
  return body;
}

/* ---------- wire 3: the kin ---------- */

/* the kin's follower step, wrapped once. If it cannot reach the keeper it goes
   round; if both ways are shut it waits at the last good spot. */
export function wrapKin464(kin, recFor, keeper, opt) {
  if (!kin || !kin.position) return null;
  if (kin.__wyld464) return kin;
  const o = opt || {};
  const out = { x: 0, z: 0, wait: false, wentRound: false };
  const pos = kin.position;
  const last = { x: pos.x, z: pos.z };
  kin.__wyld464 = {
    step(dt) {
      const rec = typeof recFor === "function" ? recFor() : recFor;
      if (!rec || !rec.list || !rec.list.length) return false;
      const target = typeof keeper === "function" ? keeper() : keeper;
      if (!target) return false;
      const from = { x: pos.x, z: pos.z };
      kinWith464(rec, from, { x: target.x, z: target.z }, out, 0.45);
      if (out.wait) {
        /* wait at the last good spot, never inside a trunk */
        pos.x = last.x;
        pos.z = last.z;
        return true;
      }
      pos.x = out.x;
      pos.z = out.z;
      last.x = out.x;
      last.z = out.z;
      return true;
    },
    last,
    get wentRound() {
      return out.wentRound;
    },
  };
  return kin;
}

/* ---------- the boot ----------
   One wrapper for the keeper, one for the kin, and the grove trunks in the list
   while the keeper is at the ranch. */
export function boot464(opts) {
  const o = opts || {};
  const w = o.win || (typeof window !== "undefined" ? window : null);
  if (!w || !w.__wyld) return null;
  if (w.__WYLD_SOLID464) return w.__WYLD_SOLID464;
  const g = w.__wyld;
  /* the area list: the grove trunks, plus whatever the game will report */
  let rec = null;
  const recFor = () => {
    let px = GROVE_462.x;
    let pz = GROVE_462.z;
    try {
      const p = g.player444 && g.player444();
      if (p) {
        px = p.x;
        pz = p.z;
      }
    } catch {}
    const atRanch = live462(px, pz);
    if (rec && rec.atRanch === atRanch) return rec;
    /* the list is built once per area, and dropped when the area changes */
    /* the game's own list is the base, handed out by one line in game.js.
       One owner: this module's record. The body's own no(...) is not called
       again for the keeper's move. */
    let base = [];
    try {
      if (typeof o.base === "function") base = o.base();
      else if (typeof g.blockers === "function") base = g.blockers() || [];
    } catch {}
    rec = area464(base, { grove: atRanch, own: atRanch ? "ranch" : "wilds" });
    rec.base = base.length;
    rec.atRanch = atRanch;
    return rec;
  };
  let keeper = null;
  try {
    keeper = wrapKeeper464(g.playerBody, g.playerPhys, recFor);
  } catch {}
  const state = { recFor, keeper, kin: null, installed: !!keeper, owner: "solid-465", checks: 0 };
  try {
    if (g.kin) state.kin = wrapKin464(g.kin, recFor, () => (g.player444 ? g.player444() : null));
  } catch {}
  w.__WYLD_SOLID464 = state;
  return state;
}

try {
  if (typeof window !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => boot464(), { once: true });
    else boot464();
  }
} catch {}

export default { keep464, groveBlockers464, area464, wrapKeeper464, wrapKin464, boot464, SOLID_H_464, OPEN_464 };
