/* Build 440 — the two decoders, in the game's own folder.

   Draco takes the compressed meshes apart and Basis takes the compressed
   textures apart. Both decoders already live under ./vendor, so this works with
   no network at all: the folder is part of the service worker's cache.

   Every loader in the game that can meet a compressed file calls
   attachMeshDecoder(loader) once. A loader that meets a plain file does not care
   that a decoder is attached. */

import { DRACOLoader } from "../vendor/addons/loaders/DRACOLoader.js?v=508";
import { KTX2Loader } from "../vendor/addons/loaders/KTX2Loader.js?v=508";

/* inside the game's folder, never a CDN */
/* build 519: the decoder files Jacob supplied live in ./vendor/draco/ */
export const DRACO_PATH = "./vendor/draco/";
export const KTX2_PATH = "./vendor/addons/libs/basis/";

let dracoAttached = 0;
let ktx2Attached = 0;

function renderer() {
  try {
    return (window.__WYLD_GPU && window.__WYLD_GPU.renderer) || null;
  } catch {
    return null;
  }
}

/* meshes: Draco */
export function attachMeshDecoder(loader) {
  if (!loader || loader.userData440Draco) return loader;
  try {
    const draco = new DRACOLoader();
    draco.setDecoderPath(DRACO_PATH);
    /* one worker on a weak phone, two elsewhere: the same split the tier table
       uses for streams */
    /* wasm first; the plain js decoder is the fallback if the module cannot start */
    draco.setDecoderConfig({ type: "wasm" });
    try {
      draco.preload();
    } catch {
      draco.setDecoderConfig({ type: "js" });
    }
    loader.setDRACOLoader(draco);
    loader.userData440Draco = draco;
    dracoAttached++;
  } catch (e) {
    console.warn("[ASSETS] the Draco decoder did not attach", e && e.message);
  }
  return loader;
}

/* textures: KTX2 / Basis. It needs the renderer to know which formats the GPU
   will take, so it attaches when the renderer exists. */
export function attachTextureDecoder(loader) {
  if (!loader || loader.userData440Ktx2) return loader;
  const r = renderer();
  if (!r) return loader;
  try {
    const ktx2 = new KTX2Loader();
    ktx2.setTranscoderPath(KTX2_PATH);
    ktx2.detectSupport(r);
    loader.setKTX2Loader(ktx2);
    loader.userData440Ktx2 = ktx2;
    ktx2Attached++;
  } catch (e) {
    console.warn("[ASSETS] the KTX2 decoder did not attach", e && e.message);
  }
  return loader;
}

export function both(loader) {
  attachMeshDecoder(loader);
  attachTextureDecoder(loader);
  return loader;
}

export function decoderStats() {
  return { draco: dracoAttached, ktx2: ktx2Attached, dracoPath: DRACO_PATH, ktx2Path: KTX2_PATH };
}

if (typeof window !== "undefined") {
  try {
    window.__WYLD_DECODERS = decoderStats;
  } catch {}
}
