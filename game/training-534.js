/* Build 534 — the training ground, as land.

   It is not beside the cottage and not near the treehouse. It is a separate
   natural area off to the left (west) of the ranch, on the far side of the
   stream, up a gentle rise. The ranch's own constants place it:

     HOME = { x: -5.8, z: -10.8, w: 5.8, d: 5 }        (site/game/ranch-444.js)
     TX = HOME.x - 34      TZ = HOME.z - 4             off to the left, across

   Everything sits on the ground the walker uses: `le(x, z)` from
   ground-533.js. There is no fence ring. The stations are made of what is
   there: a rock outcrop with a mossy boulder and one worn drag line, a ledge
   with a thin waterfall into a shallow pool and a flat worn stone, a lifting
   stone with an iron bar on packed earth, and a sparring circle scratched into
   the grass with a patched straw dummy. Pale worn paths wander between them and
   back toward the bridge, with two lantern posts and one tool lean-to.

   window.__TRAIN534   ·   ?train534=0 turns it off
*/
import * as THREE from "three";
import { le } from "./ground-533.js?v=508";
import { HOME } from "./ranch-444.js?v=508";

const q = (() => { try { return new URLSearchParams(location.search); } catch { return new URLSearchParams(""); } })();
const OFF = q.get("train534") === "0";

/* the spot: off to the left of the cottage, across the stream */
export const SPOT = { x: HOME.x - 34, z: HOME.z - 4 };

const S = { built: false, at: null, ground: 0, meshes: 0, lights: 0, stations: [], prompt: false };

const a = () => (typeof window !== "undefined" && window.__wyld) || null;

/* a ground-conforming disc: every vertex takes le(x, z) */
function groundDisc(cx, cz, r, colour, lift = 0.02, opacity = 1) {
  const g = new THREE.CircleGeometry(r, 28, 0, Math.PI * 2);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = cx + pos.getX(i), z = cz + pos.getZ(i);
    pos.setY(i, le(x, z) + lift - le(cx, cz));
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.95, metalness: 0, transparent: opacity < 1, opacity });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(cx, le(cx, cz), cz);
  return mesh;
}

/* a strip that follows the ground: a worn path from A to B */
function path(ax, az, bx, bz, width, colour) {
  const segs = 10;
  const verts = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l * width / 2, nz = dx / l * width / 2;
    verts.push(x + nx, le(x + nx, z + nz) + 0.03, z + nz);
    verts.push(x - nx, le(x - nx, z - nz) + 0.03, z - nz);
    if (i < segs) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: colour, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }));
}

function prop(geo, colour, { x, z, y = 0, rx = 0, ry = 0, rz = 0, rough = 0.9, emissive = 0, ei = 0, add = null, s = 1 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: colour, roughness: rough, metalness: 0.02, emissive: emissive, emissiveIntensity: ei });
  const mesh = new THREE.Mesh(geo, m);
  mesh.position.set(x, le(x, z) + y, z);
  mesh.rotation.set(rx, ry, rz);
  if (s !== 1) mesh.scale.setScalar(s);
  (add || window.__TRAIN534_GROUP).add(mesh);
  S.meshes += 1;
  return mesh;
}

function build() {
  const w = a();
  if (!w || !w.scene || S.built) return S;
  S.built = true;
  S.at = { x: +SPOT.x.toFixed(1), z: +SPOT.z.toFixed(1) };
  S.ground = +le(SPOT.x, SPOT.z).toFixed(2);
  const G = new THREE.Group();
  G.name = "training-534";
  window.__TRAIN534_GROUP = G;
  w.scene.add(G);
  const cx = SPOT.x, cz = SPOT.z;

  /* the clearing: grass, a little paler than the meadow */
  G.add(groundDisc(cx, cz, 17, 0x7d9a55, 0.015));
  /* rock shelves at the back, no straight fence anywhere */
  for (let i = 0; i < 7; i++) {
    const ang = -2.4 + i * 0.34, r = 15.5 + (i % 3) * 1.6;
    const x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
    prop(new THREE.DodecahedronGeometry(1.4 + (i % 3) * 0.7, 0), 0x7f7a70, { x, z, y: 0.4, ry: i, rough: 1 });
  }
  /* scattered trees around the edge, open grass in the middle */
  for (let i = 0; i < 9; i++) {
    const ang = i * 0.7 + 0.4, r = 13 + (i % 4) * 1.5;
    const x = cx + Math.cos(ang) * r, z = cz + Math.sin(ang) * r;
    prop(new THREE.CylinderGeometry(0.22, 0.32, 3.4, 6), 0x5c4632, { x, z, y: 1.7 });
    prop(new THREE.IcosahedronGeometry(2.1, 0), 0x4f7a40, { x, z, y: 4.4, ry: i * 0.6 });
  }

  /* 1. the outcrop, a huge mossy boulder at its foot, one worn drag line up it */
  const ox = cx - 6.5, oz = cz - 5.5;
  for (let i = 0; i < 3; i++) prop(new THREE.BoxGeometry(5 - i * 1.1, 1.3, 3.6 - i * 0.7), 0x8a8578, { x: ox, z: oz, y: 0.65 + i * 1.15, ry: 0.2 * i, rough: 1 });
  prop(new THREE.IcosahedronGeometry(1.9, 1), 0x5f7a3e, { x: ox + 2.6, z: oz + 1.9, y: 1.1, rough: 1 });      /* mossy boulder */
  prop(new THREE.ConeGeometry(0.06, 1, 6), 0x6e5c46, { x: ox + 0.4, z: oz + 1.6, y: 1.6, rz: -0.5 });          /* the drag line */
  S.stations.push("outcrop");

  /* 2. the ledge, a thin waterfall into a shallow pool, a flat worn stone under it */
  const lx = cx + 2, lz = cz - 7.5;
  prop(new THREE.BoxGeometry(4.4, 0.5, 1.8), 0x8d887b, { x: lx, z: lz, y: 2.1, rough: 1 });
  const fall = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 2.1), new THREE.MeshBasicMaterial({ color: 0xbcd8e6, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  fall.position.set(lx, le(lx, lz) + 1.05, lz + 1.0);
  G.add(fall); S.meshes += 1;
  G.add(groundDisc(lx, lz + 2.4, 2.1, 0x4d7f86, 0.03));
  prop(new THREE.BoxGeometry(1.5, 0.16, 1.1), 0x9a968a, { x: lx, z: lz + 2.6, y: 0.1, rough: 1 });          /* the flat worn stone */
  S.stations.push("ledge");

  /* 3. the lifting stone and iron bar on packed earth */
  const gx = cx + 7.5, gz = cz + 0.5;
  G.add(groundDisc(gx, gz, 2.6, 0x8a7a5c, 0.02));
  prop(new THREE.BoxGeometry(1.1, 0.5, 0.8), 0x6f6a62, { x: gx, z: gz, y: 0.25, rough: 1 });
  prop(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), 0x3a3a3c, { x: gx, z: gz - 0.02, y: 1.35, rz: Math.PI / 2, rough: 0.5 });
  S.stations.push("lift");

  /* 4. the sparring circle, scratched into the grass, with a patched straw dummy */
  const sx = cx - 1, sz = cz + 6.5;
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.1, 3.25, 40), new THREE.MeshStandardMaterial({ color: 0x6b5b42, roughness: 1, polygonOffset: true, polygonOffsetFactor: -3 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(sx, le(sx, sz) + 0.04, sz);
  G.add(ring); S.meshes += 1;
  prop(new THREE.CylinderGeometry(0.09, 0.11, 1.7, 6), 0x5a4632, { x: sx, z: sz, y: 0.85 });               /* the post */
  prop(new THREE.CylinderGeometry(0.42, 0.34, 1.0, 8), 0xcbb06a, { x: sx, z: sz, y: 1.5, rough: 1 });       /* straw body */
  prop(new THREE.SphereGeometry(0.3, 8, 6), 0xc9ae6a, { x: sx, z: sz, y: 2.1, rough: 1 });                   /* the head */
  S.stations.push("spar");

  /* pale worn paths between the stations and back toward the bridge (east) */
  const pale = 0xcfc0a0;
  G.add(path(cx, cz, cx + 16, cz + 4, 1.6, pale));          /* back toward the bridge and the cottage */
  G.add(path(cx, cz, sx, sz, 1.3, pale));
  G.add(path(cx, cz, ox + 1.5, oz + 2.5, 1.3, pale));
  G.add(path(cx, cz, lx, lz + 3, 1.3, pale));
  G.add(path(cx, cz, gx, gz, 1.3, pale));

  /* two lantern posts, and one small tool lean-to */
  for (const [px, pz] of [[cx + 3.4, cz + 1.6], [cx - 3.2, cz + 3.2]]) {
    prop(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), 0x4a3a2a, { x: px, z: pz, y: 1.2 });
    prop(new THREE.BoxGeometry(0.26, 0.34, 0.26), 0xffd9a0, { x: px, z: pz, y: 2.5, emissive: 0xffb066, ei: 1.6, rough: 0.6 });
    const lamp = new THREE.PointLight(0xffb066, 1.5, 9, 2);
    lamp.position.set(px, le(px, pz) + 2.4, pz);
    G.add(lamp); S.lights += 1;
  }
  const tx = cx + 5.2, tz = cz + 4.6;
  prop(new THREE.CylinderGeometry(0.07, 0.08, 2.0, 5), 0x5b4733, { x: tx - 0.9, z: tz, y: 1.0 });
  prop(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 5), 0x5b4733, { x: tx + 0.9, z: tz, y: 1.1 });
  prop(new THREE.BoxGeometry(2.6, 0.1, 1.8), 0x6b5a44, { x: tx, z: tz, y: 2.1, rx: 0.28, rough: 1 });        /* the lean-to roof */
  prop(new THREE.BoxGeometry(0.8, 0.5, 0.5), 0x7a6548, { x: tx, z: tz - 0.2, y: 0.4, rough: 1 });           /* a tool crate */

  /* the prompt at the path's end */
  try {
    if (!document.getElementById("train534Prompt")) {
      const d = document.createElement("div");
      d.id = "train534Prompt";
      d.style.cssText = "position:fixed;left:50%;bottom:18%;transform:translateX(-50%);padding:9px 16px;border-radius:10px;background:rgba(24,20,16,.82);color:#ffe6bb;font:600 13px/1.2 system-ui,sans-serif;letter-spacing:.04em;z-index:60;pointer-events:none";
      d.textContent = "TRAINING GROUND · cross the bridge and follow the path";
      document.body.appendChild(d);
      S.prompt = true;
    }
  } catch {}

  S.meshes = G.children.length;
  window.__TRAIN534 = S;
  return S;
}

export function stats() { return { ...S, spot: S.at, ground: S.ground }; }

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  if (OFF) return false;
  const start = () => {
    const w = a();
    if (!w || !w.scene || !window.__FLAT535) return setTimeout(start, 700);
    try { build(); } catch (e) { try { console.warn("[TRAIN534]", e && e.message); } catch {} }
  };
  start();
  try { window.__TRAIN534_BUILD = build; } catch {}
  return true;
}

export default { boot, stats, SPOT };
