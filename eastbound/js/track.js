// The road: real I-80 centreline, resampled every 4 m. Everything that drives lives in (s, d): metres along, metres to the right.
export const START = 170, FINISH = 11560;
export const MARK = { w2: 2688, w3: 3390, w4: 3789, w5: 4188, w6: 4889, sf: 2334, ybi: 5243, tunA: 5363, tunB: 5539, e1: 6240, tower: 6420, e2: 6805, shore: 8650 };
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const halfWidth = s => 9.2 + 3.2 * ss(5620, 5950, s);
export class Line {
  constructor(p, step) { // p: flat xyz
    this.p = p; this.n = p.length / 3; this.step = step; this.cum = new Float32Array(this.n);
    for (let i = 1; i < this.n; i++) this.cum[i] = this.cum[i - 1] + Math.hypot(p[i * 3] - p[i * 3 - 3], p[i * 3 + 2] - p[i * 3 - 1]);
    this.len = this.cum[this.n - 1]; const t = this.tx = new Float32Array(this.n), u = this.tz = new Float32Array(this.n), g = this.ty = new Float32Array(this.n);
    for (let i = 0; i < this.n; i++) { const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1), dx = p[b * 3] - p[a * 3], dz = p[b * 3 + 2] - p[a * 3 + 2], l = Math.hypot(dx, dz) || 1; t[i] = dx / l; u[i] = dz / l; g[i] = (p[b * 3 + 1] - p[a * 3 + 1]) / l; }
  }
  // o: x y z, tangent tx tz (unit, flat), grade g, curvature k (positive bends right)
  at(s, d = 0, o = {}) {
    const q = Math.max(0, Math.min(this.len - .01, s)); let i = Math.min(this.n - 2, Math.floor(q / this.len * (this.n - 1))); while (i > 0 && this.cum[i] > q) i--; while (i < this.n - 2 && this.cum[i + 1] < q) i++;
    const f = (q - this.cum[i]) / (this.cum[i + 1] - this.cum[i] || 1), j = i + 1, p = this.p, m = (a, b) => a + (b - a) * f; let tx = m(this.tx[i], this.tx[j]), tz = m(this.tz[i], this.tz[j]); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    const e = s - q; o.tx = tx; o.tz = tz; o.g = m(this.ty[i], this.ty[j]); o.x = m(p[i * 3], p[j * 3]) - tz * d + tx * e; o.z = m(p[i * 3 + 2], p[j * 3 + 2]) + tx * d + tz * e; o.y = m(p[i * 3 + 1], p[j * 3 + 1]);
    o.k = (this.tx[i] * this.tz[j] - this.tz[i] * this.tx[j]) / (this.cum[j] - this.cum[i] || 1); return o;
  }
  // refine s for a world point, starting from a guess
  find(x, z, s) { const o = {}; for (let k = 0; k < 4; k++) { this.at(s, 0, o); s += (x - o.x) * o.tx + (z - o.z) * o.tz; } this.at(s, 0, o); return { s, d: (x - o.x) * -o.tz + (z - o.z) * o.tx }; }
}
export async function loadMap(base = 'assets/') {
  const j = await (await fetch(base + 'map.json')).json(), b = Uint8Array.from(atob(j.bin), c => c.charCodeAt(0)).buffer, T = { f4: Float32Array, i2: Int16Array, u2: Uint16Array, u1: Uint8Array };
  const get = n => { const m = j.man[n]; return new T[m.t](b, m.o, m.n); }; const route = new Line(get('route'), 4), w = get('west').slice(), west = new Line(w, 8);
  // the other carriageway dives under us to become the lower deck, and comes back up on Yerba Buena
  const o = {}; for (let i = 0; i < west.n; i++) { let best = 1e9, bs = 0; for (let k = 0; k < route.n; k += 4) { const dd = (route.p[k * 3] - w[i * 3]) ** 2 + (route.p[k * 3 + 2] - w[i * 3 + 2]) ** 2; if (dd < best) { best = dd; bs = route.cum[k]; } } route.at(bs, 0, o); west.rs ??= new Float32Array(west.n); west.rs[i] = bs; w[i * 3 + 1] = o.y - 9.4 * ss(1560, 2000, bs) * (1 - ss(5560, 5980, bs)); }
  return { man: j.man, get, route, west: new Line(w, 8), westS: west.rs };
}
