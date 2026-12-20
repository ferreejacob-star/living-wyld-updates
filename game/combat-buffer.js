/* Buffered combat taps.
   A tap that lands a moment before a cooldown ends used to vanish. This keeps
   one short intent per button and fires it on the first frame the button
   reports ready. It fires through the same pointerdown handler a real finger
   uses, so the action path is the game's own and nothing is duplicated.
   Same buttons, same order, same camera. */

const WINDOW_MS = 180;
const MAX_SLOTS = 8;
const SELECTOR = "#cbAttack, #combatBar [data-skill], #skAttack, #skillCluster [data-ab]";

/* a fixed pool: no object is made on the input path or on a frame */
const pool = [];
for (let i = 0; i < MAX_SLOTS; i++) pool.push({ btn: null, at: 0, live: false });

let raf = 0;
let bound = false;

function el(id) {
  return document.getElementById(id);
}

function containerOn(btn) {
  const bar = btn.closest("#combatBar") || btn.closest("#skillCluster");
  if (bar) return bar.classList.contains("on");
  return true;
}

function playerDown() {
  const hp = el("cbHpFill");
  if (!hp) return false;
  const w = hp.style.width;
  return w === "0%" || w === "0px" || w === "0";
}

/* the game marks a cooling button with a number in .cdNum, so a visible
   positive number is the one signal that matters here */
function ready(btn) {
  if (!btn || !btn.isConnected) return false;
  if (document.hidden) return false;
  if (btn.classList.contains("dim")) return false;
  const num = btn.querySelector(".cdNum");
  if (num && num.style.display !== "none") {
    const left = Number(num.textContent);
    if (isFinite(left) && left > 0.04) return false;
  }
  return true;
}

/* anything that changes the scene, opens a panel, shows a card, or puts the
   keeper down clears every intent */
function sceneOpen() {
  if (document.hidden) return false;
  if (playerDown()) return false;
  const panel = el("panel");
  if (panel && panel.classList.contains("on")) return false;
  if (el("storyCard") || el("chapterCard")) return false;
  const bar = el("combatBar");
  if (bar && !bar.classList.contains("on")) return false;
  return true;
}

function release(entry, fire) {
  const btn = entry.btn;
  entry.btn = null;
  entry.live = false;
  entry.at = 0;
  if (fire && btn) firePress(btn);
}

function firePress(btn) {
  if (!btn || !btn.isConnected || !ready(btn)) return false;
  try {
    const ev = new PointerEvent("pointerdown", {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 1,
      pointerType: "touch",
      isPrimary: true,
    });
    btn.dispatchEvent(ev);
    return true;
  } catch {
    try {
      btn.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true, cancelable: true }));
      return true;
    } catch {
      return false;
    }
  }
}

function clearAll() {
  for (let i = 0; i < MAX_SLOTS; i++) {
    pool[i].btn = null;
    pool[i].live = false;
    pool[i].at = 0;
  }
}

function loop() {
  raf = 0;
  let any = false;
  if (!sceneOpen()) {
    clearAll();
    return;
  }
  const now = performance.now();
  for (let i = 0; i < MAX_SLOTS; i++) {
    const entry = pool[i];
    if (!entry.live) continue;
    if (now - entry.at > WINDOW_MS || !entry.btn || !entry.btn.isConnected) {
      entry.btn = null;
      entry.live = false;
      entry.at = 0;
      continue;
    }
    if (ready(entry.btn)) {
      release(entry, true);
      continue;
    }
    any = true;
  }
  if (any) raf = requestAnimationFrame(loop);
}

function remember(btn) {
  const now = performance.now();
  let free = null;
  for (let i = 0; i < MAX_SLOTS; i++) {
    const entry = pool[i];
    if (entry.live && entry.btn === btn) {
      entry.at = now;
      return;
    }
    if (!entry.live && !free) free = entry;
  }
  if (!free) return;
  free.btn = btn;
  free.at = now;
  free.live = true;
  if (!raf) raf = requestAnimationFrame(loop);
}

function onDown(event) {
  const target = event.target;
  if (!target || typeof target.closest !== "function") return;
  const btn = target.closest(SELECTOR);
  if (!btn) return;
  /* the button is usable: the game takes this press itself, no copy is kept */
  if (ready(btn)) return;
  if (!sceneOpen()) return;
  remember(btn);
}

function bind() {
  if (bound) return;
  bound = true;
  document.addEventListener("pointerdown", onDown, true);
  const cancel = () => clearAll();
  window.addEventListener("pagehide", cancel);
  window.addEventListener("blur", cancel);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) clearAll();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") clearAll();
  }, true);
  window.addEventListener("wyld-region", cancel);
}

bind();

/* a small handle for tests and for the tour, no frame cost when idle */
window.__WYLD_BUFFER = {
  window: WINDOW_MS,
  pending: () => pool.reduce((n, e) => n + (e.live ? 1 : 0), 0),
  clear: clearAll,
  ready,
  sceneOpen,
  firePress,
  remember,
};
