/* Build 516 — the sprite pick.

   three logs an error for every sprite a raycast meets unless the raycaster has
   a camera. This game's sprites are glow, petals and spores: decoration, never a
   thing to pick. So a sprite answers no ray, and the error cannot be raised.

   Nothing else is touched: meshes, instanced meshes and skinned meshes still raycast.
*/
import * as THREE from "three";

let done = false;
let silenced = 0;

export function boot() {
  if (done || typeof window === "undefined") return false;
  done = true;
  try {
    const proto = THREE.Sprite && THREE.Sprite.prototype;
    if (proto && typeof proto.raycast === "function") {
      proto.raycast = function () {
        /* a sprite steps out of every ray */
        silenced += 1;
      };
    }
  } catch (e) {
    try {
      console.warn("[H516] sprite pick not patched", e && e.message);
    } catch {}
  }
  window.__H516 = { spritesSkipped: () => silenced, patched: true };
  return true;
}

export default { boot };
