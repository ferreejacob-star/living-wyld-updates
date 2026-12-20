import*as l from"three";const i=Object.freeze({skin:0,cloth:1,leather:2,metal:3,hide:4}),v={value:new l.Vector3(-.55,.82,.36).normalize()},y={value:new l.Color(16761743)},g={value:new l.Color(6977680)},f={value:1},m={value:1},r={materials:0,kinds:{skin:0,cloth:0,leather:0,metal:0,hide:0}};function M(e={}){return e.sunDir&&e.sunDir.isVector3&&v.value.copy(e.sunDir).normalize(),e.sunColor&&e.sunColor.isColor&&y.value.copy(e.sunColor),e.ambient&&e.ambient.isColor&&g.value.copy(e.ambient),typeof e.day=="number"&&isFinite(e.day)&&(f.value=Math.max(0,Math.min(2,e.day))),typeof e.level=="number"&&isFinite(e.level)&&(m.value=Math.max(0,Math.min(1.5,e.level))),S()}function S(){return{materials:r.materials,kinds:{...r.kinds},day:f.value,level:m.value}}const x=`
varying vec3 vCsNormalW;
varying vec3 vCsPosW;`,N=`
  vCsNormalW = normalize((vec4(transformedNormal, 0.0) * viewMatrix).xyz);`,k=`
  vec4 csPos = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    csPos = instanceMatrix * csPos;
  #endif
  vCsPosW = (modelMatrix * csPos).xyz;`,K=`
uniform vec3 uCsSunDir;
uniform vec3 uCsSunColor;
uniform vec3 uCsAmbient;
uniform float uCsDay;
uniform float uCsLevel;
uniform float uCsKind;
uniform float uCsThin;
varying vec3 vCsNormalW;
varying vec3 vCsPosW;

/* Two crossed sines are a weave at 1.6 mm and a diamond mesh at 3 cm; the second
   octave is what keeps it from reading as corduroy. No texture, no derivative
   tricks \u2014 it has to be cheap on a phone fragment pipeline. */
vec3 csFabric(vec3 n, vec3 p, float amt) {
  float s = 620.0;
  float a = sin(p.x * s) * cos(p.z * s);
  float b = cos(p.y * s * 0.5) * sin(p.x * s + 1.7);
  float c = sin(p.z * s * 0.5 + 0.6) * cos(p.y * s);
  return normalize(n + vec3(a, b, c) * amt);
}`,L=`
  if (uCsKind > 0.5 && uCsKind < 1.5 && uCsLevel > 0.001) {
    float csNear = 1.0 - smoothstep(2.0, 14.0, length(vViewPosition));
    if (csNear > 0.001) {
      vec3 csW = csFabric(normalize(vCsNormalW), vCsPosW, 0.055 * csNear * uCsLevel);
      normal = normalize((vec4(csW, 0.0) * viewMatrix).xyz);
    }
  }`,A=`
  {
    vec3 csN = normalize(vCsNormalW);
    vec3 csEye = normalize(cameraPosition - vCsPosW);
    float csFace = clamp(dot(csN, csEye), 0.0, 1.0);
    float csNdl = dot(csN, uCsSunDir);
    float csKey = uCsDay * uCsLevel;
    float csAway = smoothstep(0.1, 1.0, -csNdl);

    if (uCsKind < 0.5) {
      /* skin: wrapped key light lifts the shadow band, and a back-scatter crown
         comes through thin parts (ears, nose) when the sun is behind them. Both
         are lifts of a few percent: enough to say 'flesh', not enough to move a
         toon band. */
      float wrap = clamp((csNdl + 0.45) / 1.45, 0.0, 1.0);
      float lift = smoothstep(0.0, 0.62, wrap) * 0.085;
      float back = pow(max(0.0, -csNdl), 2.5);
      outgoingLight += uCsSunColor * ((lift + back * (0.34 + 0.66 * uCsThin)) * (0.5 + 0.5 * csKey));
      outgoingLight += uCsAmbient * csAway * 0.03 * csKey;
    } else if (uCsKind < 1.5) {
      /* cloth: a soft fabric sheen on the grazing angles, plus the same small
         back fill, so a cloak seen from behind is cloth and not a cut-out */
      float fres = pow(1.0 - csFace, 3.0);
      outgoingLight += mix(uCsSunColor, uCsAmbient, 0.45) * fres * 0.14 * (0.4 + 0.6 * csKey);
      outgoingLight += uCsAmbient * csAway * 0.06 * csKey;
    } else if (uCsKind < 2.5) {
      /* leather: a tight, dark crest and a narrow sheen \u2014 never the wide plastic
         highlight that makes every strap look wet */
      float crest = pow(max(0.0, csNdl), 24.0);
      float sheen = pow(1.0 - csFace, 4.0);
      outgoingLight += uCsSunColor * (crest * 0.10 + sheen * 0.05) * csKey;
      outgoingLight += uCsAmbient * csAway * 0.05 * csKey;
    } else if (uCsKind < 3.5) {
      /* metal: one sharp crest from the key light and nothing else. No ambient
         term: metal in shadow is the sky's business, not this patch's. */
      float crest = pow(max(0.0, csNdl), 96.0);
      outgoingLight += uCsSunColor * crest * 0.32 * csKey;
    } else {
      /* hide: the back-scatter a fur or scale coat has when the sun is behind
         it, and a rim of the sky on the away side. This is the term that keeps
         a kin's back from going flat when it runs away from the camera. */
      float back = pow(max(0.0, -csNdl), 1.6);
      outgoingLight += mix(uCsAmbient, uCsSunColor, 0.25) * back * 0.09 * csKey;
      outgoingLight += uCsAmbient * csAway * 0.04 * csKey;
    }
  }`,D=e=>!!e&&(e.isMeshToonMaterial||e.isMeshStandardMaterial||e.isMeshPhysicalMaterial);function n(e,a,c){return typeof e!="string"||e.indexOf(a)===-1?null:e.replace(a,a+c)}function _(e,a="hide",c={}){if(!D(e)||e.userData&&e.userData.charSurface)return e;const h=Object.prototype.hasOwnProperty.call(i,a)?i[a]:i.hide,b=Math.max(0,Math.min(1,typeof c.thin=="number"?c.thin:.35)),u={uCsKind:{value:h},uCsThin:{value:b}},C=e.onBeforeCompile,d=Object.prototype.hasOwnProperty.call(e,"customProgramCacheKey")?e.customProgramCacheKey:null;e.onBeforeCompile=(t,w)=>{if(typeof C=="function"&&C.call(e,t,w),!t||!t.vertexShader||!t.fragmentShader)return;t.uniforms.uCsSunDir=v,t.uniforms.uCsSunColor=y,t.uniforms.uCsAmbient=g,t.uniforms.uCsDay=f,t.uniforms.uCsLevel=m,t.uniforms.uCsKind=u.uCsKind,t.uniforms.uCsThin=u.uCsThin;let o=n(t.vertexShader,"#include <common>",x);o&&(t.vertexShader=o),o=n(t.vertexShader,"#include <defaultnormal_vertex>",N),o&&(t.vertexShader=o),o=n(t.vertexShader,"#include <project_vertex>",k),o&&(t.vertexShader=o);let s=n(t.fragmentShader,"#include <common>",K);s&&(t.fragmentShader=s),s=n(t.fragmentShader,"#include <normal_fragment_maps>",L),s&&(t.fragmentShader=s),s=n(t.fragmentShader,"#include <opaque_fragment>",A),s&&(t.fragmentShader=s)},e.customProgramCacheKey=()=>"cs-v1"+(typeof d=="function"?":"+d.call(e):""),e.userData||(e.userData={}),e.userData.charSurface=a,e.userData.charSurfaceUniforms=u,e.needsUpdate=!0,r.materials+=1;const p=Object.keys(i).find(t=>i[t]===h)||"hide";return r.kinds[p]=(r.kinds[p]||0)+1,e}export{_ as applyCharacterSurface,S as characterSurfaceStats,M as setCharacterSurfaceEnv};
