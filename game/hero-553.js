/* Build 553 — the hero screen's egg grid, and a fresh keeper handle.

   The egg buttons measured 0x0 because a rule hides the grid everywhere:
     #eggs, #title #eggHint, #title #nameRow, #title #nameClass { display:none !important }
   The hero screen still builds its eggs into #eggs, so the grid is brought back
   on that screen only. Nothing else about the title changes.

   The keeper's group is also re-read after a transition (window.__KEEPER_GROUP is
   set once, when the keeper is built, and can go stale).
*/
const CSS = `
  #hero.on #eggs { display: flex !important; }
  #hero.on #eggHint { display: block !important; }
`;

const S = { eggsShown: 0, boxes: [], keeper: null, keeperAt: null };

function inject() {
  if (document.getElementById("hero553Css")) return;
  const st = document.createElement("style");
  st.id = "hero553Css";
  st.textContent = CSS;
  document.head.appendChild(st);
}

/* the keeper group, read fresh every time */
export function keeper() {
  const g = window.__KEEPER_GROUP;
  if (g && g.isObject3D) { S.keeper = "window.__KEEPER_GROUP"; return g; }
  return null;
}

function measure() {
  const eggs = [...document.querySelectorAll("#hero .egg")];
  S.eggsShown = eggs.length;
  S.boxes = eggs.slice(0, 4).map((e) => {
    const r = e.getBoundingClientRect();
    const pr = e.parentElement ? e.parentElement.getBoundingClientRect() : null;
    return {
      k: e.dataset.k || null,
      box: [Math.round(r.width), Math.round(r.height)],
      parent: e.parentElement ? e.parentElement.id || e.parentElement.className : null,
      parentBox: pr ? [Math.round(pr.width), Math.round(pr.height)] : null,
    };
  });
  const g = keeper();
  S.keeperAt = g ? [+g.position.x.toFixed(2), +g.position.y.toFixed(2), +g.position.z.toFixed(2)] : null;
  return S;
}

let timer = 0;
function start() {
  inject();
  window.__HERO553 = S;
  window.__HERO553_MEASURE = measure;
  window.__HERO553_KEEPER = keeper;
  timer = setInterval(() => { try { if (document.getElementById("hero")?.classList.contains("on")) measure(); } catch {} }, 700);
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
else start();
window.__HERO553 = S;
export default { S, measure, keeper };
