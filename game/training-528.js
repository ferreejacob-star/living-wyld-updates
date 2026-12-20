/* Build 528 — the Training Ground, built for real.

   The layout table has said "Training Ground at x −300, z −60" since build 487
   and nothing was ever built there. This file builds it on the ranch's north
   stretch: one big open area, split-rail fence far back, worn paths between four
   stations that each read on their own, lantern posts, a treeline beyond the
   fence, and the ranch's night light — muted moon, lantern pools, mushrooms only
   along the fence and wall bases, sparse fireflies, ground mist.

   The group is named `training-ground-528`, so the place finder can name it.
   `window.__TRAIN528` reports its position, its open area and its stations.
*/

import * as THREE from "three";

const AT = { x: 45, z: -34, chosen: false };   /* build 530: chosen by chooseSpot() */
const AREA = { w: 62, d: 52 };    /* metres of open ground */
const S = { built: false, group: null, at: AT, area: AREA, stations: [], openArea: 0, meshes: 0, lights: 0, lanterns: [] };

const mat = (colour, rough, metal, emissive, eIntensity) => {
  const m = new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: metal || 0 });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = eIntensity == null ? 1 : eIntensity; }
  return m;
};

/* build 529 — the floor sits on the ground.
   The 528 floor was placed at 0 because the sample found nothing. Now the ground
   is sampled at the yard centre, then at four points 10 m around it, then at the
   ranch itself, and the median hit is used. `groundSource` records which one. */
function sampleGround(x, z, list) {
  const g = window.__wyld;
  const scene = g && g.scene;
  if (!scene) return null;
  const rc = new THREE.Raycaster();
  rc.far = 260;
  const hits = [];
  for (const [dx, dz] of list) {
    rc.set(new THREE.Vector3(x + dx, 200, z + dz), new THREE.Vector3(0, -1, 0));
    const h = rc.intersectObjects(scene.children, true).filter((o) => {
      if (!o.object.isMesh || !o.object.visible) return false;
      if (o.object.userData && o.object.userData.train528) return false;
      return true;
    })[0];
    if (h) hits.push({ y: h.point.y, name: h.object.name || h.object.type });
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a.y - b.y);
  return hits[Math.floor(hits.length / 2)];
}

function groundY(x, z) {
  const probes = [[0, 0], [10, 0], [-10, 0], [0, 10], [0, -10], [16, 16], [-16, -16]];
  let s = sampleGround(x, z, probes);
  S.groundSource = s ? { name: s.name, y: +s.y.toFixed(2), from: "yard" } : null;
  if (!s) {
    s = sampleGround(45, 25, [[0, 0], [6, 6], [-6, -6]]);
    if (s) S.groundSource = { name: s.name, y: +s.y.toFixed(2), from: "ranch" };
  }
  if (!s) { S.groundSource = { name: null, y: 0, from: "fallback" }; return 0; }
  return s.y;
}

function box(w, h, d, material, x, y, z, ry) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  m.castShadow = true; m.receiveShadow = true;
  m.userData.train528 = true;
  S.meshes += 1;
  return m;
}

function cyl(rt, rb, h, seg, material, x, y, z) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg || 10), material);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  m.userData.train528 = true;
  S.meshes += 1;
  return m;
}

/* build 530 — one attempt at the place. From the ranch origin the north and east
   offsets are tried in order; the first with a real ground mesh and no town mesh
   within 20 m wins. If none wins, the yard is parked and says why. */
function chooseSpot() {
  const g = window.__wyld;
  const scene = g && g.scene;
  if (!scene) return false;
  const ranch = { x: 0, z: 46 };
  const cands = [];
  for (const d of [40, 60, 80]) { cands.push({ x: ranch.x, z: ranch.z - d, side: "north " + d }); cands.push({ x: ranch.x + d, z: ranch.z, side: "east " + d }); }
  const rc = new THREE.Raycaster();
  const townWithin20 = (x, z) => {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      rc.set(new THREE.Vector3(x, 200, z), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)));
      rc.far = 20;
      const h = rc.intersectObjects(scene.children, true).filter((o) => o.object.isMesh && o.object.visible && !(o.object.userData && o.object.userData.train528))[0];
      if (h && /town:|streets:|plan487|cityWall|town-props/i.test((h.object.name || "") + " " + ((h.object.parent && h.object.parent.name) || ""))) return h.object.name || "town mesh";
    }
    return null;
  };
  const tries = [];
  for (const c of cands) {
    const s = sampleGround(c.x, c.z, [[0, 0], [8, 8], [-8, -8], [8, -8], [-8, 8]]);
    if (!s || !s.name || /^Mesh$/.test(s.name)) { tries.push({ side: c.side, ok: false, why: s ? "ground is unnamed " + s.name : "no ground" }); continue; }
    const town = townWithin20(c.x, c.z);
    if (town) { tries.push({ side: c.side, ok: false, why: "town mesh " + town + " within 20 m" }); continue; }
    AT.x = c.x; AT.z = c.z; AT.y = s.y; AT.chosen = true;
    S.groundSource = { name: s.name, y: +s.y.toFixed(2), from: "yard at " + c.side };
    S.tries = tries.concat([{ side: c.side, ok: true, why: "ground " + s.name + " at " + s.y.toFixed(2) }]);
    return true;
  }
  S.tries = tries;
  S.parked = tries.map((t) => t.side + ": " + t.why).join("; ");
  return false;
}

function build() {
  if (S.built) return S;
  if (!AT.chosen && !chooseSpot()) return S;      /* 530: parked, not placed at 0 */
  const g = window.__wyld;
  const scene = g && g.scene;
  if (!scene) return S;
  const y0 = groundY(AT.x, AT.z);
  if (!S.groundSource || S.groundSource.from === "fallback") return S;   /* 529: wait for the terrain */
  const group = new THREE.Group();
  group.name = "training-ground-528";
  group.position.set(AT.x, y0, AT.z);
  group.userData.train528 = true;

  const dirt = mat(0x6b5a44, 0.96, 0);
  const worn = mat(0x7d6a50, 0.94, 0);
  const wood = mat(0x6a4a2c, 0.9, 0);
  const darkWood = mat(0x4a3320, 0.92, 0);
  const stone = mat(0x77786f, 0.95, 0);
  const mossy = mat(0x5d6b4a, 0.96, 0);
  const iron = mat(0x4a4f56, 0.42, 0.75);
  const sand = mat(0xa89372, 0.98, 0);
  const straw = mat(0xa88b4e, 0.95, 0);
  const water = new THREE.MeshStandardMaterial({ color: 0x2f6f7a, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.78 });
  const leaf = mat(0x2f4a30, 0.95, 0);

  /* ---- the open ground: one worn patch, so the area reads as a yard ---- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(AREA.w, AREA.d), dirt);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.03;
  floor.receiveShadow = true;
  floor.name = "training-ground-floor-528";
  floor.userData.train528 = true;
  group.add(floor);
  S.meshes += 1;

  /* ---- worn paths between the stations ---- */
  const pathTo = (x, z, w) => {
    const len = Math.hypot(x, z);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(len, w || 2.2), worn);
    p.rotation.x = -Math.PI / 2;
    p.rotation.z = -Math.atan2(z, x);
    p.position.set(x / 2, 0.05, z / 2);
    p.receiveShadow = true;
    p.userData.train528 = true;
    group.add(p);
    S.meshes += 1;
  };

  /* ---- the split-rail fence, far back: posts and two rails ---- */
  const postGeo = new THREE.BoxGeometry(0.22, 1.35, 0.22);
  const posts = [];
  const railGeo = new THREE.BoxGeometry(3.2, 0.12, 0.09);
  const rails = [];
  const edge = { x: AREA.w / 2 - 2, z: AREA.d / 2 - 2 };
  for (let x = -edge.x; x <= edge.x; x += 3.2) { posts.push([x, 0.66, -edge.z]); rails.push([x + 1.6, 0.95, -edge.z, 0]); rails.push([x + 1.6, 0.55, -edge.z, 0]); }
  for (let z = -edge.z + 3.2; z <= edge.z; z += 3.2) { posts.push([-edge.x, 0.66, z]); posts.push([edge.x, 0.66, z]); }
  const postMesh = new THREE.InstancedMesh(postGeo, darkWood, posts.length);
  postMesh.name = "training-fence-posts-528";
  postMesh.castShadow = true; postMesh.receiveShadow = true;
  const mtx = new THREE.Matrix4();
  posts.forEach((p, i) => { mtx.makeTranslation(p[0], p[1], p[2]); postMesh.setMatrixAt(i, mtx); });
  postMesh.instanceMatrix.needsUpdate = true;
  postMesh.userData.train528 = true;
  group.add(postMesh);
  const railMesh = new THREE.InstancedMesh(railGeo, darkWood, rails.length);
  railMesh.name = "training-fence-rails-528";
  railMesh.castShadow = true;
  rails.forEach((r, i) => { mtx.makeTranslation(r[0], r[1], r[2]); railMesh.setMatrixAt(i, mtx); });
  railMesh.instanceMatrix.needsUpdate = true;
  railMesh.userData.train528 = true;
  group.add(railMesh);
  S.meshes += 2;

  /* ---- the treeline beyond the fence ---- */
  const treeGeo = new THREE.ConeGeometry(2.4, 7.5, 7);
  const trees = new THREE.InstancedMesh(treeGeo, leaf, 22);
  trees.name = "training-treeline-528";
  trees.castShadow = true;
  const placed = [];
  for (let i = 0; i < 22; i++) {
    const side = i % 2 ? 1 : -1;
    const x = (i / 22) * (AREA.w + 16) - (AREA.w + 16) / 2 + (Math.random() - 0.5) * 3;
    const z = side * (edge.z + 5 + Math.random() * 8);
    const s = 0.8 + Math.random() * 0.6;
    mtx.compose(new THREE.Vector3(x, 3.4 * s, z), new THREE.Quaternion(), new THREE.Vector3(s, s, s));
    trees.setMatrixAt(i, mtx);
    placed.push([x, z]);
  }
  trees.instanceMatrix.needsUpdate = true;
  trees.userData.train528 = true;
  group.add(trees);

  /* ---- lantern posts: a warm pool each ---- */
  const lanternAt = (x, z) => {
    const post = cyl(0.1, 0.13, 2.6, 8, darkWood, x, 1.3, z);
    group.add(post);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffa451, emissiveIntensity: 2.4, roughness: 0.5 }));
    head.position.set(x, 2.72, z);
    head.name = "training-lantern-528";
    head.userData.train528 = true;
    group.add(head);
    const light = new THREE.PointLight(0xffb066, 9, 14, 2);
    light.position.set(x, 2.6, z);
    light.userData.train528 = true;
    group.add(light);
    S.lights += 1;
    S.lanterns.push([x, z]);
  };
  for (const [x, z] of [[-edge.x + 3, -edge.z + 3], [edge.x - 3, -edge.z + 3], [-edge.x + 3, edge.z - 6], [edge.x - 3, edge.z - 6], [-6, -edge.z + 6], [6, -edge.z + 6]]) lanternAt(x, z);

  /* ---- station 1: the strength hill ---- */
  const hillX = -16, hillZ = -edge.z + 14;
  const hill = new THREE.Mesh(new THREE.ConeGeometry(6.4, 5.2, 18, 1, true), mossy);
  hill.position.set(hillX, 2.6, hillZ);
  hill.userData.train528 = true;
  hill.receiveShadow = true;
  group.add(hill);
  const boulder = new THREE.Mesh(new THREE.IcosahedronGeometry(2.1, 1), mossy);
  boulder.position.set(hillX + 4.2, 1.4, hillZ + 4.4);
  boulder.userData.train528 = true;
  boulder.castShadow = true;
  group.add(boulder);
  group.add(cyl(0.1, 0.12, 2.2, 8, darkWood, hillX - 4.6, 1.1, hillZ + 4.6));
  group.add(box(0.9, 0.6, 0.06, worn, hillX - 4.6, 2.1, hillZ + 4.6));       /* the tally plaque */
  group.add(box(0.16, 0.5, 0.3, mat(0x8a5a3a, 0.9, 0), hillX - 4.35, 1.6, hillZ + 4.55));
  pathTo(hillX, hillZ + 2);
  S.stations.push({ name: "strength-hill", at: [hillX, hillZ] });

  /* ---- station 2: the waterfall ---- */
  const wfX = 15, wfZ = -edge.z + 13;
  group.add(box(5.6, 3.4, 2.6, stone, wfX, 1.7, wfZ - 2.2));                 /* the rock shelf */
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3.2), water);
  sheet.position.set(wfX, 1.7, wfZ - 0.85);
  sheet.userData.train528 = true;
  group.add(sheet);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(3.1, 24), water);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(wfX, 0.06, wfZ + 1.6);
  pool.userData.train528 = true;
  group.add(pool);
  group.add(box(2.2, 0.28, 1.5, stone, wfX, 0.16, wfZ + 1.4));                /* the worn flat rock */
  group.add(box(2.2, 0.12, 0.5, darkWood, wfX + 4.4, 0.72, wfZ + 2.4));       /* bench seat */
  group.add(box(0.14, 0.72, 0.14, darkWood, wfX + 3.5, 0.36, wfZ + 2.4));
  group.add(box(0.14, 0.72, 0.14, darkWood, wfX + 5.3, 0.36, wfZ + 2.4));
  group.add(box(0.7, 0.16, 0.5, mat(0xc9d7d2, 0.95, 0), wfX + 4.4, 0.86, wfZ + 2.4)); /* folded towels */
  pathTo(wfX, wfZ + 3);
  S.stations.push({ name: "waterfall", at: [wfX, wfZ] });

  /* ---- station 3: the lifting platform ---- */
  const lpX = -16, lpZ = edge.z - 14;
  group.add(box(7, 0.55, 5, mat(0x5a4a3a, 0.92, 0), lpX, 0.28, lpZ));        /* the scuffed thick platform */
  group.add(box(6.2, 0.06, 4.2, worn, lpX, 0.57, lpZ));
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.4, 8), iron);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(lpX, 1.28, lpZ);
  bar.userData.train528 = true;
  group.add(bar);
  group.add(cyl(0.55, 0.55, 0.35, 14, stone, lpX - 1.35, 0.33, lpZ));
  group.add(cyl(0.55, 0.55, 0.35, 14, stone, lpX + 1.35, 0.33, lpZ));
  pathTo(lpX, lpZ - 3);
  S.stations.push({ name: "lifting-platform", at: [lpX, lpZ] });

  /* ---- station 4: the sparring ring ---- */
  const srX = 15, srZ = edge.z - 14;
  const ringFloor = new THREE.Mesh(new THREE.CircleGeometry(6, 28), sand);
  ringFloor.rotation.x = -Math.PI / 2;
  ringFloor.position.set(srX, 0.07, srZ);
  ringFloor.userData.train528 = true;
  ringFloor.receiveShadow = true;
  group.add(ringFloor);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    group.add(cyl(0.09, 0.11, 1.15, 8, darkWood, srX + Math.sin(a) * 6, 0.58, srZ + Math.cos(a) * 6));
  }
  const rope = new THREE.Mesh(new THREE.TorusGeometry(6, 0.06, 6, 40), mat(0x9a8a63, 0.95, 0));
  rope.rotation.x = Math.PI / 2;
  rope.position.set(srX, 0.95, srZ);
  rope.userData.train528 = true;
  group.add(rope);
  /* the patched straw dummy */
  group.add(cyl(0.42, 0.5, 1.7, 10, straw, srX, 0.85, srZ));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 10, 8), straw);
  head.position.set(srX, 1.95, srZ);
  head.userData.train528 = true;
  group.add(head);
  group.add(box(1.7, 0.16, 0.16, straw, srX, 1.5, srZ));
  group.add(box(0.5, 0.5, 0.03, mat(0x8a7a5a, 0.95, 0), srX, 1.05, srZ + 0.45));  /* the patch */
  pathTo(srX, srZ - 3);
  S.stations.push({ name: "sparring-ring", at: [srX, srZ] });

  /* ---- night light: mushrooms only along the fence and wall bases ---- */
  const mushColours = [0xb98cff, 0x7fe8e0, 0xffc46a];
  const mushGeo = new THREE.SphereGeometry(0.16, 8, 6);
  const mush = new THREE.InstancedMesh(mushGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1.8, roughness: 0.6, vertexColors: false }), 36);
  mush.name = "training-mushrooms-528";
  mush.userData.train528 = true;
  const col = new THREE.Color();
  let mi = 0;
  for (let i = 0; i < 36 && mi < 36; i++) {
    const along = (i % 2 === 0);
    const t = (Math.random() * 2 - 1);
    const x = along ? t * edge.x : (Math.random() < 0.5 ? -edge.x + 0.6 : edge.x - 0.6);
    const z = along ? -edge.z + 0.6 : t * edge.z;
    mtx.makeTranslation(x, 0.16, z);
    mush.setMatrixAt(mi, mtx);
    col.setHex(mushColours[mi % 3]);
    mush.setColorAt(mi, col);
    mi++;
  }
  mush.count = mi;
  mush.instanceMatrix.needsUpdate = true;
  if (mush.instanceColor) mush.instanceColor.needsUpdate = true;
  group.add(mush);

  /* ---- fireflies, low and sparse ---- */
  const flyGeo = new THREE.BufferGeometry();
  const flyPos = new Float32Array(60 * 3);
  for (let i = 0; i < 60; i++) {
    flyPos[i * 3] = (Math.random() - 0.5) * AREA.w * 0.9;
    flyPos[i * 3 + 1] = 0.5 + Math.random() * 1.6;
    flyPos[i * 3 + 2] = (Math.random() - 0.5) * AREA.d * 0.9;
  }
  flyGeo.setAttribute("position", new THREE.BufferAttribute(flyPos, 3));
  const flies = new THREE.Points(flyGeo, new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.16, transparent: true, opacity: 0.85, depthWrite: false }));
  flies.name = "training-fireflies-528";
  flies.userData.train528 = true;
  group.add(flies);

  /* ---- mist creeping over the ground ---- */
  const mistMat = new THREE.MeshBasicMaterial({ color: 0xcfe0e8, transparent: true, opacity: 0.09, depthWrite: false });
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(AREA.w * 0.9, AREA.d * 0.8), mistMat);
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.35 + i * 0.22;
    m.userData.train528 = true;
    m.name = "training-mist-528";
    group.add(m);
  }

  scene.add(group);
  S.group = group;
  S.built = true;
  S.at.y = y0;
  S.openArea = Math.round(AREA.w * AREA.d);
  try {
    window.__PLACES528 = window.__PLACES528 || [];
    window.__PLACES528.push({ key: "training-ground-528", name: "Training Ground", zone: "hollow", x: AT.x, z: AT.z, area: S.openArea });
  } catch {}
  return S;
}

/* ---- the prompt at the gate ---- */
function prompt() {
  if (typeof document === "undefined") return false;
  if (document.getElementById("train528Prompt")) return true;
  const d = document.createElement("div");
  d.id = "train528Prompt";
  d.textContent = "TRAINING GROUND";
  Object.assign(d.style, {
    position: "fixed", left: "50%", transform: "translateX(-50%)", bottom: "150px",
    font: "700 11px/1 Verdana, sans-serif", letterSpacing: "2px", color: "#ffe9cf",
    background: "#1b1030cc", border: "1px solid #ffb06666", borderRadius: "8px",
    padding: "6px 10px", zIndex: 14, pointerEvents: "none", display: "none",
  });
  document.body.appendChild(d);
  return true;
}

function tick() {
  if (!S.built) { build(); return; }
  const g = window.__wyld;
  const p = g && g.player && g.player.pos;
  if (!p) return;
  const el = document.getElementById("train528Prompt");
  if (!el) return;
  const d = Math.hypot(p.x - AT.x, p.z - (AT.z + AREA.d / 2 - 3));
  el.style.display = d < 9 ? "block" : "none";
  /* fireflies drift, slowly */
  const flies = S.group && S.group.getObjectByName("training-fireflies-528");
  if (flies && flies.geometry) {
    const t = performance.now() * 0.0002;
    const arr = flies.geometry.attributes.position.array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i + 1] += Math.sin(t + i) * 0.002;
      if (arr[i + 1] < 0.4) arr[i + 1] = 1.8;
    }
    flies.geometry.attributes.position.needsUpdate = true;
  }
}

export function boot() {
  if (typeof window === "undefined") return false;
  prompt();
  let tries = 0;
  const start = () => {
    prompt();
    const g = window.__wyld;
    if (g && g.scene && g.phase === "explore") { build(); }
    else if (++tries < 120) setTimeout(start, 500);
  };
  start();
  setInterval(() => { try { tick(); } catch {} }, 900);
  window.__TRAIN528 = { build, stats, tick };
  return true;
}

export function stats() {
  return { built: S.built, at: { ...AT }, area: { ...AREA }, openArea: S.openArea, meshes: S.meshes, lights: S.lights, stations: S.stations.map((x) => ({ ...x })) };
}

export default { boot, build, stats };
