/* Build 510 — the three places in the world, one shared runner behind them.

   game.js imports this one file. It pulls in the runner and the three systems,
   and it calls each boot once the game exists: the game builds its bridge late,
   so the boot waits for `window.__wyld.w510` and gives up quietly after 90 s.

   The modules never throw into the game loop. A missing bridge means a refusal,
   not a broken page. Nothing here draws a picture of its own: the ranch props,
   the colosseum bowl and the dungeon doors are built from simple geometry.
*/

import "./arena-510.js?v=508";
import * as training from "./training-510.js?v=508";
import * as colosseum from "./colosseum-510.js?v=508";
import * as dungeon from "./dungeon-510.js?v=508";

const parts = { training, colosseum, dungeon };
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
  for (const [name, mod] of Object.entries(parts)) {
    try {
      out[name] = mod && typeof mod.boot === "function" ? !!mod.boot() : false;
    } catch (e) {
      out[name] = false;
      try {
        console.warn("[510] " + name + " did not start", e && e.message);
      } catch {}
    }
  }
  try {
    window.__W510 = { ...out, arena: !!window.__A510 };
  } catch {}
  return true;
}

if (!boot()) {
  const iv = setInterval(() => {
    tries++;
    if (boot() || tries > 72) clearInterval(iv);
  }, 1250);
  try {
    window.addEventListener("load", () => setTimeout(boot, 600));
  } catch {}
}

export { boot, parts };
export default { boot, parts };
