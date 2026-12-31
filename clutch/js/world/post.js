// From scene light to picture. lite: one resolve, a short bloom chain, an eye that adapts a little, one merge. full adds contact shade and sunlit dust in the air.
// The gun in hand (`overlay`) is drawn into the same HDR buffer after the depth is cleared, so it shares light, bloom, exposure and film curve.
// fx, all 0..1: flash (blinded: white, then the frozen last sight burning off), hurt, low (little health), scope, dead, fade. fx.calm = 1 makes flashes grey instead of white.
import * as THREE from 'three';
import { LIGHT_PARS, lightUniforms, P } from './light.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export function createPost(ctx) {
  const { renderer, scene, camera, quality: q } = ctx, gl = renderer.getContext(), full = q.post === 'full'; renderer.toneMapping = THREE.NoToneMapping;
  const ext = n => { try { return !!gl.getExtension(n); } catch { return false; } }; const hdr = ext('EXT_color_buffer_float') | ext('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType; ext('OES_texture_float_linear');
  let maxS = 0; try { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr === THREE.HalfFloatType ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES); maxS = s && s.length ? s[0] : 0; } catch {}
  const mk = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(w, h, { type: hdr, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }); t.texture.generateMipmaps = false; return t; }, near = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter };
  const main = mk(4, 4, { depthBuffer: true, samples: Math.min(q.msaa, maxS) }); { main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); main.depthTexture.minFilter = main.depthTexture.magFilter = THREE.NearestFilter; }
  const N = full ? 5 : 4, down = Array.from({ length: N }, () => mk(4, 4)), upT = Array.from({ length: N - 1 }, () => mk(4, 4)), eye = [mk(1, 1, near), mk(1, 1, near)], ghost = mk(4, 4), ao = full ? [mk(4, 4, { type: THREE.UnsignedByteType }), mk(4, 4, { type: THREE.UnsignedByteType })] : null, vol = full ? [mk(4, 4), mk(4, 4)] : null;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad); qs.matrixWorldAutoUpdate = false;
  const M = (fs, u, defines = {}, vs = VS) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }), V = v => ({ value: v }), v2 = () => V(new THREE.Vector2());
  const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, qc); };

  const mDown = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 S(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; return dot(c,vec3(1.))>=0.?min(c,vec3(24.)):vec3(0.); } float W(vec3 c){ return first>.5?1./(1.+max(c.r,max(c.g,c.b))):1.; }
    void main(){ vec3 a=S(vec2(-1,-1)),b=S(vec2(1,-1)),c=S(vec2(-1,1)),d=S(vec2(1,1)),e=S(vec2(0)); vec3 f=(S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,-2))+S(vec2(0,2)))*.25; float wa=W(a),wb=W(b),wc=W(c),wd=W(d),we=W(e)*1.2,wf=W(f)*.9; gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd+e*we+f*wf)/(wa+wb+wc+wd+we+wf),1.); }`, { t: V(null), px: v2(), first: V(0) });
  const mUp = M(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 s=texture2D(t,vUv).rgb*.25; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); s+=texture2D(t,vUv+o*px).rgb*.125; } vec2 h=px*1.4; s+=(texture2D(t,vUv+vec2(h.x,0)).rgb+texture2D(t,vUv-vec2(h.x,0)).rgb+texture2D(t,vUv+vec2(0,h.y)).rgb+texture2D(t,vUv-vec2(0,h.y)).rgb)*.0625; gl_FragColor=vec4(mix(texture2D(b,vUv).rgb,s,k),1.); }`, { t: V(null), b: V(null), px: v2(), k: V(.6) });
  const mEye = M(`uniform sampler2D t,p; uniform float a; void main(){ float s=0.,w=0.; for(int j=0;j<6;j++) for(int i=0;i<8;i++){ vec2 u=(vec2(float(i),float(j))+.5)/vec2(8.,6.); vec3 c=texture2D(t,u).rgb; float k=exp(-dot(u-vec2(.5,.5),u-vec2(.5,.5))*6.); s+=k*log2(max(dot(c,vec3(.2126,.7152,.0722)),2e-2)); w+=k; } float l=s/w, o=texture2D(p,vec2(.5)).r; gl_FragColor=vec4(a>=1.?l:mix(o,l,a),0.,0.,1.); }`, { t: V(null), p: V(null), a: V(1) });
  const mCopy = M(`varying vec2 vUv; uniform sampler2D t; void main(){ gl_FragColor=vec4(texture2D(t,vUv).rgb,1.); }`, { t: V(null) });

  let mAO, mAOb, mVol, mVolb, mAir; const inv = V(new THREE.Matrix4()), proj = V(new THREE.Matrix4()), ip = V(new THREE.Matrix4()), cam = V(new THREE.Vector3()), fw = V(new THREE.Vector3());
  if (full) {
    mAO = M(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 ip,pr; uniform vec2 px; vec3 P3(vec2 u){ vec4 p=ip*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=P3(vUv); if(-p.z>40.){ gl_FragColor=vec4(1.,1.,0.,1.); return; } vec3 r=P3(vUv+vec2(px.x,0.))-p,l=p-P3(vUv-vec2(px.x,0.)),t=P3(vUv+vec2(0.,px.y))-p,b=p-P3(vUv-vec2(0.,px.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(t.z)<abs(b.z)?t:b; vec3 n=normalize(cross(dx,dy)); float R=.5, sr=min(R*pr[1][1]*.5/max(-p.z,.3),.15); float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283, o=0.; for(int i=0;i<10;i++){ float a=float(i)*2.399963+ph, q=sqrt((float(i)+.5)/10.); vec2 u=vUv+vec2(cos(a)*pr[0][0]/pr[1][1],sin(a))*q*sr; vec3 v=P3(u)-p; float d2=dot(v,v); o+=max(dot(v,n)-.014-.0016*-p.z,0.)/(d2+.012)*max(0.,1.-d2/(R*R)); } float ao=max(0.,1.-o*.095); gl_FragColor=vec4(mix(ao,1.,smoothstep(22.,40.,-p.z)),clamp(-p.z/40.,0.,1.),0.,1.); }`, { tD: V(null), ip, pr: proj, px: v2() });
    mAOb = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 c=texture2D(t,vUv); float s=0.,w=0.; for(int j=0;j<4;j++) for(int i=0;i<4;i++){ vec2 a=texture2D(t,vUv+(vec2(float(i),float(j))-1.5)*px).rg; float k=1./(.004+abs(a.g-c.g)); s+=a.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`, { t: V(null), px: v2() });
    // sunlit dust: march the still shadow map. Dust hangs indoors, so rooms get beams and open streets only a breath
    mVol = M(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 inv; uniform vec3 cam,fw; ${LIGHT_PARS} void main(){ vec4 h=inv*vec4(vec3(vUv,texture2D(tD,vUv).r)*2.-1.,1.); vec3 e=h.xyz/h.w-cam; float L0=length(e); vec3 rd=e/L0; float L=min(L0,30.), j=clIgn(gl_FragCoord.xy); float s=0.,ds=L/20.; for(int i=0;i<20;i++){ float d=(float(i)+j)*ds; vec3 p=cam+rd*d; float o=clOpen(p); s+=clStatic(p)*mix(1.,.07,smoothstep(.12,.7,o))*exp(-d*.03)*smoothstep(.2,1.5,d); } float c=dot(rd,clP[0].xyz); gl_FragColor=vec4(clP[1].rgb*(clHG(c,.55)*.9+.05)*s*ds*.030*clP[3].w,clamp(dot(e,fw)/40.,0.,1.)); }`, { tD: V(null), inv, cam, fw, ...lightUniforms() });
    mVolb = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 c0=texture2D(t,vUv); vec3 s=vec3(0.); float w=0.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ vec4 c=texture2D(t,vUv+vec2(float(i),float(j))*px); float k=exp(-float(i*i+j*j)*.2)/(.02+abs(c.a-c0.a)); s+=c.rgb*k; w+=k; } gl_FragColor=vec4(s/w,c0.a); }`, { t: V(null), px: v2() });
    // laid straight onto the scene before the gun goes on top: scene * contact + beams
    mAir = M(`varying vec2 vUv; uniform sampler2D tA,tV; uniform vec2 px; void main(){ vec2 a=texture2D(tA,vUv).rg; vec2 q=vUv/px-.5, f=fract(q); q=(floor(q)+.5)*px; vec3 s=vec3(0.); float w=0.; for(int i=0;i<4;i++){ vec2 o=vec2(i&1,i>>1); vec4 c=texture2D(tV,q+o*px); vec2 m=mix(1.-f,f,o); float k=(m.x*m.y+.002)/(.004+abs(c.a-a.g)); s+=c.rgb*k; w+=k; } gl_FragColor=vec4(s/w,a.r); }`, { tA: V(null), tV: V(null), px: v2() }); mAir.transparent = true; mAir.blending = THREE.CustomBlending; mAir.blendEquation = THREE.AddEquation; mAir.blendSrc = THREE.OneFactor; mAir.blendDst = THREE.SrcAlphaFactor; mAir.blendSrcAlpha = THREE.ZeroFactor; mAir.blendDstAlpha = THREE.OneFactor;
  }
  const fx = { flash: 0, hurt: 0, low: 0, scope: 0, dead: 0, fade: 0, calm: 0, scopeR: .46 }, cu = { t: V(null), tB: V(null), tE: V(null), tG: V(null), tV: V(null), px: v2(), time: V(0), f1: V(new THREE.Vector4()), f2: V(new THREE.Vector4()), scR: V(.46), asp: V(1), expo: V(1) };
  const mOut = M(`varying vec2 vUv; varying float vE; uniform sampler2D t,tB,tG,tV; uniform vec2 px; uniform float time,asp,scR; uniform vec4 f1,f2;
    float L(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
    vec3 agx(vec3 v){ v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v; v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
      float l=L(v); v=pow(max(v,0.),vec3(1.34,1.33,1.34)); v=mix(vec3(L(v)),v,1.30); v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v; return clamp(v,0.,1.); }
    vec3 S(vec2 u){ vec3 c=texture2D(t,u).rgb; return dot(c,vec3(1.))>=0.?min(c,vec3(60.)):vec3(0.); }
    vec3 T(vec3 c){ return c/(1.+L(c)); } vec3 iT(vec3 c){ return c/max(1.-L(c),.02); }
    #ifdef FXAA
    vec3 AA(vec2 u){ vec3 m=T(S(u)); float n=L(T(S(u+vec2(-.5,-.5)*px))),e=L(T(S(u+vec2(.5,-.5)*px))),w=L(T(S(u+vec2(-.5,.5)*px))),s=L(T(S(u+vec2(.5,.5)*px))),c=L(m); float lo=min(c,min(min(n,e),min(w,s))),hi=max(c,max(max(n,e),max(w,s))); if(hi-lo<max(.02,hi*.14)) return S(u); vec2 d=vec2(-((n+e)-(w+s)),(n+w)-(e+s)); d=clamp(d/(min(abs(d.x),abs(d.y))+max((n+e+w+s)*.03,.008)),-6.,6.)*px; vec3 a=.5*(T(S(u-d/6.))+T(S(u+d/6.))), b=a*.5+.25*(T(S(u-d*.5))+T(S(u+d*.5))); float lb=L(b); return iT(lb<lo||lb>hi?a:b); }
    #else
    vec3 AA(vec2 u){ vec3 c=S(u); vec3 nb=(T(S(u+vec2(px.x,0.)))+T(S(u-vec2(px.x,0.)))+T(S(u+vec2(0.,px.y)))+T(S(u-vec2(0.,px.y))))*.25, m=T(c); m=max(m+clamp((m-nb)*.45,-.12*m-.004,.12*m+.004),0.); return iT(m); } // sharpen, held on a short leash so edges do not ring
    #endif
    void main(){ vec2 c=vUv-.5, uv=vUv; vec2 ac=c*vec2(asp,1.); float r2=dot(c*vec2(min(asp,1.6),1.),c*vec2(min(asp,1.6),1.)); float hurt=f1.y,low=f1.z,scope=f1.w,dead=f2.x,flash=f1.x;
      #ifdef FULL
      float far=texture2D(tV,uv).a; if(far>.8){ float k=smoothstep(.8,1.,far)*exp(-abs(c.y)*7.); uv+=vec2(sin(uv.y*260.+time*3.1)+sin(uv.y*417.-time*4.3+uv.x*40.),sin(uv.x*170.+time*2.3)*.5)*px*.55*k; } // heat over the far ground
      #endif
      float rr=length(ac), sR=scR*min(1.,asp*1.02); if(scope>.001) uv-=c*scope*.035*smoothstep(sR*.55,sR,rr); // glass bends at the rim
      vec3 col=AA(uv); if(hurt>.01) col.r=mix(col.r,S(uv+c*.010*hurt).r,.8);
      vec3 bl=texture2D(tB,uv).rgb; col=mix(col,bl,.055); 
      float out0=smoothstep(sR-.004,sR+.010,rr)*scope; if(out0>0.) col=mix(col,bl*.035,out0);
      col*=vE; if(flash>.002){ vec3 g=texture2D(tG,vUv-c*.012*(1.-flash)).rgb*vE; col=mix(col,g*1.25+.10,smoothstep(.0,.42,flash)*.72); }
      col=agx(col); float l=L(col); col+=mix(vec3(-.010,.000,.018),vec3(.006,.002,-.004),smoothstep(.10,.42,l)); col=mix(vec3(l),col,.90); col=mix(col,col*col*(3.-2.*col),.60);
      if(scope>.001){ float e=smoothstep(sR*.84,sR,rr)*scope; col=mix(col,col*vec3(.965,1.,.985),scope); col*=1.-.55*e*e*(1.-out0)-.0; col=mix(col,col*.55,out0); }
      l=L(col); col=mix(col,vec3(l)*vec3(1.02,.99,.96),low*.42+hurt*.12); col=mix(col,vec3(l)*vec3(.94,.98,1.04)*.82,dead*.92);
      float vig=1.-r2*.26-dead*r2*.55; col*=clamp(vig,0.,1.); float rim=smoothstep(.05,.62,r2); col=mix(col,vec3(.60,.05,.03)*(.12+l*.95),clamp(rim*(hurt*.62+low*(.22+.08*sin(time*5.2))),0.,.9));
      col=mix(col,mix(vec3(1.,.995,.98),vec3(.16),f2.z),smoothstep(.12,.80,flash));
      float g=fract(sin(dot(gl_FragCoord.xy+fract(time*13.7)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; col+=g*.0075; col*=1.-f2.y; gl_FragColor=vec4(col,1.); }`, cu, { ...(full ? { FULL: 1 } : {}), ...(main.samples ? {} : { FXAA: 1 }) },
    `varying vec2 vUv; varying float vE; uniform sampler2D tE; uniform float expo; void main(){ vUv=uv; float l=texture2D(tE,vec2(.5)).r; // the eye helps by a stop at most either way, so a dark room still reads dark and nobody waits for it
      vE=expo*.76*exp2(clamp((-.35-l)*.45,-.5,1.15)); gl_Position=vec4(position.xy,0.,1.); }`);

  let W = 4, H = 4, flip = 0, frames = 0, last = 0, warm = false; const cost = { passes: 0 };
  function setSize(w, h, dpr = renderer.getPixelRatio()) { renderer.setPixelRatio(dpr); renderer.setSize(w, h); W = Math.max(8, Math.floor(w * dpr)); H = Math.max(8, Math.floor(h * dpr)); main.setSize(W, H); let a = W >> 1, b = H >> 1; ghost.setSize(a, b); if (full) { for (const t of ao) t.setSize(a, b); for (const t of vol) t.setSize(Math.max(2, W >> 2), Math.max(2, H >> 2)); } if (!full) { a >>= 1; b >>= 1; } down.forEach((t, i) => { t.setSize(Math.max(2, a), Math.max(2, b)); upT[i]?.setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; }); cu.px.value.set(1 / W, 1 / H); cu.asp.value = W / H; frames = 0; }
  function render(dt = .016, overlay = null) {
    scene.updateMatrixWorld(); if (!camera.parent) camera.updateMatrixWorld(); for (const f of ctx.beforeRender || []) f(camera);
    const auto = scene.matrixWorldAutoUpdate, clear = renderer.autoClear; scene.matrixWorldAutoUpdate = false; renderer.autoClear = true; renderer.setRenderTarget(main); renderer.render(scene, camera); scene.matrixWorldAutoUpdate = auto; const sm = renderer.shadowMap, shadows = sm.autoUpdate; sm.autoUpdate = false; sm.needsUpdate = false;
    if (full) { ip.value.copy(camera.projectionMatrixInverse); proj.value.copy(camera.projectionMatrix); inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); cam.value.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(fw.value);
      mAO.uniforms.tD.value = mVol.uniforms.tD.value = main.depthTexture; mAO.uniforms.px.value.set(1 / W, 1 / H).multiplyScalar(2); pass(mAO, ao[0]); mAOb.uniforms.t.value = ao[0].texture; mAOb.uniforms.px.value.set(1 / ao[0].width, 1 / ao[0].height); pass(mAOb, ao[1]);
      pass(mVol, vol[0]); mVolb.uniforms.t.value = vol[0].texture; mVolb.uniforms.px.value.set(1 / vol[0].width, 1 / vol[0].height); pass(mVolb, vol[1]); mAir.uniforms.tA.value = ao[1].texture; mAir.uniforms.px.value.set(1 / vol[1].width, 1 / vol[1].height); mAir.uniforms.tV.value = cu.tV.value = vol[1].texture; renderer.autoClear = false; pass(mAir, main); }
    ctx.fx?.composite?.(renderer, main, main.depthTexture, camera);   // smoke, dust, tracers: soft against the depth of the world, behind the gun
    if (overlay?.scene && overlay.camera) { const o = overlay.scene; if (o.environment !== scene.environment) { o.environment = scene.environment; o.environmentIntensity = scene.environmentIntensity; } if (!o.fog) o.fog = scene.fog; renderer.autoClear = false; renderer.setRenderTarget(main); renderer.clearDepth(); P[55] = .5; renderer.render(o, overlay.camera); P[55] = 0; }
    renderer.autoClear = true;
    if (!warm || fx.flash > last + .12) { warm = true; mCopy.uniforms.t.value = main.texture; pass(mCopy, ghost); } last = fx.flash; // the last thing seen
    let src = main, sw = W, sh = H; down.forEach((t, i) => { mDown.uniforms.t.value = src.texture; mDown.uniforms.first.value = i ? 0 : 1; mDown.uniforms.px.value.set(1 / sw, 1 / sh); pass(mDown, t); src = t; sw = t.width; sh = t.height; });
    let up = down[N - 1]; for (let i = N - 2; i >= 0; i--) { mUp.uniforms.t.value = up.texture; mUp.uniforms.b.value = down[i].texture; mUp.uniforms.px.value.set(1 / up.width, 1 / up.height); mUp.uniforms.k.value = .60; pass(mUp, upT[i]); up = upT[i]; }
    mEye.uniforms.t.value = down[N - 1].texture; mEye.uniforms.p.value = eye[flip].texture; mEye.uniforms.a.value = frames < 3 ? 1 : 1 - Math.exp(-dt * 5); pass(mEye, eye[1 - flip]); flip = 1 - flip; frames++;
    cu.t.value = main.texture; cu.tB.value = up.texture; cu.tE.value = eye[flip].texture; cu.tG.value = ghost.texture; cu.time.value = ctx.u.time.value % 100; cu.f1.value.set(fx.flash, fx.hurt, fx.low, fx.scope); cu.f2.value.set(fx.dead, fx.fade, fx.calm, 0); cu.scR.value = fx.scopeR; pass(mOut, null); sm.autoUpdate = shadows; renderer.autoClear = clear; }
  const s = renderer.getSize(new THREE.Vector2()); setSize(s.x, s.y);
  return { render, setSize, fx, exposure: cu.expo, target: main, dispose() { for (const t of [main, ghost, ...down, ...upT, ...eye, ...(ao || []), ...(vol || [])]) t.dispose(); } };
}
