/* Build 513, step 4 — the cherry blossom meadow at the ranch.

   The picture Jacob sent sets the look: pink-white blossom trees with glowing
   petals drifting, a very large tree whose trunk holds a little playhouse with a
   lit round door, a balcony, a spiral stair up the trunk and hanging lanterns,
   and at its roots a playground — a swing, a seesaw, a short red slide and a koi
   pond with a stone rim — all inside a low wooden fence.

   Everything is plain geometry, no textures, built once and kept under about
   three thousand triangles. The petals are one instanced mesh, so the whole
   drift costs one draw call.

   Walking a kin to the big tree starts a short play scene matched to its type:
   a flyer drifts up to the lanterns, a crawler climbs the trunk, a walker chases
   the ball. A play raises joy by eight points (to a hundred at most) and starts
   the BREAK buff for three game days: joy loss is halved and fatigue rises half
   as fast. The buff lives in save.meadow513 and this file only publishes it;
   the status card prints it.

   Public:
     boot(), walk(species, kind), play(kind), buff(), joyLoss(n), state(),
     probe(), MEADOW, KINDS
*/

import * as THREE from "three";

const WYLD = () => {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
};

const GAME = () => {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
};

/* the meadow stands north of the yard, clear of the paddock and of Maren */
export const MEADOW = {
  at: { x: -2, z: 12 }, /* from the yard centre */
  r: 12,
  tree: { trunk: 1.5, height: 6.4 },
  seeAt: 6, /* how near the keeper must be for a play to start */
  watchAt: 55, /* how near the keeper must be for the petals to move */
};

export const KINDS = ["flyer", "crawler", "walker"];

const PLAY_SECONDS = 6;
const JOY_PER_PLAY = 8;
const BUFF_DAYS = 3;
const BUFF_JOY = 0.5; /* joy loss is halved */
const BUFF_FATIGUE = 0.5; /* fatigue rises half as fast */
const AUTO_GAP = 24000; /* a walking-up play at most this often */

function yard() {
  const w = WYLD();
  return (w && w.yard) || { x: 0, z: -11, r: 8.4 };
}

function groundAt(x, z) {
  const w = WYLD();
  try {
    if (w && w.ground) return w.ground(x, z);
  } catch {}
  return 0;
}

function playerPos() {
  const g = GAME();
  const p = g && g.player && g.player.pos ? g.player.pos : null;
  return p ? { x: p.x, z: p.z } : { x: 1e6, z: 1e6 };
}

function persist() {
  const w = WYLD();
  try {
    if (w && w.persist) w.persist();
  } catch {}
}

function toast(t) {
  const w = WYLD();
  try {
    if (w && w.toast) w.toast(t);
  } catch {}
}

function show(html) {
  const w = WYLD();
  try {
    if (w && w.show) w.show(html);
  } catch {}
}

function day() {
  const w = WYLD();
  try {
    /* a game day is 1440 seconds of age, as the colosseum counts it */
    return Math.floor((Number(w && w.save ? w.save.age : 0) || 0) / 1440);
  } catch {
    return 0;
  }
}

/* ---- the save ----------------------------------------------------------- */
function data() {
  const w = WYLD();
  const d = w && w.save ? w.save : null;
  if (!d) return null;
  if (!d.meadow513 || typeof d.meadow513 !== "object") {
    d.meadow513 = { plays: 0, last: "", buff: { until: 0, joyRate: 1, fatigueRate: 1 } };
  }
  const m = d.meadow513;
  if (!m.buff || typeof m.buff !== "object") m.buff = { until: 0, joyRate: 1, fatigueRate: 1 };
  m.plays = m.plays | 0;
  m.last = typeof m.last === "string" ? m.last : "";
  m.buff.until = Number(m.buff.until) || 0;
  m.buff.joyRate = Number.isFinite(m.buff.joyRate) ? m.buff.joyRate : 1;
  m.buff.fatigueRate = Number.isFinite(m.buff.fatigueRate) ? m.buff.fatigueRate : 1;
  return m;
}

export function buff() {
  const m = data();
  if (!m) return { on: false, daysLeft: 0, joyRate: 1, fatigueRate: 1 };
  const left = Math.max(0, m.buff.until - day());
  const on = left > 1e-6;
  if (!on && (m.buff.joyRate !== 1 || m.buff.fatigueRate !== 1)) {
    m.buff.joyRate = 1;
    m.buff.fatigueRate = 1;
  }
  return {
    on,
    daysLeft: +left.toFixed(2),
    joyRate: on ? m.buff.joyRate : 1,
    fatigueRate: on ? m.buff.fatigueRate : 1,
  };
}

/* what a joy loss costs while the buff is on: the other file asks this */
export function joyLoss(n) {
  const b = buff();
  return +(Math.max(0, Number(n) || 0) * b.joyRate).toFixed(2);
}

/* ---- the kin that plays ------------------------------------------------- */
const TYPE_WORDS = {
  flyer: { fly: 1, wing: 1, moth: 1, bird: 1, owl: 1, wasp: 1, bee: 1, bat: 1, ray: 1, sky: 1, wind: 1, air: 1, dusk: 1, spark: 1, ember: 1 },
  crawler: { crawl: 1, climb: 1, frog: 1, toad: 1, spider: 1, beetle: 1, ant: 1, worm: 1, snake: 1, lizard: 1, crab: 1, snail: 1, mole: 1, grub: 1 },
  walker: { walk: 1, run: 1, paw: 1, hoof: 1, wolf: 1, deer: 1, hare: 1, boar: 1, ox: 1, stag: 1, fox: 1 },
};

export function kindOf(species) {
  const w = WYLD();
  const k = (w && w.kin && w.kin[species]) || {};
  const words = [];
  const push = (v) => {
    if (v == null) return;
    if (typeof v === "string") words.push(v.toLowerCase());
    else if (typeof v === "number") words.push(String(v));
  };
  push(species);
  push(k.n);
  push(k.elem);
  push(k.element);
  push(k.type);
  push(k.form);
  push(k.move);
  push(k.kind);
  push(k.family);
  const all = words.join(" ");
  for (const kind of KINDS) {
    const map = TYPE_WORDS[kind];
    for (const word of Object.keys(map)) if (all.indexOf(word) >= 0) return kind;
  }
  if (k.fly || k.canFly) return "flyer";
  if (k.climb || k.wall) return "crawler";
  return "walker";
}

/* the group that plays: the second kin at the ranch, else the keeper's own */
function kinGroup() {
  const g = GAME();
  let grp = null;
  try {
    grp = g && g.scene ? g.scene.getObjectByName("ranch-kin-512") : null;
  } catch {}
  if (grp) return { grp, which: "ranch" };
  try {
    const p = g && g.partner;
    if (p && p.root) return { grp: p.root, which: "partner" };
    if (p && p.position) return { grp: p, which: "partner" };
  } catch {}
  return { grp: null, which: "none" };
}

/* ---- the build ---------------------------------------------------------- */
let group = null;
let petals = null;
let petalState = null;
let ball = null;
let lanterns = [];
let tris = 0;
let at = { x: 0, z: 0, y: 0 };
let raf = 0;
let lastFrame = 0;
let playing = null;
const autoAt = { t: 0 };
let seen = false;

function countTris(root) {
  let n = 0;
  try {
    root.traverse((o) => {
      if (!o || !o.isMesh || !o.geometry) return;
      const g = o.geometry;
      const c = g.index ? g.index.count : g.position ? g.position.count : 0;
      n += Math.floor(c / 3);
    });
  } catch {}
  return n;
}

function makeMats(T) {
  return {
    grass: new T.MeshStandardMaterial({ color: 0x9fca6e, roughness: 0.95 }),
    earth: new T.MeshStandardMaterial({ color: 0xc7a06a, roughness: 1 }),
    bark: new T.MeshStandardMaterial({ color: 0x6d4a35, roughness: 0.9 }),
    barkDark: new T.MeshStandardMaterial({ color: 0x4e3426, roughness: 0.95 }),
    wood: new T.MeshStandardMaterial({ color: 0x8a5c34, roughness: 0.85 }),
    woodLight: new T.MeshStandardMaterial({ color: 0xb3844f, roughness: 0.8 }),
    blossom: new T.MeshStandardMaterial({ color: 0xf7c9dd, emissive: 0xf2a3c6, emissiveIntensity: 0.22, roughness: 0.9, flatShading: true }),
    blossomPale: new T.MeshStandardMaterial({ color: 0xfde3ef, emissive: 0xf6c0d8, emissiveIntensity: 0.18, roughness: 0.9, flatShading: true }),
    door: new T.MeshStandardMaterial({ color: 0x9a6238, roughness: 0.7 }),
    doorLit: new T.MeshStandardMaterial({ color: 0xffd79a, emissive: 0xffc46a, emissiveIntensity: 0.8, roughness: 0.5 }),
    brass: new T.MeshStandardMaterial({ color: 0xc9a558, metalness: 0.7, roughness: 0.35 }),
    lantern: new T.MeshStandardMaterial({ color: 0xffe0a8, emissive: 0xffb24d, emissiveIntensity: 1.1, roughness: 0.4 }),
    red: new T.MeshStandardMaterial({ color: 0xc8423c, roughness: 0.6 }),
    stone: new T.MeshStandardMaterial({ color: 0x9d9a90, roughness: 0.95 }),
    water: new T.MeshStandardMaterial({ color: 0x5fa9b8, emissive: 0x2e6f7d, emissiveIntensity: 0.25, roughness: 0.25, transparent: true, opacity: 0.9 }),
    koi: new T.MeshStandardMaterial({ color: 0xf0a03a, emissive: 0xd2601e, emissiveIntensity: 0.2, roughness: 0.6 }),
    petal: new T.MeshBasicMaterial({ color: 0xffd9ea, transparent: true, opacity: 0.9, side: T.DoubleSide }),
    ball: new T.MeshStandardMaterial({ color: 0xe0ddcf, roughness: 0.8 }),
    fence: new T.MeshStandardMaterial({ color: 0x8b6a48, roughness: 0.9 }),
  };
}

function addMesh(T, parent, geo, mat, x, y, z, rot) {
  const m = new T.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rot) m.rotation.set(rot.x || 0, rot.y || 0, rot.z || 0);
  m.castShadow = false;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function buildTree(T, mats, root, x, z, scale, big) {
  const g = new T.Group();
  g.position.set(x, groundAt(x, z), z);
  const h = (big ? 6.4 : 3.4) * scale;
  const r = (big ? 0.85 : 0.34) * scale;
  addMesh(T, g, new T.CylinderGeometry(r * 0.62, r, h, big ? 10 : 6), mats.bark, 0, h / 2, 0);
  /* roots, so the big trunk sits in the ground rather than on it */
  if (big) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      addMesh(T, g, new T.BoxGeometry(1.5, 0.5, 0.6), mats.barkDark, Math.cos(a) * 0.9, 0.2, Math.sin(a) * 0.9, { y: -a, z: 0.18 });
    }
  }
  /* branches */
  const nb = big ? 4 : 2;
  for (let i = 0; i < nb; i++) {
    const a = (i / nb) * Math.PI * 2 + 0.4;
    const bl = (big ? 2.6 : 1.5) * scale;
    const b = addMesh(T, g, new T.CylinderGeometry(r * 0.18, r * 0.4, bl, 6), mats.bark, Math.cos(a) * bl * 0.34, h * 0.86 + bl * 0.16, Math.sin(a) * bl * 0.34);
    b.rotation.set(Math.sin(a) * 0.75, 0, -Math.cos(a) * 0.75);
  }
  /* canopy: three or four soft blossom heads */
  const cn = big ? 5 : 3;
  for (let i = 0; i < cn; i++) {
    const a = (i / cn) * Math.PI * 2;
    const rad = (big ? 1.85 : 1.0) * scale * (i === 0 ? 1.15 : 1);
    const mat = i % 2 ? mats.blossomPale : mats.blossom;
    addMesh(T, g, new T.IcosahedronGeometry(rad, 0), mat, Math.cos(a) * rad * 0.72, h + (i === 0 ? rad * 0.55 : 0.1), Math.sin(a) * rad * 0.72);
  }
  root.add(g);
  return { group: g, h, r };
}

function buildPlayhouse(T, mats, root, tree) {
  const g = new T.Group();
  g.position.set(tree.x, 0, tree.z);
  const h = tree.tree.h;
  const r = tree.tree.r;
  /* the lit round door, on the side that faces the yard */
  const dz = -1;
  const door = addMesh(T, g, new T.CylinderGeometry(0.78, 0.78, 0.16, 14), mats.door, 0, 1.15, r * 0.92 * dz);
  door.rotation.set(Math.PI / 2, 0, 0);
  const pane = addMesh(T, g, new T.CircleGeometry(0.62, 14), mats.doorLit, 0, 1.15, r * 0.92 * dz - 0.1);
  pane.rotation.y = Math.PI;
  const ring = addMesh(T, g, new T.TorusGeometry(0.8, 0.07, 5, 14), mats.brass, 0, 1.15, r * 0.92 * dz - 0.02);
  /* the balcony around the trunk, and its rail */
  const bal = addMesh(T, g, new T.TorusGeometry(r + 0.85, 0.1, 4, 14), mats.wood, 0, h * 0.52, 0);
  bal.rotation.x = Math.PI / 2;
  const rail = addMesh(T, g, new T.TorusGeometry(r + 0.85, 0.05, 4, 14), mats.woodLight, 0, h * 0.52 + 0.5, 0);
  rail.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(T, g, new T.BoxGeometry(0.07, 0.5, 0.07), mats.woodLight, Math.cos(a) * (r + 0.85), h * 0.52 + 0.25, Math.sin(a) * (r + 0.85));
  }
  /* the spiral stair up the trunk, from the ground to the balcony */
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const a = 0.6 + (i / steps) * Math.PI * 2.1;
    const y = 0.22 + (i / steps) * (h * 0.52 - 0.22);
    const st = addMesh(T, g, new T.BoxGeometry(0.92, 0.1, 0.46), mats.wood, Math.cos(a) * (r + 0.5), y, Math.sin(a) * (r + 0.5));
    st.rotation.y = -a;
  }
  /* hanging lanterns: warm and low over the door and the stair */
  const spots = [
    [0.9, h * 0.78, -1.6],
    [-1.7, h * 0.72, -0.6],
    [2.1, h * 0.66, 0.4],
    [-0.6, h * 0.82, 1.9],
    [1.4, h * 0.6, 2.2],
    [-2.2, h * 0.56, -1.9],
  ];
  for (const [x, y, z] of spots) {
    const lm = addMesh(T, g, new T.SphereGeometry(0.14, 6, 5), mats.lantern, x, y, z);
    lm.name = "meadow-lantern-513";
    lanterns.push(lm);
    addMesh(T, g, new T.BoxGeometry(0.16, 0.05, 0.16), mats.brass, x, y + 0.16, z);
    const rope = addMesh(T, g, new T.CylinderGeometry(0.012, 0.012, 0.9, 4), mats.barkDark, x, y + 0.6, z);
    rope.name = "meadow-lantern-rope";
  }
  root.add(g);
  return g;
}

function buildPlayground(T, mats, root, tree) {
  const g = new T.Group();
  const cx = tree.x + 1.2;
  const cz = tree.z - 4.6;
  /* swing */
  const sw = new T.Group();
  sw.position.set(cx - 3.1, 0, cz + 0.6);
  const leg = new T.BoxGeometry(0.12, 2.2, 0.12);
  const l1 = addMesh(T, sw, leg, mats.wood, -0.75, 1.1, 0);
  l1.rotation.z = 0.14;
  const l2 = addMesh(T, sw, leg, mats.wood, 0.75, 1.1, 0);
  l2.rotation.z = -0.14;
  addMesh(T, sw, new T.BoxGeometry(1.8, 0.1, 0.12), mats.woodLight, 0, 2.16, 0);
  addMesh(T, sw, new T.BoxGeometry(0.66, 0.07, 0.26), mats.woodLight, 0, 1.0, 0);
  for (const sx of [-0.28, 0.28]) addMesh(T, sw, new T.CylinderGeometry(0.015, 0.015, 1.16, 4), mats.barkDark, sx, 1.6, 0);
  g.add(sw);
  /* seesaw */
  const ss = new T.Group();
  ss.position.set(cx - 0.4, 0, cz + 2.0);
  addMesh(T, ss, new T.ConeGeometry(0.32, 0.5, 3), mats.wood, 0, 0.25, 0);
  const plank = addMesh(T, ss, new T.BoxGeometry(2.4, 0.09, 0.34), mats.woodLight, 0, 0.56, 0);
  plank.rotation.z = 0.1;
  for (const px of [-1.0, 1.0]) addMesh(T, ss, new T.BoxGeometry(0.28, 0.18, 0.3), mats.red, px, 0.62 - px * 0.1, 0);
  g.add(ss);
  /* the short red slide, off the playhouse root */
  const sl = new T.Group();
  sl.position.set(tree.x + tree.r + 1.5, 0, tree.z - 1.4);
  sl.rotation.y = -0.5;
  addMesh(T, sl, new T.BoxGeometry(0.95, 0.1, 2.6), mats.red, 0, 0.62, 0, { x: 0.28 });
  for (const sx of [-0.46, 0.46]) addMesh(T, sl, new T.BoxGeometry(0.06, 0.16, 2.6), mats.wood, sx, 0.72, 0, { x: 0.28 });
  addMesh(T, sl, new T.BoxGeometry(0.1, 1.1, 0.1), mats.wood, -0.5, 0.55, 1.2);
  addMesh(T, sl, new T.BoxGeometry(0.1, 1.1, 0.1), mats.wood, 0.5, 0.55, 1.2);
  g.add(sl);
  /* the koi pond, stone rim and four fish */
  const pd = new T.Group();
  pd.position.set(cx - 1.6, 0, cz - 2.2);
  const rim = addMesh(T, pd, new T.CylinderGeometry(1.55, 1.6, 0.22, 16, 1, true), mats.stone, 0, 0.11, 0);
  rim.material = mats.stone;
  addMesh(T, pd, new T.CircleGeometry(1.5, 16), mats.water, 0, 0.16, 0, { x: -Math.PI / 2 });
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.7;
    const f = addMesh(T, pd, new T.BoxGeometry(0.3, 0.05, 0.12), mats.koi, Math.cos(a) * 0.75, 0.2, Math.sin(a) * 0.75);
    f.rotation.y = a;
  }
  g.add(pd);
  root.add(g);
  return g;
}

function buildFence(T, mats, root, cx, cz, r) {
  const g = new T.Group();
  const segs = 14;
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = cx + Math.cos(a) * r;
    const z = cz + Math.sin(a) * r;
    addMesh(T, g, new T.BoxGeometry(0.12, 0.9, 0.12), mats.fence, x, 0.45, z, { y: -a });
    const a2 = ((i + 1) / segs) * Math.PI * 2;
    const x2 = cx + Math.cos(a2) * r;
    const z2 = cz + Math.sin(a2) * r;
    const len = Math.hypot(x2 - x, z2 - z);
    const rail = addMesh(T, g, new T.BoxGeometry(len * 0.98, 0.07, 0.07), mats.fence, (x + x2) / 2, 0.62, (z + z2) / 2);
    rail.rotation.y = -Math.atan2(z2 - z, x2 - x);
  }
  root.add(g);
  return g;
}

function buildPetals(T, mats, root, cx, cz) {
  const geo = new T.PlaneGeometry(0.13, 0.09);
  const n = 120;
  const inst = new T.InstancedMesh(geo, mats.petal, n);
  inst.instanceMatrix.setUsage(T.DynamicDrawUsage);
  inst.frustumCulled = false;
  const st = [];
  const m = new T.Matrix4();
  const q = new T.Quaternion();
  const e = new T.Euler();
  const s = new T.Vector3(1, 1, 1);
  const p = new T.Vector3();
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const rad = Math.random() * MEADOW.r;
    const rec = {
      x: cx + Math.cos(a) * rad,
      z: cz + Math.sin(a) * rad,
      y: 0.8 + Math.random() * 6.5,
      fall: 0.16 + Math.random() * 0.26,
      sway: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      spin: 0.4 + Math.random() * 1.4,
    };
    st.push(rec);
    p.set(rec.x, rec.y, rec.z);
    q.setFromEuler(e.set(0, rec.phase, rec.phase * 0.6));
    m.compose(p, q, s);
    inst.setMatrixAt(i, m);
  }
  inst.instanceMatrix.needsUpdate = true;
  root.add(inst);
  petalState = st;
  return inst;
}

function build() {
  const w = WYLD();
  const g = GAME();
  if (!w || !g || !g.scene) return null;
  if (group) return group;
  const T = THREE;
  const y0 = yard();
  const cx = y0.x + MEADOW.at.x;
  const cz = y0.z + MEADOW.at.z;
  const gy = groundAt(cx, cz);
  at = { x: cx, z: cz, y: gy };
  const mats = makeMats(T);
  const root = new T.Group();
  root.name = "meadow-513";
  root.position.set(0, 0, 0);
  /* the meadow floor and a trodden patch under the tree */
  addMesh(T, root, new T.CircleGeometry(MEADOW.r, 22), mats.grass, cx, gy + 0.02, cz, { x: -Math.PI / 2 });
  addMesh(T, root, new T.CircleGeometry(3.1, 14), mats.earth, cx, gy + 0.04, cz, { x: -Math.PI / 2 });
  /* the grove: eight blossom trees around the edge */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.3;
    const rad = 7.5 + (i % 2) * 1.6;
    buildTree(T, mats, root, cx + Math.cos(a) * rad, cz + Math.sin(a) * rad, 0.9 + (i % 3) * 0.12, false);
  }
  /* the big tree, and the playhouse in it */
  const tree = buildTree(T, mats, root, cx, cz, 1, true);
  tree.group.position.set(cx, gy, cz);
  const treeInfo = { x: cx, z: cz, h: tree.h, r: tree.r };
  buildPlayhouse(T, mats, root, { x: cx, z: cz, tree: treeInfo });
  buildPlayground(T, mats, root, treeInfo);
  buildFence(T, mats, root, cx, cz, MEADOW.r - 0.4);
  /* the ball a walker chases */
  ball = addMesh(T, root, new T.SphereGeometry(0.24, 8, 6), mats.ball, cx + 2.6, gy + 0.24, cz - 2.2);
  ball.name = "meadow-ball-513";
  petals = buildPetals(T, mats, root, cx, cz);
  g.scene.add(root);
  group = root;
  tris = countTris(root);
  return group;
}

/* ---- the drift --------------------------------------------------------- */
function animatePetals(now) {
  if (!petals || !petalState) return;
  const T = THREE;
  const m = new T.Matrix4();
  const q = new T.Quaternion();
  const e = new T.Euler();
  const s = new T.Vector3(1, 1, 1);
  const p = new T.Vector3();
  const t = now / 1000;
  for (let i = 0; i < petalState.length; i++) {
    const r = petalState[i];
    r.y -= r.fall * 0.016;
    if (r.y < 0.35) r.y = 7.2;
    p.set(r.x + Math.sin(t * r.sway + r.phase) * 0.5, at.y + r.y, r.z + Math.cos(t * r.sway * 0.8 + r.phase) * 0.5);
    q.setFromEuler(e.set(t * r.spin + r.phase, r.phase + t * 0.3, t * r.spin * 0.7));
    m.compose(p, q, s);
    petals.setMatrixAt(i, m);
  }
  petals.instanceMatrix.needsUpdate = true;
}

function animateLanterns(now) {
  const t = now / 1000;
  for (let i = 0; i < lanterns.length; i++) {
    const L = lanterns[i];
    try {
      if (L && L.material) L.material.emissiveIntensity = 0.95 + Math.sin(t * 2.4 + i) * 0.18;
    } catch {}
  }
}

/* ---- a play scene ------------------------------------------------------ */
export function play(kind) {
  const k = KINDS.indexOf(kind) >= 0 ? kind : "walker";
  if (playing) return { ok: false, why: "a play is already on", kind: playing.kind };
  if (!group) build();
  if (!group) return { ok: false, why: "the meadow is not built" };
  const m = data();
  if (!m) return { ok: false, why: "no save" };
  const { grp, which } = kinGroup();
  const T = THREE;
  let started = null;
  if (grp) {
    try {
      started = { x: grp.position.x, y: grp.position.y, z: grp.position.z, ry: grp.rotation.y };
    } catch {}
  }
  const t0 = performance.now();
  const cx = at.x;
  const cz = at.z;
  const gy = at.y;
  playing = { kind: k, t0, grp, started, which, joy: 0 };
  const finish = () => {
    let joy = null;
    try {
      const d = WYLD().save;
      const kin = d && d.ranch512 && d.ranch512.kin ? d.ranch512.kin : null;
      if (kin) {
        kin.joy = Math.min(100, (kin.joy | 0) + JOY_PER_PLAY);
        joy = kin.joy;
      }
      m.buff.until = day() + BUFF_DAYS;
      m.buff.joyRate = BUFF_JOY;
      m.buff.fatigueRate = BUFF_FATIGUE;
      m.plays = (m.plays | 0) + 1;
      m.last =
        k === "flyer"
          ? "The kin drifted up to the lanterns and came down slow."
          : k === "crawler"
            ? "The kin climbed the whole trunk and slid back down."
            : "The kin chased the ball round the tree until it fell over.";
      persist();
    } catch {}
    if (grp && started) {
      try {
        grp.position.set(started.x, started.y, started.z);
        grp.rotation.y = started.ry;
        if (grp.userData) grp.userData.meadowY = 0;
      } catch {}
    }
    if (ball) ball.position.set(cx + 2.6, gy + 0.24, cz - 2.2);
    playing = null;
    autoAt.t = performance.now();
    toast("BREAK · joy up, fatigue eased for three days.");
    return joy;
  };
  /* run the scene on the meadow's own loop, and finish when the time is up */
  const step = (now) => {
    if (!playing || playing.t0 !== t0) return;
    const p = Math.min(1, (now - t0) / (PLAY_SECONDS * 1000));
    const a = p * Math.PI * 2;
    try {
      if (grp) {
        if (k === "flyer") {
          /* up toward the lanterns, then down again */
          const up = Math.sin(p * Math.PI);
          grp.position.set(cx + Math.cos(a * 1.1) * 2.4, gy + 0.2 + up * (treeHeight() - 1.2), cz + Math.sin(a * 1.1) * 2.4);
          grp.rotation.y = a;
        } else if (k === "crawler") {
          /* spiral up the trunk, then slide down the stair side */
          const climb = p < 0.7 ? p / 0.7 : 1 - (p - 0.7) / 0.3;
          const ang = p * Math.PI * 4.2;
          const rad = 1.9 - climb * 0.5;
          grp.position.set(cx + Math.cos(ang) * rad, gy + 0.2 + climb * (treeHeight() - 1.4), cz + Math.sin(ang) * rad);
          grp.rotation.y = -ang;
        } else {
          /* chase the ball round the trunk */
          const rad = 4.2;
          const bx = cx + Math.cos(a) * rad;
          const bz = cz + Math.sin(a) * rad;
          grp.position.set(bx, gy + 0.2, bz);
          grp.rotation.y = -a + Math.PI / 2;
          if (ball) ball.position.set(cx + Math.cos(a + 0.5) * (rad - 0.9), gy + 0.24, cz + Math.sin(a + 0.5) * (rad - 0.9));
        }
      }
    } catch {}
    if (p >= 1) {
      finish();
      return;
    }
    setTimeout(() => step(performance.now()), 60);
  };
  setTimeout(() => step(performance.now()), 60);
  return { ok: true, kind: k, seconds: PLAY_SECONDS, kin: which, joyPer: JOY_PER_PLAY, buffDays: BUFF_DAYS };
}

function treeHeight() {
  return MEADOW.tree.height;
}

/* walking a kin to the meadow plays with it */
export function walk(species, kind) {
  const k = kind && KINDS.indexOf(kind) >= 0 ? kind : kindOf(species || "");
  return play(k);
}

/* ---- the loop ---------------------------------------------------------- */
function frame(now) {
  raf = requestAnimationFrame(frame);
  if (!group) return;
  if (now - lastFrame < 33) return; /* 30 frames a second is plenty for blossoms */
  lastFrame = now;
  const p = playerPos();
  const d = Math.hypot(p.x - at.x, p.z - at.z);
  if (d > MEADOW.watchAt) return;
  if (!seen && d < 22) {
    seen = true;
    toast("The cherry blossom meadow. Petals on the air, and a playhouse in the old tree.");
  }
  animatePetals(now);
  animateLanterns(now);
  /* walking a kin up to the big tree starts a play on its own */
  if (d < MEADOW.seeAt && !playing && now - autoAt.t > AUTO_GAP) {
    const g = GAME();
    const w = WYLD();
    const kin = w && w.save && w.save.ranch512 ? w.save.ranch512.kin : null;
    if (kin && kin.species) walk(kin.species);
    else if (g && g.phase === "explore" && d < 3.4) {
      /* no second kin: the keeper's own kin still gets the swing */
      const partner = (() => { try { return g.partner && g.partner.species; } catch { return null; } })();
      if (partner) walk(partner);
    }
  }
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  data();
  const start = () => {
    try {
      build();
    } catch (e) {
      window.__M513_ERR = String(e && e.message).slice(0, 160);
    }
    if (!raf) raf = requestAnimationFrame(frame);
  };
  if (typeof THREE === "undefined" || !THREE) {
    import("three").then((m) => {
      window.__THREE513 = m;
      window.__THREE512 = window.__THREE512 || m;
      start();
    }).catch(() => {});
  } else start();
  /* the scene can be rebuilt; put the meadow back if it is torn out */
  setInterval(() => {
    try {
      if (!group) return;
      if (!group.parent) {
        const g = GAME();
        if (g && g.scene) g.scene.add(group);
      }
    } catch {}
  }, 8000);
  window.__M513 = {
    boot,
    MEADOW,
    KINDS,
    build,
    walk,
    play,
    buff,
    joyLoss,
    kindOf,
    state,
    probe,
  };
  return true;
}

export function state() {
  const m = data();
  return {
    built: !!group,
    at: { x: +at.x.toFixed(2), z: +at.z.toFixed(2), y: +at.y.toFixed(2) },
    plays: m ? m.plays : 0,
    last: m ? m.last : "",
    buff: buff(),
    playing: playing ? { kind: playing.kind, seconds: PLAY_SECONDS } : null,
  };
}

export function probe() {
  return {
    built: !!group,
    at: { x: +at.x.toFixed(2), z: +at.z.toFixed(2), y: +at.y.toFixed(2) },
    triangles: tris,
    petals: petalState ? petalState.length : 0,
    lanterns: lanterns.length,
    house: { door: "lit round door", stair: "spiral, 9 steps", balcony: true },
    playground: { swing: true, seesaw: true, slide: "red, short", pond: "koi, stone rim" },
    fence: true,
    state: state(),
  };
}

export default { boot, walk, play, buff, joyLoss, state, probe, MEADOW, KINDS };
