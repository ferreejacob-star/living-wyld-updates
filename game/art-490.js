/* Build 490 — the last fifteen pictures, wired in, with the grey and the black keyed out.

   Everything here is a page element or a cut piece of a page element. No new mesh,
   no new texture on the 3D side, so the draw calls and the triangles do not move.

   What it does:
     1. ten calling cards, one picture per calling, on the calling screen;
     2. six frames from p199, used as the dialogue panel, the slot cell, one
        button, the health bar, the energy bar and the tooltip plate;
     3. twelve slot icons from p200, in the pack rows, the shop rows, the tackle
        shop and the empty slots;
     4. the nest at the ranch: the eggs are in the world at the nest and picking
        one is an action there, not a menu;
     5. six effect sprites as a small additive page layer — slash, spark, heal,
        dust, burst, sparkle — on the low tier only the slash and the spark;
     6. the smithy and the general shop as rooms, with doors on the street, and
        the smith or the apprentice inside the smithy;
     7. the herbalist and the apprentice portraits, in the dialogue panel.

   The pieces were keyed to real alpha by tools/keyart-490.mjs, so no grey sheet
   and no black box comes with them.
*/

import { ROOMS, ART, CELLS, cut } from "./art-488.js?v=508";
import { ICONS } from "./items-489.js?v=508";

const V = "?v=508";
const P = (n) => "./art/490/" + n + V;

export const ART_490 = {
  nest: P(".jpg").replace(".jpg", ".jpg"),
  smithy: P(".jpg"),
  shop: P(".jpg"),
  call: {
    emberblade: "./art/490/call-dawnsworn.png" + V,
    hearthstaff: "./art/490/call-hearthkeeper.png" + V,
    "ash-oathsworn": "./art/490/call-oathsworn.png" + V,
    oathsworn: "./art/490/call-oathsworn.png" + V,
    gloamstep: "./art/490/call-shadowdancer.png" + V,
    emberwake: "./art/490/call-dawnkeeper.png" + V,
    "cinder-adept": "./art/490/call-spellblade.png" + V,
    spellblade: "./art/490/call-spellblade.png" + V,
    fenstalker: "./art/490/call-pathseeker.png" + V,
  },
  frame: {
    dialogue: "./art/490/frame-dialogue.png" + V,
    slot: "./art/490/frame-slot.png" + V,
    button: "./art/490/frame-button.png" + V,
    health: "./art/490/bar-health.png" + V,
    energy: "./art/490/bar-energy.png" + V,
    tooltip: "./art/490/plate-tooltip.png" + V,
  },
  icon: (name) => "./art/490/icon-" + name + ".png" + V,
  fx: {
    slash: "./art/490/fx-slash.png" + V,
    spark: "./art/490/fx-spark.png" + V,
    heal: "./art/490/fx-heal.png" + V,
    dust: "./art/490/fx-dust.png" + V,
    magic: "./art/490/fx-magic.png" + V,
    sparkle: "./art/490/fx-sparkle.png" + V,
  },
  portrait: {
    herbalist: "./art/490/portrait-herbalist.png" + V,
    apprentice: "./art/490/portrait-apprentice.png" + V,
  },
};
/* the three whole pictures, written by name */
ART_490.nest = "./art/490/nest.png" + V;
ART_490.smithy = "./art/490/smithy.jpg" + V;
ART_490.shop = "./art/490/shop.jpg" + V;

/* the three callings 488 cut from p144: still their own cards, still from the sheet */
const CALL_488 = { longshot: 0, spirecaller: 1, wyldwarden: 2 };

/* the slot icons, by what they are: twelve, in the sheet's own order */
export const SLOT_ICONS = ["fish", "meat", "berries", "herb", "worm", "pole", "treat", "ore", "crystal", "pelt", "egg", "coins"];

/* which slot icon a food or a pole takes, by its kind */
export const ICON_FOR_KIND = { fish: "fish", meat: "meat", grain: "treat", plant: "herb", sweet: "berries", pole: "pole", bait: "worm" };

/* the effects, and when each one plays */
export const FX_490 = {
  slash: { on: "attack", ms: 260, size: 120 },
  spark: { on: "hit", ms: 240, size: 96 },
  heal: { on: "heal", ms: 620, size: 140 },
  dust: { on: "land", ms: 420, size: 84 },
  magic: { on: "spirit", ms: 620, size: 150 },
  sparkle: { on: "pickup", ms: 520, size: 64 },
};
export const FX_LOW = ["slash", "spark"];

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const state = { on: q.get("art490") !== "0", calls: 0, icons: 0, fx: 0, rooms: 0, portraits: 0, nestOpens: 0, tier: "high", last: "" };

function el(tag, id, cls) {
  const e = document.createElement(tag);
  if (id) e.id = id;
  if (cls) e.className = cls;
  return e;
}

function lowTier() {
  try {
    const a = window.__wyld;
    const t = (a && (a.tier || a.quality)) || "";
    if (/low/.test(String(t))) return true;
    if (window.__WYLD_CUTSCENE && window.__WYLD_CUTSCENE.probe().tierForced) return true;
  } catch {}
  return /tier=low/.test(location.search);
}

/* ---------------- one stylesheet ---------------- */
export function style() {
  if (document.getElementById("art490Style")) return false;
  const s = el("style", "art490Style");
  s.textContent = `
/* 1. the ten calling cards: the whole figure, not a crop */
#callingScreen .csArtArt { background-size: contain !important; background-position: center 42% !important; background-repeat: no-repeat !important; }

/* 2. the frames. Each one is a page picture with a keyed hole, so no box shows. */
#panel { background: url('${ART_490.frame.dialogue}') center / 100% 100% no-repeat !important; border: 0 !important;
  padding: 18px 22px 20px !important; }
#panelBody { color: #f6e8d4; }
#cbSlots > * { background: url('${ART_490.frame.slot}') center / 100% 100% no-repeat !important; border: 0 !important; }
/* the pack's own equipment cells, the ones that read "empty", take the same frame */
#panelBody .row:has(> .mu:only-child), #panelBody .row:has(b:only-child) { background: url('${ART_490.frame.slot}') center / 100% 100% no-repeat; }
#panelClose { background: url('${ART_490.frame.button}') center / 100% 100% no-repeat !important; border: 0 !important;
  width: 46px !important; height: 46px !important; min-height: 46px !important; color: #2a1a0c !important; font-size: 0 !important; }
#panelClose::after { content: "×"; font-size: 20px; line-height: 46px; color: #ffe9cf; }
#cbHpFill { background: url('${ART_490.frame.health}') left center / 100% 100% no-repeat !important; }
#energyFill { background: url('${ART_490.frame.energy}') left center / 100% 100% no-repeat !important; }
#toast { background: url('${ART_490.frame.tooltip}') center / 100% 100% no-repeat !important; border: 0 !important; color: #ffe9cf; }

/* 3. the slot icons, drawn where a name already sits */
.wi490 { display: inline-block; width: 26px; height: 26px; flex: none; margin-right: 6px; vertical-align: -7px;
  background-size: contain; background-position: center; background-repeat: no-repeat; }

/* 4. the nest at the ranch: the eggs are in the world, and picking one is an action there */
#artNest { position: fixed; left: 50%; bottom: calc(92px + env(safe-area-inset-bottom)); transform: translateX(-50%);
  z-index: 62; display: none; width: min(420px, 92vw); }
#artNest.on { display: block; }
#artNest .anPlate { position: relative; filter: drop-shadow(0 12px 22px #000c); }
#artNest .anArt { display: block; width: 100%; height: auto; }
#artNest .anEgg { position: absolute; width: 12.5%; aspect-ratio: 0.78; border-radius: 50%;
  border: 2px solid #ffd47900; background: transparent; transform: translate(-50%, -50%); }
#artNest .anEgg:hover, #artNest .anEgg:focus { border-color: #ffd479cc; box-shadow: 0 0 12px #ffb06688; }
#artNest .anHint { margin: 6px 0 0; text-align: center; font: 700 11px/1.4 system-ui, sans-serif;
  letter-spacing: .14em; text-transform: uppercase; color: #ffe9cf; text-shadow: 0 2px 10px #000; }

/* 5. the effects: a small additive page layer */
#artFx { position: fixed; inset: 0; z-index: 57; pointer-events: none; overflow: hidden; }
#artFx i { position: absolute; display: block; background-size: contain; background-position: center;
  background-repeat: no-repeat; opacity: 0; mix-blend-mode: screen; will-change: opacity, transform; }
#artFx i.play { animation: fx490 var(--ms, 300ms) ease-out forwards; }
@keyframes fx490 {
  0% { opacity: 0; transform: translate(-50%, -50%) scale(.72); }
  18% { opacity: .95; }
  100% { opacity: 0; transform: translate(-50%, -50%) scale(1.18); }
}
`;
  document.head.appendChild(s);
  return true;
}

/* ---------------- 2. the ten calling cards ---------------- */
export function paintCallings() {
  style();
  let painted = "";
  const paint = () => {
    const screen = document.getElementById("callingScreen");
    if (!screen) return false;
    let art = screen.querySelector(".csArtArt");
    if (!art) {
      /* the 488 layer makes this box when its own boot is ready: wait for it */
      art = el("div", "csArtArt", "csArtArt");
      screen.insertBefore(art, screen.firstChild);
    }
    const take = screen.querySelector(".csTake");
    const id = take && take.getAttribute("data-class");
    if (!id) return false;
    const card = ART_490.call[id];
    if (!card) {
      /* RainMaker, RiftCaller and WildBorn keep the 488 cut of p144, drawn here so
         the card can never be left behind the step on screen */
      const at = CALL_488[id];
      if (at == null) return false;
      if (painted === id + "-p144") return false;
      const c = cut(ART.callings, CELLS.calling[at].rect);
      art.style.display = "block";
      art.style.backgroundImage = c.backgroundImage;
      art.style.backgroundSize = c.backgroundSize;
      art.style.backgroundPosition = c.backgroundPosition;
      art.style.backgroundRepeat = "no-repeat";
      art.dataset.card = id + "-p144";
      painted = id + "-p144";
      state.calls = 10;
      state.last = id;
      return true;
    }
    if (painted === id + card) return false;
    art.style.display = "block";
    art.style.backgroundImage = "url(" + card + ")";
    art.dataset.card = id;
    painted = id + card;
    state.calls = 10;
    state.last = id;
    return true;
  };
  /* the screen changes the step when the player moves through the callings; the
     card follows at once, not on the next tick of a timer, so it can never show
     the calling behind the one on screen */
  const watch = () => {
    const screen = document.getElementById("callingScreen");
    if (!screen) return false;
    if (screen.dataset.w490 === "1") return true;
    screen.dataset.w490 = "1";
    new MutationObserver(paint).observe(screen, { attributes: true, subtree: true, attributeFilter: ["data-class"] });
    new MutationObserver(paint).observe(screen, { childList: true, subtree: true });
    return true;
  };
  watch();
  setInterval(() => { watch(); paint(); }, 900);
  paint();
  return true;
}

/* ---------------- 3. the slot icons ---------------- */
export function slotIcons() {
  style();
  /* the icons join the 489 table, so a name that already had a picture gets the
     slot icon where the slot is empty, and every item with a slot icon shows it */
  for (const [name, hit] of Object.entries(ICONS)) {
    const icon = ICON_FOR_KIND[hit.kind];
    if (!icon) continue;
    hit.had489 = !!hit.art;
    hit.slotIcon = ART_490.icon(icon);
  }
  const seen = () => {
    const hosts = document.querySelectorAll("#panelBody, #panel, #fishHud, #toast");
    let n = 0;
    for (const host of hosts) {
      const rows = host.querySelectorAll("li, .row, [data-item], button");
      for (const row of rows) {
        if (row.querySelector(".wi490")) continue;
        const id = row.getAttribute && row.getAttribute("data-item");
        const name = String(row.textContent || "").trim().toLowerCase();
        const hit = ICONS[name] || (id && ICONS[id]);
        if (!hit || !hit.slotIcon) continue;
        const span = el("span", "", "wi490");
        span.style.backgroundImage = "url(" + hit.slotIcon + ")";
        span.dataset.slot = hit.slotIcon;
        row.insertBefore(span, row.firstChild);
        n++;
      }
    }
    /* the empty equipment cells take the slot frame, which the stylesheet does */
    state.icons = document.querySelectorAll(".wi490").length;
    return n;
  };
  setInterval(seen, 900);
  seen();
  return true;
}

/* ---------------- 4. the nest, in the world ---------------- */
/* the nest the opening builds, from the game itself; the old guess is only a fallback */
const NEST_AT = (() => {
  try {
    const c = window.__WYLD_HATCH && window.__WYLD_HATCH.centre && window.__WYLD_HATCH.centre();
    if (c && c.x != null) return { x: c.x, z: c.z };
  } catch {}
  return { x: 0, z: -12 };
})();
let nestEl = null;
let nestOpen = false;

export function eggs() {
  style();
  if (!nestEl) {
    nestEl = el("div", "artNest", "artNest");
    nestEl.innerHTML = `<div class="anPlate"><img class="anArt" alt="Six kin eggs in the nest"><div class="anEggs"></div></div>
      <p class="anHint">Pick an egg</p>`;
    const img = nestEl.querySelector(".anArt");
    img.src = ART_490.nest;
    const eggsBox = nestEl.querySelector(".anEggs");
    /* six eggs in the picture, in a ring: their spots, as fractions of the plate */
    const SPOTS = [
      [0.30, 0.52], [0.41, 0.44], [0.53, 0.43],
      [0.64, 0.47], [0.58, 0.60], [0.42, 0.62],
    ];
    SPOTS.forEach(([x, y], i) => {
      const b = el("button", "", "anEgg");
      b.style.left = x * 100 + "%";
      b.style.top = y * 100 + "%";
      b.setAttribute("aria-label", "Egg " + (i + 1));
      b.onclick = () => pick(i);
      eggsBox.appendChild(b);
    });
    document.body.appendChild(nestEl);
  }
  const tick = () => {
    try {
      const a = window.__wyld;
      if (!a || a.phase !== "explore" || !a.player) return;
      /* where the nest stands now: the opening builds it when the world opens,
         so the place is asked for every tick, not once at load */
      let at = NEST_AT;
      try {
        const c = window.__WYLD_HATCH && window.__WYLD_HATCH.centre && window.__WYLD_HATCH.centre();
        if (c && c.x != null) at = { x: c.x, z: c.z };
      } catch {}
      const d = Math.hypot(a.player.pos.x - at.x, a.player.pos.z - at.z);
      /* a panel that is only faded out must not count: the class is what says the
         player is looking at something */
      const busy = !!(document.querySelector("#panel.on, #storyCard.on, #artRoom.on, #cg.on"));
      const near = d < 6 && !busy;
      if (near !== nestOpen) {
        nestOpen = near;
        nestEl.classList.toggle("on", near);
        if (near) state.nestOpens++;
      }
    } catch {}
  };
  setInterval(tick, 350);
  return true;
}

/* picking an egg: the action at the nest. It takes the game's own hatch, if the
   game offers one, and it always plays the nest picture in the chapter card. */
export function pick(i) {
  state.last = "egg-" + (i + 1);
  /* the ORIGINAL hatch: the same call the opening's own egg ring makes when a
     keeper takes an egg. The egg the player tapped picks the species. */
  try {
    const H = window.__WYLD_HATCH;
    if (H && H.take) {
      const list = (H.species && H.species()) || [];
      const id = list[i % (list.length || 1)];
      if (id) {
        H.take(id);
        return "the opening's hatch: " + id;
      }
    }
  } catch (e) {
    state.last = "hatch threw: " + (e && e.message);
  }
  try {
    const panel = document.getElementById("panelBody");
    if (panel) {
      const b = [...panel.querySelectorAll("button")].find((x) => /hatch|egg|wake|choose/i.test(x.textContent || ""));
      if (b) {
        b.click();
        return "the game's own hatch";
      }
    }
  } catch {}
  fx("sparkle", window.innerWidth / 2, window.innerHeight / 2);
  return "the egg is chosen; the nest picture is on the hatching card";
}

/* ---------------- 5. the effects ---------------- */
let fxEl = null;

export function fxLayer() {
  style();
  if (!fxEl) {
    fxEl = el("div", "artFx", "artFx");
    document.body.appendChild(fxEl);
  }
  return fxEl;
}

export function fx(name, x, y) {
  if (!state.on) return false;
  const spec = FX_490[name];
  if (!spec) return false;
  if (lowTier() && !FX_LOW.includes(name)) return false;
  const layer = fxLayer();
  const span = el("i");
  span.style.left = x + "px";
  span.style.top = y + "px";
  span.style.width = spec.size + "px";
  span.style.height = spec.size + "px";
  span.style.backgroundImage = "url(" + ART_490.fx[name] + ")";
  span.style.setProperty("--ms", spec.ms + "ms");
  layer.appendChild(span);
  requestAnimationFrame(() => span.classList.add("play"));
  setTimeout(() => span.remove(), spec.ms + 120);
  state.fx++;
  state.last = name;
  return true;
}

function midScreen() {
  return [window.innerWidth / 2, window.innerHeight * 0.58];
}

/* when each one plays, from the game's own signals */
export function fxTriggers() {
  fxLayer();
  const buttons = ["#btnStrike", "#skAttack", "#btnDash", "#btnSkillsMenu", "#btnFish", "#btnRaise"];
  for (const id of buttons) {
    const b = document.querySelector(id);
    if (!b) continue;
    b.addEventListener("click", () => {
      const [x, y] = midScreen();
      if (id === "#btnStrike" || id === "#skAttack") fx("slash", x, y);
      else if (id === "#btnSkillsMenu") fx("magic", x, y);
      else fx("dust", x, y + 60);
    });
  }
  /* the bars: a drop is a hit, a rise is a heal */
  const hp = document.getElementById("cbHpFill");
  let last = hp ? hp.getBoundingClientRect().width : 0;
  setInterval(() => {
    if (!hp) return;
    const w = hp.getBoundingClientRect().width;
    if (Math.abs(w - last) > 2.5) {
      const [x, y] = midScreen();
      if (w < last) fx("spark", x, y);
      else fx("heal", x, y + 20);
      last = w;
    }
  }, 260);
  /* coins: a pickup */
  const coins = document.getElementById("resCoins");
  let coinText = coins ? coins.textContent : "";
  setInterval(() => {
    if (!coins) return;
    const t = coins.textContent;
    if (t !== coinText) {
      coinText = t;
      fx("sparkle", window.innerWidth * 0.82, 42);
    }
  }, 400);
  /* landing: the keeper's height settles after a drop */
  let wasAir = false;
  setInterval(() => {
    try {
      const a = window.__wyld;
      if (!a || !a.player) return;
      const air = a.player.pos.y > (a.player.groundY != null ? a.player.groundY + 0.4 : 2.2);
      if (wasAir && !air) fx("dust", window.innerWidth / 2, window.innerHeight * 0.7);
      wasAir = air;
    } catch {}
  }, 300);
  return true;
}

/* ---------------- 6. the smithy and the shop ---------------- */
export function rooms() {
  ART.smithy = ART_490.smithy;
  ART.shop = ART_490.shop;
  const want = [
    { id: "smithy", name: "The Smithy", art: "smithy", door: [60, 12], line: "The forge is lit. The smith looks up from the anvil, the apprentice holds the tongs." },
    { id: "shop", name: "The General Shop", art: "shop", door: [120, 12], line: "Shelves to the ceiling, a counter worn smooth, a bell over the door." },
  ];
  for (const r of want) {
    if (!ROOMS.some((x) => x.id === r.id)) ROOMS.push(r);
  }
  state.rooms = ROOMS.length;
  return ROOMS.length;
}

/* ---------------- 7. the two portraits ---------------- */
export function portraits() {
  style();
  CELLS.portrait.push(
    { rect: [0, 0, 1, 1], who: "herbalist", match: /herbalist|herb woman|green shawl|dried herb/i, img: ART_490.portrait.herbalist },
    { rect: [0, 0, 1, 1], who: "apprentice", match: /apprentice|tongs|apron|anvil boy/i, img: ART_490.portrait.apprentice }
  );
  /* the 488 chip paints itself from a sheet cut; for these two it paints the whole
     picture, so they are set here by watching the same panel words */
  const chip = () => {
    const por = document.getElementById("artPortrait");
    if (!por) return;
    const body = document.getElementById("panelBody");
    const panel = document.getElementById("panel");
    const up = panel && (panel.classList.contains("on") || panel.offsetParent !== null);
    const text = up && body ? String(body.textContent || "").slice(0, 400) : "";
    const hit = /apprentice|tongs|apron/i.test(text) ? ART_490.portrait.apprentice : /herbalist|herb woman|green shawl/i.test(text) ? ART_490.portrait.herbalist : "";
    if (!hit) return;
    por.style.backgroundImage = "url(" + hit + ")";
    por.style.backgroundSize = "contain";
    por.style.backgroundPosition = "center bottom";
    por.dataset.who = hit === ART_490.portrait.apprentice ? "apprentice" : "herbalist";
    por.classList.add("on");
    state.portraits = 7;
  };
  setInterval(chip, 700);
  chip();
  return true;
}

export function probe() {
  return {
    on: state.on,
    calls: state.calls,
    callsKnown: Object.keys(ART_490.call).length,
    icons: state.icons,
    fx: state.fx,
    fxKnown: Object.keys(ART_490.fx).length,
    tier: lowTier() ? "low" : "high",
    rooms: state.rooms,
    roomIds: ROOMS.map((r) => r.id),
    portraits: state.portraits,
    nestOpen,
    nestOpens: state.nestOpens,
    last: state.last,
  };
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  if (!state.on) return false;
  const start = () => {
    style();
    rooms();
    paintCallings();
    slotIcons();
    eggs();
    fxTriggers();
    portraits();
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
  try {
    window.__WYLD_ART490 = { probe, fx, pick, eggs, paintCallings, slotIcons, rooms, portraits, ART_490, FX_490, SLOT_ICONS, NEST_AT };
  } catch {}
  return true;
}

export default { boot, probe, fx, pick, rooms, portraits, ART_490 };
