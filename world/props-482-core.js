/* Build 482 — the four pieces 481 named and did not make.

   The 480 sheet holds eight tiles and all eight are used, so this build adds
   exactly one more sheet of the same kind: 4 by 4 tiles, 512 px, one material
   shared by all four pieces. The 480 sheet and its material are not touched.

   The four pieces, from Jacob's pictures:
     - banner lamp  (picture 5, the town square's lamps with a hanging banner)
     - cart         (picture 5, the hand cart by the square's rail)
     - market awning(picture 5, the striped awning over the stall)
     - bridge rail  (picture 5, the rail along the square's bridge)

   Every piece is built at the origin, standing on y = 0, facing +Z, and is
   under 400 triangles. Anything that repeats is instanced by the pass. */

import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js?v=508";

export const SHEET = { cols: 4, rows: 4, size: 512, tile: 128 };

export const TILES = {
  banner: [0, 0],
  cloth: [1, 0],
  cartWood: [2, 0],
  wheel: [3, 0],
  railWood: [0, 1],
  iron: [1, 1],
  stone: [2, 1],
  glow: [3, 1],
  // the rest of the sheet is spare, painted flat, so a later piece needs no
  // new sheet
  spare0: [0, 2],
  spare1: [1, 2],
  spare2: [2, 2],
  spare3: [3, 2],
  spare4: [0, 3],
  spare5: [1, 3],
  spare6: [2, 3],
  spare7: [3, 3],
};

const mix = (a, b, k) => a + (b - a) * k;
const hash = (x, y) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return n - Math.floor(n);
};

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

export function sheetBytes() {
  const data = new Uint8Array(SHEET.size * SHEET.size * 4);
  // banner: dyed cloth with a pale hem and a rune mark
  paintTile(data, ...TILES.banner, (u, v) => {
    const hem = v < 0.08 || v > 0.92 || u < 0.06 || u > 0.94;
    const mark = Math.abs(u - 0.5) < 0.05 && v > 0.3 && v < 0.7;
    if (hem) return [214, 198, 160];
    if (mark) return [246, 226, 170];
    const k = 0.72 + 0.16 * hash(u * 30, v * 30);
    return [Math.round(150 * k), Math.round(58 * k), Math.round(52 * k)];
  });
  // cloth: stripes for the awning
  paintTile(data, ...TILES.cloth, (u, v) => {
    const stripe = Math.floor(u * 6) % 2 === 0;
    const k = 0.8 + 0.1 * hash(u * 24, v * 24);
    return stripe ? [Math.round(226 * k), Math.round(214 * k), Math.round(186 * k)] : [Math.round(158 * k), Math.round(64 * k), Math.round(58 * k)];
  });
  // cart wood: planks with a seam
  paintTile(data, ...TILES.cartWood, (u, v) => {
    const seam = Math.abs(((v * 5) % 1) - 0.5) > 0.44;
    const k = seam ? 0.55 : 0.82 + 0.12 * hash(u * 40, v * 40);
    return [Math.round(146 * k), Math.round(108 * k), Math.round(66 * k)];
  });
  // wheel: dark rim, pale spokes
  paintTile(data, ...TILES.wheel, (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    const spoke = d < 0.86 && (Math.abs(u - 0.5) < 0.05 || Math.abs(v - 0.5) < 0.05 || Math.abs(u - v) < 0.05 || Math.abs(u + v - 1) < 0.05);
    if (d > 0.86) return [70, 58, 44];
    if (spoke) return [196, 168, 120];
    return [104, 82, 58];
  });
  // rail wood: long grain
  paintTile(data, ...TILES.railWood, (u, v) => {
    const g = 0.5 + 0.5 * Math.sin(v * 40 + Math.sin(u * 7) * 2);
    const k = 0.6 + 0.22 * g + 0.08 * hash(u * 50, v * 50);
    return [Math.round(132 * k), Math.round(98 * k), Math.round(62 * k)];
  });
  // iron: dark, slightly mottled
  paintTile(data, ...TILES.iron, (u, v) => {
    const k = 0.5 + 0.2 * hash(u * 26, v * 26);
    return [Math.round(86 * k), Math.round(84 * k), Math.round(80 * k)];
  });
  // stone
  paintTile(data, ...TILES.stone, (u, v) => {
    const k = 0.62 + 0.2 * hash(u * 30, v * 30);
    return [Math.round(126 * k), Math.round(124 * k), Math.round(118 * k)];
  });
  // glow: the lamp's light
  paintTile(data, ...TILES.glow, (u, v) => {
    const d = Math.hypot(u - 0.5, v - 0.5) * 2;
    const hot = Math.max(0, 1 - d);
    return [255, Math.round(mix(180, 236, hot)), Math.round(mix(90, 170, hot))];
  });
  for (const k of ["spare0", "spare1", "spare2", "spare3", "spare4", "spare5", "spare6", "spare7"]) {
    paintTile(data, ...TILES[k], (u, v) => {
      const g = 0.7 + 0.15 * hash(u * 20, v * 20);
      return [Math.round(140 * g), Math.round(134 * g), Math.round(124 * g)];
    });
  }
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

/* One material for all four pieces. */
export function sharedMaterial(texture) {
  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.84,
    metalness: 0.03,
    vertexColors: false,
    flatShading: true,
  });
}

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
const cyl = (rt, rb, h, seg, x, y, z, tile, rot) => {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, false);
  if (rot) g.rotateZ(rot);
  g.translate(x, y, z);
  return tileUV(g, tile);
};

function merge(parts) {
  const g = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return g;
}

/* ------------------------------------------------------------- the pieces */

export const KINDS = {
  /* a lamp post with an arm and a hanging banner */
  bannerLamp: {
    instance: true,
    height: 3.4,
    build() {
      return merge([
        cyl(0.09, 0.13, 3.2, 6, 0, 1.6, 0, "railWood"),
        box(0.9, 0.08, 0.08, 0.42, 3.16, 0, "iron"),
        box(0.34, 0.44, 0.34, 0.82, 2.92, 0, "glow"),
        box(0.06, 1.1, 0.62, 0.86, 2.2, 0, "banner"),
        box(0.5, 0.06, 0.5, 0, 0.06, 0, "stone"),
      ]);
    },
  },

  /* a two-wheel hand cart with shafts */
  cart: {
    instance: true,
    height: 1.1,
    build() {
      return merge([
        box(1.5, 0.12, 0.9, 0, 0.62, 0, "cartWood"),
        box(1.5, 0.34, 0.08, 0, 0.85, 0.45, "cartWood"),
        box(1.5, 0.34, 0.08, 0, 0.85, -0.45, "cartWood"),
        box(0.08, 0.34, 0.9, 0.75, 0.85, 0, "cartWood"),
        cyl(0.42, 0.42, 0.08, 8, 0.1, 0.42, 0.52, "wheel", Math.PI / 2),
        cyl(0.42, 0.42, 0.08, 8, 0.1, 0.42, -0.52, "wheel", Math.PI / 2),
        box(0.9, 0.07, 0.07, -1.1, 0.5, 0.3, "railWood"),
        box(0.9, 0.07, 0.07, -1.1, 0.5, -0.3, "railWood"),
      ]);
    },
  },

  /* four posts and a striped cloth roof */
  awning: {
    instance: true,
    height: 2.4,
    build() {
      return merge([
        cyl(0.06, 0.07, 2.2, 5, -1.1, 1.1, -0.9, "railWood"),
        cyl(0.06, 0.07, 2.2, 5, 1.1, 1.1, -0.9, "railWood"),
        cyl(0.06, 0.07, 2.2, 5, -1.1, 1.1, 0.9, "railWood"),
        cyl(0.06, 0.07, 2.2, 5, 1.1, 1.1, 0.9, "railWood"),
        box(2.6, 0.06, 2.2, 0, 2.28, 0, "cloth"),
        box(2.6, 0.3, 0.05, 0, 2.1, 1.12, "cloth"),
        box(2.6, 0.3, 0.05, 0, 2.1, -1.12, "cloth"),
      ]);
    },
  },

  /* a rail along a bridge: three posts and two rails */
  bridgeRail: {
    instance: true,
    height: 1.05,
    build() {
      return merge([
        box(0.12, 1.05, 0.12, -1.4, 0.52, 0, "railWood"),
        box(0.12, 1.05, 0.12, 0, 0.52, 0, "railWood"),
        box(0.12, 1.05, 0.12, 1.4, 0.52, 0, "railWood"),
        box(3, 0.09, 0.07, 0, 0.98, 0, "railWood"),
        box(3, 0.07, 0.06, 0, 0.55, 0, "railWood"),
      ]);
    },
  },
};

export const KIND_KEYS = Object.keys(KINDS);

export function kindTriangles() {
  const each = {};
  let total = 0;
  for (const k of KIND_KEYS) {
    const g = KINDS[k].build();
    const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
    each[k] = n;
    total += n;
    g.dispose();
  }
  return { each, total };
}

export default { SHEET, TILES, KINDS, KIND_KEYS, sheetBytes, sheetTexture, sharedMaterial, tileUV, kindTriangles };
