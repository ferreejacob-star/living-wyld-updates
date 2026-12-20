import*as e from"three";const v=`
  attribute vec3 aSeed;
  uniform vec3 uCam;
  uniform vec3 uBox;
  uniform float uTime;
  uniform float uFall;
  uniform vec2 uWind;
  uniform float uSize;
  uniform float uPixelRatio;
  varying float vDepth;
  varying float vSeed;
  void main() {
    vSeed = aSeed.z;
    float speed = 0.55 + aSeed.z * 0.9;
    vec3 p = aSeed * uBox;
    p.y = mod(p.y - uTime * uFall * speed, uBox.y);
    p.x = mod(p.x + uTime * uWind.x * speed + sin(uTime * 0.35 + aSeed.z * 6.283) * 1.7, uBox.x);
    p.z = mod(p.z + uTime * uWind.y * speed + cos(uTime * 0.27 + aSeed.z * 4.1) * 1.3, uBox.z);
    vec3 off = p - uBox * 0.5;
    vec3 world = uCam + off;
    vec4 mv = viewMatrix * vec4(world, 1.0);
    vDepth = -mv.z;
    /* size in pixels: a flake has a real size, so its screen size falls with
       distance. Clamped so the far layer stays a speck instead of vanishing. */
    float px = uSize * (0.6 + aSeed.z * 0.9) * uPixelRatio;
    gl_PointSize = clamp(px * (7.0 / max(2.5, vDepth)), 0.7, 22.0);
    gl_Position = projectionMatrix * mv;
  }`,c=`
  uniform float uAmount;
  uniform vec3 uCol;
  uniform vec3 uLit;
  varying float vDepth;
  varying float vSeed;
  void main() {
    vec2 d = gl_PointCoord - 0.5;
    float r = length(d);
    if (r > 0.5) discard;
    /* soft edge, a flat core: snow is a scattering ball, not a bright dot */
    float a = smoothstep(0.5, 0.10, r);
    /* the fade at the wrap edge, and a little sparkle per flake */
    float nearFade = smoothstep(0.6, 3.0, vDepth);
    float farFade = 1.0 - smoothstep(0.55, 1.0, vDepth / 46.0);
    float twinkle = 0.72 + 0.28 * sin(vSeed * 91.0);
    vec3 col = mix(uCol, uLit, clamp(0.55 - vDepth / 60.0, 0.0, 0.55));
    gl_FragColor = vec4(col, a * uAmount * nearFade * 0.55 * twinkle * mix(1.0, farFade, 0.35));
  }`;function m({count:o,box:i,size:t,fall:r,wind:u,amount:d}){const n=new e.BufferGeometry,l=new Float32Array(o*3);for(let a=0;a<o;a++)l[a*3]=Math.random(),l[a*3+1]=Math.random(),l[a*3+2]=Math.random();n.setAttribute("aSeed",new e.BufferAttribute(l,3)),n.setAttribute("position",new e.BufferAttribute(new Float32Array(o*3),3)),n.boundingSphere=new e.Sphere(new e.Vector3,400);const f=new e.ShaderMaterial({vertexShader:v,fragmentShader:c,uniforms:{uCam:{value:new e.Vector3},uBox:{value:new e.Vector3(i[0],i[1],i[2])},uTime:{value:0},uFall:{value:r},uWind:{value:new e.Vector2(u[0],u[1])},uSize:{value:t},uPixelRatio:{value:Math.min(2,globalThis.devicePixelRatio||1)},uAmount:{value:d},uCol:{value:new e.Color(13163760)},uLit:{value:new e.Color(16765602)}},transparent:!0,depthWrite:!1,blending:e.NormalBlending,fog:!1}),s=new e.Points(n,f);return s.frustumCulled=!1,s.name="snow"+o,s}function p({scene:o,tier:i=2}={}){if(i<=0)return null;const t=new e.Group;t.name="weather";const r=m({count:i>=3?420:260,box:[26,22,26],size:2.6,fall:1.9,wind:[.55,.22],amount:0}),u=m({count:i>=3?2200:1200,box:[96,34,96],size:1.15,fall:1.1,wind:[.4,.16],amount:0});return t.add(r,u),o&&o.add(t),{group:t,near:r,far:u,amount:0,update(d,n,l){if(!n)return;const f=Math.max(0,Math.min(1,l));if(this.amount=f,t.visible=f>.01,!!t.visible)for(const s of[r,u]){const a=s.material.uniforms;a.uTime.value+=d,a.uCam.value.copy(n.position),a.uAmount.value=s===r?f:f*.8}}}}export{p as createSnowfall};
