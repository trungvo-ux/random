// The company. Each actor is one honest transformation of your take. Pure.
import { at, clamp, fitSpring, progress, smooth, spring, DT } from './motion.js';

export const ACTORS = ['ham', 'shy', 'pro', 'drunk', 'chorus'];
export const NAMES = { company: 'Everyone', ham: 'The Ham', shy: 'The Shy One', pro: 'The Professional', drunk: 'The Drunk', chorus: 'The Chorus' };
const TAIL = 1.4;

const chase = (get, n, dt, w, z) => { // semi-implicit spring follower
  let p = get(0), v = 0; const out = [p], sub = 4, h = dt / sub;
  for (let i = 1; i < n; i++) { for (let k = 0; k < sub; k++) { const g = get(i - 1 + (k + 1) / sub); v += (w * w * (g - p) - 2 * z * w * v) * h; p += v * h; } out.push(p); }
  return out;
};
const wob = (t, s) => (Math.sin(t * 3.1 + s) + 0.6 * Math.sin(t * 5.3 + s * 2.7) + 0.35 * Math.sin(t * 8.9 + s * 4.1)) / 1.95;

/** series in, { x, y, dt, delay } out, longer by the settling tail. voice is the chorus member (0,1,2). */
export function perform(who, s, voice = 0) {
  const n0 = s.x.length, dt = s.dt, n = n0 + Math.round(TAIL / dt), T = (n0 - 1) * dt;
  const ext = Math.max(1, ...s.x.map((x, i) => Math.hypot(x - s.x[0], s.y[i] - s.y[0])));
  const axis = f => ({ x: f(s.x, 0), y: f(s.y, 1) });
  let o;
  if (who === 'ham') o = axis(a => {
    const sm = smooth(a, 0.02 / dt), d = a[n0 - 1] - a[0], vel = i => (at(sm, i + 1) - at(sm, i - 1)) / (2 * dt), lag = 0.09 / dt;
    const wind = i => -0.11 * d * Math.exp(-Math.pow((i * dt - 0.07) / 0.055, 2)) * Math.min(1, i / 4);
    return chase(i => at(a, i - lag) + (i - lag > 0 && i - lag < n0 - 2 ? 0.085 * vel(i - lag) : 0) + wind(i), n, dt, 17, 0.3);
  });
  else if (who === 'shy') o = axis(a => { const goal = i => a[0] + (at(a, i - 0.26 / dt) - a[0]) * 0.93; return chase(goal, n, dt, 6.2, 1.15); });
  else if (who === 'pro') {
    const f = fitSpring(progress(s).p, dt), arc = progress({ dt, x: smooth(s.x, 0.03 / dt), y: smooth(s.y, 0.03 / dt) }, 'arc').p, chordy = progress(s).kind === 'chord';
    const e = n0 - 1, x = [], y = [];
    for (let i = 0; i < n; i++) {
      const q = spring(i * dt - f.delay, f.w, f.zeta);
      if (chordy) { x.push(s.x[0] + (s.x[e] - s.x[0]) * q); y.push(s.y[0] + (s.y[e] - s.y[0]) * q); }
      else { let j = 0; const c = clamp(q, 0, 1); while (j < e && arc[j] < c) j++; x.push(s.x[j]); y.push(s.y[j]); }
    }
    o = { x: smooth(x, 1.5), y: smooth(y, 1.5), fit: f };
  } else if (who === 'drunk') o = axis((a, k) => {
    const c = chase(i => at(a, i - 0.17 / dt), n, dt, 9, 0.42);
    return c.map((v, i) => { const t = i * dt, env = Math.min(1, t / 0.25) * (t > T + 0.3 ? Math.exp(-(t - T - 0.3) * 1.6) : 1); return v + env * ext * (k ? 0.045 : 0.085) * wob(t * 1.25, 1.7 + k * 2.2); });
  });
  else o = axis(a => { const l = (voice * 0.13) / dt, r = []; for (let i = 0; i < n; i++) r.push(at(a, i - l)); return r; });
  return { dt, ...o };
}

/** Late by how much, past the mark by how much. Used for the notes under each actor. */
export function review(out, s) {
  const e = s.x.length - 1, dx = s.x[e] - s.x[0], dy = s.y[e] - s.y[0], L = Math.hypot(dx, dy), n = out.x.length - 1;
  let last = 0; const fx = out.x[n], fy = out.y[n], ext = Math.max(1, ...s.x.map((x, i) => Math.hypot(x - s.x[0], s.y[i] - s.y[0])));
  for (let i = 0; i <= n; i++) if (Math.hypot(out.x[i] - fx, out.y[i] - fy) > 0.03 * ext) last = i;
  const over = L > 0.3 * ext ? Math.max(0, ...out.x.map((x, i) => ((x - s.x[0]) * dx + (out.y[i] - s.y[0]) * dy) / (L * L) - 1)) : 0;
  return { arrives: (last + 1) * out.dt, over, short: L ? 1 - ((fx - s.x[0]) * dx + (fy - s.y[0]) * dy) / (L * L) : 0 };
}

export function note(who, out, s) {
  const r = review(out, s), sec = v => v.toFixed(2) + ' s', pct = v => Math.round(v * 100) + '%', late = r.arrives - (s.x.length - 1) * s.dt;
  if (who === 'ham') return `Winds up, leads with your speed, ${r.over > 0.02 ? `goes ${pct(r.over)} past the mark` : 'rings on the mark'}. Spring damping 0.3.`;
  if (who === 'shy') return `Waits 0.26 s, follows overdamped, stops ${pct(Math.max(0, r.short)) || '7%'} short. ${late > 0 ? `Arrives ${sec(late)} after you.` : ''}`;
  if (who === 'pro') return `Ignores your nerves. One spring, stiffness ${Math.round(out.fit.stiffness)}, damping ${Math.round(out.fit.damping)}, off your take by ${pct(out.fit.rms)}.`;
  if (who === 'drunk') return `Follows you 0.17 s behind with a slow wobble worth 8% of the trip. Believes it is going well.`;
  return 'Three exact copies of you, 0.13 s apart. A stagger is only a canon with a budget.';
}
