/* Build 512, step 1 — the fixes from 511 that belong to the screen.

   a) A debug camera that takes a position and a target from code and holds
      them. The walking camera cannot be used for a still: it is a follow cam
      and it put the last three pictures inside the town's nest and sign. This
      one takes over `renderer.render`, so the camera is set after the game has
      moved it and just before the frame is drawn. It can also hide a named prop
      that sits on the sight line, and put it back.

   b) The equipment sheet. Build 511 had no equipment button anywhere in the
      build. The button is in the acts row beside Inventory now, same class and
      style, and it opens a real sheet in the game's own panel: the kin's worn
      collar, the six gear slots, and the stats every piece adds.

   c) The inventory's larger frame (build 511) also applies to the equipment
      sheet, because both open in the same panel.

   Nothing here draws a picture of its own.
*/

import { EQUIP_SLOTS } from "./equipment.js?v=508";
import * as THREE from "three";

const TAP_ONLY = new Set(["__proto__", "constructor"]);

function W() {
  try {
    return window.__wyld && window.__wyld.w510 ? window.__wyld.w510 : null;
  } catch {
    return null;
  }
}

function base() {
  try {
    return window.__wyld || null;
  } catch {
    return null;
  }
}

/* ---- a) the debug camera ------------------------------------------------- */
const cam = { eye: null, look: null, live: false, frames: 0, hooked: false, hidden: [], label: "" };

function hook() {
  const g = base();
  if (!g || !g.renderer || cam.hooked) return cam.hooked;
  const r = g.renderer;
  const orig = r.render.bind(r);
  r.render = (scene, camera) => {
    if (cam.live && cam.eye && cam.look) {
      try {
        camera.position.set(cam.eye.x, cam.eye.y, cam.eye.z);
        camera.up.set(0, 1, 0);
        camera.lookAt(cam.look.x, cam.look.y, cam.look.z);
        camera.updateMatrixWorld(true);
        cam.frames++;
      } catch {}
    }
    return orig(scene, camera);
  };
  cam.hooked = true;
  return true;
}

function hideNames(names) {
  const g = base();
  if (!g || !g.scene) return 0;
  let n = 0;
  for (const name of names || []) {
    if (!name || TAP_ONLY.has(name)) continue;
    try {
      g.scene.traverse((o) => {
        if (o && o.name === name && o.visible) {
          o.visible = false;
          cam.hidden.push(o);
          n++;
        }
      });
    } catch {}
  }
  return n;
}

function restore() {
  for (const o of cam.hidden) {
    try {
      o.visible = true;
    } catch {}
  }
  cam.hidden = [];
}

function at(eye, look, opts) {
  const g = base();
  if (!g) return { ok: false, why: "no game" };
  const o = opts || {};
  hook();
  if (o.hide && o.hide.length) hideNames(o.hide);
  const y = (p) => (Number.isFinite(p.y) ? p.y : g.w510 && g.w510.ground ? g.w510.ground(p.x, p.z) : 0);
  cam.eye = { x: +eye.x, y: y(eye), z: +eye.z };
  cam.look = { x: +look.x, y: y(look), z: +look.z };
  cam.live = true;
  cam.label = o.label || "";
  return { ok: true, eye: cam.eye, look: cam.look, hidden: cam.hidden.length };
}

function release() {
  cam.live = false;
  restore();
  return { ok: true, frames: cam.frames };
}

/* anything that stands between the eye and the door along the sight line is a
   blocker. Hide it for the still, and put it back on release. The building is
   the subject; a prop in front of it is not. */
function clearLine(eye, door, corridor, opts) {
  const g = base();
  if (!g || !g.scene) return [];
  const o = opts || {};
  const m = Number.isFinite(corridor) ? corridor : 2.2;
  const dx = door.x - eye.x, dy = door.y - eye.y, dz = door.z - eye.z;
  const len2 = dx * dx + dy * dy + dz * dz || 1;
  const kept = o.keep || [];
  const out = [];
  try {
    g.scene.traverse((obj) => {
      if (!obj || !(obj.isMesh || obj.isSprite || obj.isInstancedMesh) || !obj.visible) return;
      if (obj.name === "colosseum-sign") return;
      let p = null;
      try {
        p = obj.getWorldPosition(new (obj.position.constructor)(0, 0, 0));
      } catch { return; }
      if (!p) return;
      const t = ((p.x - eye.x) * dx + (p.y - eye.y) * dy + (p.z - eye.z) * dz) / len2;
      if (!(t > 0.05 && t < 0.92)) return;
      if (p.y < 0.25) return;
      const cx = eye.x + dx * t, cy = eye.y + dy * t, cz = eye.z + dz * t;
      const lat = Math.hypot(p.x - cx, p.y - cy, p.z - cz);
      if (lat > m) return;
      if (kept.some((k) => k === obj.name)) return;
      /* hide the whole small group the mesh belongs to, not one face of a nest */
      let root = obj;
      while (root.parent && root.parent !== g.scene) root = root.parent;
      if (root === obj || root.name === "colosseum-sign") {
        obj.visible = false;
        cam.hidden.push(obj);
      } else {
        root.visible = false;
        cam.hidden.push(root);
      }
      out.push({ name: root.name || obj.name || "(unnamed)", at: [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)], t: +t.toFixed(2), off: +lat.toFixed(2) });
    });
  } catch {}
  return out;
}

/* A town prop can stand inside the bowl. Find it by its cluster: the small
   group around a point holds the prop; the building is one large group, so a
   root with many meshes is left alone. */
function hideSmallClusterNear(point, radius, maxMeshes) {
  const g = base();
  if (!g || !g.scene) return [];
  const cap = Number.isFinite(maxMeshes) ? maxMeshes : 16;
  const groups = new Map();
  try {
    g.scene.traverse((obj) => {
      if (!obj || !obj.isMesh || !obj.visible) return;
      let p;
      try { p = obj.getWorldPosition(new (obj.position.constructor)(0, 0, 0)); } catch { return; }
      if (Math.hypot(p.x - point.x, p.z - point.z) > radius) return;
      let root = obj;
      while (root.parent && root.parent !== g.scene) root = root.parent;
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(obj);
    });
  } catch {}
  const out = [];
  for (const [root, meshes] of groups) {
    if (meshes.length > cap) continue; /* the building, or the town: leave it */
    if (root.name === "colosseum-sign") continue;
    root.visible = false;
    cam.hidden.push(root);
    out.push({ root: root.name || "(unnamed group)", meshes: meshes.length });
  }
  return out;
}

/* Everything that stands within `radius` of the eye is street clutter, and the
   camera is on the street: hide it so the building, six metres off, is alone in
   the frame. Sprites and instanced meshes count too — a prop is not always a
   plain mesh. */
function hideNearEye(eye, radius) {
  const g = base();
  if (!g || !g.scene) return [];
  const r = Number.isFinite(radius) ? radius : 5.5;
  const roots = new Map();
  const out = [];
  try {
    g.scene.traverse((obj) => {
      if (!obj || obj.visible === false) return;
      if (!(obj.isMesh || obj.isSprite || obj.isPoints || obj.isInstancedMesh || obj.isSkinnedMesh)) return;
      let p;
      try { p = obj.getWorldPosition(new (obj.position.constructor)(0, 0, 0)); } catch { return; }
      if (p.y < 0.2) return;
      const d = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      if (d > r) return;
      let root = obj;
      while (root.parent && root.parent !== g.scene) root = root.parent;
      if (!roots.has(root)) roots.set(root, { n: 0, d });
      roots.get(root).n++;
    });
  } catch {}
  for (const [root, info] of roots) {
    if (root.name === "colosseum-sign") continue;
    root.visible = false;
    cam.hidden.push(root);
    out.push({ root: root.name || "(unnamed group)", meshes: info.n, at: +info.d.toFixed(2) });
  }
  return out;
}

/* Cast a small fan of rays at the ring and hide the first thing each ray meets,
   as long as it is nearer than the door. This is the only test that works on a
   prop drawn as one big plane: its origin can sit far from its picture. */
function hideByRays(eye, look, maxDist) {
  const g = base();
  if (!g || !g.scene) return [];
  const far = Number.isFinite(maxDist) ? maxDist : 5.7;
  const rc = new THREE.Raycaster();
  /* build 515: a sprite cannot be raycast without a camera, and three warns on
     every attempt. The probe camera is the one the shot will use. */
  try { rc.camera = g.camera || undefined; } catch {}
  /* and a sprite cannot be raycast at all without one, so they step aside */
  const parked = [];
  try {
    g.scene.traverse((o) => {
      if (o && o.isSprite && o.visible) {
        o.visible = false;
        parked.push(o);
      }
    });
  } catch {}
  const eyeV = new THREE.Vector3(eye.x, eye.y, eye.z);
  const dir = new THREE.Vector3(look.x - eye.x, look.y - eye.y, look.z - eye.z).normalize();
  const right = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up2 = new THREE.Vector3().crossVectors(right, dir).normalize();
  const fan = [[0, 0], [0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1], [0.07, 0.07], [-0.07, 0.07], [0.07, -0.07], [-0.07, -0.07], [0.16, 0], [-0.16, 0]];
  const hits = new Map();
  for (const [a, b] of fan) {
    const d = dir.clone().addScaledVector(right, a).addScaledVector(up2, b).normalize();
    rc.set(eyeV, d);
    rc.far = far;
    let found = [];
    try { found = rc.intersectObjects(g.scene.children, true); } catch { found = []; }
    for (const h of found) {
      if (!h.object || h.object.visible === false) continue;
      if (h.point.y < 0.45) continue; /* the ground, and the sand of the ring */
      let root = h.object;
      while (root.parent && root.parent !== g.scene) root = root.parent;
      if (root.name === "colosseum-sign") continue;
      if (!hits.has(root)) hits.set(root, { root: root.name || "(unnamed group)", d: +h.distance.toFixed(2), y: +h.point.y.toFixed(2) });
    }
  }
  for (const sp of parked) sp.visible = true;
  const out = [];
  for (const [root, info] of hits) {
    root.visible = false;
    cam.hidden.push(root);
    out.push(info);
  }
  return out;
}

/* a place 6 m back and 2 m up from a door, aimed at a ring, as Jacob asked */
function streetShot(door, ring, back, up) {
  const b = Number.isFinite(back) ? back : 6;
  const u = Number.isFinite(up) ? up : 2;
  const g = base();
  const dx = door.x - ring.x;
  const dz = door.z - ring.z;
  const len = Math.hypot(dx, dz) || 1;
  const ux = dx / len;
  const uz = dz / len;
  const gy = g && g.w510 && g.w510.ground ? g.w510.ground(door.x, door.z) : 0;
  const eye = { x: door.x + ux * b, y: gy + u, z: door.z + uz * b };
  /* first the named sign, then whatever else stands on the line to the door */
  const named = hideNames(["colosseum-sign"]);
  const cleared = clearLine(eye, { x: door.x, y: gy + 0.8, z: door.z }, 3.6, {});
  /* then the small prop that stands inside the bowl, between the door and the ring */
  const inside = hideSmallClusterNear({ x: ring.x, y: gy, z: ring.z + 4.2 }, 2.6, 16);
  /* and the street clutter around the camera itself */
  const near = hideNearEye(eye, 5.5);
  /* the ray fan does the work the origin tests could not do */
  const rays = hideByRays(eye, { x: ring.x, y: gy + 1.0, z: ring.z }, 5.7);
  /* build 513: an egg nest is held in front of the camera, so no camera angle
     ever got past it. Hide anything the camera itself carries. */
  const held = (() => {
    const out = [];
    try {
      const c = g && g.camera;
      if (c && c.children) {
        for (const ch of c.children.slice()) {
          if (ch && ch.visible) {
            ch.visible = false;
            cam.hidden.push(ch);
            out.push(ch.name || ch.type || "held");
          }
        }
      }
    } catch {}
    return out;
  })();
  const shot = at(eye, { x: ring.x, y: gy + 1.0, z: ring.z }, { label: "street" });
  return Object.assign({}, shot, { signHidden: named, cleared, inside, near, rays, held });
}

/* build 515: growth stands between a low eye and the bowl. Hide the planting,
   the ferns, the flowers and the grass that stand near the camera, by name, and
   then let the ray fan take whatever else is in the way. */
const GROWTH_NAME = /(plant|planter|foliage|fern|flower|bloom|grass|bush|shrub|tuft|hedge|vine|leaf|leaves|garden|reed|sprout|canopy|meadow)/i;

function labelOf(obj) {
  let t = "";
  try { t = obj.name || ""; } catch {}
  try {
    const u = obj.userData || {};
    t += " " + (u.kind || "") + " " + (u.tag || "") + " " + (u.type || "") + " " + (u.role || "");
  } catch {}
  return t;
}

function hideGrowth(eye, radius) {
  const g = base();
  if (!g || !g.scene || !eye) return [];
  const r = Number.isFinite(radius) ? radius : 18;
  const roots = new Map();
  const out = [];
  try {
    g.scene.traverse((obj) => {
      if (!obj || obj.visible === false) return;
      if (!(obj.isMesh || obj.isSprite || obj.isPoints || obj.isInstancedMesh || obj.isSkinnedMesh || obj.isGroup)) return;
      if (!GROWTH_NAME.test(labelOf(obj))) return;
      let p;
      try { p = obj.getWorldPosition(new (obj.position.constructor)(0, 0, 0)); } catch { return; }
      if (Math.hypot(p.x - eye.x, p.z - eye.z) > r) return;
      let root = obj;
      while (root.parent && root.parent !== g.scene) root = root.parent;
      if (root === g.scene) return; /* never the world itself */
      if (!roots.has(root)) roots.set(root, { n: 0, d: +Math.hypot(p.x - eye.x, p.z - eye.z).toFixed(2), name: (root.name || labelOf(root) || "(group)").trim() });
      roots.get(root).n++;
    });
  } catch {}
  for (const [root, info] of roots) {
    root.visible = false;
    cam.hidden.push(root);
    out.push(info);
  }
  return out;
}

/* the bowl, the door and the ring in one frame, from above the planting */
function bowlShot(opts) {
  const o = opts || {};
  const g = base();
  const pr = (() => {
    try { return window.__C510 && window.__C510.probe ? window.__C510.probe() : null; } catch { return null; }
  })();
  if (!g || !pr || !pr.lot) return { ok: false, why: "no colosseum probe" };
  const lot = pr.lot;
  const door = (pr.building && pr.building.door) || { x: lot.x, z: lot.z + 10 };
  const gy = g.w510 && g.w510.ground ? g.w510.ground(door.x, door.z) : 0;
  const dx = door.x - lot.x;
  const dz = door.z - lot.z;
  const len = Math.hypot(dx, dz) || 1;
  const back = Number.isFinite(o.back) ? o.back : 8.5;
  const up = Number.isFinite(o.up) ? o.up : 4.4;
  const eye = { x: door.x + (dx / len) * back, y: gy + up, z: door.z + (dz / len) * back };
  const named = hideNames(["colosseum-sign"]);
  /* the planting first: it is what a low eye met */
  const growth = hideGrowth(eye, Number.isFinite(o.radius) ? o.radius : 20);
  const near = hideNearEye(eye, 7);
  /* then the ray fan, but only as far as the near side of the bowl, so the bowl
     itself is never hidden */
  const rays = hideByRays(eye, { x: lot.x, y: gy + 0.6, z: lot.z }, Math.max(1.5, back - 1.5));
  const held = (() => {
    const out = [];
    try {
      const c = g && g.camera;
      if (c && c.children) for (const ch of c.children.slice()) if (ch && ch.visible) { ch.visible = false; cam.hidden.push(ch); out.push(ch.name || ch.type || "held"); }
    } catch {}
    return out;
  })();
  const shot = at(eye, { x: lot.x, y: gy + 0.9, z: lot.z }, { label: "bowl" });
  return Object.assign({ ok: true }, shot, { eye, look: { x: lot.x, y: gy + 0.9, z: lot.z }, door, lot, signHidden: named, growth, near, rays, held });
}

/* ---- b) the equipment sheet --------------------------------------------- */
const STAT_NAME = {
  hp: "hp",
  atk: "atk",
  mcPow: "strike",
  end: "endurance",
  foc: "focus",
  int: "intelligence",
  pow: "power",
  spd: "speed",
  rush: "rush",
  blast: "blast",
  bond: "bond",
};

function statLine(stats) {
  if (!stats || typeof stats !== "object") return "";
  return Object.keys(stats)
    .filter((k) => Number(stats[k]))
    .map((k) => `+${stats[k]} ${STAT_NAME[k] || k}`)
    .join(", ");
}

function item(id) {
  const w = W();
  try {
    if (w && w.byId) return w.byId(id) || null;
  } catch {}
  return null;
}

function sheet() {
  const w = W();
  const g = base();
  const d = w && w.save ? w.save : null;
  if (!w || !d) return { ok: false, why: "no save" };
  const worn = d.gear && typeof d.gear === "object" ? d.gear : {};
  const collar = d.collar || null;
  const collarItem = collar ? item(collar) : null;
  const rows = EQUIP_SLOTS.map((slot) => {
    const id = slot.gear ? worn[slot.gear] : worn[slot.id];
    const it = id ? item(id) : null;
    const name = it ? it.n || it.id : slot.gear ? "nothing worn" : "no slot yet";
    const stats = it ? statLine(it.stats) : "";
    return (
      `<div class="row"><span class="mu" style="width:78px">${slot.label}</span>` +
      `<b style="flex:1">${name}</b><span class="mu">${stats || (it ? "no stats" : "")}</span></div>`
    );
  }).join("");
  /* the bag holds { id, qty } entries in some builds and bare ids in others */
  const bagIds = (d.bag || [])
    .map((entry) => (entry && typeof entry === "object" ? entry.id : entry))
    .filter((id) => {
      const it = item(id);
      return it && (it.kind === "gear" || it.slot);
    });
  const bag = bagIds
    .map((id) => {
      const it = item(id);
      return `<div class="row"><span class="mu" style="width:78px">${it.slot || "gear"}</span><b style="flex:1">${it.n || it.id}</b><span class="mu">${statLine(it.stats)}</span></div>`;
    })
    .join("");
  w.show(
    `<h2>EQUIPMENT</h2>` +
      `<div class="row"><span class="mu" style="width:78px">Collar</span><b style="flex:1">${
        collarItem ? collarItem.n || collarItem.id : "plain leather collar"
      }</b><span class="mu">${collarItem ? statLine(collarItem.stats) : "+1 bond"}</span></div>` +
      `<div class="row" style="display:block"><span class="mu">Worn on the kin \xB7 six slots</span></div>` +
      rows +
      `<div class="row" style="display:block"><span class="mu">In the bag</span></div>` +
      (bag || `<div class="row"><span class="mu">The bag holds no gear. Smiths in the city sell the first pieces.</span></div>`) +
      `<div class="row"><button class="ghost" data-eq512="close">Close</button></div>`,
  );
  const body = typeof document !== "undefined" ? document.getElementById("panelBody") : null;
  const close = body && body.querySelector('[data-eq512="close"]');
  if (close) close.onclick = () => { try { g.closePanel(); } catch {} };
  return { ok: true, slots: EQUIP_SLOTS.length, bag: bagIds.length, collar: collarItem ? collarItem.n : "plain leather collar" };
}

function box() {
  try {
    const p = document.getElementById("panel");
    if (!p) return null;
    const b = p.getBoundingClientRect();
    return { x: Math.round(b.x), y: Math.round(b.y), w: Math.round(b.width), h: Math.round(b.height), cssW: getComputedStyle(p).width, cssMaxH: getComputedStyle(p).maxHeight, menu: p.getAttribute("data-menu511") };
  } catch {
    return null;
  }
}

function bind() {
  const btn = document.getElementById("btnEquip");
  if (!btn || btn.dataset.eq512 === "1") return !!btn;
  btn.dataset.eq512 = "1";
  btn.addEventListener("click", () => {
    try {
      if (W() && W().sfx) W().sfx("page");
    } catch {}
    sheet();
  });
  return true;
}

let booted = false;
export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  hook();
  bind();
  const iv = setInterval(() => {
    try {
      bind();
    } catch {}
  }, 1500);
  setTimeout(() => clearInterval(iv), 60000);
  window.__CAM512 = { at, streetShot, bowlShot, hideGrowth, clearLine, hideNames, release, state: () => ({ eye: cam.eye, look: cam.look, live: cam.live, frames: cam.frames, hidden: cam.hidden.length, hooked: cam.hooked }) };
  window.__EQ512 = { sheet, box, bind, statLine, slots: EQUIP_SLOTS };
  return true;
}

export default { boot, at, streetShot, bowlShot, release, sheet };
