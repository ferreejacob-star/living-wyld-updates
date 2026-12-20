/* build 562: the three interaction points on their own buttons.
   Each label names the thing, each press calls the game's own action:
     Talk to the innkeep  → __TAVERN549.talk()            (the room's own NPC line)
     Take <starter>       → __WYLD_HATCH.take(species)     (the opening's own hatch)
     Cast                 → __wyld.strike446()             (the fishing module's own cast)
   ?points562=0 switches it off. */
const S = { labels: {}, presses: [] };
const starts = () => { try { return window.__WYLD_HATCH || null; } catch { return null; } };
const nameOf = (id) => { try { const k = window.__wyld && window.__wyld.KIN && window.__wyld.KIN[id]; return (k && (k.n || k.name)) || id; } catch { return id; } };

function boot() {
  try { if (new URLSearchParams(location.search).get("points562") === "0") return; } catch {}
  const mk = (id, css) => {
    const b = document.createElement("button");
    b.id = id; b.type = "button";
    b.style.cssText = "position:fixed;left:calc(10px + env(safe-area-inset-left,0px));" + css +
      "z-index:62;min-width:120px;height:48px;padding:0 12px;border-radius:12px;border:1px solid #ffcf8a66;background:rgba(24,18,12,.86);color:#ffe6bb;font:600 12px/1.1 system-ui,sans-serif;display:none;-webkit-tap-highlight-color:transparent;touch-action:manipulation";
    document.body.appendChild(b);
    return b;
  };
  const talk = mk("talk562", "bottom:calc(214px + env(safe-area-inset-bottom,0px));");
  const egg  = mk("egg562",  "bottom:calc(160px + env(safe-area-inset-bottom,0px));");
  const cast = mk("cast562", "bottom:calc(106px + env(safe-area-inset-bottom,0px));");

  const record = (kind, label, ok, detail) => {
    const rec = { kind, label, ok, detail, at: Date.now() };
    S.presses.push(rec); S.last = rec;
    try { console.info("[POINT562] " + kind + " " + JSON.stringify(rec)); } catch {}
    return rec;
  };

  talk.addEventListener("click", () => {
    const t = window.__TAVERN549;
    if (!t || typeof t.talk !== "function") return record("innkeep", talk.textContent, false, "no talk action on __TAVERN549");
    const s = t.talk();
    record("innkeep", talk.textContent, !!s, s);
  });
  egg.addEventListener("click", () => {
    const H = starts();
    if (!H || typeof H.take !== "function") return record("egg", egg.textContent, false, "no __WYLD_HATCH.take");
    const ids = typeof H.species === "function" ? H.species() : H.species;
    const id = (Array.isArray(ids) && ids[0]) || S.species;
    const before = { starters: Array.isArray(ids) ? ids.slice(0, 6).map(nameOf) : String(ids) };
    const r = H.take(id);
    record("egg", egg.textContent, true, { starter: id, name: nameOf(id), before, returned: r === undefined ? "undefined" : String(r), speciesAfter: H.species });
  });
  cast.addEventListener("click", () => {
    const w = window.__wyld || {};
    if (typeof w.strike446 !== "function") return record("pond", cast.textContent, false, "no __wyld.strike446");
    let spotBefore = null, after = null;
    try { const f = w.fish446; spotBefore = f && typeof f === "object" ? JSON.stringify(f).slice(0, 140) : typeof f; } catch (e) { spotBefore = "read error " + (e && e.message); }
    let r, err = null, started = null;
    try {
      const phase = w.fish446 ? (w.fish446() || {}).phase : null;
      if ((phase === null || phase === undefined) && typeof window.__CAST564 === "function") {
        started = "cast";            /* no cast running: start one with the game's own call */
        r = window.__CAST564();
      } else { started = "strike"; r = w.strike446(); }
    } catch (e) { err = "throw " + (e && e.message); }
    try { const f = w.fish446; after = f && typeof f === "object" ? JSON.stringify(f).slice(0, 180) : typeof f; } catch (e) { after = "read error " + (e && e.message); }
    record("pond", cast.textContent, !err, { spotBefore, started, returned: r === undefined ? "undefined" : String(r), err, after });
  });

  const watch = () => {
    const t = window.__TAVERN549, H = starts(), w = window.__wyld || {};
    const inside = !!(t && t.inside);
    talk.style.display = inside ? "block" : "none";
    talk.textContent = inside && t.innkeepName ? "Talk to " + t.innkeepName.split(" ")[0] : "Talk to the innkeep";
    S.labels.innkeep = talk.textContent;
    if (H && typeof H.take === "function") {
      const ids = typeof H.species === "function" ? H.species() : H.species;
      const id = (Array.isArray(ids) && ids[0]) || S.species;
      S.species = id; S.starters = Array.isArray(ids) ? ids.slice(0, 6) : null;
      egg.textContent = "Take " + nameOf(id);
      egg.style.display = "block";
    } else egg.style.display = "none";
    S.labels.egg = egg.textContent;
    if (typeof w.strike446 === "function") { cast.textContent = "Cast"; cast.style.display = "block"; }
    else cast.style.display = "none";
    S.labels.pond = cast.textContent;
  };
  setInterval(watch, 400); watch();
  S.buttons = { talk, egg, cast };
  window.__POINTS562 = S;
}
boot();
export default { S };
