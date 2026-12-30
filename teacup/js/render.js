import { program, target, texture, canvasTexture, M, V } from './gl.js';
import * as S from './shaders.js'; import { build, cupR, H, CUPY } from './geo.js'; import * as paint from './paint.js';

export const LIGHT = V.norm([-0.46, 0.76, -0.46]);
export const MAT = { cloth: 0, cup: 1, inside: 2, saucer: 3, silver: 4, paper: 5, sugar: 6, biscuit: 7, bag: 8, crew: 9, tag: 10, milk: 11, glaze: 12 };
export const LEAVES = 210;

export class Renderer {
  constructor(gl, half) {
    this.gl = gl; const geo = build(); this.mesh = {};
    for (const k in geo) { const g = geo[k], vao = gl.createVertexArray(); gl.bindVertexArray(vao); const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
      [[3, 0], [3, 12], [2, 24]].forEach(([n, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 32, o); }); const e = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(g.i), gl.STATIC_DRAW); this.mesh[k] = { vao, n: g.i.length }; }
    gl.bindVertexArray(null);
    this.p = { obj: program(gl, S.OBJ_V, S.OBJ_F, 'obj'), tea: program(gl, S.TEA_V, S.TEA_F, 'tea'), cau: program(gl, S.CAU_V, S.CAU_F, 'cau'), nep: program(gl, S.NEP_V, S.NEP_F, 'nep'), leaf: program(gl, S.LEAF_V, S.LEAF_F, 'leaf'), rib: program(gl, S.RIB_V, S.RIB_F, 'rib'), stm: program(gl, S.STM_V, S.STM_F, 'steam') };
    const R = { wrap: gl.REPEAT };
    this.t = { tOut: canvasTexture(gl, paint.outer(), R), tIn: canvasTexture(gl, paint.inner(), R), tRose: canvasTexture(gl, paint.rose()), tSau: canvasTexture(gl, paint.saucer()), uNoise: texture(gl, 256, 256, { fmt: gl.RGBA8, wrap: gl.REPEAT, data: paint.noise() }) };
    this.leafT = target(gl, 1024, 1024, { fmt: gl.RGBA8 }); this.cauT = target(gl, 320, 320, half ? {} : { fmt: gl.RGBA8 });
    this.leafV = gl.createVertexArray(); gl.bindVertexArray(this.leafV); const q = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.leafB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.leafB); gl.bufferData(gl.ARRAY_BUFFER, LEAVES * 24, gl.DYNAMIC_DRAW); [[1, 4, 0], [2, 2, 16]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 24, o); gl.vertexAttribDivisor(i, 1); });
    this.ribV = gl.createVertexArray(); gl.bindVertexArray(this.ribV); this.ribB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.ribB); this.ribA = new Float32Array(9 * 24000); gl.bufferData(gl.ARRAY_BUFFER, this.ribA.byteLength, gl.DYNAMIC_DRAW); [[0, 3, 0], [1, 4, 12], [2, 2, 28]].forEach(([i, n, o]) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 36, o); });
    this.empty = gl.createVertexArray(); gl.bindVertexArray(null); this.VP = M.id(); this.eye = [0, 8, 5]; this.ribN = 0;
  }
  // fit the saucer on a phone and the whole table on a desk; `hem` px at the bottom belong to the forecast
  camera(w, h, hem, zoom = 0, shake = [0, 0, 0]) {
    const asp = w / h, port = asp < 1, tilt = 0.60 - zoom * 0.34, fov = 0.40, vis = h - hem;
    const needH = (port ? 3.72 : 1.99) * (h / vis), needW = port ? 1.82 : 3.22; let half = Math.max(needH * (port ? 0.92 : 1), needW / asp); if (port) half = Math.max(needW / asp, needH * 0.0 + 3.4 * h / vis);
    half *= 1 - 0.5 * zoom * (port ? 0.7 : 1); const d = half / Math.tan(fov / 2), c = [shake[0], 0.42 * (1 - zoom) + 0.2 * zoom + shake[1], shake[2]];
    this.eye = [c[0], c[1] + Math.cos(tilt) * d, c[2] + Math.sin(tilt) * d]; const P = M.persp(fov, asp, d * 0.3, d * 3), off = M.t(0, hem / h, 0);
    this.view = M.look(this.eye, c, [0, 1, 0]); this.VP = M.chain(off, P, this.view); this.w = w; this.h = h; this.right = [this.view[0], this.view[4], this.view[8]]; this.up = [this.view[1], this.view[5], this.view[9]]; this.k = { t: Math.tan(fov / 2), asp, off: hem / h }; this.zoom = zoom;
  }
  project(p) { const [x, y, , w] = M.apply(this.VP, p); return [(x / w + 1) / 2 * this.w, (1 - y / w) / 2 * this.h]; }
  // css pixels to a point on the plane y = h
  plane(px, py, h) { const { t, asp, off } = this.k, x = (px / this.w * 2 - 1) * t * asp, y = (1 - py / this.h * 2 - off) * t, f = [-this.view[2], -this.view[6], -this.view[10]], d = [0, 1, 2].map(i => f[i] + this.right[i] * x + this.up[i] * y), k = (h - this.eye[1]) / d[1]; return [this.eye[0] + d[0] * k, this.eye[2] + d[2] * k]; }
  // ribbons: every string, stream, raindrop and bolt goes through here
  ribbon(pts, w, c, kind = 0) { const a = this.ribA; let L, R; const n = pts.length; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[Math.min(n - 1, i + 1)], o = pts[Math.max(0, i - 1)], d = V.sub(q, o), s = V.norm(V.cross(d, V.sub(this.eye, p))), W = typeof w === 'function' ? w(n > 1 ? i / (n - 1) : 0) : w, l = V.add(p, V.mul(s, -W)), r = V.add(p, V.mul(s, W));
    if (i && this.ribN + 6 < 24000) for (const [v, k] of [[L, -1], [R, 1], [l, -1], [R, 1], [r, 1], [l, -1]]) { a.set(v, this.ribN * 9); a.set(c, this.ribN * 9 + 3); a[this.ribN * 9 + 7] = k; a[this.ribN * 9 + 8] = kind; this.ribN++; } L = l; R = r; } }
  bead(p, r, c, kind = 0) { const u = V.mul(this.up, r); this.ribbon([V.sub(p, u), V.sub(p, V.mul(u, 0.4)), V.add(p, V.mul(u, 0.4)), V.add(p, u)], t => r * (t === 0 || t === 1 ? 0.35 : 0.95), c, kind); }
  leaves(data) { const gl = this.gl; gl.bindBuffer(gl.ARRAY_BUFFER, this.leafB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data); gl.bindFramebuffer(gl.FRAMEBUFFER, this.leafT.fb); gl.viewport(0, 0, 1024, 1024); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); this.p.leaf.use(); gl.bindVertexArray(this.leafV); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, LEAVES); }
  caustics(tex, s) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, this.cauT.fb); gl.viewport(0, 0, 320, 320); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    this.p.cau.use({ tSurf: tex.surf, LC: LIGHT, depth: s.level * 0.95, T: s.T }); const m = this.mesh.tea; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0);
    this.p.nep.use({ LC: LIGHT }); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 220 * 16 * 6);
  }
  draw(s, tex, list) {
    const gl = this.gl, p = this.p; if (s.level > 0.01) this.caustics(tex, s);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight); gl.clearColor(0.8, 0.1, 0.1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true);
    const com = { eye: this.eye, L: LIGHT, dim: s.dim, T: s.T, flash: s.flash, flashP: s.flashP, blob: s.blob, sp0: s.sp0, sp1: s.sp1, spW: s.spW, uNoise: this.t.uNoise, VP: this.VP };
    const Rt = cupR(s.level), tx = { ...this.t, tLeaf: this.leafT.tex, tCau: this.cauT.tex, wet: s.wet }, top = CUPY + s.level;
    const item = d => { p.obj.set({ Mo: d.m, mat: d.mat, col: d.col || [1, 1, 1, 0.05], par: d.par || [0, 0, 0, 0] }); const m = this.mesh[d.mesh]; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); };
    // nearest first, so that whatever the tea, the saucer and the hem of the page cover is never shaded
    const LATE = { cupIn: 1, saucerTop: 2, saucer: 2, plate: 2, cloth: 3 }, late = list.filter(d => LATE[d.mesh]).sort((a, b) => LATE[a.mesh] - LATE[b.mesh]), solid = l => { p.obj.use({ ...com, ...tx, winK: 1, under: [0, 0, 0, 0] }); for (const d of l) item(d); };
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, Math.max(0, Math.floor((this.k.off * this.h - 2) / this.h * gl.drawingBufferHeight)), gl.drawingBufferWidth, gl.drawingBufferHeight);
    solid(list.filter(d => !LATE[d.mesh]));
    if (s.level > 0.012) {
      const inv = M.inv(s.cup); const e = M.apply(inv, this.eye).slice(0, 3);
      p.tea.use({ ...com, ...tx, winK: 2.9, Mo: s.cup, eyeC: e, LC: LIGHT, level: s.level, slope: s.slope, Rt, storm: s.storm, temp: s.temp, strength: s.strength, tSurf: tex.surf, tDye: tex.dye, tVel: tex.vel });
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
      const m = this.mesh.tea; gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
      // what is under the surface, seen through it
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.GREATER); gl.depthMask(false); p.obj.use({ ...com, ...tx, winK: 1, under: [1, top, Rt, 3.2 + s.cloudy * 9] }); for (const d of list) if (d.wet) item(d); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.STENCIL_TEST);
    }
    solid(late);
    if (this.ribN) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.bindBuffer(gl.ARRAY_BUFFER, this.ribB); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ribA, 0, this.ribN * 9); p.rib.use({ VP: this.VP }); gl.bindVertexArray(this.ribV); gl.drawArrays(gl.TRIANGLES, 0, this.ribN); this.ribN = 0; }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if (s.steam + s.storm > 0.02 && this.zoom < 0.95) { p.stm.use({ ...com, steam: s.steam * (1 - this.zoom), storm: s.storm * (1 - this.zoom), spin: s.spin, ang: s.ang, puff: s.puff, drift: s.drift }); const m = this.mesh.disc; gl.bindVertexArray(m.vao); [[1.45, 1.36, 0], [1.8, 1.48, 1], [2.15, 1.58, 2]].map(([y, r, i]) => [y, r, (y - 0.97) * (0.62 * Math.min(1, s.storm * 1.4)) - 0.12, i]).forEach(l => { p.stm.set({ lay: l }); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0); }); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null);
  }
}
