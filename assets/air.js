import*as e from"three";const D=`
  attribute vec3 aSeed;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform vec3 uSun;
  uniform float uTime;
  uniform float uRise;
  uniform float uSpeed;
  uniform float uSize;
  uniform float uPixelRatio;
  uniform float uSunHit;
  uniform vec2 uWind;
  varying float vDepth;
  varying float vSeed;
  varying float vLight;
  void main() {
    vSeed = aSeed.z;
    float speed = 0.6 + aSeed.z * 0.85;
    vec3 p = aSeed * uBox;
    p.y = mod(p.y + uTime * uRise * speed, uBox.y);
    p.x = mod(p.x + uTime * uWind.x * speed + sin(uTime * uSpeed * 2.1 + aSeed.z * 39.0) * 1.35, uBox.x);
    p.z = mod(p.z + uTime * uWind.y * speed + cos(uTime * uSpeed * 1.7 + aSeed.z * 27.0) * 1.15, uBox.z);
    vec3 off = p - uBox * 0.5;
    vec3 world = uCam + off;
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vDepth = -mv.z;
    /* the sun hits a mote only when the mote is on the sun's side of the lens */
    vec3 dir = normalize(world - uCam);
    float toSun = max(0.0, dot(dir, uSun));
    vLight = mix(1.0, 0.22 + 2.3 * pow(toSun, 2.2), uSunHit);
    float px = uSize * (0.6 + aSeed.z * 0.9) * uPixelRatio;
    gl_PointSize = clamp(px * (8.0 / max(2.0, vDepth)), 0.8, 26.0);
    gl_Position = projectionMatrix * mv;
  }`,F=`
  uniform vec3 uCol;
  uniform vec3 uLit;
  uniform float uAmount;
  uniform float uTwinkle;
  uniform float uTime;
  uniform float uSharp;
  varying float vDepth;
  varying float vSeed;
  varying float vLight;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d);
    if (r > 0.5) discard;
    float core = smoothstep(0.5, uSharp, r);
    float nearFade = smoothstep(0.35, 2.0, vDepth);
    float farFade = 1.0 - smoothstep(0.45, 1.0, vDepth / 44.0);
    float tw = 1.0;
    if (uTwinkle > 0.001) tw = 0.42 + 0.58 * abs(sin(uTime * uTwinkle + vSeed * 88.0));
    vec3 col = mix(uCol, uLit, clamp(vLight - 0.75, 0.0, 1.0));
    gl_FragColor = vec4(col, core * uAmount * nearFade * farFade * tw);
  }`,P=Math.min(2,typeof devicePixelRatio=="number"&&devicePixelRatio||1);function R(t,f,s){const i=new e.BufferGeometry,o=new Float32Array(f*3);for(let a=0;a<f;a++)o[a*3]=Math.random(),o[a*3+1]=Math.random(),o[a*3+2]=Math.random();i.setAttribute("aSeed",new e.BufferAttribute(o,3)),i.setAttribute("position",new e.BufferAttribute(new Float32Array(f*3),3)),i.boundingSphere=new e.Sphere(new e.Vector3,500);const w=new e.ShaderMaterial({vertexShader:D,fragmentShader:F,uniforms:{uCam:{value:new e.Vector3},uBox:{value:new e.Vector3(t.box[0],t.box[1],t.box[2])},uSun:{value:new e.Vector3(.4,.7,.2)},uTime:{value:Math.random()*40},uRise:{value:t.rise||0},uWind:{value:new e.Vector2(t.wind[0],t.wind[1])},uSpeed:{value:t.speed||.3},uSize:{value:t.size||1.6},uPixelRatio:{value:P},uSunHit:{value:t.sunHit==null?.7:t.sunHit},uAmount:{value:0},uTwinkle:{value:t.twinkle||0},uSharp:{value:t.sharp==null?.12:t.sharp},uCol:{value:new e.Color(t.colour)},uLit:{value:new e.Color(t.lit)}},transparent:!0,depthWrite:!1,depthTest:!0,blending:t.additive?e.AdditiveBlending:e.NormalBlending,fog:!1}),r=new e.Points(i,w);r.frustumCulled=!1,r.name="air-"+t.key,r.renderOrder=2;const[c,l]=t.count,u=Math.round((s>=2?l:c)*(t.weight==null?1:t.weight));return r.count=Math.max(1,Math.min(f,u)),r}const B={forest:[{key:"spore",count:[90,210],box:[30,13,30],size:2.7,rise:.16,wind:[.2,.09],speed:.11,colour:8828815,lit:14221256,twinkle:.35,sharp:.06,amount:.3},{key:"pollen",secondary:!0,count:[70,150],box:[22,9,22],size:1.05,rise:.04,wind:[.55,.3],speed:.42,colour:16770720,lit:16775376,twinkle:1.9,sharp:.22,amount:.62,additive:!0}],desert:[{key:"dust",count:[80,190],box:[36,9,36],size:2.4,rise:.02,wind:[2.1,.55],speed:.7,colour:14272410,lit:16773836,twinkle:.2,sharp:.05,amount:.17},{key:"grit",secondary:!0,count:[60,130],box:[15,3.4,15],size:.9,rise:.04,wind:[1.7,.45],speed:1.15,colour:15391924,lit:16776164,twinkle:1.2,sharp:.2,amount:.34,additive:!0}],snow:[{key:"glitter",count:[100,220],box:[22,4,22],size:.9,rise:-.1,wind:[.5,.2],speed:.9,colour:14676223,lit:16777215,twinkle:2.6,sharp:.24,amount:.62,additive:!0,sunHit:1}],volcanic:[{key:"ember",count:[130,280],box:[28,18,28],size:1.35,rise:1.35,wind:[.3,.16],speed:.85,colour:16741670,lit:16765066,twinkle:2.8,sharp:.2,amount:1,additive:!0,sunHit:.3},{key:"ash",secondary:!0,count:[90,190],box:[32,20,32],size:2.1,rise:-.34,wind:[.45,.2],speed:.2,colour:9079440,lit:13223100,twinkle:.15,sharp:.07,amount:.26}],sea:[{key:"spray",count:[80,180],box:[26,8,26],size:1.45,rise:.32,wind:[1.15,.5],speed:.65,colour:14676735,lit:16777215,twinkle:1.5,sharp:.18,amount:.3,additive:!0},{key:"mist",secondary:!0,count:[50,110],box:[44,10,44],size:5.2,rise:.05,wind:[.5,.2],speed:.08,colour:12572896,lit:15136511,twinkle:.05,sharp:.04,amount:.09}],hollow:[{key:"firefly",count:[110,240],box:[28,7,28],size:1.7,rise:.15,wind:[.28,.22],speed:.45,colour:14090118,lit:16777152,twinkle:2.4,sharp:.2,amount:1,additive:!0,sunHit:.15,night:!0},{key:"smoke",secondary:!0,count:[40,90],box:[24,14,24],size:4.8,rise:.6,wind:[.6,.25],speed:.1,colour:7301990,lit:11117724,twinkle:0,sharp:.03,amount:.11,day:!0}],"hollow-deep":[{key:"mote",count:[90,200],box:[26,13,26],size:1.7,rise:.08,wind:[.14,.1],speed:.1,colour:10475238,lit:14087935,twinkle:.6,sharp:.1,amount:.26,additive:!0,sunHit:.2},{key:"drip",secondary:!0,count:[36,80],box:[20,16,20],size:.9,rise:-2.2,wind:[0,0],speed:1,colour:13625586,lit:16777215,twinkle:.1,sharp:.3,amount:.5,additive:!0,sunHit:.1}],mire:[{key:"broodmist",count:[70,150],box:[46,9,46],size:5.8,rise:.03,wind:[.35,.15],speed:.06,colour:11060398,lit:14217436,twinkle:.04,sharp:.03,amount:.12},{key:"drizzle",secondary:!0,count:[120,260],box:[26,14,26],size:.75,rise:-3.2,wind:[.55,.2],speed:1.35,colour:13625052,lit:15269878,twinkle:.1,sharp:.32,amount:.42,additive:!0,sunHit:.15},{key:"mirelight",secondary:!0,count:[60,130],box:[30,6,30],size:1.5,rise:.1,wind:[.2,.16],speed:.3,colour:13303730,lit:16777215,twinkle:2.2,sharp:.2,amount:.9,additive:!0,night:!0}]},V={hollow:0,desert:420,snow:840,volcanic:1260,forest:1680,sea:2100,mire:2520,"hollow-deep":1514},H=`
  attribute vec4 aSeed;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform vec3 uSun;
  uniform vec2 uWind;
  uniform float uTime;
  uniform float uSpeed;
  varying vec2 vUv;
  varying float vFade;
  varying float vLight;
  void main() {
    vUv = uv;
    float speed = 0.55 + aSeed.w * 0.95;
    vec3 p;
    /* the box wraps around the lens, so a streak is always somewhere in front
       of the camera: no spawning, no respawn logic, no gaps */
    p.x = mod(aSeed.x * uBox.x + uTime * uWind.x * speed, uBox.x);
    p.z = mod(aSeed.z * uBox.z + uTime * uWind.y * speed, uBox.z);
    /* height is not wrapped: a gust that climbed past the top should leave, not
       teleport back to the ground at the far edge of the box */
    p.y = uCam.y - 5.5 + aSeed.y * 9.0;
    vec3 world = vec3(uCam.x + p.x - uBox.x * 0.5, p.y, uCam.z + p.z - uBox.z * 0.5);

    /* the streak: a long, thin quad, yawed per instance and bowed so it reads
       as air moving rather than a ruler painted in the sky */
    float len = 3.0 + aSeed.w * 5.5;
    float wid = 0.22 + aSeed.z * 0.22;
    float ang = aSeed.x * 6.2831;
    float ca = cos(ang), sa = sin(ang);
    vec3 local = vec3(position.x * len, 0.0, position.z * wid);
    local = vec3(local.x * ca - local.z * sa, 0.0, local.x * sa + local.z * ca);
    local.y = sin(position.x * 3.14159 + uTime * uSpeed * 1.6 + aSeed.y * 7.0) * 0.22;

    vec3 worldPos = world + local;
    vec4 mv = viewMatrix * vec4(worldPos, 1.0);
    float r = length(worldPos.xz - uCam.xz);
    /* out at the box edge and right on the lens: both ends fade, so the wrap is
       never a streak snapping into existence behind the player */
    vFade = smoothstep(1.5, 7.0, -mv.z) * (1.0 - smoothstep(uBox.x * 0.40, uBox.x * 0.50, r));
    vec3 dir = normalize(worldPos - uCam);
    vLight = 0.45 + 1.05 * pow(max(0.0, dot(dir, normalize(uSun))), 2.0);
    gl_Position = projectionMatrix * mv;
  }`,L=`
  uniform vec3 uDayCol;
  uniform vec3 uNightCol;
  uniform float uAmount;
  uniform float uNight;
  varying vec2 vUv;
  varying float vFade;
  varying float vLight;
  void main() {
    /* soft at both ends of the streak and soft across its width, so there is no
       quad edge anywhere \u2014 only a line of air that thins out */
    float ends = sin(clamp(vUv.x, 0.0, 1.0) * 3.14159);
    float thin = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159);
    float a = ends * thin * thin * uAmount * vFade * vLight * 0.15;
    if (a < 0.0025) discard;
    gl_FragColor = vec4(mix(uDayCol, uNightCol, uNight), a);
  }`,A={hollow:{amount:.34,wind:[.55,.22],speed:.4},desert:{amount:.95,wind:[2.3,.55],speed:1.05},snow:{amount:.7,wind:[1.25,.3],speed:.8},volcanic:{amount:.55,wind:[.65,.24],speed:.45},forest:{amount:.5,wind:[.85,.26],speed:.52},sea:{amount:.85,wind:[1.55,.45],speed:.72},mire:{amount:.3,wind:[.32,.16],speed:.26},"hollow-deep":{amount:0,wind:[.1,.05],speed:.2}},y={amount:.42,wind:[.9,.3],speed:.55};function W(t){const f=t>=2?26:14;try{const s=new e.PlaneGeometry(1,1,6,1);s.rotateX(-Math.PI/2);const i=new e.InstancedBufferGeometry;s.index&&i.setIndex(s.index),i.setAttribute("position",s.attributes.position),i.setAttribute("uv",s.attributes.uv);const o=new Float32Array(f*4);for(let c=0;c<f;c++)o[c*4]=Math.random(),o[c*4+1]=Math.random(),o[c*4+2]=Math.random(),o[c*4+3]=Math.random();i.setAttribute("aSeed",new e.InstancedBufferAttribute(o,4)),i.instanceCount=f,i.boundingSphere=new e.Sphere(new e.Vector3,1e4);const w=new e.ShaderMaterial({vertexShader:H,fragmentShader:L,uniforms:{uCam:{value:new e.Vector3},uBox:{value:new e.Vector3(76,12,76)},uSun:{value:new e.Vector3(.4,.7,.2)},uWind:{value:new e.Vector2(y.wind[0],y.wind[1])},uTime:{value:Math.random()*40},uSpeed:{value:y.speed},uNight:{value:0},uAmount:{value:0},uDayCol:{value:new e.Color(16773842)},uNightCol:{value:new e.Color(9427176)}},transparent:!0,depthWrite:!1,depthTest:!0,blending:e.AdditiveBlending,side:e.DoubleSide,fog:!1}),r=new e.Mesh(i,w);return r.frustumCulled=!1,r.name="air-gusts",r.renderOrder=3,r.visible=!1,r.userData.drop=!1,r.userData.max=f,r}catch{return null}}function G({scene:t,tier:f=2}={}){const s=new e.Group;s.name="air";const i=[];for(const l of Object.keys(B))for(const u of B[l]){const a=u.count[1],n=R(u,a,f);n.userData.zone=l,n.userData.spec=u,n.visible=!1,s.add(n),i.push(n)}const o=W(f);o&&s.add(o),t&&t.add(s);let w=0;const r=new e.Vector2,c=(l,u)=>{const a=V[l];if(a==null)return 0;const n=Math.abs(u-a);if(n>132)return 0;const m=1-n/132;return m*m*(3-2*m)};return{group:s,fields:i,update(l,u,a,n=0,m=null){if(!u)return;w+=Math.min(.1,Math.max(0,l||0));const M=u.position.x;for(let h=0;h<i.length;h++){const v=i[h],z=v.userData.zone,x=v.userData.spec;if(v.userData.drop){v.visible=!1;continue}const S=c(z,M);if(S<=.02){v.visible=!1;continue}let d=x.amount*S;x.night&&(d*=Math.min(1,Math.max(0,n))),x.day&&(d*=1-Math.min(1,Math.max(0,n))*.85);const p=v.material.uniforms;p.uAmount.value=d,p.uTime.value=w*(x.timeScale||1),p.uCam.value.copy(u.position),m&&p.uSun.value.copy(m),v.visible=d>.004}if(o)if(o.userData.drop)o.visible=!1;else{let h=0,v=0,z=0,x=0,S=0;for(const T of Object.keys(A)){const b=c(T,M);if(b<=0)continue;const k=A[T];h+=b,v+=b*k.amount,z+=b*k.wind[0],x+=b*k.wind[1],S+=b*k.speed}const d=Math.min(1,h),p=h>0?1/h:0,C=y.amount*(1-d)+v*p*d;r.set(y.wind[0]*(1-d)+z*p*d,y.wind[1]*(1-d)+x*p*d);const g=o.material.uniforms;g.uTime.value=w,g.uCam.value.copy(u.position),g.uWind.value.copy(r),g.uSpeed.value=y.speed*(1-d)+S*p*d,g.uNight.value=Math.min(1,Math.max(0,n)),g.uAmount.value=C,m&&g.uSun.value.copy(m),o.visible=C>.01}},thin(l){const u=l==null?1:Math.max(0,Math.min(1,l));for(let a=0;a<i.length;a++){const n=i[a].userData.spec,m=n.dropBelow!=null?n.dropBelow:n.secondary?.86:.6;i[a].userData.drop=u<m}o&&(o.userData.drop=u<.55)},probe(){let l=0,u=0;const a={};for(const n of i)a[n.userData.spec.key]=n.count,n.visible&&u++,l+=n.count;return{fields:i.length,live:u,particles:l,per:a,gusts:o?{count:o.userData.max,visible:o.visible}:null}}}}var _={createAir:G};export{G as createAir,_ as default};
