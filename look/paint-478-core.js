/* Build 478 — the paint numbers, with no three.js in sight.

   This file is the one place the paint pass takes its numbers from: the three
   cel bands and their soft edges, the matte and metal roughness windows, the rim
   strength per tier, the three rings and their budgets, the shed order, the sun
   angles, and one paint entry per scene. The apply half (paint-478.js) reads it
   and touches the scene; the checks read it and prove the numbers.

   Nothing here draws. Nothing here places an asset. Every number is from the
   brief. */

/* ---------------------------------------------------------- cel shading */

/* Three bands, two edges, each edge 0.06 wide. The ramp runs along N·L from 0
   to 1: shadow, half light, light. A band value is flat across the middle and
   turns over 0.06 either side of each edge, so a face crossing an edge reads as
   a soft line and never as a staircase. */
export const BANDS = 3;
export const BAND_EDGE = 0.06;
export const BAND_EDGE_AT = [0.36, 0.72];
export const BAND_VALUE = [0.55, 0.8, 1.0];

export function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a || 1e-9)));
  return t * t * (3 - 2 * t);
}

/* The ramp as a number, for a test and for the sky's own shading. */
export function bandAt(x, edge = BAND_EDGE, at = BAND_EDGE_AT, values = BAND_VALUE) {
  let v = values[0];
  for (let i = 0; i < at.length; i++) {
    v += (values[i + 1] - values[i]) * smoothstep(at[i] - edge / 2, at[i] + edge / 2, x);
  }
  return v;
}

/* The same ramp as the bytes of a 1D texture. 64 texels across N·L 0 to 1, so
   a 0.06 edge covers about four texels: with LinearFilter the step inside a
   texel is flat, so no edge is ever a hard line. */
export const RAMP_SIZE = 64;

export function rampBytes(size = RAMP_SIZE, edge = BAND_EDGE) {
  const out = new Uint8Array(size * 4);
  for (let i = 0; i < size; i++) {
    const v = bandAt(i / (size - 1), edge);
    const b = Math.round(Math.max(0, Math.min(1, v)) * 255);
    out[i * 4] = b;
    out[i * 4 + 1] = b;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/* ------------------------------------------------------------ materials */

/* Matte is the point: skin, cloth, bark and stone live in one narrow window.
   Metal is the exception and it is only for buckles, pipes and crystals. */
export const MATTE = { min: 0.75, max: 0.9 };
export const GLOSS = { min: 0.3, max: 0.45 };
export const MATTE_KINDS = ["skin", "cloth", "bark", "stone", "hide", "leather", "foliage"];
export const METAL_KINDS = ["metal", "buckle", "pipe", "crystal"];

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function matteRoughness(kind, rough) {
  const r = Number.isFinite(rough) ? rough : MATTE.max;
  if (METAL_KINDS.includes(kind)) return { value: clamp(r, GLOSS.min, GLOSS.max), kind: "metal", changed: clamp(r, GLOSS.min, GLOSS.max) !== r };
  const v = clamp(r, MATTE.min, MATTE.max);
  return { value: v, kind: "matte", changed: v !== r };
}

/* ------------------------------------------------------------------ rim */

/* The rim is what keeps a warm prop off a heavy ground. It is set by the tier,
   never by the frame rate. */
export const RIM = { low: 0.25, med: 0.32, high: 0.38 };

export function rimFor(tier) {
  const t = String(tier || "high").toLowerCase();
  if (t.startsWith("low")) return RIM.low;
  if (t.startsWith("med")) return RIM.med;
  return RIM.high;
}

/* ---------------------------------------------------------------- rings */

/* Three rings around the keeper. The box is the ring's own volume, in metres. */
export const RINGS = {
  near: { name: "near", from: 0, to: 5, box: [10, 6, 10], calls: 30, triangles: 60000 },
  mid: { name: "mid", from: 5, to: 25, box: [50, 14, 50], calls: 35, triangles: 90000 },
  far: { name: "far", from: 25, to: null, box: [140, 40, 140], calls: 20, triangles: 30000, reach: { low: 22, med: 40, high: 70 } },
};

export const TOTAL = { calls: 85, triangles: 180000, ms: 16.6 };

export function ringReach(tier) {
  return RINGS.far.reach[String(tier || "high").toLowerCase().startsWith("low") ? "low" : String(tier || "high").toLowerCase().startsWith("med") ? "med" : "high"];
}

export function ringOf(distance) {
  if (!Number.isFinite(distance)) return "far";
  if (distance <= RINGS.near.to) return "near";
  if (distance <= RINGS.mid.to) return "mid";
  return "far";
}

/* The shed order, and only this order. Resolution, albedo, sun angle, colour
   block and a character's rim are never in this list. */
export const SHED = ["detailMaps", "motes", "footRing", "shadowRate", "farReach"];

export function shedFor(step) {
  return SHED.slice(0, Math.max(0, Math.min(SHED.length, step | 0)));
}

/* Never shed, in one place, so a check can prove the list above has none of
   these in it. */
export const NEVER_SHED = ["resolution", "albedo", "sunAngle", "colourBlock", "characterRim"];

/* ------------------------------------------------------------------ sun */

/* Azimuth and elevation, in degrees, from the brief. */
export const SUN = {
  dawn: [70, 8],
  morning: [95, 32],
  noon: [180, 62],
  afternoon: [250, 30],
  dusk: [290, 9],
  night: [315, 28],
};

export function sunDir(azimuth, elevation) {
  const a = (azimuth * Math.PI) / 180;
  const e = (elevation * Math.PI) / 180;
  return [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)];
}

export function sunHex(azimuth, elevation) {
  // warm when the sun is low, cool when it is high: 0 low, 1 high
  const high = smoothstep(12, 58, elevation);
  const low = [1.0, 0.72, 0.42];
  const top = [0.86, 0.93, 1.0];
  const mix = low.map((v, i) => v + (top[i] - v) * high);
  const to255 = (v) => Math.round(Math.max(0, Math.min(1, v)) * 255);
  return (to255(mix[0]) << 16) | (to255(mix[1]) << 8) | to255(mix[2]);
}

/* ---------------------------------------------------------------- scenes */

/* One entry per picture. `region` is the game's own region key, unchanged.
   picture 1 to 4 are the four plates; 5 and 6 are the frames from Jacob's high
   tier video, which is the real target. */
export const SCENES = {
  forest: {
    picture: 1,
    name: "Forest canopy",
    region: "forest",
    time: "dawn",
    sun: SUN.dawn,
    bands: BAND_VALUE,
    dominant: "canopy green",
    support: "golden light",
    accent: "fire kin glow",
    accentBudget: 0.08,
    rim: "gold, from the low sun behind",
    sky: { top: "#8fb7c9", mid: "#c9d8c0", horizon: "#f2d28a" },
    haze: { cool: "#9fbfb4", warm: "#e2c489", near: "warm" },
    glowRole: "foliage and fire kin only",
    note: "tree houses on stilts, plank bridges, shafts through the canopy",
  },
  town: {
    picture: 2,
    name: "Town night lane",
    region: "town",
    time: "night",
    sun: SUN.night,
    bands: BAND_VALUE,
    dominant: "deep blue night",
    support: "brass and cloth browns",
    accent: "lantern pools",
    accentBudget: 0.09,
    glowSoftness: 0.55,
    rim: "cool blue, with a warm edge on the lantern side",
    sky: { top: "#16233d", mid: "#243b5a", horizon: "#5b6a7d" },
    haze: { cool: "#33465e", warm: "#8a6a45", near: "warm" },
    glowRole: "lanterns, windows and forge mouths, each with a real source",
    note: "wet cobbles, steam, warm light against cold sky",
  },
  ranch: {
    picture: 3,
    name: "Ranch afternoon",
    region: "ranch",
    time: "afternoon",
    sun: SUN.afternoon,
    bands: BAND_VALUE,
    dominant: "warm ochre ground",
    support: "cool grey shed",
    accent: "fire ring",
    accentBudget: 0.06,
    rim: "warm ochre from the hard sun",
    sky: { top: "#9fc3d8", mid: "#cfe0e2", horizon: "#efe0bd" },
    haze: { cool: "#c3cfc6", warm: "#e0c79a", near: "warm" },
    glowRole: "fire ring only",
    note: "hard sun, dust, scarecrow, archery target",
  },
  underground: {
    picture: 4,
    name: "Underground arch",
    region: "hollow",
    time: "night",
    sun: SUN.night,
    bands: BAND_VALUE,
    dominant: "cool stone blue",
    support: "moss grey",
    accent: "cyan roots and crystal cores",
    accentBudget: 0.09,
    rim: "cyan on the near stone, one warm break far off",
    sky: { top: "#0d1a24", mid: "#162c34", horizon: "#3d5a5c" },
    haze: { cool: "#2c4650", warm: "#8a6a3f", near: "cool" },
    glowRole: "roots, mushrooms and crystal cores only",
    note: "still water, mirror, low mist, one warm break of light",
  },
  emberwild: {
    picture: 5,
    name: "Emberwild frame (video)",
    region: "volcanic",
    time: "night",
    sun: SUN.night,
    bands: BAND_VALUE,
    dominant: "red rock",
    support: "moss green",
    accent: "lava lines and kin fire",
    accentBudget: 0.1,
    rim: "red-orange, strongest on the kin's back",
    sky: { top: "#1b1016", mid: "#3c1a1c", horizon: "#6b2a22" },
    haze: { cool: "#3a2a34", warm: "#8a3a22", near: "warm" },
    glowRole: "lava ground, crystals, kin fire",
    note: "stylized 3D, not painted 2D: the real target",
  },
  emberdusk: {
    picture: 6,
    name: "Ember dusk frame (video)",
    region: "volcanic",
    time: "dusk",
    sun: SUN.dusk,
    bands: BAND_VALUE,
    dominant: "sunset orange",
    support: "cherry pink",
    accent: "lava river",
    accentBudget: 0.1,
    rim: "hot orange from the lava side",
    sky: { top: "#3d3560", mid: "#c2673f", horizon: "#f2a85e" },
    haze: { cool: "#5a5570", warm: "#c07a45", near: "warm" },
    glowRole: "lava and crystal only",
    note: "same region as picture 5 at dusk: sky, rim and haze change, palette does not",
  },
};

export const SCENE_KEYS = Object.keys(SCENES);

/* The game's own region key to the paint entry. Two video frames share the
   volcanic region; the time of day picks which one is in force. */
export function sceneFor(region, night) {
  const r = String(region || "forest").toLowerCase();
  if (r === "volcanic") return night != null && night > 0.5 ? SCENES.emberwild : SCENES.emberdusk;
  if (r === "hollow") return SCENES.underground;
  if (r === "town") return SCENES.town;
  if (r === "ranch") return SCENES.ranch;
  if (r === "forest") return SCENES.forest;
  return SCENES.forest;
}

/* ----------------------------------------------------- the blind spots */

/* Each rule the brief names, in one place, so the checker can name the same
   ones the brief does. */
export const BLIND_SPOTS = [
  "floating or sunk prop",
  "overlap over 0.1 m, or a blocked door, path gap or egg ring",
  "dark shape on dark fog",
  "glow with the wrong role",
  "far ring ending in a hard line",
  "near ring paying for far ring draws",
  "warm sand under a cold sun, or a glow from another palette",
];

export const DARK_ALBEDO = 0.12;
export const OVERLAP_ALLOWED = 0.1;
export const GLOW_KINDS = ["ground", "foliage", "rock", "water"];

/* WCAG luminance, so a colour that is too dark to read against the fog is
   found by number and not by eye. */
export function luminance(hex) {
  const h = String(hex).replace("#", "");
  const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  const to = (s) => {
    const c = parseInt(s, 16) / 255;
    return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * to(full.slice(0, 2)) + 0.7152 * to(full.slice(2, 4)) + 0.0722 * to(full.slice(4, 6));
}

export function contrast(a, b) {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

export default {
  BANDS,
  BAND_EDGE,
  BAND_EDGE_AT,
  BAND_VALUE,
  MATTE,
  GLOSS,
  RIM,
  RINGS,
  TOTAL,
  SHED,
  NEVER_SHED,
  SUN,
  SCENES,
  BLIND_SPOTS,
};
