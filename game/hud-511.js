/* Build 511, step 2 and 3 — the thumb controls and the two menus.

   Jacob's report, kept exactly: he could not see the attack button or the skill
   buttons above the right stick. Measured on a 16:9 phone frame (800x450), the
   truth was worse than the report: `#skillCluster` had `display: none` and no
   `on` class at all, so nothing was drawn. Its own rule says it should be on
   whenever the world is walked; the class was never added in explore.

   So this file:
     - keeps the cluster on while the world is walked, and puts it in a column
       above the bottom-right corner: the attack button at the bottom of the
       stack under the thumb, the skills above it, the whole stack clear of the
       stick band (150 px up, so a 128 px stick cannot cover it);
     - gives every button a real tap: the attack strikes a pell when one is in
       reach, otherwise it says so; a skill says its name and its state. Every
       tap is counted in `__H511.taps` so a test can prove the tap landed;
     - draws a sign on the town map that points at the colosseum, so the map
       leads you to the new door;
     - opens the inventory and the equipment menu about a tenth larger
       (760 -> 836 px wide, 619 -> 681 tall) and keeps both inside a 16:9
       screen, with a hard clamp on the viewport.

   It draws nothing in the world and adds no draw call.
*/

const CSS = `
/* ---- the thumb stack: attack and skills, above the stick band ------------ */
#skillCluster.hud511 {
  display: flex !important;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  right: calc(12px + env(safe-area-inset-right, 0px));
  bottom: calc(150px + env(safe-area-inset-bottom, 0px));
  z-index: 12;
  pointer-events: auto;
}
#skillCluster.hud511 #skAttack { width: 64px; height: 64px; }
#skillCluster.hud511 .skBtn { width: 48px; height: 48px; }
#skillCluster.hud511 .skBtn .skIco { font-size: 17px; }
#skillCluster.hud511 .skBtn .skLab { font-size: 8px; }
@media (max-height: 470px) {
  #skillCluster.hud511 { bottom: calc(140px + env(safe-area-inset-bottom, 0px)); gap: 8px; }
  #skillCluster.hud511 #skAttack { width: 76px; height: 76px; }
  #skillCluster.hud511 .skBtn { width: 58px; height: 58px; }
  #skillCluster.hud511 .skBtn .skIco { font-size: 19px; }
  #skillCluster.hud511 .skBtn .skLab { font-size: 9px; }
}
/* while a duel runs the game owns the row; it keeps its size and stays above */
body.battling #skillCluster.hud511 { bottom: calc(150px + env(safe-area-inset-bottom, 0px)); }

/* ---- the inventory, a tenth larger, inside the screen ------------------- */
#panel[data-menu511="inv"] {
  width: min(836px, 96vw) !important;
  max-height: min(681px, 92vh) !important;
}
#panel[data-menu511="inv"] .invSlot { min-height: 70px; }
#panel[data-menu511="inv"] .invCard { min-height: 70px; font-size: 16px; }

/* ---- the equipment menu, a tenth larger, inside the screen -------------- */
#equipPanel {
  width: min(352px, 44vw) !important;
  max-height: calc(100vh - 150px) !important;
  overflow-y: auto !important;
  font-size: 12px !important;
}
#equipPanel h4 { font-size: 13px !important; }
#equipPanel .slot b { font-size: 12px !important; width: 68px !important; }

/* ---- the map sign ------------------------------------------------------- */
#coloPin { position: absolute; width: 0; height: 0; pointer-events: none; z-index: 3; }
#coloPin b {
  position: absolute; left: -7px; top: -7px; width: 14px; height: 14px;
  background: #ffb066; border: 2px solid #3a1a10; border-radius: 3px;
  transform: rotate(45deg); box-shadow: 0 0 8px #ffb066aa;
}
#coloTip {
  position: absolute; right: 2px; top: 90px; font: 700 8px/1.2 Verdana, sans-serif;
  letter-spacing: .08em; color: #ffe9cf; background: #1b1030dd; border: 1px solid #ffb06666;
  border-radius: 6px; padding: 2px 4px; display: none; white-space: nowrap; z-index: 4;
}
`;

const taps = { attack: 0, focus: 0, guard: 0, dodge: 0, ult: 0, sig: 0, blast: 0 };

function w() {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
}

function style() {
  if (typeof document === "undefined" || document.getElementById("hud511Style")) return;
  const s = document.createElement("style");
  s.id = "hud511Style";
  s.textContent = CSS;
  document.head.appendChild(s);
}

/* ---- the stack ---------------------------------------------------------- */
function showStack() {
  const c = document.getElementById("skillCluster");
  if (!c) return false;
  c.classList.add("hud511");
  c.classList.add("on");
  return true;
}

function say(text) {
  const g = w();
  try {
    if (g && g.w510 && g.w510.toast) return g.w510.toast(text);
  } catch {}
  try {
    const t = document.getElementById("toast");
    if (t) {
      t.textContent = text;
      t.classList.add("on");
      setTimeout(() => t.classList.remove("on"), 1600);
    }
  } catch {}
}

function attack() {
  taps.attack++;
  const g = w();
  let hit = false;
  /* build 514: in a battle the button presses the game's own battle bar, the
     "Tamer strike" a thumb would press. Build 513 threw the SPACE key here, and
     that key only reaches the bar when the bar is already up, so the fight could
     still not be won on the button. */
  try {
    if (g && g.battle && g.battle.on) {
      const bm = document.querySelector('#bMoves [data-m="mc"]');
      /* the bar disables the button while it cools, but the handler behind it
         keeps the real rule: it refuses the blow until the cooldown is done. */
      if (bm && typeof bm.onclick === "function") {
        bm.onclick();
        hit = true;
      } else if (bm && !bm.disabled) {
        bm.click();
        hit = true;
      } else {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", code: "Space", bubbles: true }));
        hit = true;
      }
    }
  } catch {}
  try {
    /* out of a fight, a pell or a station in reach takes the blow */
    if (!hit && g && typeof g.strike === "function" && typeof g.nearestPell === "function" && g.nearestPell()) {
      g.strike();
      hit = true;
    }
  } catch {}
  try {
    const a = document.getElementById("skAttack");
    if (a) {
      a.classList.add("press");
      setTimeout(() => a.classList.remove("press"), 140);
    }
  } catch {}
  if (!hit) say("Attack — nothing in reach. Walk to a pell or a wild kin.");
  return { ok: true, hit, taps: taps.attack };
}

const SKILLS = {
  focus: "Focus",
  guard: "Guard",
  dodge: "Dodge",
  ult: "Ultimate",
  sig: "Signature",
  blast: "Blast",
};

function skill(name) {
  const k = String(name || "").toLowerCase();
  const key = Object.keys(taps).find((x) => k.includes(x));
  if (key && key !== "attack") taps[key]++;
  const label = SKILLS[key] || name || "Skill";
  say(label + " — " + (w() && w().battle && w().battle.on ? "ready in the fight" : "only in a fight"));
  return { ok: true, skill: key || null, taps: key ? taps[key] : 0 };
}

function wireButtons() {
  const c = document.getElementById("skillCluster");
  if (!c || c.dataset.w511 === "1") return !!c;
  c.dataset.w511 = "1";
  c.addEventListener(
    "click",
    (e) => {
      const btn = e.target && e.target.closest ? e.target.closest("button") : null;
      if (!btn) return;
      if (btn.id === "skAttack") return void attack();
      const name = btn.dataset.skill || (btn.querySelector(".skLab") || {}).textContent || btn.textContent || "";
      skill(name);
    },
    true,
  );
  return true;
}

/* ---- the two menus ------------------------------------------------------ */
function menuKind() {
  try {
    const body = document.getElementById("panelBody");
    if (!body) return null;
    const h2 = body.querySelector("h2");
    const t = h2 ? String(h2.textContent || "").trim().toUpperCase() : "";
    if (t === "INVENTORY") return "inv";
    return null;
  } catch {
    return null;
  }
}

function watchPanel() {
  const panel = document.getElementById("panel");
  const body = document.getElementById("panelBody");
  if (!panel || !body) return false;
  const apply = () => {
    const k = menuKind();
    if (k) panel.setAttribute("data-menu511", k);
    else panel.removeAttribute("data-menu511");
  };
  try {
    new MutationObserver(apply).observe(body, { childList: true, subtree: true, characterData: true });
  } catch {}
  try {
    new MutationObserver(apply).observe(panel, { attributes: true, attributeFilter: ["class"] });
  } catch {}
  apply();
  return true;
}

/* ---- the map sign ------------------------------------------------------- */
function mapSign() {
  const mini = document.getElementById("minimap");
  if (!mini || document.getElementById("coloPin")) return !!mini;
  try {
    if (getComputedStyle(mini).position === "static") mini.style.position = "relative";
  } catch {}
  const pin = document.createElement("div");
  pin.id = "coloPin";
  pin.innerHTML = "<b></b>";
  mini.appendChild(pin);
  const tip = document.createElement("div");
  tip.id = "coloTip";
  tip.textContent = "COLOSSEUM";
  mini.appendChild(tip);
  return true;
}

function placePin() {
  const g = w();
  const mini = document.getElementById("minimap");
  const pin = document.getElementById("coloPin");
  const tip = document.getElementById("coloTip");
  if (!g || !mini || !pin || !g.player || !g.player.pos) return;
  let lot = null;
  try {
    lot = typeof g.townLot === "function" ? g.townLot() : null;
  } catch {}
  if (!lot && g.C510 && g.C510.probe) {
    try {
      const pr = g.C510.probe();
      lot = pr.ring ? { x: pr.ring.x, z: pr.ring.z } : null;
    } catch {}
  }
  if (!lot) return;
  const p = g.player.pos;
  const dx = lot.x - p.x;
  const dz = lot.z - p.z;
  const dist = Math.hypot(dx, dz);
  const rad = Math.min(mini.clientWidth, mini.clientHeight) / 2 - 9;
  const ang = Math.atan2(dz, dx);
  pin.style.left = mini.clientWidth / 2 + Math.cos(ang) * rad + "px";
  pin.style.top = mini.clientHeight / 2 + Math.sin(ang) * rad + "px";
  if (tip) {
    tip.style.display = dist < 80 ? "block" : "none";
    tip.textContent = "COLOSSEUM " + Math.round(dist) + " m";
  }
}

/* ---- boot --------------------------------------------------------------- */
let booted = false;
export function boot() {
  if (booted || typeof document === "undefined") return false;
  booted = true;
  style();
  /* the equipment panel is built lazily by the game; ask for it once so the
     button exists before the player looks for it */
  try {
    const g = w();
    if (g && g.w510 && g.w510.equip) setTimeout(() => { try { g.w510.equip(); } catch {} }, 2500);
  } catch {}
  const step = () => {
    try {
      showStack();
      wireButtons();
      mapSign();
      watchPanel();
      placePin();
    } catch {}
  };
  step();
  setInterval(step, 400);
  window.__H511 = {
    boot,
    taps,
    attack,
    skill,
    state: () => {
      const c = document.getElementById("skillCluster");
      const a = document.getElementById("skAttack");
      const panel = document.getElementById("panel");
      const eq = document.getElementById("equipPanel");
      const box = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height) };
      };
      const btn = (el) => {
        if (!el) return null;
        const b = el.getBoundingClientRect();
        return {
          x: Math.round(b.x),
          y: Math.round(b.y),
          w: Math.round(b.width),
          h: Math.round(b.height),
          right: Math.round(b.right),
          bottom: Math.round(b.bottom),
          centre: [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)],
        };
      };
      return {
        viewport: (window.__STAGE517 ? ((m) => ({ w: m.width, h: m.height }))(window.__STAGE517.metrics()) : { w: innerWidth, h: innerHeight }),
        clusterOn: !!c && getComputedStyle(c).display !== "none",
        stack: box(c),
        attack: btn(a),
        skills: [...(c ? c.querySelectorAll(".skBtn") : [])].map((b) => ({
          name: (b.querySelector(".skLab") || {}).textContent || b.textContent.trim().slice(0, 8),
          ...btn(b),
        })),
        stick: box(document.getElementById("stick")),
        panelMenu: panel ? panel.getAttribute("data-menu511") : null,
        panel: box(panel),
        equip: box(eq),
        taps: { ...taps },
      };
    },
  };
  return true;
}

export default { boot };
