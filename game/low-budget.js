/* Build 432 — the budget rules for the LOW-PHONE tier.

   Kept apart from the scene code so it can be tested with made-up frames and
   no GPU. game/low-tier.js owns the drawing; this file owns the decisions.

   The rule, in words:
     - a frame slower than 20 ms is over budget;
     - five seconds over budget and the tier steps in (once the cooldown allows);
     - still over budget seven seconds later, and bloom goes too;
     - twelve seconds of headroom and it steps back out;
     - never two changes inside twenty seconds, and never more than three
       drops in one session, so it cannot flap;
     - a tier chosen by hand is never touched. */

export const BUDGET = {
  brokenMs: 20,
  okMs: 17.5,
  enterMs: 5000,
  leaveMs: 12000,
  cooldownMs: 20000,
  escalateMs: 7000,
  maxEntries: 3,
};

export function newState() {
  return { on: false, stage: 0, changedAt: 0, hot: 0, cool: 0, entries: 0, pinned: false };
}

export function decide(st, ms, dt, b = BUDGET, now = 0) {
  if (!(dt > 0) || !(ms > 0)) return { action: "none", why: "no frame" };
  if (ms > b.brokenMs) {
    st.hot += dt;
    st.cool = 0;
  } else if (ms < b.okMs) {
    st.cool += dt;
    st.hot = 0;
  } else {
    st.hot = Math.max(0, st.hot - dt * 0.5);
    st.cool = Math.max(0, st.cool - dt * 0.5);
  }
  const calm = now - st.changedAt >= b.cooldownMs;
  if (!st.on) {
    if (st.pinned || st.entries >= b.maxEntries || !calm) return { action: "none", why: "waiting" };
    if (st.hot >= b.enterMs) {
      /* a change starts the clock again: the next hold is measured from here,
         not from the long slow spell that caused this one */
      st.hot = 0;
      st.cool = 0;
      return { action: "enter", stage: 1, why: "over budget for " + Math.round(b.enterMs) / 1000 + " s" };
    }
    return { action: "none", why: "headroom" };
  }
  if (st.stage === 1 && st.hot >= b.escalateMs) {
    st.hot = 0;
    st.cool = 0;
    return { action: "stage", stage: 2, why: "still over budget" };
  }
  if (st.pinned) return { action: "none", why: "chosen by hand" };
  /* after the third drop, stay here for the session: a phone that needed it
     three times will need it again, and coming back out only to stutter is
     worse than a soft picture */
  if (st.entries >= b.maxEntries) return { action: "none", why: "the cap is reached: staying put" };
  if (calm && st.cool >= b.leaveMs) return { action: "leave", stage: 0, why: "headroom for " + Math.round(st.cool) / 1000 + " s" };
  return { action: "none", why: "holding" };
}
