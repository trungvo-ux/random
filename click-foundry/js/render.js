// Owns the GL context. draw() paints the hero, thumb() paints a small still into any 2D canvas.
import { VERT, FRAG } from './shader.js'; import { MATERIAL_IDS, MOULD_IDS, clamp } from './materials.js';
import { flat } from './flat.js';
export const FIELD = [0.012, 0.225, 0.125], BASE = [0.93, 0.25, 0.36];      // linear light versions of the page's green and pink
const norm = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const AZ = -.36, EL = .74, DIST = 11, AT = [0, .1, 0];
const back = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), Math.cos(AZ) * Math.cos(EL)], right = norm(cross([0, 1, 0], back)), up = cross(back, right), eye = back.map((v, i) => v * DIST + AT[i]);
export const REST = { pos: 0, squash: 0, tilt: [0, 0], shear: [0, 0], heat: 0, cast: [0, 0, 0, 0], time: 0, splash: 0 };

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas; this.programs = new Map();
    const gl = this.gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, preserveDrawingBuffer: false }); this.ok = !!gl; if (!gl) { this.paper = canvas.getContext('2d'); return; }
    this.par = gl.getExtension('KHR_parallel_shader_compile'); gl.bindVertexArray(gl.createVertexArray());
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ok = false; });
    canvas.addEventListener('webglcontextrestored', () => { this.programs.clear(); this.fb = null; gl.bindVertexArray(gl.createVertexArray()); this.ok = true; this.onrestore?.(); });
  }
  prepare(k) {
    if (!this.ok) return null; let p = this.programs.get(k); if (p) return p; const gl = this.gl, id = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG(k)]]) { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(id, sh); }
    gl.linkProgram(id); p = { id, u: null }; this.programs.set(k, p); return p;
  }
  ready(k) { if (this.paper) return true; const p = this.prepare(k); return !!p && (!!p.u || !this.par || this.gl.getProgramParameter(p.id, this.par.COMPLETION_STATUS_KHR)); }
  use(k) {
    const gl = this.gl, p = this.prepare(k);
    if (!p.u) { if (!gl.getProgramParameter(p.id, gl.LINK_STATUS)) { console.error('shader ' + k, gl.getProgramInfoLog(p.id), gl.getAttachedShaders(p.id).map(s => gl.getShaderInfoLog(s)).join('\n')); this.ok = false; return null; }
      p.u = {}; const n = gl.getProgramParameter(p.id, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p.id, i).name; p.u[a] = gl.getUniformLocation(p.id, a); } }
    gl.useProgram(p.id); return p.u;
  }
  paint(q, s, w, h, zoom, blank, lift = 0) {
    const gl = this.gl, k = blank ? 6 : MOULD_IDS.indexOf(q.mould), u = this.use(k); if (!u) return;
    gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); const f = (n, ...v) => u[n] && gl['uniform' + v.length + 'f'](u[n], ...v);
    f('uRes', w, h); f('uOff', 0, lift); f('uEye', ...eye); u.uCam && gl.uniformMatrix3fv(u.uCam, false, [...right, ...up, ...back]); f('uZoom', zoom);
    f('uS', q.size); f('uH', q.tall); f('uPos', pose(q, s.pos)); f('uSquash', s.squash); f('uN', q.n || 12); f('uWear', s.wear ?? 0); f('uHeat', s.heat); f('uTime', s.time % 100); f('uMix', q.b ? q.mix : 0);
    f('uTilt', ...s.tilt); f('uShear', ...s.shear); u.uA && gl.uniform1i(u.uA, MATERIAL_IDS.indexOf(q.a)); u.uB && gl.uniform1i(u.uB, MATERIAL_IDS.indexOf(q.b || q.a)); f('uHot', ...(s.hot || [1, .4, .1]));
    f('uCast', ...s.cast); f('uSplash', s.splash); f('uField', ...FIELD); f('uBase', ...BASE); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  /** lift: how far, in pixels, the optical centre sits below the middle of the canvas. */
  draw(q, s, w, h, zoom, lift) { if (!this.ok && !this.paper) return; const c = this.canvas; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } if (this.paper) { this.paper.clearRect(0, 0, w, h); flat(this.paper, q, w / 2, h / 2 + lift, h * .062 / zoom, s.pos); return; } this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, null); this.paint(q, s, w, h, zoom, false, lift); }
  /** Render at double size off screen and shrink, so the little ones have clean edges. */
  thumb(out, q, o = {}) {
    if (this.paper) { const g = out.getContext('2d'), w = out.width, h = out.height; g.clearRect(0, 0, w, h); flat(g, q, w / 2, h * .54, o.blank ? h * .36 : h * .24, o.pos, o.blank); return; } if (!this.ok) return; const gl = this.gl, w = out.width * 2, h = out.height * 2;
    if (!this.fb) { this.fb = gl.createFramebuffer(); this.tex = gl.createTexture(); }
    gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex, 0);
    this.paint(q, { ...REST, pos: o.pos || 0, wear: o.wear || 0 }, w, h, o.zoom || .3, o.blank);
    const px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const W = out.width, H = out.height, img = new ImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let r = 0, g = 0, b = 0, a = 0; for (let j = 0; j < 4; j++) { const i = ((h - 1 - (y * 2 + (j >> 1))) * w + x * 2 + (j & 1)) * 4; r += px[i]; g += px[i + 1]; b += px[i + 2]; a += px[i + 3]; } const i = (y * W + x) * 4, k = a ? 255 / a : 0; d[i] = r * k; d[i + 1] = g * k; d[i + 2] = b * k; d[i + 3] = a / 4; }
    out.getContext('2d').putImageData(img, 0, 0);
  }
}
/** Physics units to what the shader moves. */
export function pose(q, u) { switch (q.mould) { case 'dial': return -u * 2 * Math.PI / q.n - .9; case 'rocker': return (.5 - u) * .30; case 'latch': return (1 - u) * .98; case 'slider': return u / (q.n - 1) * 2.4 - 1.2; default: return u; } }
/** World point to 0..1 across the canvas. */
export function project(p, aspect, zoom) { const d = p.map((v, i) => v - eye[i]), z = -(d[0] * back[0] + d[1] * back[1] + d[2] * back[2]); const x = (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / z / zoom, y = (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / z / zoom; return [x / aspect + .5, .5 - y]; }
/** A canvas point onto the horizontal plane at height y. */
export function unproject(nx, ny, y, aspect, zoom) { const ux = (nx - .5) * aspect * zoom, uy = (.5 - ny) * zoom, d = [0, 1, 2].map(i => right[i] * ux + up[i] * uy - back[i]), t = (y - eye[1]) / d[1]; return [eye[0] + d[0] * t, eye[2] + d[2] * t]; }
export const zoomFor = q => ({ latch: .325, slider: .325, rocker: .30, keycap: .30 })[q.mould] || .285;
