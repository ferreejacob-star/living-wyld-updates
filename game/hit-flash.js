/* Build 439 — the hit flash.

   A kin that is struck flashes bright for a moment, so the hit reads. It is
   short and it is not a hard white strobe: 120 ms, starting at 1 and reaching 0
   exactly at the end, added on top of the rim term the character patch already
   writes.

   How it stays one draw call and one material per kin:
   - the flash is a GLSL addition inside the shader patch the rim light already
     makes (`onBeforeCompile`), so nothing new is drawn;
   - the value is a uniform on the kin's own material. The game shares one
     material per kin type, so when a fight starts the few rigs in it get a copy
     of their own materials — the foe and the keeper's side only — and the copy
     is dropped when the fight ends;
   - flash 0 adds nothing at all, so the off state is today's picture.

   Jacob's rules kept:
   - white for a normal hit, a warm crimson for a heavy one;
   - the keeper and the player's kin flash too;
   - if the phone asks for less motion the flash is softer, never gone;
   - no sound change, no new draw call, no new art.

   `?flash=0` turns the whole thing off. */

/* No import from three: the flash needs one colour holder, and keeping the
   module free of the renderer is what lets the test run in plain node. */
function flashColour() {
  return {
    x: 1,
    y: 1,
    z: 1,
    r: 1,
    g: 1,
    b: 1,
    setRGB(x, y, z) {
      this.x = this.r = x;
      this.y = this.g = y;
      this.z = this.b = z;
      return this;
    },
    toArray(out, i) {
      const a = out || [];
      a[i] = this.x;
      a[i + 1] = this.y;
      a[i + 2] = this.z;
      return a;
    },
  };
}

export const DURATION = 120; /* ms from 1 to 0 */
export const NORMAL = [1, 1, 1];
export const HEAVY = [1, 0.34, 0.26];
export const SOFTER = 0.55; /* share kept when the phone asks for less motion */

const UNI = "uHitFlash439";
const COL = "uHitCol439";

/* the curve: 1 at the hit, 0 at the end, 0 after. Eased out, so the first
   frames carry the light and the tail is short. */
export function flashValue(age, duration = DURATION) {
  const d = duration > 0 ? duration : DURATION;
  const t = Number(age);
  if (!isFinite(t) || t < 0) return 0;
  if (t >= d) return 0;
  const x = 1 - t / d;
  return x * x * (3 - 2 * x);
}

export function isHeavy(damage, maxHp) {
  const d = Number(damage);
  const m = Number(maxHp);
  if (!isFinite(d) || !isFinite(m) || m <= 0) return false;
  return d / m >= 0.25;
}

function wantsLessMotion() {
  try {
    return !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch {
    return false;
  }
}

function params() {
  try {
    return new URLSearchParams(location.search);
  } catch {
    return new URLSearchParams("");
  }
}

const ON = params().get("flash") !== "0";

/* can this material carry the term? basic and shader materials cannot */
function canPatch(m) {
  if (!m || !m.onBeforeCompile) return false;
  if (m.isMeshBasicMaterial || m.isShaderMaterial || m.isRawShaderMaterial) return false;
  return !!(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial || m.isMeshToonMaterial);
}

/* add the flash after the rim add. Whatever patch is already there stays. */
function patchMaterial(m, uniform, colour) {
  try {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderer) => {
      if (typeof prev === "function") prev(shader, renderer);
      try {
        shader.uniforms[UNI] = uniform;
        shader.uniforms[COL] = colour;
        shader.fragmentShader = shader.fragmentShader
          .replace("#include <common>", "#include <common>\nuniform float " + UNI + ";\nuniform vec3 " + COL + ";")
          .replace("#include <opaque_fragment>", "#include <opaque_fragment>\n{\n  gl_FragColor.rgb += " + COL + " * " + UNI + ";\n}");
      } catch {}
    };
    const prevKey = typeof m.customProgramCacheKey === "function" ? m.customProgramCacheKey : null;
    m.customProgramCacheKey = () => "hit439|" + (prevKey ? prevKey.call(m) : "base");
    m.userData = m.userData || {};
    m.userData.hitFlash439 = true;
    m.needsUpdate = true;
    return true;
  } catch {
    return false;
  }
}

/* One flash system. It holds a list of armed rigs, each with its own material
   copies and its own clock. Nothing global is shared between two kin. */
export function createHitFlash(options) {
  const opts = options || {};
  const soft = opts.softer != null ? opts.softer : wantsLessMotion() ? SOFTER : 1;
  const rigs = new Map(); /* rig -> { items, t, live, colour } */
  let hits = 0;
  let lastAt = 0;
  let armed = 0;

  function arm(rig) {
    if (!rig || !rig.traverse || rigs.has(rig)) return rigs.get(rig) || null;
    const items = [];
    const originals = [];
    try {
      rig.traverse((o) => {
        if (!o || !o.isMesh || !o.material) return;
        const was = o.material;
        const list = Array.isArray(was) ? was : [was];
        const out = [];
        const shared = { value: 0 };
        const sharedColour = { value: flashColour() };
        for (const m of list) {
          if (!canPatch(m)) {
            out.push(m);
            continue;
          }
          /* a copy for this kin only, so a hit cannot spread to its kin type */
          const copy = m.clone();
          patchMaterial(copy, shared, sharedColour);
          out.push(copy);
          items.push({ mesh: o, mat: copy, uniform: shared, colour: sharedColour });
        }
        originals.push({ mesh: o, was });
        o.material = Array.isArray(was) ? out : out[0];
      });
    } catch {
      return null;
    }
    const rec = { items, originals, t: 0, live: false, colour: NORMAL };
    rigs.set(rig, rec);
    armed = rigs.size;
    return rec;
  }

  function release(rig) {
    const rec = rigs.get(rig);
    if (!rec) return false;
    for (const it of rec.items) {
      try {
        if (it.uniform) it.uniform.value = 0;
        it.mat.dispose && it.mat.dispose();
      } catch {}
    }
    /* put the game's own shared materials back, exactly as they were */
    for (const o of rec.originals) {
      try {
        o.mesh.material = o.was;
      } catch {}
    }
    rigs.delete(rig);
    armed = rigs.size;
    return true;
  }

  function hit(rig, heavy) {
    if (!ON || !rig) return false;
    const rec = arm(rig);
    if (!rec) return false;
    rec.live = true;
    rec.t = 0;
    rec.colour = heavy ? HEAVY : NORMAL;
    for (const it of rec.items) {
      try {
        it.colour.value.setRGB(rec.colour[0], rec.colour[1], rec.colour[2]);
        it.uniform.value = soft;
      } catch {}
    }
    hits++;
    lastAt = typeof performance !== "undefined" ? performance.now() : Date.now();
    return true;
  }

  /* dt in milliseconds. Every live rig is stepped; a finished one is put back
     to zero, which is exactly the picture without the flash. */
  function tick(dt) {
    const step = Number(dt);
    if (!isFinite(step) || step < 0) return 0;
    let live = 0;
    for (const rec of rigs.values()) {
      if (!rec.live) continue;
      rec.t += step;
      const v = flashValue(rec.t) * soft;
      for (const it of rec.items) {
        try {
          it.uniform.value = v;
        } catch {}
      }
      if (rec.t >= DURATION) {
        rec.live = false;
        rec.t = 0;
        for (const it of rec.items) {
          try {
            it.uniform.value = 0;
          } catch {}
        }
      } else live++;
    }
    return live;
  }

  function valueOf(rig) {
    const rec = rigs && rigs.get(rig);
    if (!rec || !rec.items.length) return 0;
    return rec.items[0].uniform.value;
  }

  return {
    arm,
    hit,
    tick,
    release,
    valueOf,
    get duration() {
      return DURATION;
    },
    get softer() {
      return soft;
    },
    stats: () => ({ armed, hits, live: [...rigs.values()].filter((r) => r.live).length, lastAt, softer: soft, on: ON }),
    clear: () => {
      for (const rig of [...rigs.keys()]) release(rig);
    },
  };
}

/* ---------- the game's own hook, made once ---------- */

let sys = null;

export function system() {
  if (!sys) sys = createHitFlash();
  return sys;
}

export function boot() {
  if (typeof window === "undefined") return false;
  try {
    window.__WYLD_HITFLASH = {
      hit: (rig, heavy) => system().hit(rig, heavy),
      arm: (rig) => !!system().arm(rig),
      release: (rig) => system().release(rig),
      tick: (dt) => system().tick(dt),
      stats: () => system().stats(),
      valueOf: (rig) => system().valueOf(rig),
    };
  } catch {}
  /* the flash is stepped inside the one frame loop the game already runs */
  try {
    const prev = window.__WYLD_WORLDTICK;
    window.__WYLD_WORLDTICK = (dt, now) => {
      try {
        if (prev) prev(dt, now);
      } catch {}
      try {
        system().tick((Number(dt) || 0) * 1000);
      } catch {}
    };
  } catch {}
  return true;
}

if (typeof window !== "undefined") boot();

export default { createHitFlash, flashValue, isHeavy, system, boot, DURATION, NORMAL, HEAVY };
