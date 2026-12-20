import*as o from"three";const p={hungry:{label:"Hungry",border:"#ff9e00",bg:"rgba(43,29,14,0.94)"},happy:{label:"Happy",border:"#00f5d4",bg:"rgba(13,43,38,0.94)"},sleepy:{label:"Sleepy",border:"#9d4edd",bg:"rgba(22,27,51,0.94)"},sick:{label:"Sick",border:"#f72585",bg:"rgba(43,18,36,0.94)"},mad:{label:"Mad",border:"#ff4d4d",bg:"rgba(51,17,17,0.94)"}},h=`
.wyld-kin-wrap { position: fixed; top: 12px; left: 12px; width: clamp(190px, 21vw, 238px);
  z-index: 25; pointer-events: none; font-family: system-ui, -apple-system, sans-serif;
  color: #f1faee; user-select: none; }
.wyld-hp-card { background: rgba(11,19,28,0.78); border: 1.5px solid rgba(0,245,212,0.55);
  border-radius: 8px; padding: 6px 9px; backdrop-filter: blur(4px); pointer-events: auto;
  box-shadow: 0 2px 10px rgba(0,0,0,0.4); }
.wyld-hp-top { display: flex; justify-content: space-between; align-items: baseline;
  font-size: clamp(11px, 1.3vw, 13px); font-weight: 700; margin-bottom: 4px; }
.wyld-kin-rank { font-size: clamp(9px, 1.05vw, 11px); color: #ffd166; text-transform: uppercase;
  letter-spacing: 0.4px; }
.wyld-hp-bar-bg { width: 100%; height: 7px; background: rgba(255,255,255,0.14); border-radius: 4px;
  overflow: hidden; }
.wyld-hp-bar-fill { height: 100%; width: 100%; background: linear-gradient(90deg,#00b4d8,#00f5d4);
  transition: width 0.18s ease-out, background 0.2s; }
.wyld-hp-bar-fill.low { background: linear-gradient(90deg,#d62828,#f77f00); }
.wyld-status-toggle { margin-top: 4px; display: inline-flex; align-items: center; gap: 4px;
  background: rgba(11,19,28,0.82); border: 1px solid rgba(0,245,212,0.45); border-radius: 6px;
  padding: 2px 8px; font-size: clamp(9px, 1.1vw, 11px); font-weight: 700; letter-spacing: 0.5px;
  color: #80ffdb; cursor: pointer; pointer-events: auto; }
.wyld-status-toggle:hover { background: rgba(0,245,212,0.16); border-color: #00f5d4; }
.wyld-status-drawer { margin-top: 5px; background: rgba(10,17,26,0.90);
  border: 1.5px solid rgba(255,209,102,0.5); border-radius: 8px; padding: 8px 10px;
  backdrop-filter: blur(6px); pointer-events: auto; display: none;
  box-shadow: 0 6px 18px rgba(0,0,0,0.55); }
.wyld-status-drawer.open { display: block; }
.wyld-stat-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 10px;
  font-size: clamp(10px, 1.2vw, 12px); margin-bottom: 7px; }
.wyld-stat-row { display: flex; justify-content: space-between; border-bottom: 1px solid rgba(255,255,255,0.08);
  padding-bottom: 2px; }
.wyld-stat-lbl { color: #94a3b8; }
.wyld-stat-val { font-weight: 700; color: #f8fafc; }
.wyld-care-actions { display: flex; gap: 5px; margin-top: 6px; }
.wyld-care-btn { flex: 1; background: rgba(0,245,212,0.12); border: 1px solid rgba(0,245,212,0.45);
  border-radius: 5px; color: #e0fbfc; font-size: clamp(9px, 1.05vw, 11px); font-weight: 700;
  padding: 4px 2px; cursor: pointer; text-align: center; }
.wyld-care-btn:active { transform: scale(0.95); }
`;class c{constructor(e,s,t={},i={}){this.scene=e,this.camera=s,this.handlers=t,this.lowHpPercent=i.lowHpPercent??30,this.isExpanded=!1,this.activeEmote=null,this.emoteTimer=0,this.emoteDuration=3.5,this._emoteHeight=0,this._last={name:"",rank:"",width:"",low:null},this._injectStyles(),this._buildPanel(),this._buildEmoteSprite()}_injectStyles(){if(document.getElementById("wyld-companion-hud-css"))return;const e=document.createElement("style");e.id="wyld-companion-hud-css",e.textContent=h,document.head.appendChild(e)}_buildPanel(){this.root=document.createElement("div"),this.root.className="wyld-kin-wrap",this.root.innerHTML=`
      <div class="wyld-hp-card">
        <div class="wyld-hp-top">
          <span id="wyld-kin-name">Wylder</span>
          <span class="wyld-kin-rank" id="wyld-kin-rank">FLEDGLING</span>
        </div>
        <div class="wyld-hp-bar-bg"><div class="wyld-hp-bar-fill" id="wyld-kin-hp-fill"></div></div>
      </div>
      <button class="wyld-status-toggle" id="wyld-status-btn" aria-expanded="false" aria-controls="wyld-status-drawer">
        <span id="wyld-toggle-arrow">\u25BE</span> STATUS
      </button>
      <div class="wyld-status-drawer" id="wyld-status-drawer" role="region" aria-label="Companion status">
        <div class="wyld-stat-grid">
          <div class="wyld-stat-row"><span class="wyld-stat-lbl">HP</span><span class="wyld-stat-val" id="st-hp">120/120</span></div>
          <div class="wyld-stat-row"><span class="wyld-stat-lbl">MOOD</span><span class="wyld-stat-val" id="st-mood">Happy</span></div>
          <div class="wyld-stat-row"><span class="wyld-stat-lbl">AGE</span><span class="wyld-stat-val" id="st-age">0.0 / 18d</span></div>
          <div class="wyld-stat-row"><span class="wyld-stat-lbl">BOND</span><span class="wyld-stat-val" id="st-bond">10%</span></div>
          <div class="wyld-stat-row"><span class="wyld-stat-lbl">ATK</span><span class="wyld-stat-val" id="st-atk">24</span></div>
          <div class="wyld-stat-row"><span class="wyld-stat-lbl">DEF</span><span class="wyld-stat-val" id="st-def">16</span></div>
        </div>
        <div class="wyld-care-actions">
          <button class="wyld-care-btn" id="care-feed">Feed</button>
          <button class="wyld-care-btn" id="care-rest">Rest</button>
          <button class="wyld-care-btn" id="care-cure">Cure</button>
        </div>
      </div>`,document.body.appendChild(this.root);const e=s=>this.root.querySelector("#"+s);this.el={name:e("wyld-kin-name"),rank:e("wyld-kin-rank"),fill:e("wyld-kin-hp-fill"),toggle:e("wyld-status-btn"),arrow:e("wyld-toggle-arrow"),drawer:e("wyld-status-drawer"),hp:e("st-hp"),mood:e("st-mood"),age:e("st-age"),bond:e("st-bond"),atk:e("st-atk"),def:e("st-def")},this.el.toggle.addEventListener("click",()=>this.toggleDrawer()),e("care-feed").addEventListener("click",()=>this.handlers.onFeed?.()),e("care-rest").addEventListener("click",()=>this.handlers.onRest?.()),e("care-cure").addEventListener("click",()=>this.handlers.onCure?.())}toggleDrawer(e=null){this.isExpanded=e!==null?e:!this.isExpanded,this.el.drawer.classList.toggle("open",this.isExpanded),this.el.toggle.setAttribute("aria-expanded",String(this.isExpanded)),this.el.arrow.textContent=this.isExpanded?"\u25B4":"\u25BE"}_buildEmoteSprite(){this.emoteCanvas=document.createElement("canvas"),this.emoteCanvas.width=128,this.emoteCanvas.height=128,this.emoteCtx=this.emoteCanvas.getContext("2d"),this.emoteTex=new o.CanvasTexture(this.emoteCanvas),this.emoteTex.colorSpace=o.SRGBColorSpace,this.emoteSprite=new o.Sprite(new o.SpriteMaterial({map:this.emoteTex,transparent:!0,depthWrite:!1})),this.emoteSprite.scale.set(.62,.62,1),this.emoteSprite.visible=!1,this.emoteSprite.renderOrder=4,this.scene.add(this.emoteSprite)}_drawEmote(e,s){const t=this.emoteCtx;if(t.clearRect(0,0,128,128),t.fillStyle=s.bg,t.strokeStyle=s.border,t.lineWidth=6,t.beginPath(),t.roundRect?t.roundRect(18,14,92,78,22):t.rect(18,14,92,78),t.fill(),t.stroke(),t.beginPath(),t.moveTo(54,92),t.lineTo(64,110),t.lineTo(74,92),t.closePath(),t.fill(),t.stroke(),t.strokeStyle=s.border,t.fillStyle="#ffffff",t.lineWidth=5,t.lineCap="round",t.textAlign="center",t.textBaseline="middle",e==="hungry"){t.beginPath(),t.ellipse(54,56,18,15,.7,0,Math.PI*2),t.fill(),t.strokeStyle="#ffffff",t.lineWidth=6,t.beginPath(),t.moveTo(64,46),t.lineTo(78,34),t.stroke(),t.fillStyle="#ffffff";for(const[i,a]of[[80,30],[86,38]])t.beginPath(),t.arc(i,a,5.5,0,Math.PI*2),t.fill()}else if(e==="happy")t.fillStyle=s.border,t.beginPath(),t.moveTo(64,76),t.bezierCurveTo(36,58,44,34,64,48),t.bezierCurveTo(84,34,92,58,64,76),t.fill();else if(e==="sleepy")t.fillStyle=s.border,t.font="bold 30px system-ui, sans-serif",t.fillText("z",54,40),t.font="bold 22px system-ui, sans-serif",t.fillText("z",76,66);else if(e==="sick")t.fillStyle=s.border,t.fillRect(57,34,14,40),t.fillRect(44,47,40,14);else if(e==="mad"){t.strokeStyle=s.border;for(const[i,a,l,r]of[[46,40,36,30],[82,40,92,30],[46,64,36,74],[82,64,92,74]])t.beginPath(),t.moveTo(i,a),t.lineTo(l,r),t.stroke()}this.emoteTex.needsUpdate=!0}showEmote(e,s=3.5){const t=p[e];return t?(this._drawEmote(e,t),this.activeEmote=e,this.emoteTimer=s,this.emoteDuration=s,this.emoteSprite.visible=!0,this.emoteSprite.material.opacity=1,this.el.mood.textContent=t.label,!0):!1}syncState(e,s=null){if(!e){this.root.style.display!=="none"&&(this.root.style.display="none");return}this.root.style.display==="none"&&(this.root.style.display="block");const t=e.stats?.hp||120,i=s!==null?s:e.currentHp??t,a=Math.max(0,Math.min(100,i/t*100)),l=e.name||e.speciesKey||"Kin",r=(e.rank||"fledgling").toUpperCase();l!==this._last.name&&(this.el.name.textContent=l,this._last.name=l),r!==this._last.rank&&(this.el.rank.textContent=r,this._last.rank=r);const d=a.toFixed(1)+"%";d!==this._last.width&&(this.el.fill.style.width=d,this._last.width=d);const n=a<=this.lowHpPercent;n!==this._last.low&&(this.el.fill.classList.toggle("low",n),this._last.low=n),this.isExpanded&&(this.el.hp.textContent=`${Math.round(i)}/${t}`,this.el.age.textContent=`${(e.ageDays||0).toFixed(1)} / ${e.maxLifespanDays||18}d`,this.el.bond.textContent=`${e.bond??10}%`,this.el.atk.textContent=String(e.stats?.atk??24),this.el.def.textContent=String(e.stats?.def??16))}update(e,s,t){if(!this.emoteSprite.visible||!t)return;if(this.emoteTimer-=e,this.emoteTimer<=0){this.emoteSprite.visible=!1,this.activeEmote=null,this.emoteSprite.material.opacity=1;return}if(!this._emoteHeight){const a=new o.Box3().setFromObject(t);this._emoteHeight=Math.max(.4,a.max.y-Math.min(0,a.min.y))}const i=Math.sin(s*5)*.06;this.emoteSprite.position.set(t.position.x,t.position.y+this._emoteHeight+.42+i,t.position.z),this.emoteTimer<.5&&(this.emoteSprite.material.opacity=Math.max(0,this.emoteTimer/.5))}dispose(){this.scene.remove(this.emoteSprite),this.emoteSprite.material.dispose(),this.emoteTex.dispose(),this.root.remove()}}export{c as CompanionCompactHUD,p as EMOTES,c as WyldCompanionHUD};
