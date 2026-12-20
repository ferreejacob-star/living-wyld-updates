/* Build 440 — the per-tier texture downscaler and the memory guard.

   Two jobs, one owner, merged into the tier table from 437 so there is still
   one place that decides what a phone may spend.

   1. The downscaler. Walk a loaded scene once. Cap each painted texture at the
      tier's size, set its anisotropy and its mipmaps, and strip the attributes
      the tier does not need (tangent, uv1). One texture is handled once. A
      texture that is already compressed (KTX2 / Basis), a data texture or a
      cube map is never touched: it is passed straight through.

   2. The memory guard. Before a load, compare the renderer's own counters with
      the tier's ceiling. If the load would go over, drop the least recently
      used unpinned entry. A pinned entry is never dropped.

   Pure: no import of three, no scene, no DOM. The caller passes the renderer
   and the texture capper, so the test can run in plain node. */

export const LOW = "low";
export const MEDIUM = "medium";
export const HIGH = "high";

/* The whole budget per tier. `texture` is the size a painted map is capped to;
   `scale` is the share of the renderer's own limit this tier may use, and a
   scale of 1 means nothing is ever shrunk. `textures` and `geometries` are the
   ceilings the memory guard reads. */
export const LIMITS = {
  low: {
    texture: 512,
    scale: 0.5,
    aniso: 1,
    mipmaps: false,
    stripTangent: true,
    stripUv1: true,
    textures: 48,
    geometries: 64,
    heapRatio: 0.82,
  },
  medium: {
    texture: 1024,
    scale: 0.75,
    aniso: 2,
    mipmaps: true,
    stripTangent: true,
    stripUv1: false,
    textures: 110,
    geometries: 150,
    heapRatio: 0.86,
  },
  high: {
    texture: 2048,
    scale: 1,
    aniso: 4,
    mipmaps: true,
    stripTangent: false,
    stripUv1: false,
    textures: 240,
    geometries: 320,
    heapRatio: 0.9,
  },
};

/* The game says "smooth" and "ultra" in its own menu; both are tiers by
   another name. Anything unknown is MEDIUM, like the hardware table. */
const ALIAS = {
  low: LOW,
  "low-phone": LOW,
  lowphone: LOW,
  smooth: LOW,
  medium: MEDIUM,
  med: MEDIUM,
  high: HIGH,
  ultra: HIGH,
};

export function limitsFor(tierName) {
  const key = ALIAS[String(tierName || "").toLowerCase()] || MEDIUM;
  return LIMITS[key];
}

export function tierNameOf(tierName) {
  return ALIAS[String(tierName || "").toLowerCase()] || MEDIUM;
}

/* The cap in pixels, or 0 for "do not shrink this texture".
   A tier with scale 1 never cuts a map: resolution is not a lever. */
function capFor(limits) {
  return limits.scale >= 1 ? 0 : limits.texture;
}

/* The texture slots this walk knows about. Missing ones are simply skipped. */
const SLOTS = ["map", "emissiveMap", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "alphaMap", "lightMap"];

function isCompressed(tex) {
  if (!tex) return true;
  if (tex.isCompressedTexture) return true;
  if (tex.isKTX2 || tex.isKTX2Texture) return true;
  if (tex.isCompressedArrayTexture) return true;
  if (tex.isDataTexture || tex.isDataArrayTexture || tex.isDepthTexture) return true;
  if (tex.isCubeTexture || tex.isCubeUVTexture) return true;
  if (tex.mapping === 301 || tex.mapping === 303) return true; /* cube / cube UV */
  return false;
}

function sizeOf(tex) {
  const img = tex && tex.image;
  if (!img) return 0;
  return Math.max(img.width || 0, img.height || 0);
}

/* One texture, once. Returns 1 when the texture was handled. */
function touchTexture(tex, limits, cap, capper, seen) {
  if (!tex) return 0;
  if (isCompressed(tex)) return -1; /* counted as skipped by the caller */
  const id = tex.uuid || tex;
  if (seen.has(id)) return 0;
  seen.add(id);
  const before = sizeOf(tex);
  if (cap > 0 && before > cap && typeof capper === "function") {
    try {
      capper(tex, cap, cap);
    } catch {}
  }
  try {
    if (Number.isFinite(limits.aniso) && tex.anisotropy !== limits.aniso) tex.anisotropy = limits.aniso;
    tex.generateMipmaps = !!limits.mipmaps;
    /* 1008 is LinearMipmapLinearFilter, 1006 is LinearFilter */
    tex.minFilter = limits.mipmaps ? 1008 : 1006;
    tex.needsUpdate = true;
  } catch {}
  return 1;
}

export function downscaleScene(root, tierName, options) {
  const limits = limitsFor(tierName);
  const cap = capFor(limits);
  const capper = options && options.capTexture;
  const seen = new Set();
  const geoms = new Set();
  const out = { textures: 0, strippedTangent: 0, strippedUv1: 0, skipped: 0 };
  if (!root || typeof root.traverse !== "function") return out;

  root.traverse((o) => {
    if (!o || !o.isMesh) return;
    /* the geometry first, so a stripped attribute is gone before the draw */
    const geo = o.geometry;
    if (geo && geo.attributes && !geoms.has(geo)) {
      geoms.add(geo);
      try {
        if (limits.stripTangent && geo.attributes.tangent) {
          delete geo.attributes.tangent;
          out.strippedTangent++;
        }
        if (limits.stripUv1 && geo.attributes.uv1) {
          delete geo.attributes.uv1;
          out.strippedUv1++;
        }
      } catch {}
    }
    if (!o.material) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m) continue;
      for (const slot of SLOTS) {
        const tex = m[slot];
        if (!tex) continue;
        const r = touchTexture(tex, limits, cap, capper, seen);
        if (r === 1) out.textures++;
        else if (r === -1) out.skipped++;
      }
    }
  });
  return out;
}

/* ---------- the memory guard ---------- */

function heapRatio() {
  try {
    if (typeof performance !== "undefined" && performance.memory) {
      const used = Number(performance.memory.usedJSHeapSize) || 0;
      const total = Number(performance.memory.jsHeapSizeLimit) || 0;
      if (used > 0 && total > 0) return used / total;
    }
  } catch {}
  return 0;
}

export class MemoryGuard {
  constructor(options) {
    const o = options || {};
    this.renderer = o.renderer || null;
    this.tier = tierNameOf(o.tier);
    this.limits = limitsFor(this.tier);
    this.onEvict = typeof o.onEvict === "function" ? o.onEvict : null;
    this.entries = new Map(); /* url -> { url, bytes, pinned, used } */
    /* what a release is expected to give back. The renderer's own counters are
       read, never written: the guard only books what it asked to drop. */
    this.freed = { textures: 0, geometries: 0 };
    this.clock = 0;
    this.evicted = 0;
  }

  counts() {
    const info = this.renderer && this.renderer.info;
    const memory = info && info.memory;
    const tex = memory && Number.isFinite(memory.textures) ? memory.textures : 0;
    const geo = memory && Number.isFinite(memory.geometries) ? memory.geometries : 0;
    return {
      textures: Math.max(0, tex - this.freed.textures),
      geometries: Math.max(0, geo - this.freed.geometries),
    };
  }

  check() {
    const c = this.counts();
    const lim = this.limits;
    const heap = heapRatio();
    let reason = null;
    if (c.textures > lim.textures) reason = "textures " + c.textures + "/" + lim.textures;
    else if (c.geometries > lim.geometries) reason = "geometries " + c.geometries + "/" + lim.geometries;
    else if (heap > lim.heapRatio) reason = "heap " + heap.toFixed(2) + "/" + lim.heapRatio;
    return { ok: !reason, textures: c.textures, geometries: c.geometries, heap: +heap.toFixed(3), reason };
  }

  note(url, bytes, pinned) {
    if (!url) return;
    const was = this.entries.get(url);
    this.entries.set(url, {
      url,
      bytes: Number(bytes) || 0,
      pinned: pinned === undefined ? !!(was && was.pinned) : !!pinned,
      used: ++this.clock,
    });
  }

  touch(url) {
    const e = url && this.entries.get(url);
    if (e) e.used = ++this.clock;
    return !!e;
  }

  /* Drop the least recently used entries that nobody pinned. `limit` is how
     many to drop at most. Returns the urls that went. */
  evict(limit) {
    const max = limit === undefined ? 1 : Math.max(1, limit | 0);
    const victims = [...this.entries.values()]
      .filter((e) => !e.pinned)
      .sort((a, b) => a.used - b.used)
      .slice(0, max);
    const gone = [];
    for (const e of victims) {
      this.entries.delete(e.url);
      this.evicted++;
      gone.push(e.url);
      try {
        if (this.onEvict) this.onEvict(e.url, e);
      } catch {}
    }
    /* book the room the releases should free, so the next check sees it */
    this.freed.textures += gone.length;
    this.freed.geometries += gone.length;
    return gone;
  }

  /* Called before a load. If the ceiling is already reached, drop unpinned
     entries until there is room. Refuses only when nothing may go. */
  reserve() {
    let now = this.check();
    if (now.ok) return { ok: true, ...now };
    const gone = this.evict(4);
    now = this.check();
    return { ok: now.ok, ...now, evicted: gone };
  }

  stats() {
    let pinned = 0;
    let bytes = 0;
    for (const e of this.entries.values()) {
      if (e.pinned) pinned++;
      bytes += e.bytes;
    }
    const c = this.counts();
    return {
      tier: this.tier,
      limits: this.limits,
      entries: this.entries.size,
      pinned,
      evicted: this.evicted,
      bytes,
      mb: +(bytes / 1048576).toFixed(2),
      textures: c.textures,
      geometries: c.geometries,
      over: this.check().reason,
    };
  }
}

/* ---------- the one handle the game uses ---------- */

export function createAssetGuard(options) {
  const o = options || {};
  const guard = new MemoryGuard({ renderer: o.renderer, tier: o.tier, onEvict: o.onEvict });
  const capper = o.capTexture;
  return {
    limits: guard.limits,
    tier: guard.tier,
    downscale: (root, opts) => downscaleScene(root, guard.tier, { capTexture: (opts && opts.capTexture) || capper }),
    check: () => guard.check(),
    reserve: () => guard.reserve(),
    note: (url, bytes, pinned) => guard.note(url, bytes, pinned),
    touch: (url) => guard.touch(url),
    evict: (n) => guard.evict(n),
    /* one named asset is gone: forget it and tell the owner */
    release: (url) => {
      const e = url && guard.entries.get(url);
      if (!e) return false;
      guard.entries.delete(url);
      try {
        if (guard.onEvict) guard.onEvict(url, e);
      } catch {}
      return true;
    },
    stats: () => guard.stats(),
    dispose: () => {
      guard.entries.clear();
      guard.onEvict = null;
      guard.renderer = null;
    },
  };
}
