// Puts the sheet of dirt on top of the paint, and light on top of that.
import { prog, tex, W, H } from './painter.js';
import { flakeAt, CW, CH } from './chem.js';
const Q = `#version 300 es\nin vec2 q; out vec2 u; void main(){u=vec2(q.x*.5+.5,.5-q.y*.5);gl_Position=vec4(q,0,1);}`;
const N = `float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float fb(vec2 p){return n(p)*.5+n(p*2.1+7.)*.25+n(p*4.3+3.)*.15+n(p*9.+1.)*.1;}`;
// weave, two sets of cracks (old paint cracks coarsely, older paint finely), and clouds: baked once
const BAKE = `#version 300 es
precision highp float; in vec2 u; out vec4 o; ${N}
float cr(vec2 p,float s){ p+=(vec2(n(p*.02),n(p*.02+9.))-.5)*34.; p/=s; vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){ vec2 g=vec2(x,y),c=i+g; vec2 d=g+vec2(h(c),h(c+57.))-f; float l=length(d); if(l<a){b=a;a=l;}else if(l<b)b=l; } return 1.-smoothstep(0.,1.5/s,b-a); }
void main(){ vec2 p=u*vec2(${W}.,${H}.); vec2 w=p*1.35+(vec2(n(p*.05),n(p*.05+5.))-.5)*3.; float a=sin(w.x)*.5+.5,b=sin(w.y)*.5+.5; float over=step(0.,sin(w.x*.5)*sin(w.y*.5)); float wv=mix(a*(.6+.4*b),b*(.6+.4*a),over);
 float m=smoothstep(.3,.62,fb(p*.006)); o=vec4(wv,cr(p,46.)*m,cr(p+300.,25.)*smoothstep(.25,.55,fb(p*.008+4.)),fb(p*.012)); }`;
const MAIN = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D lc,lh,uc,uh,oc,oh,A,B,C,bk,fl; uniform vec3 lamp; uniform vec3 torch; uniform float uvm,time; ${N}
vec4 a,b,c,k; float cD,cV,cO,cU,cI,cL,cG;
float cov(float x,float t){ return smoothstep(t*.72,t*.72+.24,x); }
float height(vec2 p){ // everything that has a thickness
 vec4 A_=texture(A,p),B_=texture(B,p),K=texture(bk,p); float lH=texture(lh,p).r,uH=texture(uh,p).r,oH=texture(oh,p).r; float g=.3+.5*K.a;
 float H=K.r*.16; H=mix(H,.22+lH*.62-K.b*.24,cov(B_.g,g*.8+uH*.2)); float U=cov(A_.a,mix(1.-lH,K.a,.5)); H=mix(H,.3+uH*.72-K.g*.26,U); float O=cov(A_.b,.55); H=mix(H,.44+oH*.6-texture(fl,p).r*.3,O);
 float V=A_.g; H+=V*.05+.16*smoothstep(.02,.3,V)*(1.-smoothstep(.3,.95,V)); // swollen varnish edge
 float G=C_g(p); H=mix(H,.75+.12*n(p*vec2(60.,72.))+.3*G,smoothstep(.04,.35,G)*.8); return H; }
void main(){ vec2 e=vec2(1./${W}.,0.),f=vec2(0.,1./${H}.); a=texture(A,u); b=texture(B,u); c=texture(C,u); k=texture(bk,u);
 float lH=texture(lh,u).r,uH=texture(uh,u).r; float h0=height(u); vec2 d=vec2(height(u+e)-h0,height(u+f)-h0); vec3 nn=normalize(vec3(-d*3.1,1.));
 vec3 low=texture(lc,u).rgb,up=texture(uc,u).rgb,ov=texture(oc,u).rgb; float g=.3+.5*k.a;
 cL=cov(b.g,g*.8+uH*.2); cU=cov(a.a,mix(1.-lH,k.a,.5)); cO=cov(a.b,.55); cG=smoothstep(.04,.35,b.b);
 // bare linen, sized
 vec3 col=mix(vec3(.60,.50,.36),vec3(.80,.71,.55),k.r); col=mix(col,vec3(.85,.80,.70),.35*smoothstep(.0,.4,b.g));
 vec3 lw=low*(1.-.26*k.b); lw=mix(lw,mix(lw*vec3(1.,.93,.76),vec3(.93,.88,.7),.16),smoothstep(0.,.8,b.r)); col=mix(col,lw,cL);
 col=mix(col,up*(1.-.34*k.g),cU); float fk=texture(fl,u).r; col=mix(col,ov*(1.-.34*fk),cO);
 float hatch=.72+.28*smoothstep(.2,.7,n(vec2(u.x*230.,u.y*26.))); float F=smoothstep(.15,.6,b.a)*(1.-cO); vec3 fc=c.rgb*(.86+.28*n(vec2(u.x*230.,u.y*26.))); col=mix(col,fc,F*hatch*.96);
 vec3 clean=col; float V=clamp(a.g,0.,1.),D=clamp(a.r,0.,1.);
 float pool=.78+.5*k.a+.2*(1.-uH); col*=pow(vec3(.80,.52,.17),vec3(V*1.5*pool)); col=mix(col,vec3(.46,.31,.10)*(.7+.5*k.a),V*.30);
 float soot=smoothstep(0.,.6,D)*(.44+.40*fb(u*vec2(5.,9.))+.1*(1.-uH)); float loose=smoothstep(.66,1.,D); col=mix(col,vec3(.115,.095,.075),clamp(soot,0.,.80)*.76); col=mix(col,vec3(.42,.39,.35)*(.8+.4*n(u*vec2(700.,840.))),loose*(.10+.30*smoothstep(.45,.7,fb(u*vec2(9.,11.)))));
 // gel
 float rp=c.a; col=mix(col,mix(col*1.06,vec3(.86,.90,.82),.10+.34*rp*n(u*90.)),cG);
 // light
 vec2 q=u*vec2(1.,1.2); vec3 L=vec3(lamp.xy*vec2(1.,1.2)-q,lamp.z); float dist=length(L); L/=dist; float nl=max(0.,dot(nn,L))/max(.25,L.z); float fall=mix(1.,1.25/(.55+dist*dist*.9),.55); vec3 day=vec3(1.02,1.,.965);
 float gloss=mix(.16,.62,smoothstep(0.,.5,V))*(1.-.75*smoothstep(.1,.8,D)); gloss=mix(gloss,1.3,cG); gloss=max(gloss,.13);
 vec3 hv=normalize(L+vec3(0.,0.,1.)); float sp=pow(max(0.,dot(nn,hv)),mix(38.,110.,cG)); nl=nl<1.?nl:1.+(1.-exp(-(nl-1.)*1.2))*.55; vec3 lit=col*(mix(1.,nl,.74)*.88+.24)*day*min(fall,1.22)+vec3(1.,.95,.84)*sp*gloss*.42*fall;
 // ultraviolet: varnish goes green, young paint gives itself away, old lead white shines up from below
 float ll=dot(low,vec3(.3,.55,.15)); vec3 uvc=vec3(.012,.03,.10)+clean*vec3(.05,.10,.34); uvc+=vec3(.10,.50,.34)*V*(.55+.6*k.a)*(1.-.7*D);
 vec2 e2=e*3.,f2=f*3.; float ed=length(vec2(dot(texture(lc,u+e2).rgb-texture(lc,u-e2).rgb,vec3(.33)),dot(texture(lc,u+f2).rgb-texture(lc,u-f2).rgb,vec3(.33)))); uvc+=vec3(.42,.66,1.)*(smoothstep(.42,.95,ll)*.42+ed*1.1)*cU*(1.-.55*D)*(1.-cO);
 uvc=mix(uvc,vec3(1.,.50,.16)*(.55+.5*dot(ov,vec3(.33)))*(1.-.5*fk),cO*(.90-.45*D)); uvc+=vec3(1.,.35,.55)*F*.7; uvc*=.8+.35*nl;
 float t=1.-smoothstep(torch.z*.78,torch.z,length((u-torch.xy)*vec2(1.,1.2)));
 lit=mix(lit,.8+.2*(1.-exp(-(lit-.8)*3.)),step(.8,lit)); vec3 outc=mix(lit,mix(lit*.09*vec3(.6,.8,1.4),uvc*(.62+.6*t),t),uvm);
 o=vec4(outc+(h(u*991.+time)-.5)*.008,1.); }`.replace('float height(vec2 p)', 'float C_g(vec2 p){return texture(B,p).b;}\nfloat height(vec2 p)');

// The sheet is coarse (300 x 360). Blow it up once per change through a cubic so no edge ever shows a staircase.
const SM = 2.5, SW = CW * SM, SH = CH * SM, SMOOTH = `#version 300 es
precision highp float; in vec2 u; out vec4 o; uniform sampler2D t;
void main(){ vec2 s=vec2(${CW}.,${CH}.),p=u*s-.5,f=fract(p); p-=f; vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3,g0=w0+w1,g1=w2+w3,a=(p-.5+w1/g0)/s,b=(p+1.5+w3/g1)/s;
 o=(texture(t,a)*g0.x+texture(t,vec2(b.x,a.y))*g1.x)*g0.y+(texture(t,vec2(a.x,b.y))*g0.x+texture(t,b)*g1.x)*g1.y; }`;
export class Renderer {
  constructor(canvas) { this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, preserveDrawingBuffer: true }); if (!this.gl) throw new Error('no webgl2'); const gl = this.gl; this.canvas = canvas;
    this.quad = gl.createBuffer(); this.a = new Uint8Array(CW * CH * 4); this.b = new Uint8Array(CW * CH * 4); this.c = new Uint8Array(CW * CH * 4); this.A = tex(gl, CW, CH); this.B = tex(gl, CW, CH); this.C = tex(gl, CW, CH);
    this.sp = prog(gl, Q.replace('.5-q.y*.5', '.5+q.y*.5'), SMOOTH); this.st = gl.getUniformLocation(this.sp, 't'); this.soft = [0, 1, 2].map(() => { const t = tex(gl, SW, SH), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f }; }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.p = prog(gl, Q, MAIN); this.loc = {}; for (const n of ['lc', 'lh', 'uc', 'uh', 'oc', 'oh', 'A', 'B', 'C', 'bk', 'fl', 'lamp', 'torch', 'uvm', 'time']) this.loc[n] = gl.getUniformLocation(this.p, n);
    this.bk = tex(gl, W, H); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.bk, 0); gl.viewport(0, 0, W, H); gl.useProgram(prog(gl, Q.replace('.5-q.y*.5', '.5+q.y*.5'), BAKE)); this.bind(); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); }
  bind() { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.quad); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }
  load(set, over) { const gl = this.gl; if (this.set) for (const k of ['lower', 'upper', 'over']) { gl.deleteTexture(this.set[k].color); gl.deleteTexture(this.set[k].height); } this.set = set; if (this.fl) gl.deleteTexture(this.fl);
    const s = 2, w = CW * s, h = CH * s, d = new Uint8Array(w * h * 4); // cracks between overpaint flakes, on the same grid the scalpel uses
    for (const o of over) for (let y = Math.max(0, (o.y - o.ry * 1.2) / H * h | 0); y < Math.min(h, (o.y + o.ry * 1.2) / H * h); y++) for (let x = Math.max(0, (o.x - o.rx * 1.2) / W * w | 0); x < Math.min(w, (o.x + o.rx * 1.2) / W * w); x++) { const f = flakeAt(x / s, y / s), r = flakeAt((x + 1) / s, y / s), b = flakeAt(x / s, (y + 1) / s); if (f.a !== r.a || f.c !== r.c || f.a !== b.a || f.c !== b.c) d[(y * w + x) * 4] = 255; }
    this.fl = tex(gl, w, h, d); }
  // pig: [[r,g,b]...] per hue
  sync(s, pig) { const gl = this.gl, { a, b, c } = this, n = CW * CH, q = v => v * 255 + .5 | 0; for (let i = 0, j = 0; i < n; i++, j += 4) { a[j] = q(s.dirt[i]); a[j + 1] = q(s.varnish[i]); a[j + 2] = q(s.over[i]); a[j + 3] = q(s.upper[i]); b[j] = q(s.inter[i]); b[j + 1] = q(s.lower[i]); b[j + 2] = q(s.gel[i]); b[j + 3] = q(s.fill[i]); const p = pig[s.hue[i]]; c[j] = p[0]; c[j + 1] = p[1]; c[j + 2] = p[2]; c[j + 3] = q(s.ripe[i]); }
    for (const [t, d] of [[this.A, a], [this.B, b], [this.C, c]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, d); }
    gl.useProgram(this.sp); this.bind(); gl.viewport(0, 0, SW, SH); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(this.st, 0); [this.A, this.B, this.C].forEach((t, i) => { gl.bindFramebuffer(gl.FRAMEBUFFER, this.soft[i].f); gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }); gl.bindFramebuffer(gl.FRAMEBUFFER, null); }
  draw(v) { const gl = this.gl, s = this.set; if (!s) return; gl.viewport(0, 0, this.canvas.width, this.canvas.height); gl.useProgram(this.p); this.bind(); [['lc', s.lower.color], ['lh', s.lower.height], ['uc', s.upper.color], ['uh', s.upper.height], ['oc', s.over.color], ['oh', s.over.height], ['A', this.soft[0].t], ['B', this.soft[1].t], ['C', this.soft[2].t], ['bk', this.bk], ['fl', this.fl]].forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(this.loc[n], i); }); gl.activeTexture(gl.TEXTURE0);
    gl.uniform3f(this.loc.lamp, ...v.lamp); gl.uniform3f(this.loc.torch, ...v.torch); gl.uniform1f(this.loc.uvm, v.uv); gl.uniform1f(this.loc.time, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); }
}
