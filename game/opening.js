import { RepeatWrapping } from "three";
import { loadSet } from "../assets/materials.js?v=508";

const RING = 4.2;
const NEAR = 1.35;
const EGG_Y = 0.34;
const SHELLS = [
  { id: "ember", base: "#8e2f1c", spot: "#ffb066", band: "#3a1408", glow: "#ff8040" },
  { id: "tide", base: "#1d4c58", spot: "#9fe8f0", band: "#0b2a33", glow: "#66d0e0" },
  { id: "gale", base: "#3d5a3a", spot: "#d8f0c0", band: "#1d2c1c", glow: "#a8e07a" },
  { id: "dusk", base: "#3a2c4a", spot: "#e0c8ff", band: "#1a1226", glow: "#a06ad8" },
  { id: "dawn", base: "#7a5a2a", spot: "#ffe6a8", band: "#33240f", glow: "#ffd479" },
  { id: "storm", base: "#2f3a52", spot: "#c8d8ff", band: "#161d2c", glow: "#8fa8e8" },
];

/* Painted textures come from the same sets the town and the world use, so the
   ranch reads as one hand. Each set is paid once at load and shared. */
const texCache = new Map();
function pset(name, rx = 1, ry = 1) {
  const key = name + ":" + rx + "x" + ry;
  if (texCache.has(key)) return texCache.get(key);
  const p = loadSet(name)
    .then((s) => {
      if (!s) return null;
      const out = {};
      for (const k of ["map", "normalMap", "arm"]) {
        const t = s[k] && s[k].clone();
        if (t) {
          t.wrapS = t.wrapT = RepeatWrapping;
          t.repeat.set(rx, ry);
          t.channel = 0;
          t.anisotropy = 8;
          t.needsUpdate = true;
        }
        out[k] = t;
      }
      return out;
    })
    .catch(() => null);
  texCache.set(key, p);
  return p;
}

function dress(mat, setPromise, { normalScale = 0.8, rough = 1, metal = 0 } = {}) {
  if (!setPromise) return mat;
  setPromise.then((s) => {
    if (!s) return;
    if (s.map) mat.map = s.map;
    if (s.normalMap) {
      mat.normalMap = s.normalMap;
      mat.normalScale.set(normalScale, normalScale);
    }
    if (s.arm) {
      mat.roughnessMap = s.arm;
      mat.aoMap = s.arm;
      mat.aoMapIntensity = 0.7;
    }
    mat.roughness = rough;
    mat.metalness = metal;
    mat.needsUpdate = true;
  });
  return mat;
}

/* A tiny painted canvas for the flame tongues and the ash bed. */
function paint(w, h, draw) {
  let c = null;
  try {
    if (typeof document !== "undefined") {
      c = document.createElement("canvas");
      c.width = w;
      c.height = h;
    }
  } catch {}
  if (!c) return null;
  const g = c.getContext("2d");
  if (!g) return null;
  draw(g, w, h);
  return c;
}

function flameTexture(THREE) {
  const c = paint(64, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, h, 0, 0);
    gr.addColorStop(0, "rgba(255,226,170,0.95)");
    gr.addColorStop(0.35, "rgba(255,176,88,0.9)");
    gr.addColorStop(0.72, "rgba(232,96,36,0.45)");
    gr.addColorStop(1, "rgba(120,30,10,0)");
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(w * 0.5, 0);
    g.bezierCurveTo(w * 1.02, h * 0.36, w * 0.86, h * 0.78, w * 0.5, h);
    g.bezierCurveTo(w * 0.14, h * 0.78, w * -0.02, h * 0.36, w * 0.5, 0);
    g.fill();
  });
  if (!c) return null;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ashTexture(THREE) {
  const c = paint(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = g.createRadialGradient(w / 2, h / 2, w * 0.06, w / 2, h / 2, w * 0.5);
    r.addColorStop(0, "rgba(58,38,28,0.95)");
    r.addColorStop(0.55, "rgba(40,26,20,0.7)");
    r.addColorStop(1, "rgba(24,16,12,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
    let s = 7;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280), s / 233280);
    for (let i = 0; i < 40; i++) {
      const x = w / 2 + (rnd() - 0.5) * w * 0.8;
      const y = h / 2 + (rnd() - 0.5) * h * 0.8;
      g.fillStyle = i % 4 === 0 ? "rgba(255,132,64,0.5)" : "rgba(18,12,10,0.55)";
      g.beginPath();
      g.arc(x, y, 0.8 + rnd() * 2.2, 0, Math.PI * 2);
      g.fill();
    }
  });
  if (!c) return null;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---- the fire ring: painted stone, charred timber, a live flame ---- */
function buildFire(THREE, parent, bag) {
  const stoneSet = pset("cobblestone_floor_08", 1, 1);
  const barkSet = pset("bark_brown_02", 1, 2);
  const claySet = pset("plastered_wall_02", 2, 2);

  const stoneMat = dress(
    new THREE.MeshStandardMaterial({ color: 0xc4b39c, roughness: 0.92, metalness: 0.02, flatShading: false }),
    stoneSet,
    { normalScale: 1.1, rough: 0.92 },
  );
  const logMat = dress(
    new THREE.MeshStandardMaterial({ color: 0x6d5a44, roughness: 0.95, metalness: 0 }),
    barkSet,
    { normalScale: 1.2, rough: 0.95 },
  );

  // ring of hearth stones: one instanced draw
  const stones = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.155, 1),
    stoneMat,
    11,
  );
  stones.name = "hearth-stones";
  stones.castShadow = false;
  stones.receiveShadow = true;
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const sc = new THREE.Vector3();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2 + 0.25;
    const r = 0.63 + (i % 3) * 0.015;
    eu.set(0.2 + (i % 4) * 0.35, a * 1.7, 0.18 + (i % 3) * 0.22);
    q.setFromEuler(eu);
    sc.set(0.85 + (i % 3) * 0.12, 0.62 + (i % 2) * 0.1, 0.95);
    m4.compose(new THREE.Vector3(Math.cos(a) * r, 0.1, Math.sin(a) * r), q, sc);
    stones.setMatrixAt(i, m4);
    stones.setColorAt(i, new THREE.Color().setHSL(0.08, 0.1, 0.74 + (i % 4) * 0.045));
  }
  stones.instanceMatrix.needsUpdate = true;
  if (stones.instanceColor) stones.instanceColor.needsUpdate = true;
  bag.geometries.push(stones.geometry);
  bag.materials.push(stoneMat);
  parent.add(stones);

  // crossed logs under the flame: one instanced draw
  const logs = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.072, 0.085, 0.94, 9), logMat, 4);
  logs.name = "hearth-logs";
  logs.castShadow = false;
  logs.receiveShadow = true;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI + 0.18;
    eu.set(0, a, Math.PI / 2 - 0.1);
    q.setFromEuler(eu);
    sc.set(1, 0.9 + (i % 2) * 0.14, 1);
    m4.compose(new THREE.Vector3(0, 0.1 + (i % 2) * 0.05, 0), q, sc);
    logs.setMatrixAt(i, m4);
  }
  logs.instanceMatrix.needsUpdate = true;
  bag.geometries.push(logs.geometry);
  bag.materials.push(logMat);
  parent.add(logs);

  // painted ash bed
  const ashMap = ashTexture(THREE);
  const ashMat = new THREE.MeshStandardMaterial({
    map: ashMap || null,
    color: 0xffffff,
    roughness: 1,
    metalness: 0,
    emissive: new THREE.Color(0x91501f),
    emissiveIntensity: 0.45,
    transparent: true,
    depthWrite: false,
  });
  const ash = new THREE.Mesh(new THREE.CircleGeometry(0.66, 26), ashMat);
  ash.rotation.x = -Math.PI / 2;
  ash.position.y = 0.02;
  ash.name = "hearth-ash";
  bag.geometries.push(ash.geometry);
  bag.materials.push(ashMat);
  parent.add(ash);

  const flameMap = flameTexture(THREE);
  const flames = [];
  for (let i = 0; i < 4; i++) {
    const geo = new THREE.ConeGeometry(0.27 - i * 0.045, 0.82 + i * 0.12, 10, 1, true);
    const mat = new THREE.MeshBasicMaterial({
      map: flameMap || null,
      color: i === 0 ? 0xffd9a0 : i === 1 ? 0xffb066 : i === 2 ? 0xff8a3c : 0xffe9c4,
      transparent: true,
      opacity: i === 0 ? 0.6 : 0.5,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    bag.geometries.push(geo);
    bag.materials.push(mat);
    const f = new THREE.Mesh(geo, mat);
    f.position.set((i - 1.5) * 0.07, 0.32 + i * 0.05, 0);
    f.rotation.y = i * 0.9;
    f.name = "flame-" + i;
    parent.add(f);
    flames.push(f);
  }

  // embers
  const n = 30;
  const pos = new Float32Array(n * 3);
  const rise = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * 0.26;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = 0.2 + Math.random() * 1.3;
    pos[i * 3 + 2] = Math.sin(a) * r;
    rise[i] = 0.24 + Math.random() * 0.5;
  }
  const eg = new THREE.BufferGeometry();
  eg.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const em = new THREE.PointsMaterial({
    color: 0xffb070,
    size: 0.042,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  bag.geometries.push(eg);
  bag.materials.push(em);
  const embers = new THREE.Points(eg, em);
  embers.name = "hearth-embers";
  parent.add(embers);

  const light = new THREE.PointLight(0xffa25b, 7.6, 12, 2);
  light.position.set(0, 0.88, 0);
  light.name = "hearth-light";
  parent.add(light);

  const poolGeo = new THREE.CircleGeometry(3.05, 30);
  const poolMat = new THREE.MeshBasicMaterial({
    color: 0xffa25b,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  bag.geometries.push(poolGeo);
  bag.materials.push(poolMat);
  const pool = new THREE.Mesh(poolGeo, poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.position.y = 0.015;
  pool.name = "hearth-pool";
  parent.add(pool);

  // a low clay kerb keeps the stones from floating on the grass
  const kerbMat = dress(
    new THREE.MeshStandardMaterial({ color: 0xa8815c, roughness: 0.95, metalness: 0 }),
    claySet,
    { normalScale: 1, rough: 0.95 },
  );
  const kerb = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.82, 26), kerbMat);
  kerb.rotation.x = -Math.PI / 2;
  kerb.position.y = 0.018;
  kerb.name = "hearth-kerb";
  bag.geometries.push(kerb.geometry);
  bag.materials.push(kerbMat);
  parent.add(kerb);

  return { flames, embers, light, ash, positions: pos, rise, pool };
}

/* ---- six eggs, each with a painted shell, fine speckle and a soft sheen ---- */
function eggGeometry(THREE) {
  const pts = [];
  const steps = 22;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = t * 2 - 1;
    // broad at the base, gently drawn in at the crown: an egg, not a drop
    const r = 0.27 * Math.pow(1 - Math.pow(Math.abs(u), 2.6), 0.52) * (1 - 0.13 * t) + 0.0006;
    pts.push(new THREE.Vector2(r, t * 0.75));
  }
  const geo = new THREE.LatheGeometry(pts, 30);
  geo.computeVertexNormals();
  return geo;
}

function buildEggs(THREE, parent, bag, eggs) {
  const shellSet = pset("wet_sand_shell", 2.2, 1.6);
  const strawSet = pset("rough_linen", 3, 3);
  const geo = eggGeometry(THREE);
  bag.geometries.push(geo);

  // fine grain: one painted speckle sheet, shared by all six shells
  const speck = paint(128, 128, (g, w, h) => {
    g.fillStyle = "#8a8a8a";
    g.fillRect(0, 0, w, h);
    let s = 29;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280), s / 233280);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = rnd() > 0.5 ? "#c6c6c6" : "#5c5c5c";
      g.beginPath();
      g.arc(rnd() * w, rnd() * h, 0.5 + rnd() * 1.6, 0, Math.PI * 2);
      g.fill();
    }
  });
  let speckTex = null;
  if (speck) {
    speckTex = new THREE.CanvasTexture(speck);
    speckTex.wrapS = speckTex.wrapT = RepeatWrapping;
    speckTex.repeat.set(3, 2);
  }

  const nestMat = dress(
    new THREE.MeshStandardMaterial({ color: 0xd9b97f, roughness: 0.98, metalness: 0 }),
    strawSet,
    { normalScale: 1.2, rough: 0.98 },
  );
  const nestGeo = new THREE.TorusGeometry(0.215, 0.045, 7, 20);
  const nests = new THREE.InstancedMesh(nestGeo, nestMat, Math.max(1, eggs.length));
  nests.name = "egg-nests";
  nests.receiveShadow = true;
  nests.castShadow = false;
  bag.geometries.push(nestGeo);
  bag.materials.push(nestMat);
  parent.add(nests);

  const out = [];
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const eu = new THREE.Euler();
  const sc = new THREE.Vector3(1, 1, 1);
  for (let i = 0; i < eggs.length; i++) {
    const e = eggs[i];
    const shell = e.shell || SHELLS[i % SHELLS.length];
    const art = e.art || null;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.62,
      metalness: 0.04,
      emissive: new THREE.Color(shell.glow || "#000000"),
      emissiveIntensity: 0.16,
      envMapIntensity: 1.25,
    });
    if (!art) {
      const cvs = shellCanvas(THREE, shell, i + 1);
      if (cvs) {
        const t = new THREE.CanvasTexture(cvs);
        t.colorSpace = THREE.SRGBColorSpace;
        mat.map = t;
        mat.needsUpdate = true;
      }
    }
    dress(mat, shellSet, { normalScale: 0.42, rough: 0.6, metal: 0.04 });
    if (speckTex) {
      mat.bumpMap = speckTex;
      mat.bumpScale = 0.012;
    }
    if (art) {
      try {
        new THREE.TextureLoader().load(
          art,
          (t) => {
            t.colorSpace = THREE.SRGBColorSpace;
            t.anisotropy = 8;
            mat.map = t;
            mat.needsUpdate = true;
          },
          undefined,
          () => {},
        );
      } catch {}
    }
    bag.materials.push(mat);
    const a = (i / Math.max(1, eggs.length)) * Math.PI * 2 - Math.PI / 2;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.scale.setScalar(0.92);
    mesh.position.set(Math.cos(a) * RING, 0.015, Math.sin(a) * RING);
    mesh.rotation.y = a;
    mesh.rotation.z = Math.sin(a * 2.3) * 0.035;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = "egg-" + (e.id || i);
    parent.add(mesh);

    eu.set(-Math.PI / 2, 0, a);
    q.setFromEuler(eu);
    m4.compose(new THREE.Vector3(mesh.position.x, 0.045, mesh.position.z), q, sc);
    nests.setMatrixAt(i, m4);

    out.push({ ...e, mesh, index: i, angle: a });
  }
  nests.instanceMatrix.needsUpdate = true;
  return out;
}

function shellCanvas(THREE, shell, seed) {
  const c = paint(256, 256, (g, w, h) => {
    g.fillStyle = shell.base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = shell.band;
    g.fillRect(0, h * 0.58, w, h * 0.1);
    g.fillStyle = shell.spot;
    let s = seed * 9301 + 49297;
    const rnd = () => ((s = (s * 9301 + 49297) % 233280), s / 233280);
    for (let i = 0; i < 150; i++) {
      const x = rnd() * w;
      const y = rnd() * h;
      const r = 0.6 + rnd() * 2.6;
      g.globalAlpha = 0.25 + rnd() * 0.6;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    const rg = g.createRadialGradient(w * 0.38, h * 0.3, w * 0.04, w * 0.5, h * 0.55, w * 0.72);
    rg.addColorStop(0, shell.glow + "55");
    rg.addColorStop(1, "rgba(0,0,0,0.18)");
    g.fillStyle = rg;
    g.fillRect(0, 0, w, h);
  });
  return c || null;
}

/* ---- the elder: same silhouette, now in painted cloth ---- */
function buildElder(THREE, parent, bag) {
  const cloth = pset("rough_linen", 2, 2);
  const g = new THREE.Group();
  const robe = new THREE.MeshStandardMaterial({ color: 0xb08a5e, roughness: 0.95, metalness: 0.02 });
  cloth.then((s) => {
    if (s && s.normalMap) {
      robe.normalMap = s.normalMap;
      robe.normalScale.set(0.6, 0.6);
      robe.needsUpdate = true;
    }
  });
  const skin = new THREE.MeshStandardMaterial({ color: 0xba9564, roughness: 0.8 });
  const hood = new THREE.MeshStandardMaterial({ color: 0xd8c8a0, roughness: 0.95 });
  bag.materials.push(robe, skin, hood);

  const coneGeo = new THREE.ConeGeometry(0.42, 1.34, 10);
  const headGeo = new THREE.SphereGeometry(0.145, 12, 10);
  const hoodGeo = new THREE.SphereGeometry(0.155, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  const armGeo = new THREE.CylinderGeometry(0.045, 0.055, 0.62, 6);
  const staffGeo = new THREE.CylinderGeometry(0.022, 0.026, 1.55, 6);
  const gemGeo = new THREE.OctahedronGeometry(0.05, 0);
  bag.geometries.push(coneGeo, headGeo, hoodGeo, armGeo, staffGeo, gemGeo);

  const body = new THREE.Mesh(coneGeo, robe);
  body.position.y = 0.67;
  body.castShadow = false;
  g.add(body);
  const head = new THREE.Mesh(headGeo, skin);
  head.position.y = 1.46;
  g.add(head);
  const cap = new THREE.Mesh(hoodGeo, hood);
  cap.position.y = 1.49;
  cap.rotation.x = -0.22;
  g.add(cap);
  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(armGeo, robe);
    arm.position.set(s * 0.26, 1.02, 0.02);
    arm.rotation.z = s * 0.26;
    g.add(arm);
  }
  const staff = new THREE.Mesh(staffGeo, new THREE.MeshStandardMaterial({ color: 0x6a5640, roughness: 0.95 }));
  staff.position.set(0.34, 0.78, 0.06);
  staff.rotation.z = -0.06;
  g.add(staff);
  const gem = new THREE.Mesh(gemGeo, new THREE.MeshBasicMaterial({ color: 0xffb066, toneMapped: false }));
  gem.position.set(0.34, 1.58, 0.06);
  g.add(gem);
  parent.add(g);
  return { group: g, gem };
}

/* ---- the trough: painted clay body, timber rim, water that answers ---- */
export function buildTrough({
  THREE,
  parent,
  x = 0,
  z = 0,
  width = 2,
  depth = 0.8,
  height = 0.62,
  stand = true,
  tap = true,
  blockers = null,
  block = true,
} = {}) {
  if (!THREE || !parent) throw new Error("buildTrough needs THREE and a parent");
  const bag = { geometries: [], materials: [] };
  const g = new THREE.Group();
  g.name = "ranchTrough";
  g.position.set(x, 0, z);
  parent.add(g);

  const big = width > 1;
  const woodSet = pset("brown_planks_05", big ? 2 : 1, 1);
  const claySet = pset("plastered_wall_02", big ? 2 : 1, big ? 2 : 1);
  const waterSet = pset("wet_sand_shell", big ? 1.6 : 1, big ? 1.6 : 1);

  const wood = dress(
    new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.92, metalness: 0.02 }),
    woodSet,
    { normalScale: 1.1, rough: 0.92 },
  );
  const clay = dress(
    new THREE.MeshStandardMaterial({ color: 0xb08a62, roughness: 0.95, metalness: 0.02 }),
    claySet,
    { normalScale: 0.9, rough: 0.95 },
  );
  const iron = new THREE.MeshStandardMaterial({
    color: 0x4b4842,
    roughness: 0.34,
    metalness: 0.82,
    envMapIntensity: 1.1,
  });
  const water = new THREE.MeshStandardMaterial({
    color: 0x4c7f77,
    roughness: 0.09,
    metalness: 0.2,
    transparent: true,
    opacity: 0.92,
    envMapIntensity: 1.35,
  });
  waterSet.then((s) => {
    if (s && s.normalMap) {
      water.normalMap = s.normalMap;
      water.normalScale.set(0.5, 0.5);
      water.needsUpdate = true;
    }
  });
  bag.materials.push(wood, clay, iron, water);

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), clay);
  body.position.y = height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  bag.geometries.push(body.geometry);

  const wall = Math.min(width, depth) * 0.11;
  const ox = width * 0.5 + 0.08;
  const oz = depth * 0.5 + 0.08;
  const sh = new THREE.Shape();
  sh.moveTo(-ox, -oz);
  sh.lineTo(ox, -oz);
  sh.lineTo(ox, oz);
  sh.lineTo(-ox, oz);
  sh.lineTo(-ox, -oz);
  const hole = new THREE.Path();
  const ix = width * 0.47;
  const iz = depth * 0.41;
  hole.moveTo(-ix, -iz);
  hole.lineTo(-ix, iz);
  hole.lineTo(ix, iz);
  hole.lineTo(ix, -iz);
  hole.lineTo(-ix, -iz);
  sh.holes.push(hole);
  const rim = new THREE.Mesh(
    new THREE.ExtrudeGeometry(sh, { depth: wall, bevelEnabled: false }),
    wood,
  );
  rim.rotation.x = -Math.PI / 2;
  rim.position.y = height - 0.02;
  rim.castShadow = true;
  rim.receiveShadow = true;
  g.add(rim);
  bag.geometries.push(rim.geometry);

  const surf = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.93, depth * 0.8),
    water,
  );
  surf.rotation.x = -Math.PI / 2;
  surf.position.y = height + 0.015;
  surf.name = "trough-water";
  surf.renderOrder = 1;
  g.add(surf);
  bag.geometries.push(surf.geometry);
  surf.onBeforeRender = () => {
    const t = performance.now() * 0.001;
    const n = water.normalMap;
    if (n) n.offset.set((t * 0.045) % 1, (t * 0.031) % 1);
  };

  if (stand) {
    const legs = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.08, height + 0.04, depth + 0.06),
      iron,
      2,
    );
    const o = new THREE.Object3D();
    for (let i = 0; i < 2; i++) {
      o.position.set(i ? width * 0.33 : -width * 0.33, height * 0.5, 0);
      o.updateMatrix();
      legs.setMatrixAt(i, o.matrix);
    }
    legs.instanceMatrix.needsUpdate = true;
    legs.castShadow = true;
    legs.name = "trough-legs";
    g.add(legs);
    bag.geometries.push(legs.geometry);
  }

  if (tap) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.05, 0.46, 10),
      iron,
    );
    pipe.rotation.z = Math.PI / 2;
    pipe.position.set(width * 0.53, height * 0.8, 0);
    pipe.castShadow = true;
    g.add(pipe);
    bag.geometries.push(pipe.geometry);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.2, 10), iron);
    knob.position.set(width * 0.64, height * 0.65, 0);
    g.add(knob);
    bag.geometries.push(knob.geometry);
  }

  if (blockers && block) blockers.push({ x, z, r: Math.max(0.9, width * 0.55), h: height + 0.3, own: "trough" });
  return g;
}

export function buildOpening({
  THREE,
  scene,
  centre = { x: 0, z: 0 },
  eggs = [],
  onTake = () => {},
  onElderLine = null,
  elderLines = [],
} = {}) {
  if (!THREE || !scene) throw new Error("buildOpening needs THREE and a scene");
  const bag = { geometries: [], materials: [] };
  const root = new THREE.Group();
  root.name = "opening";
  root.position.set(centre.x, 0, centre.z);
  scene.add(root);

  const fire = buildFire(THREE, root, bag);
  const elder = buildElder(THREE, root, bag);
  elder.group.position.set(1.9, 0, -0.4);
  elder.group.rotation.y = -2.1;

  const eggsOut = buildEggs(THREE, root, bag, eggs);

  let promptEl = null;
  if (typeof document !== "undefined") {
    promptEl = document.createElement("button");
    promptEl.id = "eggPrompt";
    promptEl.type = "button";
    promptEl.style.cssText = [
      "position:fixed",
      "left:50%",
      "bottom:124px",
      "transform:translateX(-50%)",
      "display:none",
      "z-index:60",
      "max-width:min(90vw,420px)",
      "padding:9px 14px",
      "border-radius:12px",
      "border:1px solid #ffb06666",
      "background:#140c22e6",
      "color:#ffe9c6",
      "font:inherit",
      "font-size:calc(12.5px * min(var(--ui-read,1),1.8))",
      "line-height:1.45",
      "text-align:center",
      "cursor:pointer",
      "box-shadow:0 6px 22px #0008",
    ].join(";");
    document.body.appendChild(promptEl);
  }

  let near = null;
  let taken = false;
  let clock = 0;
  let spoke = false;

  function speakElder() {
    if (spoke) return;
    spoke = true;
    if (typeof onElderLine === "function") onElderLine(elderLines);
  }
  function takeNearest() {
    if (!near || taken) return false;
    taken = true;
    if (promptEl) promptEl.style.display = "none";
    onTake(near);
    return true;
  }

  function update(dt, playerPos) {
    if (!playerPos) return;
    clock += Math.max(0, Math.min(0.1, dt || 0));
    for (let i = 0; i < fire.flames.length; i++) {
      const f = fire.flames[i];
      const p =
        Math.sin(clock * (7 + i * 2.3) + i) * 0.5 +
        Math.sin(clock * 13.1 + i * 1.7) * 0.5;
      f.scale.set(1 + p * 0.1, 1 + p * 0.24, 1 + p * 0.1);
      f.rotation.y += (dt || 0) * (0.6 + i * 0.2);
    }
    fire.light.intensity = 7.6 + Math.sin(clock * 9.3) * 1.0 + Math.sin(clock * 21.7) * 0.45;
    fire.pool.material.opacity = 0.11 + Math.sin(clock * 3.1) * 0.02;
    fire.ash.material.emissiveIntensity = 0.4 + Math.sin(clock * 5.2) * 0.08;

    const wp = fire.positions;
    for (let i = 0; i < wp.length / 3; i++) {
      wp[i * 3 + 1] += fire.rise[i] * (dt || 0);
      if (wp[i * 3 + 1] > 2.1) {
        const a = Math.random() * Math.PI * 2;
        const r = Math.random() * 0.28;
        wp[i * 3] = Math.cos(a) * r;
        wp[i * 3 + 1] = 0.2;
        wp[i * 3 + 2] = Math.sin(a) * r;
      }
    }
    fire.embers.geometry.attributes.position.needsUpdate = true;
    elder.gem.rotation.y += (dt || 0) * 0.9;

    const ex = root.position.x + elder.group.position.x;
    const ez = root.position.z + elder.group.position.z;
    if (Math.hypot(playerPos.x - ex, playerPos.z - ez) < 6.5) speakElder();

    let best = null;
    let bestD = Infinity;
    for (const e of eggsOut) {
      const x = root.position.x + e.mesh.position.x;
      const z = root.position.z + e.mesh.position.z;
      const d = Math.hypot(playerPos.x - x, playerPos.z - z);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
      e.mesh.position.y = 0.015 + Math.sin(clock * 1.4 + e.index) * 0.006;
    }
    near = bestD <= NEAR ? best : null;
    if (promptEl) {
      if (near && !taken) {
        promptEl.style.display = "block";
        promptEl.textContent = near.eggName
          ? `${near.eggName} \u2014 ${near.line || "take it"}`
          : `Take ${near.name || "this egg"}`;
      } else {
        promptEl.style.display = "none";
      }
    }
    if (taken && promptEl) promptEl.style.display = "none";
  }

  if (promptEl) promptEl.onclick = () => {
    speakElder();
    takeNearest();
  };

  function dispose() {
    if (promptEl && promptEl.parentNode) promptEl.parentNode.removeChild(promptEl);
    scene.remove(root);
    for (const g of bag.geometries) {
      try {
        g.dispose();
      } catch {}
    }
    for (const m of bag.materials) {
      try {
        if (m.map && m.map.dispose) m.map.dispose();
        m.dispose();
      } catch {}
    }
  }

  return {
    group: root,
    eggs: eggsOut,
    elder,
    fire,
    spawn: { x: centre.x, z: centre.z + 5.6 },
    update,
    takeNearest,
    speakElder,
    dispose,
    get promptEl() {
      return promptEl;
    },
    stats: () => ({
      eggs: eggsOut.length,
      shells: eggsOut.length,
      radius: RING,
      near: near ? near.id : null,
    }),
  };
}

var api = { buildOpening, SHELLS, RING, NEAR };
export { NEAR, RING, buildElder };
export default api;
