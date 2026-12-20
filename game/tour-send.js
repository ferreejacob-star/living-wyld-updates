/* Build 442 — the one button that hands the walk over from a phone.

   Jacob cannot open a terminal. So the tour finishes a leg, keeps its file, and
   this puts every finished leg behind one button:

     SEND THE WALK

   One tap offers all the files to the phone's own share sheet (WhatsApp, mail,
   AirDrop, Files). If the browser will not share files, the same tap downloads
   one file per leg, and the line on screen says which path was used.

   It owns no recorder and no loop: it only takes the bytes the tour already
   made. */

export const BUTTON_TEXT = "SEND THE WALK";
export const MODES = { share: "shared with your phone", download: "saved to your downloads", none: "nothing to send yet" };

const legs = [];

export function reset() {
  legs.length = 0;
  paint();
}

/* the tour calls this when a leg ends */
export function addLeg(leg, name, bytes, extra) {
  if (!bytes || !bytes.length) return false;
  legs.push({ leg, name, bytes, at: Date.now(), tier: (extra && extra.tier) || "", stops: (extra && extra.stops) || 0 });
  paint();
  return true;
}

export function list() {
  return legs.map((l) => ({ leg: l.leg, name: l.name, bytes: l.bytes.length, tier: l.tier, stops: l.stops }));
}

export function totalBytes() {
  let n = 0;
  for (const l of legs) n += l.bytes.length;
  return n;
}

/* a File for each leg, which is what the share sheet wants */
export function files() {
  const out = [];
  for (const l of legs) {
    try {
      out.push(new File([l.bytes], l.name, { type: "application/octet-stream", lastModified: l.at }));
    } catch {
      /* very old browsers have no File constructor; a Blob still downloads */
      try {
        out.push(new Blob([l.bytes], { type: "application/octet-stream" }));
      } catch {}
    }
  }
  return out;
}

function el(id) {
  try {
    return document.getElementById(id);
  } catch {
    return null;
  }
}

function say(text, ok) {
  const line = el("tourSendLine");
  if (line) {
    line.textContent = text;
    line.style.color = ok === false ? "#ffb0a0" : "#ffe6b8";
  }
  try {
    window.__WYLD_TOUR_SEND_STATE = text;
  } catch {}
}

function paint() {
  const b = el("tourSendBtn");
  if (!b) return;
  const n = legs.length;
  b.textContent = n ? BUTTON_TEXT + " · " + n : "THE WALK IS NOT FINISHED";
  b.disabled = n === 0;
  b.style.opacity = n ? "1" : ".55";
}

function mount() {
  if (typeof document === "undefined" || el("tourSendBtn")) return;
  const box = document.createElement("div");
  box.id = "tourSendBox";
  box.setAttribute(
    "style",
    [
      "position:fixed",
      "left:50%",
      "transform:translateX(-50%)",
      "bottom:calc(14px + env(safe-area-inset-bottom, 0px))",
      "z-index:10070",
      "display:flex",
      "flex-direction:column",
      "align-items:center",
      "gap:6px",
      "pointer-events:none",
    ].join(";"),
  );
  const b = document.createElement("button");
  b.id = "tourSendBtn";
  b.type = "button";
  b.setAttribute(
    "style",
    [
      "pointer-events:auto",
      "padding:12px 20px",
      "border-radius:999px",
      "border:1px solid #ffcf8a",
      "background:rgba(28,16,8,.94)",
      "color:#ffe7bf",
      "font:700 14px/1 ui-sans-serif,system-ui,sans-serif",
      "letter-spacing:1.4px",
      "box-shadow:0 6px 18px rgba(0,0,0,.45)",
    ].join(";"),
  );
  b.textContent = BUTTON_TEXT;
  b.onclick = () => send();
  const line = document.createElement("div");
  line.id = "tourSendLine";
  line.setAttribute(
    "style",
    "pointer-events:none;max-width:88vw;text-align:center;font:600 11px/1.4 ui-monospace,monospace;color:#ffe6b8;text-shadow:0 1px 2px rgba(0,0,0,.8)",
  );
  box.appendChild(b);
  box.appendChild(line);
  try {
    document.body.appendChild(box);
  } catch {}
  paint();
}

/* the one tap */
export async function send() {
  if (!legs.length) {
    say(MODES.none, false);
    return { mode: "none", files: 0 };
  }
  const fs = files();
  const payload = { files: fs, title: "Living Wyld walk", text: legs.length + " leg(s) of the walk" };
  try {
    if (fs.length && navigator && navigator.canShare && navigator.canShare(payload) && navigator.share) {
      try {
        await navigator.share(payload);
        say(MODES.share + " · " + legs.length + " file(s)", true);
        return { mode: "share", files: fs.length };
      } catch (e) {
        /* the player closed the sheet, or the phone refused it: fall through */
        if (e && e.name === "AbortError") {
          say("the share sheet was closed", false);
          return { mode: "abort", files: fs.length };
        }
      }
    }
  } catch {}
  /* the fallback Jacob agreed to: one download per leg */
  let n = 0;
  for (const l of legs) {
    try {
      const blob = new Blob([l.bytes], { type: "application/octet-stream" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = l.name;
      a.rel = "noopener";
      a.style.position = "fixed";
      a.style.left = "-9999px";
      document.body.appendChild(a);
      a.click();
      n++;
      setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
      }, 20000);
    } catch {}
  }
  say(MODES.download + " · " + n + " file(s)", n > 0);
  return { mode: "download", files: n };
}

export function boot() {
  if (typeof window === "undefined") return false;
  mount();
  paint();
  try {
    window.__WYLD_TOUR_SEND = { add: addLeg, send, list, reset, total: totalBytes, state: () => window.__WYLD_TOUR_SEND_STATE || "" };
  } catch {}
  return true;
}

if (typeof window !== "undefined") boot();

export default { addLeg, send, list, reset, totalBytes, files, boot, BUTTON_TEXT };
