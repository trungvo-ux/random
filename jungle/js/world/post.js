// From scene light to picture: half-float scene buffer, optional contact shade and volumetric sun, small-chain bloom, an eye that adapts,
// AgX film curve, grade, lens. 'lite' keeps it to one resolve, five tiny passes and one merge.
import * as THREE from 'three';
import { JG_PARS, jgUniforms } from './atmosphere.js';

const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export function createPost(ctx) {
  const { renderer, scene, camera, quality: q } = ctx, gl = renderer.getContext(), full = q.post === 'full'; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = true;
  const ext = n => { try { return !!gl.getExtension(n); } catch { return false; } }; const hdr = ext('EXT_color_buffer_float') | ext('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType; ext('OES_texture_float_linear');
  let maxS = 0; try { const s = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr === THREE.HalfFloatType ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES); maxS = s && s.length ? s[0] : 0; } catch {}
  const mk = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(w, h, { type: hdr, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o }); t.texture.generateMipmaps = false; return t; };
  const main = mk(4, 4, { depthBuffer: true, samples: Math.min(q.msaa, maxS) }); if (full) { main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); main.depthTexture.minFilter = main.depthTexture.magFilter = THREE.NearestFilter; }
  const N = full ? 5 : 4, down = Array.from({ length: N }, () => mk(4, 4)), upT = Array.from({ length: N - 1 }, () => mk(4, 4)), eye = [mk(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), mk(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })], ao = full ? [mk(4, 4, { type: THREE.UnsignedByteType }), mk(4, 4, { type: THREE.UnsignedByteType })] : null, vol = full ? [mk(4, 4), mk(4, 4)] : null;
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad); qs.matrixWorldAutoUpdate = false;
  const M = (fs, u, defines = {}, vs = VS) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }); const V = v => ({ value: v }), v2 = () => V(new THREE.Vector2());
  const pass = (m, t) => { quad.material = m; renderer.setRenderTarget(t); renderer.render(qs, qc); };

  // 13-tap downsample; the first one weighs by brightness so single glints do not flicker
  const mDown = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; uniform float first; vec3 S(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; return dot(c,vec3(1.))>=0.?min(c,vec3(24.)):vec3(0.); } /* a NaN never gets into the pyramid */ float W(vec3 c){ return first>.5?1./(1.+max(c.r,max(c.g,c.b))):1.; }
    void main(){ vec3 a=S(vec2(-1,-1)),b=S(vec2(1,-1)),c=S(vec2(-1,1)),d=S(vec2(1,1)),e=S(vec2(0)); vec3 f=(S(vec2(-2,0))+S(vec2(2,0))+S(vec2(0,-2))+S(vec2(0,2)))*.25; float wa=W(a),wb=W(b),wc=W(c),wd=W(d),we=W(e)*1.2,wf=W(f)*.9; gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd+e*we+f*wf)/(wa+wb+wc+wd+we+wf),1.); }`, { t: V(null), px: v2(), first: V(0) });
  const mUp = M(`varying vec2 vUv; uniform sampler2D t,b; uniform vec2 px; uniform float k; void main(){ vec3 s=texture2D(t,vUv).rgb*.25; for(int i=0;i<4;i++){ vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.); s+=texture2D(t,vUv+o*px).rgb*.125; } vec2 h=px*1.4; s+=(texture2D(t,vUv+vec2(h.x,0)).rgb+texture2D(t,vUv-vec2(h.x,0)).rgb+texture2D(t,vUv+vec2(0,h.y)).rgb+texture2D(t,vUv-vec2(0,h.y)).rgb)*.0625; gl_FragColor=vec4(mix(texture2D(b,vUv).rgb,s,k),1.); }`, { t: V(null), b: V(null), px: v2(), k: V(.6) });
  const mEye = M(`uniform sampler2D t,p; uniform float a; void main(){ float s=0.,w=0.; for(int j=0;j<6;j++) for(int i=0;i<8;i++){ vec2 u=(vec2(float(i),float(j))+.5)/vec2(8.,6.); vec3 c=texture2D(t,u).rgb; float k=exp(-dot(u-vec2(.5,.46),u-vec2(.5,.46))*5.); s+=k*log2(max(dot(c,vec3(.2126,.7152,.0722)),1e-3)); w+=k; } float l=s/w, o=texture2D(p,vec2(.5)).r; gl_FragColor=vec4(a>=1.?l:mix(o,l,a),0.,0.,1.); }`, { t: V(null), p: V(null), a: V(1) });

  let mAO, mAOb, mVol, mVolb; const inv = V(new THREE.Matrix4()), proj = V(new THREE.Matrix4()), ip = V(new THREE.Matrix4()), cam = V(new THREE.Vector3()), nf = v2();
  if (full) {
    mAO = M(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 ip,pr; uniform vec2 px; vec3 P3(vec2 u){ vec4 p=ip*vec4(vec3(u,texture2D(tD,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec3 p=P3(vUv); if(-p.z>34.){ gl_FragColor=vec4(1.); return; } vec3 r=P3(vUv+vec2(px.x,0.))-p,l=p-P3(vUv-vec2(px.x,0.)),t=P3(vUv+vec2(0.,px.y))-p,b=p-P3(vUv-vec2(0.,px.y)); vec3 dx=abs(r.z)<abs(l.z)?r:l, dy=abs(t.z)<abs(b.z)?t:b; vec3 n=normalize(cross(dx,dy)); float R=.55, sr=R*pr[1][1]*.5/max(-p.z,.3); sr=min(sr,.16); float ph=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283, o=0.; for(int i=0;i<10;i++){ float a=float(i)*2.399963+ph, q=sqrt((float(i)+.5)/10.); vec2 u=vUv+vec2(cos(a)*px.y/px.x*0.+cos(a)*pr[0][0]/pr[1][1],sin(a))*q*sr; vec3 v=P3(u)-p; float d2=dot(v,v); o+=max(dot(v,n)-.012-.0012*-p.z,0.)/(d2+.012)*max(0.,1.-d2/(R*R)); } float ao=max(0.,1.-o*.105); gl_FragColor=vec4(mix(ao,1.,smoothstep(18.,34.,-p.z)),clamp(-p.z/34.,0.,1.),0.,1.); }`, { tD: V(null), ip, pr: proj, px: v2() });
    mAOb = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec4 c=texture2D(t,vUv); float s=0.,w=0.; for(int j=0;j<4;j++) for(int i=0;i<4;i++){ vec2 a=texture2D(t,vUv+(vec2(float(i),float(j))-1.5)*px).rg; float k=1./(.004+abs(a.g-c.g)); s+=a.r*k; w+=k; } gl_FragColor=vec4(s/w,c.g,0.,1.); }`, { t: V(null), px: v2() });
    // sunlight in the air: march the same canopy mask the ground is lit by
    mVol = M(`varying vec2 vUv; uniform sampler2D tD; uniform mat4 inv; uniform vec3 cam; uniform float seed; ${JG_PARS} void main(){ vec4 h=inv*vec4(vec3(vUv,texture2D(tD,vUv).r)*2.-1.,1.); vec3 e=h.xyz/h.w-cam; float L=length(e); vec3 rd=e/L; L=min(L,42.); float j=fract(52.9829189*fract(dot(gl_FragCoord.xy+seed*5.588,vec2(.06711056,.00583715)))); float s=0.,ds=L/16.; for(int i=0;i<16;i++){ float d=(float(i)+j)*ds; vec3 p=cam+rd*d; float den=jgP[1].w+jgP[3].x*exp(-max(p.y,0.)*jgP[3].y)*.6; s+=jgDapple(p)*den*exp(-d*.030)*smoothstep(.3,2.5,d); } float c=dot(rd,jgP[0].xyz); gl_FragColor=vec4(jgP[7].rgb*13.*(jgHG(c,.66)+.018)*s*ds*.42,1.); }`, { tD: V(null), inv, cam, seed: V(0), ...jgUniforms() });
    mVolb = M(`varying vec2 vUv; uniform sampler2D t; uniform vec2 px; void main(){ vec3 s=vec3(0.); float w=0.; for(int j=-2;j<=2;j++) for(int i=-2;i<=2;i++){ float k=exp(-float(i*i+j*j)*.22); s+=texture2D(t,vUv+vec2(float(i),float(j))*px).rgb*k; w+=k; } gl_FragColor=vec4(s/w,1.); }`, { t: V(null), px: v2() });
  }
  const fx = { danger: 0, hurt: 0, crouch: 0, focus: 0, fade: 0, edge: 0 }, cu = { edge: V(0), t: V(null), tB: V(null), tE: V(null), tAO: V(null), tV: V(null), px: v2(), time: V(0), f1: V(new THREE.Vector4()), fade: V(0), asp: V(1), expo: V(1) };
  const mOut = M(`varying vec2 vUv; varying float vE; uniform sampler2D t,tB,tAO,tV; uniform vec2 px; uniform float time,fade,asp,edge; uniform vec4 f1;
    float L(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
    vec3 agx(vec3 v){ v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v; v=clamp((log2(max(v,1e-10))+12.47393)/(4.026069+12.47393),0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
      float l=L(v); v=pow(max(v,0.),vec3(1.30,1.27,1.29)); v=mix(vec3(L(v)),v,1.24); v=mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v; return clamp(v,0.,1.); }
    vec3 S(vec2 u){ vec3 c=texture2D(t,u).rgb; return dot(c,vec3(1.))>=0.?min(c,vec3(60.)):vec3(0.); }
    #ifdef FXAA
    vec3 T(vec3 c){ return c/(1.+L(c)); } vec3 iT(vec3 c){ return c/max(1.-L(c),.02); }
    vec3 AA(vec2 u){ vec3 m=T(S(u)); float n=L(T(S(u+vec2(-.5,-.5)*px))),e=L(T(S(u+vec2(.5,-.5)*px))),w=L(T(S(u+vec2(-.5,.5)*px))),s=L(T(S(u+vec2(.5,.5)*px))),c=L(m); float lo=min(c,min(min(n,e),min(w,s))),hi=max(c,max(max(n,e),max(w,s))); if(hi-lo<max(.02,hi*.14)) return S(u); vec2 d=vec2(-((n+e)-(w+s)),(n+w)-(e+s)); d=clamp(d/(min(abs(d.x),abs(d.y))+max((n+e+w+s)*.03,.008)),-6.,6.)*px; vec3 a=.5*(T(S(u-d/6.))+T(S(u+d/6.))), b=a*.5+.25*(T(S(u-d*.5))+T(S(u+d*.5))); float lb=L(b); return iT(lb<lo||lb>hi?a:b); }
    #else
    vec3 AA(vec2 u){ return S(u); }
    #endif
    void main(){ vec2 c=vUv-.5; float r2=dot(c*vec2(min(asp,1.6),1.),c*vec2(min(asp,1.6),1.)); vec2 uv=vUv; 
      #ifdef FULL
      vec2 ca=c*r2*(.0018+.012*f1.x); vec3 col=vec3(S(uv+ca).r,S(uv).g,S(uv-ca).b); vec3 nb=(S(uv+vec2(px.x,0.))+S(uv-vec2(px.x,0.))+S(uv+vec2(0.,px.y))+S(uv-vec2(0.,px.y)))*.25; col=max(col+clamp(col-nb,-.25*col,.35*col)*.5,0.); col*=texture2D(tAO,uv).r; col+=texture2D(tV,uv).rgb;
      #else
      vec3 col=AA(uv);
      #endif
      vec3 bl=texture2D(tB,uv).rgb; col=mix(col,bl,.075+.05*f1.w); col*=vE;
      float danger=f1.x,hurt=f1.y,crouch=f1.z,focus=f1.w;
      col*=1.-.42*focus; col=mix(col,vec3(L(col))*vec3(.62,.92,1.12),focus*.62);
      col*=vec3(1.015,1.,.975); col=agx(col);
      // grade: green-blue in the shade, warm in the light, black kept just off the floor
      float l=L(col); col+=mix(vec3(-.010,.002,.012),vec3(.020,.006,-.018),smoothstep(.12,.7,l)); col=mix(vec3(l),col,1.06-danger*.55-hurt*.3); col=mix(col,col*col*(3.-2.*col),.55+.2*danger);
      float vig=1.-r2*(.34+.5*crouch+.7*focus)-smoothstep(.12,.75,r2)*danger*(.50+.18*sin(time*7.)); col*=clamp(vig,0.,1.); col=mix(col,col*vec3(.92,.20,.15)+vec3(.035,0.,0.),hurt*smoothstep(.03,.55,r2)*.85);
      if(edge>.001){ float b=dot(col,vec3(.30,.56,.14)); b=mix(b,smoothstep(.03,.80,b),.65); float k=smoothstep(0.,1.,edge*1.75-(1.-smoothstep(.0,.62,r2))*.75); col=mix(col,vec3(b)*(1.-.42*edge*smoothstep(.02,.5,r2)),k); } // the end of the map: colour leaves from the rim inwards
      float g=fract(sin(dot(gl_FragCoord.xy+fract(time*13.7)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; col+=g*(.013-.007*l); col*=1.-fade; gl_FragColor=vec4(col,1.); }`, cu, { ...(full ? { FULL: 1 } : {}), ...(main.samples ? {} : { FXAA: 1 }) },
    `varying vec2 vUv; varying float vE; uniform sampler2D tE; uniform float expo; void main(){ vUv=uv; float l=texture2D(tE,vec2(.5)).r; // the eye follows only part of the way: shade should still feel like shade
      vE=expo*.36/exp2(mix(-1.6,l,.62)); vE=clamp(vE,.22,2.6); gl_Position=vec4(position.xy,0.,1.); }`);

  let W = 4, H = 4, flip = 0, frames = 0;
  function setSize(w, h, dpr = renderer.getPixelRatio()) { renderer.setPixelRatio(dpr); renderer.setSize(w, h); W = Math.max(8, Math.floor(w * dpr)); H = Math.max(8, Math.floor(h * dpr)); main.setSize(W, H); let a = W >> 1, b = H >> 1; if (full) { for (const t of ao) t.setSize(a, b); for (const t of vol) t.setSize(Math.max(2, W >> 2), Math.max(2, H >> 2)); } if (!full) { a >>= 1; b >>= 1; } down.forEach((t, i) => { t.setSize(Math.max(2, a), Math.max(2, b)); upT[i]?.setSize(Math.max(2, a), Math.max(2, b)); a >>= 1; b >>= 1; }); cu.px.value.set(1 / W, 1 / H); cu.asp.value = W / H; frames = 0; }
  function render(dt = .016) {
    scene.updateMatrixWorld(); if (!camera.parent) camera.updateMatrixWorld(); for (const f of ctx.beforeRender || []) f(camera);
    const auto = scene.matrixWorldAutoUpdate; scene.matrixWorldAutoUpdate = false; renderer.setRenderTarget(main); renderer.clear(); renderer.render(scene, camera); scene.matrixWorldAutoUpdate = auto; const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    if (full) { ip.value.copy(camera.projectionMatrixInverse); proj.value.copy(camera.projectionMatrix); inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse); cam.value.setFromMatrixPosition(camera.matrixWorld);
      mAO.uniforms.tD.value = mVol.uniforms.tD.value = main.depthTexture; mAO.uniforms.px.value.set(1 / W, 1 / H).multiplyScalar(2); pass(mAO, ao[0]); mAOb.uniforms.t.value = ao[0].texture; mAOb.uniforms.px.value.set(1 / ao[0].width, 1 / ao[0].height); pass(mAOb, ao[1]);
      mVol.uniforms.seed.value = 0; pass(mVol, vol[0]); mVolb.uniforms.t.value = vol[0].texture; mVolb.uniforms.px.value.set(1 / vol[0].width, 1 / vol[0].height); pass(mVolb, vol[1]); cu.tAO.value = ao[1].texture; cu.tV.value = vol[1].texture; }
    let src = main, sw = W, sh = H; down.forEach((t, i) => { mDown.uniforms.t.value = src.texture; mDown.uniforms.first.value = i ? 0 : 1; mDown.uniforms.px.value.set(1 / sw, 1 / sh); pass(mDown, t); src = t; sw = t.width; sh = t.height; });
    let up = down[N - 1]; for (let i = N - 2; i >= 0; i--) { mUp.uniforms.t.value = up.texture; mUp.uniforms.b.value = down[i].texture; mUp.uniforms.px.value.set(1 / up.width, 1 / up.height); mUp.uniforms.k.value = .62; pass(mUp, upT[i]); up = upT[i]; }
    mEye.uniforms.t.value = down[N - 1].texture; mEye.uniforms.p.value = eye[flip].texture; mEye.uniforms.a.value = frames < 3 ? 1 : 1 - Math.exp(-dt * 1.6); pass(mEye, eye[1 - flip]); flip = 1 - flip; frames++;
    cu.t.value = main.texture; cu.tB.value = up.texture; cu.tE.value = eye[flip].texture; cu.time.value = ctx.u.time.value % 100; cu.f1.value.set(fx.danger, fx.hurt, fx.crouch, fx.focus); cu.fade.value = fx.fade; cu.edge.value = fx.edge; pass(mOut, null); renderer.shadowMap.autoUpdate = shadows; }
  const s = renderer.getSize(new THREE.Vector2()); setSize(s.x, s.y);
  return { render, setSize, fx, exposure: cu.expo, target: main, dispose() { for (const t of [main, ...down, ...upT, ...eye, ...(ao || []), ...(vol || [])]) t.dispose(); } };
}
