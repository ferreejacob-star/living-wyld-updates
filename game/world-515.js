/* Build 515 — the runtime audit. */
import * as audit from "./audit-515.js?v=508";

let started = false;
function up() {
  try { return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null; } catch { return null; }
}
function go() {
  if (started || !up()) return;
  started = true;
  const errs = {};
  try { audit.boot(); } catch (e) { errs.audit = String((e && e.message) || e); }
  window.__W515 = { audit: !!window.__A515, errs };
}
audit.boot();
if (up()) go();
else {
  const iv = setInterval(() => { if (up()) { clearInterval(iv); go(); } }, 400);
  setTimeout(() => clearInterval(iv), 5000);
}
