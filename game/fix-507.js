/* Build 507 — random, type-locked evolution, and one handle the test run can rely on.

   A kin's type never changes. Each type has three forms. The roll is weighted by the raise
   history (foods it liked, battles won, the region it grew up in, day or night), but every form
   keeps a real chance. The form is not shown before it lands: the toast reads "EVOLVING…", then
   the reveal. `window.__W507` exposes the roll and the reads the run needs, so a run no longer
   depends on any other module having loaded. */

const S = { booted: false, rolls: [] };
const k = (id) => document.getElementById(id);
const SAVE = () => (window.__wyld ? window.__wyld.save : null);
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/* one palette, taken from the game's own colours (site/style.css) */
const PAL = {
  fire:  { a: 0xd9772f, b: 0xf2b25c, c: 0x6b2f17 },
  frost: { a: 0x8fd6e8, b: 0xd8f2fb, c: 0x2d5b7a },
  tide:  { a: 0x3f7fb5, b: 0x8fc9e0, c: 0x1d3f5c },
  moss:  { a: 0x5d8a4a, b: 0x9dc47a, c: 0x2c3f22 },
  dusk:  { a: 0x6a4f8a, b: 0xa88fc0, c: 0x2b2338 },
};

/* three forms per type; `model` is an existing kin model, so no new art */
const FORMS = {
  fire: [
    { id: "f-cinder",  name: "Cinderling", lean: "wins",  model: "ember-imp",    hue: PAL.fire },
    { id: "f-ember",   name: "Emberdrake", lean: "care",  model: "ember-drake",  hue: PAL.fire },
    { id: "f-ash",     name: "Ashbear",    lean: "trained", model: "ember-bear",  hue: PAL.fire },
  ],
  frost: [
    { id: "r-rime",    name: "Rimekin",    lean: "trained", model: "frost-djinn",   hue: PAL.frost },
    { id: "r-glacier", name: "Glacierox",  lean: "wins",    model: "frost-sabertooth", hue: PAL.frost },
    { id: "r-flurry",  name: "Flurrymoth", lean: "joy",     model: "aurora-moth",   hue: PAL.frost },
  ],
  tide: [
    { id: "t-brine",   name: "Brinehound", lean: "wins",    model: "tide-wolf",    hue: PAL.tide },
    { id: "t-lantern", name: "Lanternfin", lean: "joy",     model: "tide-crane",   hue: PAL.tide },
    { id: "t-deep",    name: "Deepstag",   lean: "care",    model: "tide-stag",    hue: PAL.tide },
  ],
  moss: [
    { id: "m-thorn",   name: "Thornguard", lean: "trained", model: "thorn-sprite", hue: PAL.moss },
    { id: "m-grove",   name: "Grovewarden", lean: "care",   model: "grove-golem",  hue: PAL.moss },
    { id: "m-dawn",    name: "Dawnling",   lean: "joy",     model: "dawn-wolf",    hue: PAL.moss },
  ],
  dusk: [
    { id: "d-umbra",   name: "Umbrawisp",  lean: "joy",     model: "umbral-fox",   hue: PAL.dusk },
    { id: "d-gloom",   name: "Gloomcoil",  lean: "wins",    model: "gloom-serpent", hue: PAL.dusk },
    { id: "d-mist",    name: "Mistherd",   lean: "bond",    model: "mist-hound",   hue: PAL.dusk },
  ],
};

const TYPE_WORDS = {
  fire: /ember|ash|cinder|flame|burn|volcan/i,
  frost: /frost|rime|ice|snow|glacier|alpine/i,
  tide: /tide|sea|brine|wave|river|lake|fish|shore/i,
  moss: /moss|grove|thorn|leaf|forest|fen|herb/i,
  dusk: /dusk|gloom|umbra|mist|shadow|night|cave|serpent/i,
};

export function typeOf(species) {
  const s = String(species || "");
  for (const t of Object.keys(TYPE_WORDS)) if (TYPE_WORDS[t].test(s)) return t;
  return "moss";
}

/* the region the kin grew up in, from the world's own zone id */
function regionType() {
  try {
    const z = window.__wyld && window.__wyld.zone;
    const id = String((z && (z.id || z.kind)) || "");
    for (const t of Object.keys(TYPE_WORDS)) if (TYPE_WORDS[t].test(id)) return t;
  } catch {}
  return null;
}

export function weightsFor(forms, hist) {
  const night = !!hist.night;
  const wins = hist.wins || 0;
  const cared = hist.care || 0;
  const liked = hist.liked || [];
  const region = hist.region || regionType();
  return forms.map((f) => {
    let w = 1.0;                                   // every form keeps a real chance
    if (f.lean === "wins" && wins >= 4) w += 1.2;
    if (f.lean === "care" && cared >= 10) w += 1.0;
    if (f.lean === "trained" && (hist.trained || 0) >= 3) w += 1.0;
    if (f.lean === "joy" && (hist.joy || 0) >= 60) w += 0.8;
    if (f.lean === "bond" && (hist.bond || 0) >= 60) w += 0.8;
    if (liked.some((x) => TYPE_WORDS[typeOf(f.id)] && new RegExp(x, "i").test(f.name))) w += 0.6;
    if (region === typeOf(f.id)) w += 0.8;
    if (night && /wisp|gloom|mist|moth|lantern/i.test(f.name)) w += 0.8;
    if (!night && /dawn|grove|ember|flame/i.test(f.name)) w += 0.8;
    return Math.round(w * 1000) / 1000;
  });
}

export function pick(forms, w) {
  const total = w.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < forms.length; i++) { r -= w[i]; if (r <= 0) return i; }
  return forms.length - 1;
}

function toast(text) {
  try {
    const el = k("toast") || k("hint") || k("banner");
    if (el) { el.textContent = text; el.classList.add("on"); setTimeout(() => el.classList.remove("on"), 2600); return true; }
    const d = document.createElement("div");
    d.textContent = text;
    d.style.cssText = "position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:9999;background:#1d1a22;color:#f6e7c7;padding:10px 16px;border-radius:10px;font:600 15px system-ui";
    document.body.appendChild(d); setTimeout(() => d.remove(), 2600);
    return true;
  } catch { return false; }
}

/* the roll: hidden, then revealed */
export function evolve(opts = {}) {
  const s = SAVE(); if (!s) return null;
  const type = opts.type || typeOf(s.species || s.name);
  const forms = FORMS[type];
  const hist = {
    wins: opts.wins != null ? opts.wins : (s.wins || 0),
    care: opts.care != null ? opts.care : (s.care || 0),
    joy: opts.joy != null ? opts.joy : (s.joy || 0),
    bond: opts.bond != null ? opts.bond : (s.bond || 0),
    trained: opts.trained != null ? opts.trained : (s.trained || 0),
    night: opts.night != null ? opts.night : !!(window.__wyld && window.__wyld.night),
    liked: opts.liked || [],
    region: opts.region || null,
  };
  const w = weightsFor(forms, hist);
  const i = pick(forms, w);
  const got = forms[i];
  const row = { day: (s.days != null ? s.days : s.day), type, pool: forms.map((f) => f.name), weights: w, picked: got.name, id: got.id, hist };
  s.evolving = true;
  toast("EVOLVING…");
  log(row, "reveal in 2.5 s");
  setTimeout(() => {
    s.evoForm = got.id; s.evoName = got.name; s.evoLean = got.lean; s.evoType = type;
    s.evolving = false;
    toast("BECAME " + got.name.toUpperCase());
  }, 2500);
  S.rolls.push(row);
  return row;
}

/* reads the live page, so the run never depends on another module */
export function read() {
  const s = SAVE(); if (!s) return { err: "no save" };
  const card = (() => { try { return window.__WYLD_LIFE ? window.__WYLD_LIFE.card() : null; } catch { return null; } })();
  return { day: (s.days != null ? s.days : s.day), stage: (() => { try { return window.__WYLD_LIFE.stageLabel(); } catch { return null; } })(),
    cardScore: card == null ? null : +Number(card).toFixed(3), care: s.care, wins: s.wins, bond: s.bond,
    joy: s.joy, disc: s.disc, trained: s.trained, belly: s.belly, energy: s.energy,
    lifeGod: s.lifeGod == null ? null : s.lifeGod, evo: s.evoForm || null, evoName: s.evoName || null,
    evolving: !!s.evolving, species: s.species || null, pantry: s.pantry ? { ...s.pantry } : null };
}

export function spot() {
  const pl = window.__wyld && window.__wyld.player;
  const sp = window.__WYLD_SPOTS;
  if (!pl || !sp || !sp.Gw) return null;
  const g = sp.Gw.find((x) => x.water === "pond") || sp.Gw[0];
  pl.pos.x = g.x; pl.pos.z = g.z;
  return { x: g.x, z: g.z, dist: +Math.hypot(pl.pos.x - g.x, pl.pos.z - g.z).toFixed(2) };
}

export function crow() {
  try { return window.__WYLD_FIX504.crowOnce(); } catch (e) { return { err: "no 504" }; }
}

export function cost() {
  try { return window.__WYLD_FIX497.frameCost(); } catch { return null; }
}

function log(...a) { try { console.info("[507]", ...a); } catch {} }

export function boot() {
  if (S.booted || typeof window === "undefined") return false;
  S.booted = true;
  try { window.__W507 = { read, evolve, spot, crow, cost, typeOf, forms: FORMS, probe: () => ({ ...S }) }; } catch {}
  return true;
}
export default { boot, read, evolve, spot, crow, cost };
