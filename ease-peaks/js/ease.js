// Curve maths. No DOM. Everything takes and returns normalised time and progress.

export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const Y_MIN = -0.6, Y_MAX = 1.6; // how far a handle can be planted above the start or below the finish

/** Returns f(time) -> progress for a CSS cubic-bezier. */
export function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = u => ((ax * u + bx) * u + cx) * u;
  const Y = u => ((ay * u + by) * u + cy) * u;
  return t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let u = t;
    for (let i = 0; i < 6; i++) { // Newton first, it nearly always lands
      const e = X(u) - t;
      if (Math.abs(e) < 1e-7) return Y(u);
      const d = (3 * ax * u + 2 * bx) * u + cx;
      if (Math.abs(d) < 1e-5) break;
      u -= e / d;
    }
    let lo = 0, hi = 1; // near-vertical tangents: bisect
    for (let i = 0; i < 40; i++) { u = (lo + hi) / 2; if (X(u) < t) lo = u; else hi = u; }
    return Y(u);
  };
}

// A spring described by its first overshoot: when it peaks (fraction of the duration) and how far past 1 it goes.
export const SETTLE = Math.log(200); // the wobble left at the end is under half a percent
export function clampPeak(tp, over) {
  const o = clamp(over, 0.01, 0.6);
  return [clamp(tp, 0.08, Math.min(0.9, -Math.log(o) / SETTLE)), o];
}
export function springFromPeak(tp, over, durationMs = 1000) {
  const decay = -Math.log(over) / tp, wd = Math.PI / tp; // per unit of normalised time
  const w = Math.hypot(decay, wd), T = durationMs / 1000;
  return {
    f: t => t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-decay * t) * (Math.cos(wd * t) + decay / wd * Math.sin(wd * t)),
    zeta: decay / w, stiffness: (w / T) ** 2, damping: 2 * decay / T, mass: 1,
  };
}

/** Fewest straight pieces that stay within `tol` of the curve (Ramer-Douglas-Peucker on vertical error). */
export function simplify(f, tol = 0.005, n = 240) {
  const pts = Array.from({ length: n + 1 }, (_, i) => [i / n, f(i / n)]);
  const keep = new Set([0, n]);
  const walk = (a, b) => {
    let worst = tol, at = -1;
    for (let i = a + 1; i < b; i++) {
      const k = (i - a) / (b - a), e = Math.abs(pts[i][1] - (pts[a][1] + (pts[b][1] - pts[a][1]) * k));
      if (e > worst) { worst = e; at = i; }
    }
    if (at > 0) { keep.add(at); walk(a, at); walk(at, b); }
  };
  walk(0, n);
  return [...keep].sort((a, b) => a - b).map(i => pts[i]);
}

const num = (v, d) => String(+v.toFixed(d));
export const cssBezier = p => `cubic-bezier(${p.map(v => num(v, 2)).join(', ')})`;
export function cssLinear(f) {
  const s = simplify(f);
  return 'linear(' + s.map(([t, y], i) => i === 0 || i === s.length - 1 ? num(y, 3) : `${num(y, 3)} ${num(t * 100, 1)}%`).join(', ') + ')';
}

const WORDS = { linear: [0, 0, 1, 1], ease: [.25, .1, .25, 1], 'ease-in': [.42, 0, 1, 1], 'ease-out': [0, 0, .58, 1], 'ease-in-out': [.42, 0, .58, 1] };
/** Reads a pasted value: a keyword, cubic-bezier(...), or four loose numbers. Null if it is none of those. */
export function parse(text) {
  const s = text.trim().toLowerCase().replace(/;$/, '');
  if (WORDS[s]) return [...WORDS[s]];
  const m = s.match(/^(?:cubic-bezier\s*\()?([^()a-z]+)\)?$/);
  if (!m) return null;
  const v = m[1].split(/[\s,]+/).filter(Boolean).map(Number);
  if (v.length !== 4 || v.some(n => !Number.isFinite(n))) return null;
  if (v[0] < 0 || v[0] > 1 || v[2] < 0 || v[2] > 1) return null; // CSS rejects these too
  return [v[0], clamp(v[1], Y_MIN, Y_MAX), v[2], clamp(v[3], Y_MIN, Y_MAX)];
}

/** Reads a whole pasted transition: "400ms cubic-bezier(...)", "opacity .2s ease-out". Returns { p, dur? } or null. */
export function parseTransition(text) {
  const s = text.trim().toLowerCase(), whole = parse(s); if (whole) return { p: whole };
  const time = s.match(/(?:^|[\s,:])(\d*\.?\d+)(ms|s)(?=[\s,;]|$)/), p = parse(s.match(/cubic-bezier\s*\([^)]*\)/)?.[0] ?? s.split(/[\s,;:]+/).find(w => WORDS[w]) ?? '');
  if (!p) return null;
  return time ? { p, dur: Math.round(time[1] * (time[2] === 's' ? 1000 : 1)) } : { p };
}

// Difficulty is about how easy it is to misuse, not how steep it is.
export const RUNS = [
  { id: 'linear', run: 'The Commute', mark: 'green', p: [0, 0, 1, 1] },
  { id: 'ease', run: 'Old Reliable', mark: 'green', p: [.25, .1, .25, 1] },
  { id: 'ease-out', run: 'Soft Landing', mark: 'green', p: [0, 0, .58, 1] },
  { id: 'ease-in-out', run: 'Pendulum', mark: 'blue', p: [.42, 0, .58, 1] },
  { id: 'out-quart', run: 'Express', mark: 'blue', p: [.25, 1, .5, 1] },
  { id: 'out-expo', run: 'Trapdoor', mark: 'black', p: [.16, 1, .3, 1] },
  { id: 'ease-in', run: 'The Wall', mark: 'black', p: [.42, 0, 1, 1] },
  { id: 'out-back', run: 'Oops Valley', mark: 'black', p: [.34, 1.56, .64, 1] },
  { id: 'in-back', run: 'The Run-Up', mark: 'double', p: [.36, 0, .66, -.56] },
  { id: 'spring', run: 'Trampoline', mark: 'double', peak: [.28, .2], dur: 800 },
];
