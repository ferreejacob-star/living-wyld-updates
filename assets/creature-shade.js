import*as a from"three";const g={night:{value:0}};function F(e){g.night.value=Math.max(0,Math.min(1,Number(e)||0))}const b=`
varying vec3 vWyldPos;
varying vec3 vWyldNor;
uniform float uWyldClump;
uniform float uWyldBreak;
uniform float uWyldRim;
uniform float uWyldNight;
uniform vec3 uWyldWarm;
uniform vec3 uWyldCool;
float wyldHash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
float wyldNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(wyldHash(i), wyldHash(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(wyldHash(i + vec3(0.0, 1.0, 0.0)), wyldHash(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(wyldHash(i + vec3(0.0, 0.0, 1.0)), wyldHash(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(wyldHash(i + vec3(0.0, 1.0, 1.0)), wyldHash(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
`,N=`
  vec4 wyldW = modelMatrix * vec4(transformed, 1.0);
  vWyldPos = wyldW.xyz;
  vWyldNor = normalize(mat3(modelMatrix) * objectNormal);
`,x=`${N}`;import{styleForKin as k}from"./kin-families.js?v=508";const _=`
float wyldHash(vec3 v) {
  return fract(sin(dot(v, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
float wyldNoise(vec3 v) {
  vec3 i = floor(v), f = fract(v);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(wyldHash(i), wyldHash(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(wyldHash(i + vec3(0.0, 1.0, 0.0)), wyldHash(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(wyldHash(i + vec3(0.0, 0.0, 1.0)), wyldHash(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(wyldHash(i + vec3(0.0, 1.0, 1.0)), wyldHash(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
`,S=`
varying vec3 vWyldPos;
varying vec3 vWyldNor;
uniform vec3 uWyldWarm;
uniform vec3 uWyldCool;
uniform vec3 uWyldDeep;
uniform vec3 uWyldTrim;
uniform vec3 uWyldGlow;
uniform float uWyldNight;
uniform float uWyldRim;
uniform float uWyldGrit;
`,H=(()=>{try{return!/[?&]style=0/.test(location.search)}catch{return!0}})();function D(e,f){if(!H||!e||e.userData&&e.userData.wyldStyle||e.isMeshBasicMaterial||e.isShaderMaterial)return e;const l=f||{},n=k(l.species||l.id,l.stage,l.rec),o=n.rank,d=l.role==="dark"?"dark":l.role==="pale"?"pale":"hide",t=d==="pale"?.16:d==="dark"?-.14:0,c=o<=1?2:o===2||o===3?3:4,m=o<=1?.16:o===2?.24:o===3?.32:.42,u=o>=3?.06+(o-3)*.05:0,y=new a.Color(n.warm),p=new a.Color(n.cool),s=new a.Color(n.deep),r=new a.Color(n.trim),v=new a.Color(n.glow),w="wyldstyle-"+n.family+"-"+o+"-"+d,h=e.onBeforeCompile;e.onBeforeCompile=(i,C)=>{h&&h(i,C),i.uniforms.uWyldWarm={value:y},i.uniforms.uWyldCool={value:p},i.uniforms.uWyldDeep={value:s},i.uniforms.uWyldTrim={value:r},i.uniforms.uWyldGlow={value:v},i.uniforms.uWyldNight=g.night,i.uniforms.uWyldRim={value:l.rim==null?.26:l.rim},i.uniforms.uWyldGrit={value:l.grit==null?.05:l.grit},i.vertexShader=i.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vWyldPos;
varying vec3 vWyldNor;`).replace("#include <begin_vertex>",`#include <begin_vertex>
`+x),i.fragmentShader=i.fragmentShader.replace("#include <common>",`#include <common>
`+S+_).replace("#include <color_fragment>",`#include <color_fragment>
  float wyldUp = clamp(vWyldNor.y * 0.5 + 0.5 + ${t.toFixed(2)}, 0.0, 1.0);
  float wyldBand = clamp(floor(wyldUp * ${c.toFixed(1)}) / ${(c-1).toFixed(1)}, 0.0, 1.0);
  {
    /* the gouache gradient: cool in the recess, warm in the sun, flat between */
    vec3 wyldGrade = mix(uWyldCool, uWyldWarm, wyldBand);
    /* [348] TINT, NEVER DIM. The first pass multiplied the base colour by 0.60
       in the lower block and a character in the cliff's shadow came out almost
       black \u2014 the one thing the brief forbids. The range is 0.86 to 1.04 now:
       the gouache gradient is a shift in hue and a light lift in the sun, not a
       change in how bright the world is. */
    diffuseColor.rgb *= mix(vec3(0.86), vec3(1.04), wyldBand);
    diffuseColor.rgb = mix(diffuseColor.rgb, wyldGrade, 0.18);
    /* the crease: only the deepest quarter takes the dark block, softly */
    float wyldCrease = smoothstep(0.26, 0.02, vWyldNor.y * 0.5 + 0.5 + ${t.toFixed(2)});
    diffuseColor.rgb = mix(diffuseColor.rgb, uWyldDeep, wyldCrease * 0.16);
    /* one wide, slow break-up where light meets shade \u2014 never micro-grit */
    float wyldSoft = wyldNoise(vWyldPos * 3.5) * 0.6 + wyldNoise(vWyldPos * 7.0) * 0.4;
    diffuseColor.rgb *= 1.0 + (wyldSoft - 0.5) * uWyldGrit;
  }`).replace("#include <opaque_fragment>",`#include <opaque_fragment>
  {
    float wyldFres = 1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
    float wyldEdge = pow(wyldFres, 2.2);
    float wyldLit = clamp(vWyldNor.y, 0.0, 1.0);
    vec3 wyldTrimTint = mix(uWyldCool, uWyldTrim, 0.35 + 0.65 * wyldLit);
    gl_FragColor.rgb += wyldTrimTint * wyldEdge * ${m.toFixed(2)} * uWyldRim;
    /* at Ascendant and up the edge also carries the family's light, faintly:
       this is what read as "ranked up" in the kit's reference frames */
    gl_FragColor.rgb += uWyldGlow * wyldEdge * ${u.toFixed(3)} * (1.0 + 0.5 * uWyldNight);
  }`)};const W=Object.prototype.hasOwnProperty.call(e,"customProgramCacheKey")?e.customProgramCacheKey:null;return e.customProgramCacheKey=()=>W?w+"|"+W.call(e):w,e.userData.wyldStyle=w,e.userData.wyldFamily=n.family,e.userData.wyldRank=o,e.needsUpdate=!0,e}function K(e,f){if(!e||e.userData&&e.userData.wyldShade||e.isMeshBasicMaterial||e.isShaderMaterial)return e;const l=f||{},n=l.clump==null?.18:l.clump,o=l.brk==null?.22:l.brk,d=l.rim==null?.32:l.rim,t=l.scale==null?24:l.scale,c=new a.Color(l.warm==null?16756838:l.warm),m=new a.Color(l.cool==null?7311320:l.cool),u="wyld-"+n+"-"+o+"-"+d+"-"+t,y=e.onBeforeCompile;e.onBeforeCompile=(r,v)=>{y&&y(r,v),r.uniforms.uWyldClump={value:n},r.uniforms.uWyldBreak={value:o},r.uniforms.uWyldRim={value:d},r.uniforms.uWyldNight=g.night,r.uniforms.uWyldWarm={value:c},r.uniforms.uWyldCool={value:m},r.vertexShader=r.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vWyldPos;
varying vec3 vWyldNor;`).replace("#include <begin_vertex>",`#include <begin_vertex>
`+x),r.fragmentShader=r.fragmentShader.replace("#include <common>",`#include <common>
`+b).replace("#include <color_fragment>",`#include <color_fragment>
  float wyldFur = wyldNoise(vWyldPos * ${t.toFixed(1)}) * 0.65
                + wyldNoise(vWyldPos * ${(t*2.7).toFixed(1)}) * 0.35;
  diffuseColor.rgb *= 1.0 + (wyldFur - 0.5) * uWyldClump * 2.0;`).replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
  {
    vec3 p = vWyldPos * ${(t*1.4).toFixed(1)};
    vec3 j = vec3(wyldNoise(p) - 0.5, wyldNoise(p + 17.3) - 0.5, wyldNoise(p + 41.7) - 0.5);
    normal = normalize(normal + j * uWyldBreak * 0.35);
  }`).replace("#include <opaque_fragment>",`#include <opaque_fragment>
  {
    float wyldFres = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 2.4);
    float wyldLit = clamp(dot(normalize(vWyldNor), normalize(vec3(0.35, 0.85, 0.4))), 0.0, 1.0);
    /* the side facing the light keeps the sky's own warmth; the whole rim drifts
       cold after dusk and comes back a little stronger, because an edge light
       has to work harder against a dark ground */
    vec3 wyldRimTint = mix(mix(uWyldCool, uWyldWarm, wyldLit), uWyldCool, uWyldNight * 0.55);
    gl_FragColor.rgb += wyldRimTint * wyldFres * uWyldRim * (1.0 + 0.30 * uWyldNight);
  }`)};const s=Object.prototype.hasOwnProperty.call(e,"customProgramCacheKey")?e.customProgramCacheKey:null;return e.customProgramCacheKey=()=>s?u+"|"+s.call(e):u,e.userData.wyldShade=1,e.needsUpdate=!0,e}export{K as applyCreatureShade,D as applyKinStyle,F as setCreatureNight};
