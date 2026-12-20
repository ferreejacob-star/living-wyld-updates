/* Build 509 — one model per kin and per god.

   Every kin and every god in the roster has its own .glb in ./models/kin.
   This module names them, loads a species' own file on demand and never
   falls back to another species' file. A species with no file loads nothing.

   loader.attachMeshDecoder/attachTextureDecoder come from build 440, so a
   compressed file still opens with no network.
*/
import { GLTFLoader } from "../vendor/addons/loaders/GLTFLoader.js?v=508";
import { both as bothDecoders } from "./model-loader.js?v=508";

export const KIN_MODELS = ["abyss-lantern", "ash-phoenix", "ash-weasel", "aurora-moth", "aurora-owl", "banner-stork", "book-wyrm", "brass-scarab-djinn", "bubble-pixie", "candle-ghost", "castle-crab", "comet-ferret", "dandelion-sheep", "dawn-pixie", "dawn-wolf", "dumbo-shade", "dusk-pixie", "duskmane-lion", "ember-bear", "ember-drake", "ember-imp", "ember-pixie", "faekin", "fanblade-peacock", "forest-tortoise", "forge-rhino", "frost-djinn", "frost-sabertooth", "gale-falcon", "glass-frog", "gloom-serpent", "god-dawn-wolf", "god-duskmane-lion", "god-ember-drake", "god-faekin", "grove-golem", "harvest-cat", "honey-griffin", "ink-squid", "jade-river-dragon", "kettle-elephant", "kin-djinn", "mirage-scorpion", "mirror-koi-dragon", "mist-hound", "moss-pixie", "paper-crane", "prism-unicorn", "ribbon-eel-dancer", "rose-armadillo", "sky-jelly-whale", "spark-pixie", "star-bat", "star-mole", "stone-boar", "storm-horse", "storm-sprite", "stormpaw", "terracotta-dragon", "tesla-ram", "thorn-sprite", "thunder-dragon", "tide-crane", "tide-stag", "tide-wolf", "umbral-fox", "volcano-snail", "wraith-deer"];

const dir = new URL("../models/kin/", import.meta.url);
const urlFor = (slug) => new URL(String(slug) + ".glb", dir).href;

const cache = new Map();
let loader = null;

function makeLoader() {
  if (loader) return loader;
  loader = new GLTFLoader();
  try { bothDecoders(loader); } catch {}
  return loader;
}

/* the species' own file, and only that file */
export function modelUrl(slug) {
  return KIN_MODELS.includes(String(slug)) ? urlFor(slug) : null;
}

export function hasModel(slug) {
  return KIN_MODELS.includes(String(slug));
}

/* load once; a second call answers with the same scene */
export function load(slug) {
  const key = String(slug || "");
  if (!hasModel(key)) return Promise.resolve(null);
  if (cache.has(key)) return cache.get(key);
  const p = new Promise((resolve) => {
    try {
      makeLoader().load(urlFor(key), (gltf) => {
        const scene = gltf.scene || (gltf.scenes && gltf.scenes[0]) || null;
        if (scene) scene.userData = Object.assign({}, scene.userData, { species: key });
        let tris = 0;
        scene && scene.traverse((o) => {
          const g = o.geometry;
          if (g && g.index) tris += g.index.count / 3;
          else if (g && g.attributes && g.attributes.position) tris += g.attributes.position.count / 3;
        });
        resolve({ slug: key, url: urlFor(key), scene, triangles: Math.round(tris) });
      }, undefined, (err) => {
        console.warn("[509] the model did not load", key, err && err.message);
        resolve(null);
      });
    } catch (e) {
      console.warn("[509] the loader did not start", key, e && e.message);
      resolve(null);
    }
  });
  cache.set(key, p);
  return p;
}

/* every file, one after another, so a weak phone is not asked for 68 at once */
export async function loadAll(onStep) {
  const out = [];
  for (const s of KIN_MODELS) {
    const r = await load(s);
    out.push({ slug: s, ok: !!r, triangles: r ? r.triangles : 0, url: r ? r.url : null });
    if (onStep) { try { onStep(out.length, KIN_MODELS.length, s); } catch {} }
  }
  return out;
}

/* the bytes on disk, without a 3D parse: one HEAD per file */
export async function audit() {
  const out = [];
  for (const s of KIN_MODELS) {
    let bytes = 0, status = 0;
    try {
      const r = await fetch(urlFor(s), { method: "HEAD", cache: "no-store" });
      status = r.status;
      bytes = Number(r.headers.get("content-length") || 0);
    } catch (e) { status = -1; }
    out.push({ slug: s, status, bytes, url: urlFor(s) });
  }
  return out;
}

if (typeof window !== "undefined") {
  window.__M509 = { slugs: KIN_MODELS, hasModel, modelUrl, load, loadAll, audit, cache };
}
