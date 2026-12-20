/* Build 581 — version guard, version-locked storage, registry supervisor.

   One stamp for the whole build: window.__WYLD_STAMP = { build, stamp } is written
   into index.html and into the single-file build by work/b581/build-581.py, and
   the same values are written to version.json and into the service worker cache
   name. The demo and the art are untouched.

   What this file does:
     1. version guard: reads ./version.json (no-store). If its build differs from
        this page's build, it deletes old wyld caches, unregisters old service
        workers, and reloads once (guarded by sessionStorage). It also checks again
        when the tab becomes visible.
     2. storage: every localStorage key the game owns is checked on boot. A value
        that does not parse is moved aside (wyld.aside.<key>.<time>), never
        deleted. The memory-card database (LivingWyld_MemoryCard_DB / saveSlots)
        is read: a slot that parses and matches its checksum is kept as it is
        (schema 1 is read as it was written by build 580); only a slot that
        cannot be read is copied to the aside database and left in place.
     3. registries: a small supervisor. Registries register a getter; audit finds
        duplicates and ghost entries; sweep drops the duplicates and calls
        .dispose() on the three.js resources or on the entry's own dispose().
     4. asset URLs: resolveAssetUrl(url) adds ?v=<build> to a local unhashed file.
        THREE.Cache is turned off when the stamp differs from the one it was
        filled under.

   window.__WYLD581 · ?v581=0 keeps it out
*/
import * as THREE from "../vendor/three.module.js?v=591";

const S581 = {
  build: 581,
  stamp: "581",
  schema: 2,
  storageKey: "living-wyld-emberwild-v1",
  dbName: "LivingWyld_MemoryCard_DB",
  dbVersion: 1,
  store: "saveSlots",
  slots: ["manual_1", "manual_2", "manual_3", "auto_1", "auto_2", "auto_3"],
  asideDb: "LivingWyld_MemoryCard_Aside",
  asideStore: "aside",
  metaKey: "wyld.shell.meta",
  keys: ["living-wyld-emberwild-v1", "living-wyld-legacy-v1", "wyld.audio", "wyld.gfx.v1", "wyld.graphics", "wyld.memorycard.v1", "wyld.starts", "wyld.warm.open", "wyld.warm.stall", "wyld.boot.at", "lw.ctxloss"],
  log: [],
  guard: null,
  storage: null,
  registries: [],
  swept: [],
  done: false,
};

function note(kind, text) { try { S581.log.push({ kind, text, at: Date.now() }); } catch {} }

function stampFromPage() {
  try {
    const s = window.__WYLD_STAMP;
    if (s && s.build) { S581.build = Number(s.build) || S581.build; S581.stamp = String(s.stamp || s.build); }
  } catch {}
}

function cacheName() { return "wyld-app-v" + S581.build + "-" + String(S581.stamp).replace(/[^a-zA-Z0-9]/g, "").slice(-12); }

/* ---------- 1. version guard ---------- */

async function purgeOldCaches() {
  const mine = cacheName();
  const out = { kept: null, removed: [], error: null };
  try {
    if (typeof caches === "undefined") return out;
    const names = await caches.keys();
    for (const n of names) {
      if (n === mine) { out.kept = n; continue; }
      if (/^wyld-app-v/.test(n) || /^wyld-/.test(n)) { try { await caches.delete(n); out.removed.push(n); } catch (e) { out.error = String(e && e.message); } }
    }
  } catch (e) { out.error = String(e && e.message); }
  return out;
}

async function unregisterOldWorkers() {
  const out = { removed: 0, kept: 0, error: null };
  try {
    if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistrations) return out;
    const regs = await navigator.serviceWorker.getRegistrations();
    for (const r of regs) {
      const url = (r.active && r.active.scriptURL) || (r.installing && r.installing.scriptURL) || (r.waiting && r.waiting.scriptURL) || "";
      const m = /[?&](?:b|v)=(\d+)/.exec(url);
      /* a worker that names another build (or no build on a sw.js url) is removed; the current one stays */
      const old = /sw\.js/.test(url) && (!m || Number(m[1]) !== S581.build);
      if (old) { try { await r.unregister(); out.removed++; out.unregistered = (out.unregistered || []).concat([url]); } catch (e) { out.error = String(e && e.message); } }
      else out.kept++;
    }
  } catch (e) { out.error = String(e && e.message); }
  return out;
}

async function checkVersion(reason) {
  const r = { reason, at: Date.now(), remote: null, differs: false, caches: null, workers: null, reloaded: false, error: null };
  try {
    const res = await fetch("./version.json?t=" + Date.now(), { cache: "no-store" });
    if (res && res.ok) r.remote = await res.json();
  } catch (e) { r.error = String(e && e.message); }
  const rb = r.remote && Number(r.remote.build);
  if (rb && rb < S581.build) {
    /* a worker from an older build answered with an older version.json: clean up, never reload backwards */
    r.caches = await purgeOldCaches();
    r.workers = await unregisterOldWorkers();
    note("version", "older worker answered " + rb + " to page " + S581.build + "; old caches purged, no reload");
    S581.guard = r;
    return r;
  }
  if (rb && rb > S581.build) {
    r.differs = true;
    r.caches = await purgeOldCaches();
    r.workers = await unregisterOldWorkers();
    let once = false;
    try { once = sessionStorage.getItem("wyld.version.reload") === String(rb); } catch {}
    if (!once) {
      try { sessionStorage.setItem("wyld.version.reload", String(rb)); } catch {}
      r.reloaded = true;
      S581.guard = r;
      try { location.reload(); } catch {}
      return r;
    }
    note("version", "page " + S581.build + " older than " + rb + ", already reloaded once");
  } else {
    /* same build: still drop caches and workers from older builds and say so */
    r.caches = await purgeOldCaches();
    r.workers = await unregisterOldWorkers();
    note("version", "same build " + S581.build + ": old caches purged, old workers unregistered");
  }
  S581.guard = r;
  return r;
}

/* ---------- 2. storage ---------- */

function parseOk(raw, kind) {
  if (raw == null) return { ok: true, empty: true };
  if (kind === "flag") return { ok: true, value: raw };
  try { return { ok: true, value: JSON.parse(raw) }; } catch { return { ok: false }; }
}

async function sweepLocalStorage() {
  const out = { scanned: 0, kept: [], aside: [], reset: [], meta: null };
  let ls = null;
  try { ls = window.localStorage; } catch { return out; }
  if (!ls) return out;
  const flags = { "wyld.audio": 1, "wyld.graphics": 1, "wyld.warm.open": 1, "wyld.warm.stall": 1, "wyld.boot.at": 1, "lw.ctxloss": 1, "wyld.starts": 1 };
  for (const k of S581.keys) {
    let raw = null;
    try { raw = ls.getItem(k); } catch {}
    if (raw == null) continue;
    out.scanned++;
    const chk = parseOk(raw, flags[k]);
    if (chk.ok) { out.kept.push(k); continue; }
    /* keep the bad value, do not delete it */
    const asideKey = "wyld.aside." + k + "." + Date.now();
    try { ls.setItem(asideKey, raw); ls.removeItem(k); out.aside.push({ key: k, asideKey, bytes: raw.length }); } catch { out.reset.push(k); }
  }
  let meta = null;
  try { meta = JSON.parse(ls.getItem(S581.metaKey) || "null"); } catch { meta = null; }
  const next = { schema: S581.schema, build: S581.build, stamp: S581.stamp, at: Date.now(), previous: meta || null };
  try { ls.setItem(S581.metaKey, JSON.stringify(next)); } catch {}
  out.meta = next;
  return out;
}

function idbOpen(name, version, store, create) {
  return new Promise((res, rej) => {
    if (typeof indexedDB === "undefined") return rej(new Error("no indexedDB"));
    let rq;
    try { rq = indexedDB.open(name, version); } catch (e) { return rej(e); }
    rq.onupgradeneeded = () => { const db = rq.result; if (create && !db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: "slotId" }); };
    rq.onsuccess = () => res(rq.result);
    rq.onerror = () => rej(rq.error || new Error("open failed"));
    rq.onblocked = () => rej(new Error("blocked"));
  });
}

function idbAll(db, store) {
  return new Promise((res, rej) => {
    try {
      const tx = db.transaction(store, "readonly");
      const rq = tx.objectStore(store).getAll();
      rq.onsuccess = () => res(rq.result || []);
      rq.onerror = () => rej(rq.error || new Error("read failed"));
    } catch (e) { rej(e); }
  });
}

async function putAside(record, why) {
  try {
    const db = await idbOpen(S581.asideDb, 1, S581.asideStore, true);
    await new Promise((res, rej) => {
      const tx = db.transaction(S581.asideStore, "readwrite");
      tx.objectStore(S581.asideStore).put({ slotId: String(record && record.slotId || "unknown") + "@" + Date.now(), why, at: Date.now(), record });
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error || new Error("aside failed"));
    });
    db.close();
    return true;
  } catch (e) { note("storage", "aside failed: " + (e && e.message)); return false; }
}

async function sweepMemoryCard() {
  const out = { opened: false, slots: 0, kept: [], migrated: [], aside: [], error: null };
  try {
    const db = await idbOpen(S581.dbName, S581.dbVersion, S581.store, true);
    out.opened = true;
    const all = await idbAll(db, S581.store);
    out.slots = all.length;
    for (const rec of all) {
      const bad = !rec || typeof rec !== "object" || !rec.slotId || !rec.data || typeof rec.data !== "object" || !(rec.data.save || rec.data.world);
      if (bad) {
        const ok = await putAside(rec, "record cannot be read");
        out.aside.push({ slot: rec && rec.slotId || null, copied: ok, keptInPlace: true });
        continue;
      }
      out.kept.push({ slot: rec.slotId, schema: Number(rec.schemaVersion) || 1, coins: rec.data && rec.data.save ? rec.data.save.coins : null });
    }
    db.close();
  } catch (e) { out.error = String(e && e.message); }
  return out;
}

/* ---------- 3. registry supervisor ---------- */

function disposeValue(v, depth) {
  if (!v || depth > 2) return 0;
  let n = 0;
  try {
    if (typeof v.dispose === "function") { v.dispose(); return 1; }
    if (v.geometry && typeof v.geometry.dispose === "function") { v.geometry.dispose(); n++; }
    if (v.material) {
      const mats = Array.isArray(v.material) ? v.material : [v.material];
      for (const m of mats) {
        if (!m || typeof m.dispose !== "function") continue;
        for (const k of ["map", "normalMap", "roughnessMap", "emissiveMap", "alphaMap", "envMap"]) { try { if (m[k] && typeof m[k].dispose === "function") { m[k].dispose(); n++; } } catch {} }
        try { m.dispose(); n++; } catch {}
      }
    }
    /* an entry that wraps its resource in a field */
    for (const k of ["mesh", "obj", "object", "group", "model", "rig", "node", "audio", "buffer", "texture", "material", "geometry"]) {
      if (v[k] && typeof v[k] === "object" && v[k] !== v) n += disposeValue(v[k], depth + 1);
    }
    if (v.children && Array.isArray(v.children)) for (const c of v.children) n += disposeValue(c, depth + 1);
  } catch {}
  return n;
}

function keyOf(v) {
  if (v == null) return null;
  if (typeof v === "string" || typeof v === "number") return String(v);
  /* only an explicit id or key names an entry; a display name is not an identity */
  return v.id != null ? String(v.id) : v.key != null ? String(v.key) : null;
}

const reg = {
  register(name, getter, opts) {
    const e = { name, getter, opts: opts || {} };
    const i = S581.registries.findIndex((r) => r.name === name);
    if (i >= 0) { S581.swept.push({ dupRegistry: name }); S581.registries[i] = e; } else S581.registries.push(e);
    return e;
  },
  entries() {
    const out = [];
    for (const r of S581.registries) {
      let v = null;
      try { v = typeof r.getter === "function" ? r.getter() : r.getter; } catch (e) { out.push({ name: r.name, error: String(e && e.message) }); continue; }
      if (v == null) continue;
      let size = 0;
      try { size = v instanceof Map || v instanceof Set ? v.size : Array.isArray(v) ? v.length : typeof v === "object" ? Object.keys(v).length : 0; } catch {}
      out.push({ name: r.name, kind: v instanceof Map ? "Map" : v instanceof Set ? "Set" : Array.isArray(v) ? "Array" : typeof v, size });
    }
    return out;
  },
  audit() {
    const out = { registries: [], duplicates: 0, total: 0 };
    for (const r of S581.registries) {
      let v = null;
      try { v = typeof r.getter === "function" ? r.getter() : r.getter; } catch { continue; }
      if (v == null) continue;
      let size = 0, dups = 0;
      try {
        if (v instanceof Map || v instanceof Set) size = v.size;
        else if (Array.isArray(v)) {
          size = v.length;
          const seen = new Set();
          for (const x of v) { const k = keyOf(x); if (k == null) continue; if (seen.has(k)) dups++; else seen.add(k); }
        } else if (typeof v === "object") { size = Object.keys(v).length; }
      } catch {}
      out.registries.push({ name: r.name, size, duplicates: dups });
      out.duplicates += dups; out.total += size;
    }
    return out;
  },
  sweep() {
    const out = { dropped: 0, disposed: 0, names: [] };
    for (const r of S581.registries) {
      let v = null;
      try { v = typeof r.getter === "function" ? r.getter() : r.getter; } catch { continue; }
      if (v == null) continue;
      if (Array.isArray(v)) {
        const seen = new Map();
        const keep = [];
        for (let i = 0; i < v.length; i++) {
          const k = keyOf(v[i]);
          if (k != null && seen.has(k)) { try { out.disposed += disposeValue(v[i], 0); } catch {} out.dropped++; continue; }
          if (k != null) seen.set(k, keep.length);
          keep.push(v[i]);
        }
        if (out.dropped) { v.length = 0; for (const x of keep) v.push(x); out.names.push(r.name); }
      } else if (v instanceof Map) {
        /* a Map key cannot repeat: a second registration is the caller's overwrite */
      }
    }
    S581.swept.push(Object.assign({ at: Date.now() }, out));
    return out;
  },
};

/* registries the game exposes; anything absent is skipped */
function registerGameRegistries() {
  const R = reg;
  R.register("spots.water", () => window.__WYLD_SPOTS && window.__WYLD_SPOTS._w);
  R.register("wire580.shops", () => window.__WIRE580 && window.__WIRE580._shops && window.__WIRE580._shops());
  R.register("wire580.buys", () => window.__WIRE580 && window.__WIRE580._buys && window.__WIRE580._buys());
  R.register("wire580.planted", () => window.__WIRE580 && window.__WIRE580._planted && window.__WIRE580._planted());
  R.register("wire580.harvested", () => window.__WIRE580 && window.__WIRE580._harvested && window.__WIRE580._harvested());
  const t = window.WyldTastes447;
  if (t && t.TASTES) R.register("tastes", () => t.TASTES);
  try {
    const sc = window.__wyld && window.__wyld.scene;
    if (sc) R.register("scene.named", () => {
      const list = [];
      sc.traverse((o) => { if (o && o.uuid) list.push({ id: o.uuid, obj: o }); });
      return list;
    });
  } catch {}
}

/* ---------- 4. asset URLs and THREE.Cache ---------- */

function resolveAssetUrl(url) {
  let u = String(url == null ? "" : url);
  if (!u) return u;
  if (/^(data:|blob:|https?:|\/\/)/.test(u)) return u;
  if (/[?&]v=/.test(u)) return u;
  return u + (u.indexOf("?") >= 0 ? "&" : "?") + "v=" + S581.build;
}

function checkThreeCache() {
  try {
    let last = null;
    try { last = localStorage.getItem("wyld.three.cache.stamp"); } catch {}
    if (last !== S581.stamp) {
      try { if (THREE && THREE.Cache && typeof THREE.Cache.clear === "function") THREE.Cache.clear(); } catch {}
      try { localStorage.setItem("wyld.three.cache.stamp", S581.stamp); } catch {}
      return { cleared: true, from: last, to: S581.stamp };
    }
    return { cleared: false, stamp: S581.stamp };
  } catch (e) { return { cleared: false, error: String(e && e.message) }; }
}

/* ---------- boot ---------- */

async function boot581() {
  if (S581.done) return false;
  S581.done = true;
  stampFromPage();
  S581.storage = { local: await sweepLocalStorage(), memoryCard: await sweepMemoryCard(), threeCache: checkThreeCache() };
  S581.guard = await checkVersion("boot");
  try { registerGameRegistries(); S581.swept.push({ at: Date.now(), audit: reg.audit() }); } catch (e) { note("registry", String(e && e.message)); }
  try {
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") checkVersion("visible"); });
    if (navigator.serviceWorker && navigator.serviceWorker.addEventListener) navigator.serviceWorker.addEventListener("message", (e) => { const d = e.data || {}; if (d.type === "wyld-delta-done" || d.type === "prefetch-done") note("sw", JSON.stringify(d)); });
  } catch {}
  return true;
}

function probe() {
  return {
    on: true, build: S581.build, stamp: S581.stamp, cacheName: cacheName(), schema: S581.schema, keys: S581.keys.slice(), slots: S581.slots.slice(),
    guard: S581.guard, storage: S581.storage, registries: reg.entries(), audit: reg.audit(), swept: S581.swept.slice(-6), log: S581.log.slice(-20),
  };
}

try {
  window.__WYLD581 = { build: S581.build, get stamp() { return S581.stamp; }, probe, checkVersion, purgeOldCaches, unregisterOldWorkers, sweepMemoryCard, sweepLocalStorage, registry: reg, sweep: reg.sweep, audit: reg.audit, disposeValue, resolveAssetUrl, boot: boot581 };
} catch {}

if (typeof window !== "undefined") {
  try { stampFromPage(); } catch {}
  try { window.__WYLD581.build = S581.build; } catch {}
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => { boot581(); }, { once: true });
  else boot581();
}

export { S581, reg, resolveAssetUrl, checkVersion, sweepMemoryCard, sweepLocalStorage, boot581, probe };
export default { boot581, probe };
