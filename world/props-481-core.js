/* Build 481 — the one new piece the pictures ask for: a fence run.

   Picture 2 (the ranch yard) and picture 5 (the street) both put a rail along
   the ground: three posts and two rails, 8 m long, 1.1 m high. It is made from
   the same single sheet and the same single material as build 480's eight
   kinds: the plank face is the crate tile, so no second texture and no second
   material. 60 triangles, well under the 400 cap.

   The pictures also put things the game still does not have: a lamp with a
   banner, a cart, a market awning, a bridge rail. They are named in the note and
   not made here. */

import * as THREE from "three";
import { mergeGeometries } from "../vendor/addons/utils/BufferGeometryUtils.js?v=508";
import { tileUV } from "./props-480-core.js?v=508";

export const FENCE = {
  length: 8,
  height: 1.1,
  posts: 3,
  rails: 2,
  post: [0.14, 1.1, 0.14],
  rail: [8, 0.09, 0.07],
  tile: "planks",
};

export function fenceGeometry() {
  const parts = [];
  const [pw, ph, pd] = FENCE.post;
  for (let i = 0; i < FENCE.posts; i++) {
    const g = new THREE.BoxGeometry(pw, ph, pd);
    g.translate(-FENCE.length / 2 + (i * FENCE.length) / (FENCE.posts - 1), ph / 2, 0);
    parts.push(tileUV(g, FENCE.tile));
  }
  const [rw, rh, rd] = FENCE.rail;
  for (const y of [0.42, 0.92]) {
    const g = new THREE.BoxGeometry(rw, rh, rd);
    g.translate(0, y, 0);
    parts.push(tileUV(g, FENCE.tile));
  }
  const merged = mergeGeometries(parts, false);
  for (const g of parts) g.dispose();
  merged.name = "fence-481";
  return merged;
}

export function fenceTriangles() {
  const g = fenceGeometry();
  const n = g.index ? g.index.count / 3 : g.attributes.position.count / 3;
  g.dispose();
  return n;
}

export default { FENCE, fenceGeometry, fenceTriangles };
