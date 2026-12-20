const k="THE CALLING";function C(n){const s=n.mods||{},o=(s.damage||1)>=1.08,x=(s.guard||1)>=1.15||(s.hp||1)>=1.08,h=(s.spd||1)>=1.05,c=(s.mp||1)>=1.05,t=[];o&&t.push("hits harder than most"),x&&t.push("takes a hit better than most"),h&&t.push("moves faster than most"),c&&t.push("has more to spend on its skills"),t.length||t.push("is even across the board");const r=String(n.kit&&n.kit.item||"a blade"),l=(n.skills||[]).map(b=>b.n).slice(0,2).join(" and ");return"Fights with "+r+". It "+t.join(", ")+"."+(l?" Its own two moves are "+l+".":"")}function P(){return`
#callingScreen { position: fixed; inset: 0; z-index: 9500; display: flex;
  flex-direction: column; justify-content: flex-end; overflow: hidden;
  background: #0b0710; color: #f8ecd8; font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
  touch-action: pan-y; -webkit-tap-highlight-color: transparent; }
#callingScreen .csArt { position: absolute; inset: 0; width: 100%; height: 100%;
  object-fit: cover; object-position: 62% 42%; transform: scale(1.04);
  filter: saturate(1.05) contrast(1.02); }
#callingScreen .csScrim { position: absolute; inset: 0; pointer-events: none;
  background:
    linear-gradient(180deg, rgba(8,5,12,.30) 0%, rgba(8,5,12,.62) 46%, rgba(8,5,12,.94) 100%),
    radial-gradient(120% 90% at 18% 78%, var(--cs-col, #ffb06622) 0%, transparent 62%); }
#callingScreen .csTop { position: absolute; top: calc(10px + env(safe-area-inset-top, 0px));
  left: calc(20px + env(safe-area-inset-left, 0px)); letter-spacing: 4px;
  font-size: 10px; color: #ffd9a8cc; }
/* [BUILD 420] the words are capped to the screen and scroll inside their own
   box, so a short phone never loses the take button below the fold. */
#callingScreen .csBody { position: relative; padding: 0 calc(26px + env(safe-area-inset-right, 0px))
  calc(20px + env(safe-area-inset-bottom, 0px)) calc(22px + env(safe-area-inset-left, 0px));
  display: flex; flex-direction: column; gap: 8px; max-width: min(760px, 78vw);
  max-height: calc(100% - 34px); overflow-y: auto; overscroll-behavior: contain;
  -webkit-overflow-scrolling: touch; }
#callingScreen .csName { font-size: clamp(23px, 5.4vh, 54px); line-height: .98; margin: 0;
  letter-spacing: .5px; text-shadow: 0 4px 26px #000c; }
#callingScreen .csName em { font-style: normal; color: var(--cs-col, #ffcf7a); }
#callingScreen .csChips { display: flex; gap: 6px; flex-wrap: wrap; }
#callingScreen .csChip { font-size: 9.5px; letter-spacing: 1.6px; padding: 4px 9px;
  border-radius: 999px; border: 1px solid #ffffff33; background: #00000059; color: #ffe9cf; }
#callingScreen .csDesc { margin: 2px 0 0; font-size: clamp(11px, 1.7vh, 13.5px); line-height: 1.55;
  color: #f0e2cd; max-width: 62ch; text-shadow: 0 2px 12px #000b; }
#callingScreen .csLead { margin: 0; font-size: clamp(10px, 1.5vh, 12px); line-height: 1.45; color: #cdbdd8;
  max-width: 62ch; }
#callingScreen .csPlay { font-size: clamp(10.5px, 1.6vh, 12.5px); line-height: 1.5; color: #ffd9a8; }
#callingScreen .csRow { display: flex; align-items: center; gap: 10px; margin-top: 6px; }
#callingScreen .csArrow { width: 44px; height: 44px; border-radius: 50%; flex: none;
  border: 1px solid #ffffff2e; background: #140d20b3; color: #ffe9cf; font-size: 17px; }
#callingScreen .csTake { flex: 1; min-height: 48px; border-radius: 14px; border: 1px solid #ffcf7acc;
  background: linear-gradient(180deg, #b4603a, #6a2a18); color: #fff3e2; letter-spacing: 2px;
  font-size: 13px; font-weight: 700; text-transform: uppercase; }
#callingScreen .csDots { display: flex; gap: 5px; justify-content: center; margin-top: 2px; }
#callingScreen .csDots i { width: 6px; height: 6px; border-radius: 50%; background: #ffffff33; }
#callingScreen .csDots i.on { background: #ffcf7a; }
#callingScreen .csPeek { position: absolute; right: calc(6px + env(safe-area-inset-right, 0px));
  top: 50%; transform: translateY(-50%) rotate(180deg); writing-mode: vertical-rl;
  font-size: 11px; letter-spacing: 3px; color: #ffffff59; pointer-events: none; }
/* [BUILD 380] the paintings are 880 x 1138, portrait. In a landscape phone a
   full-bleed cover crop threw away two thirds of the figure, so on a wide screen
   the painting takes the right 58% of the frame at its own ratio and the words
   sit on the left. In portrait it stays full-bleed behind the text. */
@media (min-aspect-ratio: 5/4) {
  #callingScreen .csArt { left: 38%; width: 62%; object-position: 50% 34%; }
  #callingScreen .csScrim { background:
    linear-gradient(90deg, rgba(8,5,12,.96) 0%, rgba(8,5,12,.90) 34%, rgba(8,5,12,.32) 58%, rgba(8,5,12,.10) 100%),
    radial-gradient(90% 90% at 78% 60%, var(--cs-col, #ffb06633) 0%, transparent 70%); }
  #callingScreen .csBody { max-width: 44vw; }
  #callingScreen .csPeek { color: #ffffff73; }
}
@media (max-height: 460px) {
  #callingScreen .csBody { gap: 5px; max-width: 84vw; }
  #callingScreen .csDesc { -webkit-line-clamp: 3; display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }
  #callingScreen .csArrow { width: 38px; height: 38px; }
  #callingScreen .csTake { min-height: 42px; }
}`}function q({classes:n,artFor:s,getPick:o,onPick:x,onTake:h,doc:c=document}={}){if(!Array.isArray(n)||!n.length)throw new Error("createCallingScreen needs classes");const t=c.createElement("div");t.id="callingScreen",t.setAttribute("role","dialog"),t.setAttribute("aria-label","The calling");const r=c.createElement("style");r.id="callingScreenStyle",r.textContent=P(),t.innerHTML=`
    <img class="csArt" alt="" />
    <div class="csScrim"></div>
    <div class="csTop"></div>
    <div class="csPeek"></div>
    <div class="csBody">
      <h2 class="csName"></h2>
      <div class="csChips"></div>
      <p class="csLead">Every calling leans one way. The word under its name says how.</p>
      <p class="csDesc"></p>
      <div class="csPlay"></div>
      <div class="csRow">
        <button class="csArrow csPrev" aria-label="Previous calling">&#8592;</button>
        <button class="csTake"></button>
        <button class="csArrow csNext" aria-label="Next calling">&#8594;</button>
      </div>
      <div class="csDots"></div>
    </div>`;const l=t.querySelector(".csArt"),b=t.querySelector(".csName"),E=t.querySelector(".csChips"),A=t.querySelector(".csDesc"),N=t.querySelector(".csPlay"),L=t.querySelector(".csTop"),I=t.querySelector(".csPeek"),S=t.querySelector(".csTake"),v=t.querySelector(".csDots");let i=Math.max(0,n.findIndex(e=>e.id===(o&&o())));i<0&&(i=0);let p=!1,u="";const w=e=>"#"+Number(e.colour||16764794).toString(16).padStart(6,"0"),T={pow:"HITS HARD",foc:"AIM",spd:"FAST",int:"SKILLS",end:"TAKES HITS",mcPow:"THE KIN"},R={pow:"STRIKER",foc:"MARKSMAN",spd:"SKIRMISHER",int:"CASTER",end:"GUARDIAN",mcPow:"TAMER"};function m(){const e=n[i];if(!e)return;t.style.setProperty("--cs-col",w(e)),t.querySelector(".csScrim").style.setProperty("--cs-col",w(e)+"55");const a=s?s(e.id):"";a&&a!==u&&(u=a,l.setAttribute("src",a)),b.innerHTML=(e.sigil?e.sigil+" ":"")+"<em>"+e.n+"</em>";const g=String(e.kit&&e.kit.item||"a blade").replace(/^(a|an|the)\s+/i,"").toUpperCase();E.innerHTML='<span class="csChip">'+g+'</span><span class="csChip">'+(R[e.stat]||"KEEPER")+'</span><span class="csChip">'+(T[e.stat]||"POWER")+"</span>",A.textContent=e.desc||e.line||"",N.textContent=C(e),L.textContent=k+" \xB7 "+(i+1)+" / "+n.length;const y=n[(i+1)%n.length];I.textContent=y&&y.id!==e.id?y.n:"",S.textContent="Take up the calling",S.setAttribute("data-class",e.id),v.innerHTML=n.map((M,D)=>"<i"+(D===i?' class="on"':"")+"></i>").join(""),x&&x(e.id)}const d=e=>{i=(i+e+n.length)%n.length,m()};t.querySelector(".csPrev").onclick=()=>d(-1),t.querySelector(".csNext").onclick=()=>d(1),S.onclick=()=>{h&&h(n[i].id)},v.onclick=e=>{const a=[...v.children].indexOf(e.target);a>=0&&(i=a,m())};let f=null;return t.addEventListener("pointerdown",e=>{f={x:e.clientX,y:e.clientY}}),t.addEventListener("pointerup",e=>{if(!f)return;const a=e.clientX-f.x,g=e.clientY-f.y;f=null,Math.abs(a)>44&&Math.abs(a)>Math.abs(g)&&d(a<0?1:-1)}),{root:t,open(){p||(p=!0,r.parentNode||c.head.appendChild(r),c.body.appendChild(t),c.documentElement.classList.add("callingOn"),c.body.classList.add("callingOn"),i=Math.max(0,n.findIndex(e=>e.id===(o&&o()))),i<0&&(i=0),m())},close(){p&&(p=!1,c.documentElement.classList.remove("callingOn"),c.body.classList.remove("callingOn"),t.parentNode&&t.parentNode.removeChild(t),r.parentNode&&r.parentNode.removeChild(r),l.removeAttribute("src"),u="")},next:()=>d(1),prev:()=>d(-1),pick:e=>{const a=n.findIndex(g=>g.id===e);a>=0&&(i=a,m())},state:()=>({open:p,index:i,id:n[i]&&n[i].id,loadedSrc:u,count:n.length})}}var O={createCallingScreen:q,playLine:C,CALLING_KICKER:k};export{k as CALLING_KICKER,q as createCallingScreen,O as default,C as playLine};
