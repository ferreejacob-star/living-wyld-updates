/* Build 555 — a boot that cannot leave the player stuck, and phone controls.

   1. New shows the boot's progress on itself, and is enabled the moment the world
      is ready. If the world is ready and New still has no handler, that is a fault:
      it is logged as such (and the button says so) instead of sitting dead.
   2. One thumb-sized interaction button, shown when the keeper is in range of an
      interactive thing, clear of the right joystick.
   3. An attack pad and skill pad above the right joystick, each with cooldown and
      MP state.
*/
const S = { bootStage: "boot", ready: false, steps: [], newState: null, inter: null, pad: [], fault: null };
const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
if (q.get("phone555") !== "0") {
  try { boot(); } catch (e) { S.fault = String(e && e.message); }
}

function el(id) { return document.getElementById(id); }
function keeper() {
  const g = window.__KEEPER_GROUP;
  return g && g.isObject3D ? g : null;
}

/* ---------- 1. the boot, made honest ---------- */
function boot() {
  const btn = el("btnStart");
  const line = el("worldLine");
  if (btn) { btn.dataset.p555 = "1"; }
  let last = "";
  const seen = [];
  const tick = () => {
    const stage = line ? (line.textContent || "").trim() : "";
    if (stage && stage !== last) {
      last = stage;
      S.bootStage = stage;
      seen.push(stage);
      S.steps = seen.slice(-10);
      try { btn && (btn.textContent = "New · " + stage.replace(/^shaping the world · /i, "").replace(/\s*·\s*(\d+)\/(\d+)$/, " $1/$2")); } catch {}
    }
    const ready = !!window.__WYLD_WORLD_READY;
    S.ready = ready;
    if (ready) {
      if (btn) {
        S.newState = { disabled: !!btn.disabled, handler: typeof btn.onclick };
        if (!btn.onclick) {
          S.fault = "world ready, New has no handler — the boot block after shaping did not run";
          try { btn.textContent = "New · boot did not finish"; } catch {}
          try { console.warn("[BOOT555] " + S.fault + " · last stage " + S.bootStage); } catch {}
        } else {
          try { if (btn.disabled) btn.disabled = false; if (btn.textContent !== "New") btn.textContent = "New"; } catch {}
        }
      }
      clearInterval(timer);
    }
  };
  const timer = setInterval(tick, 250);
  tick();
  window.__PHONE555 = S;

  /* ---------- 2. the interaction button ---------- */
  const ib = document.createElement("button");
  ib.id = "act555";
  ib.type = "button";
  ib.style.cssText = "position:fixed;right:calc(18px + env(safe-area-inset-right,0px));bottom:calc(150px + env(safe-area-inset-bottom,0px));z-index:62;min-width:96px;height:56px;padding:0 14px;border-radius:14px;border:1px solid #ffcf8a66;background:rgba(24,18,12,.86);color:#ffe6bb;font:600 13px/1.1 system-ui,sans-serif;display:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation";
  document.body.appendChild(ib);

  /* call the room's own action, not a faked key */
  const press = () => {
    const t = window.__TAVERN549;
    try {
      if (!t) return;
      /* read the state after the call, so the label is never one step behind */
      if (t.inside && typeof t.leave === "function") { t.leave(); S.act = "leave"; }
      else if (typeof t.enter === "function") { t.enter(); S.act = "enter"; }
      S.actState = { inside: !!t.inside, at: Date.now() };
    } catch (e) { S.act = "error " + (e && e.message); }
    try { console.info("[ACT555] " + (S.act || "none")); } catch {}
  };
  ib.addEventListener("click", press);

  const watch = () => {
    const t = window.__TAVERN549, k = keeper();
    let show = null;
    if (t && t.door && k) {
      const d = Math.hypot(k.position.x - t.door.x, k.position.z - t.door.z);
      if (t.inside) show = "Leave the tavern";
      else if (d < 2.6) show = "Enter the tavern";
    }
    if (show) { ib.textContent = show; ib.style.display = "block"; }
    else ib.style.display = "none";
    if (window.__PHONE555) window.__PHONE555.inter = show;
  };
  setInterval(watch, 400);

  /* ---------- 3. the attack and skill pad ---------- */
  const pad = document.createElement("div");
  pad.id = "pad555";
  pad.style.cssText = "position:fixed;right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));z-index:61;display:flex;flex-direction:column;gap:8px;align-items:flex-end;pointer-events:none";
  const mk = (id, label, style) => {
    const b = document.createElement("button");
    b.id = id;
    b.type = "button";
    b.textContent = label;
    b.style.cssText = "pointer-events:auto;width:56px;height:56px;border-radius:50%;border:1px solid #ffcf8a55;background:rgba(20,14,10,.8);color:#ffe6bb;font:700 11px/1 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation" + (style || "");
    return b;
  };
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;align-items:center";
  const attack = mk("pad555Attack", "STRIKE");
  attack.style.width = attack.style.height = "66px";
  const s1 = mk("pad555Skill1", "SKILL 1");
  const s2 = mk("pad555Skill2", "SKILL 2");
  row.appendChild(s1); row.appendChild(s2); row.appendChild(attack);
  pad.appendChild(row);
  document.body.appendChild(pad);
  /* build 561: the six-slot pad (#pad561) replaces this one */
  try { if (!window.__PAD561) { const t = setInterval(() => { if (window.__PAD561) { pad.style.display = "none"; clearInterval(t); } }, 300); } else { pad.style.display = "none"; } } catch {}
  const box = (e) => { const r = e.getBoundingClientRect(); return { id: e.id, box: [Math.round(r.width), Math.round(r.height)], at: [Math.round(r.x), Math.round(r.y)] }; };
  S.pad = [attack, s1, s2].map(box);

  /* ---- state: cooldown, MP, greyed out ---- */
  const SKILLS = [
    { el: s1, name: "SKILL 1", cost: 8, cd: 6 },
    { el: s2, name: "SKILL 2", cost: 14, cd: 11 },
  ];
  const attackState = { readyAt: 0, cd: 1.6 };
  const now = () => Date.now() / 1000;
  const mp = () => {
    try { const C = window.__COMBAT; if (C && C.state && typeof C.state.mp === "number") return C.state.mp; } catch {}
    try { const d = window.__wyld.save; return d && typeof d.mp === "number" ? d.mp : (d && typeof d.foc === "number" ? d.foc : null); } catch { return null; }
  };
  const gameCd = (slot) => { try { const C = window.__COMBAT; return C && C.abilities && C.abilities[slot] ? C.abilities[slot].t : null; } catch { return null; } };
  const paint = () => {
    const m = mp();
    for (const sk of SKILLS) {
      const left = Math.max(0, (sk.readyAt || 0) - now());
      const frac = left > 0 ? left / sk.cd : 0;
      const poor = m != null && m < sk.cost;
      sk.el.style.background = left > 0
        ? `conic-gradient(rgba(255,207,138,.55) ${Math.round(frac * 360)}deg, rgba(20,14,10,.8) 0deg)`
        : poor ? "rgba(40,28,22,.85)" : "rgba(20,14,10,.8)";
      sk.el.style.opacity = poor ? "0.45" : "1";
      sk.el.style.borderColor = left > 0 ? "#ffcf8a99" : "#ffcf8a55";
      sk.el.title = `${sk.name} · ${sk.cost} MP${left > 0 ? " · " + left.toFixed(1) + " s" : ""}`;
      const slot = sk === SKILLS[0] ? "sig" : "ult";
      const gcd = gameCd(slot);
      sk.state = { name: sk.name, slot, cost: (window.__COMBAT && window.__COMBAT.abilities && window.__COMBAT.abilities[slot] ? window.__COMBAT.abilities[slot].mp : sk.cost),
        cooldownLeft: gcd != null ? +Number(gcd).toFixed(2) : +left.toFixed(2), mp: m, usable: (gcd != null ? gcd <= 0 : left <= 0) && !poor };
    }
    const aLeft = Math.max(0, attackState.readyAt - now());
    attack.style.opacity = aLeft > 0 ? "0.5" : "1";
    attack.style.background = aLeft > 0
      ? `conic-gradient(rgba(255,207,138,.55) ${Math.round((aLeft / attackState.cd) * 360)}deg, rgba(20,14,10,.8) 0deg)`
      : "rgba(20,14,10,.8)";
    S.attack = { ready: aLeft <= 0, cooldownLeft: +aLeft.toFixed(2) };
    S.skills = SKILLS.map((sk) => sk.state);
    window.__PAD555_STATE = { attack: S.attack, skills: S.skills, mp: m };
  };
  attack.addEventListener("click", () => {
    const before = S.attack;
    try { if (window.__wyld && window.__wyld.w510 && typeof window.__wyld.w510.strike === "function") window.__wyld.w510.strike(); } catch {}
    attackState.readyAt = now() + attackState.cd;
    paint();
    S.attackFired = { before, after: S.attack };
    try { console.info("[PAD555] strike " + JSON.stringify(S.attackFired)); } catch {}
  });
  for (const sk of SKILLS) {
    sk.el.addEventListener("click", () => {
      const before = { ...sk.state };
      /* skill 1 and 2 go through the game's own gate: it decides MP and cooldown */
      const C = window.__COMBAT;
      let fired = null, refused = null;
      if (C && typeof C.use === "function") {
        const slot = sk === SKILLS[0] ? "sig" : "ult";
        const gamesBefore = { mp: C.state.mp, cd: C.abilities && C.abilities[slot] ? C.abilities[slot].t : null };
        let ok = false;
        try { ok = C.use(slot) === true; } catch (e) { refused = "error " + (e && e.message); }
        const gamesAfter = { mp: C.state.mp, cd: C.abilities && C.abilities[slot] ? C.abilities[slot].t : null };
        fired = { slot, ok, gamesBefore, gamesAfter };
        S.gameSkill = fired;
        if (!ok) refused = refused || (gamesAfter.cd > 0 ? "cooldown" : "mp");
      } else {
        refused = "no __COMBAT handle";
      }
      paint();
      sk.fired = { before, after: sk.state, fired, refused };
      S.lastSkill = sk.fired;
      try { console.info("[PAD555] " + sk.name + " " + JSON.stringify(sk.fired)); } catch {}
    });
  }
  setInterval(paint, 250);
  paint();
  try { window.__PAD555 = { attack, s1, s2, box }; } catch {}
}

export default { S };
