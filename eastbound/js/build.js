// Small mesh builder: beams, boxes and ribbons that follow the road, merged into few draw calls.
import * as T from 'three';
export class Mb {
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; this.v = 0; }
  quad(a, b, c, d, n, col) { const v = this.v; for (const q of [a, b, c, d]) { this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.c.push(col[0], col[1], col[2], col[3] ?? .6); } this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4; }
  // box from centre, three unit axes and half sizes
  obox(o, X, Y, Z, hx, hy, hz, col, skip = '') {
    const P = (a, b, c) => [o[0] + X[0] * a * hx + Y[0] * b * hy + Z[0] * c * hz, o[1] + X[1] * a * hx + Y[1] * b * hy + Z[1] * c * hz, o[2] + X[2] * a * hx + Y[2] * b * hy + Z[2] * c * hz], N = A => [-A[0], -A[1], -A[2]];
    this.quad(P(1, -1, -1), P(1, 1, -1), P(1, 1, 1), P(1, -1, 1), X, col); this.quad(P(-1, -1, 1), P(-1, 1, 1), P(-1, 1, -1), P(-1, -1, -1), N(X), col);
    this.quad(P(-1, 1, 1), P(1, 1, 1), P(1, 1, -1), P(-1, 1, -1), Y, col); this.quad(P(-1, -1, -1), P(1, -1, -1), P(1, -1, 1), P(-1, -1, 1), N(Y), col);
    if (!skip) { this.quad(P(-1, -1, 1), P(1, -1, 1), P(1, 1, 1), P(-1, 1, 1), Z, col); this.quad(P(1, -1, -1), P(-1, -1, -1), P(-1, 1, -1), P(1, 1, -1), N(Z), col); }
  }
  box(x, y, z, w, h, d, yaw, col) { const c = Math.cos(yaw), s = Math.sin(yaw); this.obox([x, y, z], [c, 0, -s], [0, 1, 0], [s, 0, c], w / 2, h / 2, d / 2, col); }
  beam(a, b, w, h, col, up = [0, 1, 0]) {
    const z = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...z) || 1; z.forEach((_, i) => z[i] /= l); let x = [up[1] * z[2] - up[2] * z[1], up[2] * z[0] - up[0] * z[2], up[0] * z[1] - up[1] * z[0]], q = Math.hypot(...x); if (q < 1e-3) { x = [1, 0, 0]; q = 1; } x = x.map(v => v / q);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]]; this.obox([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], x, y, z, w / 2, h / 2, l / 2, col, 'caps');
  }
  tube(pts, r, col, k = 8) {
    const v0 = this.v, m = pts.length; for (let i = 0; i < m; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(m - 1, i + 1)], t = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), x = new T.Vector3(0, 1, 0).cross(t); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); const y = new T.Vector3().crossVectors(t, x); for (let j = 0; j < k; j++) { const q = j / k * 6.28319, c = Math.cos(q), s = Math.sin(q), R = typeof r === 'function' ? r(i / (m - 1)) : r, n = [x.x * c + y.x * s, x.y * c + y.y * s, x.z * c + y.z * s]; this.p.push(pts[i][0] + n[0] * R, pts[i][1] + n[1] * R, pts[i][2] + n[2] * R); this.n.push(...n); this.c.push(col[0], col[1], col[2], col[3] ?? .5); } }
    for (let i = 0; i < m - 1; i++) for (let j = 0; j < k; j++) { const a = v0 + i * k + j, b = v0 + i * k + (j + 1) % k; this.i.push(a, b, b + k, a, b + k, a + k); } this.v += m * k;
  }
  // sweep a profile [(d,h)...] along a line; prof may depend on s
  sweep(line, s0, s1, step, prof, col, { flip = false } = {}) {
    const o = {}, n = Math.max(1, Math.ceil((s1 - s0) / step)), P = typeof prof === 'function' ? prof : () => prof, v0 = this.v, m = P(s0).length - 1;
    for (let i = 0; i <= n; i++) { const s = s0 + (s1 - s0) * i / n, q = P(s); line.at(s, 0, o); const rx = -o.tz, rz = o.tx; for (let k = 0; k < m; k++) { const a = q[k], b = q[k + 1], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, sg = flip ? -1 : 1, nx = -dy / l * sg, ny = dx / l * sg; for (const e of [a, b]) { this.p.push(o.x + rx * e[0], o.y + e[1], o.z + rz * e[0]); this.n.push(rx * nx, ny, rz * nx); this.c.push(col[0], col[1], col[2], col[3] ?? .8); } } }
    const w = m * 2; for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = v0 + i * w + k * 2, b = a + 1, c = a + w, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); } this.v += (n + 1) * w;
  }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); const c = new Uint8Array(this.c.map(v => Math.max(0, Math.min(255, v * 255)))); g.setAttribute('aCol', new T.BufferAttribute(c, 4, true)); g.setIndex(this.v > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g; }
}
