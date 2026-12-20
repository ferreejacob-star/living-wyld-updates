/* Build 480 — the eight missing kinds, and the spacing rules.

   One shared material, one shared texture sheet, low poly. Every kind is built
   from boxes, cylinders and cones and merged into one geometry, so a kind is one
   geometry and one draw however many of it stand in the world.

   The sheet is 2 columns by 4 rows of 128 px tiles: papers, staves, planks,
   rune face, rune ring, rune disc, step stone, fire. Each kind's UVs are moved
   into its own tile, so one texture serves all eight.

   This file is data and maths only: it builds geometry, but it never adds it to
   a scene. props-480.js does that. */

import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js?v=508";

export const SHEET = { cols: 2, rows: 4, size: 512, tile: 128 };

export const TILES = {
  papers: [0, 0],
  staves: [1, 0],
  planks: [0, 1],
  runeFace: [1, 1],
  runeRing: [0, 2],
  runeDisc: [1, 2],
  stepStone: [0, 3],
  fire: [1, 3],
};

/* ------------------------------------------------------------- the sheet */

function paintTile(data, col, row, paint) {
  const t = SHEET.tile;
  const ox = col * t;
  const oy = row * t;
  for (let y = 0; y < t; y++) {
    for (let x = 0; x < t; x++) {
      const rgb = paint(x / (t - 1), y / (t - 1), x, y);
      const i = ((oy + y) * SHEET.size + (ox + x)) * 4;
      data[i] = rgb[0];
      data[i + 1] = rgb[1];
      data[i + 2] = rgb[2];
      data[i + 3] = 255;
    }
  }
}

const mix = (a, b, k) => a + (b - a) * k;
const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

/* Painted, not modelled: every paper, plank and rune is a pixel here. */
export function sheetBytes() {
  const data = new Uint8Array(SHEET.size * SHEET.size * 4);
  // papers: pale sheets with ink lines
  paintTile(data, ...TILES.papers, (u, v) => {
    const paper = u > 0.08 && u < 0.92 && v > 0.06 && v < 0.94;
    const ink = paper && (Math.abs(((v * 9) % 1) - 0.5) < 0.06 || (u > 0.2 && u < 0.8 && Math.abs(((u * 7) % 1) - 0.5) < 0.03));
    if (!paper) return [92, 68, 44];
    return ink ? [58, 44, 30] : [232, 220, 190];
  });
  // staves: vertical wood grain
  paintTile(data, ...TILES.staves, (u, v) => {
    const g = 0.5 + 0.5 * Math.sin(u * 46 + Math.sin(v * 9) * 2);
    const k = 0.55 + 0.25 * g + 0.1 * hash(u * 60, v * 60);
    return [Math.round(126 * k), Math.round(92 * k), Math.round(58 * k)];
  });
  // planks: horizontal boards with a seam
  paintTile(data, ...TILES.planks, (u, v) => {
    const seam = Math.abs(((v * 4) % 1) - 0.5) > 0.44;
    const k = seam ? 0.55 : 0.8 + 0.12 * hash(u * 40, v * 40);
    return [Math.round(150 * k), Math.round(112 * k), Math.round(70 * k)];
  });
  // rune face: grey stone with a lit rune column
  paintTile(data, ...TILES.runeFace, (u, v) => {
    const glyph = Math.abs(u - 0.5) < 0.06 || (Math.abs(u - 0.5) < 0.16 && Math.abs(((v * 6) % 1) - 0.5) < 0.1);
    if (glyph) return [150, 226, 255];
    const k = 0.6 + 0.2 * hash(u * 30, v * 30);
    return [Math.round(120 * k), Math.round(124 * k), Math.round(128 * k)];
  });
  // rune ring and disc: a lit circle on dark stone
  const ring = (u, v, inner, outer) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    return d > inner && d < outer;
  };
  paintTile(data, ...TILES.runeRing, (u, v) => {
    if (ring(u, v, 0.62, 0.74) || ring(u, v, 0.3, 0.36)) return [255, 214, 140];
    const k = 0.35 + 0.15 * hash(u * 24, v * 24);
    return [Math.round(96 * k), Math.round(92 * k), Math.round(88 * k)];
  });
  paintTile(data, ...TILES.runeDisc, (u, v) => {
    if (ring(u, v, 0.5, 0.56) || ring(u, v, 0.18, 0.22)) return [255, 206, 130];
    const k = 0.4 + 0.12 * hash(u * 20, v * 20);
    return [Math.round(104 * k), Math.round(100 * k), Math.round(96 * k)];
  });
  // step stone: a worn tread
  paintTile(data, ...TILES.stepStone, (u, v) => {
    const edge = u < 0.06 || u > 0.94 || v < 0.06 || v > 0.94;
    const k = edge ? 0.5 : 0.78 + 0.14 * hash(u * 26, v * 26);
    return [Math.round(146 * k), Math.round(142 * k), Math.round(134 * k)];
  });
  // fire: hot core, dark rim
  paintTile(data, ...TILES.fire, (u, v) => {
    const d = Math.hypot(u - 0.5, (v - 0.62) * 1.3);
    const hot = Math.max(0, 1 - d * 2.2);
    return [255, Math.round(mix(90, 220, hot)), Math.round(mix(30, 120, hot))];
  });
  return data;
}

export function sheetTexture() {
  const tex = new THREE.DataTexture(sheetBytes(), SHEET.size, SHEET.size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/* One material for all eight kinds. */
export function sharedMaterial(texture) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.86,
    metalness: 0.02,
    vertexColors: false,
    flatShading: true,
  });
}

/* Move a geometry's UVs into one tile of the sheet. */
export function tileUV(geo, tile) {
  const [col, row] = TILES[tile];
  const uv = geo.attributes.uv;
  const w = 1 / SHEET.cols;
  const h = 1 / SHEET.rows;
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, (col + u) * w, 1 - (row + 1 - v) * h);
  }
  uv.needsUpdate = true;
  return geo;
}

const box = (w, h, d, x, y, z, tile) => {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return tileUV(g, tile);
};
const cyl = (rt, rb, h, seg, x, y, z, tile) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, false);
  g.translate(x, y, z);
  return tileUV(g, tile);
};
const cone = (r, h, seg, x, y, z, tile) => {
  const g = new THREE.ConeGeometry(r, h, seg, 1);
  g.translate(x, y, z);
  return tileUV(g, tile);
};

/* ------------------------------------------------------------- the kinds */

/* Every kind is built at the origin, standing on y = 0, facing +Z. */
export const KINDS = {
  noticeBoard: {
    solid: true,
    height: 2.6,
    build: () =>
      mergeGeometries([
        box(0.14, 2.4, 0.14, -1.1, 1.2, 0, "staves"),
        box(0.14, 2.4, 0.14, 1.1, 1.2, 0, "staves"),
        box(2.6, 1.5, 0.1, 0, 1.55, 0, "papers"),
        box(2.9, 0.12, 0.5, 0, 2.42, 0.1, "planks"),
      ]),
  },
  barrel: {
    solid: true,
    height: 0.8,
    instance: true,
    build: () =>
      mergeGeometries([
        cyl(0.3, 0.34, 0.8, 8, 0, 0.4, 0, "staves"),
        cyl(0.35, 0.35, 0.06, 8, 0, 0.2, 0, "planks"),
        cyl(0.35, 0.35, 0.06, 8, 0, 0.6, 0, "planks"),
      ]),
  },
  crate: {
    solid: true,
    height: 0.6,
    instance: true,
    build: () => mergeGeometries([box(0.8, 0.6, 0.8, 0, 0.3, 0, "planks")]),
  },
  standingStone: {
    solid: true,
    height: 3.6,
    build: () =>
      mergeGeometries([
        box(1.3, 3.6, 0.7, 0, 1.8, 0, "runeFace"),
        box(1.5, 0.3, 0.9, 0, 0.15, 0, "stepStone"),
      ]),
  },
  runedCircle: {
    solid: false,
    height: 0.02,
    build: () => {
      const g = new THREE.RingGeometry(2.2, 2.8, 16, 1);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.02, 0);
      return tileUV(g, "runeRing");
    },
  },
  runedFloor: {
    solid: false,
    height: 0.02,
    build: () => {
      const g = new THREE.CircleGeometry(4.5, 16);
      g.rotateX(-Math.PI / 2);
      g.translate(0, 0.02, 0);
      return tileUV(g, "runeDisc");
    },
  },
  steps: {
    solid: true,
    height: 0.5,
    ramp: true,
    build: () => {
      const parts = [];
      for (let i = 0; i < 4; i++) {
        const h = 0.125 * (i + 1);
        parts.push(box(3, h, 0.35, 0, h / 2, -0.525 + i * 0.35, "stepStone"));
      }
      return mergeGeometries(parts);
    },
  },
  brazier: {
    solid: true,
    height: 1,
    instance: true,
    build: () =>
      mergeGeometries([
        cyl(0.34, 0.22, 0.3, 8, 0, 0.85, 0, "staves"),
        cyl(0.05, 0.05, 0.7, 6, -0.22, 0.35, 0.12, "staves"),
        cyl(0.05, 0.05, 0.7, 6, 0.22, 0.35, 0.12, "staves"),
        cyl(0.05, 0.05, 0.7, 6, 0, 0.35, -0.25, "staves"),
        cone(0.26, 0.4, 8, 0, 1.15, 0, "fire"),
      ]),
  },
};

export const KIND_KEYS = Object.keys(KINDS);

export function trianglesOf(geo) {
  if (!geo) return 0;
  if (geo.index) return geo.index.count / 3;
  return geo.attributes.position.count / 3;
}

/* The whole set, counted once. */
export function kindTriangles() {
  const out = {};
  let total = 0;
  for (const k of KIND_KEYS) {
    const g = KINDS[k].build();
    const t = trianglesOf(g);
    out[k] = t;
    total += t;
    g.dispose();
  }
  return { each: out, total };
}

/* ------------------------------------------------------------- the steps */

/* A flight the keeper can walk up: four treads, 0.125 m each, 0.35 m deep, so
   the rise over the run is 0.5 m over 1.4 m — a slope of 0.357, under the 0.6
   the ground test allows. The ramp is the walking surface; the solid box under
   it is what stops a body walking through the side. */
export const STEPS = { treads: 4, rise: 0.125, depth: 0.35, width: 3, slope: 0.5 / 1.4 };

export function stepsHeightAt(localX, localZ) {
  if (Math.abs(localX) > STEPS.width / 2) return null;
  const run = STEPS.treads * STEPS.depth;
  const z = localZ + run / 2; // 0 at the foot, run at the top
  if (z < 0 || z > run) return null;
  const step = Math.min(STEPS.treads - 1, Math.floor(z / STEPS.depth));
  return STEPS.rise * (step + 1);
}

/* ------------------------------------------------------------- the solids */

/* The 464 rule, in one place: 0.5 m and up is solid; a rug, a runed circle, a
   runed floor, a decal and a path never are. */
export const SOLID_MIN_HEIGHT = 0.5;

export function isSolid(kind) {
  const k = KINDS[kind];
  if (!k) return false;
  if (k.solid === false) return false;
  return k.height >= SOLID_MIN_HEIGHT;
}

export default { KINDS, KIND_KEYS, SHEET, TILES, STEPS, SOLID_MIN_HEIGHT, isSolid, kindTriangles, sheetTexture, sharedMaterial, stepsHeightAt };
