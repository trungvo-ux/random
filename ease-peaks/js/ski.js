// Skier physics on a height field, the snow that makes the field springy, and the lift line. No DOM.
// Screen units: x right, y down, seconds. Positive slope means downhill to the right.

/** Columns of snow, each on a damped spring towards its target height, tugging a little on its neighbours. */
export class Snow {
  constructor(width, step = 4) {
    this.step = step; this.n = Math.ceil(width / step) + 2;
    this.h = new Float32Array(this.n); this.v = new Float32Array(this.n); this.goal = new Float32Array(this.n);
  }
  aim(fn, jump = false) {
    for (let i = 0; i < this.n; i++) this.goal[i] = fn(i * this.step);
    if (jump) { this.h.set(this.goal); this.v.fill(0); }
  }
  tick(dt, k = 260, c = 17, pull = 900) {
    const { h, v, goal, n } = this; let live = 0;
    for (let i = 0; i < n; i++) {
      const e = h[i] - goal[i];
      const l = i ? h[i - 1] - goal[i - 1] : e, r = i < n - 1 ? h[i + 1] - goal[i + 1] : e;
      v[i] += (-k * e - c * v[i] + pull * (l + r - 2 * e)) * dt;
    }
    for (let i = 0; i < n; i++) { h[i] += v[i] * dt; live = Math.max(live, Math.abs(v[i])); }
    return live;
  }
  read(a, x) { const p = Math.min(this.n - 1.001, Math.max(0, x / this.step)), i = p | 0; return a[i] + (a[i + 1] - a[i]) * (p - i); }
  at(x) { return this.read(this.h, x); }
  vel(x) { return this.read(this.v, x); }
  slope(x) { return (this.at(x + 4) - this.at(x - 4)) / 8; }
}

export const G = 420;
export const RIDERS = {
  beginner: { mu: .10, drag: .0062, push: 46, limit: 76 },
  showoff: { mu: .02, drag: .0024, push: 78, limit: 138 },
  elder: { mu: .05, drag: .0044, push: 54, limit: 320 },
  dog: { mu: .03, drag: .0030, push: 66, limit: 230 },
  phone: { mu: .05, drag: .0036, push: 50, limit: 84 },
};
export const newRider = (kind, x, y) => ({ kind, x, y, v: 0, vx: 0, vy: 0, air: 0, load: 0, skating: false });

/** One step for one rider. Returns null, or { type: 'land'|'crash', hit, air }. `s` is the world scale. */
export function ride(r, T, dt, p = RIDERS[r.kind], s = 1) {
  const g = G * s;
  if (r.air > 0) {
    r.vy += g * dt; r.x += r.vx * dt; r.y += r.vy * dt; r.air += dt;
    const ground = T.at(r.x);
    if (r.y < ground) return null;
    const a = Math.atan(T.slope(r.x)), hit = Math.max(0, r.vy * Math.cos(a) - r.vx * Math.sin(a)), air = r.air;
    r.v = Math.max(0, r.vx * Math.cos(a) + r.vy * Math.sin(a)); r.y = ground; r.air = 0; r.load = 0;
    return { type: hit > p.limit * 1.15 * s ? 'crash' : 'land', hit, air };
  }
  const a = Math.atan(T.slope(r.x)), cos = Math.cos(a);
  r.v += (g * Math.sin(a) - p.mu * g * cos - p.drag / s * r.v * r.v) * dt;
  r.skating = r.v < p.push * s;
  if (r.skating) r.v = Math.min(p.push * s, Math.max(r.v, 0) + 260 * s * dt); // pole along the flats, sidestep up hills
  const lift = -T.vel(r.x); // snow heaving upwards throws people
  const bend = (Math.atan(T.slope(r.x + 6)) - Math.atan(T.slope(r.x - 6))) / 12 * cos;
  if (lift > 300 * s) { r.vx = r.v * cos; r.vy = -Math.min(lift, 520 * s) * .6; r.air = dt; return null; }
  if (r.v > 70 * s && r.v * r.v * bend > g * cos * 1.1) { r.vx = r.v * cos; r.vy = r.v * Math.sin(a); r.air = dt; return null; }
  r.x += r.v * cos * dt; r.y = T.at(r.x);
  const turn = a - Math.atan(T.slope(r.x)); // positive when the slope flattens out under the skis
  r.load *= Math.exp(-dt * 11);
  if (turn > 0) { r.load += r.v * Math.sin(turn); r.v *= Math.cos(turn); }
  if (r.load > p.limit * s) { const hit = r.load; r.load = 0; return { type: 'crash', hit, air: 0 }; }
  return null;
}

/** Lift cable: straight spans over tower tops that always clear the terrain. xs runs left to right. */
export function liftLine(T, xs, clear) {
  const a = xs[0], b = xs[xs.length - 1], pts = [];
  for (let x = a; x <= b; x += 8) pts.push([x, T.at(x)]);
  pts.push([b, T.at(b)]);
  const hull = []; // tightest string over the hills
  for (const p of pts) {
    while (hull.length > 1) {
      const [o, q] = hull.slice(-2);
      if ((q[0] - o[0]) * (p[1] - o[1]) - (q[1] - o[1]) * (p[0] - o[0]) <= 0) hull.pop(); else break;
    }
    hull.push(p);
  }
  const top = x => { let i = 1; while (i < hull.length - 1 && hull[i][0] < x) i++; const [p, q] = [hull[i - 1], hull[i]]; return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0] || 1); };
  return xs.map(x => [x, top(x) - clear]);
}
export function cableAt(tops, x, sag = 7) {
  let i = 1; while (i < tops.length - 1 && tops[i][0] < x) i++;
  const [p, q] = [tops[i - 1], tops[i]], k = (x - p[0]) / (q[0] - p[0]);
  return p[1] + (q[1] - p[1]) * k + 4 * sag * k * (1 - k);
}
