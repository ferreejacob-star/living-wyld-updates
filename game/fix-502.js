/* Build 502 — the feed scene is the write, the study book's own button, a real tackle box,
   and a crow swap that is called late enough to find the birds.

   What the source says (site/game.js):
     function pk(e){ if(!d) return; const t=va(e); t && (jo("feed",{item:t.n}), ft(), Wh(e)) }
     function Wh(e){ … d.pantry[e]-=1; d.energy-=1; … to={t:0,id:e,place:t,set:o,…};
                    ms("feed",11500); lr(1); … }
   `Wh()` starts an 11.5 s feeding scene and returns. The item and the energy are taken at
   once; the belly, bond, joy and care are applied when the scene finishes. A reading taken
   half a second after the press sees the item gone and nothing else. That is the whole of
   the fault — no second object, no missing write, just a late one.

   `vi()` (Study) paints the STUDY BOOK with a `[data-learn]` button; the intelligence +1
   lives on that button, not on `#btnStudy`.

   This module waits out the scene, exposes the numbers on both sides, presses the study
   book's own button, gives `#btnFish` the same container and classes as `#btnRaise`, and
   runs the crow swap once the world has settled. */

const S = { booted: false, feeds: [], plays: [], studies: [], fish: 0, crows: null };

const k = (id) => document.getElementById(id);
const save = () => (window.__wyld ? window.__wyld.save : null);
const log = (...a) => { try { console.info("[502]", ...a); } catch {} };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function nums() {
  const s = save() || {};
  return { care: s.care, belly: s.belly, joy: s.joy, bond: s.bond, disc: s.disc, trained: s.trained, int: s.int, energy: s.energy,
    pantry: s.pantry ? { ...s.pantry } : {} };
}

/* ---- 1. feed, watched to the end of its own scene -------------------------- */
export async function feedWatched(id) {
  const before = nums();
  document.getElementById("btnRaise").click();
  const body = k("panelBody");
  const feed = [...body.querySelectorAll("button")].find((x) => /^feed/i.test((x.textContent || "").trim()));
  if (feed) feed.click();
  const rows = [...k("panelBody").querySelectorAll("button[data-feed]")];
  const en = rows.filter((r) => !r.disabled);
  const pick = id ? en.find((r) => r.dataset.feed === id) : en[0];
  if (!pick) return { ok: false, why: "no enabled feed row", rows: rows.length, enabled: en.length, before };
  pick.click();
  /* the scene runs 11.5 s; read at the end of it */
  const marks = [];
  for (let i = 0; i < 16; i++) { await sleep(1000); marks.push({ s: i + 1, ...nums() }); }
  const after = nums();
  const row = { ok: true, picked: pick.dataset.feed, rows: rows.length, enabled: en.length, before, after, marks };
  S.feeds.push(row);
  log("feed", { picked: row.picked, before, after });
  return row;
}

/* ---- 2. play, watched to the end of its scene ------------------------------ */
export async function playWatched() {
  const before = nums();
  document.getElementById("btnRaise").click();
  const body = k("panelBody");
  const pl = [...body.querySelectorAll("button")].find((x) => /^play/i.test((x.textContent || "").trim()));
  if (!pl) return { ok: false, why: "no Play button" };
  pl.click();
  await sleep(9000);
  const after = nums();
  S.plays.push({ before, after });
  log("play", { before, after });
  return { ok: true, pressed: "Play", before, after };
}

/* ---- 3. study: press the book's own button -------------------------------- */
export async function studyWatched() {
  const before = nums();
  document.getElementById("btnStudy").click();
  await sleep(900);
  const body = k("panelBody");
  const learn = body.querySelector("[data-learn]");
  if (!learn) return { ok: false, why: "no [data-learn] button; study plate not open", before, after: nums() };
  learn.click();
  await sleep(1200);
  const after = nums();
  S.studies.push({ before, after });
  log("study", { before, after });
  return { ok: true, pressed: "[data-learn] Study together", before, after };
}

/* ---- 4. the tackle button, in the raise button's container ---------------- */
function tackle() {
  const fish = k("btnFish"), raise = k("btnRaise"), panel = k("panel");
  if (!fish || !raise) return;
  fish.classList.remove("hide");
  fish.className = raise.className.replace(/\bon499\b/g, "") + " on502";
  fish.style.display = "inline-block";
  fish.style.position = "fixed";
  fish.style.left = "calc(50% + 78px)";
  fish.style.bottom = "118px";
  fish.style.zIndex = "46";
  fish.style.pointerEvents = "auto";
  fish.style.opacity = "1";
  fish.style.padding = "9px 14px";
  fish.style.borderRadius = "12px";
  fish.style.border = "1px solid #9fe0ff88";
  fish.style.background = "#10202c";
  fish.style.color = "#dff6ff";
  fish.style.font = "inherit";
  fish.style.letterSpacing = "1.5px";
  fish.textContent = "TACKLE";
  const open = !!(panel && panel.classList.contains("on"));
  fish.style.visibility = open ? "visible" : "hidden";
  if (open) S.fish++;
}

/* ---- 5. the crows, called when the birds are in the scene ----------------- */
async function crowPass() {
  try {
    const m = window.__WYLD_FIX500;
    if (!m || !m.decimateCrows) return null;
    const r = await m.decimateCrows();
    S.crows = r;
    log("crows", r && r.ok ? r.hits : r);
    return r;
  } catch (e) { log("crows failed", e && e.message); return null; }
}

export function probe() { return { ...S, nums: nums() }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  let n = 0;
  const tick = () => {
    n++;
    try { tackle(); } catch {}
    if (n > 400) { clearInterval(S.t); return; }
  };
  S.t = setInterval(tick, 1000);
  tick();
  /* the world streams its birds in over the first half minute */
  setTimeout(crowPass, 12000);
  setTimeout(crowPass, 25000);
  try { window.__WYLD_FIX502 = { probe, feedWatched, playWatched, studyWatched, crowPass }; } catch {}
  return true;
}
export default { boot, probe, feedWatched, playWatched, studyWatched, crowPass };
