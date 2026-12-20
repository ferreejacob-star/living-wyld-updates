import*as e from"three";const Q=new e.Vector3,k={forest:{x:200,mist:.85,glades:[[-16,10],[12,26],[-24,-22],[26,-8],[2,-30]]},sea:{x:250,mist:.6,glades:[[-30,12],[26,18],[-8,-26],[10,-14]]},underground:{x:225,mist:.4,glades:[[0,0],[-14,8],[16,-6]]}},G={cyan:3135688,violet:10121184,seafoam:7660208};function j(a){let h=a>>>0;return()=>(h=h*1664525+1013904223>>>0,h/4294967296)}function R(){const a=new e.CylinderGeometry(.03,.045,.22,5,1);a.translate(0,.11,0);const h=new e.SphereGeometry(.13,8,4,0,Math.PI*2,0,Math.PI*.55);return h.scale(1,.72,1),h.translate(0,.22,0),{stem:a,cap:h}}function V(){const a=new e.CircleGeometry(.3,16);return a.rotateX(-Math.PI/2),a}let B=null;function L(){if(B)return B;const a=64,h=new Uint8Array(a*a*4);for(let A=0;A<a;A++)for(let b=0;b<a;b++){const w=(b+.5)/a*2-1,T=(A+.5)/a*2-1,D=Math.min(1,Math.sqrt(w*w+T*T)),C=Math.round(255*Math.pow(1-D,1.6)),f=(A*a+b)*4;h[f]=C,h[f+1]=C,h[f+2]=C,h[f+3]=255}return B=new e.DataTexture(h,a,a,e.RGBAFormat),B.needsUpdate=!0,B}function X(a,h,A,b=null){const w={zones:{},lights:[],mats:[],motes:[],mist:[]},T=new e.DirectionalLight(10470632,0);T.position.set(-30,62,-40),T.castShadow=!1,a.add(T),w.lights.push(T);const{stem:D,cap:C}=R();for(const[f,i]of Object.entries(k)){if(A&&A[f]===!1)continue;const n=j(f.length*7331+17),x=b&&Number.isFinite(b[f])?b[f]:i.x,y=Object.keys(G),S={flora:[],motes:[],mist:[],mats:[],pools:[]},O={0:[],1:[],2:[]},W=[];for(let t=0;t<i.glades.length;t++){const[o,m]=i.glades[t],l=x+o,u=m,d=O[t%3];for(let s=0;s<26;s++){const c=n()*Math.PI*2,v=Math.pow(n(),.65)*5.2,g=l+Math.cos(c)*v,r=u+Math.sin(c)*v;let p=0;try{p=h(g,r)}catch{p=0}d.push([g,p,r,.75+n()*.9,n()*6.283,.8+n()*.5])}for(let s=0;s<6;s++){const c=n()*6.283,v=n()*4.4,g=l+Math.cos(c)*v,r=u+Math.sin(c)*v;let p=0;try{p=h(g,r)}catch{p=0}W.push([g,p,r,1+n()])}}const I=new e.Matrix4,U=new e.Quaternion,z=new e.Vector3,N=new e.Vector3,q=new e.Vector3(0,1,0);Object.entries(O).forEach(([t,o])=>{if(!o.length)return;const m=G[y[Number(t)]],l=new e.MeshStandardMaterial({color:1713190,roughness:.9,metalness:0,emissive:new e.Color(m).multiplyScalar(.72),emissiveIntensity:0});l.userData.nightGlow=.38;const u=new e.MeshStandardMaterial({color:2764848,roughness:1,metalness:0,emissive:new e.Color(m).multiplyScalar(.22),emissiveIntensity:0});S.mats.push(l,u);const d=new e.InstancedMesh(C,l,o.length),s=new e.InstancedMesh(D,u,o.length);o.forEach((c,v)=>{N.set(c[0],c[1]+.015,c[2]),U.setFromAxisAngle(q,c[4]),z.set(c[3],c[3]*c[5],c[3]),I.compose(N,U,z),d.setMatrixAt(v,I),s.setMatrixAt(v,I)}),d.instanceMatrix.needsUpdate=!0,s.instanceMatrix.needsUpdate=!0,d.frustumCulled=!1,s.frustumCulled=!1,a.add(d,s),S.flora.push(d,s)});const E=new e.MeshStandardMaterial({color:1845798,roughness:1,metalness:0,emissive:new e.Color(G.seafoam),emissiveIntensity:0,transparent:!0,opacity:.55,depthWrite:!1,alphaMap:L()});E.userData.nightGlow=.3,S.mats.push(E);const P=new e.InstancedMesh(V(),E,W.length);W.forEach((t,o)=>{N.set(t[0],t[1]+.02,t[2]),U.setFromAxisAngle(q,t[3]*2.1),z.set(t[3],1,t[3]),I.compose(N,U,z),P.setMatrixAt(o,I)}),P.instanceMatrix.needsUpdate=!0,P.frustumCulled=!1,a.add(P),S.flora.push(P);const M=[];for(let t=0;t<i.glades.length;t++){const[o,m]=i.glades[t],l=x+o,u=m;let d=0;try{d=h(l,u)}catch{d=0}M.push([l,d,u,7.2+n()*2.4,t%3,n()*6.283]),M.push([l+(n()-.5)*4.2,d,u+(n()-.5)*4.2,3.1+n()*1.5,(t+1)%3,n()*6.283])}if(M.length){const t=new e.PlaneGeometry(1,1).rotateX(-Math.PI/2),o=new e.InstancedBufferGeometry;t.index&&o.setIndex(t.index),o.setAttribute("position",t.attributes.position),o.setAttribute("uv",t.attributes.uv),o.instanceCount=M.length;const m=new Float32Array(M.length*3),l=new Float32Array(M.length),u=new Float32Array(M.length*3),d=new Float32Array(M.length),s=new Float32Array(M.length),c=new e.ShaderMaterial({transparent:!0,depthWrite:!1,blending:e.AdditiveBlending,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,uniforms:{uTime:{value:0},uNight:{value:0},uCore:{value:new e.Color(15269876)}},vertexShader:`
          uniform float uTime;
          attribute vec3 aPos;
          attribute float aScale;
          attribute float aRot;
          attribute vec3 aTint;
          attribute float aSeed;
          varying vec2 vUv;
          varying vec3 vTint;
          varying float vBreath;
          void main() {
            vUv = uv;
            vTint = aTint;
            /* very slow breath, never fully out */
            vBreath = 0.72 + 0.28 * sin(uTime * 0.55 + aSeed);
            /* the quad lying in the ground plane, scaled and yawed about its own
               centre, then moved to the pool's spot */
            vec3 q = position * vec3(aScale, 1.0, aScale);
            float c = cos(aRot), s = sin(aRot);
            vec3 r = vec3(q.x * c - q.z * s, q.y, q.x * s + q.z * c);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(r + aPos, 1.0);
          }`,fragmentShader:`
          uniform float uNight;
          uniform vec3 uCore;
          varying vec2 vUv;
          varying vec3 vTint;
          varying float vBreath;
          void main() {
            vec2 d = vUv - 0.5;
            float r = clamp(length(d) * 2.0, 0.0, 1.0);
            float halo = 1.0 - r;
            halo *= halo;
            float core = pow(halo, 3.0);
            float a = (halo * 0.34 + core * 0.66) * uNight * vBreath;
            if (a < 0.003) discard;
            gl_FragColor = vec4(mix(vTint, uCore, core * 0.30), a * 0.38);
          }`});M.forEach((g,r)=>{u[r*3]=g[0],u[r*3+1]=g[1]+.045,u[r*3+2]=g[2],d[r]=g[3],s[r]=g[5];const p=new e.Color(G[y[g[4]]]);m[r*3]=p.r,m[r*3+1]=p.g,m[r*3+2]=p.b,l[r]=g[5]}),o.setAttribute("aPos",new e.InstancedBufferAttribute(u,3)),o.setAttribute("aScale",new e.InstancedBufferAttribute(d,1)),o.setAttribute("aRot",new e.InstancedBufferAttribute(s,1)),o.setAttribute("aTint",new e.InstancedBufferAttribute(m,3)),o.setAttribute("aSeed",new e.InstancedBufferAttribute(l,1));const v=new e.Mesh(o,c);v.frustumCulled=!1,v.renderOrder=1,a.add(v),S.flora.push(v),S.pools.push(c)}if((f==="sea"?[[520,.7,16],[380,.35,9]]:[[700,1,20],[480,.6,12],[260,.35,7]]).forEach(([t,o,m],l)=>{const u=new Float32Array(t*3),d=new Float32Array(t),s=j(f.length*977+l*131+5);for(let r=0;r<t;r++){const p=s()*Math.PI*2,F=i.glades[Math.floor(s()*i.glades.length)],_=Math.pow(s(),.7)*11+s()*20;u[r*3]=x+F[0]+Math.cos(p)*_,u[r*3+1]=.35+s()*m*o,u[r*3+2]=F[1]+Math.sin(p)*_,d[r]=s()}const c=new e.BufferGeometry;c.setAttribute("position",new e.BufferAttribute(u,3)),c.setAttribute("aSeed",new e.BufferAttribute(d,1));const v=new e.ShaderMaterial({transparent:!0,depthWrite:!1,blending:e.AdditiveBlending,uniforms:{uTime:{value:0},uNight:{value:0},uScale:{value:26+l*9},uWarm:{value:new e.Color(l%2?16770736:14090180)}},vertexShader:`
          uniform float uTime, uScale; attribute float aSeed; varying float vBlink; varying float vSeed;
          void main() {
            /* drift, bob and blink are all shader-side: no CPU physics */
            vec3 p = position;
            p.x += sin(uTime * (0.11 + aSeed * 0.13) + aSeed * 31.0) * 1.6;
            p.z += cos(uTime * (0.09 + aSeed * 0.11) + aSeed * 17.0) * 1.6;
            p.y += sin(uTime * (0.5 + aSeed * 0.7) + aSeed * 9.0) * 0.22;
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            gl_Position = projectionMatrix * mv;
            gl_PointSize = uScale * (0.55 + aSeed * 0.8) / max(1.0, -mv.z);
            vBlink = 0.35 + 0.65 * pow(max(0.0, sin(uTime * (0.8 + aSeed * 1.6) + aSeed * 42.0)), 6.0);
            vSeed = aSeed;
          }`,fragmentShader:`
          uniform float uNight; uniform vec3 uWarm; varying float vBlink; varying float vSeed;
          void main() {
            vec2 d = gl_PointCoord - 0.5;
            float m = smoothstep(0.5, 0.06, length(d));
            if (m <= 0.001) discard;
            vec3 c = mix(uWarm, vec3(0.62, 1.0, 0.86), step(0.62, vSeed));
            gl_FragColor = vec4(c, m * vBlink * uNight * 0.85);
          }`}),g=new e.Points(c,v);g.frustumCulled=!1,a.add(g),S.motes.push(v)}),i.mist>0)for(let t=0;t<2;t++){const o=new e.PlaneGeometry(280,280,1,1).rotateX(-Math.PI/2),m=new e.ShaderMaterial({transparent:!0,depthWrite:!1,side:e.DoubleSide,uniforms:{uTime:{value:0},uNight:{value:0},uDensity:{value:i.mist},uTint:{value:new e.Color(8231096)},uSeed:{value:t*3.7}},vertexShader:`
            varying vec2 vUv; varying vec3 vW;
            void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz;
              gl_Position = projectionMatrix * viewMatrix * w; }`,fragmentShader:`
            uniform float uTime, uNight, uDensity, uSeed; uniform vec3 uTint;
            varying vec2 vUv; varying vec3 vW;
            float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
            float noise(vec2 p){
              vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
              return mix(mix(hash(i), hash(i + vec2(1,0)), f.x),
                         mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y);
            }
            void main(){
              /* slow two-octave drift; the pale tint is moonlight on the vapour */
              vec2 p = vUv * 7.0 + vec2(uTime * 0.012 + uSeed, uTime * 0.008 - uSeed);
              float n = noise(p) * 0.6 + noise(p * 2.3 + 4.0) * 0.4;
              float edge = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x)
                         * smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
              /* and it has to be gone before its own far edge, or the plane draws a
                 ruled line across the horizon */
              float far = smoothstep(200.0, 70.0, length(cameraPosition - vW));
              float a = smoothstep(0.42, 0.85, n) * edge * far * uNight * uDensity * 0.22;
              if (a < 0.004) discard;
              gl_FragColor = vec4(uTint, a);
            }`}),l=new e.Mesh(o,m);l.position.set(x,.55+t*1.05,0),l.renderOrder=2,a.add(l),S.mist.push(m)}w.zones[f]=S}return w.setNight=f=>{const i=Math.max(0,Math.min(1,f||0));for(const n of w.lights)n.intensity=.55*i;for(const[n,x]of Object.entries(w.zones)){for(const y of x.mats)y.emissiveIntensity=(y.userData.nightGlow||.52)*i;for(const y of x.motes)y.uniforms.uNight.value=i;for(const y of x.mist)y.uniforms.uNight.value=i;for(const y of x.pools)y.uniforms.uNight.value=i;for(const y of x.flora)y.visible=i>.02}w.night=i},w.update=f=>{for(const i of Object.values(w.zones)){for(const n of i.motes)n.uniforms.uTime.value=f;for(const n of i.mist)n.uniforms.uTime.value=f;for(const n of i.pools)n.uniforms.uTime.value=f}},w.setNight(0),w}export{X as buildNight};
