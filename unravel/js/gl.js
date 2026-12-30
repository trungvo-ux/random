// Draws yarn. Every stitch is a real ribbon following the path yarn takes through a knitted loop, bent by the cloth, shaded per pixel as a round plied strand.
import { PALETTE, YARNS } from './materials.js'; import { CAP } from './strand.js';
const COMMON = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform vec3 uPal[80]; uniform float uTime; uniform vec2 uRes;`;
const SHADE = `
float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y); }
uniform vec2 uGlint;
// u: across the strand, -1..1 is the core. s: along it in radii. n,t: screen directions across and along (y down).
vec4 yarn(int m,float u,float s,vec2 n,vec2 t,vec3 col,float ao,float seed){
  float au=abs(u), cu=clamp(u,-.995,.995), z=sqrt(1.-cu*cu), th=asin(cu), a, spec=0., sheen=0., tone=1.; vec2 b=n*cu;
  const vec3 L=vec3(-.46,-.62,.64); const vec3 H=vec3(-.26,-.35,.9);
  if(m==3){ // chenille: a dense pile standing straight out from the core
    float pile=vn(vec2(s*3.2+seed*31.,cu*2.5)), tuft=vn(vec2(s*8.+seed*7.,cu*5.)); a=1.-smoothstep(.72+pile*.2,1.02+tuft*.34,au);
    b=b*.8+(vec2(pile,tuft)-.5)*.5; tone=.62+.6*tuft*.6+.25*pile; sheen=pow(au,2.)*.5;
  } else if(m==4){ // tinsel: flat foil slivers that catch the light one at a time
    float cell=floor(s*.8+u*1.1), f=h1(vec2(cell,seed*91.+floor(u*1.6+3.))), hair=h1(vec2(floor(s*2.6+u*2.2),seed*13.+step(0.,u)));
    a=max(1.-smoothstep(.62,.9,au), (1.-smoothstep(.7+hair*1.1,.9+hair*1.1,au))*step(.45,hair)*.9);
    float tw=.5+.5*sin(f*40.+uTime*1.3+dot(uGlint,vec2(cos(f*50.),sin(f*50.)))*.02); b=b*.6+vec2(cos(f*31.),sin(f*31.))*.5; spec=pow(tw,18.)*1.1+pow(f,9.)*.3; tone=.72+.5*f;
  } else {
    float f= m==0?.21:m==1?.3:.9, k= m==0?.62:m==1?.5:.05, q=fract(th*k+s*f+seed), d=2.*q-1., prof=sqrt(1.-d*d*.96);
    float fib=vn(vec2((th*k+s*f)*(m==1?22.:15.)+seed*20.,s*.9-u*1.2));
    if(m==0){ float fray=vn(vec2(s*2.1+seed*40.,u*1.7)), hair=vn(vec2(s*3.7-u*3.5+seed*9.,u*.8+4.)); a=1.-smoothstep(.8+.12*fray,1.0+.12*fray,au); a=max(a,smoothstep(.62,.82,hair)*(1.-smoothstep(.9,1.5,au))*.55);
      b=b*.86-(n*.62+t*.5)*d*.62; tone=(.52+.56*prof)*(.8+.4*fib); sheen=.1*(1.-z); }
    else if(m==1){ a=1.-smoothstep(.9,1.02,au); b=b*.95-(n*.4+t*.45)*d*.3; tone=(.72+.3*prof)*(.92+.16*fib); float hl=dot(normalize(vec3(b,z)),H); spec=pow(max(hl,0.),26.)*.75+pow(max(hl,0.),6.)*.16; }
    else { a=1.-smoothstep(.9,1.02,au); b=b-t*d*.42; tone=.7+.34*prof; spec=pow(max(dot(normalize(vec3(b,z)),H),0.),34.)*.5; }
  }
  vec3 N=normalize(vec3(b,z+.08)); float dif=max(dot(N,L),0.), wrap=.5+.5*dot(N,L);
  vec3 shadowed=col*mix(vec3(.62,.5,.72),vec3(1.),wrap); // shadows lean violet, never grey
  vec3 c=shadowed*(.2+.98*dif+.2*wrap)*tone*ao+col*sheen+mix(vec3(1.),col,m==4?.4:m==1?.45:.2)*spec*ao;
  return vec4(c,1.)*clamp(a,0.,1.);
}
vec4 fin(vec4 c){ if(c.a<.004) discard; return vec4(pow(c.rgb/c.a,vec3(1./2.2))*c.a,c.a); }`;

const FAB_HEAD = COMMON + `
uniform sampler2D uDisp,uState,uFront; uniform ivec2 uGrid; uniform vec2 uOrg,uCell; uniform vec2 uYarn; uniform vec4 uWave; uniform float uLayer,uHide,uTug; uniform vec3 uPop; uniform vec2 uLift;
uniform float uRad[5]; vec2 d00,d10,d01,d11; ivec2 C;
int kindAt(sampler2D s,ivec2 c){ if(c.x<0||c.y<0||c.x>=uGrid.x||c.y>=uGrid.y) return 0; return int(texelFetch(s,c,0).x+.5); }
void corners(){ d00=texelFetch(uDisp,C,0).xy; d10=texelFetch(uDisp,C+ivec2(1,0),0).xy; d01=texelFetch(uDisp,C+ivec2(0,1),0).xy; d11=texelFetch(uDisp,C+ivec2(1,1),0).xy; }
vec2 place(vec2 p){ return uOrg+uLift+vec2(float(C.x)+p.x,-(float(C.y)+p.y))*uCell+mix(mix(d00,d10,p.x),mix(d01,d11,p.x),p.y); }
int mat(){ vec2 q=uOrg+vec2(float(C.x)+.5,-(float(C.y)+.5))*uCell; return distance(q,uWave.xy)<uWave.z?int(uYarn.y):int(uYarn.x); }
bool buried(){ if(uHide<.5) return false; for(int y=-1;y<=2;y++) for(int x=-1;x<=1;x++){ ivec2 q=clamp(C+ivec2(x,y),ivec2(0),uGrid-1); if(kindAt(uFront,q)!=1) return false; } return true; }
vec4 clip(vec2 p){ return vec4(p.x/uRes.x*2.-1.,1.-p.y/uRes.y*2.,0.,1.); }`;
const BACK_VS = FAB_HEAD + `
layout(location=0) in vec2 aQ; out vec2 vQ; out vec3 vCol; out vec2 vCell; flat out float vOpen; flat out float vUp;
void main(){ int id=gl_InstanceID; C=ivec2(id%uGrid.x,id/uGrid.x); vec4 st=texelFetch(uState,C,0); int k=int(st.x+.5); if((k!=1&&k!=4)||buried()){ gl_Position=vec4(9.); return; }
  corners(); vec2 A=vec2(uCell.x,0.)+.5*(d10-d00+d11-d01), B=vec2(0.,-uCell.y)+.5*(d01-d00+d11-d10); float area=abs(A.x*B.y-A.y*B.x)/(uCell.x*uCell.y);
  vOpen=smoothstep(1.5,3.4,area); int ku=kindAt(uState,C+ivec2(0,1)); vUp=ku==1||ku==4||k==4||C.y==uGrid.y-1?1.:0.; vQ=aQ; vCell=vec2(C)+aQ; int m=mat(); vCol=uPal[(m*2+int(uLayer))*8+int(st.y+.5)]; gl_Position=clip(place(aQ*vec2(1.04,1.0)-vec2(.02,0.))); }`;
const SHADOW = `
uniform sampler2D uFrontS; uniform ivec2 uGridS; uniform vec2 uShift; uniform float uCast;
float cov(ivec2 c){ if(c.x<0||c.x>=uGridS.x||c.y<0||c.y>=uGridS.y) return 0.; int k=int(texelFetch(uFrontS,c,0).x+.5); return k==1||k==4?1.:0.; }
float covB(vec2 p){ p-=.5; vec2 i=floor(p),f=p-i; ivec2 c=ivec2(i); return mix(mix(cov(c),cov(c+ivec2(1,0)),f.x),mix(cov(c+ivec2(0,1)),cov(c+ivec2(1,1)),f.x),f.y); }
float shad(vec2 cell){ if(uCast<.5) return 1.; float s=0.; for(int i=0;i<5;i++) s+=covB(cell-uShift+vec2(-.5-float(i)*.42,.7+float(i)*.6)); return 1.-.68*pow(s/5.,.8); }`;
const BACK_FS = COMMON + SHADOW + `
in vec2 vQ; in vec3 vCol; in vec2 vCell; flat in float vOpen; flat in float vUp; out vec4 o;
void main(){ float bar=.75+.25*sin(vQ.y*6.28); vec3 c=vCol*vec3(.2,.15,.25)*bar*shad(vCell); float a=(1.-vOpen)*(vUp>.5?1.:1.-smoothstep(.35,.95,vQ.y)); o=vec4(pow(c,vec3(1./2.2)),1.)*a; }`;
const LOOP_VS = FAB_HEAD + `
layout(location=0) in vec4 aLoop; layout(location=1) in vec4 aBind; layout(location=2) in vec4 aRung; layout(location=3) in vec4 aDarn; layout(location=4) in vec4 aS; // s 0..1, side, length, half
out float vU,vS,vAo,vSeed; out vec2 vN,vT,vCell; out vec3 vCol; flat out int vM;
void main(){ int id=gl_InstanceID; C=ivec2(id%uGrid.x,id/uGrid.x); vec4 st=texelFetch(uState,C,0); int k=int(st.x+.5); if(k==0||k==3||buried()){ gl_Position=vec4(9.); return; }
  corners(); int m=mat(); float seed=h1(vec2(C)*.37+uLayer), age=uTime-st.z; vec4 g=aLoop; float ao=1., len=5.2; int ci=int(st.y+.5); float flip=(uGrid.y-1-C.y)%2==0?1.:-1.;
  bool edge=C.y==0||C.y==uGrid.y-1;
  if(k==1&&!edge){ int up=kindAt(uState,C+ivec2(0,1)); float tuck=smoothstep(.0,.2,aS.x)*smoothstep(1.,.8,aS.x); ao=.42+.58*tuck;
    if(up==1){ ao*=1.-.75*smoothstep(1.02,1.3,g.y); } else { // nothing holds this loop: it relaxes, and trembles when the yarn is moving
      float t0=C.y+1<uGrid.y?uTime-texelFetch(uState,C+ivec2(0,1),0).z:9.; float sp=exp(-t0*5.)*sin(t0*34.)*.22, lift=smoothstep(.3,1.4,g.y); g.y+=lift*(sp+.05); g.x=.5+(g.x-.5)*(1.+lift*.12); g.x+=lift*(sin(uTime*23.+float(C.x)*1.9)*.1*uTug+(seed-.5)*.16); }
    float born=clamp(age*7.,0.,1.); if(born<1.){ float e=1.-pow(1.-born,3.)*cos(born*7.); g.y*=e; g.x=.5+(g.x-.5)*mix(.5,1.,e); }
    if(uPop.z<1.&&C==ivec2(uPop.xy)){ vec4 f=aRung; float q=1.-uPop.z; q=q*q*(3.-2.*q); g=mix(g,vec4(f.x,f.y*.2,f.zw),q); ao=mix(ao,1.,q); }
  } else if(k==1){ g=aBind; if(flip<0.){ g.x=1.-g.x; g.z=-g.z; } ao=.55+.45*smoothstep(0.,.25,aS.x)*smoothstep(1.,.75,aS.x); len=5.; }
  else if(k==2){ g=aRung; g.y+=(seed-.5)*.3+sin(uTime*9.+float(C.y))*.12*exp(-age*2.); ao=.8; len=4.; }
  else { bool sw=((C.x+C.y)&1)==1; g=sw?aDarn.yxwz:aDarn; bool warp=(aS.w<.5)!=sw; ci=warp?5+int(st.w+.5)%3:5+int(st.w+1.5)%3; ao=aS.w<.5?mix(.5,.95,smoothstep(.0,.35,abs(aS.x*4.-1.))):.75+.25*sin(fract(aS.x*2.)*3.14); len=9.; }
  vec2 dX=vec2(uCell.x,0.)+mix(d10-d00,d11-d01,g.y), dY=vec2(0.,-uCell.y)+mix(d01-d00,d11-d10,g.x); vec2 t=g.z*dX+g.w*dY; float tl=length(t); t/=max(tl,1e-4); vec2 n=vec2(-t.y,t.x);
  float R=uRad[m]*uCell.x; if(m==2) R*=clamp(uCell.x*2./length(dX+dY),.6,1.1); if(k==4) R=max(R*1.3,uCell.x*.33); if(k==1&&age<.0) R=0.; float pad=m==2||m==1?1.12:1.55;
  vU=aS.y*pad; vS=aS.x*len*uCell.x*.5/max(R,.1); vN=n; vT=t; vSeed=seed; vM=m; vCol=uPal[(m*2+int(uLayer))*8+ci]*(.94+.12*seed); vCell=vec2(C)+g.xy; vAo=ao; gl_Position=clip(place(g.xy)+n*aS.y*pad*R); }`;
const LOOP_FS = COMMON + SHADE + SHADOW + `
in float vU,vS,vAo,vSeed; in vec2 vN,vT,vCell; in vec3 vCol; flat in int vM; out vec4 o;
void main(){ o=fin(yarn(vM,vU,vS,normalize(vN),normalize(vT),vCol,vAo*shad(vCell),vSeed)); }`;
const ROPE_VS = COMMON + `
layout(location=0) in vec2 aT; layout(location=1) in vec4 p0; layout(location=2) in vec4 p1; layout(location=3) in vec4 p2; layout(location=4) in vec4 p3;
uniform float uR[5]; uniform float uW,uFrom,uShadow; out float vU,vS,vSeed,vAo; out vec2 vN,vT; out vec3 vCol; flat out int vM; float ID;
vec2 cr(float t){ vec2 a=p0.w<0.?2.*p1.xy-p2.xy:p0.xy,b=p1.xy,c=p2.xy,d=p2.w<0.||p3.x==0.&&p3.y==0.?2.*c-b:p3.xy; vec2 q=.5*(2.*b+(c-a)*t+(2.*a-5.*b+4.*c-d)*t*t+(3.*b-a-3.*c+d)*t*t*t), g=normalize(c-a+vec2(1e-4,0.)*step(length(c-a),1e-3)+.0001);
  float f=(ID+t)*1.7, A=mix(p1.z,p2.z,t)*uW*.27; return q+vec2(-g.y,g.x)*A*sin(f)+g*A*.14*sin(2.*f); }
void main(){ ID=float(gl_InstanceID)+uFrom; if(p1.w<0.){ gl_Position=vec4(9.); return; } vec2 a=cr(aT.x),t=cr(aT.x+.03)-cr(aT.x-.03); t/=max(length(t),1e-4); vec2 n=vec2(-t.y,t.x);
  int code=int(p1.w+.5); vM=code/16; float R=uR[vM]*uW, pad=vM==2||vM==1?1.12:1.55; float z=1.-(ID-uShadow*9.)/${(CAP + 2000).toFixed(1)}*1.9-.02; if(uShadow>.5){ pad=2.; a+=vec2(.75,1.05)*R; }
  vU=aT.y*pad; vS=(ID+aT.x)*2.1; vSeed=.3; vN=n; vT=t; vCol=uPal[code]; vAo=1.; vec2 q=a+n*aT.y*pad*R; gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,z,1.); }`;
const ROPE_FS = COMMON + SHADE + `
in float vU,vS,vSeed,vAo; in vec2 vN,vT; in vec3 vCol; flat in int vM; uniform float uShadow; out vec4 o;
void main(){ if(uShadow>.5){ float a=.42*pow(max(0.,1.-abs(vU)/2.),1.4); o=vec4(vec3(.16,.02,.2)*a,a); return; } vec4 c=yarn(vM,vU,vS,normalize(vN),normalize(vT),vCol,vAo,vSeed); if(c.a<.56) discard; o=fin(c); }`;
const BALL_VS = COMMON + `
layout(location=0) in vec2 aQ; uniform vec4 uBall; uniform vec2 uSquash; out vec2 vP; void main(){ vP=(aQ*2.-1.)*1.3; vec2 q=uBall.xy+vP*uBall.z*uSquash; gl_Position=vec4(q.x/uRes.x*2.-1.,1.-q.y/uRes.y*2.,0.,1.); }`;
const BALL_FS = COMMON + SHADE + `
in vec2 vP; uniform vec4 uBall; uniform mat3 uRot; uniform vec4 uCols; uniform float uMat; out vec4 o;
void main(){ float r=length(vP); int m=int(uMat); float fz=m==0||m==3?.05:.02; float ea=atan(vP.y,vP.x), rough=(vn(vec2(ea*14.,1.))-.5)*fz*2.;
  float sh=.38*smoothstep(1.25,.55,length((vP-vec2(.12,.42))*vec2(1.,1.9))); vec4 bg=vec4(vec3(.16,.02,.2)*sh,sh);
  if(r>1.+rough){ if(sh<.004) discard; o=bg; return; }
  float rr=min(r,.999); vec3 N=vec3(vP*(rr/max(r,1e-3)),sqrt(1.-rr*rr)), Q=uRot*N; float strands=clamp(uBall.z/4.2,5.,15.); vec3 ax=vec3(0),best=ax; float bd=0.; int bi=7;
  for(int i=0;i<7;i++){ float f=float(i); vec3 A=normalize(vec3(sin(f*2.4+uBall.w),cos(f*1.7+uBall.w*2.),sin(f*3.9+1.))); float d=dot(Q,A); if(abs(d)<.5-.035*f){ best=A; bd=d; bi=i; break; } }
  if(bi==7){ best=vec3(0.,1.,0.); bd=dot(Q,best); }
  float v=bd*strands, id=floor(v), u=(fract(v)-.5)*2.; vec3 e1=normalize(cross(best,vec3(.31,.7,.2))), e2=cross(best,e1); float an=atan(dot(Q,e2),dot(Q,e1));
  vec3 nA=transpose(uRot)*best; vec2 n=normalize(nA.xy+1e-4), t=vec2(n.y,-n.x); float pick=h1(vec2(id,float(bi)*7.+uBall.w)); int ci=int(pick<.5?uCols.x:pick<.7?uCols.y:pick<.87?uCols.z:uCols.w);
  float edge=bi<7?smoothstep(.0,.06,(.5-.035*float(bi))-abs(bd)):1.; float lam=max(dot(N,vec3(-.46,-.62,.64)),0.);
  vec4 c=yarn(m,u*.97,an*strands*.95,n,t,uPal[ci],(.3+.95*lam)*mix(.5,1.,edge),pick); vec3 base=uPal[ci]*.12; vec3 k=mix(base,c.rgb/max(c.a,.01),c.a); float a=1.-smoothstep(.97,1.,r-rough); k=pow(k,vec3(1./2.2)); o=vec4(k*a,a)+bg*(1.-a); }`;

const bez = (P, n) => { // Catmull-Rom through P, n even steps, with tangents
  const out = []; for (let i = 0; i <= n; i++) { const u = i / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(u)), t = u - k, a = P[Math.max(0, k - 1)], b = P[k], c = P[k + 1], d = P[Math.min(P.length - 1, k + 2)];
    const f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3), g = j => .5 * ((c[j] - a[j]) + 2 * (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t + 3 * (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t); out.push([f(0), f(1), g(0), g(1)]); } return out; };

export class Renderer {
  constructor(canvas) {
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('no webgl2'); this.canvas = canvas;
    this.back = this.program(BACK_VS, BACK_FS); this.loop = this.program(LOOP_VS.replace('uniform float uRad', 'float h1(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }\nuniform float uRad'), LOOP_FS); this.rope = this.program(ROPE_VS, ROPE_FS); this.ball = this.program(BALL_VS, BALL_FS);
    const quad = this.buffer(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1])); this.quadVao = gl.createVertexArray(); gl.bindVertexArray(this.quadVao); this.attr(quad, 0, 2, 8, 0);
    // The loop: up out of the stitch below, over the head and back down. Two halves so a darned cell can cross itself.
    const V = [[.47, -.2], [.36, .16], [.17, .6], [.07, .98], [.16, 1.32], [.5, 1.46], [.84, 1.32], [.93, .98], [.83, .6], [.64, .16], [.53, -.2]], half = 12;
    const loop = bez(V, half * 2), bind = loop.map(([x, y, a, b]) => [1.22 - y * .92, .5 + (x - .5) * 1.1, -b * .92, a * 1.1]), rung = bez([[-.2, .42], [.2, .24], [.5, .18], [.8, .24], [1.2, .42]], half * 2);
    const verts = [], idx = []; for (let h = 0; h < 2; h++) for (let i = 0; i <= half; i++) { const k = h * half + i, q = i / half * 1.3 - .15, darn = h ? [q, .5, 1, 0] : [.5, q, 0, 1]; for (const s of [-1, 1]) verts.push(...loop[k], ...bind[k], ...rung[k], ...darn, k / (half * 2), s, 0, h); if (i < half) { const o = (h * (half + 1) + i) * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    this.loopVao = gl.createVertexArray(); gl.bindVertexArray(this.loopVao); const vb = this.buffer(new Float32Array(verts)); for (let i = 0; i < 5; i++) this.attr(vb, i, 4, 80, i * 16); this.loopCount = idx.length; gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    this.ropeData = new Float32Array((CAP + 1500) * 4); this.ropeBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ropeBuf); gl.bufferData(gl.ARRAY_BUFFER, this.ropeData.byteLength, gl.DYNAMIC_DRAW);
    const seg = []; this.ropeSteps = 8; for (let i = 0; i <= this.ropeSteps; i++) seg.push(i / this.ropeSteps, -1, i / this.ropeSteps, 1); this.ropeVao = gl.createVertexArray(); gl.bindVertexArray(this.ropeVao); this.attr(this.buffer(new Float32Array(seg)), 0, 2, 8, 0);
    for (let i = 0; i < 4; i++) { this.attr(this.ropeBuf, 1 + i, 4, 16, i * 16); gl.vertexAttribDivisor(1 + i, 1); } gl.bindVertexArray(null);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.glint = [0, 0];
  }
  program(v, f) { const gl = this.gl, p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); }
    gl.useProgram(p); if (u.uPal) gl.uniform3fv(u.uPal, PALETTE); const r = new Float32Array(YARNS.map(y => y.r)); if (u.uRad) gl.uniform1fv(u.uRad, r); if (u.uR) gl.uniform1fv(u.uR, r); return { p, u }; }
  buffer(d) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; }
  attr(b, i, n, stride, off) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, off); }
  texture(old) { const gl = this.gl; if (old) gl.deleteTexture(old); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
  /** grid: { cols, rows, x (left), y (bottom), cw, ch } */
  resize(w, h, dpr, grid) { this.w = w; this.h = h; this.dpr = dpr; this.grid = grid; this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr); if (!this.tex || this.tex.key !== grid.cols + 'x' + grid.rows) this.tex = { key: grid.cols + 'x' + grid.rows, d: [this.texture(this.tex?.d[0]), this.texture(this.tex?.d[1])], s: [this.texture(this.tex?.s[0]), this.texture(this.tex?.s[1])] }; }
  upload(layer, disp, state) { const gl = this.gl, { cols, rows } = this.grid; if (disp) { gl.bindTexture(gl.TEXTURE_2D, this.tex.d[layer]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, cols + 1, rows + 1, 0, gl.RG, gl.FLOAT, disp); } if (state) { gl.bindTexture(gl.TEXTURE_2D, this.tex.s[layer]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, cols, rows, 0, gl.RGBA, gl.FLOAT, state); } }
  begin(time) { const gl = this.gl; this.time = time; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); }
  use({ p, u }) { const gl = this.gl; gl.useProgram(p); gl.uniform1f(u.uTime, this.time); gl.uniform2f(u.uRes, this.w, this.h); if (u.uGlint) gl.uniform2f(u.uGlint, ...this.glint); return u; }
  fabric(layer, { yarn, wave, pop, tug, lift, hide, shift, cast }) {
    const gl = this.gl, g = this.grid; for (const prog of [this.back, this.loop]) { const u = this.use(prog);
      for (const [i, t, a] of [[0, this.tex.d[layer], 'uDisp'], [1, this.tex.s[layer], 'uState'], [2, this.tex.s[0], 'uFront']]) { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); if (u[a]) gl.uniform1i(u[a], i); } gl.activeTexture(gl.TEXTURE0); if (u.uFrontS) gl.uniform1i(u.uFrontS, 2);
      gl.uniform2i(u.uGrid, g.cols, g.rows); if (u.uGridS) gl.uniform2i(u.uGridS, g.cols, g.rows); gl.uniform2f(u.uOrg, g.x, g.y); gl.uniform2f(u.uCell, g.cw, g.ch); gl.uniform2f(u.uYarn, ...yarn); gl.uniform4f(u.uWave, ...wave, 0); gl.uniform1f(u.uLayer, layer); gl.uniform2f(u.uLift, ...lift);
      if (u.uHide) gl.uniform1f(u.uHide, hide ? 1 : 0); if (u.uTug) gl.uniform1f(u.uTug, tug); if (u.uPop) gl.uniform3f(u.uPop, ...pop); if (u.uShift) gl.uniform2f(u.uShift, ...shift); if (u.uCast) gl.uniform1f(u.uCast, cast ? 1 : 0);
      if (prog === this.back) { gl.bindVertexArray(this.quadVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, g.cols * g.rows); } else { gl.bindVertexArray(this.loopVao); gl.drawElementsInstanced(gl.TRIANGLES, this.loopCount, gl.UNSIGNED_SHORT, 0, g.cols * g.rows); } }
  }
  strand(s) { const gl = this.gl, [from, n] = s.write(this.ropeData); this.ropeData.fill(0, n * 4, n * 4 + 8); gl.bindBuffer(gl.ARRAY_BUFFER, this.ropeBuf); gl.bufferSubData(gl.ARRAY_BUFFER, from * 16, this.ropeData, from * 4, (n - from + 2) * 4); if (n < 3) return;
    const u = this.use(this.rope); gl.uniform1f(u.uW, this.grid.cw); gl.uniform1f(u.uFrom, 1); gl.bindVertexArray(this.ropeVao); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    gl.uniform1f(u.uShadow, 0); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (this.ropeSteps + 1) * 2, n - 2); gl.depthMask(false); gl.uniform1f(u.uShadow, 1); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (this.ropeSteps + 1) * 2, n - 2); gl.depthMask(true); gl.disable(gl.DEPTH_TEST); }
  drawBall({ x, y, r, rot, seed, mat, cols, sx = 1, sy = 1 }) { const gl = this.gl, u = this.use(this.ball); gl.uniform4f(u.uBall, x, y, r, seed); gl.uniform2f(u.uSquash, sx, sy); gl.uniformMatrix3fv(u.uRot, false, rot); gl.uniform4f(u.uCols, ...cols); gl.uniform1f(u.uMat, mat); gl.bindVertexArray(this.quadVao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
}
