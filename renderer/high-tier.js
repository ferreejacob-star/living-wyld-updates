import*as n from"three";import{ShaderPass as m}from"../vendor/addons/postprocessing/ShaderPass.js?v=508";const b=a=>a<0?0:a>1?1:a,w=(a,s,u)=>{const o=b((u-a)/(s-a||1e-6));return o*o*(3-2*o)},y=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`,D=`
  uniform sampler2D tDiffuse;
  uniform vec2 uSunUv;
  uniform vec3 uTint;
  uniform float uStrength, uThreshold, uDensity, uDecay, uFade;

  varying vec2 vUv;

  float hash12(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  void main() {
    vec4 texel = texture2D(tDiffuse, vUv);
    vec3 base = texel.rgb;
    if (uFade <= 0.0001) {
      gl_FragColor = texel;
      return;
    }

    /* march from this pixel toward the sun. density < 1 shortens the march so
       the shafts stay clustered around the sun instead of smearing the whole
       frame; decay makes every step dimmer than the last, which is what turns
       a blur into a shaft. */
    vec2 toSun = vUv - uSunUv;
    float distToSun = length(toSun);
    vec2 stepv = toSun * uDensity / float(SAMPLES);

    /* one jittered start per pixel, so the accumulation never bands */
    float jitter = hash12(gl_FragCoord.xy) - 0.5;
    vec2 coord = vUv - stepv * jitter;

    float illum = 1.0;
    vec3 acc = vec3(0.0);

    for (int i = 0; i < SAMPLES; i++) {
      coord -= stepv;
      vec2 cc = clamp(coord, vec2(0.0), vec2(1.0));
      vec3 s = texture2D(tDiffuse, cc).rgb;
      float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
      float m = smoothstep(uThreshold, uThreshold + 0.5, l);
      /* fade the sample out at the frame border: without this the clamp above
         repeats the edge row of pixels into a hard bright line */
      float edge = smoothstep(0.0, 0.09, cc.x) * (1.0 - smoothstep(0.91, 1.0, cc.x))
                 * smoothstep(0.0, 0.09, cc.y) * (1.0 - smoothstep(0.91, 1.0, cc.y));
      acc += s * m * illum * edge;
      illum *= uDecay;
    }
    acc /= float(SAMPLES);

    /* close to the sun the march has almost no length, so ramping this in
       avoids a bright dot exactly at the sun's screen position; the far ramp
       keeps the effect a shaft around the source instead of a veil over the
       whole frame (every pixel's march ends at the same bright sun) */
    float nearSun = smoothstep(0.004, 0.16, distToSun);
    float reach = mix(1.0, 0.22, smoothstep(0.05, 0.85, distToSun));

    /* the accumulator is a masked mean, so strength is roughly the linear
       light added along the shaft. It is capped: an HDR sun disc can be ten
       times white, and without the cap looking into it would flood the frame */
    vec3 shafts = acc * uTint * (uStrength * uFade) * nearSun * reach;
    gl_FragColor = vec4(base + min(shafts, vec3(1.25)), texel.a);
  }`;function T({strength:a=.55,threshold:s=.75,density:u=.95,decay:o=.972,samples:c=36,tint:l=16766880}={}){const e=new m({name:"HighTierGodRays",defines:{SAMPLES:Math.max(8,Math.min(64,Math.round(c)))},uniforms:{tDiffuse:{value:null},uSunUv:{value:new n.Vector2(.5,.75)},uTint:{value:new n.Color(l)},uStrength:{value:a},uThreshold:{value:s},uDensity:{value:u},uDecay:{value:o},uFade:{value:0}},vertexShader:y,fragmentShader:D}),i=new n.Vector3,t=new n.Vector3;return e.aim=function(r,v){try{if(!r||!v)return e.uniforms.uFade.value=0,e.uniforms.uSunUv.value;r.updateMatrixWorld(),r.matrixWorldInverse&&r.matrixWorldInverse.copy(r.matrixWorld).invert(),i.copy(v).applyMatrix4(r.matrixWorldInverse);const h=i.z<-.001;t.copy(v).project(r);const f=t.x*.5+.5,d=t.y*.5+.5;e.uniforms.uSunUv.value.set(f,d);const p=Math.max(0,Math.abs(f-.5)-.5),g=Math.max(0,Math.abs(d-.5)-.5),x=Math.hypot(p,g),S=h?1-w(.02,.75,x):0;return e.uniforms.uFade.value=S,e.uniforms.uSunUv.value}catch{return e.uniforms.uFade.value=0,e.uniforms.uSunUv.value}},e.probe=()=>({kind:"godrays",sunUv:[+e.uniforms.uSunUv.value.x.toFixed(3),+e.uniforms.uSunUv.value.y.toFixed(3)],fade:+e.uniforms.uFade.value.toFixed(3),strength:e.uniforms.uStrength.value,threshold:e.uniforms.uThreshold.value}),e}const F=`
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`,M=`
  uniform sampler2D tDiffuse;
  uniform float uTime, uGrain, uHalation, uContrast, uLift, uSat, uVig, uCA, uSharpen;
  uniform vec2 uTexel;

  varying vec2 vUv;

  float hash12(vec2 p) {
    return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
  }

  vec3 brightPass(vec3 c) {
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    return c * smoothstep(0.72, 1.0, l);
  }

  void main() {
    vec2 uv = vUv;
    vec2 d = uv - 0.5;
    float r2 = dot(d, d);

    /* chromatic aberration: radial, zero in the centre, a pixel or two at the
       corners. Small enough that text and HUD edges still read. */
    vec2 ca = d * r2 * uCA * 4.0;
    vec3 c;
    c.r = texture2D(tDiffuse, clamp(uv + ca, vec2(0.0), vec2(1.0))).r;
    c.g = texture2D(tDiffuse, uv).g;
    c.b = texture2D(tDiffuse, clamp(uv - ca, vec2(0.0), vec2(1.0))).b;

    /* halation: two rings of bright-pass samples, warm-tinted. This is the
       glow that bleeds out of lava and lanterns in the reference, and it is
       separate from bloom because it happens after tone mapping. */
    vec3 halo = vec3(0.0);
    float radius = 0.006;
    for (int i = 0; i < 8; i++) {
      float a = float(i) * 0.7853981634;  // 2*pi/8
      vec2 o = vec2(cos(a), sin(a)) * radius;
      halo += brightPass(texture2D(tDiffuse, clamp(uv + o, vec2(0.0), vec2(1.0))).rgb);
      halo += brightPass(texture2D(tDiffuse, clamp(uv + o * 2.1, vec2(0.0), vec2(1.0))).rgb) * 0.6;
    }
    halo /= 12.8;
    c += halo * vec3(1.0, 0.62, 0.42) * uHalation;

    /* S-curve on luminance only, then re-apply it as a ratio: grading each
       channel separately is what pushes a warm frame's oranges to yellow */
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    float ls = mix(l, l * l * (3.0 - 2.0 * l), uContrast);
    c *= ls / max(l, 0.0001);

    /* lift: blacks are plum, never void black */
    float shadowMask = 1.0 - smoothstep(0.0, 0.38, l);
    c += vec3(0.55, 0.36, 0.64) * uLift * shadowMask;

    /* saturation about the frame's own luminance */
    float lg = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(lg), c, uSat);

    /* wide, soft vignette */
    float vig = 1.0 - smoothstep(0.34, 1.04, length(d * vec2(1.0, 0.94)) * 1.402);
    c *= mix(1.0, vig, uVig);

    /* [GFX PASS] definition. The phone renders through a scaled buffer and then
       stretches it across a panel wider than the buffer, so everything the frame
       owns \u2014 a leaf card's edge, a strap, a hair lock \u2014 leaves the composer a
       little softer than it was drawn. A four-tap cross differenced against the
       centre is an unsharp mask: it puts the edge back without touching the flat
       areas (where the difference is zero) and without a second pass. Sharpen is
       per-tier: the lower the buffer, the more the upscale took. */
    vec3 up = texture2D(tDiffuse, clamp(uv + vec2(0.0, uTexel.y), vec2(0.0), vec2(1.0))).rgb;
    vec3 dn = texture2D(tDiffuse, clamp(uv - vec2(0.0, uTexel.y), vec2(0.0), vec2(1.0))).rgb;
    vec3 lf = texture2D(tDiffuse, clamp(uv - vec2(uTexel.x, 0.0), vec2(0.0), vec2(1.0))).rgb;
    vec3 rt = texture2D(tDiffuse, clamp(uv + vec2(uTexel.x, 0.0), vec2(0.0), vec2(1.0))).rgb;
    vec3 blur = (up + dn + lf + rt) * 0.25;
    c += (c - blur) * uSharpen;

    /* grain: hashed on the pixel and a stepped clock, so it crawls instead of
       freezing; weak enough not to buzz on a compressed stream */
    float g = hash12(gl_FragCoord.xy + vec2(mod(uTime * 53.0, 71.0), mod(uTime * 37.0, 59.0)));
    c += (g - 0.5) * uGrain;

    gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
  }`;function U({grain:a=.01,halation:s=.5,contrast:u=.22,shadowLift:o=.012,saturation:c=1.05,vignette:l=.34,ca:e=.0016,sharpen:i=.24}={}){const t=new m({name:"HighTierFilm",uniforms:{tDiffuse:{value:null},uTime:{value:0},uGrain:{value:a},uHalation:{value:s},uContrast:{value:u},uLift:{value:o},uSat:{value:c},uVig:{value:l},uCA:{value:e},uSharpen:{value:i},uTexel:{value:new n.Vector2(78125e-8,.001388888888888889)}},vertexShader:F,fragmentShader:M});return t.probe=()=>({kind:"film",halation:t.uniforms.uHalation.value,grain:t.uniforms.uGrain.value,contrast:t.uniforms.uContrast.value,saturation:t.uniforms.uSat.value,sharpen:t.uniforms.uSharpen.value}),t}var C={makeGodRayPass:T,makeFilmPass:U};export{C as default,U as makeFilmPass,T as makeGodRayPass};
