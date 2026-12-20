import*as o from"three";import{ShaderPass as x}from"../vendor/addons/postprocessing/ShaderPass.js?v=508";const g=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`,w=`
  uniform sampler2D tDiffuse;
  uniform sampler2D tDepth;
  uniform vec2 uTexel;
  uniform float uStrength, uHeight, uNear, uFar, uBase, uTime;
  uniform float uHasDepth, uRequireDepth, uTier, uEnabled;
  uniform vec3 uColor, uFog;
  uniform vec3 uCamPos;
  uniform mat4 uInvViewProj;

  varying vec2 vUv;

  /* window z -> world position. The matrix is the inverse of the camera's
     view-projection, so one multiply per pixel and no per-frame CPU work. */
  vec3 worldFromDepth(vec2 uv, float d) {
    vec4 clip = vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    vec4 view = uInvViewProj * clip;
    return view.xyz / max(view.w, 1e-6);
  }

  void main() {
    vec4 base = texture2D(tDiffuse, vUv);
    if (uEnabled < 0.5 || uStrength <= 0.0001) { gl_FragColor = base; return; }
    if (uHasDepth < 0.5 && uRequireDepth > 0.5) { gl_FragColor = base; return; }

    float strength = uStrength * mix(1.0, 0.45, clamp(uTier / 2.0, 0.0, 1.0));
    float mist;
    float dist;
    vec3 worldPos = vec3(0.0);

    if (uHasDepth > 0.5) {
      float d = texture2D(tDepth, vUv).x;
      worldPos = worldFromDepth(vUv, d);
      dist = length(worldPos - uCamPos);
      /* height above the mist base: thick at the ground, gone by uHeight */
      float h = max(0.0, worldPos.y - uBase);
      float body = exp(-h / max(0.35, uHeight));
      /* never over the near foreground; strongest in the far band */
      float reach = smoothstep(uNear, uFar, dist);
      mist = body * reach;
    } else {
      /* proxy: the lower half of the frame owns the mist. vUv.y is 0 at the
         bottom, so the band rises from the horizon down to the boots. */
      float band = smoothstep(0.30, 0.02, vUv.y);
      float luma = dot(base.rgb, vec3(0.2126, 0.7152, 0.0722));
      /* dark pixels are the far ones in this lighting key: keep the mist off
         the dark foreground so a shadowed rock does not turn to cotton */
      mist = band * mix(0.35, 1.0, 1.0 - smoothstep(0.05, 0.55, luma)) * 0.55;
      dist = uNear + (uFar - uNear) * band;
    }

    /* a slow breath, so the mist is air and not a printed band */
    mist *= 0.93 + 0.07 * sin(uTime * 0.17 + vUv.x * 5.3 + vUv.y * 2.1);

    /* aerial perspective: toward the fog the scene already carries, which keeps
       the region's hue. Capped low: this thins contrast, it does not repaint. */
    float aerial = smoothstep(uNear, uFar, dist) * 0.20 * strength;
    vec3 outCol = mix(base.rgb, mix(base.rgb, uFog, 0.55), aerial);

    /* the mist itself is light in the air, not a grey sheet over it */
    float veil = mist * strength;
    outCol += uColor * veil * 0.045;
    /* and it softens value without lifting the black point: a multiply-back by
       the mist amount, never a screen or an add-to-black */
    outCol *= 1.0 - veil * 0.10;

    gl_FragColor = vec4(outCol, base.a);
  }`;function b({strength:l=.5,height:h=6,color:v=16757370,near:m=8,far:f=140,fog:d=2760736,base:p=0,requireDepth:c=!1}={}){const t=new x({name:"AtmosphereMist",uniforms:{tDiffuse:{value:null},tDepth:{value:null},uTexel:{value:new o.Vector2(78125e-8,.001388888888888889)},uStrength:{value:l},uHeight:{value:h},uNear:{value:m},uFar:{value:f},uBase:{value:p},uTime:{value:0},uHasDepth:{value:0},uRequireDepth:{value:c?1:0},uTier:{value:1},uEnabled:{value:1},uColor:{value:new o.Color(v)},uFog:{value:new o.Color(d)},uCamPos:{value:new o.Vector3},uInvViewProj:{value:new o.Matrix4}},vertexShader:g,fragmentShader:w}),s=new o.Matrix4;return t.setCamera=function(e){try{if(!e)return;e.updateMatrixWorld(),e.matrixWorldInverse&&e.matrixWorldInverse.copy(e.matrixWorld).invert(),s.multiplyMatrices(e.projectionMatrix,e.matrixWorldInverse).invert(),t.uniforms.uInvViewProj.value.copy(s),t.uniforms.uCamPos.value.setFromMatrixPosition(e.matrixWorld),e.isPerspectiveCamera&&(t.uniforms.uNear.value=e.near,t.uniforms.uFar.value=Math.min(e.far,400))}catch{}},t.attachDepth=function(e,{warn:a=!0}={}){try{if(!e||!e.isWebGLRenderTarget)return!1;if(e.samples>0)return a&&console.warn("[ATMO] depth needs a non-multisampled composer target; staying in proxy mode"),!1;const r=Math.max(1,Math.round(e.width)),i=Math.max(1,Math.round(e.height));return e.depthTexture||(e.depthTexture=new o.DepthTexture(r,i,o.UnsignedIntType),e.depthTexture.name="AtmoDepth"),t.uniforms.tDepth.value=e.depthTexture,t.uniforms.uHasDepth.value=1,t.syncSize(r,i),!0}catch{return t.uniforms.uHasDepth.value=0,!1}},t.syncSize=function(e,a){const r=Math.max(2,Math.round(e||1)),i=Math.max(2,Math.round(a||1));t.uniforms.uTexel.value.set(1/r,1/i);const u=t.uniforms.tDepth.value;u&&u.image&&(u.image.width=r,u.image.height=i,u.needsUpdate=!0)},t.setTier=function(e){const a=typeof e=="string"?e==="mobile"?0:e==="ultra"?2:1:Math.max(0,Math.min(2,Number(e)||0));t.uniforms.uTier.value=a},t.enabled=!0,t.probe=()=>({kind:"atmosphere",enabled:t.enabled&&t.uniforms.uEnabled.value>.5,strength:+t.uniforms.uStrength.value.toFixed(3),height:t.uniforms.uHeight.value,depth:t.uniforms.uHasDepth.value>.5,tier:t.uniforms.uTier.value,near:t.uniforms.uNear.value,far:t.uniforms.uFar.value}),t}var D={makeAtmospherePass:b};export{D as default,b as makeAtmospherePass};
