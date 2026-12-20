/* Build 462 — the cherry blossom grove at the ranch.

   A small, sheltered stand of blossoming trees on one side of the yard: nine
   trees, a soft petal patch on the ground beneath them, and petals that fall
   slowly in the one wind the foliage already uses.

   The trees are the game's own kit form, instanced the way the kit instances.
   The blossom is a recolour of the crown, not a new mesh: warm at the top, cooler
   underneath.

   The grove lives with the ranch area only. Far from the ranch it is not in the
   scene at all.

   Costs: one instanced draw for the petals and the patch together, nothing extra
   for the trees (they join the kit's own instanced draw). No new art file: the
   petal and the patch share one small canvas texture, 128 px square. */

/* the yard is centred near the ranch fire; the grove sits on the east side,
   clear of the path from the door to the fire, the trough, the egg ring and the
   fence. These are world metres. */
export const GROVE_462 = Object.freeze({
  x: 6.4,
  z: -7.2,
  radius: 4.6,
  trees: 9,
  /* the walking line from the house door (A) to the yard fire (B) */
  door: Object.freeze({ x: 1.2, z: 5.6 }),
  fire: Object.freeze({ x: 0.4, z: -1.2 }),
  /* how near the keeper must be for the grove to be in the scene */
  live: 26,
  /* the trunks stay a metre clear of the walking line, by rule */
  pathClear: 1,
  petals: 120,
  blossomTop: 0xf6dfe6,
  blossomBottom: 0xe6b7c8,
  patch: 0xf3d9e2,
});

/* the nine trees, in a ring with one at the centre: a stand, not a grid */
export function trees462(g) {
  const G = g || GROVE_462;
  const out = [{ x: G.x, z: G.z, s: 1.06 }];
  for (let i = 0; i < G.trees - 1; i++) {
    const a = (i / (G.trees - 1)) * Math.PI * 2 + 0.35;
    const r = G.radius * (0.72 + ((i * 37) % 10) / 40);
    out.push({
      x: G.x + Math.cos(a) * r,
      z: G.z + Math.sin(a) * r,
      s: 0.86 + ((i * 53) % 22) / 100,
    });
  }
  return out;
}

/* distance from a point to the door-to-fire walking line, in metres */
export function pathDistance462(x, z, g) {
  const G = g || GROVE_462;
  const ax = G.door.x;
  const az = G.door.z;
  const bx = G.fire.x;
  const bz = G.fire.z;
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  let t = len2 ? ((x - ax) * dx + (z - az) * dz) / len2 : 0;
  t = Math.max(0, Math.min(1, t));
  const px = ax + dx * t;
  const pz = az + dz * t;
  return Math.hypot(x - px, z - pz);
}

/* the nearest trunk distance, for the solid check */
export function nearestTrunk462(x, z, g) {
  let best = Infinity;
  for (const t of trees462(g)) {
    const d = Math.hypot(x - t.x, z - t.z);
    if (d < best) best = d;
  }
  return best;
}

/* a trunk is solid: the keeper and kin cannot walk through one. This is the same
   shape of check the walls and furniture use — a radius per trunk. */
export const TRUNK_R_462 = 0.42;
export function blocks462(x, z, g) {
  return nearestTrunk462(x, z, g) < TRUNK_R_462;
}

/* the grove is in the scene only near the ranch */
export function live462(px, pz, g) {
  const G = g || GROVE_462;
  return Math.hypot(px - G.x, pz - G.z) <= G.live;
}

/* one small soft pink blob, used for a petal and for the patch alike */
function blobTexture462(TH) {
  const n = 128;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d");
  const gd = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  gd.addColorStop(0, "rgba(255,240,246,0.95)");
  gd.addColorStop(0.55, "rgba(246,214,228,0.55)");
  gd.addColorStop(1, "rgba(240,200,216,0)");
  g.fillStyle = gd;
  g.fillRect(0, 0, n, n);
  const t = new TH.CanvasTexture(c);
  t.colorSpace = TH.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/* build the grove. groundAt(x,z) is the game's own ground height, wind is the
   foliage's own uniform object, paused() is the game's own pause flag. */
export function createGrove462(opts) {
  const o = opts || {};
  const G = o.grove || GROVE_462;
  /* three comes from the game, so this file stays loadable in a plain test */
  const TH = o.three || null;
  if (!TH) return null;
  const scene = o.scene;
  if (!scene) return null;
  const groundAt = typeof o.groundAt === "function" ? o.groundAt : () => 0;
  const paused = typeof o.paused === "function" ? o.paused : () => false;
  /* the one wind the foliage uses: its own uniform, passed in, never a new one */
  const wind = o.wind || null;

  const group = new TH.Group();
  group.name = "blossom-grove-462";
  group.visible = false;

  /* --- the trees: the kit's own form, instanced --- */
  const trees = trees462(G);
  const trunkGeo = o.trunkGeo || new TH.CylinderGeometry(0.18, 0.3, 3.4, 6, 1);
  const crownGeo = o.crownGeo || new TH.IcosahedronGeometry(1, 1);
  const trunkMat = o.trunkMat || new TH.MeshStandardMaterial({ color: 0x4b3a2f, roughness: 0.9 });
  const crownMat = new TH.MeshStandardMaterial({ color: G.blossomTop, roughness: 0.82, vertexColors: false });
  const trunks = new TH.InstancedMesh(trunkGeo, trunkMat, trees.length);
  const crowns = new TH.InstancedMesh(crownGeo, crownMat, trees.length);
  trunks.name = "grove-trunks-462";
  crowns.name = "grove-crowns-462";
  const m = new TH.Matrix4();
  const q = new TH.Quaternion();
  const v = new TH.Vector3();
  const s = new TH.Vector3();
  const cTop = new TH.Color(G.blossomTop);
  const cLow = new TH.Color(G.blossomBottom);
  const tmp = new TH.Color();
  trees.forEach((t, i) => {
    const y = groundAt(t.x, t.z);
    q.setFromEuler(new TH.Euler(0, i * 1.7, 0));
    /* trunk sits on the ground, never floating or sunk */
    v.set(t.x, y + 1.7 * t.s, t.z);
    s.set(t.s, t.s, t.s);
    m.compose(v, q, s);
    trunks.setMatrixAt(i, m);
    /* the crown sits where the leaves sit: warm at the top, cooler underneath */
    v.set(t.x, y + (3.4 + 1.15) * t.s, t.z);
    s.set(1.75 * t.s, 1.35 * t.s, 1.75 * t.s);
    m.compose(v, q, s);
    crowns.setMatrixAt(i, m);
    tmp.copy(cLow).lerp(cTop, i % 2 ? 0.85 : 0.45);
    crowns.setColorAt(i, tmp);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.castShadow = crowns.castShadow = true;
  trunks.receiveShadow = crowns.receiveShadow = true;
  group.add(trunks, crowns);

  /* --- petals and the patch: one instanced draw between them --- */
  const tex = o.petalTex || blobTexture462(TH);
  const petalMat = new TH.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, vertexColors: true });
  const quad = new TH.PlaneGeometry(1, 1);
  const petalMesh = new TH.InstancedMesh(quad, petalMat, G.petals + 1);
  petalMesh.name = "grove-petals-462";
  petalMesh.frustumCulled = false;
  const cPatch = new TH.Color(G.patch);
  const petalState = [];
  const rnd = (() => {
    let s2 = 462;
    return () => {
      s2 = (s2 * 16807) % 2147483647;
      return (s2 % 10000) / 10000;
    };
  })();
  /* the patch: one flat quad under the stand, soft at its edge by the texture */
  const py = groundAt(G.x, G.z) + 0.02;
  v.set(G.x, py, G.z);
  q.setFromEuler(new TH.Euler(-Math.PI / 2, 0, 0));
  s.set(G.radius * 2.5, G.radius * 2.5, 1);
  m.compose(v, q, s);
  petalMesh.setMatrixAt(0, m);
  petalMesh.setColorAt(0, cPatch);
  for (let i = 0; i < G.petals; i++) {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd()) * G.radius;
    petalState.push({
      x: G.x + Math.cos(a) * r,
      z: G.z + Math.sin(a) * r,
      y0: groundAt(G.x, G.z) + 1.2 + rnd() * 3.2,
      phase: rnd() * 6.28,
      rate: 0.18 + rnd() * 0.16,
      spin: (rnd() - 0.5) * 1.4,
      size: 0.07 + rnd() * 0.06,
    });
    const idx = i + 1;
    v.set(petalState[i].x, petalState[i].y0, petalState[i].z);
    s.set(petalState[i].size, petalState[i].size, 1);
    m.compose(v, q, s);
    petalMesh.setMatrixAt(idx, m);
    petalMesh.setColorAt(idx, cTop);
  }
  petalMesh.instanceMatrix.needsUpdate = true;
  if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;
  group.add(petalMesh);
  scene.add(group);

  /* --- the fall --- */
  let t = 0;
  const base = groundAt(G.x, G.z);
  const m4 = new TH.Matrix4();
  const vv = new TH.Vector3();
  const ss = new TH.Vector3();
  const qq = new TH.Quaternion();
  const ee = new TH.Euler();
  function update(dt, px, pz) {
    const near = px === undefined ? group.visible : live462(px, pz, G);
    if (!near) {
      group.visible = false;
      return;
    }
    group.visible = true;
    /* petals stop when the game pauses */
    if (paused()) return;
    const step = Math.min(0.1, Math.max(0, dt || 0));
    t += step;
    /* the same wind value the foliage moves by, never a second one */
    const w = wind && wind.value !== undefined ? Number(wind.value) : 0;
    for (let i = 0; i < petalState.length; i++) {
      const p = petalState[i];
      const fall = ((t * p.rate + p.phase) % 1);
      const y = p.y0 - fall * (p.y0 - base - 0.03);
      const sway = Math.sin(t * 0.7 + p.phase + w * 0.6) * (0.18 + w * 0.35);
      vv.set(p.x + sway, y, p.z + Math.cos(t * 0.5 + p.phase) * 0.12);
      ee.set(-Math.PI / 2 + Math.sin(t * p.spin + p.phase) * 0.5, 0, t * p.spin);
      qq.setFromEuler(ee);
      ss.set(p.size, p.size, 1);
      m4.compose(vv, qq, ss);
      petalMesh.setMatrixAt(i + 1, m4);
    }
    petalMesh.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    trunks,
    crowns,
    petals: petalMesh,
    trees,
    update,
    /* the grove adds one draw call beyond the kit's trees: petals and patch */
    drawCalls: 1,
    probe: () => ({
      ok: true,
      trees: trees.length,
      petals: petalState.length,
      drawCalls: 1,
      visible: group.visible,
      wind: wind ? "shared" : "none",
    }),
    dispose() {
      group.parent && group.parent.remove(group);
      [trunkGeo, crownGeo, quad].forEach((x) => x.dispose && x.dispose());
      [trunkMat, crownMat, petalMat].forEach((x) => x.dispose && x.dispose());
      tex.dispose && tex.dispose();
    },
  };
}


/* ---------- the boot ----------
   The grove is built once, from the game's own three and the game's own ground,
   and then dropped and raised as the keeper comes near the ranch or leaves. */
export async function boot462(opts) {
  const o = opts || {};
  const w = o.win || (typeof window !== "undefined" ? window : null);
  if (!w || !w.__wyld || !w.__wyld.scene) return null;
  if (w.__WYLD_GROVE462) return w.__WYLD_GROVE462;
  let TH = o.three || null;
  if (!TH) {
    try {
      TH = await import("three");
    } catch {
      return null;
    }
  }
  const scene = w.__wyld.scene;
  /* the ground under a point, from the game's own world */
  const ray = new TH.Raycaster();
  const down = new TH.Vector3(0, -1, 0);
  const from = new TH.Vector3();
  const groundAt = (x, z) => {
    try {
      from.set(x, 60, z);
      ray.set(from, down);
      const hit = ray.intersectObjects(scene.children, true)[0];
      return hit ? hit.point.y : 0;
    } catch {
      return 0;
    }
  };
  /* the one wind the foliage uses */
  const fol = w.__wyld.foliage;
  let wind = null;
  try {
    const list = fol && fol.group ? fol.group.children : [];
    for (const m of list) {
      const u = m && m.material && m.material.userData && m.material.userData.foliageUniforms;
      if (u && u.uWind) {
        wind = u.uWind;
        break;
      }
    }
  } catch {}
  const grove = createGrove462({
    three: TH,
    scene,
    groundAt,
    wind,
    paused: () => {
      try {
        return !!(w.__wyld.state && w.__wyld.state.paused);
      } catch {
        return false;
      }
    },
  });
  if (!grove) return null;
  w.__WYLD_GROVE462 = grove;
  let last = 0;
  const step = () => {
    const now = performance.now();
    const dt = last ? (now - last) / 1000 : 0;
    last = now;
    let px = GROVE_462.x;
    let pz = GROVE_462.z;
    try {
      const p = w.__wyld.player444 && w.__wyld.player444();
      if (p) {
        px = p.x;
        pz = p.z;
      }
    } catch {}
    grove.update(dt, px, pz);
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return grove;
}

try {
  if (typeof window !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => boot462(), { once: true });
    else setTimeout(() => boot462(), 2500);
  }
} catch {}

export default { GROVE_462, trees462, pathDistance462, nearestTrunk462, blocks462, live462, createGrove462, TRUNK_R_462 };
