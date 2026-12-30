// Pure motion maths. No DOM. A "series" is { dt, x:[], y:[] } sampled evenly in time.
export const DT = 1 / 120;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, k) => a + (b - a) * k;

/** Uneven pointer samples [{t,x,y}] (seconds) to an even series. */
export function resample(samples, dt = DT) {
  const s = samples.filter((p, i) => i === 0 || p.t > samples[i - 1].t);
  if (!s.length) return { dt, x: [0], y: [0] };
  const t0 = s[0].t, T = s[s.length - 1].t - t0, n = Math.max(1, Math.round(T / dt));
  const x = [], y = [];
  for (let i = 0, j = 0; i <= n; i++) {
    const t = t0 + (i / n) * T;
    while (j < s.length - 2 && s[j + 1].t < t) j++;
    const a = s[j], b = s[j + 1] || a, k = b.t > a.t ? clamp((t - a.t) / (b.t - a.t), 0, 1) : 0;
    x.push(lerp(a.x, b.x, k)); y.push(lerp(a.y, b.y, k));
  }
  return { dt: T > 0 ? T / n : dt, x, y };
}

/** Drop the dead air before the hand starts and after it stops. Pauses in between are sacred. */
export function trimStill(samples, dist = 4, tail = 0.1) {
  if (samples.length < 2) return samples;
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) > dist, z = samples[samples.length - 1];
  let i = 0, j = samples.length - 1;
  while (i < samples.length - 1 && !far(samples[i + 1], samples[0])) i++;
  while (j > i + 1 && !far(samples[j - 1], z)) j--;
  const end = samples[j].t + tail;
  return samples.slice(i).filter((p, k) => k < 2 || p.t <= end);
}

/** Gaussian smoothing that keeps both endpoints exactly where they were. */
export function smooth(a, sigma) {
  if (sigma < 0.3 || a.length < 3) return a.slice();
  const r = Math.min(a.length - 1, Math.ceil(sigma * 3)), n = a.length - 1, w = [];
  for (let k = 0; k <= r; k++) w.push(Math.exp(-(k * k) / (2 * sigma * sigma)));
  const at = i => (i < 0 ? 2 * a[0] - a[-i] : i > n ? 2 * a[n] - a[2 * n - i] : a[i]);
  return a.map((v, i) => {
    let s = v, W = 1;
    for (let k = 1; k <= r; k++) { s += w[k] * (at(i - k) + at(i + k)); W += 2 * w[k]; }
    return s / W;
  });
}

export const at = (arr, i) => {
  if (i <= 0) return arr[0];
  if (i >= arr.length - 1) return arr[arr.length - 1];
  const k = i | 0; return arr[k] + (arr[k + 1] - arr[k]) * (i - k);
};
export const duration = s => (s.x.length - 1) * s.dt;

/** Apply the rail's edits: trim (fractions), steadiness (seconds of blur), stretch (time multiplier). */
export function edit(series, { from = 0, to = 1, stretch = 1, steady = 0 } = {}) {
  const n = series.x.length - 1, a = from * n, b = Math.max(a + 2, to * n), T = (b - a) * series.dt;
  const m = Math.max(2, Math.round((T * stretch) / DT)), pick = arr => {
    const s = smooth(arr, steady / series.dt), out = [];
    for (let i = 0; i <= m; i++) out.push(at(s, a + ((b - a) * i) / m));
    return out;
  };
  return { dt: (T * stretch) / m, x: pick(series.x), y: pick(series.y) };
}

export function speeds(s, blur = 0.018) {
  const x = smooth(s.x, blur / s.dt), y = smooth(s.y, blur / s.dt), n = x.length;
  return x.map((_, i) => {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
    return b > a ? Math.hypot(x[b] - x[a], y[b] - y[a]) / ((b - a) * s.dt) : 0;
  });
}

/** How far along is it, 0 to 1. Along the straight chord when there is one, else along the ink. */
export function progress(s, force) {
  const n = s.x.length - 1, dx = s.x[n] - s.x[0], dy = s.y[n] - s.y[0], chord = Math.hypot(dx, dy);
  let ext = 0; for (let i = 0; i <= n; i++) ext = Math.max(ext, Math.hypot(s.x[i] - s.x[0], s.y[i] - s.y[0]));
  const kind = force || (chord > 0.45 * ext && chord > 1e-6 ? 'chord' : 'arc');
  if (kind === 'chord') return { kind, p: s.x.map((x, i) => ((x - s.x[0]) * dx + (s.y[i] - s.y[0]) * dy) / (chord * chord || 1)) };
  const p = [0]; for (let i = 1; i <= n; i++) p.push(p[i - 1] + Math.hypot(s.x[i] - s.x[i - 1], s.y[i] - s.y[i - 1]));
  const L = p[n] || 1; return { kind: 'arc', p: p.map(v => v / L) };
}

/** Everything the stage manager notices. */
export function features(s) {
  const n = s.x.length - 1, T = duration(s), v = speeds(s), peak = Math.max(...v, 1e-9), ip = v.indexOf(peak);
  const dx = s.x[n] - s.x[0], dy = s.y[n] - s.y[0], chord = Math.hypot(dx, dy);
  let extent = 0, length = 0;
  for (let i = 1; i <= n; i++) { extent = Math.max(extent, Math.hypot(s.x[i] - s.x[0], s.y[i] - s.y[0])); length += v[i] * s.dt; }
  const ext = extent || 1, { p, kind } = progress(s);
  const back = kind === 'chord' ? Math.max(0, -Math.min(...p.slice(0, Math.ceil(n * 0.5)))) : 0;
  const overshoot = kind === 'chord' ? Math.max(0, Math.max(...p) - 1) : 0;
  // A hesitation is slow time with fast time on both sides of it.
  let i0 = v.findIndex(q => q > 0.22 * peak), i1 = n; while (i1 > 0 && v[i1] <= 0.22 * peak) i1--;
  let best = 0, bestAt = 0, run = 0;
  for (let i = i0; i <= i1; i++) { if (v[i] < 0.13 * peak) { run++; if (run > best) { best = run; bestAt = i - run / 2; } } else run = 0; }
  const pause = best * s.dt, hesitation = pause >= 0.09 ? { dur: pause, at: bestAt / n, progress: at(p, bestAt) } : null;
  // Jitter: the median wobble left once the intention is smoothed out, so that one slam does not count as nerves.
  const res = ['x', 'y'].map(k => { const q = smooth(s[k], 0.05 / s.dt); return s[k].map((z, i) => z - q[i]); });
  // Only fast, repeated wobble is nerves. A settle that rings twice is not.
  const rate = Math.max(...res.map(r => r.reduce((c, z, i) => c + (i && z * r[i - 1] < 0 && Math.abs(z - r[i - 1]) > 2e-4 * ext ? 1 : 0), 0))) / (T || 1);
  const jitter = (clamp((rate - 8) / 4, 0, 1) * (s.x.map((_, i) => Math.hypot(res[0][i], res[1][i])).sort((a, b) => a - b)[n >> 1] * 1.48)) / ext;
  // Changes of mind along the main axis, ignoring anything under 14% of the reach.
  let xx = 0, yy = 0, xy = 0; const mx = s.x.reduce((a, b) => a + b, 0) / (n + 1), my = s.y.reduce((a, b) => a + b, 0) / (n + 1);
  for (let i = 0; i <= n; i++) { const a = s.x[i] - mx, b = s.y[i] - my; xx += a * a; yy += b * b; xy += a * b; }
  const th = 0.5 * Math.atan2(2 * xy, xx - yy), q = s.x.map((x, i) => x * Math.cos(th) + s.y[i] * Math.sin(th));
  let reversals = 0, dir = 0, hi = q[0], lo = q[0];
  for (const z of q) {
    if (dir >= 0) { if (z > hi) hi = z; if (dir === 0 && z < lo) lo = z; }
    if (dir <= 0) { if (z < lo) lo = z; if (dir === 0 && z > hi) hi = z; }
    const g = 0.14 * ext;
    if (dir === 0) { if (z - lo > g) { dir = 1; hi = z; } else if (hi - z > g) { dir = -1; lo = z; } }
    else if (dir > 0 && hi - z > g) { dir = -1; lo = z; reversals++; } else if (dir < 0 && z - lo > g) { dir = 1; hi = z; reversals++; }
  }
  let a = 0, b = 0, c = 0; const mv = v.reduce((k, z) => k + z, 0) / (n + 1);
  for (let i = 0; i <= n; i++) { const f = v[i] - mv, g = v[n - i] - mv; a += f * g; b += f * f; c += g * g; }
  const tailN = Math.max(1, Math.round(0.06 / s.dt)), raw = speeds(s, 0.006), rawPeak = Math.max(...raw, 1e-9);
  const impact = Math.max(...raw.slice(-tailN)) / rawPeak;
  return { duration: T, chord, extent, length, peak, peakAt: ip / n, overshoot, anticipation: back, hesitation, jitter, reversals,
    symmetry: b && c ? a / Math.sqrt(b * c) : 1, impact, straightness: length ? chord / length : 1, dx, dy };
}

/** Step response of a damped spring starting at rest. */
export function spring(t, w, z) {
  if (t <= 0) return 0;
  if (Math.abs(z - 1) < 1e-4) return 1 - Math.exp(-w * t) * (1 + w * t);
  if (z < 1) { const d = w * Math.sqrt(1 - z * z); return 1 - Math.exp(-z * w * t) * (Math.cos(d * t) + ((z * w) / d) * Math.sin(d * t)); }
  const r = Math.sqrt(z * z - 1), a = -w * (z - r), b = -w * (z + r); return 1 + (b * Math.exp(a * t) - a * Math.exp(b * t)) / (a - b);
}
export function settleTime(w, z, eps = 0.004) {
  let last = 0; for (let t = 0; t < 8; t += 1 / 120) if (Math.abs(spring(t, w, z) - 1) > eps) last = t;
  return last + 1 / 120;
}

/** Best single spring for a progress curve: coarse grid, then Nelder-Mead. Error is in units of the whole travel. */
export function fitSpring(p, dt) {
  const n = p.length - 1, T = n * dt, hold = Math.round(n * 0.25), N = n + hold;
  const cost = (w, z, d, step) => { let s = 0, c = 0; for (let i = 0; i <= N; i += step) { const e = spring(i * dt - d, w, z) - (i > n ? p[n] : p[i]); s += e * e; c++; } return s / c; };
  const coarse = Math.max(1, Math.floor(N / 50)); let best = [Infinity];
  for (let i = 0; i < 18; i++) for (let j = 0; j < 9; j++) for (let k = 0; k < 9; k++) {
    const w = 2 * Math.pow(45, i / 17), z = 0.12 * Math.pow(14, j / 8), d = (k / 8) * 0.8 * T, c = cost(w, z, d, coarse);
    if (c < best[0]) best = [c, Math.log(w), Math.log(z), d];
  }
  const f = q => (q[2] < 0 ? 1 + q[2] * q[2] * 100 : cost(Math.exp(clamp(q[0], 0, 5.3)), Math.exp(clamp(q[1], -3, 1.2)), q[2], 1));
  const s0 = best.slice(1); let S = [s0, [s0[0] + 0.15, s0[1], s0[2]], [s0[0], s0[1] + 0.2, s0[2]], [s0[0], s0[1], s0[2] + 0.04 * T + 0.004]].map(q => [f(q), q]);
  for (let it = 0; it < 140; it++) {
    S.sort((a, b) => a[0] - b[0]); if (S[3][0] - S[0][0] < 1e-12) break;
    const cen = [0, 1, 2].map(k => (S[0][1][k] + S[1][1][k] + S[2][1][k]) / 3), mv = m => { const q = cen.map((c, k) => c + m * (S[3][1][k] - c)); return [f(q), q]; };
    const r = mv(-1);
    if (r[0] < S[0][0]) { const e = mv(-2); S[3] = e[0] < r[0] ? e : r; }
    else if (r[0] < S[2][0]) S[3] = r;
    else { const c = mv(0.5); if (c[0] < S[3][0]) S[3] = c; else for (let k = 1; k < 4; k++) { const q = S[k][1].map((v, m) => (v + S[0][1][m]) / 2); S[k] = [f(q), q]; } }
  }
  S.sort((a, b) => a[0] - b[0]);
  const w = Math.exp(clamp(S[0][1][0], 0, 5.3)), z = Math.exp(clamp(S[0][1][1], -3, 1.2)), delay = Math.max(0, S[0][1][2]);
  let max = 0, sq = 0; for (let i = 0; i <= n; i++) { const e = Math.abs(spring(i * dt - delay, w, z) - p[i]); max = Math.max(max, e); sq += e * e; }
  return { w, zeta: z, delay, mass: 1, stiffness: w * w, damping: 2 * z * w, rms: Math.sqrt(sq / (n + 1)), max };
}

/** Evaluate linear() stops [[pct 0..1, value], ...]. */
export function evalStops(st, t) {
  if (t <= st[0][0]) return st[0][1];
  for (let i = 1; i < st.length; i++) if (t <= st[i][0]) { const [a, va] = st[i - 1], [b, vb] = st[i]; return b > a ? va + ((vb - va) * (t - a)) / (b - a) : vb; }
  return st[st.length - 1][1];
}
const num = (v, d) => { const s = (+v.toFixed(d)).toString(); return s === '-0' ? '0' : s.replace(/^(-?)0\./, '$1.'); };

/** Douglas-Peucker on vertical error, so the tolerance is a true bound on the value at every sample, after rounding. */
export function fitLinear(p, tol = 0.01) {
  const n = p.length - 1; let inner = tol * 0.94, out;
  for (let tries = 0; tries < 14; tries++) {
    const keep = [0, n], stack = [[0, n]];
    while (stack.length) {
      const [a, b] = stack.pop(); let m = 0, mi = -1;
      for (let i = a + 1; i < b; i++) { const e = Math.abs(p[i] - (p[a] + ((p[b] - p[a]) * (i - a)) / (b - a))); if (e > m) { m = e; mi = i; } }
      if (m > inner) { keep.push(mi); stack.push([a, mi], [mi, b]); }
    }
    const dv = tol < 0.006 || tries > 5 ? 4 : 3, dt = tries > 2 ? 2 : 1;
    const stops = keep.sort((a, b) => a - b).map(i => [+((i / n) * 100).toFixed(dt) / 100, +p[i].toFixed(dv)]);
    let maxErr = 0; for (let i = 0; i <= n; i++) maxErr = Math.max(maxErr, Math.abs(evalStops(stops, i / n) - p[i]));
    const css = 'linear(' + stops.map(([t, v], i) => num(v, dv) + (i === 0 || i === stops.length - 1 ? '' : ' ' + num(t * 100, dt) + '%')).join(', ') + ')';
    if (!out || maxErr < out.maxErr) out = { stops, css, maxErr };
    if (maxErr <= tol) break;
    inner *= 0.8;
  }
  return out;
}

/** 2D Douglas-Peucker, returning kept indices. */
export function simplify2D(x, y, tol) {
  const n = x.length - 1, keep = [0, n], st = [[0, n]];
  while (st.length) {
    const [a, b] = st.pop(), dx = x[b] - x[a], dy = y[b] - y[a], L2 = dx * dx + dy * dy; let m = 0, mi = -1;
    for (let i = a + 1; i < b; i++) {
      const k = L2 ? clamp(((x[i] - x[a]) * dx + (y[i] - y[a]) * dy) / L2, 0, 1) : 0, e = Math.hypot(x[i] - x[a] - k * dx, y[i] - y[a] - k * dy);
      if (e > m) { m = e; mi = i; }
    }
    if (m > tol) { keep.push(mi); st.push([a, mi], [mi, b]); }
  }
  return keep.sort((a, b) => a - b);
}
