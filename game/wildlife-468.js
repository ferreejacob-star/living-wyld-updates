/* Build 468 — the wilds feel alive.

   Wild kin stand still today, which reads as broken. This gives each one a small
   behaviour chosen per moment, cheap rules, and no new draw call: it moves the
   bodies that are already there.

   The rules:
   - six behaviours: graze, wander, watch, follow, rest, drink;
   - three distance bands: far (ignore or graze), near (look up and watch), close
     (stand its ground or move off, by the kin's nature);
   - the day clock decides the mix: more rest at night, more graze at dawn and dusk;
   - the road stays safe: on the main road nothing follows, attacks or blocks;
   - a kin turns rather than walking into a wall or a trunk;
   - never every kin every frame: the work is spread over six slices, and only kin
     inside 60 metres of the keeper are updated at all. */

import { blocked463, built463 } from "./solid-463.js";

export const BEHAVIOURS_468 = Object.freeze(["graze", "wander", "watch", "follow", "rest", "drink"]);

/* how far the keeper can be before a kin stops being simulated at all */
export const LIVE_468 = 60;

/* the bands, in metres, from the keeper */
export const BANDS_468 = Object.freeze({ close: 9, near: 24 });

/* the share of bodies allowed to be active at once; the rest idle cheaply */
export const ACTIVE_SHARE_468 = 0.4;

/* the work is cut into this many slices, so each kin is updated every sixth frame */
export const SLICES_468 = 6;

/* a kin's nature, from its size and element. `brave` stands its ground. */
export function nature468(kin) {
  const k = kin || {};
  const size = Number(k.h || k.size || 1);
  const element = String(k.element || k.kind || "moss");
  const brave = size >= 1.8;
  const shy = size <= 0.9;
  return {
    brave,
    shy,
    element,
    /* a big beast does not flee; a small one does not charge */
    reaction: brave ? "stand" : shy ? "move off" : "watch",
    /* ember kin rest near fire or glow at night; frost kin rest in the open */
    restSpot: element === "ember" ? "fire" : element === "frost" ? "open" : "shelter",
  };
}

/* the mix for a moment. night is the day clock's own value, 0 by day, 1 at night.
   dawn and dusk are the two halves where light is changing. */
export function weights468(night, dawnDusk) {
  const n = Math.max(0, Math.min(1, Number(night) || 0));
  const t = Math.max(0, Math.min(1, Number(dawnDusk) || 0));
  const w = {
    graze: 30 + t * 45 - n * 20,
    wander: 22 - n * 6,
    watch: 16,
    follow: 8,
    rest: 10 + n * 60,
    drink: 12,
  };
  let sum = 0;
  for (const k of BEHAVIOURS_468) {
    if (w[k] < 1) w[k] = 1;
    sum += w[k];
  }
  return { w, sum };
}

/* choose a behaviour. rand is a 0..1 function, so the test can fix a draw. */
export function choose468(kin, ctx, rand) {
  const n = nature468(kin);
  const c = ctx || {};
  const r = typeof rand === "function" ? rand : Math.random;
  const night = Number(c.night) || 0;
  const dawnDusk = Number(c.dawnDusk) || 0;
  const band = c.band || "far";
  const road = !!c.road;
  /* the road rule: nothing follows, attacks or blocks while the keeper is on it */
  if (road && band === "close") return n.brave ? "watch" : "wander";
  let allowed;
  if (band === "far") allowed = ["graze", "wander", "rest"];
  else if (band === "near") allowed = ["watch", "graze", "rest", "drink", "wander"];
  else allowed = n.brave ? ["watch", "graze", "rest", "drink"] : ["wander", "move off", "watch", "drink"];
  const { w } = weights468(night, dawnDusk);
  let total = 0;
  const list = [];
  for (const b of allowed) {
    const key = b === "move off" ? "wander" : b;
    const weight = Math.max(1, w[key] || 1);
    list.push({ b, weight });
    total += weight;
  }
  let x = r() * total;
  for (const it of list) {
    x -= it.weight;
    if (x <= 0) return it.b;
  }
  return list[list.length - 1].b;
}

/* the distance band, and whether the keeper is on the road */
export function band468(kin, player, road) {
  const d = Math.hypot((player.x || 0) - (kin.x || 0), (player.z || 0) - (kin.z || 0));
  const band = d <= BANDS_468.close ? "close" : d <= BANDS_468.near ? "near" : "far";
  return { d, band, road: !!road };
}

/* one step of a behaviour. Returns the new heading and position, and never walks
   a kin into a solid: it turns first, like the kin's round-a-trunk rule. */
export function step468(state, ctx, dt, out) {
  const s = state;
  const c = ctx || {};
  const o = out || {};
  const speed = Number(s.speed) || 0.9;
  const step = Math.min(0.12, Math.max(0, dt || 0)) * speed;
  const rec = c.rec || built463([]);
  const solid = c.blockedAt || ((x, z) => blocked463(rec, x, z, 0.3));
  const road = !!c.road;
  o.turned = false;
  o.moved = false;

  if (s.behaviour === "rest" || s.behaviour === "drink" || s.behaviour === "watch") {
    /* stands still, and looks about slowly */
    s.heading = (s.heading || 0) + 0.15 * (dt || 0);
    o.x = s.x;
    o.z = s.z;
    o.heading = s.heading;
    return o;
  }

  if (s.behaviour === "follow") {
    /* the road rule: never follow while the keeper is on the main road */
    const p = c.player;
    if (road || !p) {
      o.x = s.x;
      o.z = s.z;
      o.heading = s.heading || 0;
      return o;
    }
    const dx = p.x - s.x;
    const dz = p.z - s.z;
    if (Math.hypot(dx, dz) > 0) s.heading = Math.atan2(dx, dz);
  }

  if (s.behaviour === "graze" || s.behaviour === "wander") {
    /* a slow drift, and a new heading now and then */
    s.heading = (s.heading || 0) + Math.sin((c.time || 0) * 0.3 + (s.seed || 0)) * 0.02;
  }

  const fx = Math.sin(s.heading || 0);
  const fz = Math.cos(s.heading || 0);
  const nx = s.x + fx * step;
  const nz = s.z + fz * step;
  if (!solid(nx, nz)) {
    s.x = nx;
    s.z = nz;
    o.x = nx;
    o.z = nz;
    o.moved = true;
    o.heading = s.heading;
    return o;
  }
  /* blocked: turn, do not push in */
  const turn = s.turnSide || 1;
  for (let i = 1; i <= 6; i++) {
    const a = (s.heading || 0) + turn * i * 0.42;
    const tx = s.x + Math.sin(a) * step;
    const tz = s.z + Math.cos(a) * step;
    if (!solid(tx, tz)) {
      s.heading = a;
      s.turnSide = turn;
      s.x = tx;
      s.z = tz;
      o.x = tx;
      o.z = tz;
      o.moved = true;
      o.turned = true;
      o.heading = a;
      return o;
    }
  }
  /* shut on both sides: stay, and remember to try the other way next time */
  s.turnSide = -turn;
  o.x = s.x;
  o.z = s.z;
  o.heading = s.heading || 0;
  o.stuck = true;
  return o;
}

/* the schedule: which kin are looked at this frame. Six slices, and only kin
   inside LIVE_468 of the keeper. */
export function slice468(kin, frame, player) {
  if (!kin || !kin.length) return [];
  const n = kin.length;
  const s = ((frame | 0) % SLICES_468 + SLICES_468) % SLICES_468;
  const out = [];
  let active = 0;
  const cap = Math.max(1, Math.round(n * ACTIVE_SHARE_468));
  for (let i = s; i < n; i += SLICES_468) {
    const k = kin[i];
    if (!k) continue;
    if (player && Math.hypot((k.x || 0) - player.x, (k.z || 0) - player.z) > LIVE_468) continue;
    if (active >= cap) break;
    out.push(k);
    active++;
  }
  return out;
}

/* the day clock: night, and the two light-changing halves */
export function clock468(night, dayPhase) {
  const n = Math.max(0, Math.min(1, Number(night) || 0));
  const p = Number(dayPhase) || 0;
  /* dawn and dusk are the edges of the day, wherever the clock puts them */
  const dawn = n > 0.15 && n < 0.45 ? 1 : 0;
  const dusk = n > 0.55 && n < 0.85 ? 1 : 0;
  return { night: n, dawnDusk: dawn || dusk ? 1 : p === 0 ? 0 : 0 };
}

export default {
  BEHAVIOURS_468,
  LIVE_468,
  BANDS_468,
  ACTIVE_SHARE_468,
  SLICES_468,
  nature468,
  weights468,
  choose468,
  band468,
  step468,
  slice468,
  clock468,
};
