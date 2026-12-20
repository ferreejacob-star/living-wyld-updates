/* Build 499 — the care buttons, the tackle button, the journal panel, the boot buffer.

   What the probes found (build 498 and 499):
   - `#btnRaise` and `#btnStudy` carry class `ghost off` and `display:none`: they are
     entries of a hidden action list (`btnDex btnJournal btnRaise btnStudy btnFuse …`),
     so a player never sees them and a click can never land on them.
   - `#btnFish` is `class="hide"` with a 0×0 box; `elementFromPoint` at its centre
     returns the CANVAS. Nothing is over it: the button itself has no size.
   - `#panelBody` gets the journal text but `#panel` never takes its `on` class.

   The fix keeps every handler as it is and gives the four buttons a real box. */

const S = { booted: false, path: "care" };

function careOn() {
  try {
    const s = window.__wyld && window.__wyld.save;
    const kin = !!(window.__WYLD_FRAME496 && window.__WYLD_FRAME496.probe2().roster > 0);
    return !!(s && kin);
  } catch { return false; }
}

/* 1. the care buttons: shown while a kin walks with you */
function showCare() {
  const st = document.getElementById("__care499");
  if (!st) {
    const d = document.createElement("style");
    d.id = "__care499";
    d.textContent =
      "#btnRaise.on499,#btnStudy.on499{display:inline-block!important;position:fixed;bottom:118px;" +
      "z-index:46;pointer-events:auto;opacity:1!important;padding:9px 14px;border-radius:12px;" +
      "border:1px solid #ffb06688;background:#1b1230;color:#ffe9c6;font:inherit;letter-spacing:1.5px}" +
      "#btnRaise.on499{left:calc(50% - 132px)}#btnStudy.on499{left:calc(50% + 8px)}" +
      "#btnFish.on499{display:block!important;position:fixed;left:50%;bottom:74px;transform:translateX(-50%);" +
      "z-index:60;pointer-events:auto;padding:10px 18px;border-radius:14px;border:1px solid #9fe0ff88;" +
      "background:#10202c;color:#dff6ff;font:inherit;letter-spacing:2px;min-width:180px}";
    document.head.appendChild(d);
  }
  const on = careOn();
  for (const id of ["btnRaise", "btnStudy"]) {
    const b = document.getElementById(id);
    if (!b) continue;
    /* the buttons live inside a container with display:none, so a box of 0x0
       follows them wherever they go. Move them to the body: the onclick rides along. */
    if (b.parentElement && b.parentElement !== document.body) {
      try { document.body.appendChild(b); console.info("[499] " + id + " moved to the body"); } catch {}
    }
    b.classList.toggle("on499", on);
    if (on) b.classList.remove("off");
  }
  /* 2. the tackle button: only while the bag is open, above the panel */
  const fish = document.getElementById("btnFish");
  const panel = document.getElementById("panel");
  const s = window.__wyld && window.__wyld.save;
  const wantFish = !!(fish && panel && panel.classList.contains("on") && s && (s.pole || (s.baits && Object.keys(s.baits).length)));
  if (fish) fish.classList.toggle("on499", wantFish);
  if (fish) fish.textContent = wantFish ? "TACKLE" : fish.textContent;
}

/* 3. the journal: the panel takes its own open class */
function watchPanel() {
  const body = document.getElementById("panelBody");
  const panel = document.getElementById("panel");
  if (!body || !panel || body.__w499) return;
  body.__w499 = true;
  const check = () => {
    const h = body.querySelector("h2");
    if (h && h.textContent.trim() && !panel.classList.contains("on")) {
      panel.classList.add("on");
      panel.style.display = "flex";
      panel.style.pointerEvents = "auto";
      console.info("[499] the panel took its open class for:", h.textContent.trim().slice(0, 24));
    }
  };
  try { new MutationObserver(check).observe(body, { childList: true, subtree: true }); } catch {}
  check();
}

/* 4. the buffer at boot: the canvas box × pixel ratio, before the first resize */
function sizeAtBoot() {
  try {
    const r = window.__WYLD_RENDERER && window.__WYLD_RENDERER();
    const c = r && r.domElement;
    if (!r || !c) return null;
    const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight;
    if (c.width !== Math.round(w * (r.getPixelRatio() || 1))) {
      r.setSize(w, h, false);
      console.info("[499] boot buffer set to", r.domElement.width + "×" + r.domElement.height);
    }
    return { buffer: [r.domElement.width, r.domElement.height], css: [w, h], ratio: r.getPixelRatio() };
  } catch { return null; }
}

export function probe() { return { ...S, care: careOn(), boot: S.bootSize || null }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  let n = 0;
  const tick = () => {
    n++;
    try { showCare(); } catch {}
    if (n === 2) { try { S.bootSize = sizeAtBoot(); } catch {} }
    if (n === 3) { try { watchPanel(); } catch {} }
    if (n > 240) { clearInterval(S.t); return; }
  };
  S.t = setInterval(tick, 1200);
  tick();
  try { window.__WYLD_FIX499 = { probe, showCare, sizeAtBoot, watchPanel }; } catch {}
  return true;
}
export default { boot, probe };
