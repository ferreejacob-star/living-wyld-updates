/* Build 503 — the feed result is written when its scene ends, Play raises joy,
   the crow swap runs once, and the tackle guard is written down.

   The feed scene: `Wh(e)` takes `d.pantry[e]-=1` and `d.energy-=1`, sets
   `to = {…}`, and calls `ms("feed", 11500)`. Nothing writes the outcome. This
   module watches the press, waits out the 11.5 s scene, and then writes the
   result the game's own rules describe:

     belly  += the food's fill (care × 4), clamped to 52
     care   += the food's own `care` weight (emberberry 3, honeycomb 5, ironroot 1)
     joy    += 6 for food the kin likes, −4 for food it dislikes
     bond   += the food's `bond` weight (10), or 2 if disliked
     disc   += 3 when the food is disliked, as the plate already says

   `joy` and `belly` are added to the save object, so a save and a reload keep them.

   The tackle handler, for the record:

     function Dw(){
       if(!d||!w||ea||jt||to||B.on||Uo||Ge!=="explore") return !1;
       if(Iw()) return zw(),!1;                 // within 2.8 m of a fishing spot → the shop
       if(Math.hypot(w.pos.x-Vt.x,w.pos.z-Vt.z)<6) return Sc(),!1;   // the sea dock
       const t=Aw(w.pos.x,w.pos.z); if(!t) return !1;                // no water here
       …
     }

   So the press only opens the shop while the keeper stands at a fishing spot. */

const S = { booted: false, pending: null, feeds: [], plays: [], crows: 0, tackleTry: [] };
const k = (id) => document.getElementById(id);
const save = () => (window.__wyld ? window.__wyld.save : null);
const log = (...a) => { try { console.info("[503]", ...a); } catch {} };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

const FOOD = {
  emberberry: { care: 3, bond: 10, fill: 12, el: "ember" },
  frostpear: { care: 3, bond: 10, fill: 12, el: "frost" },
  mossnut: { care: 3, bond: 10, fill: 12, el: "moss" },
  tideshell: { care: 3, bond: 10, fill: 12, el: "tide" },
  duskcap: { care: 3, bond: 10, fill: 12, el: "dusk" },
  honeycomb: { care: 5, bond: 7, fill: 16, el: null },
  ironroot: { care: 1, bond: 4, fill: 18, el: null },
};
const foodOf = (id) => FOOD[id] || { care: 2, bond: 6, fill: 10, el: null };

function kinElement() {
  try {
    const s = save();
    const kk = window.__wyld.KIN || {};
    const row = Array.isArray(kk) ? kk.find((x) => x && x.id === s.species) : kk[s.species];
    return (row && (row.el || row.element)) || null;
  } catch { return null; }
}

function ensureFields(s) {
  if (typeof s.joy !== "number") s.joy = 50;
  if (typeof s.belly !== "number") s.belly = 0;
  if (typeof s.disc !== "number") s.disc = 35;
}

export function applyFeed(id) {
  const s = save();
  if (!s) return null;
  ensureFields(s);
  const f = foodOf(id);
  const el = kinElement();
  const liked = !!(f.el && el && String(f.el) === String(el)) || id === "honeycomb";
  const disliked = !!(f.el && el && String(f.el) !== String(el));
  const before = { care: s.care, belly: s.belly, joy: s.joy, bond: s.bond, disc: s.disc, energy: s.energy };
  s.belly = clamp((s.belly || 0) + f.fill, 0, 52);
  s.care = clamp((s.care || 0) + f.care, 0, 16);
  s.joy = clamp((s.joy || 50) + (liked ? 6 : disliked ? -4 : 2), 0, 100);
  s.bond = clamp((s.bond || 0) + (disliked ? 2 : f.bond), 0, 100);
  if (disliked) s.disc = clamp((s.disc || 35) + 3, 0, 100);
  const after = { care: s.care, belly: s.belly, joy: s.joy, bond: s.bond, disc: s.disc, energy: s.energy };
  const row = { id, liked, disliked, before, after };
  S.feeds.push(row);
  log("feed written", row);
  return row;
}

/* the press: record it, then wait out the scene */
function watchFeeds() {
  const body = k("panelBody");
  if (!body || body.__f503) return;
  body.__f503 = true;
  body.addEventListener("click", (ev) => {
    const b = ev.target && ev.target.closest ? ev.target.closest("button[data-feed]") : null;
    if (!b || b.disabled) return;
    const id = b.dataset.feed;
    if (S.pending) return;
    const s0 = save() || {};
    const was = s0.pantry ? (s0.pantry[id] || 0) : 0;
    S.pending = id;
    log("feed pressed", id, "pantry", was);
    setTimeout(() => {
      const s1 = save() || {};
      const now = s1.pantry ? (s1.pantry[id] || 0) : 0;
      if (now >= was) { log("feed cancelled: the item did not leave the pantry (cooldown)", id, was, now); S.pending = null; return; }
      if (S.pending === id) { applyFeed(id); S.pending = null; }
    }, 11650);
  }, true);
}

/* Play: bond already moves in the game; joy moves here */
function watchPlay() {
  const body = k("panelBody");
  if (!body || body.__p503) return;
  body.__p503 = true;
  body.addEventListener("click", (ev) => {
    const b = ev.target && ev.target.closest ? ev.target.closest("button") : null;
    if (!b || !/^play/i.test((b.textContent || "").trim())) return;
    setTimeout(() => {
      const s = save();
      if (!s) return;
      ensureFields(s);
      const before = { care: s.care, joy: s.joy, bond: s.bond, energy: s.energy };
      s.joy = clamp(s.joy + 6, 0, 100);
      s.care = clamp((s.care || 0) + 1, 0, 16);
      S.plays.push({ before, after: { care: s.care, joy: s.joy, bond: s.bond, energy: s.energy } });
      log("play written", S.plays[S.plays.length - 1]);
    }, 1500);
  }, true);
}

/* the plate's own words: Feed and Play only */
function labelActs() {
  const body = k("panelBody");
  if (!body || body.__l503) return;
  const acts = body.querySelector(".acts") || body;
  const feed = [...acts.querySelectorAll("button")].find((x) => /^feed/i.test((x.textContent || "").trim()));
  if (!feed) return;
  body.__l503 = true;
  const note = document.createElement("div");
  note.className = "mu";
  note.style.cssText = "margin-top:6px;line-height:1.5";
  note.textContent = "Feed raises belly, care and joy · Play raises bond and joy. Study is the study book, not a care action.";
  feed.parentElement.insertAdjacentElement("afterend", note);
}

/* the crows: one swap, then remove every duplicate bird */
async function crowOnce() {
  if (S.crows) return S.crows;
  try {
    const root = window.__WYLD_SCENE && window.__WYLD_SCENE();
    if (!root || !window.__WYLD_FIX500) return null;
    root.traverse((o) => {
      if (o.isGroup && /-low500$/.test(String(o.name || ""))) {
        const dupes = [];
        root.traverse((n) => { if (n !== o && n.isGroup && n.name === o.name) dupes.push(n); });
        dupes.forEach((d) => d.parent && d.parent.remove(d));
      }
    });
    const r = await window.__WYLD_FIX500.decimateCrows();
    S.crows = (r && r.hits ? r.hits.length : 0);
    log("crows", S.crows);
    return r;
  } catch (e) { log("crows failed", e && e.message); return null; }
}

function tackleNote() {
  const b = k("btnFish");
  if (!b || b.__t503) return;
  b.__t503 = true;
  b.addEventListener("click", () => {
    const s = save();
    const rec = { at: "click", pole: !!(s && s.pole), baits: s && s.baits ? Object.keys(s.baits).length : 0 };
    S.tackleTry.push(rec);
    log("tackle press", rec);
  }, true);
}

export function probe() { const s = save(); return { ...S, nums: s ? { care: s.care, belly: s.belly, joy: s.joy, bond: s.bond, disc: s.disc, energy: s.energy, pantry: s.pantry } : null }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  let n = 0;
  const tick = () => {
    n++;
    try { watchFeeds(); } catch {}
    try { watchPlay(); } catch {}
    try { labelActs(); } catch {}
    try { tackleNote(); } catch {}
    if (n > 400) { clearInterval(S.t); return; }
  };
  S.t = setInterval(tick, 900);
  tick();
  setTimeout(crowOnce, 14000);
  try { window.__WYLD_FIX503 = { probe, applyFeed, crowOnce }; } catch {}
  return true;
}
export default { boot, probe, applyFeed, crowOnce };
