/* Build 511, step 4 — the adventurers guild and the bounty board.

   Jacob asked for a guild hall inside each major city: a real room you walk into,
   with a counter, a guild keeper and a large board on the wall. The board carries
   five kinds of job, and the jobs change every few game days:

     - clear a set floor of the endless dungeon
     - bring back a material
     - put down a set number of a region's wild kin
     - catch a named fish
     - guard a caravan on the road between two cities

   Each job names its place, its pay and its rank. Ranks run F to S on the same
   letter ladder the colosseum uses. A higher rank opens harder jobs and better
   pay, and some dungeon doors ask for a rank before they open. A job that is a
   fight goes through the arena runner from build 510.

   The hall is built from simple geometry (no new art): a floor, three walls, an
   open front, a counter, the keeper, and a board with a canvas texture on it that
   is repainted when the board is refreshed.

   Save shape: d.guild511 = { registered, done, kills, active, boardDay, rank }
*/

import { ringSpec, simulateBout, lootFor, rng } from "./arena-510.js?v=508";

export const RANKS = ["F", "E", "D", "C", "B", "A", "S"];
/* completed jobs needed to hold each rank */
export const NEED = [0, 1, 3, 6, 10, 15, 21];
export const EVERY = 3; /* a new board every three game days */

const MATS = ["amber", "salt", "slag", "frost", "glass", "iron", "wool", "ember"];
const FISH = ["Silverfin", "Gloom Carp", "Salt Ray", "Copper Eel", "Moon Trout"];
const ROADS = [
  ["Central City", "Sunhollow"],
  ["Sunhollow", "Whitestep"],
  ["Whitestep", "Cinderhold"],
  ["Cinderhold", "Thornhollow"],
  ["Thornhollow", "Saltmarch"],
  ["Saltmarch", "Fenhold"],
];

const HALLS = []; /* { id, city, x, z, built, group, door } */

function WYLD() {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
}

function save() {
  const w = WYLD();
  return w && w.save ? w.save : null;
}

function data() {
  const d = save();
  if (!d) return null;
  if (!d.guild511 || typeof d.guild511 !== "object") {
    d.guild511 = { registered: false, done: 0, kills: {}, active: null, boardDay: -1, rank: "F" };
  }
  const g = d.guild511;
  g.kills = g.kills && typeof g.kills === "object" ? g.kills : {};
  return g;
}

export function rankIdx() {
  const g = data();
  if (!g) return 0;
  let i = 0;
  for (let k = 0; k < NEED.length; k++) if ((g.done | 0) >= NEED[k]) i = k;
  return i;
}

export function rankName() {
  return RANKS[rankIdx()];
}

/* a job may be taken when the rank is high enough */
export function rankAtLeast(letter) {
  return RANKS.indexOf(rankName()) >= RANKS.indexOf(String(letter).toUpperCase());
}

/* ---- the cities ---------------------------------------------------------- */
function zones() {
  const w = WYLD();
  return (w && w.zones) || [];
}

function majors() {
  const z = zones();
  const towns = z.filter((e) => e && (e.town || e.id === "hollow"));
  return towns.length ? towns : [{ id: "hollow", n: "Central City", x: 0 }];
}

function townBase(zone) {
  /* the town group if the world has one, else the zone's own town ring */
  const w = WYLD();
  try {
    const g = w.scene.getObjectByName("town-props");
    if (g && zone && zone.id === "hollow") return { x: g.position.x, z: g.position.z };
  } catch {}
  return { x: (zone && zone.x) || 0, z: 19 };
}

/* choose a free lot for the hall, west side of the town, clear of the colosseum */
function lotFor(zone) {
  const w = WYLD();
  const base = townBase(zone);
  let blocks = [];
  try {
    blocks = w && typeof w.blockers === "function" ? w.blockers() : [];
  } catch {}
  const colo = (() => {
    try {
      const p = window.__C511 || window.C510 || window.__C510;
      const pr = p && p.probe ? p.probe() : null;
      return pr && pr.ring ? { x: pr.ring.x, z: pr.ring.z } : null;
    } catch {
      return null;
    }
  })();
  const segDist = (px, pz, b) => {
    const dx = b.bx - b.ax;
    const dz = b.bz - b.az;
    const len = dx * dx + dz * dz;
    let t = len > 0 ? ((px - b.ax) * dx + (pz - b.az) * dz) / len : 0;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(px - (b.ax + dx * t), pz - (b.az + dz * t));
  };
  const free = (x, z) => {
    if (Math.hypot(x - base.x, z - base.z) > 17) return false;
    if (colo && Math.hypot(x - colo.x, z - colo.z) < 12) return false;
    for (const b of blocks) {
      if (b.bx === undefined) continue;
      if (segDist(x, z, b) < 5.4) return false;
    }
    return true;
  };
  const tries = [];
  for (const dx of [-11, -9, -13, -7, 9, 11, 13, 0]) for (const dz of [-2, 2, -5, 5, 0]) tries.push({ x: base.x + dx, z: base.z + dz });
  const spot = tries.find((c) => free(c.x, c.z)) || { x: base.x - 11, z: base.z - 2 };
  return { x: +spot.x.toFixed(2), z: +spot.z.toFixed(2), base };
}

/* ---- the jobs ----------------------------------------------------------- */
function dayIndex() {
  const d = save();
  return d ? Math.floor((Number(d.age) || 0) / EVERY) : 0;
}

function wildList(zone) {
  const w = WYLD();
  const z = (w && w.zones ? w.zones : []).find((e) => e && e.id === (zone && zone.id));
  return (z && z.wilds && z.wilds.length ? z.wilds : ["forest-tortoise", "grove-golem"]).slice(0, 8);
}

function kinName(slug) {
  const w = WYLD();
  const k = w && w.kin ? w.kin[slug] : null;
  return (k && k.n) || slug || "a wild kin";
}

export function makeBoard(day) {
  const idx = day == null ? dayIndex() : day;
  const rnd = rng(51100 + idx * 977);
  const list = majors();
  const jobs = [];
  const pick = (arr) => arr[Math.floor(rnd() * arr.length) % arr.length];
  for (let i = 0; i < 5; i++) {
    const zone = list[(i + idx) % list.length] || list[0];
    const kind = ["floor", "material", "hunt", "fish", "caravan"][i];
    const rank = RANKS[Math.min(6, i === 0 ? 0 : i)];
    const base = 60 + RANKS.indexOf(rank) * 55;
    if (kind === "floor") {
      const floor = 3 + Math.floor(rnd() * 4) + RANKS.indexOf(rank) * 3;
      jobs.push({
        id: "f" + idx + i,
        kind,
        title: "Clear floor " + floor + " of the endless dungeon",
        place: "The endless dungeon, down from " + zone.n,
        pay: base + floor * 12,
        rank,
        need: { floor },
        fight: true,
      });
    } else if (kind === "material") {
      const mat = MATS[Math.floor(rnd() * MATS.length) % MATS.length];
      const n = 1 + (RANKS.indexOf(rank) > 2 ? 1 : 0);
      jobs.push({ id: "m" + idx + i, kind, title: "Bring back " + n + " " + mat, place: zone.n + " and the deep floors", pay: base, rank, need: { mat, n } });
    } else if (kind === "hunt") {
      const wilds = wildList(zone);
      const slug = wilds[Math.floor(rnd() * wilds.length) % wilds.length];
      const n = 2 + Math.floor(rnd() * 3);
      jobs.push({ id: "h" + idx + i, kind, title: "Put down " + n + " " + kinName(slug), place: zone.n + " and its wilds", pay: base + n * 18, rank, need: { slug, n }, fight: true });
    } else if (kind === "fish") {
      const fish = pick(FISH);
      jobs.push({ id: "s" + idx + i, kind, title: "Catch a " + fish, place: "The ponds and the shore of " + zone.n, pay: base + 40, rank, need: { fish } });
    } else {
      const road = ROADS[(idx + i) % ROADS.length];
      jobs.push({ id: "c" + idx + i, kind, title: "Guard a caravan from " + road[0] + " to " + road[1], place: road[0] + " to " + road[1], pay: base + 70, rank, need: { from: road[0], to: road[1] }, fight: true });
    }
  }
  return jobs;
}

export function board() {
  const g = data();
  if (!g) return [];
  const day = dayIndex();
  if (g.boardDay !== day || !Array.isArray(g.board) || !g.board.length) {
    g.board = makeBoard(day);
    g.boardDay = day;
  }
  return g.board;
}

export function state() {
  const g = data();
  if (!g) return null;
  const jobs = board();
  return {
    registered: !!g.registered,
    rank: rankName(),
    rankIdx: rankIdx(),
    done: g.done | 0,
    next: NEED[Math.min(NEED.length - 1, rankIdx() + 1)] - (g.done | 0),
    day: Number((save() || {}).age) || 0,
    boardDay: g.boardDay,
    /* build 512: on the first day of a board the next one is EVERY days away, not 0 */
    changesIn: (() => {
      const day = Math.floor(Number((save() || {}).age) || 0);
      return Math.max(1, EVERY - (day % EVERY));
    })(),
    active: g.active,
    jobs,
    open: jobs.filter((j) => rankAtLeast(j.rank)).map((j) => j.id),
    halls: HALLS.map((h) => ({ city: h.city, x: h.x, z: h.z, built: !!h.built })),
  };
}

/* ---- take and finish ---------------------------------------------------- */
export function take(id) {
  const g = data();
  if (!g) return { ok: false, why: "no save" };
  if (!g.registered) return { ok: false, why: "register at the counter first" };
  const job = board().find((j) => j.id === id);
  if (!job) return { ok: false, why: "no such job" };
  if (!rankAtLeast(job.rank)) return { ok: false, why: "rank " + job.rank + " needed" };
  g.active = { ...job, takenDay: Number((save() || {}).age) || 0, progress: 0 };
  persist();
  toast("Job taken: " + job.title);
  return { ok: true, job: g.active };
}

function payJob(job) {
  const d = save();
  if (!d) return 0;
  d.coins = (d.coins | 0) + job.pay;
  return job.pay;
}

export function finish() {
  const g = data();
  if (!g) return { ok: false, why: "no save" };
  const job = g.active;
  if (!job) return { ok: false, why: "no job taken" };
  const w = WYLD();
  const d = save();
  let bout = null;

  if (job.kind === "floor") {
    /* build 515: the job's foe is capped near the keeper's own level. Before
       this a fresh keeper was sent against level 12 for the first job on the
       board and lost every time, so rank F could never be left. */
    const mine = Math.max(1, (d && d.level) | 0);
    const foe = { species: wildList({ id: "hollow" })[0], level: Math.min(6 + job.need.floor * 2, mine + 2) };
    bout = simulateBout({ mine: true }, foe, 7000 + job.need.floor);
    if (bout.winner !== "mine") return { ok: false, why: "you lost the floor", bout: brief(bout) };
  } else if (job.kind === "hunt") {
    const foe = { species: job.need.slug, level: Math.min(7, Math.max(1, (d && d.level) | 0) + 2) };
    bout = simulateBout({ mine: true }, foe, 7100 + job.need.n);
    if (bout.winner !== "mine") return { ok: false, why: "the hunt turned on you", bout: brief(bout) };
  } else if (job.kind === "caravan") {
    const foe = { species: wildList({ id: "hollow" })[0], level: Math.min(9, Math.max(1, (d && d.level) | 0) + 3), title: "Road raider" };
    bout = simulateBout({ mine: true }, foe, 7200);
    if (bout.winner !== "mine") return { ok: false, why: "the caravan was lost", bout: brief(bout) };
  } else if (job.kind === "material") {
    const have = (d && d.mats && d.mats[job.need.mat]) || 0;
    if (have < job.need.n) return { ok: false, why: "you carry " + have + " " + job.need.mat + ", the board wants " + job.need.n };
    d.mats[job.need.mat] = have - job.need.n;
  } else if (job.kind === "fish") {
    return { ok: false, why: "the fishing tally is not wired to the board yet — no catch is counted" };
  }

  const coins = payJob(job);
  const before = RANKS[rankIdx()]; /* build 512: read it before the count moves */
  g.done = (g.done | 0) + 1;
  g.active = null;
  if (Array.isArray(g.board)) g.board = g.board.filter((j) => j.id !== job.id);
  const after = RANKS[rankIdx()];
  g.rank = after;
  persist();
  if (w && w.refreshHud) {
    try {
      w.refreshHud();
    } catch {}
  }
  return { ok: true, job, coins, done: g.done, rank: after, ranked: before !== after, bout: bout ? brief(bout) : null };
}

function brief(b) {
  return { winner: b.winner, seconds: b.seconds, hpLeft: b.hpLeft, foeHpLeft: b.foeHpLeft };
}

function persist() {
  const w = WYLD();
  try {
    if (w && w.persist) w.persist();
  } catch {}
}

function toast(text) {
  const w = WYLD();
  try {
    if (w && w.toast) w.toast(text);
  } catch {}
}

/* ---- the panel ---------------------------------------------------------- */
function show(html) {
  const w = WYLD();
  try {
    if (w && w.show) w.show(html);
  } catch {}
}

export function openHall(cityId) {
  const g = data();
  if (!g) return null;
  const hall = HALLS.find((h) => h.id === cityId) || HALLS[0] || null;
  const st = state();
  const rows = st.jobs
    .map((j) => {
      const open = rankAtLeast(j.rank);
      const mine = g.active && g.active.id === j.id;
      return (
        `<div class="row" style="display:block"><b>${open ? "" : "\u{1F512} "}${j.title}</b><br>` +
        `<span class="mu" style="font-size:11px">${j.place} \xB7 pay ${j.pay} coins \xB7 rank ${j.rank}</span><br>` +
        `<button class="${open ? "warm" : "ghost"}" data-job="${j.id}" ${open && !mine ? "" : "disabled"}>${mine ? "taken" : open ? "Take" : "rank " + j.rank}</button></div>`
      );
    })
    .join("");
  show(
    `<h2>THE GUILD HALL${hall ? " \xB7 " + hall.city.toUpperCase() : ""}</h2>` +
      `<div class="row" style="display:block"><span class="mu">${st.registered ? `Registered. Rank ${st.rank} \xB7 ${st.done} jobs done \xB7 next rank in ${Math.max(0, st.next)}.` : "The keeper holds the ledger. Register and the board opens to you."} ` +
      `The board changes every ${EVERY} game days (day ${st.boardDay}, ${Math.max(0, st.changesIn)} to the next).</span></div>` +
      (st.registered ? "" : `<div class="row"><button class="warm" data-guild="register">Register</button></div>`) +
      (g.active ? `<div class="row" style="display:block"><b>Your job</b><br><span class="mu" style="font-size:11px">${g.active.title} \xB7 ${g.active.place} \xB7 ${g.active.pay} coins \xB7 rank ${g.active.rank}</span></div><div class="row"><button class="cool" data-guild="finish">Do the job</button><button class="ghost" data-guild="drop">Put it back</button></div>` : "") +
      `<div class="row" style="display:block"><b>The board</b></div>` +
      rows,
  );
  const body = document.getElementById("panelBody");
  if (!body) return null;
  body.querySelectorAll("[data-job]").forEach((btn) => {
    btn.onclick = () => {
      take(btn.dataset.job);
      openHall(cityId);
    };
  });
  const reg = body.querySelector('[data-guild="register"]');
  if (reg)
    reg.onclick = () => {
      g.registered = true;
      g.rank = rankName();
      persist();
      toast("Registered at the guild. Rank F.");
      openHall(cityId);
    };
  const fin = body.querySelector('[data-guild="finish"]');
  if (fin)
    fin.onclick = () => {
      const r = finish();
      if (!r.ok) return void toast("Not yet: " + r.why);
      show(
        `<h2>JOB DONE</h2><div class="row" style="display:block"><span class="mu">${r.job.title} \xB7 ${r.coins} coins \xB7 ${r.done} jobs done \xB7 rank ${r.rank}${r.ranked ? " \xB7 RANK UP" : ""}</span></div>` +
          (r.bout ? `<div class="row" style="display:block"><span class="mu">Bout: ${r.bout.winner === "mine" ? "won" : "lost"} in ${r.bout.seconds} s \xB7 ${r.bout.hpLeft} hp left</span></div>` : "") +
          `<div class="row"><button class="warm" data-guild="again">Back to the board</button></div>`,
      );
      const b2 = document.getElementById("panelBody");
      const again = b2 && b2.querySelector('[data-guild="again"]');
      if (again) again.onclick = () => openHall(cityId);
      toast("Job done: " + r.job.title);
    };
  const drop = body.querySelector('[data-guild="drop"]');
  if (drop)
    drop.onclick = () => {
      g.active = null;
      persist();
      openHall(cityId);
    };
  return state();
}

/* ---- the hall, in the world --------------------------------------------- */
async function buildHall(hall) {
  const w = WYLD();
  if (!w || !w.scene || hall.built) return false;
  const THREE = window.__THREE511;
  if (!THREE) return false;
  const g = new THREE.Group();
  g.name = "guild-hall-" + hall.id;
  const x = hall.x;
  const z = hall.z;
  const y = w.ground ? w.ground(x, z) : 0;
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a3624, roughness: 0.92 });
  const stone = new THREE.MeshStandardMaterial({ color: 0x6b6257, roughness: 0.95 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.3, 6.2), stone);
  floor.position.set(x, y + 0.15, z);
  g.add(floor);
  const wall = (dx, dz, w2, d2) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w2, 3.4, d2), wood);
    m.position.set(x + dx, y + 1.9, z + dz);
    g.add(m);
  };
  wall(0, -3, 7.4, 0.3); /* back */
  wall(-3.6, 0, 0.3, 6.2); /* left */
  wall(3.6, 0, 0.3, 6.2); /* right */
  const counter = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.05, 0.7), wood);
  counter.position.set(x, y + 0.7, z - 1.4);
  g.add(counter);
  const top = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.12, 0.85), new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.8 }));
  top.position.set(x, y + 1.26, z - 1.4);
  g.add(top);
  /* the keeper */
  const skin = new THREE.MeshStandardMaterial({ color: 0x8a6a52, roughness: 0.9 });
  const coat = new THREE.MeshStandardMaterial({ color: 0x3b4a6b, roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.85, 3, 8), coat);
  body.position.set(x + 0.4, y + 1.1, z - 2.2);
  g.add(body);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skin);
  head.position.set(x + 0.4, y + 1.85, z - 2.2);
  g.add(head);
  /* the board on the back wall */
  try {
    const cv = document.createElement("canvas");
    cv.width = 640;
    cv.height = 360;
    const c2 = cv.getContext("2d");
    const jobs = board();
    c2.fillStyle = "#2a1c12";
    c2.fillRect(0, 0, 640, 360);
    c2.fillStyle = "#f2e2c6";
    c2.font = "bold 26px Georgia, serif";
    c2.fillText("THE GUILD BOARD", 24, 44);
    c2.font = "15px Verdana, sans-serif";
    jobs.slice(0, 5).forEach((j, i) => {
      const yy = 86 + i * 50;
      c2.fillStyle = "#ffd9a8";
      c2.fillText(String(i + 1) + ". " + j.title.slice(0, 44), 24, yy);
      c2.fillStyle = "#c9a97a";
      c2.fillText("rank " + j.rank + " \u00b7 " + j.pay + " coins", 38, yy + 18);
    });
    const tex = new THREE.CanvasTexture(cv);
    if ("colorSpace" in tex) tex.colorSpace = THREE.SRGBColorSpace;
    const boardMesh = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 3), new THREE.MeshBasicMaterial({ map: tex }));
    boardMesh.position.set(x, y + 2.6, z - 2.82);
    g.add(boardMesh);
    hall.boardTex = tex;
    hall.boardMesh = boardMesh;
  } catch {}
  /* the door frame, on the open front, facing the street */
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 3.1, 0.24), new THREE.MeshStandardMaterial({ color: 0x8a6a44, roughness: 0.85 }));
  frame.position.set(x - 2.6, y + 1.55, z + 3);
  g.add(frame);
  const frame2 = frame.clone();
  frame2.position.x = x + 2.6;
  g.add(frame2);
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(5.4, 0.3, 0.3), wood);
  lintel.position.set(x, y + 3.15, z + 3);
  g.add(lintel);

  w.scene.add(g);
  hall.built = true;
  hall.group = g;
  hall.door = { x, z: z + 3.4, y: y + 1.7 };
  hall.y = y;
  return true;
}

let prompt = null;
function nearHall() {
  const w = WYLD();
  if (!w || !w.player || !w.player.pos) return null;
  const p = w.player.pos;
  for (const h of HALLS) {
    if (!h.built || !h.door) continue;
    if (Math.hypot(p.x - h.door.x, p.z - h.door.z) < 4.2) return h;
  }
  return null;
}

function makePrompt() {
  if (typeof document === "undefined" || document.getElementById("guildPrompt")) return;
  prompt = document.createElement("button");
  prompt.id = "guildPrompt";
  prompt.type = "button";
  prompt.textContent = "\u25C6 GUILD HALL \u2014 press E";
  prompt.setAttribute(
    "style",
    "position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);" +
      "z-index:11;display:none;min-height:44px;padding:0 18px;border-radius:999px;border:1px solid #ffcf8e77;" +
      "background:#1c1130ee;color:#ffe9cf;font:700 12px/1 system-ui,sans-serif;letter-spacing:2px;cursor:pointer",
  );
  prompt.onclick = () => {
    const h = nearHall();
    if (h) openHall(h.id);
  };
  document.body.appendChild(prompt);
}

/* the keeper's line, so the room is not silent */
const KEEPER_LINES = [
  "The board changes every few days. Take what you can carry.",
  "A rank is earned, not given. One job is one step.",
  "The deep doors ask for a rank. Earn it first.",
  "Bring the material back whole and the coin is yours.",
];

function tick() {
  const w = WYLD();
  if (!w) return;
  for (const zone of majors()) {
    const id = zone.id;
    if (HALLS.some((h) => h.id === id && h.built)) continue;
    const near = w.player && w.player.pos ? Math.hypot(w.player.pos.x - ((zone.x || 0)), w.player.pos.z - 19) < 90 : false;
    let hall = HALLS.find((h) => h.id === id);
    if (!hall) {
      const lot = lotFor(zone);
      hall = { id, city: zone.town || zone.n || id, x: lot.x, z: lot.z, built: false };
      HALLS.push(hall);
    }
    if (near || id === "hollow") buildHall(hall).catch(() => {});
  }
  const h = nearHall();
  const el = document.getElementById("guildPrompt");
  if (el) el.style.display = h ? "block" : "none";
  if (h && !h.said) {
    h.said = true;
    toast("Guild keeper: " + KEEPER_LINES[Math.floor(Math.random() * KEEPER_LINES.length)]);
  }
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  data();
  makePrompt();
  try {
    import("three").then((m) => {
      window.__THREE511 = m;
    });
  } catch {}
  try {
    window.addEventListener("keydown", (e) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (String(e.key).toLowerCase() !== "e") return;
      const h = nearHall();
      if (h) {
        e.preventDefault();
        openHall(h.id);
      }
    });
  } catch {}
  setInterval(() => {
    try {
      tick();
    } catch {}
  }, 900);
  setTimeout(() => {
    try {
      tick();
    } catch {}
  }, 3000);
  try {
    window.__G511 = {
      RANKS,
      NEED,
      EVERY,
      board,
      makeBoard,
      take,
      finish,
      state,
      rankName,
      rankIdx,
      rankAtLeast,
      openHall,
      halls: HALLS,
      lotFor,
      boot,
    };
  } catch {}
  return true;
}

export default { boot, RANKS, NEED, board, take, finish, state, openHall, rankName, rankIdx };
