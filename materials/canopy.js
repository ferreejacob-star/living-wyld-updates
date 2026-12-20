const c={value:1},p=!/[?&]canopy=0/.test(typeof location<"u"?location.search:""),d=`
varying vec3 vCanopyPos;
varying vec3 vCanopyN;`,m=`
  {
    vec4 canopyP = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      canopyP = instanceMatrix * canopyP;
    #endif
    vCanopyPos = (modelMatrix * canopyP).xyz;
    /* the world normal travels with it: vViewPosition, the obvious way to get a
       view vector, does not exist in MeshToonMaterial's fragment shader, and a
       crown that ever ships toon would then fail to compile */
    vec3 canopyN = normal;
    #ifdef USE_INSTANCING
      canopyN = mat3(instanceMatrix) * canopyN;
    #endif
    vCanopyN = normalize(mat3(modelMatrix) * canopyN);
  }`,C=`
  varying vec3 vCanopyPos;
  varying vec3 vCanopyN;
  uniform float uCanopyAmt;
  uniform float uCanopyMix;
  uniform float uCanopyRim;

  /* Dave Hoskins' sine-free hash: this shader is evaluated on the biggest
     surface in a forest shot, so no transcendentals */
  float cHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float cNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(cHash(i), cHash(i + vec2(1.0, 0.0)), f.x),
               mix(cHash(i + vec2(0.0, 1.0)), cHash(i + vec2(1.0, 1.0)), f.x), f.y);
  }`,x=`
  if (uCanopyAmt > 0.001 && uCanopyMix > 0.001) {
    vec3 cp = vCanopyPos;
    float c1 = cNoise(cp.xz * 1.05 + cp.y * 0.60);
    float c2 = cNoise(cp.xz * 2.90 - cp.y * 1.70 + 17.0);
    float clump = c1 * 0.62 + c2 * 0.38;
    clump = smoothstep(0.26, 0.80, clump);

    float fade = 1.0 - smoothstep(26.0, 70.0, distance(cp, cameraPosition));
    /* cooler and greener in the gaps, warmer and lighter on the lit faces */
    vec3 clumped = mix(diffuseColor.rgb * vec3(0.70, 0.80, 0.68),
                       diffuseColor.rgb * vec3(1.11, 1.07, 0.85), clump);
    diffuseColor.rgb = mix(diffuseColor.rgb, clumped, fade * uCanopyMix * uCanopyAmt);
  }`,h=`
  if (uCanopyAmt > 0.001 && uCanopyRim > 0.001) {
    vec3 cView = normalize(cameraPosition - vCanopyPos);
    float cFres = pow(1.0 - clamp(abs(dot(normalize(vCanopyN), cView)), 0.0, 1.0), 2.4);
    totalEmissiveRadiance += diffuseColor.rgb * (cFres * uCanopyRim * uCanopyAmt);
  }`;function t(e,n,i){return typeof e!="string"||e.indexOf(n)===-1?{src:e,ok:!1}:{src:e.replace(n,`${n}
${i}`),ok:!0}}const a={on:p,level:1,painted:0},g=e=>!!e&&(e.isMeshStandardMaterial||e.isMeshPhysicalMaterial||e.isMeshToonMaterial);function S(e,{mix:n=.85,rim:i=.16}={}){if(!p||!g(e)||e.isMeshBasicMaterial||e.userData&&e.userData.canopyPainted)return e;const r={uCanopyAmt:c,uCanopyMix:{value:n},uCanopyRim:{value:i}},f=e.onBeforeCompile,u=e.customProgramCacheKey;return e.onBeforeCompile=(o,y)=>{if(typeof f=="function"&&f.call(e,o,y),!o||!o.vertexShader||!o.fragmentShader)return;Object.keys(r).forEach(l=>{o.uniforms[l]=r[l]});let s=t(o.vertexShader,"#include <common>",d);o.vertexShader=s.src,s=t(o.vertexShader,"#include <begin_vertex>",m),o.vertexShader=s.src,o.fragmentShader=t(o.fragmentShader,"#include <common>",C).src,o.fragmentShader=t(o.fragmentShader,"#include <color_fragment>",x).src,o.fragmentShader=t(o.fragmentShader,"#include <emissivemap_fragment>",h).src},e.customProgramCacheKey=()=>"canopy-v1"+(typeof u=="function"?":"+u.call(e):""),e.userData||(e.userData={}),e.userData.canopyPainted=!0,e.userData.canopy={uniforms:r},e.needsUpdate=!0,a.painted+=1,e}function M(e){return e&&e.userData&&e.userData.canopy&&e.userData.canopy.uniforms||null}const v={ultra:1.2,high:1,medium:.9,smooth:.75,low:0};function N(e){const n=v[e]!=null?v[e]:1;return c.value=p?n:0,a.level=c.value,c.value}function P(){return{on:a.on,level:+a.level.toFixed(2),painted:a.painted}}export{c as canopyLevel,P as canopyStats,M as canopyUniforms,S as paintCanopy,N as setCanopyLevel};
