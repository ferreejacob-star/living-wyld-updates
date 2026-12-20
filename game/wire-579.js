/* Build 579 — wire the drawn art in.

   Nothing new is painted here. Every piece is geometry built from the approved
   sheets' shapes and colours, added to the world the game already draws:

   1. ten people, each its own build, standing at its own place;
   2. four rooms you walk into, beside the tavern's own room;
   3. props by region, merged to one mesh each;
   4. weather by region and hour, with its own cost measured;
   5. the frame sheet on the menus, the dex, the bracket and the status card.

   Sound and voices are build 579's other half, in audio-508.js.

   window.__WIRE579 · ?wire579=0 keeps it all out
*/
import * as THREE from "three";

const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("wire579") === "0";

const S = {
  on: !OFF, built: false, tries: 0,
  npcs: [], rooms: [], propRegions: {}, weather: {},
  costs: { frameOn: null, frameOff: null, updateMs: null, count: 0, reduced: 0 },
  ui: { screens: [] }, nearest: null, lines: 0,
};

const A = () => (typeof window !== "undefined" && window.__wyld) || null;
const THREE_OK = !!THREE && !!THREE.BoxGeometry;
const ground = (x, z) => { try { const a = A(); const y = a && a.groundAt ? a.groundAt(x, z) : 0; return Number.isFinite(y) ? y : 0; } catch { return 0; } };
const keeper = () => { try { const a = A(); const p = a && a.player; return p && p.pos ? p.pos : null; } catch { return null; } };
const zoneOf = (id) => { try { const a = A(); return (a && a.ZONES || []).find((z) => z && z.id === id) || null; } catch { return null; } };

/* ---------------- merged geometry: one mesh, one draw call ---------------- */

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.02 });
const MAT_BRIGHT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.15 });

const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

/* a part: geometry, colour, and where it sits */
function part(geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const m = new THREE.Matrix4();
  const qt = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
  m.compose(new THREE.Vector3(x || 0, y || 0, z || 0), qt, new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  g.applyMatrix4(m);
  const n = g.attributes.position.count;
  const c = lin(hex);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

const B = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const C = (rt, rb, h, seg) => new THREE.CylinderGeometry(rt, rb, h, seg || 8);
const Sp = (r, seg) => new THREE.SphereGeometry(r, seg || 8, Math.max(4, (seg || 8) - 2));
const Co = (r, h, seg) => new THREE.ConeGeometry(r, h, seg || 8);

/* join parts into one mesh */
function merge(parts, name, bright) {
  let total = 0;
  for (const g of parts) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3);
  let o = 0;
  for (const g of parts) {
    const p = g.attributes.position.array, nn = g.attributes.normal.array, cc = g.attributes.color.array;
    pos.set(p, o * 3); nor.set(nn, o * 3); col.set(cc, o * 3);
    o += g.attributes.position.count;
    g.dispose();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, bright ? MAT_BRIGHT : MAT);
  mesh.name = name;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/* ---------------- 1. the ten people ---------------- */

const SKIN = 0xd8ab88, SKIN2 = 0xa8764f, SKIN3 = 0xe8c3a2;

/* every person is built from the same small set of parts, but the parts, the
   heights and the clothes are each their own. One mesh each. */
const LOOKS = {
  "villager-woman": { h: 1.62, build: 0.92, skin: SKIN3, hair: 0x6b3f22, dress: 0x7a4b5e, trim: 0xc9a05c, apron: 0xd9cba8, long: true, bun: true },
  "villager-man": { h: 1.74, build: 1.06, skin: SKIN2, hair: 0x3a2a1c, dress: 0x4b5c48, trim: 0x8a6a3c, trousers: 0x4a4038, cap: true },
  "child-boy": { h: 1.06, build: 0.8, skin: SKIN, hair: 0x2c1c10, dress: 0x8a5a3a, trousers: 0x3f4a5a, short: true },
  "child-girl": { h: 1.0, build: 0.76, skin: SKIN3, hair: 0x8a5a24, dress: 0xb0784f, trim: 0xe0cf9a, braids: true, short: true },
  "town-guard": { h: 1.8, build: 1.12, skin: SKIN2, hair: 0x2a2018, dress: 0x2f3d52, trim: 0xb08a3c, metal: true, helmet: true, spear: true, shield: true },
  merchant: { h: 1.7, build: 1.16, skin: SKIN2, hair: 0x241a12, dress: 0x6a3f2c, trim: 0xc9a05c, coat: true, cap: true, purse: true },
  "guild-clerk": { h: 1.71, build: 0.88, skin: SKIN, hair: 0x1f1a16, dress: 0x2c2a3c, trim: 0x9a8ac0, coat: true, spectacles: true, ledger: true },
  "kin-trainer": { h: 1.79, build: 1.14, skin: 0xb9825a, hair: 0x1c1410, dress: 0x4a3a2c, trim: 0xd0a24c, sleeveless: true, gloves: true, whistle: true },
  innkeep: { h: 1.68, build: 1.02, skin: SKIN3, hair: 0x8a7a62, dress: 0x5a4636, apron: 0xd9cba8, towel: true, ladle: true },
  "maren-vail": { h: 1.7, build: 0.9, skin: SKIN, hair: 0x2b2320, dress: 0x33505a, trim: 0xc9b15c, cloak: true, hat: true, cutlass: true },
};

function person(id) {
  const L = LOOKS[id];
  const k = L.h / 1.72;
  const w = L.build * k;
  const P = [];
  const legH = (L.short ? 0.34 : 0.78) * k;
  const torsoH = (L.short ? 0.3 : 0.52) * k;
  const headR = (L.short ? 0.135 : 0.115) * k;

  /* legs: two, or a skirt over them */
  if (L.dress && !L.trousers) {
    P.push(part(Co(0.26 * w, legH + 0.2, 8), L.dress, 0, legH * 0.55, 0, 0, 0, 0, 1, 1, 1));
  } else {
    for (const sx of [-1, 1]) P.push(part(C(0.075 * w, 0.085 * w, legH, 6), L.trousers || L.dress, sx * 0.085 * w, legH / 2, 0));
  }
  /* boots */
  for (const sx of [-1, 1]) P.push(part(B(0.13 * w, 0.09 * k, 0.2 * k), 0x2e2218, sx * 0.085 * w, 0.045 * k, 0.02 * k));

  /* torso */
  const torsoY = legH + torsoH / 2;
  P.push(part(C(0.19 * w, 0.2 * w, torsoH, 8), L.dress, 0, torsoY, 0));
  /* a belt or trim */
  P.push(part(C(0.205 * w, 0.205 * w, 0.05 * k, 8), L.trim || 0x3a2a1a, 0, legH + 0.03 * k, 0));
  /* apron, a flat panel at the front */
  if (L.apron) P.push(part(B(0.24 * w, torsoH * 0.9, 0.02), L.apron, 0, torsoY - 0.03 * k, 0.2 * w));
  /* a coat opens at the front: two panels, so the silhouette is not a tube */
  if (L.coat) for (const sx of [-1, 1]) P.push(part(B(0.11 * w, torsoH * 1.25, 0.03), L.dress, sx * 0.12 * w, torsoY - 0.06 * k, 0.19 * w, 0, 0, sx * 0.06));
  /* a cloak behind */
  if (L.cloak) P.push(part(B(0.36 * w, torsoH * 1.9, 0.04), 0x233c46, 0, torsoY - 0.12 * k, -0.16 * w, 0.06, 0, 0));

  /* arms */
  const armY = legH + torsoH - 0.06 * k;
  for (const sx of [-1, 1]) {
    P.push(part(C(0.06 * w, 0.055 * w, torsoH * 0.95, 6), L.sleeveless ? L.skin : L.dress, sx * 0.235 * w, armY - torsoH * 0.36, 0.01, 0, 0, sx * 0.1));
    P.push(part(Sp(0.058 * w, 6), L.skin, sx * 0.255 * w, armY - torsoH * 0.86, 0.02));
  }
  if (L.gloves) for (const sx of [-1, 1]) P.push(part(B(0.1 * w, 0.1 * k, 0.1 * w), 0x4a3222, sx * 0.255 * w, armY - torsoH * 0.86, 0.02));

  /* neck and head */
  const headY = legH + torsoH + headR + 0.035 * k;
  P.push(part(C(0.055 * w, 0.06 * w, 0.07 * k, 6), L.skin, 0, headY - headR - 0.02 * k, 0));
  P.push(part(Sp(headR, 8), L.skin, 0, headY, 0, 0, 0, 0, 1, 1.08, 1));
  /* hair: cap, long fall, bun or braids */
  P.push(part(Sp(headR * 1.03, 8), L.hair, 0, headY + headR * 0.22, -0.01, 0, 0, 0, 1, 0.72, 1));
  if (L.long) P.push(part(B(0.2 * w, 0.34 * k, 0.1), L.hair, 0, headY - 0.16 * k, -headR * 0.9));
  if (L.bun) P.push(part(Sp(0.075 * k, 6), L.hair, 0, headY + headR * 0.5, -headR * 0.75));
  if (L.braids) for (const sx of [-1, 1]) P.push(part(C(0.035 * k, 0.03 * k, 0.26 * k, 5), L.hair, sx * headR * 0.85, headY - 0.14 * k, 0.02));
  if (L.cap) P.push(part(C(0.13 * k, 0.14 * k, 0.1 * k, 8), L.hair, 0, headY + headR * 0.75, 0));
  if (L.hat) {
    P.push(part(C(0.2 * k, 0.2 * k, 0.02 * k, 10), 0x2b3a40, 0, headY + headR * 0.86, 0));
    P.push(part(C(0.11 * k, 0.13 * k, 0.12 * k, 8), 0x2b3a40, 0, headY + headR * 0.98, 0));
  }
  if (L.helmet) {
    P.push(part(Sp(headR * 1.12, 8), 0x8a8f98, 0, headY + headR * 0.18, 0, 0, 0, 0, 1, 0.9, 1));
    P.push(part(B(0.04 * k, 0.16 * k, 0.02), 0x8a8f98, 0, headY - 0.01, headR * 1.02));
  }
  if (L.spectacles) for (const sx of [-1, 1]) P.push(part(C(0.035 * k, 0.035 * k, 0.006, 6), 0xd8d0b0, sx * headR * 0.4, headY + 0.01, headR * 0.92, Math.PI / 2, 0, 0));
  /* eyes, so the face has a front */
  for (const sx of [-1, 1]) P.push(part(Sp(headR * 0.12, 5), 0x241a12, sx * headR * 0.32, headY + 0.012, headR * 0.92));

  /* the thing in the hands, per person */
  if (L.spear) {
    P.push(part(C(0.02, 0.02, 1.95 * k, 6), 0x6a4a2e, 0.3 * w, 0.95 * k, 0.06));
    P.push(part(Co(0.05, 0.22 * k, 6), 0x9aa0a8, 0.3 * w, 1.92 * k, 0.06));
  }
  if (L.shield) P.push(part(C(0.28 * k, 0.28 * k, 0.04, 10), 0x5a3a22, -0.32 * w, 0.95 * k, 0.16, Math.PI / 2, 0, 0));
  if (L.purse) P.push(part(Sp(0.1 * k, 6), 0x8a6a2c, 0.2 * w, legH + 0.05, 0.14 * w));
  if (L.ledger) P.push(part(B(0.24 * k, 0.3 * k, 0.06), 0x6a4a2a, 0.2 * w, 0.95 * k, 0.16, 0, 0, -0.4));
  if (L.whistle) P.push(part(C(0.02, 0.02, 0.05, 5), 0xc9b15c, 0.24 * w, 1.28 * k, 0.1));
  if (L.towel) P.push(part(B(0.14 * k, 0.3 * k, 0.02), 0xd9cba8, 0.18 * w, 0.86 * k, 0.14));
  if (L.ladle) P.push(part(C(0.015, 0.015, 0.42 * k, 5), 0x6a5a44, -0.3 * w, 0.9 * k, 0.08));
  if (L.cutlass) {
    P.push(part(B(0.05, 0.62 * k, 0.02), 0xb8bec6, 0.3 * w, 0.86 * k, 0.1, 0, 0, -0.2));
  }

  return merge(P, "npc-579:" + id, false);
}

/* where each person stands. The town moves around the tavern's own door, the ranch
   around the yard, the coast at the quay the manifest names. */
function places() {
  const t = (() => { try { return (window.__TAVERN549 && window.__TAVERN549.door) || { x: 21.5, z: -9 }; } catch { return { x: 21.5, z: -9 }; } })();
  const yard = (() => { try { return A() && A().YARD ? A().YARD : null; } catch { return null; } })();
  const yx = yard && Number.isFinite(yard.x) ? yard.x : -60;
  const yz = yard && Number.isFinite(yard.z) ? yard.z : 0;
  const coast = zoneOf("sea");
  const cx = coast && Number.isFinite(coast.x) ? coast.x + 60 : 2100;
  return {
    town: { x: t.x, z: t.z },
    ranch: { x: yx, z: yz },
    coast: { x: cx, z: 6 },
    spots: {
      "villager-woman": { x: t.x - 9.5, z: t.z + 3.0, place: "Lantern Row, the east street" },
      "villager-man": { x: t.x - 12.0, z: t.z + 7.5, place: "Lantern Row, by the well" },
      "child-boy": { x: t.x - 7.0, z: t.z + 6.5, place: "Lantern Row, the open ground" },
      "child-girl": { x: t.x - 6.0, z: t.z + 7.6, place: "Lantern Row, the open ground" },
      "town-guard": { x: t.x + 1.0, z: t.z + 12.5, place: "the town gate" },
      merchant: { x: t.x + 8.5, z: t.z + 2.0, place: "the market stalls" },
      "guild-clerk": { x: t.x + 14.0, z: t.z - 12.0, place: "the guild hall door" },
      "kin-trainer": { x: yx + 8.0, z: yz + 6.0, place: "the ranch training ground" },
      innkeep: { x: t.x + 0.55, z: t.z - 7.3, place: "behind the tavern bar" },
      "maren-vail": { x: cx, z: 6, place: "Saltmarsh Quay, the tide flats" },
    },
  };
}

const LINES = {
  "villager-woman": "Mind the puddles, keeper. The lamps are lit and the bread is out.",
  "villager-man": "Well water is cold and free. Take a cup and no one will say a word.",
  "child-boy": "I saw a kin with two tails! It ran when I looked at it.",
  "child-girl": "Do you have a kin? Can I see it? Just one look?",
  "town-guard": "Gate is open till dusk. After that you knock, and I look at your face first.",
  merchant: "Goods from three roads. Fair weights, honest prices, and no haggling before noon.",
  "guild-clerk": "Rank, board, and payment. Give me your name and I will find your line.",
  "kin-trainer": "Feet apart. Lead the kin with your shoulder, not your hand.",
  innkeep: "Board and a bowl, two coppers. The fire is warm and the stew is thicker than it looks.",
  "maren-vail": "Tide is turning. If you have business on the flats, have it now.",
};

const ACTION = {
  merchant: "Trade", "kin-trainer": "Train", innkeep: "Rest", "guild-clerk": "Read the board", "town-guard": "Ask about the gate",
};

function buildNpcs() {
  const a = A();
  const G = new THREE.Group();
  G.name = "npcs-579";
  a.scene.add(G);
  const P = places();
  for (const id of Object.keys(LOOKS)) {
    const spot = P.spots[id];
    const mesh = person(id);
    const y = ground(spot.x, spot.z);
    mesh.position.set(spot.x, y, spot.z);
    mesh.updateMatrix();
    G.add(mesh);
    S.npcs.push({ id, name: NAME[id], mesh, x: spot.x, z: spot.z, place: spot.place, action: ACTION[id] || "Talk", line: LINES[id], facing: 0 });
  }
  S.group = G;
}

const NAME = {
  "villager-woman": "Ilse", "villager-man": "Halvard", "child-boy": "Tam", "child-girl": "Nell",
  "town-guard": "Sergeant Bree", merchant: "Sabir", "guild-clerk": "Oren", "kin-trainer": "Vessa",
  innkeep: "Wren Ashgrove", "maren-vail": "Maren Vail",
};

/* ---------------- 2. the four rooms ---------------- */

const ROOMS579 = [
  {
    id: "shop", name: "The General Shop", w: 7.2, d: 5.6, h: 3.0, dx: 10.5, dz: -3.5,
    floor: 0x5b4128, wall: 0x4a423a, trim: 0x2c231a, npc: "merchant",
    line: "Sacks of grain, a counter, a scale, and the smell of rope.",
    props: ["counter", "shelf", "sack", "crate", "scale", "lamp"],
  },
  {
    id: "hall", name: "The Guild Hall", w: 8.4, d: 6.4, h: 3.4, dx: 14.0, dz: -14.0,
    floor: 0x4a4640, wall: 0x3c3a38, trim: 0x242220, npc: "guild-clerk",
    line: "A long board, a ledger desk, benches, and a bell nobody rings.",
    props: ["desk", "board", "bench", "banner", "bell", "lamp"],
  },
  {
    id: "cottage", name: "The Cottage", w: 6.2, d: 5.2, h: 2.8, dx: -9.5, dz: 6.0,
    floor: 0x6a4a2e, wall: 0x5a5046, trim: 0x2e241a, npc: "villager-woman",
    line: "A bed, a hearth, a table set for two, and pegs by the door.",
    props: ["bed", "hearth", "table", "stool", "chest", "lamp"],
  },
  {
    id: "guardroom", name: "The Gate Guardroom", w: 6.6, d: 5.2, h: 2.9, dx: 1.0, dz: 12.5,
    floor: 0x3e3a34, wall: 0x35322d, trim: 0x211f1c, npc: "town-guard",
    line: "A rack of spears, a table with a lamp, two cells, and a cold grate.",
    props: ["rack", "table", "cell", "grate", "lamp", "crate"],
  },
];

function roomParts(R, cx, cz, y0) {
  const P = [];
  const W = R.w, D = R.d, H = R.h;
  const at = (x, y, z) => [cx + x, y0 + y, cz + z];
  /* floor */
  P.push(part(B(W, 0.1, D), R.floor, ...at(0, 0.05, 0)));
  /* walls, with a door gap in the front */
  const dw = 1.6, side = (W - dw) / 2;
  P.push(part(B(W, H, 0.2), R.wall, ...at(0, H / 2, -D / 2)));
  P.push(part(B(0.2, H, D), R.wall, ...at(-W / 2, H / 2, 0)));
  P.push(part(B(0.2, H, D), R.wall, ...at(W / 2, H / 2, 0)));
  P.push(part(B(side, H, 0.2), R.wall, ...at(-(dw / 2 + side / 2), H / 2, D / 2)));
  P.push(part(B(side, H, 0.2), R.wall, ...at(dw / 2 + side / 2, H / 2, D / 2)));
  P.push(part(B(dw, H - 2.3, 0.2), R.wall, ...at(0, 2.3 + (H - 2.3) / 2, D / 2)));
  /* ceiling: keeps the outside out */
  P.push(part(B(W, 0.12, D), R.trim, ...at(0, H, 0)));
  /* beams */
  for (const z of [-D / 2 + 0.1, D / 2 - 0.1]) P.push(part(B(W, 0.2, 0.22), R.trim, ...at(0, H - 0.12, z)));
  for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) P.push(part(B(0.22, 0.2, D), R.trim, ...at(x, H - 0.12, 0)));
  /* the door frame */
  for (const sx of [-1, 1]) P.push(part(B(0.12, 2.3, 0.24), 0x2a1f16, ...at(sx * dw / 2, 1.15, D / 2)));
  P.push(part(B(dw + 0.24, 0.14, 0.24), 0x2a1f16, ...at(0, 2.36, D / 2)));
  /* threshold */
  P.push(part(B(dw + 0.3, 0.08, 0.5), 0x6b6154, ...at(0, 0.04, D / 2 + 0.2)));

  const has = (n) => R.props.indexOf(n) >= 0;
  /* the counter: the shop, and the tavern's own are the same shape */
  if (has("counter")) {
    P.push(part(B(3.4, 0.12, 0.6), 0x8a6438, ...at(0, 1.02, -D / 2 + 1.4)));
    P.push(part(B(3.4, 0.92, 0.16), 0x5d4126, ...at(0, 0.52, -D / 2 + 1.66)));
    P.push(part(B(3.4, 0.06, 0.5), 0xb08d3f, ...at(0, 0.36, -D / 2 + 1.1)));
  }
  if (has("shelf")) {
    for (let i = 0; i < 3; i++) P.push(part(B(3.6, 0.07, 0.34), 0x6a4a2e, ...at(-W / 2 + 2.0, 0.9 + i * 0.55, -D / 2 + 0.25)));
    for (let i = 0; i < 7; i++) P.push(part(C(0.09, 0.08, 0.2, 6), i % 2 ? 0x9a7448 : 0x7a8a5a, ...at(-W / 2 + 0.5 + i * 0.46, 1.0, -D / 2 + 0.25)));
  }
  if (has("sack")) for (let i = 0; i < 4; i++) P.push(part(Sp(0.28, 7), 0xa8926a, ...at(W / 2 - 0.7, 0.26, -D / 2 + 0.9 + i * 0.62), 0, 0, 0, 1, 0.9, 1));
  if (has("crate")) for (let i = 0; i < 3; i++) P.push(part(B(0.62, 0.52, 0.62), 0x7a5636, ...at(W / 2 - 0.8, 0.26 + (i === 2 ? 0.52 : 0), -D / 2 + 2.3 + (i === 2 ? 0.3 : 0))));
  if (has("scale")) {
    P.push(part(C(0.03, 0.03, 0.4, 5), 0x8a7a5a, ...at(-1.1, 1.25, -D / 2 + 1.4)));
    P.push(part(C(0.16, 0.16, 0.02, 8), 0xb08d3f, ...at(-1.1, 1.45, -D / 2 + 1.4)));
  }
  if (has("desk")) {
    P.push(part(B(2.6, 0.1, 1.0), 0x6a4a2e, ...at(-1.2, 0.82, -D / 2 + 1.6)));
    for (const [ox, oz] of [[-1.15, -0.42], [1.15, -0.42], [-1.15, 0.42], [1.15, 0.42]]) P.push(part(B(0.09, 0.78, 0.09), 0x4a3320, ...at(-1.2 + ox, 0.39, -D / 2 + 1.6 + oz)));
    P.push(part(B(0.4, 0.3, 0.06), 0x7a5a3a, ...at(-1.2, 1.02, -D / 2 + 1.5)));
  }
  if (has("board")) {
    P.push(part(B(3.2, 1.3, 0.08), 0x3a2a1c, ...at(1.4, 1.9, -D / 2 + 0.16)));
    for (let i = 0; i < 4; i++) P.push(part(B(0.5, 0.36, 0.02), 0xe0d6bc, ...at(0.4 + i * 0.66, 1.95 + (i % 2) * 0.2, -D / 2 + 0.12)));
  }
  if (has("bench")) for (let i = 0; i < 2; i++) {
    P.push(part(B(2.4, 0.09, 0.36), 0x6a4a2e, ...at(1.0, 0.46, 0.6 + i * 1.1)));
    for (const ox of [-1.0, 1.0]) P.push(part(B(0.08, 0.44, 0.3), 0x4a3320, ...at(1.0 + ox, 0.22, 0.6 + i * 1.1)));
  }
  if (has("banner")) P.push(part(B(0.7, 1.8, 0.03), 0x6a3a3a, ...at(-W / 2 + 0.35, 2.1, -0.6)));
  if (has("bell")) P.push(part(Co(0.16, 0.24, 8), 0xb08d3f, ...at(W / 2 - 0.5, 2.6, -D / 2 + 0.5)));
  if (has("bed")) {
    P.push(part(B(1.5, 0.34, 2.1), 0x5a4230, ...at(W / 2 - 1.1, 0.24, -D / 2 + 1.4)));
    P.push(part(B(1.4, 0.16, 1.9), 0xd8cbb0, ...at(W / 2 - 1.1, 0.48, -D / 2 + 1.4)));
  }
  if (has("hearth")) {
    P.push(part(B(1.7, 1.3, 0.7), 0x6b665c, ...at(-W / 2 + 0.9, 0.65, -D / 2 + 0.6)));
    P.push(part(B(0.6, 0.1, 0.4), 0xff8a30, ...at(-W / 2 + 0.9, 0.62, -D / 2 + 0.9)));
  }
  if (has("table")) {
    P.push(part(B(1.3, 0.09, 0.9), 0x7a5636, ...at(0.2, 0.78, 0.4)));
    for (const [ox, oz] of [[-0.55, -0.34], [0.55, -0.34], [-0.55, 0.34], [0.55, 0.34]]) P.push(part(B(0.09, 0.74, 0.09), 0x4a3320, ...at(0.2 + ox, 0.37, 0.4 + oz)));
    for (let i = 0; i < 2; i++) P.push(part(C(0.08, 0.07, 0.12, 7), 0xa9705a, ...at(0.0 + i * 0.4, 0.88, 0.4)));
  }
  if (has("stool")) for (let i = 0; i < 2; i++) P.push(part(C(0.19, 0.16, 0.44, 7), 0x5a3e26, ...at(-0.7 + i * 1.8, 0.22, 1.0)));
  if (has("chest")) P.push(part(B(0.9, 0.55, 0.55), 0x6a4a2a, ...at(-W / 2 + 0.7, 0.28, D / 2 - 0.9)));
  if (has("rack")) {
    for (let i = 0; i < 4; i++) P.push(part(C(0.025, 0.025, 1.9, 5), 0x6a4a2e, ...at(W / 2 - 0.6, 0.95, -D / 2 + 0.5 + i * 0.22)));
    P.push(part(B(0.16, 0.1, 1.2), 0x4a3320, ...at(W / 2 - 0.6, 0.06, -D / 2 + 0.85)));
  }
  if (has("cell")) {
    for (let i = 0; i < 6; i++) P.push(part(C(0.035, 0.035, 2.2, 5), 0x50524f, ...at(-W / 2 + 0.9, 1.1, -0.9 + i * 0.26)));
    P.push(part(B(W / 2 - 0.6, 0.08, 1.8), 0x3a3630, ...at(-W / 4, 2.2, -0.3)));
  }
  if (has("grate")) {
    for (let i = 0; i < 5; i++) P.push(part(B(0.08, 0.09, 0.6), 0x33302c, ...at(-1.4 + i * 0.2, 0.09, D / 2 - 1.2)));
  }
  if (has("lamp")) {
    P.push(part(C(0.16, 0.22, 0.22, 8), 0x3a2f24, ...at(0, H - 0.85, 0)));
    P.push(part(Sp(0.09, 6), 0xffd8a0, ...at(0, H - 1.0, 0)));
  }
  /* an outside lamp over the door, so a room can be found at night */
  P.push(part(Sp(0.09, 6), 0xffc07a, ...at(0, 2.7, D / 2 + 0.35)));

  /* the shop's market stalls stand at its own front: three awnings, three
     counters, and the cart that brought the goods */
  if (R.id === "shop") {
    for (let i = 0; i < 3; i++) {
      const sx = -3.2 + i * 3.2, sz = D / 2 + 3.6;
      P.push(part(B(2.4, 0.1, 0.8), 0x8a6438, ...at(sx, 0.94, sz)));
      for (const ox of [-1.0, 1.0]) P.push(part(B(0.1, 0.9, 0.1), 0x5d4126, ...at(sx + ox, 0.45, sz)));
      P.push(part(B(2.6, 0.06, 1.5), i === 1 ? 0x7a3a3a : 0x6a5a3a, ...at(sx, 2.3, sz + 0.1), -0.18, 0, 0));
      for (const ox of [-1.2, 1.2]) P.push(part(B(0.08, 2.3, 0.08), 0x4a3320, ...at(sx + ox, 1.15, sz + 0.55)));
      for (let j = 0; j < 3; j++) P.push(part(Sp(0.12, 6), j % 2 ? 0xb08d3f : 0x7a8a5a, ...at(sx - 0.6 + j * 0.6, 1.05, sz)));
    }
  }
  return P;
}

const roomState = { open: null };

function buildRooms() {
  const a = A();
  const P = places();
  const G = new THREE.Group();
  G.name = "rooms-579";
  a.scene.add(G);
  for (const R of ROOMS579) {
    const cx = P.town.x + R.dx, cz = P.town.z + R.dz;
    const y0 = ground(cx, cz);
    const mesh = merge(roomParts(R, cx, cz, y0), "room-579:" + R.id, false);
    mesh.position.set(0, 0, 0);
    G.add(mesh);
    /* the inside lamp: one real light per room, so the props read */
    const lamp = new THREE.PointLight(0xffb066, 1.25, 9, 2);
    lamp.position.set(cx, y0 + R.h - 1.0, cz);
    G.add(lamp);
    R.cx = cx; R.cz = cz; R.y0 = y0; R.mesh = mesh;
    R.door = { x: cx, z: cz + R.d / 2 + 0.6, y: y0 };
    R.inside = { x: cx, z: cz + R.d / 2 - 1.3 };
    /* the person who belongs to this room stands inside it */
    const n = S.npcs.find((x) => x.id === R.npc);
    if (n) {
      const px = cx + (R.id === "shop" ? 0 : R.id === "hall" ? -1.2 : R.id === "cottage" ? 0.8 : 0.4);
      const pz = cz + (R.id === "shop" ? -R.d / 2 + 1.0 : R.id === "hall" ? -R.d / 2 + 1.3 : R.id === "cottage" ? 0.2 : -R.d / 2 + 1.2);
      n.mesh.position.set(px, ground(px, pz), pz);
      n.mesh.updateMatrix();
      n.x = px; n.z = pz;
      n.room = R.id;
      n.place = R.name + ", inside";
    }
    S.rooms.push(R);
  }
}

/* ---------------- 3. props, by region, one mesh each ---------------- */

function propParts(kind, x, y, z, ry) {
  const P = [];
  const r = ry || 0;
  if (kind === "cart") {
    P.push(part(B(1.7, 0.16, 0.9), 0x7a5636, x, y + 0.62, z, 0, r, 0));
    P.push(part(B(0.1, 0.5, 0.9), 0x6a4a2e, x + 0.79, y + 0.86, z, 0, r, 0));
    for (const s of [-1, 1]) P.push(part(C(0.42, 0.42, 0.1, 10), 0x4a3320, x + s * 0.36 * Math.cos(r), y + 0.42, z + s * 0.36 * Math.sin(r), Math.PI / 2, r, 0));
    P.push(part(B(1.1, 0.06, 0.06), 0x6a4a2e, x - 1.25 * Math.cos(r), y + 0.5, z - 1.25 * Math.sin(r), 0, r, 0));
  } else if (kind === "banner") {
    P.push(part(C(0.04, 0.04, 2.6, 6), 0x5a4630, x, y + 1.3, z));
    P.push(part(B(0.7, 1.1, 0.02), 0x7a3a3a, x + 0.36, y + 1.9, z, 0, r, 0));
  } else if (kind === "sign") {
    P.push(part(C(0.06, 0.06, 1.9, 6), 0x6a4a2e, x, y + 0.95, z));
    P.push(part(B(0.8, 0.44, 0.06), 0x8a6a3c, x, y + 1.75, z, 0, r, 0));
  } else if (kind === "fence") {
    for (let i = -1; i <= 1; i++) P.push(part(C(0.05, 0.05, 1.0, 5), 0x6a4a2e, x + i * 1.1 * Math.cos(r), y + 0.5, z + i * 1.1 * Math.sin(r)));
    for (const h of [0.35, 0.75]) P.push(part(B(2.4, 0.07, 0.05), 0x7a5636, x, y + h, z, 0, r, 0));
  } else if (kind === "crate") {
    P.push(part(B(0.6, 0.5, 0.6), 0x7a5636, x, y + 0.25, z, 0, r, 0));
  } else if (kind === "well") {
    P.push(part(C(0.85, 0.85, 0.7, 12), 0x6b665c, x, y + 0.35, z));
    P.push(part(C(0.62, 0.62, 0.06, 12), 0x1a2730, x, y + 0.7, z));
    for (const s of [-1, 1]) P.push(part(C(0.06, 0.06, 1.5, 5), 0x5a4630, x + s * 0.7, y + 1.05, z));
    P.push(part(B(1.6, 0.08, 0.08), 0x5a4630, x, y + 1.7, z));
  } else if (kind === "mooring") {
    P.push(part(C(0.13, 0.15, 1.5, 7), 0x4a3a2a, x, y + 0.7, z));
    P.push(part(C(0.18, 0.18, 0.16, 7), 0x3a2c20, x, y + 1.45, z));
  } else if (kind === "boat") {
    P.push(part(B(2.6, 0.3, 0.9), 0x5a4430, x, y + 0.2, z, 0, r, 0));
    P.push(part(B(0.08, 0.5, 0.9), 0x6a5238, x, y + 0.45, z, 0, r, 0));
  } else if (kind === "net") {
    for (let i = 0; i < 3; i++) P.push(part(C(0.035, 0.035, 1.4, 4), 0xd8cbb0, x + i * 0.4, y + 0.8, z, 0.2, r, 0.2));
  } else if (kind === "shrine") {
    P.push(part(B(0.7, 0.3, 0.7), 0x6b665c, x, y + 0.15, z));
    P.push(part(C(0.16, 0.2, 0.9, 7), 0x7a7468, x, y + 0.75, z));
  } else if (kind === "lanternpost") {
    P.push(part(C(0.05, 0.05, 2.3, 6), 0x3a3028, x, y + 1.15, z));
    P.push(part(B(0.34, 0.4, 0.34), 0xffc07a, x, y + 2.2, z));
  } else if (kind === "sled") {
    P.push(part(B(1.5, 0.12, 0.7), 0x7a5636, x, y + 0.3, z, 0, r, 0));
    for (const s of [-1, 1]) P.push(part(B(1.6, 0.06, 0.06), 0x4a4a4a, x, y + 0.06, z + s * 0.3, 0, r, 0));
  }
  return P;
}

const PROPS_BY_REGION = {
  hollow: ["cart", "banner", "sign", "crate", "well", "fence", "lanternpost"],
  ranch: ["fence", "fence", "crate", "cart", "sign", "well"],
  forest: ["sign", "fence", "crate", "lanternpost"],
  desert: ["cart", "banner", "sign", "crate", "shrine"],
  volcanic: ["sign", "crate", "lanternpost", "shrine"],
  sea: ["mooring", "mooring", "boat", "net", "crate", "sign"],
  snow: ["sled", "sign", "crate", "lanternpost", "fence"],
  "hollow-deep": ["shrine", "lanternpost", "crate", "banner"],
  mire: ["mooring", "net", "sign", "fence", "lanternpost"],
};

function buildProps() {
  const a = A();
  const G = new THREE.Group();
  G.name = "props-579";
  a.scene.add(G);
  const P = places();
  const centres = {
    hollow: P.town, ranch: P.ranch, sea: P.coast,
  };
  const ids = Object.keys(PROPS_BY_REGION);
  let pieces = 0;
  for (const id of ids) {
    const z = zoneOf(id);
    const c = centres[id] || (z && Number.isFinite(z.x) ? { x: z.x, z: 0 } : null);
    if (!c) { S.propRegions[id] = { count: 0, meshes: 0, saved: 0, why: "no anchor" }; continue; }
    const kinds = PROPS_BY_REGION[id];
    const parts = [];
    let n = 0;
    /* props sit off the road: the road runs along the zone's own line, so every
       prop keeps 5 m clear of it and nothing stands in the middle */
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const kind = kinds[i % kinds.length];
      const along = -26 + (i * 4.1) % 52;
      const out = 5.5 + ((i * 3.7) % 12);
      const x = c.x + side * out;
      const zz = c.z + along;
      /* never inside a room or the tavern */
      let blocked = false;
      for (const R of S.rooms) if (Math.abs(x - R.cx) < R.w / 2 + 1.2 && Math.abs(zz - R.cz) < R.d / 2 + 1.2) blocked = true;
      if (Math.hypot(x - P.town.x, zz - P.town.z) < 4.5) blocked = true;
      if (blocked) continue;
      parts.push(...propParts(kind, x, ground(x, zz), zz, (i * 0.7) % Math.PI));
      n++;
    }
    if (!parts.length) { S.propRegions[id] = { count: 0, meshes: 0, saved: 0 }; continue; }
    const mesh = merge(parts, "props-579:" + id, false);
    G.add(mesh);
    pieces += n;
    S.propRegions[id] = { count: n, meshes: 1, saved: n - 1 };
  }
  S.propTotal = pieces;
  S.propMeshes = Object.keys(S.propRegions).filter((k) => S.propRegions[k].meshes).length;
  S.propSaved = pieces - S.propMeshes;
}

/* ---------------- 4. weather ---------------- */

const WEATHER = {
  rain: { colour: [0.72, 0.82, 0.95], size: 0.5, speed: 9, count: 700, region: ["forest", "mire", "hollow", "sea"] },
  snow: { colour: [0.95, 0.97, 1.0], size: 0.34, speed: 1.2, count: 500, region: ["snow"] },
  dust: { colour: [0.86, 0.72, 0.5], size: 0.3, speed: 2.4, count: 420, region: ["desert", "volcanic"] },
  wind: { colour: [0.78, 0.86, 0.6], size: 0.26, speed: 3.0, count: 380, region: ["ranch", "hollow-deep"] },
};

function dotTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const x = c.getContext("2d");
  const g = x.createRadialGradient(32, 32, 1, 32, 32, 31);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.5, "rgba(255,255,255,0.5)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
}

function buildWeather() {
  const a = A();
  const tex = dotTexture();
  const G = new THREE.Group();
  G.name = "weather-579";
  a.scene.add(G);
  const kinds = Object.keys(WEATHER);
  S.weatherNodes = {};
  for (const k of kinds) {
    const W = WEATHER[k];
    const n = W.count;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 46;
      pos[i * 3 + 1] = Math.random() * 22;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 46;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: new THREE.Color(W.colour[0], W.colour[1], W.colour[2]),
      size: W.size, map: tex, transparent: true, depthWrite: false,
      opacity: 0.0, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    });
    const pts = new THREE.Points(geo, mat);
    pts.name = "weather-579:" + k;
    pts.visible = false;
    pts.frustumCulled = false;
    G.add(pts);
    S.weatherNodes[k] = { pts, geo, mat, n, base: n, speed: W.speed };
  }
  S.weatherGroup = G;
  S.weatherKind = null;
}

function weatherFor(region, night) {
  /* heavy rain in the wet places, snow where it is cold, dust where it is dry,
     and the wind's own motes on the grass at dusk and dawn */
  if (region === "snow") return "snow";
  if (region === "desert" || region === "volcanic") return night > 0.6 ? "wind" : "dust";
  if (region === "sea" || region === "forest" || region === "mire") return night > 0.55 ? "wind" : "rain";
  if (region === "ranch") return "wind";
  if (region === "hollow-deep") return "wind";
  return night > 0.5 ? "wind" : "rain";
}

let rafId = 0;
let lastMs = 0;
const cost = { frames: 0, total: 0 };

function weatherTick(now) {
  if (rafId) return;
  const step = () => {
    rafId = requestAnimationFrame((t) => {
      try {
        const a = A();
        if (!a || a.phase !== "explore") { rafId = 0; return; }   /* the pump below starts it again */
        const p = keeper();
        const region = window.__WYLD_REGION || "hollow";
        const night = (() => { try { return a.night || 0; } catch { return 0; } })();
        const want = weatherFor(region, night);
        if (want !== S.weatherKind) {
          for (const k of Object.keys(S.weatherNodes)) S.weatherNodes[k].pts.visible = false;
          const node = S.weatherNodes[want];
          if (node) { node.pts.visible = true; node.mat.opacity = 0.0; }
          S.weatherKind = want;
        }
        const node = S.weatherNodes[S.weatherKind];
        if (node && p) {
          const t0 = performance.now();
          const arr = node.geo.attributes.position.array;
          const n = node.n;
          const fade = node.mat.opacity + (0.55 - node.mat.opacity) * 0.06;
          node.mat.opacity = fade;
          node.pts.position.set(p.x, 0, p.z);
          for (let i = 0; i < n; i++) {
            const j = i * 3;
            arr[j + 1] -= (node.speed * (0.6 + (i % 7) * 0.09)) * 0.016;
            arr[j] += ((i % 3) - 1) * 0.012;
            if (arr[j + 1] < 0) { arr[j + 1] = 20 + (i % 5); arr[j] = (Math.random() - 0.5) * 46; arr[j + 2] = (Math.random() - 0.5) * 46; }
          }
          node.geo.attributes.position.needsUpdate = true;
          const dt = performance.now() - t0;
          cost.frames++;
          cost.total += dt;
          S.costs.updateMs = Math.round((cost.total / cost.frames) * 100) / 100;
          /* never above 1.5 ms: cut the count, never the art */
          if (cost.frames > 30 && S.costs.updateMs > 1.5 && S.costs.reduced < 3) {
            S.costs.reduced++;
            node.n = Math.max(80, Math.floor(node.n * 0.7));
            node.geo.setDrawRange(0, node.n);
            cost.frames = 0; cost.total = 0;
          }
        }
      } catch {}
      step();
    });
  };
  step();
}

/* frame time with the weather on, and again with it off. The samples alternate
   in short runs, so a hitch in one does not land only in the other. */
function measureFrames(done) {
  if (!S.weatherGroup) { S.costs.frameOn = null; S.costs.frameOff = null; return; }
  const on = [], off = [];
  let phase = 0, n = 0, last = performance.now();
  const step = () => {
    const now = performance.now();
    const dt = now - last;
    last = now;
    if (n > 3) (phase === 0 ? on : off).push(dt);
    n++;
    if (n % 12 === 0) { phase = 1 - phase; S.weatherGroup.visible = phase === 0; }
    if (on.length + off.length < 72) return requestAnimationFrame(step);
    const med = (a) => { a.sort((x, y) => x - y); return Math.round(a[Math.floor(a.length / 2)] * 100) / 100; };
    S.costs.frameOn = med(on);
    S.costs.frameOff = med(off);
    S.costs.samples = on.length + "+" + off.length;
    S.weatherGroup.visible = true;
    if (done) done(S.costs);
  };
  requestAnimationFrame(step);
}

/* ---------------- 5. the frame sheet in the screens ---------------- */

const FRAME_ART = "./art/488/frames.jpg";

function buildUi() {
  if (document.getElementById("wire579Style")) return;
  const s = document.createElement("style");
  s.id = "wire579Style";
  /* one sheet, cut by background-size so it costs one download. The frame's
     middle is left clear: the words and the pictures are never covered. */
  s.textContent = `
#panel, #menuPanel, #kinCard {
  border-image: url('${FRAME_ART}') 12% 12% 12% 12% / 14px / 0 stretch;
  border-width: 14px; border-style: solid; border-color: transparent;
  background-clip: padding-box;
}
#panel.w579Dex, #panel.w579Bracket {
  border-image: url('${FRAME_ART}') 8% 8% 8% 8% / 18px / 0 stretch;
  border-width: 18px;
}
#panel.w579Dex .dexRow, #panel.w579Bracket .colRow { border-bottom: 1px solid #d9b07044; }
#kinCard { border-width: 12px; }
`;
  document.head.appendChild(s);
  const screens = [];
  const mark = () => {
    const panel = document.getElementById("panel");
    if (!panel) return;
    const t = String((document.getElementById("panelBody") || {}).textContent || "").slice(0, 900).toLowerCase();
    const dex = /dex/.test(t);
    const bracket = /colosseum|bracket|round|bout/.test(t);
    panel.classList.toggle("w579Dex", dex);
    panel.classList.toggle("w579Bracket", bracket && !dex);
    for (const [k, v] of [["menu", !!document.getElementById("menuPanel")], ["dex", dex], ["colosseum bracket", bracket], ["status card", !!document.getElementById("kinCard")]]) {
      const i = screens.indexOf(k);
      if (v && i < 0) screens.push(k);
    }
  };
  const mo = new MutationObserver(mark);
  mo.observe(document.body, { childList: true, subtree: true });
  mark();
  S.ui.screens = screens;
  S.ui.sheet = FRAME_ART;
}

/* ---------------- the one button, and the people turning ---------------- */

let btn = null;

function buildButton() {
  btn = document.createElement("button");
  btn.id = "wire579Btn";
  btn.style.cssText = "position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:62;display:none;min-height:44px;padding:10px 18px;border-radius:12px;border:1px solid #d9b07099;background:rgba(22,15,10,.92);color:#ffe9cf;font:700 12px/1.2 system-ui,sans-serif;letter-spacing:.08em";
  btn.onclick = () => act();
  document.body.appendChild(btn);
}

function act() {
  const n = S.nearest;
  if (!n) return;
  S.lines++;
  let who = n.name, line = n.line;
  const action = n.action;
  if (action === "Trade") line = "Trade with " + n.name + ": " + n.line;
  if (action === "Train") line = "Train with " + n.name + ": " + n.line;
  if (action === "Rest") line = "Rest: " + n.line;
  try { if (window.__A508 && window.__A508.speak) window.__A508.speak(n.id, line); } catch {}
  const box = document.getElementById("wire579Say") || (() => {
    const d = document.createElement("div");
    d.id = "wire579Say";
    d.style.cssText = "position:fixed;left:50%;bottom:calc(150px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:63;max-width:min(560px,86vw);padding:10px 14px;border-radius:12px;background:rgba(16,11,8,.9);color:#ffe9cf;font:500 13px/1.45 system-ui,sans-serif;border:1px solid #d9b07055";
    document.body.appendChild(d);
    return d;
  })();
  box.textContent = who + ": " + line;
  clearTimeout(box.__t);
  box.__t = setTimeout(() => { box.textContent = ""; }, 6000);
  n.lastAction = action;
}

function tick() {
  try {
    const a = A();
    const p = keeper();
    if (!a || a.phase !== "explore" || !p) { if (btn) btn.style.display = "none"; return; }
    /* the people turn to face the keeper inside 3 m */
    let best = null, bestD = 2.4;
    for (const n of S.npcs) {
      const dx = p.x - n.mesh.position.x;
      const dz = p.z - n.mesh.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 3) {
        const want = Math.atan2(dx, dz);
        let diff = want - n.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        n.mesh.rotation.y += diff * 0.12;
        n.mesh.updateMatrix();
        n.facing = n.mesh.rotation.y;
      }
      if (d < bestD) { bestD = d; best = n; }
    }
    /* a door is a person too: the nearest door offers its own button */
    S.nearest = best;
    if (best) {
      btn.textContent = best.action + " · " + best.name;
      btn.style.display = "block";
    } else btn.style.display = "none";
  } catch {}
}

/* ---------------- the rooms: in and out ---------------- */

function roomTick() {
  try {
    const a = A();
    const p = keeper();
    if (!a || a.phase !== "explore" || !p) return;
    if (roomState.open) {
      const R = roomState.open;
      const inside = Math.abs(p.x - R.cx) < R.w / 2 && Math.abs(p.z - R.cz) < R.d / 2;
      if (inside && Math.hypot(p.x - R.door.x, p.z - R.door.z) < 2.4) {
        btn.textContent = "Leave " + R.name;
        btn.style.display = "block";
        S.nearest = null;
      }
      if (!inside) roomState.open = null;
      return;
    }
    let best = null, bestD = 2.6;
    for (const R of S.rooms) {
      const d = Math.hypot(p.x - R.door.x, p.z - R.door.z);
      if (d < bestD) { bestD = d; best = R; }
    }
    if (best) {
      btn.textContent = "Enter " + best.name;
      btn.style.display = "block";
      S.nearest = null;
      roomState.near = best;
    } else roomState.near = null;
  } catch {}
}

function enterRoom(R) {
  try {
    const p = keeper();
    if (!p) return false;
    p.set(R.inside.x, ground(R.inside.x, R.inside.z) + 0.02, R.inside.z);
    roomState.open = R;
    return true;
  } catch { return false; }
}

function leaveRoom(R) {
  try {
    const p = keeper();
    if (!p) return false;
    p.set(R.door.x, ground(R.door.x, R.door.z) + 0.02, R.door.z + 0.8);
    roomState.open = null;
    return true;
  } catch { return false; }
}

/* one click does the thing the button says */
function wireClick() {
  if (!btn) return;
  const prev = btn.onclick;
  btn.onclick = () => {
    if (roomState.open) { leaveRoom(roomState.open); return; }
    if (roomState.near && (!S.nearest || btn.textContent.startsWith("Enter"))) { enterRoom(roomState.near); return; }
    if (S.nearest) { act(); return; }
    if (prev) prev();
  };
}

/* ---------------- boot ---------------- */

export function build() {
  if (!THREE_OK) return false;
  const a = A();
  if (!a || !a.scene || S.built) return false;
  S.built = true;
  try { buildNpcs(); } catch (e) { S.err = String(e && e.message); }
  /* the tavern already had an innkeep of the older build: one innkeep only */
  try {
    const old = window.__TAVERN549_GROUP && window.__TAVERN549_GROUP.getObjectByName("innkeep-elder");
    if (old) old.visible = false;
  } catch {}
  try { buildRooms(); } catch (e) { S.err2 = String(e && e.message); }
  try { buildProps(); } catch (e) { S.err3 = String(e && e.message); }
  try { buildWeather(); } catch (e) { S.err4 = String(e && e.message); }
  try { buildUi(); } catch (e) { S.err5 = String(e && e.message); }
  try { if (document.body && !document.getElementById("wire579Btn")) { buildButton(); wireClick(); } } catch (e) { S.err6 = String(e && e.message); }
  setInterval(tick, 200);
  setInterval(roomTick, 250);
  setInterval(() => {
    const a2 = A();
    const region = window.__WYLD_REGION || "hollow";
    const night = (() => { try { return a2.night || 0; } catch { return 0; } })();
    S.weatherNow = weatherFor(region, night);
    S.region = region;
    S.night = night;
  }, 900);
  weatherTick();
  /* the weather loop must come back after the title, the menu or a room */
  setInterval(() => { if (!rafId) weatherTick(); }, 800);
  setTimeout(() => measureFrames(), 12000);
  setTimeout(() => { if (S.costs.frameOn == null) measureFrames(); }, 26000);
  try { window.__WIRE579_BUILT = true; } catch {}
  return true;
}

export function probe() {
  return {
    on: S.on, built: S.built, region: S.region, weather: S.weatherKind, night: S.night,
    npcs: S.npcs.map((n) => ({ id: n.id, name: n.name, place: n.place, x: Math.round(n.x * 10) / 10, z: Math.round(n.z * 10) / 10, action: n.action, mesh: n.mesh.name, turned: Math.round((n.facing || 0) * 100) / 100 })),
    rooms: S.rooms.map((R) => ({ id: R.id, name: R.name, door: { x: Math.round(R.door.x * 10) / 10, z: Math.round(R.door.z * 10) / 10 }, props: R.props, npc: R.npc, open: roomState.open ? roomState.open.id : null })),
    props: S.propRegions, propTotal: S.propTotal, propSaved: S.propSaved,
    weatherCosts: { ...S.costs },
    ui: S.ui.screens, frames: ["menu", "dex", "colosseum bracket", "status card"],
    lines: S.lines, nearest: S.nearest ? S.nearest.name : null,
    errors: [S.err, S.err2, S.err3, S.err4, S.err5, S.err6].filter(Boolean),
  };
}

export function boot() {
  if (typeof window === "undefined" || !S.on) return false;
  const start = () => {
    if (!A() || !A().scene) {
      if (++S.tries > 600) return false;
      setTimeout(start, 200);
      return true;
    }
    build();
    try { window.__WIRE579 = { probe, build, enterRoom, leaveRoom, rooms: S.rooms, npcs: S.npcs }; } catch {}
    return true;
  };
  start();
  return true;
}

export default { boot, build, probe };

if (typeof window !== "undefined") { try { boot(); } catch {} }
