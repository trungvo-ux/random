// One pooled system for everything small and see-through: lit puffs (baked light from six sides), fireballs, sparks, tracers, flashes, chips, flames, glows, sand.
// Drawn after the opaque world with a hand-made depth test, so nothing cuts a hard line into a wall. Two draws at most: what is behind a smoke, then what is in front.
import * as THREE from 'three'; import { airPars, airUniforms } from './air.js';
export const T = { PUFF: 0, BALL: 1, SPARK: 2, STAR: 3, PLUME: 4, CHIP: 5, FLAME: 6, GLOW: 7, WISP: 8, TRACE: 9 };
const F = 20;
export function createParticles(ctx, air, tex) {
  const low = ctx.quality.post !== 'full', N = low ? 700 : 1400, f = n => new Float32Array(n), S = {}; for (const k of ['x', 'y', 'z', 'vx', 'vy', 'vz', 'age', 'life', 's0', 's1', 'r', 'g', 'b', 'a', 'drag', 'grav', 'rot', 'spin', 'cell', 'type', 'in', 'turb', 'len', 'ax', 'ay', 'az', 'lr', 'lg', 'lb', 'sun', 'floor', 'delay', 'hold']) S[k] = f(N);
  let head = 0; const live = new Uint8Array(N), order = new Uint16Array(N), dist = f(N), behind = new Uint8Array(N);
  const u = { tA: { value: tex.a }, tB: { value: tex.b }, tS: { value: tex.s }, tN: { value: tex.n }, tD: { value: null }, res: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(.1, 400) }, sun: { value: new THREE.Vector3() }, sunE: { value: air.E }, time: { value: 0 }, ...airUniforms() };
  const mat = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 aP,aC,aX,aR,aA; varying vec2 vC; varying vec4 vCol,vR,vA; varying vec3 vV,vS; varying float vT,vZ; uniform vec3 sun;
    void main(){ vec2 c=position.xy; vC=c; vCol=aC; vR=aR; vA=aA; vT=aX.w; vZ=aP.w; float cs=cos(aR.x),sn=sin(aR.x); vec3 s=(viewMatrix*vec4(sun,0.)).xyz; vS=vec3(cs*s.x+sn*s.y,-sn*s.x+cs*s.y,s.z); vec4 v; int t=int(aX.w+.5);
      if(t==2||t==4||t==9){ vec4 a=viewMatrix*vec4(aP.xyz-aX.xyz,1.), b=viewMatrix*vec4(aP.xyz,1.); a.z=min(a.z,-.02); vec2 d=b.xy/-min(b.z,-.02)-a.xy/-a.z; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.); v=mix(a,b,c.x*.5+.5); float w=aP.w; if(t==9) w=max(w,.0011*-v.z); else if(t==2) w=max(w,.0007*-v.z); if(t==4){ vec2 e=vec2(-d.y,d.x); v.xy+=e*c.y*w; } else { v.xy+=vec2(-d.y,d.x)*c.y*w+d*c.x*w; } }
      else if(t==6){ vec3 w=aP.xyz; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); w+=r*c.x*aP.w*.80+vec3(0.,1.,0.)*(c.y*.5+.42)*aP.w*1.5+aX.xyz*(c.y*.5+.5); v=viewMatrix*vec4(w,1.); }
      else if(t==8){ vec3 d=normalize(vec3(aX.x,0.,aX.z)+1e-4); vec3 w=aP.xyz+d*c.x*aP.w*1.7+vec3(-d.z,0.,d.x)*c.y*aP.w*.8; v=viewMatrix*vec4(w,1.); }
      else if(t==5){ vec3 q=vec3(c*aP.w,0.); q=vec3(cs*q.x-sn*q.y,sn*q.x+cs*q.y,0.); float k=aX.x+aR.x*1.7; q=vec3(q.x,cos(k)*q.y,sin(k)*q.y); q.x*=.55+.45*cos(aR.x*.83+aX.y); v=viewMatrix*vec4(aP.xyz,1.); v.xyz+=q; }
      else { v=viewMatrix*vec4(aP.xyz,1.); v.xy+=vec2(cs*c.x-sn*c.y,sn*c.x+cs*c.y)*aP.w; }
      vV=v.xyz; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `precision highp float; varying vec2 vC; varying vec4 vCol,vR,vA; varying vec3 vV,vS; varying float vT,vZ; uniform sampler2D tA,tB,tS,tN,tD; uniform vec2 res,nf; uniform vec3 sunE; uniform float time; ${airPars()}
    float sceneZ(){ float d=texture2D(tD,gl_FragCoord.xy/res).r*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
    vec4 cell(float i,float j,float n){ vec2 q=clamp(vec2(vC.x*.5+.5,.5-vC.y*.5),.01,.99); return texture2D(tS,(vec2(i,j)+q)/n); }
    vec3 heat(float t){ return t<=0.?vec3(0.):vec3(1.,.36,.08)*smoothstep(0.,.35,t)+vec3(.9,.75,.22)*smoothstep(.25,.7,t)+vec3(.8,1.,1.1)*smoothstep(.62,1.,t); }
    void main(){ int t=int(vT+.5); float z=-vV.z, gap=sceneZ()-z, near=smoothstep(.04,t<=1?1.1:.35,z); vec4 o=vec4(0.);
      if(gap<0.) discard; 
      if(t<=1){ vec2 q=clamp(vec2(vC.x*.5+.5,.5-vC.y*.5),.01,.99); float s=clamp(t==0?.42+.58*vR.z:vR.z*.9+.1,0.,1.)*3., s0=min(floor(s),2.), v=mod(vR.y,4.); vec2 u0=(vec2(v,s0)+q)*.25,u1=u0+vec2(0.,.25); vec3 A=mix(texture2D(tA,u0).rgb,texture2D(tA,u1).rgb,s-s0),B=mix(texture2D(tB,u0).rgb,texture2D(tB,u1).rgb,s-s0);
        float soft=smoothstep(0.,1.,gap/(.12+vZ*.45)), a=smoothstep(.0,1.,B.b)*smoothstep(1.,.80,max(abs(vC.x),abs(vC.y)))*(t==0?.88:1.)*vCol.a*soft*near; if(a<.004) discard; vec3 w=vS*vS; float back=.18+1.5*pow(1.-B.b,1.5);
        float l=(vS.x>0.?A.r:A.g)*w.x+(vS.y>0.?A.b:B.r)*w.y+(vS.z>0.?B.g:back)*w.z; vec3 c=vCol.rgb*(sunE*vA.w*l*1.15+vA.rgb*(.34+.62*A.b+.10*B.r))*.3183;
        if(t==1){ float h=(1.-vR.z)*1.35-(1.-B.g)*.75-(1.-B.b)*.55*(.4+vR.z); h=clamp(h,0.,1.); c+=heat(h)*h*h*18.*vR.w; } o=vec4(c*a,a); }
      else if(t==2||t==9){ float x=vC.x*.5+.5, e=exp(-vC.y*vC.y*4.5)*(t==9?smoothstep(0.,.75,x)*(1.-smoothstep(.93,1.,x)):x*x*(1.-smoothstep(.9,1.,x))); o=vec4(vCol.rgb*e*vCol.a,0.); }
      else if(t==3){ vec3 s=cell(mod(vR.y,4.),0.,4.).rgb; o=vec4((heat(s.r*1.0)*s.r*vCol.rgb+vec3(1.,.95,.85)*s.b*1.2)*vCol.a*clamp(gap/.05+.35,0.,1.),0.); }
      else if(t==4){ vec3 s=cell(mod(vR.y,4.),1.,4.).rgb; o=vec4((heat(s.r*1.0)*s.r*vCol.rgb+vec3(1.,.95,.85)*s.b)*vCol.a,0.); }
      else if(t==5){ vec3 s=cell(mod(vR.y,4.),2.,4.).rgb; float a=smoothstep(.4,.6,s.r)*vCol.a; if(a<.01) discard; o=vec4(vCol.rgb*s.g*(sunE*vA.w*.45+vA.rgb*.8)*.3183*a,a); }
      else if(t==6){ float y=vC.y*.5+.5, x=vC.x; float sd=vR.y*.37; vec2 p=vec2(x*.32+sd,y*.42-time*1.05-sd*3.); float n=texture2D(tN,p).r, m=texture2D(tN,p*2.3+vec2(.2,-time*.7)).g; float wob=(n-.5)*.9*y; float wd=.80*pow(max(1.-y,0.),.55)*smoothstep(-.08,.12,y)+.02; float d=1.22-abs(x+wob)/wd; d=d+(n-.5)*1.5*(.35+y)+(m-.5)*1.5*(.3+y); d*=smoothstep(1.,.45,y+(m-.5)*.5)*smoothstep(1.,.7,abs(x)); float h=smoothstep(.10,1.35,d)*vCol.a*smoothstep(-.02,.16,y+(n-.5)*.18); float soft=clamp(gap/.15+.2,0.,1.)*near; vec3 c=mix(vec3(1.,.17,.02),vec3(1.,.56,.13),smoothstep(.15,.7,h)); c=mix(c,vec3(1.,.86,.52),smoothstep(.72,1.,h)); c=mix(c,vec3(.25,.35,1.)*.6,smoothstep(.12,.0,y)*.5); o=vec4(c*h*(.9+2.7*h*h)*soft,h*.38*soft); }
      else if(t==7){ float r=dot(vC,vC); float g=(exp(-r*26.)+.16*exp(-r*5.))*(1.-smoothstep(.5,1.,r)); o=vec4(vCol.rgb*g*vCol.a*clamp(gap/.4+.1,0.,1.)*smoothstep(.0,.6,z),0.); }
      else if(t==8){ vec2 q=vec2(vC.x*.5+.5,.5-vC.y*.5); float s=cell(mod(vR.y,4.),3.,4.).r; float n=texture2D(tN,vec2(q.x*.9-time*.25,q.y*.6+vR.y*.3)).r; float a=s*smoothstep(.3,.75,n)*vCol.a*near*smoothstep(1.,.3,dot(vC,vC)); o=vec4(vCol.rgb*(sunE*vA.w*.75+vA.rgb*.9)*.3183*a,a); }
      if(o.a>0.) o.rgb=FX_FOG(o.rgb/o.a,vV)*o.a; if(!(dot(o,o)>0.)) discard; gl_FragColor=o; }` });
  const mk = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const ib = new THREE.InstancedInterleavedBuffer(new Float32Array(N * F), F, 1); ib.setUsage(THREE.DynamicDrawUsage); ['aP', 'aC', 'aX', 'aR', 'aA'].forEach((n, i) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4))); g.instanceCount = 0; const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.matrixAutoUpdate = false; const sc = new THREE.Scene(); sc.matrixWorldAutoUpdate = false; sc.add(m); return { scene: sc, mesh: m, g, ib, n: 0 }; };
  const back = mk(), front = mk(); let lr = 2, lg = 2.3, lb = 2.8, ls = 1, count = 0;
  const api = { S, T, u, N, back, front, mat, get count() { return count; },
    light(x, y, z) { const a = air.at(x, y, z); lr = a.r; lg = a.g; lb = a.b; ls = air.lit(x, y, z); return ls; }, // everything spawned until the next call is lit as if it were here
    setLight(r, g, b, s) { lr = r; lg = g; lb = b; ls = s; },
    // returns the slot, so the caller can fine-tune fields: S.drag[i] = ..
    add(type, x, y, z, vx, vy, vz, life, s0, s1, r, g, b, a) { let i = head, best = 0, bk = -1; for (let k = 0; k < 24; k++) { const j = (head + k) % N; if (!live[j]) { i = j; break; } const q = S.age[j] / S.life[j]; if (q > bk) { bk = q; best = j; } if (k === 23) i = best; } head = (i + 1) % N; live[i] = 1;
      S.x[i] = x; S.y[i] = y; S.z[i] = z; S.vx[i] = vx; S.vy[i] = vy; S.vz[i] = vz; S.age[i] = 0; S.life[i] = life; S.s0[i] = s0; S.s1[i] = s1; S.r[i] = r; S.g[i] = g; S.b[i] = b; S.a[i] = a; S.type[i] = type; S.drag[i] = 0; S.grav[i] = 0; S.rot[i] = Math.random() * 6.283; S.spin[i] = 0; S.cell[i] = Math.random() * 1000 | 0; S.in[i] = 0; S.turb[i] = 0; S.len[i] = .02; S.ax[i] = S.ay[i] = S.az[i] = 0; S.lr[i] = lr; S.lg[i] = lg; S.lb[i] = lb; S.sun[i] = ls; S.floor[i] = -1e3; S.delay[i] = 0; S.hold[i] = 0; return i; },
    clear() { live.fill(0); },
    update(dt, cam, smokes, wind) { u.time.value += dt; let n = 0; const cx = cam.x, cy = cam.y, cz = cam.z;
      for (let i = 0; i < N; i++) { if (!live[i]) continue; if (S.delay[i] > 0) { S.delay[i] -= dt; continue; } const age = S.age[i] += dt; if (age >= S.life[i]) { live[i] = 0; continue; } const t = S.type[i];
        if (t !== T.TRACE) { const d = Math.exp(-S.drag[i] * dt); S.vx[i] *= d; S.vz[i] *= d; S.vy[i] = S.vy[i] * d + S.grav[i] * dt; if (S.turb[i]) { const q = S.turb[i] * dt, ph = age * 1.7 + i; S.vx[i] += (Math.sin(ph * 1.3 + S.y[i] * 1.9) + wind.x * .5) * q; S.vy[i] += Math.sin(ph * 1.1 + S.x[i] * 1.7) * q * .5; S.vz[i] += (Math.cos(ph * .9 + S.x[i] * 2.1) + wind.z * .5) * q; } }
        S.x[i] += S.vx[i] * dt; S.y[i] += S.vy[i] * dt; S.z[i] += S.vz[i] * dt; S.rot[i] += S.spin[i] * dt;
        if (S.y[i] < S.floor[i]) { S.y[i] = S.floor[i]; if (t === T.CHIP || t === T.SPARK) { S.vy[i] *= -.32; S.vx[i] *= .55; S.vz[i] *= .55; S.spin[i] *= .5; if (Math.abs(S.vy[i]) < .35) { S.vy[i] = 0; S.spin[i] = 0; S.vx[i] *= .5; S.vz[i] *= .5; } } else S.vy[i] = Math.abs(S.vy[i]) * .15; }
        const x = S.x[i] - cx, y = S.y[i] - cy, z = S.z[i] - cz, D = Math.sqrt(x * x + y * y + z * z); dist[i] = D; behind[i] = 0; for (let s = 0; s < smokes.length; s++) { const m = smokes[s]; if (!m.on) continue; const ox = m.cx - cx, oy = m.cy - cy, oz = m.cz - cz, b = (ox * x + oy * y + oz * z) / Math.max(D, 1e-4), q = ox * ox + oy * oy + oz * oz - b * b, r = m.rad * .82; if (q < r * r && D > b - Math.sqrt(r * r - q)) { behind[i] = 1; break; } } order[n++] = i; }
      count = n; const ord = order.subarray(0, n); ord.sort((a, b) => dist[b] - dist[a]); back.n = front.n = 0;
      for (let k = 0; k < n; k++) { const i = ord[k], W = behind[i] ? back : front, A = W.ib.array, o = W.n++ * F, q = S.age[i] / S.life[i], t = S.type[i], e = 1 - (1 - q) * (1 - q) * (1 - q); let al = S.a[i]; if (S.in[i]) al *= Math.min(1, q / S.in[i]); const h = S.hold[i]; if (t !== T.CHIP) al *= q > h ? 1 - (q - h) / (1 - h) : 1; else al *= Math.min(1, (1 - q) * 6);
        A[o] = S.x[i]; A[o + 1] = S.y[i]; A[o + 2] = S.z[i]; A[o + 3] = S.s0[i] + (S.s1[i] - S.s0[i]) * e; A[o + 4] = S.r[i]; A[o + 5] = S.g[i]; A[o + 6] = S.b[i]; A[o + 7] = al;
        if (t === T.SPARK || t === T.TRACE && S.len[i] > 0) { const l = t === T.TRACE ? Math.min(S.age[i], S.len[i]) : S.len[i]; A[o + 8] = S.vx[i] * l; A[o + 9] = S.vy[i] * l; A[o + 10] = S.vz[i] * l; } else { A[o + 8] = S.ax[i]; A[o + 9] = S.ay[i]; A[o + 10] = S.az[i]; } A[o + 11] = t;
        A[o + 12] = S.rot[i]; A[o + 13] = S.cell[i]; A[o + 14] = q; A[o + 15] = t === T.BALL ? S.len[i] : 0; A[o + 16] = S.lr[i]; A[o + 17] = S.lg[i]; A[o + 18] = S.lb[i]; A[o + 19] = S.sun[i]; }
      for (const W of [back, front]) { W.g.instanceCount = W.n; if (W.n) { W.ib.clearUpdateRanges(); W.ib.addUpdateRange(0, W.n * F); W.ib.needsUpdate = true; } } }
  };
  return api;
}
