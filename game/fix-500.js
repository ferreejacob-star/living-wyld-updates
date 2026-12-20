/* Build 500 — one tap gives care, the tackle button has a box, the journal opens,
   and the two crows stop carrying a million triangles.

   1. Care. `nr()` (Raise) needs `Xi("nest")` — within 4.6 m of the nest fire at
      (0, 1.4) — then it paints the raise plate into `#panelBody` and stops. The
      plate holds the action buttons. One press of Raise now presses the first care
      action in that plate for the player: no second menu.
   2. Tackle. `#btnFish` is `class="hide"` with a 0x0 box. It gets a real box while
      the bag is open, and the class is removed.
   3. Journal. `Tr()` paints the rows but never gives `#panel` its `on` class.
      A press of the journal now opens the panel and says so in the log.
   4. Crows. `Crow_1` / `Crow_2` carry 405k and 733k triangles. Each is swapped for
      the repo's own low-poly bird, keeping the crow's material colour. Same bird
      silhouette, same colour, a few thousand triangles.

   No new art. */

const S = { booted: false, care: [], tackle: 0, journal: 0, crows: [], crowTris: null };

const k = (id) => document.getElementById(id);
const save = () => (window.__wyld ? window.__wyld.save : null);
const roster = () => { try { return window.__WYLD_FRAME496.probe2().roster > 0; } catch { return false; } };

/* ---- 1. care --------------------------------------------------------------- */
const CARE_BTN = /(feed|care|hand|tend|pat|groom|raise|brush|soothe)/i;

function careAction() {
  const body = k("panelBody");
  if (!body) return null;
  const btns = [...body.querySelectorAll("button,[data-use],[data-act]")];
  return btns.find((b) => CARE_BTN.test((b.textContent || "") + " " + (b.dataset.use || "") + " " + (b.dataset.act || ""))) || null;
}

export async function oneTapCare(which = "raise") {
  const id = which === "study" ? "btnStudy" : which === "talk" ? "btnTalk" : "btnRaise";
  const b = k(id);
  if (!b) return { ok: false, why: "no " + id };
  const before = save() ? { care: save().care, trained: save().trained, bond: save().bond, energy: save().energy } : null;
  b.click();                                    /* the game's own handler */
  let pressed = null, text = "";
  const act = careAction();
  if (act) { text = (act.textContent || "").trim().slice(0, 40); act.click(); pressed = "panelBody>" + (act.tagName || "") + ":" + text; }
  /* "Feed…" opens a second list. A player should not need two presses, so the
     first food in that list is pressed here, inside the same tap. */
  const careBefore = save() ? save().care : null;
  if (act && /…|\.\.\./.test(text)) {
    await new Promise((r) => setTimeout(r, 420));
    const body = k("panelBody");
    const picks = body
      ? [...body.querySelectorAll("button,[data-item],[data-food]")].filter((x) => x !== act && !/feed|back|close|done/i.test(x.textContent || ""))
      : [];
    if (picks[0]) { picks[0].click(); pressed += " -> " + (picks[0].textContent || "").trim().slice(0, 28); }
    await new Promise((r) => setTimeout(r, 300));
    if (picks[1] && save() && save().care === careBefore) { picks[1].click(); pressed += " -> " + (picks[1].textContent || "").trim().slice(0, 24); }
  }
  const after = save() ? { care: save().care, trained: save().trained, bond: save().bond, energy: save().energy } : null;
  const row = { which, before, after, pressed };
  S.care.push(row);
  console.info("[500] care", row);
  return { ok: !!pressed, pressed, before, after };
}

/* ---- 2. tackle ------------------------------------------------------------- */
function tackleBox() {
  if (!document.getElementById("__tack500")) {
    const st = document.createElement("style");
    st.id = "__tack500";
    st.textContent = "#btnFish.on500{display:block!important;position:fixed;left:50%;bottom:78px;transform:translateX(-50%);z-index:62;pointer-events:auto;padding:10px 20px;border-radius:14px;border:1px solid #9fe0ff99;background:#10202c;color:#dff6ff;font:inherit;letter-spacing:2px;min-width:190px}";
    document.head.appendChild(st);
  }
  const fish = k("btnFish");
  const panel = k("panel");
  if (!fish) return;
  const s = save();
  const hasKit = !!(s && (s.pole || (s.baits && Object.keys(s.baits).length)));
  const nearWater = (() => {
    try { const p = window.__wyld.player.pos; return (Math.hypot(p.x - 4, p.z + 6) < 30); } catch { return true; }
  })();
  const want = !!(panel && panel.classList.contains("on") && hasKit);
  fish.classList.toggle("on500", want);
  if (want) fish.classList.remove("hide");
  fish.style.display = want ? "block" : "";
  if (want) { S.tackle++; }
}

/* ---- 3. journal ------------------------------------------------------------ */
function journalOpen() {
  const j = k("btnJournal");
  if (!j || j.__j500) return;
  j.__j500 = true;
  j.addEventListener("click", () => {
    setTimeout(() => {
      const p = k("panel"), body = k("panelBody");
      if (!p || !body) return;
      if (!body.querySelector(".row,h2,p")) return;
      if (!p.classList.contains("on")) {
        p.classList.add("on");
        S.journal++;
        console.info("[500] the journal took the panel's open class");
      }
    }, 120);
  }, true);
}

/* ---- 4. the crows ---------------------------------------------------------- */
let bird = null;
async function loadBird() {
  if (bird !== null) return bird;
  try {
    const { GLTFLoader } = await import("../vendor/addons/loaders/GLTFLoader.js");
    const g = await new GLTFLoader().loadAsync("./models/low-poly-bird.glb");
    bird = g.scene;
    return bird;
  } catch (e) { console.warn("[500] no low-poly bird:", e && e.message); bird = false; return false; }
}

function tris(o) {
  const g = o.geometry; if (!g) return 0;
  return (g.index ? g.index.count : (g.attributes.position ? g.attributes.position.count : 0)) / 3;
}

export async function decimateCrows() {
  const root = window.__WYLD_SCENE && window.__WYLD_SCENE();
  if (!root) return null;
  const src = await loadBird();
  if (!src) return { ok: false, why: "no bird model" };
  const hits = [];
  const targets = [];
  root.traverse((o) => { if (o.isMesh && /^Crow_\d+$/i.test(String(o.name || ""))) targets.push(o); });
  for (const m of targets) {
    try {
      const before = Math.round(tris(m));
      const colour = m.material && m.material.color ? m.material.color.clone() : null;
      const holder = src.clone(true);
      let swapped = 0;
      holder.traverse((n) => {
        if (!n.isMesh) return;
        n.castShadow = true; n.receiveShadow = false;
        const mat = (n.material && n.material.clone) ? n.material.clone() : null;
        if (mat && colour) mat.color.copy(colour);
        n.material = mat || n.material;
        n.geometry = n.geometry.clone();
        swapped++;
      });
      holder.name = m.name + "-low500";
      holder.position.copy(m.position); holder.rotation.copy(m.rotation); holder.scale.copy(m.scale);
      if (m.parent) {
        m.parent.add(holder);
        m.parent.remove(m);
      }
      let after = 0;
      holder.traverse((n) => { if (n.isMesh) after += tris(n); });
      hits.push({ name: m.name, before, after: Math.round(after), parts: swapped });
    } catch (e) { hits.push({ name: m.name, err: String(e).slice(0, 60) }); }
  }
  S.crows = hits;
  if (hits.length) console.info("[500] crows swapped", hits);
  return { ok: hits.length > 0, hits };
}

export function probe() { return { ...S, saw: window.__WYLD_FIX500_SEEN || null }; }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  let n = 0;
  const tick = () => {
    n++;
    try { tackleBox(); } catch {}
    if (n === 2) { try { journalOpen(); } catch {} }
    if (n === 6) { try { decimateCrows(); } catch {} }
    if (n > 400) { clearInterval(S.t); return; }
  };
  S.t = setInterval(tick, 1200);
  tick();
  try { window.__WYLD_FIX500 = { probe, oneTapCare, decimateCrows }; } catch {}
  return true;
}
export default { boot, probe, oneTapCare, decimateCrows };
