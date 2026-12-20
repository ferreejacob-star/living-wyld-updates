/* Build 511 — the colosseum inside the town, the thumb controls, the two menus,
   and the guild.

   game.js imports this one file at boot. It waits for the game's bridge, then
   starts the HUD pass and the guild. The colosseum move is in colosseum-510.js:
   its `center()` reads the town's own prop group now, so the whole building,
   the ring, the crowd, the caller and the crest stand on a town lot.

   Nothing here throws into the game loop: a missing bridge is a refusal.
*/

import * as hud from "./hud-511.js?v=508";
import * as guild from "./guild-511.js?v=508";

let booted = false;
let tries = 0;

function boot() {
  if (booted) return true;
  try {
    if (!window.__wyld || !window.__wyld.w510) return false;
  } catch {
    return false;
  }
  booted = true;
  const out = {};
  for (const [name, mod] of Object.entries({ hud, guild })) {
    try {
      out[name] = mod && typeof mod.boot === "function" ? !!mod.boot() : false;
    } catch (e) {
      out[name] = false;
      try {
        console.warn("[511] " + name + " did not start", e && e.message);
      } catch {}
    }
  }
  try {
    window.__W511 = out;
  } catch {}
  return true;
}

if (!boot()) {
  const iv = setInterval(() => {
    tries++;
    if (boot() || tries > 72) clearInterval(iv);
  }, 1250);
}
export { boot };
export default { boot };
