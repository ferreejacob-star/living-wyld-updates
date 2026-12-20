/* Build 433 — the night look, without touching the day.

   Two systems, both run from the one frame loop:

   1. Glow halos. One InstancedMesh for every lamp, crystal and lit prop on
      screen: one draw call, additive, camera-facing quads. They are invisible
      by day (night amount 0) so the approved daylight frame is exactly the
      same. When the post bloom is off they get brighter, so a LOW or
      LOW-PHONE phone still sees the glow.

   2. A rim light on the keeper and the kin: warm by day, cool blue at night.
      It is chained onto whatever patch the material already carries
      (creature-shade, kin-colour, class-look), never replacing it, and it
      only adds a light at the edge: the paint, the maps and the grade are
      untouched. Strength is 0.10 by day and 0.20 by night — the sample file
      used 0.35 to 0.85, which is far too strong over approved art.

   Anchors come from the game's own scene: emissive meshes and props whose
   name or material says lamp, lantern, torch, brazier, crystal, shrine or
   campfire. Nothing is added to a region container, so nothing has to move
   with one; the list is rebuilt on `wyld-region`. `?rim=0` turns the rim off.
   `?halos=0` turns the halos off. */

import * as THREE from "three";

const MAX_HALOS = 512; /* build 437: one instanced draw holds the whole crowd of glows */
const FOUND_NEAR = 70;
const RESCAN_MS = 12000;
const RIM_MS = 2500;
const NAMES = /lamp|lantern|torch|brazier|crystal|shrine|campfire|firepit|chime/i;

const q = (() => {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
})();

const RIM_ON = q.get("rim") !== "0";
const HALOS_ON = q.get("halos") !== "0";

function api() {
  try {
    return (typeof window !== "undefined" && window.__wyld) || null;
  } catch {
    return null;
  }
}

function nightNow() {
  const a = api();
  try {
    const c = a && typeof a.skyClock === "function" ? a.skyClock() : null;
    if (c && isFinite(c.night)) return Math.min(1, Math.max(0, c.night));
  } catch {}
  return 0;
}

/* ---------- one shared glow texture ---------- */

function glowTexture(size) {
  const n = size | 0 || 64;
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const dx = ((x + 0.5) / n) * 2 - 1;
      const dy = ((y + 0.5) / n) * 2 - 1;
      const d = Math.min(1, Math.hypot(dx, dy));
      const core = 1 - d;
      const a = Math.pow(core, 2.2) * 0.85 + Math.pow(core, 7) * 0.6;
      const i = (y * n + x) * 4;
      data[i] = 255;
      data[i + 1] = 255;
      data[i + 2] = 255;
      data[i + 3] = Math.round(255 * Math.min(1, a));
    }
  }
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat);
  tex.colorSpace = THREE.NoColorSpace;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

/* ---------- halos ---------- */

const halos = {
  mesh: null,
  tex: null,
  mat: null,
  geo: null,
  scene: null,
  list: [],
  lastScan: -1e9,
  count: 0,
  bloom: true,
  skipped: 0,
};

const IDENTITY_Q = new THREE.Quaternion();
const tmpV = new THREE.Vector3();
const tmpP = new THREE.Vector3();
const tmpS = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpC = new THREE.Color();

function buildHalos() {
  if (halos.mesh) return halos.mesh;
  const a = api();
  const scene = a && a.scene;
  if (!scene) return null;
  try {
    halos.tex = glowTexture(64);
    halos.geo = new THREE.PlaneGeometry(1, 1);
    halos.mat = new THREE.MeshBasicMaterial({
      map: halos.tex,
      transparent: true,
      depthWrite: false,
      depthTest: true,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
      fog: false,
      vertexColors: false,
    });
    const mesh = new THREE.InstancedMesh(halos.geo, halos.mat, MAX_HALOS);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    mesh.count = 0;
    mesh.visible = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.name = "night-halos";
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    mesh.setColorAt(0, tmpC.setRGB(1, 1, 1));
    if (mesh.instanceColor) mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    scene.add(mesh);
    halos.mesh = mesh;
    halos.scene = scene;
  } catch {
    disposeHalos();
    return null;
  }
  return halos.mesh;
}

function disposeHalos() {
  const m = halos.mesh;
  if (m) {
    try {
      if (m.parent) m.parent.remove(m);
    } catch {}
    try {
      m.dispose();
    } catch {}
  }
  for (const k of ["geo", "mat", "tex"]) {
    try {
      if (halos[k]) halos[k].dispose();
    } catch {}
    halos[k] = null;
  }
  halos.mesh = null;
  halos.scene = null;
  halos.list.length = 0;
  halos.count = 0;
}

/* a material that really glows: emissive intensity alone is not enough,
   because every standard material has intensity 1 and a black emissive */
function emissiveOf(material) {
  const list = Array.isArray(material) ? material : [material];
  for (const m of list) {
    if (!m || !m.emissive || m.isMeshBasicMaterial || m.isShaderMaterial) continue;
    const i = Number(m.emissiveIntensity);
    const e = m.emissive;
    const sum = (Number(e.r) || 0) + (Number(e.g) || 0) + (Number(e.b) || 0);
    if (isFinite(i) && i >= 0.7 && sum > 0.12) return m;
  }
  return null;
}

function pushHalo(obj, x, y, z, colour, size) {
  if (halos.list.length >= MAX_HALOS) return;
  halos.list.push({ x, y: y + 0.15, z, r: colour.r, g: colour.g, b: colour.b, size, phase: Math.random() * Math.PI * 2 });
}

/* One scan of the scene, twice a second at most, and only when a region has
   just changed or the list is thin. Meshes are read, never changed. */
function scan(now, force) {
  const a = api();
  const scene = a && a.scene;
  if (!scene) return;
  if (!force && now - halos.lastScan < RESCAN_MS) return;
  halos.lastScan = now;
  halos.list.length = 0;
  halos.skipped = 0;
  const player = a.player && a.player.pos;
  const px = player ? player.x : 0;
  const pz = player ? player.z : 0;
  const found = [];
  let seen = 0;
  try {
    scene.traverse((o) => {
      if (seen > 4000 || found.length >= MAX_HALOS * 2) return;
      seen++;
      if (!o || o.visible === false) return;
      const isMesh = o.isMesh || o.isInstancedMesh;
      if (!isMesh) return;
      /* never put a halo on a face: no skinned mesh, nothing under a
         character group, and nothing that is already a lit mote */
      if (o.isSkinnedMesh) return;
      const label = (o.name || "") + " " + ((o.userData && o.userData.slug) || "");
      if (/\b(kin|wild|hero|player|foe|creature|night-fauna|fauna)\b/i.test(label)) return;
      const mat = emissiveOf(o.material);
      const named = NAMES.test(label);
      if (!mat && !named) return;
      try {
        o.getWorldPosition(tmpV);
      } catch {
        return;
      }
      const d = Math.hypot(tmpV.x - px, tmpV.z - pz);
      if (d > FOUND_NEAR) {
        halos.skipped++;
        return;
      }
      const src = mat ? mat.emissive : tmpC.setHex(0xffb066);
      const colour = new THREE.Color(src.r, src.g, src.b);
      /* keep the approved palette: a little amber, never a new hue */
      colour.lerp(tmpC.setHex(0xffc48a), 0.35);
      if (colour.r + colour.g + colour.b < 0.2) colour.setHex(0xffb066);
      const size = named ? 1.9 : 1.4;
      if (o.isInstancedMesh) {
        const n = Math.min(o.count || 0, 3);
        for (let i = 0; i < n; i++) {
          try {
            o.getMatrixAt(i, tmpM);
            tmpV.setFromMatrixPosition(tmpM).applyMatrix4(o.matrixWorld);
          } catch {
            break;
          }
          if (Math.hypot(tmpV.x - px, tmpV.z - pz) <= FOUND_NEAR) pushHalo(o, tmpV.x, tmpV.y, tmpV.z, colour, size);
        }
      } else {
        pushHalo(o, tmpV.x, tmpV.y, tmpV.z, colour, size);
      }
      found.push(o);
    });
  } catch {}
  halos.count = halos.list.length;
}

/* build 437: how many halos the tier allows. 512 is the ceiling; the list is
   only as long as the scene has lit things in it. */
let haloMax = MAX_HALOS;

export function setMaxHalos(n) {
  const v = Math.max(0, Math.min(MAX_HALOS, n | 0));
  haloMax = v;
  if (!v && halos.mesh) halos.mesh.visible = false;
  return v;
}

function haloTick(now, night) {
  if (!HALOS_ON || !haloMax || night <= 0.02) {
    if (halos.mesh && halos.mesh.visible) halos.mesh.visible = false;
    return;
  }
  if (!halos.mesh && !buildHalos()) return;
  if (now - halos.lastScan > RESCAN_MS || !halos.list.length) scan(now, false);
  if (!halos.list.length) {
    halos.mesh.visible = false;
    return;
  }
  const a = api();
  const cam = a && a.camera;
  const mesh = halos.mesh;
  const comp = halos.bloom ? 0.85 : 1.35; /* brighter when the post bloom is off */
  const t = now / 1000;
  const fade = Math.min(1, night * 1.15);
  let wrote = 0;
  for (let i = 0; i < halos.list.length && i < haloMax; i++) {
    const h = halos.list[i];
    const pulse = 1 + Math.sin(t * 2.1 + h.phase) * 0.12;
    const size = h.size * pulse * (0.55 + 0.45 * fade);
    tmpP.set(h.x, h.y, h.z);
    tmpS.set(size, size, 1);
    tmpM.compose(tmpP, cam ? cam.quaternion : IDENTITY_Q, tmpS);
    mesh.setMatrixAt(i, tmpM);
    const k = comp * fade * (0.8 + 0.2 * pulse);
    tmpC.setRGB(h.r * k, h.g * k, h.b * k);
    mesh.setColorAt(i, tmpC);
    wrote++;
  }
  mesh.count = wrote;
  mesh.visible = true;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  /* the bloom can be turned off by the auto throttle, the ladder or LOW-PHONE */
  const bp = a && a.bloomPass;
  halos.bloom = !(bp && bp.enabled === false);
}

/* ---------- the rim ---------- */

const rim = {
  shared: {
    uRimCol432: { value: new THREE.Color(0xffd9a8) },
    uRimI432: { value: 0.1 },
  },
  patched: new WeakSet(),
  lastRun: -1e9,
  count: 0,
  on: RIM_ON,
};

function chainRim(material) {
  if (!material || rim.patched.has(material)) return false;
  if (material.isShaderMaterial || material.isMeshBasicMaterial || material.isRawShaderMaterial) return false;
  try {
    const prev = material.onBeforeCompile;
    const shared = rim.shared;
    material.onBeforeCompile = (shader, renderer) => {
      if (typeof prev === "function") prev(shader, renderer);
      try {
        /* build 528: this block needs normal and vViewPosition in scope */
        if (typeof shader.fragmentShader !== "string" || shader.fragmentShader.indexOf("vViewPosition") === -1) return;
        shader.uniforms.uRimCol432 = shared.uRimCol432;
        shader.uniforms.uRimI432 = shared.uRimI432;
        shader.fragmentShader = shader.fragmentShader
          .replace(
            "#include <common>",
            "#include <common>\nuniform vec3 uRimCol432;\nuniform float uRimI432;",
          )
          .replace(
            "#include <opaque_fragment>",
            "#include <opaque_fragment>\n" +
              "{\n" +
              "  float rim432 = 1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);\n" +
              "  gl_FragColor.rgb += uRimCol432 * pow(rim432, 3.2) * uRimI432;\n" +
              "}",
          );
      } catch {}
    };
    /* chain the cache key too, so two effects on one material keep both */
    const prevKey = typeof material.customProgramCacheKey === "function" ? material.customProgramCacheKey : null;
    material.customProgramCacheKey = () => "rim432|" + (prevKey ? prevKey.call(material) : "base");
    material.userData = material.userData || {};
    material.userData.rim432 = true;
    material.needsUpdate = true;
    rim.patched.add(material);
    rim.count++;
    return true;
  } catch {
    return false;
  }
}

function patchRig(rig) {
  if (!rig || !rig.traverse) return;
  try {
    rig.traverse((o) => {
      if (!o || !o.isMesh || !o.material) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) chainRim(m);
    });
  } catch {}
}

function rimTick(night, now) {
  const shared = rim.shared;
  /* warm by day, cool at night, and never as strong as the sample file */
  shared.uRimCol432.value.setHex(0xffd9a8).lerp(tmpC.setHex(0x8fc9ff), night);
  /* build 478: the strength is the paint pass's, set by the tier — 0.25 LOW,
     0.32 MED, 0.38 HIGH. The clock still sets the colour; it no longer sets
     the strength. Read through a typeof guard: the page may not publish it. */
  try {
    const wantRim = typeof window !== "undefined" && typeof window.__WYLD_PAINT_RIM === "function" ? window.__WYLD_PAINT_RIM() : 0.1 + 0.1 * night;
    shared.uRimI432.value = Math.max(0, Math.min(1, Number(wantRim) || 0));
  } catch {
    shared.uRimI432.value = 0.1 + 0.1 * night;
  }
  if (!rim.on) return;
  if (now - rim.lastRun < RIM_MS) return;
  rim.lastRun = now;
  const a = api();
  if (!a) return;
  patchRig(a.player && a.player.root);
  patchRig(a.partner);
}

/* ---------- boot ---------- */

let booted = false;
let regionHooked = false;

export function boot() {
  if (booted || typeof window === "undefined") return false;
  booted = true;
  const onRegion = () => {
    try {
      scan(performance.now(), true);
    } catch {}
  };
  if (!regionHooked) {
    regionHooked = true;
    try {
      window.addEventListener("wyld-region", onRegion);
      window.addEventListener("wyld-world-ready", onRegion);
    } catch {}
  }
  try {
    window.__WYLD_NIGHT = {
      halos: () => ({
        on: HALOS_ON,
        mesh: !!halos.mesh,
        count: halos.count,
        skipped: halos.skipped,
        draws: halos.mesh && halos.mesh.visible ? 1 : 0,
        bloomComp: halos.bloom ? 0.85 : 1.35,
      }),
      rim: () => ({ on: rim.on, materials: rim.count, day: 0.1, night: 0.2 }),
      rescan: () => scan(performance.now(), true),
    };
    window.__WYLD_HALOS = {
      set: (n) => setMaxHalos(n),
      get: () => ({ max: haloMax, ceiling: MAX_HALOS, drawn: halos.mesh && halos.mesh.visible ? halos.count : 0, draws: halos.mesh && halos.mesh.visible ? 1 : 0, bloomComp: halos.bloom ? 0.85 : 1.35 }),
    };
  } catch {}
  return true;
}

export function tick(now, night) {
  const n = night == null ? nightNow() : night;
  try {
    haloTick(now, n);
  } catch {}
  try {
    rimTick(n, now);
  } catch {}
}

export default { boot, tick };
