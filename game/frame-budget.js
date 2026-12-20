/* The frame budget, in one place.

   Two tiers, the same numbers the pass was given:
     phone    16.6 ms · 85 draw calls · 180,000 triangles · pixel ratio 1.5
     desktop  16.6 ms · 220 draw calls · 850,000 triangles · pixel ratio 2.0

   The frame report uses this to name every recorded frame that is over a
   ceiling, and to say which ceiling. A field the file did not record is never
   counted as over or under; it is reported as not recorded. */

export const CEILINGS = {
  phone: { label: "phone", frameMs: 16.6, calls: 85, triangles: 180000, pixelRatio: 1.5 },
  desktop: { label: "desktop", frameMs: 16.6, calls: 220, triangles: 850000, pixelRatio: 2.0 },
};

export const TIERS = ["phone", "desktop"];

function num(v) {
  return typeof v === "number" && isFinite(v) ? v : null;
}

export function overBudget(frame, tier = "phone") {
  const ceiling = CEILINGS[tier] || CEILINGS.phone;
  const meta = (frame && frame.meta) || {};
  const calls = num(meta.drawCalls);
  const tris = num(meta.triangles);
  const fps = num(meta.fps);
  const ms = fps && fps > 0 ? 1000 / fps : null;
  const over = [];
  if (calls !== null && calls > ceiling.calls) over.push({ field: "draw calls", value: calls, ceiling: ceiling.calls });
  if (tris !== null && tris > ceiling.triangles) over.push({ field: "triangles", value: tris, ceiling: ceiling.triangles });
  if (ms !== null && ms > ceiling.frameMs) over.push({ field: "frame time", value: ms, ceiling: ceiling.frameMs });
  return { tier: ceiling.label, over, measured: calls !== null || tris !== null || ms !== null };
}

export function budgetSummary(parsed) {
  const frames = (parsed && parsed.frames) || [];
  const out = { tiers: {}, frames: frames.length, named: [] };
  for (const id of TIERS) {
    const over = [];
    let measured = 0;
    for (const frame of frames) {
      const check = overBudget(frame, id);
      if (check.measured) measured++;
      if (check.over.length) {
        over.push({
          index: frame.index,
          leg: (frame.meta && frame.meta.leg) || "",
          fields: check.over.map((o) => o.field),
          worst: check.over.reduce((a, b) => (b.value / b.ceiling > a.value / a.ceiling ? b : a)),
        });
      }
    }
    out.tiers[id] = { ceiling: CEILINGS[id], measured, frames: frames.length, over: over.length };
    out.named.push({ tier: id, over });
  }
  return out;
}

export function describeBudget(frames, tier = "phone") {
  const ceiling = CEILINGS[tier] || CEILINGS.phone;
  const over = frames.filter((f) => overBudget(f, tier).over.length);
  if (!frames.length) return "not recorded";
  if (!over.length) return "every frame inside the " + ceiling.label + " ceiling";
  const worst = over.reduce((a, b) => {
    const av = num(b.meta && b.meta.drawCalls) || 0;
    const bv = num(a.meta && a.meta.drawCalls) || 0;
    return av > bv ? b : a;
  });
  return over.length + " of " + frames.length + " frames over the " + ceiling.label + " ceiling, worst frame " + worst.index;
}
