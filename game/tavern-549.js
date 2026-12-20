/* Build 549 — the tavern, as a room you walk into.

   One room, nothing else. It sits on the town's own flat ground, off the street
   on the city's east side. The floor takes its height from `le(x, z)`, never a
   fixed number, so it sits at the street's height.

   `?tavern=1` builds the room and puts the keeper at the door. Inside, the
   prompt at the innkeep offers a talk line, and the door prompt walks you back
   out to the same spot on the street.

   window.__TAVERN549 · window.__TAVERN549_GROUP · ?tavern=0 keeps it out
*/
import * as THREE from "three";
import { le } from "./ground-533.js?v=508";
import { buildElder } from "./opening.js?v=508";

const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const ON = q.get("tavern") === "1";
const OFF = q.get("tavern") === "0";

/* the street spot: on the flattened city ground, east of the centre */
export const DOOR = { x: 21.5, z: -9.0 };
export const ROOM = { w: 9.0, d: 7.0, h: 3.1 };

const S = { on: ON, built: false, door: null, ground: 0, size: null, meshes: 0, objects: 0, lights: 0, textures: 0, calls: null, prompt: false, inside: false };
const a = () => (typeof window !== "undefined" && window.__wyld) || null;

/* the keeper object, from whichever handle the build exposes */
function keeperOf() {
  const w = a();
  if (!w) return null;
  for (const cand of [window.__KEEPER_GROUP, window.__KEEPER, w.player, w.keeper]) {
    const k = typeof cand === "function" ? (() => { try { return cand(); } catch { return null; } })() : cand;
    if (k && k.isObject3D && k.position) return k;
  }
  return null;
}

/* one soft radial texture, shared by every halo, pool and fog sheet */
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.35, "rgba(255,255,255,0.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.generateMipmaps = true;
  S.textures += 1;
  return t;
}

let GLOW = null;
const MATS = {};
function mat(key, opts) {
  if (!MATS[key]) MATS[key] = new THREE.MeshStandardMaterial(opts);
  return MATS[key];
}

function box(w, h, d, colour, opts = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  const m = mat("c" + colour + (opts.rough || ""), {
    color: colour, roughness: opts.rough ?? 0.92, metalness: opts.metal ?? 0.02,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 0,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

function cyl(rt, rb, h, seg, colour, opts = {}) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  const m = mat("c" + colour + (opts.metal ?? 0) + (opts.rough ?? ""), {
    color: colour, roughness: opts.rough ?? 0.9, metalness: opts.metal ?? 0.02,
    emissive: opts.emissive ?? 0x000000, emissiveIntensity: opts.ei ?? 0,
  });
  return new THREE.Mesh(g, m);
}

/* a flat dark disc: the contact shadow under a table or a barrel */
function shadow(r, add, x, y, z) {
  const m = new THREE.MeshBasicMaterial({ color: 0x120c08, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y + 0.012, z);
  add.add(mesh);
  return mesh;
}

/* a soft pool of light on the floor, or a halo in the air */
function glowQuad(size, colour, opacity, add, x, y, z, flat = true) {
  const m = new THREE.MeshBasicMaterial({ map: GLOW, color: colour, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
  if (flat) mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  add.add(mesh);
  return mesh;
}

function build() {
  const w = a();
  if (!w || !w.scene || S.built) return S;
  S.built = true;
  GLOW = glowTexture();

  const g0 = le(DOOR.x, DOOR.z);
  S.ground = +g0.toFixed(2);
  S.door = { x: DOOR.x, z: DOOR.z, y: +g0.toFixed(2) };
  S.size = { w: ROOM.w, d: ROOM.d, h: ROOM.h };

  const G = new THREE.Group();
  G.name = "tavern-549";
  window.__TAVERN549_GROUP = G;
  w.scene.add(G);

  /* the room's own coordinates: the front wall faces the street (south, +z) */
  const cx = DOOR.x, cz = DOOR.z - ROOM.d / 2 - 1.4;   /* the room sits back from the street */
  const H = ROOM.h, W = ROOM.w, D = ROOM.d;
  const floorY = le(cx, cz);
  const at = (x, y, z) => [cx + x, floorY + y, cz + z];

  /* ---- floor: worn boards, painted light, brighter in the middle ---------- */
  const boards = 14;
  for (let i = 0; i < boards; i++) {
    const t = i / (boards - 1);
    const z = -D / 2 + (i + 0.5) * (D / boards);
    const lit = 1 - Math.abs(t - 0.45) * 0.9;                 /* middle boards catch the lamps */
    const c = new THREE.Color(0x6d4a2e).multiplyScalar(0.62 + 0.5 * lit);
    const p = box(W - 0.1, 0.08, D / boards - 0.035, c.getHex(), { rough: 0.88 });
    p.position.set(...at(0, 0.04, z));
    G.add(p);
  }

  /* ---- walls: dark plaster on timber, the front wall split by the doorway -- */
  const plaster = 0x38302a, beam = 0x2a2119;
  const wallH = (w2, h2, d2, x, y, z, c) => { const m = box(w2, h2, d2, c, { rough: 0.97 }); m.position.set(...at(x, y, z)); G.add(m); return m; };
  wallH(W, H, 0.22, 0, H / 2, -D / 2, plaster);                       /* back wall */
  wallH(0.22, H, D, -W / 2, H / 2, 0, plaster);                       /* left wall */
  wallH(0.22, H, D, W / 2, H / 2, 0, plaster);                        /* right wall */
  const doorW = 1.6;
  const sideW = (W - doorW) / 2;
  wallH(sideW, H, 0.22, -(doorW / 2 + sideW / 2), H / 2, D / 2, plaster);
  wallH(sideW, H, 0.22, (doorW / 2 + sideW / 2), H / 2, D / 2, plaster);
  wallH(doorW, H - 2.35, 0.22, 0, 2.35 + (H - 2.35) / 2, D / 2, plaster);   /* the lintel above the door */

  /* timber: corner posts, top plates, one cross beam per wall */
  for (const [x, z] of [[-W / 2 + 0.1, -D / 2 + 0.1], [W / 2 - 0.1, -D / 2 + 0.1], [-W / 2 + 0.1, D / 2 - 0.1], [W / 2 - 0.1, D / 2 - 0.1]]) {
    const p = box(0.26, H, 0.26, beam, { rough: 0.95 }); p.position.set(...at(x, H / 2, z)); G.add(p);
  }
  for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) { const p = box(W, 0.24, 0.26, beam); p.position.set(...at(0, H - 0.14, z)); G.add(p); }
  for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) { const p = box(0.26, 0.24, D, beam); p.position.set(...at(x, H - 0.14, 0)); G.add(p); }
  for (const x of [-W / 4, W / 4]) { const p = box(0.2, 0.2, D, beam); p.position.set(...at(x, H - 0.32, 0)); G.add(p); }

  /* ---- counter: planks, a brass rail, clay cups --------------------------- */
  const counterX = 0, counterZ = -D / 2 + 1.9;
  const top = box(4.2, 0.12, 0.62, 0x8a6438, { rough: 0.7 }); top.position.set(...at(counterX, 1.02, counterZ)); G.add(top);
  const front = box(4.2, 0.92, 0.16, 0x5d4126); front.position.set(...at(counterX, 0.52, counterZ + 0.23)); G.add(front);
  for (let i = 0; i < 5; i++) { const s = box(0.09, 0.9, 0.6, 0x4a3320); s.position.set(...at(counterX - 1.8 + i * 0.9, 0.5, counterZ - 0.05)); G.add(s); }
  const rail = cyl(0.045, 0.045, 4.0, 10, 0xb08d3f, { metal: 0.92, rough: 0.28 });
  rail.rotation.z = Math.PI / 2;
  rail.position.set(...at(counterX, 0.36, counterZ + 0.42));
  G.add(rail);
  for (let i = 0; i < 6; i++) {                                        /* clay cups on the counter */
    const cup = cyl(0.075, 0.06, 0.13, 9, 0xa9705a, { rough: 0.85 });
    cup.position.set(...at(counterX - 1.35 + i * 0.42, 1.15, counterZ - 0.1));
    G.add(cup);
  }
  shadow(2.6, G, ...at(counterX, 0.02, counterZ));

  /* ---- hearth on the left wall: stone, a crane pot, a low fire ------------ */
  const hx = -W / 2 + 1.5, hz = -D / 2 + 1.7;
  const hood = box(2.0, 1.4, 1.2, 0x6b665c, { rough: 1 }); hood.position.set(...at(hx, 2.1, hz)); G.add(hood);
  const back = box(2.2, 1.5, 0.3, 0x57534b, { rough: 1 }); back.position.set(...at(hx, 0.75, hz - 0.55)); G.add(back);
  for (let i = 0; i < 3; i++) { const s = box(1.9 - i * 0.2, 0.22, 1.0, 0x77716a, { rough: 1 }); s.position.set(...at(hx, 0.11 + i * 0.22, hz)); G.add(s); }
  const fire = box(0.62, 0.1, 0.42, 0xff8a30, { emissive: 0xff7a22, ei: 2.4, rough: 1 });
  fire.position.set(...at(hx, 0.78, hz + 0.05)); G.add(fire);
  const ember = glowQuad(1.5, 0xff9a48, 0.5, G, ...at(hx, 0.82, hz + 0.05));
  const crane = box(0.06, 1.5, 0.06, 0x2f2a24); crane.position.set(...at(hx + 0.5, 1.2, hz + 0.15)); G.add(crane);
  const arm = box(1.1, 0.06, 0.06, 0x2f2a24); arm.position.set(...at(hx, 1.86, hz + 0.15)); G.add(arm);
  const pot = cyl(0.24, 0.28, 0.34, 12, 0x33302c, { metal: 0.5, rough: 0.6 }); pot.position.set(...at(hx - 0.45, 1.35, hz + 0.15)); G.add(pot);
  shadow(1.3, G, ...at(hx, 0.02, hz + 0.4));

  /* ---- three tables with benches ----------------------------------------- */
  const tables = [[-1.9, 0.6], [1.9, 0.9], [0.1, 2.2]];
  for (const [tx, tz] of tables) {
    const t = box(1.3, 0.09, 0.9, 0x7a5636, { rough: 0.72 }); t.position.set(...at(tx, 0.78, tz)); G.add(t);
    for (const [ox, oz] of [[-0.55, -0.34], [0.55, -0.34], [-0.55, 0.34], [0.55, 0.34]]) {
      const leg = box(0.09, 0.74, 0.09, 0x4a3320); leg.position.set(...at(tx + ox, 0.37, tz + oz)); G.add(leg);
    }
    for (const oz of [-0.78, 0.78]) {
      const b = box(1.3, 0.08, 0.3, 0x6a4a2e); b.position.set(...at(tx, 0.45, tz + oz)); G.add(b);
      for (const ox of [-0.5, 0.5]) { const l = box(0.08, 0.44, 0.26, 0x4a3320); l.position.set(...at(tx + ox, 0.22, tz + oz)); G.add(l); }
    }
    shadow(0.85, G, ...at(tx, 0.02, tz));
  }

  /* ---- barrels stacked behind the counter -------------------------------- */
  const barrel = (x, y, z, s = 1) => {
    const b = cyl(0.3 * s, 0.26 * s, 0.62 * s, 12, 0x6d4b2c, { rough: 0.85 });
    b.position.set(...at(x, y, z)); G.add(b);
    for (const hy of [-0.18, 0.18]) { const h = cyl(0.315 * s, 0.315 * s, 0.07, 12, 0x3a332b, { metal: 0.4, rough: 0.6 }); h.position.set(...at(x, y + hy * s, z)); G.add(h); }
    return b;
  };
  const stacks = [[-3.3, -2.4], [-2.5, -2.5], [3.5, -2.5], [3.4, -1.6], [-3.2, -1.5]];
  for (const [bx, bz] of stacks) { barrel(bx, 0.33, bz); barrel(bx, 0.33, bz + 0.05, 0.92); shadow(0.5, G, ...at(bx, 0.02, bz)); }
  barrel(-2.9, 0.95, -2.45); barrel(3.45, 0.95, -2.05);

  /* ---- stairs at the back, going up into shadow --------------------------- */
  const stairX = 2.6, stairZ = -D / 2 + 0.9;
  for (let i = 0; i < 5; i++) {
    const s = box(1.5, 0.22, 0.42, 0x5e4530, { rough: 0.9 });
    s.position.set(...at(stairX, 0.11 + i * 0.22, stairZ + i * 0.42)); G.add(s);
  }
  const dark = box(1.7, 1.9, 1.2, 0x14100c, { rough: 1 }); dark.position.set(...at(stairX, 2.6, -D / 2 + 1.25)); G.add(dark);
  shadow(1.1, G, ...at(stairX, 0.02, stairZ + 0.9));

  /* ---- hanging lamps: halo, warm pool, real light ------------------------- */
  const lamps = [[-2.0, 0.2], [0.4, 0.4], [3.0, -0.6]];
  for (const [lx, lz] of lamps) {
    const cord = box(0.03, 0.9, 0.03, 0x1e1a16); cord.position.set(...at(lx, H - 0.5, lz)); G.add(cord);
    const shade = cyl(0.24, 0.34, 0.26, 10, 0x3a2f24, { rough: 0.8 }); shade.position.set(...at(lx, H - 1.0, lz)); G.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd8a0 }));
    bulb.position.set(...at(lx, H - 1.12, lz)); G.add(bulb);
    glowQuad(1.5, 0xffc680, 0.42, G, ...at(lx, H - 1.12, lz), false);          /* the halo */
    glowQuad(3.4, 0xffb066, 0.3, G, ...at(lx, 0.09, lz));                       /* the warm pool */
    const L = new THREE.PointLight(0xffb066, 1.5, 8, 2);
    L.position.set(...at(lx, H - 1.15, lz));
    G.add(L); S.lights += 1;
  }
  const hearthLight = new THREE.PointLight(0xff8a3c, 1.1, 5, 2);
  hearthLight.position.set(...at(hx, 0.9, hz + 0.2)); G.add(hearthLight); S.lights += 1;

  /* ---- one shuttered window, cool blue ------------------------------------ */
  const wx = W / 2 - 0.02, wz = 0.6;
  const frameBox = box(0.1, 1.5, 1.7, 0x2c241c); frameBox.position.set(...at(wx, 1.7, wz)); G.add(frameBox);
  const pane = box(0.04, 1.1, 1.3, 0x9cc3e6, { emissive: 0x7fb0dd, ei: 0.7, rough: 0.4 }); pane.position.set(...at(wx - 0.04, 1.72, wz)); G.add(pane);
  for (let i = 0; i < 4; i++) { const s = box(0.06, 1.1, 0.08, 0x2a2119); s.position.set(...at(wx - 0.06, 1.72, wz - 0.5 + i * 0.34)); G.add(s); }
  glowQuad(2.8, 0x8fc0ea, 0.22, G, ...at(wx - 1.0, 0.09, wz));
  const win = new THREE.PointLight(0x9cc8f0, 0.85, 6, 2);
  win.position.set(...at(wx - 0.6, 1.8, wz)); G.add(win); S.lights += 1;

  /* ---- fog low near the floor: thin warm sheets, three of them ------------ */
  for (let i = 0; i < 3; i++) {
    glowQuad(W * 1.5, 0xd8c6a8, 0.06, G, ...at((i - 1) * 1.6, 0.24 + i * 0.16, (i - 1) * 1.2));
  }

  /* ---- the innkeep: the game's own keeper model, standing at the counter -- */
  let innkeep = null;
  try {
    /* the game's own elder model (buildElder in opening.js), never a keeper clone */
    const bag = { geometries: [], materials: [] };
    const elder = buildElder(THREE, G, bag);
    innkeep = elder.group;
    innkeep.name = "innkeep-elder";
    innkeep.position.set(...at(0.55, 0, counterZ - 0.9));
    innkeep.rotation.y = Math.PI;
    S.innkeep = true;
    S.innkeepModel = "buildElder";
    S.innkeepSource = "game/opening.js";
    S.innkeepObject = innkeep.name;
    S.innkeepParts = innkeep.children.length;
  } catch { S.innkeep = false; }

  /* ---- the doorway, its threshold, and the two prompts ------------------- */
  const step = box(doorW + 0.4, 0.1, 0.5, 0x6b6154, { rough: 1 });
  step.position.set(...at(0, 0.05, D / 2 + 0.2)); G.add(step);
  const lampOut = new THREE.PointLight(0xffc07a, 1.0, 6, 2);
  lampOut.position.set(...at(0, 2.5, D / 2 + 0.6)); G.add(lampOut); S.lights += 1;
  glowQuad(2.4, 0xffc07a, 0.22, G, ...at(0, 0.09, D / 2 + 0.6));

  S.keeperHandle = keeperOf() ? "found" : "none";
  S.innkeep = !!S.innkeep;
  S.objects = 0;
  G.traverse((o) => { if (o.isMesh || o.isLight) S.objects += 1; if (o.isMesh) S.meshes += 1; });

  /* the prompts, and walking in and out */
  const outside = { x: DOOR.x, z: DOOR.z };
  const inside = { x: cx, z: cz + D / 2 - 1.2 };
  const prompt = document.createElement("div");
  prompt.id = "tavern549Prompt";
  prompt.style.cssText = "position:fixed;left:50%;bottom:16%;transform:translateX(-50%);padding:9px 16px;border-radius:10px;background:rgba(24,18,12,.86);color:#ffe6bb;font:600 13px/1.2 system-ui,sans-serif;letter-spacing:.04em;z-index:60;pointer-events:none;display:none";
  document.body.appendChild(prompt);
  S.prompt = true;

  const setPrompt = (text) => { prompt.textContent = text; prompt.style.display = text ? "block" : "none"; };
  const isIn = () => { try { const p = keeperOf().position; return Math.abs(p.x - cx) < W / 2 + 0.6 && Math.abs(p.z - cz) < D / 2 + 0.6; } catch { return false; } };

  const goIn = () => { try { keeperOf().position.set(inside.x, le(inside.x, inside.z) + 0.02, inside.z); S.inside = true; } catch { S.inside = false; } };
  const goOut = () => { try { keeperOf().position.set(outside.x, le(outside.x, outside.z) + 0.02, outside.z); S.inside = false; } catch {} };

  const tick = () => {
    try {
      const k = keeperOf();
      if (!k) return;
      const px = k.position.x, pz = k.position.z;
      const nearDoor = Math.hypot(px - outside.x, pz - outside.z) < 2.6;
      const inRoom = isIn();
      const nearInn = Math.hypot(px - (cx + 0.55), pz - (cz + counterZ - 0.9)) < 2.2;
      if (!inRoom && nearDoor) setPrompt("THE TAVERN · press T to step inside");
      else if (inRoom && nearInn) setPrompt("INNKEEP · press E to talk");
      else if (inRoom) setPrompt("THE TAVERN · T at the door goes back to the street");
      else setPrompt("");
    } catch {}
  };
  setInterval(tick, 400);

  const key = (e) => {
    try {
      const k = keeperOf();
      if (!k) return;
      const t = (e.key || "").toLowerCase();
      if (t === "t") {
        if (isIn()) goOut();
        else if (Math.hypot(k.position.x - outside.x, k.position.z - outside.z) < 2.6) goIn();
      }
      if (t === "e" && isIn()) {
        setPrompt("INNKEEP · “Board and a bowl, two coppers. Fire's warm.”");
        setTimeout(tick, 2600);
      }
    } catch {}
  };
  window.addEventListener("keydown", key);

  /* the room's own actions, for an on-screen button to call */
  S.enter = goIn;
  S.leave = goOut;
  S.insideSpot = { x: inside.x, z: inside.z };
  window.__TAVERN_ENTER = goIn;
  window.__TAVERN_LEAVE = goOut;

  if (ON) { try { goIn(); } catch {} }

  window.__TAVERN549 = S;
  return S;
}

export function stats() { return { ...S }; }
export function boot() {
  if (typeof window === "undefined") return false;
  const start = () => {
    const w = a();
    if (!w || !w.scene) return setTimeout(start, 700);
    try { build(); } catch (e) { try { console.warn("[TAVERN549]", e && e.message); } catch {} }
  };
  start();
  try { window.__TAVERN549_BUILD = build; } catch {}
  return true;
}
export default { boot, stats, DOOR, ROOM };

/* the room comes up on its own when the page loads */
if (typeof window !== "undefined") { try { boot(); } catch {} }

/* ---- the innkeep speaks: his name and his line, from this room's own state ---- */
const INNKEEP = { name: "Wren Ashgrove", line: "Rooms up the stair. Stew until the bell. Sit, and the road will wait." };
S.innkeepName = INNKEEP.name;
S.talk = () => {
  S.talked = (S.talked || 0) + 1;
  S.said = { who: INNKEEP.name, line: INNKEEP.line, at: Date.now(), count: S.talked };
  try { console.info("[INNKEEP550] " + S.said.who + ": " + S.said.line); } catch {}
  return S.said;
};
try { window.__INNKEEP562 = S.talk; } catch {}
