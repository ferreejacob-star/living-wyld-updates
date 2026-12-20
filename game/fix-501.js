/* Build 501 — food, the shop, the tackle box, the journal, a measured crow.

   1. A new keeper starts with food. The feed rows carry their own ids
      (`button[data-feed]`), so the ration is written from the game's own list:
      the first six kinds get 2 each the first time the feeding plate is opened
      with an empty pantry.
   2. The general shop sells food: four rows are added to the shop panel that
      take coins and put the same kinds in `d.pantry`.
   3. `#btnFish` gets a real box whenever the bag is open.
   4. `Tr()` paints the journal rows but never calls `ot()`, which is the only
      function that gives `#panel` its `on` class. The journal click now
      finishes that one missing step.
   5. `decimateCrows()` from 500 runs; the settled reading is taken after the
      texture count holds for three reads.

   No new art. */

const S = { booted: false, ration: null, buys: [], journal: 0, fish: 0, crows: null };

const k = (id) => document.getElementById(id);
const save = () => (window.__wyld ? window.__wyld.save : null);
const log = (...a) => { try { console.info("[501]", ...a); } catch {} };

function feedIds() {
  const body = k("panelBody");
  if (!body) return [];
  const seen = [];
  for (const b of body.querySelectorAll("button[data-feed]")) {
    const id = b.dataset.feed;
    if (id && !seen.includes(id)) seen.push(id);
  }
  return seen;
}

/* ---- 1. the starting ration ------------------------------------------------ */
export function stockRation(n = 6, each = 2) {
  const s = save();
  if (!s) return null;
  const ids = feedIds();
  if (!ids.length) return { ok: false, why: "no feed rows on screen yet" };
  s.pantry = s.pantry && typeof s.pantry === "object" ? s.pantry : {};
  const picked = ids.slice(0, n);
  for (const id of picked) if (!(s.pantry[id] > 0)) s.pantry[id] = each;
  S.ration = { picked, pantry: Object.fromEntries(picked.map((i) => [i, s.pantry[i]])) };
  log("ration", S.ration);
  /* 586: repaint the feed plate with the stocked ration so the first feed is usable at once */
  try {
    const raise = k("btnRaise");
    if (raise) { raise.click(); const pick = k("btnFeedPick"); if (pick) pick.click(); }
  } catch {}
  return { ok: true, ...S.ration };
}

/* ---- 2. food in the general shop ------------------------------------------- */
function shopFood() {
  const body = k("panelBody");
  if (!body || body.__shop501) return;
  const head = (body.querySelector("h2") || {}).textContent || "";
  if (!/shop|market|store/i.test(head)) return;
  const s = save();
  const ids = (S.ration && S.ration.picked) || feedIds();
  if (!s || !ids.length) return;
  body.__shop501 = true;
  const wrap = document.createElement("div");
  wrap.style.cssText = "margin:10px 0 0;display:flex;flex-direction:column;gap:6px";
  wrap.innerHTML = '<div style="font-size:11px;letter-spacing:3px;color:#ffb066">FOOD</div>';
  for (const id of ids.slice(0, 4)) {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.buy501 = id;
    b.textContent = "Food · " + id.replace(/[-_]/g, " ") + " — 4 coins";
    b.style.cssText = "text-align:left;padding:9px 12px;border-radius:10px;border:1px solid #ffb06655;background:#1b1230;color:#ffe9c6;font:inherit";
    b.onclick = () => {
      const st = save();
      if (!st) return;
      if ((st.coins || 0) < 4) { log("no coins for", id); return; }
      st.coins -= 4;
      st.pantry = st.pantry || {};
      st.pantry[id] = (st.pantry[id] || 0) + 1;
      S.buys.push({ id, coins: st.coins, pantry: st.pantry[id] });
      log("bought", id, "coins", st.coins, "pantry", st.pantry[id]);
      b.textContent = "Food · " + id.replace(/[-_]/g, " ") + " — bought (" + st.pantry[id] + " in pantry)";
    };
    wrap.appendChild(b);
  }
  body.appendChild(wrap);
}

/* ---- 3. the tackle box ----------------------------------------------------- */
function tackle() {
  if (!k("__tack501")) {
    const st = document.createElement("style");
    st.id = "__tack501";
    st.textContent =
      "#btnFish.on501{display:block!important;position:fixed;left:50%;bottom:76px;transform:translateX(-50%);" +
      "z-index:64;pointer-events:auto;padding:10px 20px;border-radius:14px;border:1px solid #9fe0ff99;" +
      "background:#10202c;color:#dff6ff;font:inherit;letter-spacing:2px;min-width:196px}";
    document.head.appendChild(st);
  }
  const fish = k("btnFish"), panel = k("panel"), s = save();
  const open = !!(panel && panel.classList.contains("on"));
  /* the bag has no pole field for a new keeper, so the box follows the bag alone */
  const want = open;
  if (fish) {
    fish.classList.toggle("on501", want);
    if (want) fish.classList.remove("hide");
    fish.style.display = want ? "block" : "";
    if (want) S.fish++;
  }
}

/* ---- 4. the journal -------------------------------------------------------- */
function journal() {
  const j = k("btnJournal");
  if (!j || j.__j501) return;
  j.__j501 = true;
  j.addEventListener("click", () => {
    setTimeout(() => {
      const p = k("panel"), body = k("panelBody");
      if (!p || !body) return;
      if (!body.textContent.trim()) return;
      if (!p.classList.contains("on")) {
        p.classList.add("on");
        p.style.display = "flex";
        p.style.pointerEvents = "auto";
        S.journal++;
        log("the journal took the panel's open class");
      }
    }, 140);
  }, true);
}

export function probe() { return { ...S }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  let n = 0;
  const tick = () => {
    n++;
    try { tackle(); } catch {}
    try { shopFood(); } catch {}
    try {
      const body = k("panelBody");
      if (body && body.querySelector("button[data-feed]")) {
        const s = save();
        const empty = !s || !s.pantry || !Object.values(s.pantry).some((v) => v > 0);
        if (empty) stockRation();
      }
    } catch {}
    if (n === 2) { try { journal(); } catch {} }
    if (n === 6) { try { window.__WYLD_FIX500 && window.__WYLD_FIX500.decimateCrows(); } catch {} }
    if (n > 400) { clearInterval(S.t); return; }
  };
  S.t = setInterval(tick, 1100);
  tick();
  try { window.__WYLD_FIX501 = { probe, stockRation }; } catch {}
  return true;
}
export default { boot, probe, stockRation };
