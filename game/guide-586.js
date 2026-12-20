/* Build 586 — the new-keeper guide.
   A small, saved, skippable seven-step opening that runs on the normal game
   and its own touch controls. No new menus: the calling step opens the
   existing full-screen calling sheet, taming uses the existing offer panel,
   fishing uses the existing FISH button and the pond tackle stall.
   window.__GUIDE586 exposes a read-only probe for the proof scripts. */
import * as THREE from "three";
import { createCallingScreen } from "./calling-screen.js";
import { CLASSES } from "./classes.js";

const A = () => (typeof window !== "undefined" && window.__wyld) || null;
const W = () => { try { const a = A(); return a && a.w510 ? a.w510 : null; } catch { return null; } };
const save = () => { try { const a = A(); return a && a.save ? a.save : null; } catch { return null; } };
const persist = () => { try { const w = W(); if (w && typeof w.persist === "function") w.persist(); else if (A() && typeof A().persist === "function") A().persist(); } catch {} };
const toast = (t) => { try { A() && A().toast && A().toast(t); } catch {} };
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

const state = {
  booted: false, live: false, lastStep: -1, lastSub: -1, promptKey: "",
  calling: null, orenCalling: false, feedClick: false,
  base: {}, restPendingSeen: false, markerTarget: null, offerOn: false,
};

function guideData(d) {
  if (!d) return null;
  let g = d.guide586;
  if (!g || typeof g !== "object") {
    /* an older save keeps its data and is not sent back through the opening */
    g = d.guide586 = { v: 1, step: 7, sub: 0, skipped: true, done: true };
  }
  if (!Number.isFinite(Number(g.step))) g.step = 1;
  g.step = clamp(Math.round(Number(g.step)), 1, 7);
  g.sub = Math.max(0, Math.round(Number(g.sub) || 0));
  g.skipped = !!g.skipped;
  g.done = !!g.done;
  g.v = 1;
  return g;
}

function pantryTotal(d) {
  let n = 0;
  const p = d && d.pantry;
  if (p && typeof p === "object") for (const k of Object.keys(p)) n += Math.max(0, Number(p[k]) || 0);
  n += Math.max(0, Number(d && d.meat) || 0);
  return n;
}
function baitTotal(d) {
  let n = 0;
  const b = d && d.baits;
  if (b && typeof b === "object") for (const k of Object.keys(b)) n += Math.max(0, Number(b[k]) || 0);
  return n;
}
function playerPos() {
  try { const a = A(); return a && a.player && a.player.pos ? a.player.pos : null; } catch { return null; }
}
function dist(p, q) { return p && q ? Math.hypot(p.x - q.x, p.z - q.z) : 9999; }
function townDoor() {
  try { return (window.__TAVERN549 && window.__TAVERN549.door) || { x: 21.5, z: -9 }; } catch { return { x: 21.5, z: -9 }; }
}
function yard() {
  try { const a = A(); const y = a && a.YARD; if (y && Number.isFinite(y.x)) return { x: y.x, z: y.z }; } catch {}
  return { x: 0, z: -11 };
}
function findNpc(name) {
  try {
    const W579 = window.__WIRE579;
    const list = (W579 && W579.npcs) || [];
    const n = list.find((v) => v && v.name === name);
    if (n) return n;
  } catch {}
  return null;
}
function npcSpot(name, fallback) {
  const n = findNpc(name);
  if (n && Number.isFinite(n.x) && Number.isFinite(n.z)) return { x: n.x, z: n.z, y: 1.35, npc: n };
  return fallback;
}
function ilseSpot() {
  const t = townDoor();
  return npcSpot("Ilse", { x: t.x - 9.5 + 0.8, z: t.z + 6 + 0.2, y: 1.35 });
}
function vessaSpot() {
  const y = yard();
  return npcSpot("Vessa", { x: y.x + 8, z: y.z + 6, y: 1.35 });
}
function orenSpot() {
  const t = townDoor();
  return npcSpot("Oren", { x: t.x + 14 - 1.2, z: t.z - 14 - 3.2 + 1.3, y: 1.35 });
}
function kioskSpot() {
  try {
    const W580 = window.__WIRE580;
    const shops = W580 && typeof W580._shops === "function" ? W580._shops() : [];
    const s = (shops || []).find((v) => v && v.id === "Pond tackle");
    if (s && Number.isFinite(s.x) && Number.isFinite(s.z)) return { x: s.x, z: s.z, y: 1.15 };
  } catch {}
  const y = yard();
  return { x: y.x - 12.5, z: y.z + 6.5, y: 1.15 };
}
function pondSpot() {
  try {
    const spots = window.__WYLD_SPOTS && window.__WYLD_SPOTS.Gw;
    const s = (spots || []).find((v) => v && v.water === "pond");
    if (s && Number.isFinite(s.x)) return { x: s.x, z: s.z, y: 0.7 };
  } catch {}
  return { x: -10.4, z: 48.6, y: 0.7 };
}
function nearestWild() {
  try {
    const a = A();
    const list = a && typeof a.wildKin === "function" ? a.wildKin() : [];
    const p = playerPos();
    if (!p) return null;
    let best = null, bd = 1e9;
    for (const k of list || []) {
      if (!k || !k.group || !k.group.position || !k.group.visible) continue;
      const d = dist(p, k.group.position);
      if (d < bd) { bd = d; best = k; }
    }
    if (best) {
      const g = best.group.position;
      return { x: g.x, z: g.z, y: (g.y || 0) + 1.15 };
    }
  } catch {}
  return null;
}
function restTarget() {
  const old = document.getElementById("btnRest");
  if (old && !old.classList.contains("hide") && old.classList.contains("safe")) {
    const r = old.getBoundingClientRect();
    if (r.width > 2 && r.height > 2 && getComputedStyle(old).display !== "none") return { el: old };
  }
  const p = playerPos() || { x: 0, z: 0 };
  const a = A();
  const pts = [];
  try { if (a && a.yard && Number.isFinite(a.yard.x)) pts.push({ x: a.yard.x, z: a.yard.z, y: 1.2 }); } catch {}
  try {
    const tavs = a && a.taverns;
    if (Array.isArray(tavs)) for (const t of tavs) if (t && Number.isFinite(t.x) && Number.isFinite(t.z)) pts.push({ x: t.x, z: t.z, y: 1.2 });
  } catch {}
  if (!pts.length) {
    const t = townDoor();
    pts.push({ x: t.x, z: t.z, y: 1.2 });
  }
  pts.sort((u, v) => dist(p, u) - dist(p, v));
  return pts[0];
}

/* ---------------- DOM ---------------- */

const STYLE_ID = "guide586Style";
function buildDom() {
  if (typeof document === "undefined" || document.getElementById("guide586Prompt")) return;
  if (!document.getElementById(STYLE_ID)) {
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = `
#guide586Prompt{position:fixed;left:50%;bottom:150px;bottom:calc(150px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:63;display:none;width:max-content;max-width:min(350px,46vw);padding:7px 11px 8px;border-radius:12px;border:1px solid #ffcf7a99;background:rgba(18,11,26,.90);color:#ffe9cf;font:600 13px/1.28 system-ui,-apple-system,"Segoe UI",sans-serif;text-align:center;pointer-events:none;box-shadow:0 6px 18px #000a}
#guide586Prompt.on{display:block}
#guide586Prompt .gl{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#guide586Acts{display:flex;gap:8px;justify-content:center;margin-top:5px;pointer-events:auto}
#guide586Acts button{min-height:36px;min-width:58px;padding:0 13px;border-radius:10px;border:1px solid #ffcf8e88;background:#2a1a12;color:#ffe6bb;font:700 11px/1 system-ui,sans-serif;letter-spacing:.10em;text-transform:uppercase;touch-action:manipulation}
#guide586Acts button:active{filter:brightness(1.25)}
#guide586Skip{background:#1c1426 !important;color:#cfc0e0 !important}
#guide586Marker{position:fixed;left:0;top:0;z-index:64;width:19px;height:19px;margin:0;display:none;pointer-events:none;border-radius:50%;border:2px solid #ffd479;box-shadow:0 0 0 3px #ffd47933,0 0 14px #ffb84dcc;transform:translate(-50%,-50%);animation:g586pulse 1.25s ease-in-out infinite}
#guide586Marker:after{content:"";position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px 0 0 -3px;border-radius:50%;background:#fff2c8}
@keyframes g586pulse{0%,100%{opacity:.78;transform:translate(-50%,-50%) scale(.9)}50%{opacity:1;transform:translate(-50%,-50%) scale(1.12)}}
#offer586{position:fixed;right:12px;right:calc(12px + env(safe-area-inset-right,0px));bottom:154px;bottom:calc(154px + env(safe-area-inset-bottom,0px));z-index:65;display:none;min-width:96px;min-height:46px;padding:0 16px;border-radius:13px;border:1px solid #ffd479cc;background:#2a1c12ee;color:#fff0d0;font:700 13px/1 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;touch-action:manipulation;box-shadow:0 4px 16px #000a}
#offer586:active{filter:brightness(1.25)}
#fish586{position:fixed;left:50%;bottom:84px;transform:translateX(-50%);z-index:65;display:none;min-width:140px;min-height:46px;padding:0 20px;border-radius:14px;border:1px solid #9fe0ffcc;background:#10202cee;color:#dff6ff;font:700 13px/1 system-ui,sans-serif;letter-spacing:.14em;text-transform:uppercase;touch-action:manipulation;box-shadow:0 4px 16px #000a}
#fish586:active{filter:brightness(1.25)}
@media (max-height:420px){#guide586Prompt{bottom:146px;bottom:calc(146px + env(safe-area-inset-bottom,0px));font-size:12.5px;padding:6px 10px 7px}#guide586Acts button{min-height:34px}}
`;
    document.head.appendChild(st);
  }
  const prompt = document.createElement("div");
  prompt.id = "guide586Prompt";
  prompt.setAttribute("role", "status");
  prompt.innerHTML = '<div id="guide586Text"></div><div id="guide586Acts"><button id="guide586Ok" type="button">OK</button><button id="guide586Skip" type="button">Skip</button></div>';
  document.documentElement.appendChild(prompt);
  const marker = document.createElement("div");
  marker.id = "guide586Marker";
  marker.setAttribute("aria-hidden", "true");
  document.documentElement.appendChild(marker);
  const fishB = document.createElement("button");
  fishB.id = "fish586";
  fishB.type = "button";
  fishB.textContent = "Fish";
  fishB.style.display = "none";
  document.documentElement.appendChild(fishB);
  fishB.addEventListener("click", (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const d = save(); const g = guideData(d);
    if (!g || g.skipped || g.step !== 5 || g.sub !== 1) return;
    try { const b = document.getElementById("btnFish"); if (b) b.click(); } catch {}
  });
  fishB.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  const offer = document.createElement("button");
  offer.id = "offer586";
  offer.type = "button";
  offer.textContent = "Offer";
  offer.style.display = "none";
  document.documentElement.appendChild(offer);

  prompt.querySelector("#guide586Skip").addEventListener("click", (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    skipGuide();
  });
  prompt.querySelector("#guide586Ok").addEventListener("click", (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const d = save(); const g = guideData(d);
    if (!g) return;
    g.done = true; g.step = 7; persist();
    hideOverlay();
  });
  for (const b of [prompt.querySelector("#guide586Skip"), prompt.querySelector("#guide586Ok")]) {
    b.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  }
  offer.addEventListener("click", (ev) => {
    ev.preventDefault(); ev.stopPropagation();
    const d = save(); const g = guideData(d);
    if (!g || g.skipped || g.step !== 3) return;
    try { const R = window.__R512; if (R && typeof R.offer === "function") R.offer(); } catch {}
  });
  offer.addEventListener("pointerdown", (ev) => ev.stopPropagation());
}

function skipGuide() {
  const d = save(); const g = guideData(d);
  if (!g) return;
  g.skipped = true; g.step = 7; g.done = true; persist();
  hideOverlay();
  toast("Guide skipped. The wilds are open.");
  try { buildProbe(); } catch {}
}
function hideOverlay() {
  const p = document.getElementById("guide586Prompt");
  if (p) p.classList.remove("on");
  const m = document.getElementById("guide586Marker");
  if (m) m.style.display = "none";
  const o = document.getElementById("offer586");
  if (o) o.style.display = "none";
  const fb = document.getElementById("fish586");
  if (fb) fb.style.display = "none";
  state.offerOn = false;
  state.promptKey = "";
}

/* ---------------- the calling sheet (existing module, not rebuilt) ---------------- */

function openCallingForOren() {
  const d = save();
  if (!d) return;
  state.orenCalling = true;
  if (!state.calling) {
    state.calling = createCallingScreen({
      classes: CLASSES,
      artFor: (id) => "./class-art/" + id + ".jpg",
      getPick: () => { const dd = save(); return dd && dd.hero && dd.hero.class ? dd.hero.class : "emberblade"; },
      onTake: (id) => {
        const dd = save();
        if (!dd) return;
        dd.hero = dd.hero && typeof dd.hero === "object" ? dd.hero : { body: "f", style: "blade" };
        dd.hero.class = id;
        dd.hero.classV = 1;
        try {
          const c = CLASSES.find((x) => x && x.id === id);
          if (c && c.legacyStyle) dd.hero.style = c.legacyStyle;
        } catch {}
        persist();
        try { A() && A().refreshHud && A().refreshHud(); } catch {}
        try { if (state.calling) state.calling.close(); } catch {}
        const g = guideData(dd);
        if (g && !g.skipped && g.step === 4 && state.orenCalling) {
          state.orenCalling = false;
          advance(5);
        }
        toast("Calling taken: " + (id || "").replace(/-/g, " "));
      },
    });
  }
  try { state.calling.open(); state.calling.pick(save().hero && save().hero.class); } catch (e) { console.warn("[GUIDE586] the calling sheet did not open", e && e.message); state.calling = null; state.orenCalling = false; }
}

/* ---------------- step state ---------------- */

function prepareStep(g) {
  const d = save();
  if (!d) return;
  state.lastStep = g.step;
  state.lastSub = g.sub;
  state.restPendingSeen = false;
  if (g.step === 1) {
    const ilse = findNpc("Ilse");
    state.base = { talk: ilse ? ilse.lastAction || null : null };
  } else if (g.step === 2) {
    if (g.sub === 0) {
      const v = findNpc("Vessa");
      state.base = { talk: v ? v.lastAction || null : null };
    } else {
      state.feedClick = false;
      state.base = { bond: num(d.bond), joy: num(d.joy), disc: num(d.disc), care: num(d.care), pantry: pantryTotal(d) };
    }
  } else if (g.step === 3) {
    state.base = { kin: !!(d.ranch512 && d.ranch512.kin) };
  } else if (g.step === 4) {
    state.orenCalling = false;
  } else if (g.step === 5) {
    if (!d.pole || baitTotal(d) <= 0) {
      g.sub = 0; state.lastSub = 0;
      state.base = {};
    } else {
      g.sub = 1; state.lastSub = 1;
      state.base = { biggest: num(d.biggestFish), pantry: pantryTotal(d) };
    }
  } else if (g.step === 6) {
    state.base = { rests: num(d.rests), energy: num(d.energy) };
  } else {
    state.base = {};
  }
  updateDomVisibility();
}

function advance(next) {
  const d = save(); const g = guideData(d);
  if (!g || g.skipped) return;
  g.step = clamp(next, 1, 7);
  g.sub = 0;
  if (g.step === 7) g.done = false;
  persist();
  prepareStep(g);
}

function setSub(n) {
  const d = save(); const g = guideData(d);
  if (!g) return;
  g.sub = n;
  persist();
  prepareStep(g);
}

function updateDomVisibility() {
  const prompt = document.getElementById("guide586Prompt");
  const marker = document.getElementById("guide586Marker");
  const offer = document.getElementById("offer586");
  const fishB = document.getElementById("fish586");
  if (!prompt || !marker || !offer) return;
  const d = save(); const g = guideData(d);
  if (!g || g.skipped || (g.step === 7 && g.done) || !uiVisible()) {
    prompt.classList.remove("on");
    marker.style.display = "none";
    if (state.offerOn) { offer.style.display = "none"; state.offerOn = false; }
    if (fishB) fishB.style.display = "none";
    return;
  }
  prompt.classList.add("on");
}

function uiVisible() {
  try {
    const a = A();
    if (!a) return false;
    const phase = a.phase;
    if (phase !== "explore" && phase !== "battle" && !(a.battle && a.battle.on)) return false;
    if (document.body.classList.contains("hero-open")) return false;
    if (document.getElementById("callingScreen")) return false;
    const panel = document.getElementById("panel");
    if (panel && panel.classList.contains("on")) return false;
    const sheet = document.getElementById("panelSheet");
    if (sheet && sheet.classList.contains("on")) return false;
    const p580 = document.getElementById("wire580Panel");
    if (p580 && p580.style.display && p580.style.display !== "none") return false;
    const rs = document.getElementById("restSkip");
    if (rs && rs.classList.contains("on")) return false;
    const title = document.getElementById("title");
    if (title && title.style.display !== "none" && !document.body.classList.contains("started") && phase !== "explore" && phase !== "battle") return false;
    return true;
  } catch { return false; }
}

function setPrompt(lines, opts) {
  const prompt = document.getElementById("guide586Prompt");
  const text = document.getElementById("guide586Text");
  const ok = document.getElementById("guide586Ok");
  const skip = document.getElementById("guide586Skip");
  if (!prompt || !text || !ok || !skip) return;
  const showOk = !!(opts && opts.ok);
  const showSkip = !(opts && opts.noSkip);
  const key = lines.join("|") + "|" + showOk + "|" + showSkip;
  if (state.promptKey !== key) {
    state.promptKey = key;
    text.innerHTML = lines.map((l) => '<span class="gl">' + String(l).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])) + "</span>").join("");
    ok.style.display = showOk ? "inline-block" : "none";
    skip.style.display = showSkip ? "inline-block" : "none";
  }
  state.markerTarget = opts && opts.target ? opts.target : null;
}

/* ---------------- the step machine ---------------- */

function currentStepLines(g, d) {
  const p = playerPos();
  if (g.step === 1) {
    const ilse = ilseSpot();
    const near = p && dist(p, ilse) < 2.7;
    return {
      lines: [
        "You wake in the cottage. Find Ilse.",
        "Ilse: the keeper tends the ranch and its kin.",
        near ? "You have 10 coins. Tap TALK." : "You have 10 coins. No pole or bait yet.",
      ],
      target: ilse,
    };
  }
  if (g.step === 2) {
    if (g.sub === 0) {
      const v = vessaSpot();
      return { lines: ["Walk to the ranch.", "Find Vessa. Tap TALK."], target: v };
    }
    const nest = { x: 0, y: 1.2, z: 1.4 };
    const nearNest = !!(p && dist(p, nest) < 4.4);
    const launcher = document.getElementById("panelLauncher");
    return {
      lines: nearNest
        ? ["At the nest fire.", "Tap ▦ Panels, then Raise.", "Then tap Feed."]
        : ["Take your kin to the nest fire.", "Then ▦ Panels ▸ Raise ▸ Feed."],
      target: nearNest && launcher ? { el: launcher } : nest,
    };
  }
  if (g.step === 3) {
    const B = A().battle;
    const inBattle = !!(B && B.on);
    let chk = null;
    try { const R = window.__R512; chk = inBattle && R && typeof R.canOffer === "function" ? R.canOffer() : null; } catch {}
    if (inBattle) {
      if (chk && chk.ok) {
        return {
          lines: ["Vessa: it is weak enough now.", "Tap OFFER, then pick food."],
          target: { el: document.getElementById("offer586"), offer: true },
        };
      }
      const atk = document.getElementById("skAttack") || document.getElementById("cbAttack");
      return {
        lines: ["Vessa: weaken the wild kin first.", "Tap Strike until it is low."],
        target: { el: atk && atk.offsetParent !== null ? atk : null },
      };
    }
    return {
      lines: ["Tame a kin in the wilds.", "Find a wild kin. Tap Strike.", "Beat it low, then tap OFFER."],
      target: nearestWild(),
      offer: false,
    };
  }
  if (g.step === 4) {
    const o = orenSpot();
    return {
      lines: ["Meet Oren at the guild desk.", "He has your calling."],
      target: o,
    };
  }
  if (g.step === 5) {
    if (g.sub === 0) {
      return {
        lines: ["Buy a pole and bait.", "Pond tackle stall, by the ranch.", "Twig pole 6c. Bread crumb 2c."],
        target: kioskSpot(),
      };
    }
    let fishing = null;
    try { fishing = window.__FISH571 ? window.__FISH571() : null; } catch {}
    if (fishing && fishing.phase) {
      return {
        lines: ["Wait for the float to dip.", "Tap the water when it bites."],
        target: null,
      };
    }
    const spot = pondSpot();
    const nearPond = !!(p && dist(p, spot) < 11);
    const fishB = document.getElementById("fish586");
    return {
      lines: nearPond ? ["At the pond bank.", "Tap FISH, then land something."] : ["Go to the pond, east of the ranch.", "Stand at the bank. Tap FISH.", "Land something."],
      target: nearPond && fishB ? { el: fishB } : spot,
    };
  }
  if (g.step === 6) {
    return {
      lines: ["Energy comes back only by resting.", "Rest at the ranch home or tavern.", "Tap REST there."],
      target: restTarget(),
    };
  }
  return {
    lines: ["The wilds are open.", "Regions, the safe road, your dex in the menu."],
    target: null,
  };
}

function tick() {
  if (!state.booted) return;
  const d = save();
  if (!d) { updateDomVisibility(); return; }
  const g = guideData(d);
  if (!g) return;
  if (g.skipped || (g.step === 7 && g.done)) {
    updateDomVisibility();
    setOffer(false);
    return;
  }
  if (state.lastStep !== g.step || state.lastSub !== g.sub) prepareStep(g);

  /* completions are checked before drawing the prompt, so each step ends on the act */
  if (g.step === 1) {
    const ilse = findNpc("Ilse");
    if (ilse && ilse.lastAction && ilse.lastAction !== state.base.talk) { advance(2); return; }
  } else if (g.step === 2) {
    if (g.sub === 0) {
      const v = findNpc("Vessa");
      if (v && v.lastAction && v.lastAction !== state.base.talk) { setSub(1); return; }
    } else if (state.feedClick) {
      const changed = num(d.bond) !== state.base.bond || num(d.joy) !== state.base.joy || num(d.disc) !== state.base.disc || num(d.care) !== state.base.care || pantryTotal(d) < state.base.pantry;
      if (changed) { advance(3); return; }
    }
  } else if (g.step === 3) {
    if (d.ranch512 && d.ranch512.kin) { advance(4); return; }
  } else if (g.step === 4) {
    if (state.orenCalling) {
      /* the sheet is open: the prompt waits until a calling is taken */
    }
  } else if (g.step === 5) {
    const hasPole = !!d.pole;
    const hasBait = baitTotal(d) > 0;
    if (!hasPole || !hasBait) {
      if (g.sub !== 0) { setSub(0); return; }
    } else {
      if (g.sub !== 1) { setSub(1); return; }
      if (num(d.biggestFish) > state.base.biggest || pantryTotal(d) > state.base.pantry) { advance(6); return; }
    }
  } else if (g.step === 6) {
    const rests = num(d.rests);
    const kind = String(d.restKind || "");
    if (d.restPending) state.restPendingSeen = true;
    const safeKind = kind === "home" || kind === "ranch" || kind === "tavern" || kind === "inn";
    if (rests > state.base.rests && safeKind) { advance(7); return; }
  }

  /* draw */
  if (!uiVisible()) { updateDomVisibility(); setOffer(false); return; }
  const view = currentStepLines(g, d);
  const finalStep = g.step === 7;
  setPrompt(view.lines, { target: view.target, ok: finalStep, noSkip: finalStep });
  updateDomVisibility();
  ensureOffer(g, d, view);
  ensureFish(g, d, view);
}

function ensureOffer(g, d, view) {
  const offer = document.getElementById("offer586");
  if (!offer) return;
  let show = false;
  if (g && !g.skipped && g.step === 3 && A() && A().battle && A().battle.on) {
    try {
      const R = window.__R512;
      const chk = R && typeof R.canOffer === "function" ? R.canOffer() : null;
      show = !!(chk && chk.ok);
    } catch {}
  }
  const panel = document.getElementById("panel");
  if (panel && panel.classList.contains("on")) show = false;
  if (show !== state.offerOn) {
    state.offerOn = show;
    offer.style.display = show ? "block" : "none";
  }
}
function setOffer(on) {
  const offer = document.getElementById("offer586");
  if (offer && on !== state.offerOn) {
    state.offerOn = on;
    offer.style.display = on ? "block" : "none";
  }
}
function ensureFish(g, d, view) {
  const fishB = document.getElementById("fish586");
  const btn = document.getElementById("btnFish");
  if (!fishB || !btn) return;
  let show = false;
  if (g && !g.skipped && g.step === 5 && g.sub === 1 && d && d.pole && baitTotal(d) > 0) {
    let fishing = null;
    try { fishing = window.__FISH571 ? window.__FISH571() : null; } catch {}
    const p = playerPos();
    const near = p && dist(p, pondSpot()) < 11;
    show = !!(near && !(fishing && fishing.phase) && uiVisible());
  }
  fishB.style.display = show ? "block" : "none";
}

/* ---------------- marker projection ---------------- */

const _v = new THREE.Vector3();
function projectPoint(t) {
  try {
    const a = A();
    const cam = a && a.camera;
    const r = a && a.renderer;
    if (!cam || !r) return null;
    const rect = r.domElement && r.domElement.getBoundingClientRect ? r.domElement.getBoundingClientRect() : null;
    const left = rect && rect.width ? rect.left : 0, top = rect && rect.height ? rect.top : 0;
    const w = rect && rect.width ? rect.width : window.innerWidth, h = rect && rect.height ? rect.height : window.innerHeight;
    _v.set(t.x, Number.isFinite(t.y) ? t.y : 1.2, t.z);
    _v.project(cam);
    if (!Number.isFinite(_v.x) || !Number.isFinite(_v.y) || _v.z < -1 || _v.z > 1) return null;
    const sx = left + (_v.x * 0.5 + 0.5) * w;
    const sy = top + (-_v.y * 0.5 + 0.5) * h;
    if (sx < -8 || sy < -8 || sx > left + w + 8 || sy > top + h + 8) return null;
    return { x: sx, y: sy };
  } catch { return null; }
}
function markerBox(t) {
  if (!t) return null;
  if (t.el) {
    const el = t.el;
    if (!el || !el.getBoundingClientRect) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return null;
    const cs = getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return null;
    return { x: r.left + r.width / 2, y: Math.max(6, r.top - 5) };
  }
  if (Number.isFinite(t.x) && Number.isFinite(t.z)) return projectPoint(t);
  return null;
}
function frame() {
  if (!state.booted) return;
  requestAnimationFrame(frame);
  try {
    const marker = document.getElementById("guide586Marker");
    if (!marker) return;
    const d = save(); const g = guideData(d);
    if (!g || g.skipped || (g.step === 7 && g.done) || !uiVisible()) { marker.style.display = "none"; return; }
    const view = currentStepLines(g, d);
    let target = view && view.target;
    if (target && target.offer) target = { el: document.getElementById("offer586") };
    const pt = markerBox(target);
    if (!pt) { marker.style.display = "none"; return; }
    marker.style.left = pt.x.toFixed(1) + "px";
    marker.style.top = pt.y.toFixed(1) + "px";
    marker.style.display = "block";
  } catch {}
}

/* ---------------- boot + probe ---------------- */

function buildProbe() {
  try {
    const d = save(); const g = guideData(d);
    const prompt = document.getElementById("guide586Prompt");
    const marker = document.getElementById("guide586Marker");
    const offer = document.getElementById("offer586");
    const rect = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return { x: +r.x.toFixed(1), y: +r.y.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1), bottom: +r.bottom.toFixed(1), right: +r.right.toFixed(1) }; };
    const view = g && !g.skipped ? currentStepLines(g, d || {}) : null;
    return {
      active: !!g && !g.skipped && !(g.step === 7 && g.done),
      step: g ? g.step : null, sub: g ? g.sub : null, skipped: g ? g.skipped : true, done: g ? g.done : true,
      lines: view ? view.lines.slice() : [],
      promptOn: !!(prompt && prompt.classList.contains("on")),
      prompt: rect(prompt), markerOn: !!(marker && getComputedStyle(marker).display !== "none"), marker: rect(marker),
      offerOn: !!(offer && getComputedStyle(offer).display !== "none"), offer: rect(offer),
      fishOn: !!((() => { const f = document.getElementById("fish586"); return f && getComputedStyle(f).display !== "none"; })()), fishRect: rect(document.getElementById("fish586")),
      viewport: { w: innerWidth, h: innerHeight },
      coins: d ? d.coins : null, pole: d ? d.pole || null : null, baits: d && d.baits ? { ...d.baits } : null,
      stamp: "586",
    };
  } catch (e) { return { err: String(e && e.message) }; }
}

function boot() {
  if (state.booted || typeof window === "undefined") return false;
  state.booted = true;
  buildDom();
  document.addEventListener("click", (ev) => {
    try {
      const t = ev.target && ev.target.closest ? ev.target.closest("button[data-feed]") : null;
      if (t) state.feedClick = true;
    } catch {}
  }, true);
  document.addEventListener("click", (ev) => {
    try {
      const b = ev.target && ev.target.closest ? ev.target.closest("#wire579Btn") : null;
      if (!b) return;
      const d = save(); const g = guideData(d);
      if (!g || g.skipped || g.step !== 4) return;
      const p = playerPos(); const oren = orenSpot();
      const near = p && oren && dist(p, oren) < 3.6;
      const label = String(b.textContent || "").toLowerCase();
      if (!near && label.indexOf("oren") < 0) return;
      ev.preventDefault(); ev.stopPropagation(); ev.stopImmediatePropagation();
      openCallingForOren();
    } catch {}
  }, true);
  setInterval(() => { try { tick(); } catch {} }, 250);
  setInterval(() => { try { buildProbe && (window.__GUIDE586 = { probe: buildProbe }); } catch {} }, 500);
  tick();
  requestAnimationFrame(frame);
  try { window.__GUIDE586 = { probe: buildProbe }; } catch {}
  return true;
}

if (typeof window !== "undefined") {
  const start = () => { if (A()) boot(); else setTimeout(start, 250); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
}
export default { boot, probe: buildProbe };
