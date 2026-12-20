/* Build 512 — the fixes and the two systems, booted once the bridge is up. */
import * as fixes from "./fixes-512.js?v=508";
import * as ranch from "./ranch-512.js?v=508";

let started = false;

function up() {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
}

function go() {
  if (started) return;
  const w = up();
  if (!w) return;
  started = true;
  try {
    fixes.boot();
  } catch (e) {
    window.__W512_ERR = "fixes: " + (e && e.message);
  }
  try {
    ranch.boot();
  } catch (e) {
    window.__W512_ERR = "ranch: " + (e && e.message);
  }
  window.__W512 = { fixes: true, ranch: true, err: window.__W512_ERR || null };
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
