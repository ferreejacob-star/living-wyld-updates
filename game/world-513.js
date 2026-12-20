/* Build 513 — the fixes, the shuffled dungeon, the meadow, and the chalkboard,
   booted once the bridge is up. Each module is independent and may fail alone. */
import * as fixes from "./fixes-513.js?v=508";
import * as dungeon from "./dungeon-513.js?v=508";
import * as meadow from "./meadow-513.js?v=508";
import * as chalk from "./chalk-513.js?v=508";

let started = false;
const errs = {};

function up() {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
}

function go() {
  if (started) return;
  if (!up()) return;
  started = true;
  for (const [name, mod] of [["fixes", fixes], ["dungeon", dungeon], ["meadow", meadow], ["chalk", chalk]]) {
    try {
      if (mod && typeof mod.boot === "function") mod.boot();
    } catch (e) {
      errs[name] = String((e && e.message) || e);
    }
  }
  window.__W513 = { fixes: !!window.__F513, dungeon: !!window.__D513, meadow: !!window.__M513, chalk: !!window.__C513, errs };
}

if (up()) go();
else {
  const iv = setInterval(() => {
    if (up()) {
      clearInterval(iv);
      go();
    }
  }, 400);
  setTimeout(() => clearInterval(iv), 4000);
}
