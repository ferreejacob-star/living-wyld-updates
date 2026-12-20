import{detailFor as D,blankDetailTexture as w}from"./detail-maps.js?v=508";const m={value:1},v={stone:{scale:2.2,bump:.55,grain:.12,rough:.1,macro:.2,flow:0,sheen:0},wood:{scale:4.2,bump:.42,grain:.1,rough:.07,macro:.24,flow:0,sheen:0},metal:{scale:7,bump:.18,grain:.05,rough:.09,macro:.07,flow:0,sheen:0},hide:{scale:11,bump:.38,grain:.13,rough:.07,macro:.16,flow:.55,sheen:.1},cloth:{scale:9,bump:.14,grain:.07,rough:.03,macro:.12,flow:.32,sheen:.05},leather:{scale:6,bump:.3,grain:.1,rough:.06,macro:.18,flow:.22,sheen:.05},hair:{scale:14,bump:.2,grain:.09,rough:.05,macro:.1,flow:1,sheen:.17},leaf:{scale:5.5,bump:.3,grain:.16,rough:0,macro:.2,flow:.45,sheen:.05}},u=!/[?&]micro=0/.test(typeof location<"u"?location.search:""),d=u&&!/[?&]detail=0/.test(typeof location<"u"?location.search:""),y=`
varying vec3 vMicroPos;
varying vec3 vMicroN;`,M=`
  {
    vec4 microP = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      microP = instanceMatrix * microP;
    #endif
    vMicroPos = (modelMatrix * microP).xyz;
    /* the world normal, so the macro layer can tell a wall from a floor: the
       run-off streaks belong on the wall. Instanced props carry their rotation
       in the instance matrix, which is why it is applied here rather than
       trusted to modelMatrix */
    vec3 microN = normal;
    #ifdef USE_INSTANCING
      microN = mat3(instanceMatrix) * microN;
    #endif
    vMicroN = normalize(mat3(modelMatrix) * microN);
  }`,b=`
  varying vec3 vMicroPos;
  varying vec3 vMicroN;
  uniform float uMicroAmt;
  uniform float uMicroScale;
  uniform float uMicroBump;
  uniform float uMicroGrain;
  uniform float uMicroRough;
  uniform float uMicroMacro;
  uniform float uMicroFlow;
  uniform float uMicroSheen;
  uniform sampler2D uMicroDetail;
  uniform float uMicroDetailOn;
  uniform float uMicroDetailScale;
  uniform float uMicroDetailWorld;

  /* the painted height field, sampled in world space. One tap in the colour
     path, three in the bump: the same field drives both, so the albedo crevice
     and the normal that catches light in it are the same crevice. */
  float mDetail(vec2 uv) { return texture2D(uMicroDetail, uv).r; }

  /* cheap value noise. The hash is Dave Hoskins' 2D sine-free version: the
     sin(dot(\u2026)) form everyone starts with is one transcendental per call and
     this shader makes twelve of them per fragment. */
  float mHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float mNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mHash(i), mHash(i + vec2(1.0, 0.0)), f.x),
               mix(mHash(i + vec2(0.0, 1.0)), mHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  /* two octaves: one is a grid the eye can find, three costs a phone frame */
  float mGrain(vec2 p) { return mNoise(p) * 0.66 + mNoise(p * 2.63 + 19.7) * 0.34; }

  /* the field sampled once for albedo/roughness and then reused by the bump, so
     the three terms describe the same surface instead of three unrelated ones */
  float gMicro = 0.5;
  vec2 gMicroUv = vec2(0.0);
  vec2 gDetailUv = vec2(0.0);
  float gDetail = 0.5;
`,S=`
  {
    gMicroUv = vMicroPos.xz * uMicroScale + vMicroPos.y * 0.37;
    gMicro = mGrain(gMicroUv);

    /* ---- painted detail: the real surface, where one exists ----
       Projected onto whichever world plane the face is most parallel to, so a
       wall, a floor and a trunk each get an unstretched tile from one sample
       instead of three. The tile size is per family (metres), which is why the
       linen weave and the bark plate can both be right. */
    if (uMicroDetailOn > 0.001 && uMicroAmt > 0.001) {
      vec3 dN = normalize(vMicroN);
      float ax = abs(dN.x), ay = abs(dN.y), az = abs(dN.z);
      vec2 dUv = (ax > ay && ax > az) ? vMicroPos.zy
                : (ay > az) ? vMicroPos.xz
                : vMicroPos.xy;
      gDetailUv = dUv * uMicroDetailScale;
      gDetail = mDetail(gDetailUv);
      /* the scan takes over most of the grain, and the noise that is left keeps
         two copies of the same tile from lining up across a street */
      gMicro = mix(gMicro, gDetail, uMicroDetailOn * 0.88);
      /* crevices hold less light: this is the term that gives a rock face its
         readable relief from more than a metre away */
      diffuseColor.rgb *= mix(1.0, 0.80 + 0.40 * gDetail, uMicroDetailOn * uMicroAmt);
    }
    diffuseColor.rgb *= 1.0 + (gMicro - 0.5) * uMicroGrain * uMicroAmt;

    /* ---- macro: the value drift of a large face ---- */
    /* Keyed on size in metres rather than on the family's feature scale: a wall,
       a barrel and a rock all weather at roughly the same scale, and this is the
       band the eye reads from across a street, so it has to survive much
       further out than the grain (a third of a stop of tonal drift is still
       visible at 90 m; fine grain is mush by 40). */
    float macroFade = 1.0 - smoothstep(24.0, 90.0, distance(vMicroPos, cameraPosition));
    if (uMicroMacro > 0.001 && uMicroAmt > 0.001 && macroFade > 0.001) {
      float mBroad = mNoise(vMicroPos.xz * 0.26 - vMicroPos.y * 0.11 + 41.0);
      float mClose = mNoise(vMicroPos.xz * 0.72 + vMicroPos.y * 0.21);
      float macroV = mix(mClose, mBroad, 0.55);
      diffuseColor.rgb *= 1.0 + (macroV - 0.5) * uMicroMacro * uMicroAmt * macroFade;

      /* run-off: fast across the surface, slow down it, so the bands hang
         downward on a wall and never on a floor or a roof */
      float streak = mNoise(vec2((vMicroPos.x + vMicroPos.z) * 2.7, vMicroPos.y * 0.12));
      streak = smoothstep(0.54, 0.86, streak);
      float vertical = 1.0 - abs(normalize(vMicroN).y);
      diffuseColor.rgb *= 1.0 - streak * vertical * 0.17 * uMicroAmt * macroFade;
    }

    /* ---- flow: hair and fur read by direction, not by grain ---- */
    if (uMicroFlow > 0.001 && uMicroAmt > 0.001) {
      /* fast around the body, slow up it: the streaks hang downward and never
         wrap into a bulls-eye the way two 2D octaves alone would */
      float flowA = mNoise(vec2((vMicroPos.x + vMicroPos.z) * 7.0, vMicroPos.y * 1.6));
      float flowB = mNoise(vec2((vMicroPos.x + vMicroPos.z) * 17.0 + 13.0, vMicroPos.y * 3.4));
      float flow = mix(flowA, flowB, 0.45);
      diffuseColor.rgb *= 1.0 + (flow - 0.5) * uMicroFlow * 0.30 * uMicroAmt;
    }
  }`,P=`
  {
    roughnessFactor = clamp(roughnessFactor + (gMicro - 0.5) * uMicroRough * uMicroAmt, 0.02, 1.0);
  }`,N=`
  {
    float microFade = 1.0 - smoothstep(9.0, 42.0, distance(vMicroPos, cameraPosition));
    if (uMicroBump > 0.001 && microFade > 0.001) {
      float e = 0.12;
      vec3 nW = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
      /* the procedural gradient, in noise units */
      vec3 gradW = vec3(mGrain(gMicroUv + vec2(e, 0.0)) - mGrain(gMicroUv),
                        0.0,
                        mGrain(gMicroUv + vec2(0.0, e)) - mGrain(gMicroUv)) / e;
      /* the painted gradient, converted to world units: one texel of a 512-texel
         tile is 1/512 of tileMetres, so the difference is multiplied by
         512/tileMetres to sit on the same scale as the noise term */
      if (uMicroDetailOn > 0.001) {
        float tx = 1.0 / 512.0;
        float c0 = mDetail(gDetailUv);
        vec3 gradD = vec3(mDetail(gDetailUv + vec2(tx, 0.0)) - c0,
                          0.0,
                          mDetail(gDetailUv + vec2(0.0, tx)) - c0) / tx / 512.0 * uMicroDetailWorld;
        gradW = mix(gradW, gradD, uMicroDetailOn);
      }
      vec3 tilted = normalize(nW - gradW * (uMicroBump * uMicroAmt * microFade * 0.35));
      normal = normalize((viewMatrix * vec4(tilted, 0.0)).xyz);
    }
  }`,z=`
  if (uMicroSheen > 0.001 && uMicroAmt > 0.001) {
    vec3 shN = normalize((vec4(normalize(normal), 0.0) * viewMatrix).xyz);
    vec3 shV = normalize(cameraPosition - vMicroPos);
    float shF = abs(dot(shN, shV));
    float ring = smoothstep(0.42, 0.62, shF) * (1.0 - smoothstep(0.62, 0.88, shF));
    totalEmissiveRadiance += diffuseColor.rgb * (ring * uMicroSheen * uMicroAmt);
  }`;function n(e,a,r){return typeof e!="string"||e.indexOf(a)===-1?{src:e,ok:!1}:{src:e.replace(a,`${a}
${r}`),ok:!0}}const t={on:u,detail:d,level:1,painted:0,mapped:0,families:{}},g=e=>!!e&&(e.isMeshStandardMaterial||e.isMeshPhysicalMaterial||e.isMeshToonMaterial);function A(e,a="stone"){if(!u||!g(e)||e.userData&&e.userData.microPainted||e.isMeshBasicMaterial)return e;const r=v[a]||v.stone,i={uMicroAmt:m,uMicroScale:{value:r.scale},uMicroBump:{value:r.bump},uMicroGrain:{value:r.grain},uMicroRough:{value:r.rough},uMicroMacro:{value:r.macro!=null?r.macro:.18},uMicroFlow:{value:r.flow!=null?r.flow:0},uMicroSheen:{value:r.sheen!=null?r.sheen:0},uMicroDetail:{value:w()},uMicroDetailOn:{value:0},uMicroDetailScale:{value:1},uMicroDetailWorld:{value:512}};let c=null;try{c=d?D(a):null}catch{c=null}c&&c.texture&&(i.uMicroDetail.value=c.texture,i.uMicroDetailOn.value=1,i.uMicroDetailScale.value=1/c.tile,i.uMicroDetailWorld.value=512/c.tile);const l=e.onBeforeCompile,f=e.customProgramCacheKey;return e.onBeforeCompile=(o,x)=>{if(typeof l=="function"&&l.call(e,o,x),!o||!o.vertexShader||!o.fragmentShader)return;Object.keys(i).forEach(h=>{o.uniforms[h]=i[h]});let s=n(o.vertexShader,"#include <common>",y);o.vertexShader=s.src,s=n(o.vertexShader,"#include <skinning_vertex>",M),s.ok||(s=n(o.vertexShader,"#include <begin_vertex>",M)),o.vertexShader=s.src,o.fragmentShader=n(o.fragmentShader,"#include <common>",b).src,o.fragmentShader=n(o.fragmentShader,"#include <color_fragment>",S).src,o.fragmentShader=n(o.fragmentShader,"#include <roughnessmap_fragment>",P).src,o.fragmentShader=n(o.fragmentShader,"#include <normal_fragment_maps>",N).src,o.fragmentShader=n(o.fragmentShader,"#include <emissivemap_fragment>",z).src},e.customProgramCacheKey=()=>`micro-v3-${a}`+(typeof f=="function"?":"+f.call(e):""),e.userData||(e.userData={}),e.userData.microPainted=!0,e.userData.microSurface={family:a,uniforms:i},i.uMicroDetailOn.value>0&&(t.mapped+=1),e.needsUpdate=!0,t.painted+=1,t.families[a]=(t.families[a]||0)+1,e}function O(e,a="hide"){if(!u||!e||typeof e.traverse!="function")return 0;let r=0;return e.traverse(i=>{if(!i.isMesh||i.userData.isOutline)return;const c=Array.isArray(i.material)?i.material:[i.material];for(const l of c){if(!g(l))continue;const f=l.userData&&l.userData.microPainted;A(l,a),f||(r+=1)}}),r}const p={ultra:1.2,high:1,medium:.9,smooth:.75,low:0};function U(e){const a=p[e]!=null?p[e]:1;return m.value=u?a:0,t.level=m.value,m.value}function C(){return{on:t.on,paintedMaps:t.detail,level:+t.level.toFixed(2),painted:t.painted,mapped:t.mapped,families:{...t.families}}}function k(e){return e&&e.userData&&e.userData.microSurface&&e.userData.microSurface.uniforms||null}export{v as MICRO_FAMILIES,m as microLevel,C as microSurfaceStats,k as microSurfaceUniforms,A as paintMicroSurface,O as paintMicroSurfaceTree,U as setMicroSurfaceMode};
