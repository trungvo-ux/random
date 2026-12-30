// Take in, production code out. Pure. The element's resting place is where your hand stopped.
import { at, duration, evalStops, features, fitLinear, fitSpring, progress, settleTime, simplify2D, smooth, spring } from './motion.js';
const r1 = v => { const q = Math.round(v * 10) / 10; return q === 0 ? 0 : q; }, px = v => (r1(v) === 0 ? '0' : r1(v) + 'px');

export function autoMode(s) {
  const f = features(s);
  if (f.reversals >= 1 || f.straightness < 0.4) return 'xy';
  const n = s.x.length - 1, L = f.chord || 1; let bow = 0;
  for (let i = 0; i <= n; i++) bow = Math.max(bow, Math.abs((s.x[i] - s.x[0]) * f.dy - (s.y[i] - s.y[0]) * f.dx) / L);
  return bow / L > 0.05 ? 'path' : 'line';
}

export function build(series, { mode = 'auto', tol = 0.01, scale = 1, sand = false } = {}) {
  const own = { dt: series.dt, x: series.x.map(v => v * scale), y: series.y.map(v => v * scale) };
  // A trembling hand costs a stop per tremble and nobody wants to ship the trembles. Drift is still measured against the real hand.
  const sanded = sand && features(own).jitter > 0.003, s = sanded ? { dt: own.dt, x: smooth(own.x, 0.05 / own.dt), y: smooth(own.y, 0.05 / own.dt) } : own;
  const auto = autoMode(s), m = mode === 'auto' ? auto : mode, n = s.x.length - 1, ms = Math.round(duration(s) * 1000), ex = s.x[n], ey = s.y[n];
  const pr = progress(s), fit = fitSpring(pr.p, s.dt), dx = s.x[0] - ex, dy = s.y[0] - ey;
  let css, js, sample, parts;
  if (m === 'xy') {
    const ax = k => { const a = s[k], e = a[n]; let A = 0; for (const v of a) if (Math.abs(v - e) > Math.abs(A)) A = v - e; if (Math.abs(A) < 0.05) A = 0; return { A: r1(A), ...fitLinear(a.map(v => (A ? (v - e) / r1(A) : 0)), tol) }; };
    const X = ax('x'), Y = ax('y'); parts = [X, Y];
    css = `@keyframes take-x { from { translate: 0 0 } to { translate: ${px(X.A)} 0 } }\n@keyframes take-y { from { transform: translateY(0) } to { transform: translateY(${px(Y.A)}) } }\n\n.enter {\n  animation:\n    take-x ${ms}ms both ${X.css},\n    take-y ${ms}ms both ${Y.css};\n}`;
    js = `el.animate({ translate: ['0 0', '${px(X.A)} 0'] }, {\n  duration: ${ms}, fill: 'backwards',\n  easing: '${X.css}',\n});\nel.animate({ transform: ['translateY(0)', 'translateY(${px(Y.A)})'] }, {\n  duration: ${ms}, fill: 'backwards',\n  easing: '${Y.css}',\n});`;
    sample = k => [evalStops(X.stops, k) * X.A, evalStops(Y.stops, k) * Y.A];
  } else if (m === 'path') {
    const q = { dt: s.dt, x: smooth(s.x, 0.02 / s.dt), y: smooth(s.y, 0.02 / s.dt) }, ids = simplify2D(q.x, q.y, Math.min(2, Math.max(0.5, tol * 150))), P = ids.map(i => [r1(q.x[i] - ex), r1(q.y[i] - ey)]);
    // progress measured along the simplified path, so that percentages mean the same thing to the browser
    const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const L = cum[cum.length - 1] || 1, arc = progress(q, 'arc').p, p = q.x.map((_, i) => { let k = 1; while (k < ids.length - 1 && ids[k] < i) k++; const a = ids[k - 1], b = ids[k], g = arc[b] - arc[a]; return (cum[k - 1] + (g > 0 ? (arc[i] - arc[a]) / g : 0) * (cum[k] - cum[k - 1])) / L; });
    const F = fitLinear(p, tol); parts = [F]; const d = 'M' + P.map(z => z.join(' ')).join('L');
    css = `@keyframes take { from { offset-distance: 0% } to { offset-distance: 100% } }\n\n.enter {\n  offset-path: path('${d}');\n  offset-anchor: 0 0;\n  offset-rotate: 0deg;\n  animation: take ${ms}ms both ${F.css};\n}`;
    js = `el.style.offset = "path('${d}') 0deg / 0 0";\nel.animate({ offsetDistance: ['0%', '100%'] }, {\n  duration: ${ms}, fill: 'both',\n  easing: '${F.css}',\n});`;
    sample = k => { const g = evalStops(F.stops, k) * L; let i = 1; while (i < P.length - 1 && cum[i] < g) i++; const u = (g - cum[i - 1]) / (cum[i] - cum[i - 1] || 1), c = Math.max(0, Math.min(1, u)); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * c, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * c]; };
  } else {
    const F = fitLinear(pr.p, tol); parts = [F]; const sc = m === 'scale', a = sc ? 'scale: .4' : `translate: ${px(dx)} ${px(dy)}`, b = sc ? 'scale: 1' : 'translate: 0 0';
    css = `@keyframes take { from { ${a} } to { ${b} } }\n\n.enter {\n  animation: take ${ms}ms both ${F.css};\n}`;
    js = sc ? `el.animate({ scale: [.4, 1] }, {` : `el.animate({ translate: ['${px(dx)} ${px(dy)}', '0 0'] }, {`;
    js += `\n  duration: ${ms}, fill: 'backwards',\n  easing: '${F.css}',\n});`;
    sample = sc ? null : k => { const g = 1 - evalStops(F.stops, k); return [r1(dx) * g, r1(dy) * g]; };
  }
  let drift = 0; if (sample) for (let i = 0; i <= n; i++) { const [a, b] = sample(i / n); drift = Math.max(drift, Math.hypot(a - (own.x[i] - ex), b - (own.y[i] - ey))); }
  // the spring, as numbers for a spring library and as linear() for everyone else
  const sT = settleTime(fit.w, fit.zeta), sp = []; for (let i = 0; i <= 240; i++) sp.push(spring((i / 240) * sT, fit.w, fit.zeta)); sp[240] = 1;
  const SF = fitLinear(sp, 0.005), sms = Math.round(sT * 1000), del = Math.round(fit.delay * 1000), sc = m === 'scale';
  const S = { stiffness: Math.round(fit.stiffness * 10) / 10, damping: Math.round(fit.damping * 10) / 10, mass: 1 };
  const springCode = `transition={{ type: 'spring', stiffness: ${S.stiffness}, damping: ${S.damping}, mass: 1${del > 4 ? `, delay: ${(del / 1000).toFixed(2)}` : ''} }}`;
  const springCss = `@keyframes take-spring { from { ${sc ? 'scale: .4' : `translate: ${px(dx)} ${px(dy)}`} } to { ${sc ? 'scale: 1' : 'translate: 0 0'} } }\n\n.enter-spring {\n  animation: take-spring ${sms}ms ${del > 4 ? del + 'ms ' : ''}both ${SF.css};\n}`;
  return { mode: m, auto, sanded, ms, css, js, sample, drift, stops: parts.reduce((a, p) => a + p.stops.length, 0), maxErr: Math.max(...parts.map(p => p.maxErr)), bytes: css.length,
    spring: { ...S, delay: del, ms: sms, rms: fit.rms, max: fit.max, code: springCode, css: springCss }, curve: { p: pr.p, kind: pr.kind, fit, stops: m === 'line' || m === 'scale' ? parts[0].stops : null } };
}
export function verdict(b, hesitated) {
  const m = b.spring.max;
  if (hesitated && m > 0.06) return 'A spring cannot hesitate. You did. Ship the linear() version.';
  if (m < 0.05) return 'Close enough to swap in. Nobody will know but us.';
  if (m < 0.14) return 'Same idea, less personality.';
  return 'Not the same motion. A spring has one idea, and this take has several.';
}
