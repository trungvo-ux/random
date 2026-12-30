// The fabric as a grid of nodes, one at every stitch corner, joined to their neighbours by springs and to the wall by weak ones. Pure numbers.
export class Cloth {
  constructor(cols, rows) { this.w = cols + 1; this.h = rows + 1; const n = this.n = this.w * this.h; this.d = new Float32Array(n * 2); this.v = new Float32Array(n * 2); this.top = rows; this.energy = 0; this.asleep = true; }
  wake() { this.asleep = false; }
  /** f(x, y in stitches) => [vx, vy] kick for nodes within `rad` of a point. */
  kick(x, y, rad, vx, vy, radial = 0) {
    const { w, h, v } = this; for (let j = Math.max(0, Math.floor(y - rad)); j <= Math.min(h - 1, y + rad); j++) for (let i = Math.max(0, Math.floor(x - rad)); i <= Math.min(w - 1, x + rad); i++) {
      const a = i - x, b = j - y, q = Math.hypot(a, b), f = Math.exp(-3 * q * q / (rad * rad)), k = (j * w + i) * 2; v[k] += f * (vx + radial * a / (q + .5)); v[k + 1] += f * (vy - radial * b / (q + .5));
    } this.asleep = false;
  }
  /** grab: { x, y (stitches), dx, dy (px), rad } pulls. poke: { x, y, push (px), rad } spreads. */
  step(dt, m, grab, poke) {
    if (this.asleep && !grab && !poke) return; this.asleep = false;
    const { w, d, v } = this, H = Math.min(this.h, this.top + 1), ks = m.ks, kh = m.kh, damp = Math.exp(-m.damp * dt); let e = 0;
    for (let j = 0; j < H; j++) for (let i = 0; i < w; i++) {
      const k = (j * w + i) * 2; let ax = -kh * d[k], ay = -kh * d[k + 1];
      if (i) { ax += ks * .8 * (d[k - 2] - d[k]); ay += ks * .8 * (d[k - 1] - d[k + 1]); }
      if (i < w - 1) { ax += ks * .8 * (d[k + 2] - d[k]); ay += ks * .8 * (d[k + 3] - d[k + 1]); }
      if (j) { ax += ks * (d[k - w * 2] - d[k]); ay += ks * (d[k - w * 2 + 1] - d[k + 1]); }
      if (j < H - 1) { ax += ks * (d[k + w * 2] - d[k]); ay += ks * (d[k + w * 2 + 1] - d[k + 1]); }
      if (!i || i === w - 1) { ax -= 900 * d[k]; }
      if (grab) { const a = i - grab.x, b = j - grab.y, q = (a * a + b * b) / (grab.rad * grab.rad); if (q < 3) { const f = Math.exp(-q * 1.5), s = 9000 * f; ax += s * (grab.dx * f - d[k]); ay += s * (grab.dy * f - d[k + 1]); } }
      if (poke) { const a = i - poke.x, b = j - poke.y, r = Math.hypot(a, b) + .001; if (r < poke.rad * 2) { const f = Math.exp(-(r * r) / (poke.rad * poke.rad)), s = 7000 * f, p = poke.push * f; ax += s * (a / r * p - d[k]); ay += s * (-b / r * p - d[k + 1]); } }
      v[k] = (v[k] + ax * dt) * damp; v[k + 1] = (v[k + 1] + ay * dt) * damp;
    }
    for (let k = 0; k < H * w * 2; k++) { d[k] += v[k] * dt; e += v[k] * v[k] + d[k] * d[k] * 4; }
    this.energy = e; if (e < this.n * .002 && !grab && !poke) { this.asleep = true; d.fill(0); v.fill(0); }
  }
}
