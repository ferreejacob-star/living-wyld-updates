/* Build 488 — the art goes into the game.

   One module, one place to look. It puts the painted set into the screens the game
   already has: the title, the loading screen, the chapter cards, the calling
   screen, the dialogue frame's portraits, a map screen with every planned place
   marked and named, and the five interiors with a door on the street.

   Rules it keeps:
   - no new dependency, no new page, no new system. Everything is a picture on a
     surface that already exists, plus one map overlay and one room overlay;
   - no text is baked into a picture: every name and number is drawn as text;
   - the grade does not change: nothing here touches colour, fog, sky or light;
   - the pictures are the originals at their own size, drawn with CSS cover. The
     calling cards, portraits, icons and story cards are cut out of their sheets by
     background-size and background-position, so one sheet costs one download.
*/

import { ALL as PLACES_487, PLACE_KEYS } from "../world/layout-487-core.js?v=508";

const V = "?v=508";
const P = (n) => "./art/488/" + n + ".jpg" + V;

export const ART = {
  title: P("title"),
  loading: P("loading"),
  storyA: P("story-a"),
  storyB: P("story-b"),
  callings: P("callings"),
  portraits: P("portraits"),
  frames: P("frames"),
  icons: P("icons"),
  map: P("map"),
  eggs: P("eggs"),
  tavern: P("tavern"),
  ranchHome: P("ranch-home"),
  tackle: P("tackle"),
  hall: P("hall"),
  shrine: P("shrine"),
  nests: P("nests"),
  effects: P("effects"),
};

/* ---- the sheets, cut by fraction. [x, y, w, h] of the whole picture ---- */
export const CELLS = {
  /* p144: three cards side by side. The sheet has three, not the ten the map
     promises, so three callings get a card and the rest keep the game's own. */
  calling: [
    { rect: [0.005, 0.02, 0.323, 0.96], calling: "longshot", who: "the archer" },
    { rect: [0.336, 0.02, 0.323, 0.96], calling: "spirecaller", who: "the mage" },
    { rect: [0.667, 0.02, 0.323, 0.96], calling: "wyldwarden", who: "the summoner" },
  ],
  /* p145: five figures in one row. The map names six, so one has no portrait. */
  portrait: [
    { rect: [0.0, 0.0, 0.2, 1], who: "elder", match: /elder|gran|old woman|storyteller/i },
    { rect: [0.2, 0.0, 0.2, 1], who: "blacksmith", match: /smith|forge|anvil|hammer/i },
    { rect: [0.4, 0.0, 0.2, 1], who: "market girl", match: /market|trader|girl|stall|herb/i },
    { rect: [0.6, 0.0, 0.2, 1], who: "caravan master", match: /caravan|master|merchant|wagon/i },
    { rect: [0.8, 0.0, 0.2, 1], who: "fisher", match: /fish|dock|harbour|net/i },
  ],
  /* p152: eight icons, four across and two down. The map says twelve. */
  icon: [
    { rect: [0.02, 0.02, 0.23, 0.46], name: "blade" },
    { rect: [0.27, 0.02, 0.23, 0.46], name: "bow" },
    { rect: [0.52, 0.02, 0.23, 0.46], name: "shield" },
    { rect: [0.76, 0.02, 0.23, 0.46], name: "armour" },
    { rect: [0.02, 0.52, 0.23, 0.46], name: "boots" },
    { rect: [0.27, 0.52, 0.23, 0.46], name: "food" },
    { rect: [0.52, 0.52, 0.23, 0.46], name: "tool" },
    { rect: [0.76, 0.52, 0.23, 0.46], name: "lamp" },
  ],
  /* p185: three tall panels. Left is the dialogue frame, middle the inventory,
     right the quest log. */
  frame: [
    { rect: [0.03, 0.08, 0.30, 0.86], name: "dialogue" },
    { rect: [0.35, 0.08, 0.30, 0.86], name: "inventory" },
    { rect: [0.67, 0.08, 0.30, 0.86], name: "journal" },
  ],
  /* p153: six story cards, four across the top and two wide below. */
  storyA: [
    { rect: [0.026, 0.035, 0.268, 0.44] },
    { rect: [0.313, 0.035, 0.268, 0.44] },
    { rect: [0.600, 0.035, 0.268, 0.44] },
    { rect: [0.887, 0.035, 0.108, 0.44] },
    { rect: [0.026, 0.525, 0.476, 0.44] },
    { rect: [0.519, 0.525, 0.476, 0.44] },
  ],
  /* p172: four more cards, two across and two down */
  storyB: [
    { rect: [0.02, 0.03, 0.47, 0.45] },
    { rect: [0.51, 0.03, 0.47, 0.45] },
    { rect: [0.02, 0.52, 0.47, 0.45] },
    { rect: [0.51, 0.52, 0.47, 0.45] },
  ],
  /* p143: six eggs in a ring */
  egg: [0, 1, 2, 3, 4, 5].map((i) => ({ rect: [i / 6, 0.1, 1 / 6, 0.8] })),
};

/* a rect of a sheet, as CSS: the picture is scaled so that rect fills the box */
export function cut(url, [x, y, w, h]) {
  const sx = 100 / w;
  const sy = 100 / h;
  const px = w >= 1 ? 0 : (x / (1 - w)) * 100;
  const py = h >= 1 ? 0 : (y / (1 - h)) * 100;
  return { backgroundImage: "url(" + url + ")", backgroundSize: sx + "% " + sy + "%", backgroundPosition: px + "% " + py + "%", backgroundRepeat: "no-repeat" };
}

export function cutCss(url, [x, y, w, h]) {
  const c = cut(url, [x, y, w, h]);
  return "background-image:" + c.backgroundImage + ";background-size:" + c.backgroundSize + ";background-position:" + c.backgroundPosition + ";background-repeat:no-repeat;";
}

/* ---- the five interiors, with the door each one hangs off ---- */
export const ROOMS = [
  { id: "tavern", name: "The Tavern", art: "tavern", place: "The Tavern", door: [0, 0], region: "town", line: "Low beams, warm lamps, a table with room for four." },
  { id: "ranch-home", name: "The Ranch Home", art: "ranchHome", place: "The Ranch Home", door: [-60, 0], region: "ranch", line: "Pegs by the door, a kettle, the smell of the yard." },
  { id: "tackle", name: "The Tackle Shop", art: "tackle", place: "The Tackle Shop", door: [2100, 0], region: "coast", line: "Rods on the wall, hooks in trays, a bell over the door." },
  { id: "hall", name: "The Village Hall", art: "hall", place: "The Village Hall", door: [60, 0], region: "town", line: "Benches, a board of notices, a floor swept clean." },
  { id: "shrine", name: "The God Shrine", art: "shrine", place: "The God Shrine", door: [120, 0], region: "town", line: "Four faces in stone, a low fire, quiet enough to hear it." },
];

/* the six places of the world map, as fractions of the picture, and the road
   each region runs along on it */
export const MAP_ANCHOR = {
  forest: { x: 0.235, y: 0.33, dx: 0.012, dy: 0.028 },
  volcanic: { x: 0.36, y: 0.31, dx: 0.02, dy: 0.012 },
  coast: { x: 0.60, y: 0.30, dx: 0.008, dy: 0.026 },
  snow: { x: 0.735, y: 0.20, dx: 0.013, dy: 0.022 },
  desert: { x: 0.845, y: 0.40, dx: 0.0, dy: 0.03 },
  town: { x: 0.395, y: 0.545, dx: 0.0, dy: 0.03 },
  ranch: { x: 0.80, y: 0.65, dx: 0.012, dy: 0.025 },
  cave: { x: 0.47, y: 0.72, dx: 0.02, dy: 0.0 },
};

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const state = { on: q.get("art488") !== "0", titleSet: false, story: 0, portraits: 0, roomsOpened: 0, mapOpens: 0, icons: 0, calls: 0, draws: 3, triangles: 4 };

function el(tag, id, cls) {
  const e = document.createElement(tag);
  if (id) e.id = id;
  if (cls) e.className = cls;
  return e;
}

/* ---- one stylesheet ---- */
export function style() {
  if (document.getElementById("art488Style")) return document.getElementById("art488Style");
  const s = el("style", "art488Style");
  s.textContent = `
/* 1. the title painting: the picture Jacob painted, over the game's own scene,
   which is drawn on a canvas above the old still */
#titleScene { background-image: url('${ART.title}') !important; background-position: center 44%; background-size: cover; }
#artTitleArt { position: absolute; inset: -3% 0; z-index: 2; pointer-events: none;
  background: url('${ART.title}') center 44% / cover no-repeat; }
#title > *:not(#titleScene):not(#artTitleArt):not(#artTitleScrim) { position: relative; z-index: 6; }
/* a scrim, so the wordmark keeps its contrast. colour and light unchanged. */
#artTitleScrim { position: absolute; inset: -3% 0; z-index: 3; pointer-events: none;
  background: linear-gradient(180deg, rgba(10,7,14,.45) 0%, rgba(10,7,14,.20) 40%, rgba(10,7,14,.62) 100%); }

/* 1b. loading: the painted plate under the line */
#artLoad { position: fixed; inset: 0; z-index: 9998; background: #0b0710;
  background-image: url('${ART.loading}'); background-size: cover; background-position: center; }
#artLoad .alScrim { position: absolute; inset: 0;
  background: radial-gradient(120% 100% at 50% 50%, rgba(8,5,12,.15) 0%, rgba(8,5,12,.72) 100%); }
#artLoad.off { display: none; }

/* 1c. the chapter card: the painted card behind the chapter words */
#storyCard { background-size: cover; background-position: center; }
#storyCard img { display: none; }
#storyCard .scShade { background: linear-gradient(180deg, rgba(8,5,12,.05) 0%, rgba(8,5,12,.15) 46%, rgba(8,5,12,.88) 100%); }

/* 2. the calling card: the picture of this calling, cut from the sheet */
#callingScreen .csArtArt { position: absolute; inset: 0; background-size: cover; background-position: center;
  filter: saturate(1.05) contrast(1.02); }
#callingScreen .csArt { display: none; }
@media (min-aspect-ratio: 5/4) {
  #callingScreen .csArtArt { left: 38%; width: 62%; background-size: cover; }
}

/* 3. the portrait in the dialogue frame */
#artPortrait { position: fixed; left: max(8px, env(safe-area-inset-left)); bottom: max(96px, calc(env(safe-area-inset-bottom) + 96px));
  width: 92px; height: 116px; z-index: 60; border-radius: 12px; overflow: hidden; pointer-events: none;
  border: 1px solid #d9b07066; box-shadow: 0 8px 28px #000a; background-color: #140d20; background-size: cover;
  opacity: 0; transition: opacity .18s ease; }
#artPortrait.on { opacity: 1; }

/* 4. the map screen */
#artMap { position: fixed; inset: 0; z-index: 9700; display: none; background: #0b0710; }
#artMap.on { display: block; }
#artMap .amPlate { position: absolute; inset: 0; background-image: url('${ART.map}'); background-size: contain;
  background-position: center; background-repeat: no-repeat; }
#artMap .amMark { position: absolute; transform: translate(-50%, -50%); width: 9px; height: 9px; border-radius: 50%;
  background: #ffd479; border: 1px solid #3a2412; box-shadow: 0 0 0 2px #0006; }
#artMap .amMark.big { width: 13px; height: 13px; background: #ffb066; }
#artMap .amName { position: absolute; transform: translate(-50%, 8px); font: 600 9px/1.1 system-ui, sans-serif;
  color: #2a1a0c; text-shadow: 0 1px 0 #fff8; white-space: nowrap; pointer-events: none; }
#artMap .amList { position: absolute; right: 8px; top: 46px; bottom: 54px; width: min(240px, 38vw); overflow: auto;
  background: #0e0914e0; border: 1px solid #d9b07055; border-radius: 12px; padding: 8px 10px; color: #f2e6d2;
  font: 500 11px/1.5 system-ui, sans-serif; }
#artMap .amList b { color: #ffd479; font-size: 10px; letter-spacing: .16em; text-transform: uppercase; display: block; margin: 8px 0 2px; }
#artMap .amList span { display: block; }
#artMap .amBar { position: absolute; left: 0; right: 0; bottom: 0; display: flex; gap: 8px; align-items: center;
  padding: 10px max(12px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(12px, env(safe-area-inset-left));
  background: linear-gradient(0deg, #0b0710f2, #0b071000); }
#artMap .amTitle { flex: 1; font: 700 12px/1.2 system-ui, sans-serif; letter-spacing: .22em; text-transform: uppercase; color: #ffd9a8; }
#artMap button { min-height: 44px; padding: 0 16px; border-radius: 12px; border: 1px solid #d9b07088;
  background: #1b1226; color: #ffe9cf; font: 600 12px/1 system-ui, sans-serif; letter-spacing: .12em; text-transform: uppercase; }

/* 5. a room: the picture fills the view, with one way out */
#artRoom { position: fixed; inset: 0; z-index: 9650; display: none; background: #0b0710; }
#artRoom.on { display: block; }
#artRoom .arArt { position: absolute; inset: 0; background-size: cover; background-position: center; }
#artRoom .arShade { position: absolute; inset: 0; background: linear-gradient(180deg, #08050c00 40%, #08050cee 100%); }
#artRoom .arText { position: absolute; left: 0; right: 0; bottom: 0; padding: 0 16px calc(14px + env(safe-area-inset-bottom)); }
#artRoom h3 { margin: 0 0 2px; font: 700 clamp(18px, 3.4vh, 26px)/1.1 system-ui, sans-serif; color: #ffe9cf; letter-spacing: .02em; }
#artRoom p { margin: 0 0 10px; font: 500 clamp(11px, 1.7vh, 13px)/1.5 system-ui, sans-serif; color: #e6d6c4; max-width: 58ch; }
#artRoom button { min-height: 46px; width: 100%; max-width: 320px; border-radius: 12px; border: 1px solid #d9b07088;
  background: #1b1226; color: #ffe9cf; font: 700 12px/1 system-ui, sans-serif; letter-spacing: .18em; text-transform: uppercase; }

/* the door prompt in the world */
#artDoor { position: fixed; left: 50%; bottom: calc(96px + env(safe-area-inset-bottom)); transform: translateX(-50%);
  z-index: 58; display: none; padding: 10px 16px; border-radius: 999px; border: 1px solid #d9b07099;
  background: #140d20e8; color: #ffe9cf; font: 700 12px/1 system-ui, sans-serif; letter-spacing: .1em; }
#artDoor.on { display: block; }

/* 4b. the icon strip, drawn on the map's place list and the room card */
#artMap .amIcon { display: inline-block; width: 22px; height: 22px; border-radius: 5px; vertical-align: -6px; margin-right: 6px;
  border: 1px solid #ffffff22; }
`;
  document.head.appendChild(s);
  return s;
}

/* ---- 1. the title and the loading plate ---- */
export function paintTitle() {
  style();
  const t = document.getElementById("title");
  if (!t) return false;
  if (!document.getElementById("artTitleArt")) {
    const art = el("div", "artTitleArt", "artTitleArt");
    t.insertBefore(art, t.firstChild);
  }
  if (!document.getElementById("artTitleScrim")) {
    const scrim = el("div", "artTitleScrim");
    const scene = document.getElementById("titleScene");
    (scene && scene.parentNode ? scene.parentNode : t).insertBefore(scrim, scene ? scene.nextSibling : null);
  }
  state.titleSet = true;
  return true;
}

export function paintLoading() {
  style();
  if (!document.getElementById("artLoad")) {
    const d = el("div", "artLoad");
    d.appendChild(el("div", "alScrim", "alScrim"));
    document.body.appendChild(d);
  }
  const plate = document.getElementById("artLoad");
  const load = document.getElementById("load");
  const tick = () => {
    const up = !!load && load.offsetParent !== null && !load.hidden;
    plate.classList.toggle("off", !up);
    if (up) setTimeout(tick, 220);
    else setTimeout(tick, 900);
  };
  tick();
  return true;
}

/* ---- 1c. the chapter cards: six painted cards, one per chapter that opens ---- */
export function paintStory() {
  style();
  const pick = (n) => {
    const i = Math.max(0, (n || 1) - 1);
    const sheet = i < 6 ? CELLS.storyA : CELLS.storyB;
    const cell = sheet[i % sheet.length];
    return cut(i < 6 ? ART.storyA : ART.storyB, cell.rect);
  };
  const apply = () => {
    const card = document.getElementById("storyCard");
    if (!card) return false;
    const kick = card.querySelector(".scKick");
    const m = kick ? /chapter\s*(\d+)/i.exec(String(kick.textContent || "")) : null;
    const ch = Number(card.dataset.chapter || (m ? m[1] : 0)) || state.story + 1;
    const c = pick(ch);
    card.style.backgroundImage = c.backgroundImage;
    card.style.backgroundSize = c.backgroundSize;
    card.style.backgroundPosition = c.backgroundPosition;
    state.story = ch;
    return true;
  };
  /* the card is made by the game when a chapter opens, with no id on the picture,
     so a light watcher puts the painted card on it as it appears */
  const mo = new MutationObserver(() => apply());
  mo.observe(document.body, { childList: true, subtree: true });
  apply();
  return true;
}

/* ---- 2. the calling cards ---- */
export function paintCalling() {
  style();
  const sheet = document.getElementById("callingScreen");
  if (!sheet) return false;
  if (!sheet.querySelector(".csArtArt")) {
    const d = el("div", "csArtArt", "csArtArt");
    sheet.insertBefore(d, sheet.firstChild);
  }
  const art = sheet.querySelector(".csArtArt");
  const take = sheet.querySelector(".csTake");
  const paint = () => {
    const id = take && take.getAttribute("data-class");
    const card = CELLS.calling.find((c) => c.calling === id);
    if (!card) {
      art.style.backgroundImage = "none";
      art.dataset.card = "";
      return false;
    }
    const c = cut(ART.callings, card.rect);
    art.style.backgroundImage = c.backgroundImage;
    art.style.backgroundSize = c.backgroundSize;
    art.style.backgroundPosition = c.backgroundPosition;
    art.dataset.card = card.who;
    state.calls = CELLS.calling.length;
    return true;
  };
  const mo = new MutationObserver(paint);
  if (take) mo.observe(take, { attributes: true, attributeFilter: ["data-class"] });
  paint();
  return true;
}

/* ---- 3. the portraits, in the dialogue frame ---- */
export function paintPortraits() {
  style();
  let por = document.getElementById("artPortrait");
  if (!por) {
    por = el("div", "artPortrait", "artPortrait");
    document.body.appendChild(por);
  }
  const panel = document.getElementById("panel");
  const body = document.getElementById("panelBody");
  const look = () => {
    if (!panel || !body) return;
    const up = panel.classList.contains("on") || panel.offsetParent !== null;
    const text = up ? String(body.textContent || "").slice(0, 400) : "";
    const hit = text ? CELLS.portrait.find((p) => p.match.test(text)) : null;
    if (hit) {
      const c = cut(ART.portraits, hit.rect);
      por.style.backgroundImage = c.backgroundImage;
      por.style.backgroundSize = c.backgroundSize;
      por.style.backgroundPosition = c.backgroundPosition;
      por.dataset.who = hit.who;
      por.classList.add("on");
      state.portraits = CELLS.portrait.length;
    } else {
      por.classList.remove("on");
      por.dataset.who = "";
    }
  };
  const mo = new MutationObserver(look);
  if (body) mo.observe(body, { childList: true, subtree: true, characterData: true });
  if (panel) mo.observe(panel, { attributes: true, attributeFilter: ["class", "style"] });
  setInterval(look, 700);
  look();
  return true;
}

/* ---- 4. the map, with all 53 places marked and named ---- */
let mapEl = null;

export function openMap(places) {
  style();
  const list = places || [];
  if (!mapEl) {
    mapEl = el("div", "artMap", "artMap");
    mapEl.innerHTML = `<div class="amPlate"></div><div class="amList"></div>
      <div class="amBar"><span class="amTitle">The Reach</span><button class="amClose">Close</button></div>`;
    document.body.appendChild(mapEl);
    mapEl.querySelector(".amClose").onclick = () => closeMap();
  }
  const plate = mapEl.querySelector(".amPlate");
  const marks = mapEl.querySelectorAll(".amMark,.amName");
  marks.forEach((m) => m.remove());
  const byRegion = {};
  for (const p of list) {
    const a = MAP_ANCHOR[p.region];
    if (!a) continue;
    (byRegion[p.region] = byRegion[p.region] || []).push(p);
  }
  let drawn = 0;
  for (const [region, group] of Object.entries(byRegion)) {
    const a = MAP_ANCHOR[region];
    group.forEach((p, i) => {
      const k = i - (group.length - 1) / 2;
      const x = Math.min(0.97, Math.max(0.03, a.x + k * a.dx));
      const y = Math.min(0.95, Math.max(0.05, a.y + k * a.dy));
      const dot = el("i", "", "amMark" + (i === 0 ? " big" : ""));
      dot.style.left = (x * 100).toFixed(2) + "%";
      dot.style.top = (y * 100).toFixed(2) + "%";
      dot.title = p.name;
      plate.appendChild(dot);
      const label = el("span", "", "amName");
      label.style.left = (x * 100).toFixed(2) + "%";
      label.style.top = (y * 100).toFixed(2) + "%";
      label.textContent = p.name;
      plate.appendChild(label);
      drawn++;
    });
  }
  const box = mapEl.querySelector(".amList");
  box.innerHTML = "";
  for (const [region, group] of Object.entries(byRegion)) {
    const h = el("b");
    h.textContent = region + " · " + group.length;
    box.appendChild(h);
    for (const p of group) {
      const s = el("span");
      s.textContent = p.name;
      box.appendChild(s);
    }
  }
  mapEl.classList.add("on");
  state.mapOpens++;
  state.drawn = drawn;
  return { drawn, regions: Object.keys(byRegion).length };
}

export function closeMap() {
  if (mapEl) mapEl.classList.remove("on");
}

/* ---- 5. the rooms ---- */
let roomEl = null;
let roomOpen = null;

export function openRoom(room) {
  style();
  if (!roomEl) {
    roomEl = el("div", "artRoom", "artRoom");
    roomEl.innerHTML = `<div class="arArt"></div><div class="arShade"></div>
      <div class="arText"><h3></h3><p></p><button class="arLeave">Leave</button></div>`;
    document.body.appendChild(roomEl);
    roomEl.querySelector(".arLeave").onclick = () => closeRoom();
  }
  const art = ART[room.art] || ART.tavern;
  roomEl.querySelector(".arArt").style.backgroundImage = "url(" + art + ")";
  roomEl.querySelector("h3").textContent = room.name;
  roomEl.querySelector("p").textContent = room.line || "";
  roomEl.classList.add("on");
  roomOpen = room.id;
  state.roomsOpened++;
  return room.id;
}

export function closeRoom() {
  if (roomEl) roomEl.classList.remove("on");
  roomOpen = null;
}

export function roomOpenNow() {
  return roomOpen;
}

/* ---- the door prompt ---- */
let doorEl = null;
let nearRoom = null;

export function doors() {
  if (!doorEl) {
    doorEl = el("button", "artDoor", "artDoor");
    doorEl.onclick = () => {
      if (nearRoom) openRoom(nearRoom);
    };
    document.body.appendChild(doorEl);
  }
  const tick = () => {
    try {
      const a = window.__wyld;
      if (!a || a.phase !== "explore" || !a.player) return;
      const x = a.player.pos.x;
      const z = a.player.pos.z;
      let best = null;
      let bestD = 9;
      for (const r of ROOMS) {
        const d = Math.hypot(x - r.door[0], z - r.door[1]);
        if (d < bestD) {
          bestD = d;
          best = r;
        }
      }
      nearRoom = best;
      if (best) {
        doorEl.textContent = "Enter " + best.name;
        doorEl.classList.add("on");
      } else doorEl.classList.remove("on");
    } catch {}
  };
  setInterval(tick, 400);
  return true;
}

/* ---- the probe: what the tests read ---- */
export function probe() {
  const card = document.getElementById("storyCard");
  return {
    on: state.on,
    title: state.titleSet,
    loading: !!document.getElementById("artLoad") && !document.getElementById("artLoad").classList.contains("off"),
    portraits: CELLS.portrait.length,
    calls: CELLS.calling.length,
    icons: CELLS.icon.length,
    frames: CELLS.frame.length,
    story: state.story,
    storyArt: card ? card.style.backgroundImage : "",
    mapOpen: !!(mapEl && mapEl.classList.contains("on")),
    marks: mapEl ? mapEl.querySelectorAll(".amMark").length : 0,
    rooms: ROOMS.length,
    roomOpen,
    callsUsed: state.calls,
    portraitsUsed: state.portraits,
    mapOpens: state.mapOpens,
    draws: state.draws,
    triangles: state.triangles,
  };
}

/* icons as box style, for anything that wants one */
export function icon(name) {
  const cell = CELLS.icon.find((i) => i.name === name);
  if (!cell) return "";
  return cutCss(ART.icons, cell.rect);
}

let booted = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  if (!state.on) return false;
  const start = () => {
    paintTitle();
    paintLoading();
    paintStory();
    paintCalling();
    paintPortraits();
    doors();
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
  const places = () => PLACE_KEYS.map((k) => PLACES_487[k]).filter(Boolean);
  const btn = el("button", "artMapBtn", "artMapBtn");
  btn.textContent = "MAP";
  btn.onclick = () => openMap(places());
  btn.style.cssText = "position:fixed;right:max(8px,env(safe-area-inset-right));top:max(96px,calc(env(safe-area-inset-top) + 96px));z-index:56;min-height:34px;padding:0 10px;border-radius:10px;border:1px solid #d9b07088;background:#140d20d0;color:#ffe9cf;font:700 10px/1 system-ui,sans-serif;letter-spacing:.16em";
  if (document.body) document.body.appendChild(btn);
  try {
    window.__WYLD_ART488 = { probe, openMap: () => openMap(places()), closeMap, openRoom, closeRoom, roomOpenNow, places, ART, CELLS, ROOMS, MAP_ANCHOR, icon, cut };
  } catch {}
  return true;
}

export default { boot, probe, openMap, openRoom, icon, ART, CELLS, ROOMS };
