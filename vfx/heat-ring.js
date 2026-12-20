import*as i from"three";const o=!/[?&]heat=0/.test(typeof location<"u"?location.search:""),s={value:0};let t=null,a=null,n=1;function h(){return t||(t=new i.CircleGeometry(1,44).rotateX(-Math.PI/2),t.userData=Object.assign({},t.userData,{shared:!0}),t)}function c(){return a||(a=new i.ShaderMaterial({transparent:!0,depthWrite:!1,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,blending:i.AdditiveBlending,uniforms:{uTime:s,uLevel:{value:1}},vertexShader:`
      varying vec2 vHeatUv;
      void main() {
        vHeatUv = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,fragmentShader:`
      uniform float uTime;
      uniform float uLevel;
      varying vec2 vHeatUv;

      float hHash(vec2 p) {
        vec3 p3 = fract(vec3(p.xyx) * 0.1031);
        p3 += dot(p3, p3.yzx + 33.33);
        return fract((p3.x + p3.y) * p3.z);
      }
      float hNoise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hHash(i), hHash(i + vec2(1.0, 0.0)), f.x),
                   mix(hHash(i + vec2(0.0, 1.0)), hHash(i + vec2(1.0, 1.0)), f.x), f.y);
      }

      void main() {
        float r = length(vHeatUv);
        if (r > 1.0) discard;
        if (uLevel < 0.001) discard;

        float ang = atan(vHeatUv.y, vHeatUv.x);
        /* the ring is measured in (angle, radius) so the noise runs around the
           circumference and does not pinch at the centre */
        vec2 rp = vec2(ang * 2.4, r * 3.0 - uTime * 0.55);
        float n = hNoise(rp) * 0.62 + hNoise(rp * 2.7 + 9.0) * 0.38;

        /* the rim of melted ground: a ragged annulus, not a drawn circle */
        float rimR = 0.60 + (n - 0.5) * 0.16;
        float rim = smoothstep(0.17, 0.0, abs(r - rimR)) * (0.55 + 0.45 * n);
        /* the wash under the body, brightest at the feet and gone by the rim */
        float wash = smoothstep(0.62, 0.03, r) * (0.45 + 0.55 * n);
        /* a slow breath, so it is alive without pulsing like a HUD marker */
        float breath = 0.86 + 0.14 * sin(uTime * 1.3 + n * 2.4);

        float heat = clamp(rim * 1.0 + wash * 0.42, 0.0, 1.0) * breath * uLevel;
        if (heat < 0.004) discard;

        /* ember ramp: deep red at the cold edge to gold in the core */
        vec3 warm = vec3(1.0, 0.26, 0.05);
        vec3 hot = vec3(1.0, 0.80, 0.40);
        vec3 col = mix(warm, hot, clamp(rim * n + wash * 0.5, 0.0, 1.0));
        /* the HDR lift lives on the thin core only: that is the part the bloom
           pass catches, and it is what makes the edge look like it is glowing
           rather than painted on */
        col *= 1.0 + smoothstep(0.75, 1.0, rim) * 1.1;

        gl_FragColor = vec4(col, heat * 0.34);
      }`}),a)}function u(r){return n=Math.max(0,Math.min(1,Number(r))),a&&(a.uniforms.uLevel.value=o?n:0),n}function v(){return{on:o,level:+n.toFixed(2)}}export{s as heatRingClock,v as heatRingStats,u as setHeatRingLevel};
