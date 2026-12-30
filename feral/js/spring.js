// One damped spring, used by every moving thing in the reserve. Semi-implicit Euler, sub-stepped so stiff springs stay stable.
export class Spring {
  constructor(x = 0, k = 170, c = 18, m = 1) { this.x = x; this.v = 0; this.t = x; this.k = k; this.c = c; this.m = m; }
  tune(k, c, m = this.m) { this.k = k; this.c = c; this.m = m; return this; }
  to(t) { this.t = t; return this; }
  kick(v) { this.v += v; return this; }
  snap(x) { this.x = this.t = x; this.v = 0; return this; }
  step(dt) {
    let left = Math.min(dt, 0.1);
    while (left > 1e-6) {
      const h = Math.min(left, 1 / 240);
      this.v += ((this.t - this.x) * this.k - this.v * this.c) / this.m * h;
      this.x += this.v * h; left -= h;
    }
    return this.x;
  }
  get resting() { return Math.abs(this.v) < 1e-3 && Math.abs(this.t - this.x) < 1e-3; }
}

// Closed-form 0→1 response of a spring released at rest.
export function springAt(t, k, c, m = 1) {
  const w0 = Math.sqrt(k / m), z = c / (2 * Math.sqrt(k * m));
  if (z < 1) { const wd = w0 * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t)); }
  if (z - 1 < 1e-6) return 1 - Math.exp(-w0 * t) * (1 + w0 * t);
  const s = w0 * Math.sqrt(z * z - 1), a = -z * w0;
  return 1 - Math.exp(a * t) * (Math.cosh(s * t) - (a / s) * Math.sinh(s * t));
}

// Seconds until the spring stays within eps of its target.
export function settleTime(k, c, m = 1, eps = 0.005, max = 6) {
  let last = 0; for (let t = 0; t <= max; t += 1 / 240) if (Math.abs(1 - springAt(t, k, c, m)) > eps) last = t;
  return Math.max(0.08, last + 1 / 240);
}

// The same motion as a CSS timing function: { easing: 'linear(0, …, 1)', duration: ms }.
export function springToLinear(k, c, m = 1, tolerance = 0.004) {
  const T = settleTime(k, c, m), N = 240, pts = Array.from({ length: N + 1 }, (_, i) => [i / N, springAt(i / N * T, k, c, m)]);
  pts[0][1] = 0; pts[N][1] = 1;
  const keep = new Set([0, N]); // Douglas–Peucker on vertical error
  (function cut(a, b) { let worst = 0, at = -1; for (let i = a + 1; i < b; i++) { const y = pts[a][1] + (pts[b][1] - pts[a][1]) * (i - a) / (b - a), e = Math.abs(y - pts[i][1]); if (e > worst) { worst = e; at = i; } } if (worst > tolerance) { keep.add(at); cut(a, at); cut(at, b); } })(0, N);
  const f = n => String(+n.toFixed(4));
  const easing = 'linear(' + [...keep].sort((a, b) => a - b).map(i => i === 0 ? '0' : i === N ? '1' : `${f(pts[i][1])} ${f(i / N * 100)}%`).join(', ') + ')';
  return { easing, duration: Math.round(T * 1000) };
}
