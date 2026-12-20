/* Build 433 — the day clock.

   One full day is 24 real minutes, so one real minute is one game hour. The
   game already advances its own clock (`be.t`) and derives the sun, the fog,
   the sky, the lantern and the night amount from it, so this file does not
   draw anything. It only says how fast that clock may run:

     dayDt(dt) -> dt, clamped to 0.05 s and multiplied by the chosen rate

   game.js calls it on the one frame loop, right where the clock is advanced:

     td(window.__WYLD_DAYDT ? window.__WYLD_DAYDT(o) : o)

   The day length itself is the game's own `Of` constant, now 1440 s (it was
   600 s, which made a 10-minute day). A hidden tab keeps its frame delta
   clamped, so it cannot jump the day when it comes back.

   The in-game hour was already saved: every save record carries
   `world.skyT = be.t`, and load puts it back. This file writes a second,
   small copy on pagehide, and reads it only when a run has no `world` block.

   Pause and speed are three buttons in the menu, next to the graphics ones.
   `?day=pause`, `?day=0`, `?day=2` or `?day=4` set the rate at boot. */

const DAY_SECONDS = 1440; /* 24 real minutes */
const MAX_STEP = 0.05; /* the same clamp build 431 put on the frame delta */
const RATES = [0, 1, 2, 4];
const HOUR_KEY = "wyld.hour";

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

let rate = 1;
let row = null;
let label = null;
let buttons = [];
let saved = 0;

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

/* the only thing the frame loop asks for */
export function dayDt(dt) {
  const d = Number(dt);
  if (!(d > 0)) return 0;
  return Math.min(d, MAX_STEP) * rate;
}

export function getRate() {
  return rate;
}

export function setRate(next) {
  const n = Number(next);
  rate = RATES.indexOf(n) >= 0 ? n : 1;
  paint();
  return rate;
}

/* the hour, from the game's own clock */
export function hour() {
  const a = api();
  try {
    const c = a && typeof a.skyClock === "function" ? a.skyClock() : null;
    if (c && isFinite(c.t)) return Math.min(0.999999, Math.max(0, c.t));
  } catch {}
  return null;
}

export function clockText() {
  const t = hour();
  if (t == null) return "—";
  const h24 = (t * 24 + 6) % 24;
  const h = Math.floor(h24);
  const m = Math.floor((h24 - h) * 60);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return h12 + ":" + String(m).padStart(2, "0") + (h >= 12 ? " PM" : " AM");
}

function saveHour() {
  const t = hour();
  if (t == null) return;
  try {
    localStorage.setItem(HOUR_KEY, t.toFixed(6));
  } catch {}
}

/* only for a run that has no world block: the save itself is what carries the
   hour, and this must never overwrite it */
function rescueHour() {
  const a = api();
  if (!a) return;
  try {
    if (a.save && a.save.world && typeof a.save.world.skyT === "number") return;
    const raw = localStorage.getItem(HOUR_KEY);
    const v = raw === null ? NaN : parseFloat(raw);
    if (Number.isFinite(v) && v >= 0 && v < 1 && typeof a.setTime === "function") a.setTime(v);
  } catch {}
}

function paint() {
  if (!label) return;
  label.textContent = "DAY " + clockText() + " · " + (rate === 0 ? "PAUSED" : rate + "×");
  for (const b of buttons) {
    const on = Number(b.dataset.rate) === rate;
    b.style.borderColor = on ? "#ffb06699" : "#ffffff22";
    b.style.color = on ? "#ffe6c4" : "#cfc3b4";
    b.setAttribute("aria-pressed", on ? "true" : "false");
  }
}

function mount() {
  if (typeof document === "undefined" || document.getElementById("dayClockRow")) return;
  const card = document.querySelector("#menuPanel .mpCard") || document.getElementById("resBar");
  if (!card) return;
  row = document.createElement("div");
  row.id = "dayClockRow";
  row.setAttribute(
    "style",
    "display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:6px;font:600 10px/1.4 Verdana,sans-serif;letter-spacing:.08em;color:#cfc3b4",
  );
  label = document.createElement("span");
  label.id = "dayClockText";
  label.style.flex = "1 1 auto";
  row.appendChild(label);
  buttons = [];
  const make = (r, text, title) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ghost";
    b.dataset.rate = String(r);
    b.textContent = text;
    b.title = title;
    b.style.padding = "4px 8px";
    b.style.minHeight = "0";
    b.onclick = () => setRate(r);
    row.appendChild(b);
    buttons.push(b);
  };
  make(0, "II", "Stop the day clock");
  make(1, "1×", "One real minute is one game hour");
  make(2, "2×", "The day runs twice as fast");
  make(4, "4×", "The day runs four times as fast");
  card.appendChild(row);
  paint();
}

let booted = false;
let timer = 0;

export function boot() {
  if (booted || typeof window === "undefined" || typeof document === "undefined") return false;
  booted = true;

  const want = String(q.get("day") || "").toLowerCase();
  if (want === "pause" || want === "0") rate = 0;
  else if (want === "2" || want === "4") rate = Number(want);

  const add = () => {
    mount();
    paint();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add, { once: true });
  else add();

  /* the menu is markup, but the row is cheap to add late too */
  const poll = setInterval(() => {
    try {
      mount();
      if (document.getElementById("dayClockRow")) clearInterval(poll);
    } catch {}
  }, 1000);
  setTimeout(() => clearInterval(poll), 60000);

  timer = setInterval(() => {
    try {
      if (document.hidden) return;
      paint();
    } catch {}
  }, 2000);

  try {
    window.addEventListener("pagehide", saveHour);
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) saveHour();
    });
    window.__WYLD_DAY = {
      rate: () => rate,
      set: setRate,
      hour,
      text: clockText,
      daySeconds: DAY_SECONDS,
      step: dayDt,
      save: saveHour,
    };
  } catch {}

  setTimeout(() => {
    try {
      rescueHour();
    } catch {}
  }, 8000);
  return true;
}

export default { boot, dayDt, getRate, setRate, hour, clockText };
