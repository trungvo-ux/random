// A brush. Takes a Guide (flat drawing + which way the hand moves + how fussy to be) and paints it
// with tens of thousands of bristled, height-carrying strokes into two textures: colour and height.
export const W = 1000, H = 1200;
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const GW = 250, GH = 300, S = 4;
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };

export class Guide {
  constructor(seed = 1) {
    this.r = rng(seed); this.c = mk(W, H); this.x = this.c.getContext('2d', { willReadFrequently: true });
    this.m = mk(GW, GH).getContext('2d', { willReadFrequently: true });
    this.dir = new Float32Array(GW * GH); this.det = new Float32Array(GW * GH); this.marks = [];
    this.top = mk(W, H); this.t = this.top.getContext('2d'); // crisp finishing touches: lettering, eyelids
  }
  // Fill a path into the colour guide; `dir` (radians or fn) and `det` (0..1) are stamped where it lands.
  shape(p, fill, { dir = null, det = null, blur = 0, alpha = 1, rim = det >= .4 && !blur ? 5 : 0 } = {}) {
    const path = typeof p === 'string' ? new Path2D(p) : p, x = this.x;
    x.save(); x.globalAlpha = alpha; if (blur) x.filter = `blur(${blur}px)`; x.fillStyle = fill; x.fill(path); x.restore();
    if (dir === null && det === null) return this;
    const m = this.m; m.setTransform(1, 0, 0, 1, 0, 0); m.clearRect(0, 0, GW, GH); m.setTransform(1 / S, 0, 0, 1 / S, 0, 0); m.fillStyle = '#000'; m.fill(path);
    const d = m.getImageData(0, 0, GW, GH).data;
    for (let i = 0; i < GW * GH; i++) if (d[i * 4 + 3] > 127) { if (dir !== null) this.dir[i] = typeof dir === 'function' ? dir((i % GW) * S, (i / GW | 0) * S) : dir; if (det !== null) this.det[i] = det; }
    // near its edge a stroke follows the outline, the way a hand does
    if (rim && dir !== null) { const c = mk(GW, GH).getContext('2d', { willReadFrequently: true }); c.filter = `blur(${rim / 2}px)`; c.drawImage(m.canvas, 0, 0); const b = c.getImageData(0, 0, GW, GH).data, at = (x, y) => b[(Math.max(0, Math.min(GH - 1, y)) * GW + Math.max(0, Math.min(GW - 1, x))) * 4 + 3];
      for (let y = 0; y < GH; y++) for (let X = 0; X < GW; X++) { const i = y * GW + X; if (d[i * 4 + 3] < 100 || b[i * 4 + 3] > 236) continue; const gx = at(X + 1, y) - at(X - 1, y), gy = at(X, y + 1) - at(X, y - 1); if (gx * gx + gy * gy > 60) this.dir[i] = Math.atan2(gy, gx) + Math.PI / 2; } }
    return this;
  }
  line(p, col, w, { alpha = 1, blur = 0 } = {}) { const x = this.x; x.save(); x.globalAlpha = alpha; if (blur) x.filter = `blur(${blur}px)`; x.strokeStyle = col; x.lineWidth = w; x.lineCap = x.lineJoin = 'round'; x.stroke(new Path2D(p)); x.restore(); return this; }
  lin(x0, y0, x1, y1, ...st) { const g = this.x.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
  rad(x, y, r0, r1, ...st) { const g = this.x.createRadialGradient(x, y, r0, x, y, r1); st.forEach(([o, c]) => g.addColorStop(o, c)); return g; }
  // Forget any deliberate strokes that would land on this shape (things in front go in front).
  clear(p, from = 0) { const path = new Path2D(p), m = this.m; m.setTransform(1, 0, 0, 1, 0, 0); this.marks = this.marks.filter((k, i) => i < from || ![-.45, 0, .45].some(o => m.isPointInPath(path, k.x + Math.cos(k.ang) * k.len * o, k.y + Math.sin(k.ang) * k.len * o))); return this; }
  // One deliberate stroke of the brush, laid on after everything else.
  mark(x, y, ang, len, w, col, o = {}) { this.marks.push({ x, y, ang, len, w, col: typeof col === 'string' ? hex(col) : col, bend: 0, a: 1, h: .75, ...o }); return this; }
}

const VS = `#version 300 es
in vec2 q; in vec4 a; in vec4 b; in vec4 c; in vec4 e; out vec2 uv; out vec4 col; out vec3 k; out vec2 dim;
void main(){ // a: x y ang len  b: w bend seed height  c: rgba  e: second colour + dry
 uv=q; vec2 l=vec2(q.x*a.w*.5,q.y*b.x*.5+b.y*(q.x*q.x-.4)*a.w*.5); float s=sin(a.z),o=cos(a.z);
 vec2 p=a.xy+vec2(l.x*o-l.y*s,l.x*s+l.y*o); col=c; k=vec3(b.z,b.w,e.a); dim=vec2(a.w,b.x);
 gl_Position=vec4(p.x/${W}.*2.-1.,p.y/${H}.*2.-1.,0,1); c2=e.rgb; }`.replace('out vec2 dim;', 'out vec2 dim; out vec3 c2;');
const FS = `#version 300 es
precision highp float; in vec2 uv; in vec4 col; in vec3 k; in vec2 dim; in vec3 c2; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ float br=max(3.,dim.y*.42), z=k.x*91.7;
 float b=n(vec2(uv.x*dim.x*.018+z,uv.y*br+z)), f=n(vec2(uv.x*dim.x*.05+z,uv.y*br*2.3+z*2.)); float bb=b*.65+f*.35;
 float e=1.-smoothstep(.72,1.,abs(uv.y)+(bb-.5)*.35); float u=uv.x+(n(vec2(uv.y*br*.8,z))-.5)*.5*min(1.,dim.y/dim.x*2.);
 float en=smoothstep(-1.,-.86,u)*(1.-smoothstep(.62,1.,u+(bb-.5)*.5)); float dry=smoothstep(k.z*(.35+.65*(uv.x*.5+.5)),k.z+.14,bb+.12);
 float a=col.a*e*en*mix(1.,dry,step(.01,k.z)); vec3 cc=mix(col.rgb,c2,smoothstep(.35,.75,n(vec2(uv.y*2.1+z,uv.x*.7+z)))); cc*=.93+.14*bb;
 o0=vec4(cc,a); float ridge=smoothstep(.5,.85,abs(uv.y)); o1=vec4(vec3(k.y*(.35+.5*bb+.22*ridge+.12*smoothstep(.2,.8,uv.x))),a*.92); }`;
const TS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D t; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){ vec2 p=(uv*.5+.5)*vec2(1000.,1200.); float b=n(vec2(p.x*.05+p.y*.1,p.y*.42-p.x*.12)); vec2 w=vec2(n(p*.13)-.5,n(p*.13+40.)-.5)*3.2; vec4 c=texture(t,(p+w)/vec2(1000.,1200.)); o0=vec4(c.rgb/max(c.a,.001)*(.84+.3*b),c.a*smoothstep(.02,.22,b)); o1=vec4(vec3(.5+.4*b),c.a);} `;

export const prog = (gl, v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); return p; };
export const tex = (gl, w, h, data = null, f = gl.LINEAR) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data); for (const k of ['MIN', 'MAG']) gl.texParameteri(gl.TEXTURE_2D, gl[`TEXTURE_${k}_FILTER`], f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };

// How the hand works: big brushes everywhere, then smaller ones only where the picture asks for them.
const PASSES = [{ w: 74, blur: 12, gap: .42, max: 260, thr: 46, need: 0, h: .5 }, { w: 38, blur: 6, gap: .5, max: 150, thr: 34, need: 0, h: .6 },
  { w: 20, blur: 3, gap: .6, max: 95, thr: 30, need: 13, h: .72 }, { w: 10, blur: 1.2, gap: .7, max: 56, thr: 30, need: 15, h: .8, det: .35 }, { w: 5.5, blur: 0, gap: .8, max: 30, thr: 36, need: 20, h: .8, det: .7 }];

export function strokes(g) {
  const r = g.r, out = [], px = (d, x, y) => { x = x < 0 ? 0 : x > W - 1 ? W - 1 : x | 0; y = y < 0 ? 0 : y > H - 1 ? H - 1 : y | 0; const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const at = (f, x, y) => f[Math.max(0, Math.min(GH - 1, y / S | 0)) * GW + Math.max(0, Math.min(GW - 1, x / S | 0))];
  const dist = (a, b) => Math.abs(a[0] - b[0]) * .3 + Math.abs(a[1] - b[1]) * .5 + Math.abs(a[2] - b[2]) * .25;
  const blurred = b => { if (!b) return g.x.getImageData(0, 0, W, H).data; const x = mk(W, H).getContext('2d', { willReadFrequently: true }); x.drawImage(g.c, 0, 0); x.filter = `blur(${b}px)`; x.drawImage(g.c, 0, 0); return x.getImageData(0, 0, W, H).data; };
  let prev = null;
  for (const p of PASSES) {
    const d = blurred(p.blur), st = p.w * p.gap, list = [];
    for (let gy = -st; gy < H + st; gy += st) for (let gx = -st; gx < W + st; gx += st) {
      const x = gx + (r() - .5) * st * 1.6, y = gy + (r() - .5) * st * 1.6, c = px(d, x, y), det = at(g.det, x, y);
      if (p.det && det < p.det * r()) { if (!prev || dist(c, px(prev, x, y)) < p.need * 2.2) continue; }
      else if (p.need && dist(c, px(prev, x, y)) < p.need * (1.15 - det * .75) && r() > det * .3) continue;
      const base = at(g.dir, x, y) + (r() - .5) * .34; let ext = [0, 0], ax = Math.cos(base), ay = Math.sin(base);
      const lim = p.max * (1 - det * .45) * (.6 + r() * .7) / 2;
      for (const s of [1, -1]) { let e = 0; while (e < lim) { e += 5; if (dist(c, px(d, x + ax * e * s, y + ay * e * s)) > p.thr * (p.need ? .62 : .8)) break; } ext[s > 0 ? 0 : 1] = e; }
      const len = Math.max(p.w * 1.1, ext[0] + ext[1] + p.w * .35), sh = (ext[0] - ext[1]) / 2, far = at(g.dir, x + ax * len * .4, y + ay * len * .4); let bend = Math.sin(far - base) * .35;
      const j = (r() - .5) * 20, t = (r() - .5) * 15, cc = [c[0] + j + t, c[1] + j, c[2] + j - t], v = 11, c2 = cc.map(k => k + (r() - .5) * 2 * v * 1.6);
      list.push([x + ax * sh, y + ay * sh, r() < .5 ? base : base + Math.PI, len, p.w * (.75 + r() * .5), bend * (r() < .5 ? 1 : 1), r(), p.h, ...cc.map(k => k / 255), .97, ...c2.map(k => k / 255), r() < .22 ? .35 + r() * .2 : 0]);
      const q = list[list.length - 1]; if (q[2] !== base) q[5] *= 1;
    }
    for (let i = list.length - 1; i > 0; i--) { const k = r() * (i + 1) | 0; [list[i], list[k]] = [list[k], list[i]]; }
    for (const s of list) out.push(s); prev = d;
  }
  for (const m of g.marks) out.push([m.x, m.y, m.ang, m.len, m.w, m.bend, r(), m.h, ...m.col.map(k => k / 255 + (r() - .5) * .03), m.a, ...m.col.map(k => k / 255 + (r() - .5) * .14), m.dry || 0]);
  return out;
}

export function paint(gl, g, onto = null) {
  const color = tex(gl, W, H), height = tex(gl, W, H), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, color, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, height, 0);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, W, H); gl.clearColor(.62, .5, .36, 1); gl.clear(gl.COLOR_BUFFER_BIT);
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const P = paint.p ||= new Map(); if (!P.has(gl)) P.set(gl, [prog(gl, VS, FS), prog(gl, '#version 300 es\nin vec2 q; out vec2 uv; void main(){uv=q;gl_Position=vec4(q,0,1);}', TS)]);
  const [ps, pt] = P.get(gl), S_ = strokes(g), data = new Float32Array(S_.length * 16); S_.forEach((s, i) => data.set(s, i * 16));
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao); gl.useProgram(ps);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  ['a', 'b', 'c', 'e'].forEach((n, i) => { const l = gl.getAttribLocation(ps, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 64, i * 16); gl.vertexAttribDivisor(l, 1); });
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S_.length);
  gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, qb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const t = tex(gl, 1, 1); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, g.top); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.useProgram(pt); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(gl.getUniformLocation(pt, 't'), 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(t); gl.deleteBuffer(ib); gl.deleteVertexArray(vao); gl.deleteBuffer(qb);
  return { color, height, count: S_.length };
}
