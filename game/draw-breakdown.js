/* Build 442 — what makes up a draw call count.

   Jacob measured 1,762 draw calls in one software frame and asked what is in
   them. This counts the drawable things in the scene once per stop and gives
   each one a category. It is a share of the frame's real total, not a second
   measurement: three does not keep a per-object call count, so the total from
   renderer.info is apportioned by the items found here.

   It runs once per stop, not once per frame. */

export const CATEGORIES = ["terrain", "props", "kin", "characters", "halos", "beams", "shadows", "ui", "other"];

function text(o) {
  try {
    return String((o && o.name) || "") + " " + String((o && o.userData && (o.userData.kind || o.userData.group || "")) || "");
  } catch {
    return "";
  }
}

function categoryOf(o) {
  const s = text(o).toLowerCase();
  try {
    if (o.userData && (o.userData.halo || o.userData.isHalo)) return "halos";
    if (o.userData && o.userData.shaft) return "beams";
    if (o.userData && o.userData.realKin) return "kin";
    if (o.userData && o.userData.kinLine) return "kin";
  } catch {}
  if (/halo|glow ring|__WYLD_HALO/.test(s)) return "halos";
  if (/shaft|beam|godray/.test(s)) return "beams";
  if (/\bkin\b|kin:|kins|god-|wild/.test(s)) return "kin";
  if (/keeper|hero|npc|player|tamer|rig|character/.test(s)) return "characters";
  if (/^land|l:|\bland\b|terrain|ground|road|zone|land:|scenery/.test(s)) return "terrain";
  if (/prop|static|town|stall|well|tavern|crate|barrel|fence|market/.test(s)) return "props";
  if (/hud|ui|overlay|label/.test(s)) return "ui";
  return "other";
}

/* one walk of the scene; invisible things are not drawn, so they are not counted */
export function breakdown(renderer, scene) {
  const calls = (renderer && renderer.info && renderer.info.render && renderer.info.render.calls) || 0;
  const out = { total: calls, items: 0, shadowCasters: 0, shadowPasses: 0, splits: {}, note: "" };
  for (const c of CATEGORIES) out.splits[c] = { items: 0, calls: 0, casters: 0 };
  if (!scene || typeof scene.traverse !== "function") {
    out.note = "no scene to read";
    return out;
  }
  try {
    scene.traverse((o) => {
      if (!o || !o.isMesh || o.visible === false) return;
      let hidden = false;
      for (let p = o.parent; p; p = p.parent) {
        if (p.visible === false) {
          hidden = true;
          break;
        }
      }
      if (hidden) return;
      const c = categoryOf(o);
      const inst = o.isInstancedMesh ? Math.max(1, o.count || 1) : 1;
      out.splits[c].items += 1;
      out.items += 1;
      if (o.castShadow) {
        out.splits[c].casters += 1;
        out.shadowCasters += 1;
      }
      o.userData = o.userData || {};
      o.userData.__inst441 = inst;
    });
  } catch (e) {
    out.note = "the scene walk failed: " + String((e && e.message) || e);
    return out;
  }
  /* the shadow pass draws every caster once more for each shadow light, and
     three counts those in the same total */
  out.shadowPasses = out.shadowCasters > 0 && renderer && renderer.shadowMap && renderer.shadowMap.enabled ? 1 : 0;

  /* apportion the measured total by the items found, so the parts add up to the
     whole and the biggest part is the answer to "why so many" */
  const sum = out.items || 1;
  let given = 0;
  const order = CATEGORIES.filter((c) => c !== "other");
  for (const c of order) {
    const share = Math.round((calls * out.splits[c].items) / sum);
    out.splits[c].calls = share;
    given += share;
  }
  out.splits.other.calls = Math.max(0, calls - given);
  if (!out.note) out.note = "share of the frame's total, by the drawable items found in the scene";
  return out;
}

/* the short line the log carries */
export function breakdownLine(b) {
  if (!b) return "";
  const parts = CATEGORIES.filter((c) => b.splits[c] && b.splits[c].calls > 0).map((c) => c + " " + b.splits[c].calls);
  return parts.join(" · ") + " · of " + b.total;
}

/* every category as one object, for the frame record */
export function flat(b) {
  const out = {};
  if (!b) return out;
  for (const c of CATEGORIES) out[c] = b.splits[c] ? b.splits[c].calls : 0;
  out.total = b.total;
  out.items = b.items;
  out.shadowCasters = b.shadowCasters;
  return out;
}

export default { breakdown, breakdownLine, flat, CATEGORIES };
