/* Build 514 — the headless sim harness and the ranch pond. */
import * as sim from "./sim-514.js?v=508";
import * as pond from "./pond-514.js?v=508";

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
  if (started || !up()) return;
  started = true;
  for (const [name, mod] of [["sim", sim], ["pond", pond]]) {
    try {
      if (mod && typeof mod.boot === "function") mod.boot();
    } catch (e) {
      errs[name] = String((e && e.message) || e);
    }
  }
  window.__W514 = { sim: !!window.__SIM, pond: !!window.__P514, errs };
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
