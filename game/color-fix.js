/* Colour pipeline guard for build 411.

   Why this file exists
   --------------------
   The wash-out on the test page came from a stand-in renderer. This is the
   real chain, so the fixes here are about the data that feeds it:

   1. Colour maps are sRGB. Normal, roughness, metalness, ao and the other
      data maps are linear (NoColorSpace). A normal map read as sRGB loses
      most of its slope, which is exactly the flat, chalky look.
   2. Organic and AI-exported meshes have no metalness map, so a stray high
      metalness turns them grey and dull. Clamp it low when there is no map.
   3. One tone map, one grade. The composer order is fixed in
      renderer/renderer-setup.js: RenderPass, bloom, grade, OutputPass last.

   It is safe to call more than once. It reports what it changed so the tour
   log can print the count. */

const COLOUR_SLOTS = [
  "map",
  "emissiveMap",
  "sheenColorMap",
  "specularColorMap",
  "specularIntensityMap",
];

const DATA_SLOTS = [
  "normalMap",
  "roughnessMap",
  "metalnessMap",
  "aoMap",
  "bumpMap",
  "displacementMap",
  "alphaMap",
  "lightMap",
  "clearcoatMap",
  "clearcoatNormalMap",
  "clearcoatRoughnessMap",
  "iridescenceMap",
  "iridescenceThicknessMap",
  "anisotropyMap",
  "thicknessMap",
  "transmissionMap",
];

const METAL_CAP = 0.16;

function fixMaterial(m, report, THREE) {
  if (!m || m.userData.__colourFixed) return;
  m.userData.__colourFixed = true;
  for (const slot of COLOUR_SLOTS) {
    const t = m[slot];
    if (t && t.isTexture && t.colorSpace !== THREE.SRGBColorSpace) {
      t.colorSpace = THREE.SRGBColorSpace;
      t.needsUpdate = true;
      report.colour++;
    }
  }
  for (const slot of DATA_SLOTS) {
    const t = m[slot];
    if (t && t.isTexture && t.colorSpace !== THREE.NoColorSpace) {
      t.colorSpace = THREE.NoColorSpace;
      t.needsUpdate = true;
      report.data++;
    }
  }
  /* a metalness map carries its own values; without one, a high metalness on
     skin, cloth, fur or an AI texture goes grey under this key light */
  if (m.isMeshStandardMaterial && !m.metalnessMap && m.metalness > METAL_CAP) {
    m.metalness = METAL_CAP;
    report.metal++;
  }
  if (m.isMeshPhysicalMaterial && !m.metalnessMap && m.metalness > METAL_CAP) {
    m.metalness = METAL_CAP;
    report.metal++;
  }
}

export function fixColourPipeline({ THREE, scene, camera } = {}) {
  const report = { colour: 0, data: 0, metal: 0, meshes: 0, materials: 0 };
  if (!THREE || !scene) return report;
  const seen = new Set();
  try {
    scene.traverse((o) => {
      if (!o || !o.isMesh) return;
      report.meshes++;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of list) {
        if (!m || seen.has(m.uuid)) continue;
        seen.add(m.uuid);
        report.materials++;
        fixMaterial(m, report, THREE);
      }
    });
  } catch (e) {
    report.error = e && e.message;
  }
  try {
    if (camera) camera.updateProjectionMatrix();
  } catch {}
  return report;
}
