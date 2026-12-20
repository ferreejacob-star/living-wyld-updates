import*as f from"three";const C={value:0},W=`
  varying vec3 vDetailWorldPos;
  varying vec3 vDetailWorldNormal;`,g=`
  {
    vec4 dDetailPos = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      dDetailPos = instanceMatrix * dDetailPos;
    #endif
    vDetailWorldPos = (modelMatrix * dDetailPos).xyz;
    /* the normal attribute is declared by three's vertex prefix on every
       material, while objectNormal only exists on the lit ones (meshbasic
       pulls in beginnormal_vertex only under USE_ENVMAP), so use it directly */
    vDetailWorldNormal = normalize(mat3(modelMatrix) * normal);
  }`,z=`
  varying vec3 vDetailWorldPos;
  varying vec3 vDetailWorldNormal;

  uniform float uDetailTime;
  uniform float uDetailCracks;
  uniform vec3 uDetailCrackColor;
  uniform float uDetailCrackGlow;
  uniform float uDetailWet;
  uniform float uDetailWetRoughness;
  uniform float uDetailMacro;
  uniform float uDetailPatch;   /* [402-3] broad painted patches */
  uniform float uDetailMoss;
  uniform vec3 uDetailMossTint;
  uniform float uDetailGlint;
  uniform float uDetailScale;
  uniform float uDetailBump;

  float dHash(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  float dNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = dHash(i);
    float b = dHash(i + vec2(1.0, 0.0));
    float c = dHash(i + vec2(0.0, 1.0));
    float d = dHash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  float dFbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      v += a * dNoise(p);
      p = p * 2.03 + 17.1;
      a *= 0.5;
    }
    return v;
  }

  /* the ground's own relief, sampled by the bump: clods at roughly a third of
     a metre and grit at a tenth of one. Fixed world scales, deliberately not
     uDetailScale \u2014 that dial is the albedo pattern's size, while soil lumps are
     the same size in every region. */
  float dGroundH(vec2 p) {
    return dNoise(p * 2.7) * 0.62 + dNoise(p * 8.3 + 13.0) * 0.38;
  }

  /* the wet patches are read twice (albedo and roughness in different chunks),
     so this is kept to two octaves and recomputed rather than stored */
  float dWetMask(vec2 dxz) {
    float n = dNoise(dxz * 0.08 * uDetailScale + 7.0) * 0.62
            + dNoise(dxz * 0.21 * uDetailScale + 41.0) * 0.38;
    return smoothstep(0.50, 0.78, n) * clamp(uDetailWet, 0.0, 1.0);
  }`,M=`
  {
    vec2 dxz = vDetailWorldPos.xz;

    /* ---- macro: the ground is not one colour at one scale ---- */
    float macroN = dFbm(dxz * 0.05 * uDetailScale);
    float macroWide = dNoise(dxz * 0.011 * uDetailScale + 31.0);
    float dry = smoothstep(0.36, 0.72, macroWide);
    vec3 coolSoil = vec3(0.84, 0.90, 0.98);
    vec3 warmSoil = vec3(1.12, 1.03, 0.88);
    vec3 macroTint = mix(coolSoil, warmSoil, dry) * (0.86 + 0.28 * macroN);
    diffuseColor.rgb *= mix(vec3(1.0), macroTint, clamp(uDetailMacro * 2.2, 0.0, 1.0));
    /* [BUILD 404] THE PAINTED GROUND. Three broad bands of colour over one
       another, each with a soft edge, and nothing fine underneath: at any
       distance the floor reads as a painted surface with big patches, not as
       one tiled photograph. */
    float p1 = smoothstep(0.30, 0.40, macroWide);
    float p2 = smoothstep(0.56, 0.68, macroWide);
    float patchTone = mix(mix(0.93, 1.07, p1), 0.89, p2);
    diffuseColor.rgb *= mix(vec3(1.0), vec3(patchTone), clamp(uDetailPatch, 0.0, 1.0));

    /* ---- wet: darker where it is damp, so the sheen has something to sit on ---- */
    float wetMask = dWetMask(dxz);
    diffuseColor.rgb *= 1.0 - 0.35 * wetMask;

    /* ---- moss on what faces the sky (only when asked for) ---- */
    if (uDetailMoss > 0.001) {
      float mn = dNoise(dxz * 0.35 * uDetailScale) * 0.65
               + dNoise(dxz * 1.10 * uDetailScale + 7.0) * 0.35;
      float slope = clamp(vDetailWorldNormal.y + (mn - 0.5) * 0.55, 0.0, 1.0);
      float mossMask = smoothstep(0.60, 0.94, slope) * clamp(uDetailMoss, 0.0, 1.0);
      vec3 mossCol = mix(diffuseColor.rgb, uDetailMossTint, 0.58) * (0.80 + mn * 0.40);
      diffuseColor.rgb = mix(diffuseColor.rgb, mossCol, mossMask);
    }
  }`,N=`
  {
    float wetMask = dWetMask(vDetailWorldPos.xz);
    roughnessFactor = mix(roughnessFactor, uDetailWetRoughness, clamp(wetMask, 0.0, 1.0));
  }`,G=`
  {
    vec2 dxz = vDetailWorldPos.xz;

    /* ridged fbm: the crest of the noise field is a vein. Thresholded hard so
       only a couple of percent of the ground is lit; a second, much lower
       frequency field keeps the veins in a few regions instead of webbing the
       whole world evenly. */
    float ridge = 1.0 - abs(dFbm(dxz * 0.09 * uDetailScale) - 0.5) * 2.0;
    /* thresholds measured offline against this exact noise field: 0.982-0.998
       lights ~2.7% of the ground, with ~1% of it reading as a hot vein */
    float veins = smoothstep(0.982, 0.998, ridge);
    float field = dNoise(dxz * 0.02 * uDetailScale + 53.0) * 0.7
                + dNoise(dxz * 0.055 * uDetailScale + 11.0) * 0.3;
    veins *= smoothstep(0.40, 0.66, field);

    float pulse = 0.75 + 0.25 * sin(uDetailTime * 1.7 + dxz.x * 0.3 + dxz.y * 0.17);
    float hot = smoothstep(0.995, 1.0, ridge) * veins;

    totalEmissiveRadiance += uDetailCrackColor * (veins * uDetailCracks * uDetailCrackGlow * pulse);
    /* a white-hot core inside the widest cracks: this is the part that blooms
       hardest, and it is what makes a crack read as molten rather than painted */
    totalEmissiveRadiance += vec3(1.0, 0.66, 0.32) * (hot * uDetailCracks * uDetailCrackGlow * pulse * 0.9);
  }`,P=`
  if (uDetailGlint > 0.001) {
    vec2 gc = vDetailWorldPos.xz * 23.0;
    vec2 gid = floor(gc);
    vec2 gf = fract(gc) - 0.5;
    /* jitter the point inside its cell so the sparkles do not read as a lattice */
    vec2 goff = vec2(dHash(gid + 11.3), dHash(gid + 27.7)) - 0.5;
    float gcell = dHash(gid);
    float gdot = 1.0 - smoothstep(0.0, 0.26, length(gf - goff * 0.7));
    float gup = smoothstep(0.55, 0.88, vDetailWorldNormal.y);
    float gfar = 1.0 - smoothstep(14.0, 36.0, length(vDetailWorldPos - cameraPosition));
    float gtw = 0.55 + 0.45 * sin(uDetailTime * 2.6 + gcell * 61.0);
    /* 0.28% of cells carry a crystal: about one and a half per square metre,
       and the dot mask takes another bite out of that, so the field reads as
       snow catching a low sun rather than as glitter thrown over the ground */
    float gspark = step(0.9972, gcell) * gdot * gup * gfar * gtw;
    totalEmissiveRadiance += vec3(0.80, 0.90, 1.0) * (gspark * uDetailGlint);
  }`,T=`
  {
    float gbFade = 1.0 - smoothstep(11.0, 40.0, distance(vDetailWorldPos, cameraPosition));
    if (uDetailBump > 0.001 && gbFade > 0.001) {
      float ge = 0.09;
      vec2 gp = vDetailWorldPos.xz;
      float gh0 = dGroundH(gp);
      float ghx = dGroundH(gp + vec2(ge, 0.0));
      float ghz = dGroundH(gp + vec2(0.0, ge));
      vec3 gnW = normalize(vDetailWorldNormal);
      vec3 ggrad = vec3(ghx - gh0, 0.0, ghz - gh0) / ge;
      vec3 gtilt = normalize(gnW - ggrad * (uDetailBump * gbFade * 0.16));
      /* [BUILD 337] STRATA. Soil has clods; rock has beds. Where the ground
         turns steep it is stone laid down in layers, and each layer wears back
         at its own rate \u2014 so a shelf every ~14 cm of world height, contoured by
         the same noise field, and only on the faces. The perturbation goes
         along the slope, which is what makes the light step across a band
         instead of merely brightening it. Grass and the flat road are
         untouched. */
      float gRock = smoothstep(0.18, 0.46, 1.0 - clamp(gnW.y, 0.0, 1.0));
      if (gRock > 0.001) {
        float gBand = sin(vDetailWorldPos.y * 44.0 + dNoise(gp * 0.45) * 6.2831);
        vec3 gSlope = vec3(-gnW.x, 0.0, -gnW.z);
        float gLen = max(1e-4, length(gSlope));
        gtilt = normalize(gtilt + (gSlope / gLen) * (gBand * 0.20 * gRock * gbFade));
      }
      normal = normalize((viewMatrix * vec4(gtilt, 0.0)).xyz);
    }
  }`;function l(t,e,a){return typeof t!="string"||t.indexOf(e)===-1?{src:t,ok:!1}:{src:t.replace(e,`${e}
${a}`),ok:!0}}function _(t,{cracks:e=.55,crackColor:a=16738846,crackGlow:s=1.8,wet:h=.45,wetRoughness:v=.28,macro:m=.22,patch:D=.45,moss:p=0,mossTint:x=4151852,glint:k=0,bump:w=.85,scale:S=1}={}){if(!t||!t.isMaterial||t.userData&&t.userData.detailPainted)return t;const n={uDetailTime:C,uDetailCracks:{value:e},uDetailCrackColor:{value:new f.Color(a)},uDetailCrackGlow:{value:s},uDetailWet:{value:h},uDetailWetRoughness:{value:v},uDetailMacro:{value:m},uDetailPatch:{value:D},uDetailMoss:{value:p},uDetailMossTint:{value:new f.Color(x)},uDetailGlint:{value:k},uDetailBump:{value:w},uDetailScale:{value:S}},d=t.onBeforeCompile,c=t.customProgramCacheKey;return t.onBeforeCompile=(o,y)=>{if(typeof d=="function"&&d.call(t,o,y),!o||!o.vertexShader||!o.fragmentShader)return;Object.keys(n).forEach(u=>{o.uniforms[u]=n[u]});let b=l(o.vertexShader,"#include <common>",W);o.vertexShader=b.src;let r=l(o.vertexShader,"#include <fog_vertex>",g);r.ok||(r=l(o.vertexShader,"#include <worldpos_vertex>",g)),r.ok&&(o.vertexShader=r.src);let i=l(o.fragmentShader,"#include <common>",z);o.fragmentShader=i.src,i=l(o.fragmentShader,"#include <color_fragment>",M),o.fragmentShader=i.src,i=l(o.fragmentShader,"#include <roughnessmap_fragment>",N),o.fragmentShader=i.src,i=l(o.fragmentShader,"#include <normal_fragment_maps>",T),o.fragmentShader=i.src,i=l(o.fragmentShader,"#include <emissivemap_fragment>",P),o.fragmentShader=i.src,n.uDetailCracks.value>0&&(i=l(o.fragmentShader,"#include <emissivemap_fragment>",G),o.fragmentShader=i.src)},t.customProgramCacheKey=()=>`ground-detail-${n.uDetailCracks.value>0?1:0}-${typeof c=="function"?c.call(t):""}`,t.userData||(t.userData={}),t.userData.detailPainted=!0,t.userData.groundDetailUniforms=n,t.needsUpdate=!0,t}function R(t){return t&&t.userData&&t.userData.groundDetailUniforms||null}function E(t,e={}){const a=R(t);if(!a)return!1;const s=e.cracks!==void 0&&e.cracks>0!=a.uDetailCracks.value>0;return e.cracks!==void 0&&(a.uDetailCracks.value=e.cracks),e.crackGlow!==void 0&&(a.uDetailCrackGlow.value=e.crackGlow),e.crackColor!==void 0&&a.uDetailCrackColor.value.set(e.crackColor),e.wet!==void 0&&(a.uDetailWet.value=e.wet),e.wetRoughness!==void 0&&(a.uDetailWetRoughness.value=e.wetRoughness),e.macro!==void 0&&(a.uDetailMacro.value=e.macro),e.patch!==void 0&&(a.uDetailPatch.value=e.patch),e.moss!==void 0&&(a.uDetailMoss.value=e.moss),e.mossTint!==void 0&&a.uDetailMossTint.value.set(e.mossTint),e.glint!==void 0&&(a.uDetailGlint.value=e.glint),e.bump!==void 0&&(a.uDetailBump.value=e.bump),e.scale!==void 0&&(a.uDetailScale.value=e.scale),s&&(t.needsUpdate=!0),!0}export{C as groundDetailTime,R as groundDetailUniforms,_ as paintGroundDetail,E as setGroundDetail};
