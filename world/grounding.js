/* Character grounding.
   The player already casts a soft contact shadow. Kin, wild kin and folk do
   not, so away from the player they sit on the ground with only the shadow map
   under them, and on a phone the shadow map stops at 28 m. This module finds
   every fitted character in the scene and gives each one the same blob, through
   the contact-shadow system that already owns the texture, the instancing and
   the single draw call. Nothing here draws: it only decides who is tracked and
   how wide their blob is. It imports nothing, so the logic also runs and tests
   outside the browser. */

const MAX_DEPTH = 4;
const RESCAN_MS = 600;
const MIN_HEIGHT = 0.6;
const OPACITY = 0.44;

function heightOf(node) {
  const h = Number(node && node.userData && node.userData.bodyH);
  return isFinite(h) ? h : 0;
}

/* A fitted character carries its own measured height and a rig, bones or an
   action record. Props, terrain and VFX carry none of these, so a fern or a
   crate never gets a blob. */
function isCharacter(node) {
  const d = node && node.userData;
  if (!d) return false;
  if (d.grounding === false) return false;
  if (heightOf(node) < MIN_HEIGHT) return false;
  return !!(d.rig || d.bones || d.act || d.kinKind);
}

function stillIn(scene, node) {
  let p = node;
  let guard = 0;
  while (p && guard++ < 64) {
    if (p === scene) return true;
    p = p.parent;
  }
  return false;
}

export function createGrounding({ shadows, scene, skip = null, max = 24, now = () => Date.now() } = {}) {
  const tracked = new Map();
  let lastScan = -Infinity;
  let scans = 0;
  let added = 0;
  let removed = 0;
  let disposed = false;

  function skipSet() {
    try {
      if (!skip) return null;
      return typeof skip === "function" ? skip() : skip;
    } catch {
      return null;
    }
  }

  function radiusFor(h) {
    return Math.min(1.35, Math.max(0.38, h * 0.3));
  }

  function release(node) {
    const entry = tracked.get(node);
    if (!entry) return;
    tracked.delete(node);
    removed++;
    try {
      shadows.remove(entry);
    } catch {}
  }

  function scan() {
    scans++;
    const out = [];
    if (!scene || !scene.children) return out;
    const queue = [];
    for (const child of scene.children) queue.push([child, 1]);
    let guard = 0;
    while (queue.length && guard++ < 4000) {
      const [node, depth] = queue.shift();
      if (!node) continue;
      if (isCharacter(node)) out.push(node);
      if (depth >= MAX_DEPTH || !node.children) continue;
      for (const child of node.children) queue.push([child, depth + 1]);
    }
    return out;
  }

  function refresh() {
    if (disposed) return 0;
    const found = scan();
    const seen = new Set(found);
    const skipped = skipSet();
    for (const node of [...tracked.keys()]) {
      if (!seen.has(node) || !stillIn(scene, node)) release(node);
    }
    for (const node of found) {
      if (tracked.size >= Math.max(1, max | 0)) break;
      if (tracked.has(node)) continue;
      if (skipped && skipped.has(node)) continue;
      if (node.visible === false) continue;
      let entry = null;
      try {
        entry = shadows.add({
          object: node,
          radius: radiusFor(heightOf(node)),
          opacity: OPACITY,
        });
      } catch {
        entry = null;
      }
      if (!entry) continue;
      tracked.set(node, entry);
      added++;
    }
    return tracked.size;
  }

  function tick(dt) {
    if (disposed) return tracked.size;
    if (now() - lastScan >= RESCAN_MS) {
      lastScan = now();
      refresh();
    }
    return tracked.size;
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const node of [...tracked.keys()]) release(node);
  }

  return {
    refresh,
    tick,
    dispose,
    get size() {
      return tracked.size;
    },
    probe: () => ({ tracked: tracked.size, scans, added, removed, max, disposed }),
  };
}
