import*as a from"three";const v=[[.47,.4,.52],[.86,.78,.78],[1,.98,.96]];function k(){const e=new Uint8Array(v.length*4);v.forEach((l,o)=>{e[o*4+0]=Math.round(l[0]*255),e[o*4+1]=Math.round(l[1]*255),e[o*4+2]=Math.round(l[2]*255),e[o*4+3]=255});const n=new a.DataTexture(e,3,1,a.RGBAFormat);return n.minFilter=a.NearestFilter,n.magFilter=a.NearestFilter,n.generateMipmaps=!1,n.needsUpdate=!0,n.colorSpace=a.SRGBColorSpace,n}const g=k();let C=0;const h={dir:new a.Vector3(-.55,.24,.36).normalize(),gain:1},y={value:h.dir},d={value:1};function R(e,n){e&&y.value.copy(e),typeof n=="number"&&(d.value=n,h.gain=n)}const w=e=>Math.min(1,Math.max(0,e));function x(e,n={}){const{rimColor:l=new a.Color(16757606),rimPower:o=3.2,rimIntensity:m=.85}=n,f=w(e?.roughness??.7),r=w(e?.metalness??0),u=e?.envMapIntensity??1,p=e?.emissiveIntensity??1,s=new a.MeshToonMaterial({color:e?.color?e.color.clone():new a.Color(16777215),map:e?.map||null,normalMap:e?.normalMap||null,normalScale:e?.normalScale?e.normalScale.clone():void 0,aoMap:e?.aoMap||null,aoMapIntensity:e?.aoMapIntensity??1,alphaMap:e?.alphaMap||null,emissive:e?.emissive?e.emissive.clone():new a.Color(0),emissiveMap:e?.emissiveMap||null,emissiveIntensity:p,gradientMap:g,vertexColors:!!e?.vertexColors,transparent:!!e?.transparent,opacity:e?.opacity??1,alphaTest:e?.alphaTest??0,side:e?.side??a.FrontSide});return s.userData.surface={roughness:f,metalness:r,envMapIntensity:u},s.onBeforeCompile=i=>{i.uniforms.uRimColor={value:l},i.uniforms.uRimPower={value:o},i.uniforms.uRimIntensity={value:m},i.uniforms.uKeyDir=y,i.uniforms.uKeyGain=d,i.uniforms.uMatRough={value:f},i.uniforms.uMatMetal={value:r},i.uniforms.uMatEnv={value:u},i.vertexShader=i.vertexShader.replace("#include <common>",`#include <common>
varying vec3 vWyldNormalW;`).replace("#include <beginnormal_vertex>",`#include <beginnormal_vertex>
         vWyldNormalW = normalize(mat3(modelMatrix) * objectNormal);`),/* build 528: a toon shader has no vViewPosition, so the rim block below failed
   to compile. Leave that shader alone; the cel ramp still does its work. */
i.fragmentShader=i.fragmentShader.indexOf("vViewPosition")===-1?i.fragmentShader:i.fragmentShader.replace("#include <common>",`#include <common>
         varying vec3 vWyldNormalW;
         uniform vec3 uRimColor;
         uniform vec3 uKeyDir;
         uniform float uRimPower;
         uniform float uRimIntensity;
         uniform float uMatRough;
         uniform float uMatMetal;
         uniform float uMatEnv;
         uniform float uKeyGain;`).replace("#include <opaque_fragment>",`
        {
          // vViewPosition points at the camera, normal is view-space
          float facing = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          float fresnel = pow(1.0 - facing, uRimPower);
          outgoingLight += uRimColor * fresnel * uRimIntensity;

          /* [GFX PASS] the two things cel shading throws away and a creature
             needs: a hard specular crest where the key light hits, and a
             grazing sheen on polished surfaces. Both are gated on metalness,
             so cloth, hide and bone stay utterly matte \u2014 the flat look is the
             material, not the shader. Sharp for armour and shell (roughness
             0.35 -> exponent ~52), broad and dull for rough hide (0.9 -> ~6),
             which is what keeps a horn from reading like a plastic cone. */
          vec3 nW = normalize(vWyldNormalW);
          float ndl = max(dot(nW, uKeyDir), 0.0);
          float gloss = mix(90.0, 5.0, uMatRough);
          float crest = pow(ndl, gloss) * (0.55 + uMatMetal * 1.5) * uMatEnv;
          float sheen = pow(1.0 - facing, 2.0) * uMatMetal * 0.22 * uMatEnv;
          /* uKeyGain is the live key light: 1 in daylight, a moon hint after
             dark, 0 when there is none at all. Both the crest and the grazing
             sheen ride it, so a kin in the dark is matte rather than wearing a
             daytime glint. */
          outgoingLight += vec3(1.0, 0.94, 0.86) * ((crest * 0.22 + sheen) * uKeyGain);
        }
        #include <opaque_fragment>`)},s.customProgramCacheKey=()=>`anime-${o}-${m}`,s}function S({color:e=2495504,thickness:n=.018}={}){const l=new a.MeshBasicMaterial({color:e,side:a.BackSide});return l.onBeforeCompile=o=>{o.uniforms.uThickness={value:n},o.vertexShader=o.vertexShader.replace("#include <common>",`#include <common>
uniform float uThickness;`).replace("#include <begin_vertex>",`#include <begin_vertex>
         transformed += normalize(normal) * uThickness;`)},l.customProgramCacheKey=()=>`outline-${n}`,l}function I(e,{color:n=2495504,thickness:l=.018,skip:o=null}={}){if(!e||e.userData.outlined)return 0;const m=S({color:n,thickness:l});let f=0;return e.traverse(r=>{if(!r.isMesh||r.userData.isOutline||o&&o(r))return;const u=r.isSkinnedMesh?new a.SkinnedMesh(r.geometry,m):new a.Mesh(r.geometry,m);r.isSkinnedMesh&&u.bind(r.skeleton,r.bindMatrix),u.userData.isOutline=!0,u.frustumCulled=!0,u.raycast=()=>{},r.add(u),f++}),e.userData.outlined=!0,f}function D(e,n={}){const{rimColor:l=new a.Color(16757606),rimPower:o=3.2,rimIntensity:m=.85,outline:f=!0,outlineColor:r=2495504,outlineThickness:u=.018,skip:p=null}=n,s=f?S({color:r,thickness:u}):null;let i=0,M=0;return e.traverse(t=>{if(!(!t.isMesh||t.userData.isOutline)&&!(p&&p(t))&&(Array.isArray(t.material)?t.material=t.material.map(c=>x(c,{rimColor:l,rimPower:o,rimIntensity:m})):t.material&&(t.material=x(t.material,{rimColor:l,rimPower:o,rimIntensity:m})),t.castShadow=!0,t.receiveShadow=!0,i++,s)){const c=t.isSkinnedMesh?new a.SkinnedMesh(t.geometry,s):new a.Mesh(t.geometry,s);t.isSkinnedMesh&&c.bind(t.skeleton,t.bindMatrix),c.userData.isOutline=!0,c.frustumCulled=!1,c.raycast=()=>{},t.add(c),M++}}),s&&(e.userData.outlined=!0),C++,{converted:i,outlines:M}}export{g as ANIME_RAMP,h as KEY_LIGHT,I as addOutlines,D as applyAnimeStyle,x as createAnimeMaterial,S as makeOutlineMaterial,R as setKeyLight};
