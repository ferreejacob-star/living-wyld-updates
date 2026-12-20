/* Build 505 — read the save, not the panel; stand on a fishing spot; count the birds once.

   Save fields, as the game writes them: `d.care`, `d.bond`, `d.joy`, `d.disc`, `d.trained`.
   There is no `d.discipline` and no `d.training`: the chips print `DISC` from `d.disc` and
   `DRILL` from `d.trained`. Belly is `d.belly` (added in 503).

   Fishing spots, from `const Gw = [{x:Xo.x-10.4, z:Xo.z+2.6, water:"pond"}, {x:2115, z:-21, water:"sea"}]`.
   The pond spot is `(-10.4, 2.6)` when the ranch origin is (0,0); the sea spot is (2115, -21). */

const S = { booted: false, tackle: [], crows: null };
const k = (id) => document.getElementById(id);
const save = () => (window.__wyld ? window.__wyld.save : null);
const log = (...a) => { try { console.info("[505]", ...a); } catch {} };

export function read() {
  const s = save() || {};
  let life = null;
  try { life = window.__WYLD_LIFE.probe(); } catch {}
  return {
    day: life ? life.day : null,
    stage: life ? life.stage : null,
    cardScore: life ? life.care : null,
    care: s.care, wins: s.wins, bond: s.bond, joy: s.joy, disc: s.disc, trained: s.trained,
    belly: s.belly, energy: s.energy,
    lifeGod: s.lifeGod || null, god: s.god || null,
    pantry: s.pantry ? { ...s.pantry } : {},
  };
}

export function goSpot(which = "pond") {
  const spots = { pond: [-10.4, 2.6], sea: [2115, -21] };
  const [x, z] = spots[which] || spots.pond;
  const pl = window.__wyld && window.__wyld.player;
  if (!pl) return null;
  pl.pos.x = x; pl.pos.z = z;
  return { which, x: pl.pos.x, z: pl.pos.z };
}

export function pressTackle() {
  const before = read();
  const b = k("btnFish");
  if (!b) return { ok: false, why: "no button" };
  const r = b.getBoundingClientRect();
  const rec = { pos: { x: +window.__wyld.player.pos.x.toFixed(1), z: +window.__wyld.player.pos.z.toFixed(1) },
    box: [Math.round(r.width), Math.round(r.height)], cls: b.className, before };
  b.click();
  return rec;
}

export function afterTackle(rec) {
  const open = !!document.querySelector("#tackleCounter492.on");
  const head = String((k("panelBody") && k("panelBody").querySelector("h2") || {}).textContent || "").slice(0, 28);
  const out = { ...rec, counter: open, heading: head };
  S.tackle.push(out);
  log("tackle", out);
  return out;
}

export async function crowCount() {
  const m = window.__WYLD_FIX504;
  const r = m && m.crowOnce ? await m.crowOnce() : null;
  const root = window.__WYLD_SCENE && window.__WYLD_SCENE();
  let birds = 0, groups = 0;
  if (root) root.traverse((o) => {
    if (o.isMesh && String(o.name || "") === "low-poly-bird") birds++;
    if (o.isGroup && /-low500$/.test(String(o.name || ""))) groups++;
  });
  S.crows = { swapped: r && r.hits ? r.hits.length : 0, birds, groups };
  log("crows", S.crows);
  return S.crows;
}

export function probe() { return { ...S, now: read() }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  try { window.__WYLD_FIX505 = { read, goSpot, pressTackle, afterTackle, crowCount, probe }; } catch {}
  return true;
}
export default { boot, probe, read, goSpot, pressTackle, afterTackle, crowCount };
