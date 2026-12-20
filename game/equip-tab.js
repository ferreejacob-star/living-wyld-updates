import{EQUIP_SLOTS as z}from"./equipment.js?v=508";const b={hood:'<path d="M6 14a6 6 0 0 1 12 0v3H6z" fill="#7a5a3a"/><path d="M5 17h14v2H5z" fill="#4a3524"/>',helm:'<path d="M6 13a6 6 0 0 1 12 0v4H6z" fill="#9aa0a6"/><path d="M8 15h8v2H8z" fill="#3a2f26"/>',crown:'<path d="M5 17l2-7 3 4 2-6 2 6 3-4 2 7z" fill="#c9a24a"/><circle cx="12" cy="9" r="1.4" fill="#6f8a3c"/>',boot:'<path d="M9 5h4v8l4 3v2H9z" fill="#6b4a30"/><path d="M9 16h8v2H9z" fill="#3a2a1c"/>',greave:'<path d="M9 4h4v9l4 3v2H9z" fill="#8a8f96"/><path d="M9 12h4v2H9z" fill="#4a3524"/>',shortblade:'<path d="M11 4h2v9h-2z" fill="#b9c0c8"/><path d="M8 13h8v2H8z" fill="#8a6a44"/><path d="M11 15h2v4h-2z" fill="#5a3a24"/>',longblade:'<path d="M11 2h2v12h-2z" fill="#c9a86a"/><path d="M7 14h10v2H7z" fill="#8a6a44"/><path d="M11 16h2v4h-2z" fill="#5a3a24"/>',hook:'<path d="M11 4h2v8h-2z" fill="#8a8f96"/><path d="M11 12a4 4 0 1 0 4 4h-2a2 2 0 1 1-2-2z" fill="#8a8f96"/>',sword:'<path d="M11 3h2v11h-2z" fill="#b08a52"/><path d="M8 14h8v2H8z" fill="#8a6a44"/>',axe:'<path d="M11 3h2v14h-2z" fill="#8a6a44"/><path d="M13 5h5l-2 5h-3z" fill="#d08a3c"/>',coat:'<path d="M8 5h8l2 12H6z" fill="#6b5540"/><path d="M12 5v12" stroke="#3a2a1c" stroke-width="1"/>',charm:'<path d="M12 6l3 4-3 4-3-4z" fill="#ffb066"/>'},g=i=>{const d=i&&i.icon||(i&&i.slot==="body"?"coat":i&&i.slot==="trinket"?"charm":"sword");return`<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" style="flex:0 0 20px">${b[d]||b.sword}</svg>`},M=`
#equipBtn{position:fixed;right:14px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:60;
  width:52px;height:52px;border-radius:14px;border:1px solid rgba(232,196,140,.45);
  background:linear-gradient(180deg,rgba(58,42,30,.92),rgba(34,24,18,.94));color:#f0d9b0;
  font:600 20px/1 system-ui,sans-serif;display:flex;align-items:center;justify-content:center;
  box-shadow:0 6px 18px rgba(0,0,0,.45);touch-action:manipulation}
#equipBtn:active{transform:scale(.96)}
#equipPanel{position:fixed;right:14px;bottom:calc(76px + env(safe-area-inset-bottom,0px));z-index:61;
  width:min(340px,calc(100vw - 28px));max-height:min(62vh,420px);overflow:auto;display:none;
  border-radius:16px;border:1px solid rgba(232,196,140,.35);
  background:linear-gradient(180deg,rgba(40,29,21,.97),rgba(26,19,15,.98));color:#f2e2c6;
  font:500 13px/1.35 system-ui,sans-serif;box-shadow:0 14px 34px rgba(0,0,0,.55);
  padding:10px 12px 12px;touch-action:pan-y}
#equipPanel.open{display:block}
#equipPanel h4{margin:2px 0 8px;font:700 12px/1 system-ui,sans-serif;letter-spacing:.14em;
  text-transform:uppercase;color:#e8c48c}
#equipPanel .slot{display:flex;align-items:center;gap:8px;padding:6px 0;border-top:1px solid rgba(232,196,140,.14)}
#equipPanel .slot b{width:62px;font-weight:600;color:#c9a97a;font-size:11px;letter-spacing:.06em;text-transform:uppercase}
#equipPanel .slot span{flex:1;color:#f2e2c6}
#equipPanel .slot i{color:#8d7a63;font-style:normal;font-size:11px}
#equipPanel .bag{margin-top:10px}
#equipPanel .bag button{display:flex;align-items:center;gap:8px;width:100%;text-align:left;margin:4px 0;padding:7px 9px;border-radius:10px;
  border:1px solid rgba(232,196,140,.28);background:rgba(70,50,34,.55);color:#f2e2c6;font:500 12px/1.2 system-ui,sans-serif}
#equipPanel .bag button:active{background:rgba(96,68,44,.75)}
#equipPanel .empty{color:#8d7a63;font-size:11px}
`;function w({getSave:i,onEquip:d,onUnequip:x,byId:u,bagOf:m}){let f=!1,l=null,a=null,r=!1;function v(){if(f)return;f=!0;const n=document.createElement("style");n.textContent=M,document.head.appendChild(n),l=document.createElement("button"),l.id="equipBtn",l.type="button",l.setAttribute("aria-label","Equipment"),l.textContent="\u2694",document.body.appendChild(l),a=document.createElement("div"),a.id="equipPanel",a.setAttribute("role","dialog"),a.setAttribute("aria-label","Equipment"),document.body.appendChild(a),l.addEventListener("click",()=>c());let o=null;a.addEventListener("touchstart",p=>{o=p.touches[0].clientY},{passive:!0}),a.addEventListener("touchend",p=>{if(o==null)return;const h=p.changedTouches[0].clientY-o;o=null,h>40&&c(!1)},{passive:!0})}function s(){const n=i(),o=t=>{if(!n||!n.gear)return null;for(const e of Object.keys(n.gear))if(n.gear[e]===t)return u(e);return null},p=z.map(t=>{const e=t.gear?o(t.gear):null,y=e?e.n:t.gear?"nothing worn":"no slot yet";return`<div class="slot">${e?g(e):'<span style="width:20px"></span>'}<b>${t.label}</b><span>${y}</span>${e?`<i>T${e.tier||0}</i>`:""}</div>`}).join(""),h=(m()||[]).map(t=>{const e=u(t.id);return!e||e.kind!=="gear"?"":`<button data-equip="${e.id}">${g(e)} ${e.n} \xB7 ${e.slot}${e.tier?" \xB7 T"+e.tier:""}</button>`}).join("");a.innerHTML=`<h4>Equipment</h4>${p}<div class="bag">${h||'<div class="empty">The bag holds no gear. Smiths in the city sell the first pieces.</div>'}</div>`,a.querySelectorAll("[data-equip]").forEach(t=>{t.addEventListener("click",()=>{d(t.dataset.equip),s()})})}function c(n){v(),r=n==null?!r:!!n,a.classList.toggle("open",r),r&&s()}return{toggle:c,render:s,isOpen:()=>r,button:()=>l}}export{w as createEquipTab};
