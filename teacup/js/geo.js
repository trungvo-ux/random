// Every solid in the scene, turned on a wheel or bent out of tubes. Vertices are position, normal, uv.
import { V } from './gl.js';
export const H = 1.0, RR = 1.1, CUPY = 0.17; // inner height, inner rim radius, where the inner bottom sits
export const cupR = y => RR * Math.sqrt(Math.max(0, 1 - Math.pow(1 - Math.min(1, Math.max(0, y / H)), 1.9)));
export const cupY = r => H * (1 - Math.pow(Math.max(0, 1 - (r / RR) ** 2), 1 / 1.9));

const mesh = () => ({ v: [], i: [] });
// grid of points f(u, v) -> [x,y,z]; normals by finite difference; flip turns it inside out
export function grid(nu, nv, f, { flip = false, out = mesh() } = {}) {
  const base = out.v.length / 8, e = 1e-3;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = f(u, v), v0 = Math.min(1 - e, Math.max(e, v));
    let n = V.cross(V.sub(f(u, v0 + e), f(u, v0 - e)), V.sub(f(u + e, v0), f(u - e, v0))); n = V.norm(flip ? V.mul(n, -1) : n);
    out.v.push(...p, ...n, u, v);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; out.i.push(a, b, c, b, d, c); }
  return out;
}
// smooth profile through points [r, y]
const spline = pts => t => { const n = pts.length - 1, x = Math.min(n - 1e-6, Math.max(0, t * n)), i = x | 0, f = x - i, g = k => pts[Math.min(n, Math.max(0, k))], a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); return b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f * f)); };
export const lathe = (pts, nu = 72, nv = 40, o = {}) => { const s = spline(pts); return grid(nu, nv, (u, v) => { const [r, y] = s(v), a = u * Math.PI * 2, w = o.warp ? o.warp(a, y, r) : [0, 0, 0]; return [r * Math.cos(a) + w[0], y + w[1], r * Math.sin(a) + w[2]]; }, o); };
export function tube(pts, rad, { nu = 14, nv = 40, flat = 1, out } = {}) {
  const s = spline(pts); return grid(nu, nv, (u, v) => { const c = s(v), d = V.norm(V.sub(s(Math.min(1, v + 0.004)), s(Math.max(0, v - 0.004)))), side = V.norm(V.cross(d, Math.abs(d[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])), up = V.cross(side, d), a = u * Math.PI * 2, r = typeof rad === 'function' ? rad(v) : rad; return [0, 1, 2].map(k => c[k] + side[k] * Math.cos(a) * r * flat + up[k] * Math.sin(a) * r); }, { flip: true, out });
}
export function flat(tris) { const o = mesh(); for (const [a, b, c, k = 0] of tris) { const n = V.norm(V.cross(V.sub(b, a), V.sub(c, a))), q = o.v.length / 8; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [c, 0.5, 1]]) o.v.push(...p, ...n, k, p[0] * 4 + p[1] * 3 + v * 0); o.i.push(q, q + 1, q + 2); } return o; }
const ball = (f, nu = 28, nv = 18) => grid(nu, nv, (u, v) => { const a = u * 2 * Math.PI, b = (v - 0.5) * Math.PI; return f(Math.cos(b) * Math.cos(a), Math.sin(b), Math.cos(b) * Math.sin(a)); });
const sp = (x, e) => Math.sign(x) * Math.pow(Math.abs(x), e);

export function build() {
  const g = {};
  g.cupIn = grid(120, 48, (u, v) => { const y = v < 1 ? H * v : H, a = u * Math.PI * 2, r = cupR(Math.max(1e-4, y * y * 0.35 + y * 0.65)); return [r * Math.cos(a), y * y * 0.35 + y * 0.65, r * Math.sin(a)]; }, { flip: true });
  g.cupOut = lathe([[RR, H], [RR + 0.012, H + 0.018], [RR + 0.045, H + 0.014], [RR + 0.05, H - 0.03], [RR + 0.03, 0.8], [0.98, 0.45], [0.74, 0.14], [0.55, 0.0], [0.5, -0.05], [0.53, -0.11], [0.5, -0.12]], 120, 60);
  g.handle = tube([[1.1, 0.86, 0], [1.32, 0.93, 0], [1.56, 0.82, 0], [1.6, 0.58, 0], [1.44, 0.36, 0], [1.2, 0.27, 0], [0.9, 0.3, 0]], v => 0.062 + 0.03 * Math.pow(Math.abs(v * 2 - 1), 3), { flat: 1.35 });
  g.saucer = lathe([[1.68, 0.2], [1.72, 0.235], [1.74, 0.22], [1.6, 0.12], [1.0, 0.03], [0.6, 0.0]], 120, 24);
  g.saucerTop = lathe([[0.0, 0.055], [0.3, 0.055], [0.56, 0.055], [0.64, 0.075], [0.75, 0.075], [1.1, 0.095], [1.45, 0.145], [1.62, 0.2], [1.72, 0.236]], 120, 40, { flip: true });
  const spout = k => (a, y) => { const t = Math.max(0, Math.min(1, (y - 0.42) / 0.36)), w = Math.exp(-Math.pow(Math.atan2(Math.sin(a - Math.PI), Math.cos(a - Math.PI)) / 0.5, 2)); return [-w * t * t * 0.24 * k, w * t * t * 0.08 * k, 0]; };
  g.jug = lathe([[0.31, 0.8], [0.33, 0.82], [0.345, 0.8], [0.29, 0.62], [0.42, 0.34], [0.44, 0.2], [0.32, 0.03], [0.28, 0.0]], 64, 48, { warp: spout(1) });
  g.jugIn = lathe([[0.0, 0.5], [0.2, 0.5], [0.27, 0.56], [0.27, 0.66], [0.31, 0.8]], 64, 18, { flip: true, warp: spout(1) });
  g.jugHandle = tube([[0.28, 0.72, 0], [0.5, 0.76, 0], [0.62, 0.55, 0], [0.55, 0.32, 0], [0.4, 0.24, 0]], 0.042);
  g.bowl = lathe([[0.5, 0.36], [0.52, 0.38], [0.54, 0.36], [0.5, 0.2], [0.34, 0.05], [0.28, 0.0]], 64, 30);
  g.bowlIn = lathe([[0.0, 0.06], [0.28, 0.08], [0.44, 0.18], [0.5, 0.36]], 64, 20, { flip: true });
  g.plate = lathe([[0.0, 0.05], [0.3, 0.05], [0.42, 0.06], [0.52, 0.11], [0.6, 0.14], [0.62, 0.13], [0.5, 0.05], [0.36, 0.0]], 72, 40, { flip: true });
  g.cube = ball((x, y, z) => [sp(x, 0.28) * 0.1, sp(y, 0.28) * 0.1, sp(z, 0.28) * 0.1], 32, 24);
  // a round biscuit with a scalloped edge and, once snapped, a straight side
  const bis = cut => ball((x, y, z) => { const a = Math.atan2(z, x), r = Math.pow(Math.hypot(x, z), 0.32) * 0.34 * (1 + 0.035 * Math.cos(a * 18)); let X = Math.cos(a) * r, Z = Math.sin(a) * r; if (cut) { const lim = 0.13 + 0.018 * Math.sin(Z * 40) + 0.012 * Math.sin(Z * 97 + 1); X = Math.min(X, lim); } return [X, sp(y, 0.45) * 0.045, Z]; }, 108, 20);
  g.biscuit = bis(false); g.biscuitCut = bis(true);
  g.chunk = ball((x, y, z) => { const k = 1 + 0.25 * Math.sin(x * 5 + z * 7) + 0.15 * Math.sin(y * 9 + x * 11); return [x * 0.1 * k, y * 0.04 * k, z * 0.09 * k]; }, 14, 10);
  g.bag = ball((x, y, z) => { const X = sp(x, 0.28), Z = sp(z, 0.28), e = 1 - Math.pow(Math.max(Math.abs(X), Math.abs(Z)), 6); return [X * 0.19, y * 0.075 * (0.12 + 0.88 * e) + 0.012 * Math.sin(X * 6) * Math.cos(Z * 7), Z * 0.25]; }, 40, 24);
  g.tag = ball((x, y, z) => [sp(x, 0.2) * 0.13, y * 0.012, sp(z, 0.2) * 0.15], 32, 16);
  // spoon: along +x from the bowl; u goes around, v along
  const width = v => v < 0.3 ? 0.17 * Math.pow(Math.max(0, Math.sin(Math.min(1, v / 0.3 * 0.93 + 0.0) * Math.PI)), 0.62) * (1 - v * 0.6) + 0.022 * v / 0.3 : 0.022 + 0.03 * Math.pow((v - 0.3) / 0.7, 2.2) * (1 - Math.pow(Math.max(0, (v - 0.9) / 0.1), 2) * 0.95);
  g.spoon = grid(20, 90, (u, v) => { const a = u * Math.PI * 2, w = Math.max(0.002, width(v)), x = -0.24 + 1.9 * v, b = Math.max(0, 1 - Math.pow((v - 0.14) / 0.155, 2)), z = Math.cos(a) * w, th = 0.014; const bend = 0.34 * Math.pow(Math.max(0, (v - 0.26) / 0.74), 0.8) - 0.12 * Math.pow(v, 3); return [x, Math.sin(a) * th * (0.4 + 0.6 * Math.sqrt(Math.max(0, 1 - (z / w) ** 2)) + 0.3) - 0.1 * b * (1 - Math.pow(z / w, 2) * 0.9) + bend, z]; }, { flip: false });
  g.tong = tube([[0, 1.0, 0], [0.13, 0.86, 0], [0.16, 0.5, 0], [0.13, 0.15, 0], [0.1, 0.0, 0], [0.07, -0.03, 0]], v => 0.018 + 0.012 * v, { flat: 2.2, nu: 10, nv: 30 });
  // folded paper boat: two sheets and the peak
  { const B = [-0.29, 0.13, 0], S = [0.29, 0.13, 0], k1 = [-0.14, -0.045, 0], k2 = [0.14, -0.045, 0], T = [0, 0.27, 0], t = [];
    for (const s of [1, -1]) { const m = [0, 0.075, 0.115 * s], a1 = [-0.1, 0.082, 0.085 * s], a2 = [0.1, 0.082, 0.085 * s], q1 = [-0.075, 0.0, 0.055 * s], q2 = [0.075, 0.0, 0.055 * s]; t.push([B, k1, q1, 0], [B, q1, a1, 0], [S, k2, q2, 0], [S, q2, a2, 0], [k1, k2, q1, 0], [k2, q2, q1, 0], [q1, q2, m, 0], [q1, m, a1, 0], [q2, m, a2, 0]); t.push([[-0.1, 0.05, 0.012 * s], [0.1, 0.05, 0.012 * s], T, 1], [B, a1, [-0.1, 0.05, 0.012 * s], 0.5], [S, a2, [0.1, 0.05, 0.012 * s], 0.5], [a1, a2, [0, 0.045, 0.012 * s], 0.5]); }
    g.boat = flat(t); }
  g.crew = lathe([[0.0, 0.135], [0.012, 0.133], [0.02, 0.122], [0.04, 0.108], [0.022, 0.105], [0.023, 0.09], [0.018, 0.075], [0.028, 0.06], [0.036, 0.0]], 16, 32);
  g.ring = tube(Array.from({ length: 13 }, (_, i) => [0.05 * Math.cos(i / 12 * 2 * Math.PI), 0, 0.05 * Math.sin(i / 12 * 2 * Math.PI)]), 0.016, { nu: 10, nv: 36 });
  g.disc = lathe([[0, 0], [0.5, 0], [1, 0]], 48, 6, { flip: true });
  // tea surface: unit disc, finer towards the wall; uv unused
  g.tea = grid(144, 64, (u, v) => { const r = 1 - Math.pow(1 - v, 1.25), a = u * Math.PI * 2; return [r * Math.cos(a), 0, r * Math.sin(a)]; }, { flip: true });
  const c = mesh(), q = 14; c.v.push(-q, 0, -q, 0, 1, 0, 0, 0, q, 0, -q, 0, 1, 0, 1, 0, -q, 0, q, 0, 1, 0, 0, 1, q, 0, q, 0, 1, 0, 1, 1); c.i.push(0, 2, 1, 1, 2, 3); g.cloth = c;
  return g;
}
