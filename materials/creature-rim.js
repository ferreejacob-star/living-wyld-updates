import*as S from"three";const y=`
  uniform vec3 uRimColor;
  uniform vec3 uRimShade;
  uniform float uRimPower;
  uniform float uRimStrength;
  uniform float uRimClamp;
  uniform float uRimHeight;
`,x=`
  {
    /* view-space normal and eye vector: both are already in the standard,
       physical and toon shaders, so nothing extra has to be passed down from
       the vertex stage (which also keeps instancing working untouched) */
    vec3 rimN = normalize(normal);
    vec3 rimV = normalize(vViewPosition);
    float rimFacing = clamp(dot(rimN, rimV), 0.0, 1.0);
    float rimEdge = pow(1.0 - rimFacing, uRimPower);

    /* up-facing surfaces get the warm sun tint, everything else the cool fill */
    float rimUp = smoothstep(-0.20, 0.60, rimN.y);
    vec3 rimTint = mix(uRimShade, uRimColor, rimUp);
    rimTint *= 1.0 + uRimHeight * rimUp;

    /* do not double-bloom something that is already emitting */
    float rimGuard = 1.0 - clamp(max(emissive.r, max(emissive.g, emissive.b)), 0.0, 1.0) * 0.6;

    vec3 rimAdd = rimTint * (rimEdge * uRimStrength * rimGuard);
    gl_FragColor.rgb += min(rimAdd, vec3(uRimClamp));
  }
`,w=["#include <tonemapping_fragment>"],D=["#include <fog_fragment>","#include <dithering_fragment>","#include <opaque_fragment>"],p=(e,i)=>{if(e&&e.isColor)return e.clone();if(e!=null)try{return new S.Color(e)}catch{}return new S.Color(i)};function M(e,i,f){/* build 528: a toon material has no vViewPosition and no `normal` at
   opaque_fragment, so the rim block failed to compile. Standard and physical
   only; toon already carries its own rim in anime-character.js. */if(!e||!e.isMaterial||!e.isMeshStandardMaterial&&!e.isMeshPhysicalMaterial||e.userData&&e.userData.rimPainted)return!1;const m=p(i.rimColor,16765600),s=p(i.rimColorShade,7309055),a=Math.max(.25,Number(i.rimPower)||2.6),r=Math.max(0,Number(i.rimStrength)||.85),g=Math.max(.01,Number(i.rimClamp)||.28),l=Number(i.heightTint)||0,R=Math.max(0,Number(i.emissiveLift)||0),h={uRimColor:{value:m},uRimShade:{value:s},uRimPower:{value:a},uRimStrength:{value:r},uRimClamp:{value:g},uRimHeight:{value:l}},c=e.onBeforeCompile,t=e.customProgramCacheKey;return e.onBeforeCompile=(n,v)=>{if(typeof c=="function"&&c.call(e,n,v),!n||typeof n.fragmentShader!="string")return;Object.keys(h).forEach(u=>{n.uniforms[u]=h[u]});let o=n.fragmentShader;const C="#include <common>";if(o.indexOf(C)===-1)return;o=o.replace(C,`${C}
${y}`);let d=!1;for(const u of w)if(o.indexOf(u)!==-1){o=o.replace(u,`${x}
${u}`),d=!0;break}if(!d){for(const u of D)if(o.indexOf(u)!==-1){o=o.replace(u,`${u}
${x}`),d=!0;break}}d&&(n.fragmentShader=o,R>0&&n.uniforms.emissive&&n.uniforms.emissive.value&&(h.__lift=n.uniforms.emissive.value))},e.customProgramCacheKey=()=>`creature-rim-v1-${typeof t=="function"?t.call(e):""}`,e.userData||(e.userData={}),e.userData.rimPainted=!0,e.userData.creatureRim={rimColor:m,rimPower:a,rimStrength:r,uniforms:h},e.needsUpdate=!0,f.materials.push(e),!0}function P(e,{rimColor:i=16765600,rimColorShade:f=7309055,rimPower:m=2.6,rimStrength:s=.85,emissiveLift:a=.06,heightTint:r=0,rimClamp:g=.28}={}){const l={meshes:0,patched:0,materials:[]};if(!e||typeof e.traverse!="function")return l;const R={rimColor:i,rimColorShade:f,rimPower:m,rimStrength:s,emissiveLift:a,heightTint:r,rimClamp:g};e.traverse(t=>{if(!t.isMesh&&!t.isSkinnedMesh)return;l.meshes+=1;const n=Array.isArray(t.material)?t.material:[t.material];for(const v of n)M(v,R,l)&&(l.patched+=1)}),e.userData||(e.userData={});const c=(e.userData.creatureRim&&Array.isArray(e.userData.creatureRim.materials)?e.userData.creatureRim.materials:[]).slice();for(const t of l.materials)c.indexOf(t)===-1&&c.push(t);return e.userData.creatureRim={rimColor:p(i,16765600),rimPower:m,rimStrength:s,materials:c},l}function b(e,i={}){const f=e&&e.userData&&e.userData.creatureRim&&e.userData.creatureRim.materials||[];let m=0;for(const s of f){const a=s.userData&&s.userData.creatureRim;if(!a||!a.uniforms)continue;const r=a.uniforms;i.rimColor!=null&&r.uRimColor.value.set(i.rimColor),i.rimColorShade!=null&&r.uRimShade.value.set(i.rimColorShade),i.rimPower!=null&&(r.uRimPower.value=Math.max(.25,i.rimPower),a.rimPower=i.rimPower),i.rimStrength!=null&&(r.uRimStrength.value=Math.max(0,i.rimStrength),a.rimStrength=i.rimStrength),i.rimClamp!=null&&(r.uRimClamp.value=Math.max(.01,i.rimClamp)),i.heightTint!=null&&(r.uRimHeight.value=i.heightTint),m+=1}return m}export{P as applyCreatureRim,b as setCreatureRim};
