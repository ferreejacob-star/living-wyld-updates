/* Build 522 — every 3D-to-2D overlay, in one place.

   Six layers: the foe bar, the kin bar, damage numbers, the reticle, prompts and
   bubbles. Each one takes its target's own object, asks `headOffset` for a head
   and `worldToStageCSS` for the pixels. No layer computes a projection of its
   own, and none of them knows the canvas or the window size.

   A layer hides when its target is behind the camera or off the stage to the
   side. A target that is on screen but very high pins its layer to the top edge
   and stays visible.
*/
import * as THREE from "three";
import { worldToStageCSS, headOffset, metrics } from "./ViewportStageManager.js?v=508";

const styles = {
  bar: "position:absolute;left:0;top:0;width:92px;height:10px;transform-origin:50% 100%;pointer-events:none;display:none;border:1px solid #1a1020;border-radius:4px;background:#2a1830;box-shadow:0 1px 3px #0008;z-index:40",
  kin: "position:absolute;left:0;top:0;width:76px;height:8px;transform-origin:50% 100%;pointer-events:none;display:none;border:1px solid #10202a;border-radius:4px;background:#16242e;box-shadow:0 1px 3px #0008;z-index:40",
  dmg: "position:absolute;left:0;top:0;transform:translate(-50%,-50%);pointer-events:none;display:none;font:700 15px/1 Verdana,sans-serif;color:#ffd9a0;text-shadow:0 2px 4px #000;z-index:45",
  reticle: "position:absolute;left:0;top:0;width:14px;height:14px;margin:-7px 0 0 -7px;border:1px solid #ffd9a0cc;border-radius:50%;pointer-events:none;display:none;z-index:44",
  prompt: "position:absolute;left:0;top:0;transform:translate(-50%,-100%);pointer-events:none;display:none;font:600 10px/1.2 Verdana,sans-serif;color:#ffeec8;background:#1a1020cc;border:1px solid #6b5233;border-radius:4px;padding:3px 6px;z-index:44",
  bubble: "position:absolute;left:0;top:0;transform:translate(-50%,-100%);pointer-events:none;display:none;font:600 10px/1.2 Verdana,sans-serif;color:#f4ead8;background:#22163ae0;border:1px solid #4a3568;border-radius:8px;padding:4px 7px;max-width:140px;z-index:44",
};

const layers = new Map();
const M = { samples: 0, hiddenBehind: 0, pinned: 0 };

function make(name, kind) {
  let el = document.getElementById(name);
  if (!el || !el.isConnected) {
    el = document.createElement("div");
    el.id = name;
    el.dataset.overlay = kind;
    el.style.cssText = styles[kind] || styles.bubble;
    (document.getElementById("ui") || document.body).appendChild(el);
  }
  let fill = null;
  if (kind === "bar" || kind === "kin") {
    fill = document.createElement("i");
    fill.style.cssText = "display:block;height:100%;width:100%;border-radius:3px;background:linear-gradient(#ff7a5a,#c9331f)";
    el.appendChild(fill);
  }
  return { el, fill };
}

/* the public layer API: one target, one text, one place */
export function overlay(name, kind = "bubble") {
  if (layers.has(name)) return layers.get(name);
  const { el, fill } = make(name, kind);
  const layer = {
    name, kind, el, fill,
    target: null,
    text: "",
    frac: 1,
    setTarget(o) { this.target = o || null; return this; },
    setText(s) { this.text = s == null ? "" : String(s); if (this.kind !== "bar" && this.kind !== "kin") this.el.textContent = this.text; return this; },
    setFrac(f) { this.frac = Math.max(0, Math.min(1, Number(f) || 0)); return this; },
    hide() { this.el.style.display = "none"; return this; },
    sample() { return this.last || null; },
    last: null,
  };
  layers.set(name, layer);
  return layer;
}

const _head = { x: 0, y: 0, z: 0 };

function foeLayer() {
  return layers.get("foeBar520");
}

function update(layer, cam) {
  if (!layer.target) { layer.el.style.display = "none"; layer.last = { visible: false, why: "no target" }; return; }
  headOffset(layer.target, _head);
  const p = worldToStageCSS(_head, cam, layer.el);
  if (p.pinned) M.pinned += 1;
  if (p.behind) M.hiddenBehind += 1;
  if (p.visible) {
    if (layer.fill) layer.fill.style.width = (layer.frac * 100).toFixed(1) + "%";
    M.samples += 1;
    layer.last = { x: +p.x.toFixed(1), y: +p.y.toFixed(1), visible: true, pinned: !!p.pinned, stage: metrics() };
  } else {
    layer.last = { x: null, y: null, visible: false, behind: !!p.behind, stage: metrics() };
  }
}

export function tick() {
  const cam = (window.__wyld && window.__wyld.camera) || null;
  for (const layer of layers.values()) update(layer, cam);
  return true;
}

/* the foe bar keeps its own rule: the battle's own foe object */
function target() {
  let b = null;
  try { b = window.__wyld && window.__wyld.battle; } catch {}
  if (!b || !b.on) return null;
  if (b.foe && b.foe.group && b.foe.group.isObject3D) return b.foe.group;
  for (const k of ["mesh", "obj", "rig", "root", "body", "node", "foeMesh", "model", "group"]) {
    const v = b[k];
    if (v && v.isObject3D) return v;
  }
  if (b.foe && b.foe.isObject3D) return b.foe;
  return null;
}

let raf = 0;
export function boot() {
  if (typeof window === "undefined" || raf) return false;
  const foe = overlay("foeBar520", "bar");
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const t = target();
    const b = window.__wyld && window.__wyld.battle;
    if (t && b) {
      foe.setTarget(t);
      foe.setFrac(b.foeMax ? b.foeHp / b.foeMax : 1);
      foe.setText((b.foe && (b.foe.name || b.foe.species)) || "foe");
    } else foe.setTarget(null);
    tick();
  };
  raf = requestAnimationFrame(loop);
  window.__BARS520 = {
    tick, overlay,
    foe: () => foe,
    setTarget: (o) => { foe.setTarget(o); return !!o; },
    state: () => ({ ...M, layers: [...layers.values()].map((l) => ({ name: l.name, kind: l.kind, last: l.last, display: l.el.style.display })) }),
  };
  return true;
}

export default { boot, tick, overlay };
