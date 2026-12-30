// The tea. Stable fluids for the flow, a shallow wave equation riding on its pressure for the surface,
// and four advected dyes: surface milk (cloud), deep milk, tannin, skin. Positions run -1..1 across the cup.
import { program, target, pair, texture } from './gl.js';

export const GRID = 48; // readback grid
const VS = `in vec2 a;out vec2 uv;void main(){uv=a*.5+.5;gl_Position=vec4(a,0,1);}`;
const HEAD = `in vec2 uv;out vec4 o;uniform vec2 px;uniform float dt,T;
#define S(u) ((u)*2.-1.)
float g(vec2 d,float r){return exp(-dot(d,d)/(r*r));}
`;
const VEL = HEAD + `uniform sampler2D uV,uD;uniform vec4 spoonA,spoonV,storm,blow,blowD,pour;uniform vec4 body[6];uniform vec2 bodyR[6];uniform float conv;
void main(){vec2 s=S(uv);float r=length(s);if(r>.995){o=vec4(0);return;}
 vec2 v0=texture(uV,uv).xy,m=uv-.25*dt*v0,v1=texture(uV,m).xy;vec2 v=texture(uV,uv-.5*dt*v1).xy;
 v*=exp(-dt*(.13+.10*dot(v,v)*.3));
 // spoon: a capsule between last and current position drags the tea with it
 if(spoonV.w>0.){vec2 p=spoonA.xy,q=spoonA.zw-p;float h=clamp(dot(s-p,q)/max(dot(q,q),1e-6),0.,1.);float k=g(s-p-q*h,spoonV.z);v=mix(v,spoonV.xy,clamp(k*spoonV.w,0.,1.));}
 for(int i=0;i<6;i++){if(bodyR[i].x>0.)v=mix(v,body[i].zw,g(s-body[i].xy,bodyR[i].x)*bodyR[i].y);}
 // Milk is heavier than tea. Its weight points along a slowly turning field of convection cells and away
 // from wherever it was poured, so the front is a Rayleigh-Taylor interface and grows fingers.
 vec2 d=texture(uD,uv).xy;float milk=d.x+.5*d.y;
 if(milk>.002){vec2 q=s*6.2;vec2 n=vec2(sin(q.y*1.7+T*.23+sin(q.x*1.1))+.6*sin(q.x*3.1-q.y*2.3+T*.31),cos(q.x*1.9-T*.19+sin(q.y*1.3))+.6*cos(q.y*2.9+q.x*2.1+T*.27));
  vec2 w=s-pour.xy;float R=length(w)+.05;
  v+=dt*min(milk,1.3)*(n*conv*.13+w/R*pour.w*(1.0+.75*sin(atan(w.y,w.x)*9.+R*7.))*exp(-R*1.5));}
 // convection from heat alone
 v+=dt*conv*.03*vec2(sin(s.y*7.+T*.2),cos(s.x*6.-T*.17));
 // the cyclone: latent heat keeps an organised vortex turning around its eye
 if(storm.w>.001){vec2 e=s-storm.xy;float R=length(e)+1e-4,x=R/.30;vec2 t=vec2(-e.y,e.x)/R;float want=storm.z*x*exp(.5*(1.-x*x)*.55)*step(R,2.);want=storm.z*min(x,pow(max(x,1.),-.55));
  float have=dot(v,t);v+=t*(want-have)*(1.-exp(-dt*storm.w*2.2))*smoothstep(1.,.8,r);}
 if(blow.w>0.)v+=dt*blowD.xy*g(s-blow.xy,blow.z)*blow.w;
 if(r>.86){vec2 n=s/r;float out_=max(0.,dot(v,n));v-=n*out_*smoothstep(.86,.97,r);v*=mix(1.,.55,smoothstep(.93,.995,r));}
 o=vec4(v,0,0);}`;
const CURL = HEAD + `uniform sampler2D uV;void main(){float l=texture(uV,uv-vec2(px.x,0)).y,r=texture(uV,uv+vec2(px.x,0)).y,b=texture(uV,uv-vec2(0,px.y)).x,t=texture(uV,uv+vec2(0,px.y)).x;o=vec4((r-l-t+b)/(4.*px.x),0,0,1);}`;
const VORT = HEAD + `uniform sampler2D uV,uC;uniform float eps;void main(){float l=abs(texture(uC,uv-vec2(px.x,0)).x),r=abs(texture(uC,uv+vec2(px.x,0)).x),b=abs(texture(uC,uv-vec2(0,px.y)).x),t=abs(texture(uC,uv+vec2(0,px.y)).x);
 vec2 n=vec2(r-l,t-b);n/=length(n)+1e-3;float c=texture(uC,uv).x;vec2 v=texture(uV,uv).xy+dt*eps*vec2(n.y,-n.x)*c*2.*px.x*8.;o=vec4(clamp(v,-6.,6.),0,0);}`;
const DIV = HEAD + `uniform sampler2D uV;uniform vec4 pour,storm;void main(){vec2 s=S(uv);if(length(s)>.99){o=vec4(0);return;}
 float d=.5*(texture(uV,uv+vec2(px.x,0)).x-texture(uV,uv-vec2(px.x,0)).x+texture(uV,uv+vec2(0,px.y)).y-texture(uV,uv-vec2(0,px.y)).y);
 // things welling up: the pour, and the calm water rising in the eye
 float src=pour.z*g(s-pour.xy,.13)*9.+storm.w*abs(storm.z)*g(s-storm.xy,.10)*.9;o=vec4(d-src*2.*px.x,0,0,1);}`;
const JAC = HEAD + `uniform sampler2D uP,uDiv;float P(vec2 q,float c){return length(S(q))>.99?c:texture(uP,q).x;}
 void main(){float c=texture(uP,uv).x;o=vec4((P(uv-vec2(px.x,0),c)+P(uv+vec2(px.x,0),c)+P(uv-vec2(0,px.y),c)+P(uv+vec2(0,px.y),c)-texture(uDiv,uv).x)*.2496,0,0,1);}`;
const GRAD = HEAD + `uniform sampler2D uP,uV;float P(vec2 q,float c){return length(S(q))>.99?c:texture(uP,q).x;}
 void main(){if(length(S(uv))>.995){o=vec4(0);return;}float c=texture(uP,uv).x;vec2 v=texture(uV,uv).xy-.5*vec2(P(uv+vec2(px.x,0),c)-P(uv-vec2(px.x,0),c),P(uv+vec2(0,px.y),c)-P(uv-vec2(0,px.y),c));o=vec4(v,c*2.*px.x/dt,0);}`;
// height, vertical speed, foam
const WAVE = HEAD + `uniform sampler2D uW,uV;uniform vec2 tilt;uniform float c2,damp,storm;uniform vec4 blow;
 vec2 W(vec2 q,vec2 c){return length(S(q))>.985?c:texture(uW,q).xy;}
 void main(){vec2 s=S(uv);float r=length(s);if(r>1.){vec2 q=s/r*.98*.5+.5;o=vec4(texture(uW,q).xy,0,0);return;}
 vec3 v=texture(uV,uv).xyz;vec2 b=uv-.5*dt*v.xy*.55;vec4 w=texture(uW,b);
 float dx=2.*px.x;float lap=(W(b-vec2(px.x,0),w.xy).x+W(b+vec2(px.x,0),w.xy).x+W(b-vec2(0,px.y),w.xy).x+W(b+vec2(0,px.y),w.xy).x-4.*w.x)/(dx*dx);
 float rest=clamp(v.z*.030,-.17,.10)+dot(tilt,s);
 rest-=blow.w*.05*g(s-blow.xy,.16);
 float hv=w.y+dt*(c2*lap-9.*(w.x-rest)-damp*w.y);float h=w.x+dt*hv;
 float foam=texture(uW,uv-.5*dt*v.xy).z;foam=foam*exp(-dt*.55)+dt*(smoothstep(.9,2.6,abs(hv))*1.4*storm+smoothstep(-6.,-22.,lap)*2.2*storm);
 o=vec4(clamp(h,-.4,.4),clamp(hv,-6.,6.),clamp(foam,0.,1.2),0);}`;
const DYE = HEAD + `uniform sampler2D uD,uV;uniform vec4 pour,bag,storm;uniform float gain,skin,strength;
 vec4 cat(vec2 q){vec2 sz=1./px,p=q*sz-.5,f=fract(p),b=(floor(p)+.5)*px;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);vec2 w12=w1+w2,t0=b-px,t3=b+2.*px,t12=b+w2/w12*px;
  vec4 c=texture(uD,vec2(t12.x,t0.y))*w12.x*w0.y+texture(uD,vec2(t0.x,t12.y))*w0.x*w12.y+texture(uD,t12)*w12.x*w12.y+texture(uD,vec2(t3.x,t12.y))*w3.x*w12.y+texture(uD,vec2(t12.x,t3.y))*w12.x*w3.y;
  float W=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;return max(c/W,0.);}
 void main(){vec2 s=S(uv);float r=length(s);if(r>1.){s/=r;}vec2 u=s*.5+.5;
 vec2 v=texture(uV,u).xy;v=texture(uV,u-.25*dt*v).xy;vec4 d=cat(u-.5*dt*v);d.y=texture(uD,u-.5*dt*v*.72).y;
 float pg=pour.z*g(s-pour.xy,.085);d.x+=pg*dt*11.;
 // clouds sink and dissolve; in a storm deep milk is drawn up again in spiral bands, and the eye clears
 float down=d.x*(1.-exp(-dt*.045));d.x-=down;d.y+=down*.95;
 if(storm.w>.01){vec2 e=s-storm.xy;float R=length(e),a=atan(e.y,e.x),sg=sign(storm.z);
  float band=smoothstep(.1,.9,.5+.5*sin(sg*a*2.+log(R+.04)*4.6-T*1.1));band*=smoothstep(.10,.24,R);
  float up=min(d.y,storm.w*dt*band*2.6*d.y);d.x+=up;d.y-=up;float dn=d.x*storm.w*dt*(2.4*(1.-band)+3.*smoothstep(.17,.07,R));d.x-=dn;d.y+=dn;d.xy*=exp(-dt*storm.w*2.2*smoothstep(.24,.08,R));}
 d.xy*=1.+gain*dt;
 d.z=mix(d.z,strength,dt*.02)+bag.w*dt*g(s-bag.xy,.12)*1.6;
 float sp=length(v);d.w=clamp(d.w+dt*(skin*1.0*smoothstep(1.02,.7,r+.0*sp)-d.w*sp*2.6),0.,1.)*step(.0,skin+1.);if(skin<=0.)d.w*=exp(-dt*.25);
 o=min(d,vec4(3.));}`;
// what the picture needs from the surface: slope, height, foam
const SURF = HEAD + `uniform sampler2D uW;void main(){vec2 e=px;float l=texture(uW,uv-vec2(e.x,0)).x,r=texture(uW,uv+vec2(e.x,0)).x,b=texture(uW,uv-vec2(0,e.y)).x,t=texture(uW,uv+vec2(0,e.y)).x;vec4 c=texture(uW,uv);o=vec4((r-l)/(4.*e.x),(t-b)/(4.*e.y),(c.x*4.+l+r+b+t)/8.,c.z);}`;
const STAT = HEAD + `uniform sampler2D uV,uW,uD,uC;void main(){bool hi=uv.y>.5;vec2 u=vec2(uv.x,fract(uv.y*2.));vec4 w=texture(uW,u),d=texture(uD,u);o=hi?vec4(texture(uC,u).x,d.y,w.z,d.w):vec4(texture(uV,u).xy,w.x,d.x);}`;
const DROP_V = `in vec4 d;uniform float size;out float amp;void main(){gl_Position=vec4(d.xy,0,1);gl_PointSize=max(2.,d.z*size);amp=d.w;}`;
const DROP_F = `in float amp;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(0,amp*(1.-r)*(1.-r),0,0);}`;

export class GPUFluid {
  static supported(gl) {
    if (!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))) return false;
    const t = target(gl, 4, 4); const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb); return ok;
  }
  constructor(gl, { n = 128, wave = 192, dye = 384, iters = 22, sync = false } = {}) {
    Object.assign(this, { gl, n, wn: wave, dn: dye, iters, sync, kind: 'gpu' });
    const P = (f, name) => program(gl, VS.replace('in vec2 a', 'layout(location=0) in vec2 a'), f, name);
    this.p = { vel: P(VEL, 'vel'), curl: P(CURL, 'curl'), vort: P(VORT, 'vort'), div: P(DIV, 'div'), jac: P(JAC, 'jac'), grad: P(GRAD, 'grad'), wave: P(WAVE, 'wave'), dye: P(DYE, 'dye'), surf: P(SURF, 'surf'), stat: P(STAT, 'stat'), drop: program(gl, DROP_V.replace('in vec4 d', 'layout(location=0) in vec4 d'), DROP_F, 'drop') };
    this.V = pair(gl, n, n); this.C = target(gl, n, n); this.D = target(gl, n, n); this.Pr = pair(gl, n, n); this.W = pair(gl, wave, wave); this.Y = pair(gl, dye, dye); this.F = target(gl, wave, wave);
    this.R = target(gl, GRID, GRID * 2); this.raw = new Float32Array(GRID * GRID * 8); this.grid = new Float32Array(GRID * GRID * 8);
    this.quad = gl.createVertexArray(); gl.bindVertexArray(this.quad); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.dva = gl.createVertexArray(); gl.bindVertexArray(this.dva); this.db = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.db); gl.bufferData(gl.ARRAY_BUFFER, 4 * 4 * 64, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
    this.pbo = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.bufferData(gl.PIXEL_PACK_BUFFER, this.raw.byteLength, gl.STREAM_READ); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
  }
  pass(p, dst, u) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); gl.viewport(0, 0, dst.w, dst.h); p.use(u); p.set({ px: [1 / dst.w, 1 / dst.h] }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  step(f) {
    const gl = this.gl, p = this.p, dt = f.dt, T = f.time; gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.bindVertexArray(this.quad);
    this.pass(p.vel, this.V.b, { uV: this.V.a.tex, uD: this.Y.a.tex, dt, T, spoonA: f.spoonA, spoonV: f.spoonV, storm: f.storm, blow: f.blow, blowD: f.blowD, pour: f.pour, body: f.body, bodyR: f.bodyR, conv: f.conv }); this.V.swap();
    this.pass(p.curl, this.C, { uV: this.V.a.tex }); this.pass(p.vort, this.V.b, { uV: this.V.a.tex, uC: this.C.tex, dt, eps: f.eps }); this.V.swap();
    this.pass(p.div, this.D, { uV: this.V.a.tex, pour: f.pour, storm: f.storm });
    for (let i = 0; i < this.iters; i++) { this.pass(p.jac, this.Pr.b, { uP: this.Pr.a.tex, uDiv: this.D.tex }); this.Pr.swap(); }
    this.pass(p.grad, this.V.b, { uP: this.Pr.a.tex, uV: this.V.a.tex, dt }); this.V.swap();
    if (f.drops.length) { const k = Math.min(64, f.drops.length / 4); gl.bindFramebuffer(gl.FRAMEBUFFER, this.W.a.fb); gl.viewport(0, 0, this.wn, this.wn); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.dva); gl.bindBuffer(gl.ARRAY_BUFFER, this.db); gl.bufferSubData(gl.ARRAY_BUFFER, 0, new Float32Array(f.drops.slice(0, k * 4))); p.drop.use({ size: this.wn }); gl.drawArrays(gl.POINTS, 0, k); gl.disable(gl.BLEND); gl.bindVertexArray(this.quad); }
    const c2 = Math.min(0.2, 0.42 * (2 / this.wn) ** 2 / (dt * dt));
    this.pass(p.wave, this.W.b, { uW: this.W.a.tex, uV: this.V.a.tex, dt, tilt: f.tilt, c2, damp: f.damp, storm: f.storm[3], blow: f.blow }); this.W.swap();
    this.pass(p.dye, this.Y.b, { uD: this.Y.a.tex, uV: this.V.a.tex, dt, T, pour: f.pour, bag: f.bag, storm: f.storm, skin: f.skin, strength: f.strength, gain: f.gain }); this.Y.swap();
    this.pass(p.surf, this.F, { uW: this.W.a.tex }); gl.bindVertexArray(null); this.read();
  }
  read() {
    const gl = this.gl;
    if (this.fence) { const s = gl.clientWaitSync(this.fence, 0, 0); if (s === gl.TIMEOUT_EXPIRED) return; gl.deleteSync(this.fence); this.fence = null; gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, this.raw); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.unpack(); }
    gl.bindVertexArray(this.quad); this.pass(this.p.stat, this.R, { uV: this.V.a.tex, uW: this.W.a.tex, uD: this.Y.a.tex, uC: this.C.tex });
    if (this.sync) { gl.readPixels(0, 0, GRID, GRID * 2, gl.RGBA, gl.FLOAT, this.raw); this.unpack(); }
    else { gl.bindBuffer(gl.PIXEL_PACK_BUFFER, this.pbo); gl.readPixels(0, 0, GRID, GRID * 2, gl.RGBA, gl.FLOAT, 0); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); this.fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    gl.bindVertexArray(null);
  }
  unpack() { const q = GRID * GRID, a = this.raw, g = this.grid; for (let i = 0; i < q; i++) for (let c = 0; c < 4; c++) { g[i * 8 + c] = a[i * 4 + c]; g[i * 8 + 4 + c] = a[(q + i) * 4 + c]; } }
  clear() { const gl = this.gl; for (const t of [this.V, this.Pr, this.W, this.Y]) for (const k of [t.a, t.b]) { gl.bindFramebuffer(gl.FRAMEBUFFER, k.fb); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } }
  get tex() { return { surf: this.F.tex, dye: this.Y.a.tex, vel: this.V.a.tex }; }
}

// For machines that cannot render to float textures: the same tea at 48 by 48 on the processor, uploaded for display.
export class CPUFluid {
  constructor(gl) {
    const n = this.n = GRID, z = () => new Float32Array(n * n); this.gl = gl; this.kind = 'cpu';
    Object.assign(this, { u: z(), v: z(), u2: z(), v2: z(), p: z(), h: z(), hv: z(), m: z(), dp: z(), tn: z(), sk: z(), fo: z(), c: z(), dv: z(), t1: z(), rest: z() }); this.grid = new Float32Array(n * n * 8);
    this.S = new Float32Array(n * n * 4); this.Dy = new Float32Array(n * n * 4); this.Ve = new Float32Array(n * n * 4);
    if (gl) this.tex = { surf: texture(gl, n, n), dye: texture(gl, n, n), vel: texture(gl, n, n) };
  }
  at(f, x, y) { const n = this.n; x = Math.min(n - 1.001, Math.max(0, x)); y = Math.min(n - 1.001, Math.max(0, y)); const i = x | 0, j = y | 0, a = x - i, b = y - j, k = j * n + i; return (f[k] * (1 - a) + f[k + 1] * a) * (1 - b) + (f[k + n] * (1 - a) + f[k + n + 1] * a) * b; }
  adv(src, dt, k = 1) { const n = this.n, o = this.t1, s = dt * n / 2 * k; for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) o[q] = this.at(src, i - this.u[q] * s, j - this.v[q] * s); src.set(o); }
  step(f) {
    const n = this.n, dt = f.dt, { u, v, u2, v2, p, h, hv, m, dp, c, dv } = this, dx = 2 / n, [ex, ey, spin, pw] = f.storm, G = (a, b, r) => Math.exp(-(a * a + b * b) / (r * r)), T = f.time;
    const X = i => (i + 0.5) / n * 2 - 1, s = dt * n / 2, inside = (i, j) => X(i) ** 2 + X(j) ** 2 < 0.97, [ax, ay, bx, by] = f.spoonA;
    for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
      const x = X(i), y = X(j), r = Math.hypot(x, y); if (r > 0.985) { u2[q] = v2[q] = 0; continue; }
      let a = this.at(u, i - u[q] * s, j - v[q] * s) * (1 - 0.13 * dt), b = this.at(v, i - u[q] * s, j - v[q] * s) * (1 - 0.13 * dt);
      if (f.spoonV[3] > 0) { const qx = bx - ax, qy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * qx + (y - ay) * qy) / Math.max(1e-6, qx * qx + qy * qy))), k = Math.min(1, G(x - ax - qx * t, y - ay - qy * t, f.spoonV[2]) * f.spoonV[3]); a += (f.spoonV[0] - a) * k; b += (f.spoonV[1] - b) * k; }
      const mk = Math.min(1.3, m[q] + 0.5 * dp[q]); if (mk > 0.002) { const w = Math.hypot(x - f.pour[0], y - f.pour[1]) + 0.05, e = f.pour[3] * 1.5 * Math.exp(-w * 1.3) / w; a += dt * mk * (Math.sin(y * 7.8 + T * 0.23) * f.conv * 0.3 + (x - f.pour[0]) * e); b += dt * mk * (Math.cos(x * 8.7 - T * 0.19) * f.conv * 0.3 + (y - f.pour[1]) * e); }
      if (pw > 0.001) { const X1 = x - ex, Y1 = y - ey, R = Math.hypot(X1, Y1) + 1e-4, xx = R / 0.3, want = spin * Math.min(xx, Math.pow(Math.max(xx, 1), -0.55)), have = (-Y1 * a + X1 * b) / R, k = (want - have) * (1 - Math.exp(-dt * pw * 2.2)); a += -Y1 / R * k; b += X1 / R * k; }
      if (f.blow[3] > 0) { const k = dt * G(x - f.blow[0], y - f.blow[1], f.blow[2]) * f.blow[3]; a += f.blowD[0] * k; b += f.blowD[1] * k; }
      if (r > 0.86) { const o = Math.max(0, (a * x + b * y) / r) * Math.min(1, (r - 0.86) / 0.1); a -= x / r * o; b -= y / r * o; }
      u2[q] = a; v2[q] = b;
    }
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i, x = X(i), y = X(j); c[q] = (v2[q + 1] - v2[q - 1] - u2[q + n] + u2[q - n]) / (2 * dx); dv[q] = 0.5 * (u2[q + 1] - u2[q - 1] + v2[q + n] - v2[q - n]) - (f.pour[2] * G(x - f.pour[0], y - f.pour[1], 0.13) * 9 + pw * Math.abs(spin) * G(x - ex, y - ey, 0.1) * 0.9) * dx; }
    const N = (q, k) => { const i = k % n, j = (k / n) | 0; return inside(i, j) ? p[k] : p[q]; };
    for (let it = 0; it < 14; it++) for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) if (inside(i, j)) { const q = j * n + i; p[q] = (N(q, q - 1) + N(q, q + 1) + N(q, q - n) + N(q, q + n) - dv[q]) * 0.25; }
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i; if (!inside(i, j)) { u[q] = v[q] = 0; continue; } u[q] = u2[q] - 0.5 * (N(q, q + 1) - N(q, q - 1)); v[q] = v2[q] - 0.5 * (N(q, q + n) - N(q, q - n)); }
    for (let d = 0; d < f.drops.length; d += 4) { const [x, y, r, a] = f.drops.slice(d, d + 4), ci = (x + 1) / 2 * n, cj = (y + 1) / 2 * n, R = Math.max(1, r * n / 2); for (let j = Math.max(0, cj - R | 0); j <= Math.min(n - 1, cj + R); j++) for (let i = Math.max(0, ci - R | 0); i <= Math.min(n - 1, ci + R); i++) { const w = 1 - ((i - ci) ** 2 + (j - cj) ** 2) / (R * R); if (w > 0) hv[j * n + i] += a * w * w; } }
    const c2 = 0.2, H = (q, k) => inside(k % n, (k / n) | 0) ? h[k] : h[q];
    for (let j = 1; j < n - 1; j++) for (let i = 1; i < n - 1; i++) { const q = j * n + i, x = X(i), y = X(j); if (!inside(i, j)) continue; const lap = (H(q, q - 1) + H(q, q + 1) + H(q, q - n) + H(q, q + n) - 4 * h[q]) / (dx * dx), rest = Math.max(-0.3, Math.min(0.12, p[q] * dx / dt * 0.032)) + f.tilt[0] * x + f.tilt[1] * y - f.blow[3] * 0.05 * G(x - f.blow[0], y - f.blow[1], 0.16); hv[q] += dt * (c2 * lap - 9 * (h[q] - rest) - f.damp * hv[q]); }
    for (let q = 0; q < n * n; q++) { h[q] = Math.max(-0.4, Math.min(0.4, h[q] + dt * hv[q])); this.fo[q] = Math.min(1.2, this.fo[q] * (1 - 0.55 * dt) + (Math.abs(hv[q]) > 1.4 ? dt * 1.2 * pw : 0)); }
    this.adv(m, dt); this.adv(dp, dt, 0.72); for (let q = 0; q < n * n; q++) { m[q] *= 1 + f.gain * dt; dp[q] *= 1 + f.gain * dt; } this.adv(this.sk, dt); this.adv(this.tn, dt);
    const { S, Dy, Ve, grid: g } = this;
    for (let j = 0, q = 0; j < n; j++) for (let i = 0; i < n; i++, q++) {
      const x = X(i), y = X(j), sp = Math.hypot(u[q], v[q]); m[q] += f.pour[2] * G(x - f.pour[0], y - f.pour[1], 0.085) * dt * 7; const dn = m[q] * 0.045 * dt; m[q] -= dn; dp[q] += dn * 0.8;
      if (pw > 0.01) { const X1 = x - ex, Y1 = y - ey, R = Math.hypot(X1, Y1), b = R < 0.14 ? 0 : 0.5 + 0.5 * Math.sin(Math.sign(spin) * Math.atan2(Y1, X1) * 2 + Math.log(R + 0.04) * 6.5 - T * 1.1), up = Math.min(dp[q], pw * dt * b * 1.1 * dp[q]), d2 = m[q] * pw * dt * (0.95 * (1 - b) + (R < 0.12 ? 3 : 0)); m[q] += up * 1.1 - d2; dp[q] += d2 * 0.9 - up; }
      this.tn[q] += (f.strength - this.tn[q]) * dt * 0.02 + f.bag[3] * dt * G(x - f.bag[0], y - f.bag[1], 0.12) * 1.6; this.sk[q] = Math.max(0, Math.min(1, this.sk[q] + dt * (f.skin - this.sk[q] * sp * 2.6)));
      const L = Math.max(0, i - 1) + j * n, Rr = Math.min(n - 1, i + 1) + j * n, B = Math.max(0, j - 1) * n + i, Tt = Math.min(n - 1, j + 1) * n + i;
      S.set([(h[Rr] - h[L]) / (2 * dx), (h[Tt] - h[B]) / (2 * dx), h[q], this.fo[q]], q * 4); Dy.set([m[q], dp[q], this.tn[q], this.sk[q]], q * 4); Ve.set([u[q], v[q], 0, 0], q * 4); g.set([u[q], v[q], h[q], m[q], c[q], dp[q], this.fo[q], this.sk[q]], q * 8);
    }
    const gl = this.gl; if (gl) for (const [t, d] of [[this.tex.surf, S], [this.tex.dye, Dy], [this.tex.vel, Ve]]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, n, n, gl.RGBA, gl.FLOAT, d); }
  }
  clear() { for (const k of ['u', 'v', 'p', 'h', 'hv', 'm', 'dp', 'tn', 'sk', 'fo']) this[k].fill(0); }
}
// everything the tea can be told in one step
export const still = () => ({ dt: 1 / 60, time: 0, spoonA: [0, 0, 0, 0], spoonV: [0, 0, 0.1, 0], storm: [0, 0, 0, 0], blow: [0, 0, 0.3, 0], blowD: [0, 0, 0, 0], pour: [0, 0, 0, 0], bag: [0, 0, 0, 0], body: new Float32Array(24), bodyR: new Float32Array(12), conv: 1, eps: 0.3, drops: [], tilt: [0, 0], damp: 0.5, gain: 0, skin: 0, strength: 0 });
