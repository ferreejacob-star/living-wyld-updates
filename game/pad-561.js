/* build 561: the pad, wired to the game's own skill gate.
   Six slots. Each press calls window.__COMBAT.use(slot).
   The game decides MP and cooldown. The pad reads them back after the call.
   ?pad561=0 switches it off. */
const S = { table: null, presses: [], warnings: [] };
const SLOTS = ["dodge", "guard", "focus", "blast", "sig", "ult"];
const LABEL = { dodge: "DODGE", guard: "GUARD", focus: "FOCUS", blast: "BLAST", sig: "SIG", ult: "ULT" };

function boot() {
  try { if (new URLSearchParams(location.search).get("pad561") === "0") return; } catch {}
  const C = () => (window.__COMBAT && window.__COMBAT.abilities ? window.__COMBAT : null);

  const pad = document.createElement("div");
  pad.id = "pad561";
  pad.style.cssText = "position:fixed;right:calc(10px + env(safe-area-inset-right,0px));bottom:calc(10px + env(safe-area-inset-bottom,0px));z-index:63;display:grid;grid-template-columns:repeat(3,58px);gap:6px;pointer-events:none";

  const btns = {};
  for (const slot of SLOTS) {
    const b = document.createElement("button");
    b.id = "pad561" + slot[0].toUpperCase() + slot.slice(1);
    b.type = "button";
    b.textContent = LABEL[slot];
    b.style.cssText = "pointer-events:auto;width:58px;height:52px;border-radius:12px;border:1px solid #ffcf8a55;background:rgba(20,14,10,.82);color:#ffe6bb;font:700 10px/1.05 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;text-align:center;-webkit-tap-highlight-color:transparent;touch-action:manipulation";
    b.addEventListener("click", () => {
      const g = C();
      const rec = { slot, at: Date.now(), ok: null, before: null, after: null, refused: null };
      if (!g) { rec.refused = "no __COMBAT handle"; }
      else {
        const a = g.abilities[slot];
        rec.before = { mp: +Number(g.state.mp).toFixed(2), cost: a.mp, cd: +Number(a.t).toFixed(2) };
        try { rec.ok = g.use(slot) === true; } catch (e) { rec.refused = "error " + (e && e.message); }
        rec.after = { mp: +Number(g.state.mp).toFixed(2), cd: +Number(a.t).toFixed(2), cdSet: a.cd };
        if (rec.ok !== true && !rec.refused) rec.refused = rec.after.cd > 0 && rec.before.cd > 0 ? "cooldown" : "mp";
      }
      S.presses.push(rec);
      S.last = rec;
      try { console.info("[PAD561] " + slot + " " + JSON.stringify(rec)); } catch {}
      paint();
    });
    pad.appendChild(b);
    btns[slot] = b;
  }
  document.body.appendChild(pad);

  const paint = () => {
    const g = C();
    for (const slot of SLOTS) {
      const b = btns[slot];
      if (!g) { b.style.borderColor = "#ffcf8a22"; b.style.opacity = ".5"; continue; }
      const a = g.abilities[slot], left = Math.max(0, +a.t || 0), frac = a.cd ? left / a.cd : 0;
      const poor = g.state.mp < a.mp;
      b.style.background = left > 0
        ? `conic-gradient(rgba(255,207,138,.55) ${Math.round(frac * 360)}deg, rgba(20,14,10,.82) 0deg)`
        : "rgba(20,14,10,.82)";
      b.style.opacity = poor ? ".45" : "1";
      b.style.borderColor = left > 0 ? "#ffcf8a99" : "#ffcf8a55";
      b.title = `${a.name || slot} · ${a.mp} MP · ${a.cd} s`;
      b.textContent = left > 0 ? `${LABEL[slot]} ${left.toFixed(1)}` : LABEL[slot];
    }
    S.table = g ? SLOTS.map(s => ({ slot: s, name: g.abilities[s].name, mp: g.abilities[s].mp, cd: g.abilities[s].cd })) : null;
  };
  setInterval(paint, 250);
  paint();
  S.buttons = btns;
  window.__PAD561 = S;
}
boot();
export default { S };
