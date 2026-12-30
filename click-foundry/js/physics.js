// One moving mass, one shaped force, one finger. Metres, kilograms, seconds, newtons.
// Nothing here knows about sound or pixels; it only reports what hit what, and how fast.
import { clamp } from './materials.js';
export const DT = 1 / 6000;
const FINGER = 480;                                    // N/m, a fingertip
const ss = t => t * t * (3 - 2 * t);
const seg = (x, a, b, fa, fb) => fa + (fb - fa) * ss(clamp((x - a) / (b - a), 0, 1));

export const valley = d => d.p + (1 - d.p) * .5;
/** Resisting force at travel u (0..1) for a press, before friction. */
export function pressForce(d, u) {
  const q = valley(d), low = d.F * (1 - d.drop);
  if (u < d.p) return seg(u, 0, d.p, d.F * .32, d.F);
  if (u < q) return seg(u, d.p, q, d.F, low);
  return seg(u, q, 1, low, Math.max(d.F * 1.12, low));
}
/** Two wells with a hill at p. Both sides hold as much energy, so it stays wherever it is put. */
export function flipForce(d, u) {
  const hold = .22 * d.F;
  if (u < d.p) return hold * (1 - u / d.p) + d.F * Math.sin(Math.PI * u / d.p);
  const w = 1 - d.p; return -(hold * (u - d.p) / w + d.F * d.p / w * Math.sin(Math.PI * (u - d.p) / w));
}
/** Evenly spaced wells. u counts detents, wells at the integers. */
export const wheelForce = (d, u) => d.F * Math.sin(2 * Math.PI * u);

export class Control {
  constructor(d) { this.d = d; this.reset(); }
  reset() { this.x = 0; this.v = 0; this.t = 0; this.finger = null; this.rest = 0; this.wob = 0; this.wv = 0; this.acc = 0; this.cell = 0; }
  /** Swap the recipe without losing the motion. */
  retune(d) { const u = this.u; this.d = d; if (d.kind === 'wheel') { this.x = u * d.pitch; this.cell = Math.round(this.u); } else this.x = clamp(u, 0, 1) * d.T; this.rest = 0; }
  get u() { return this.d.kind === 'wheel' ? this.x / this.d.pitch : this.x / this.d.T; }
  get max() { return this.d.stops ? (this.d.n - 1) * this.d.pitch : Infinity; }
  get asleep() { return !this.finger && this.rest > .09 && Math.abs(this.wob) + Math.abs(this.wv) * .02 < .002; }

  /** A finger arriving at `speed` m/s and pushing one way until released. dir 1 is in, -1 is back. */
  push(speed, dir = 1) {
    const d = this.d, over = 1.7 * (d.F + .15) / FINGER + speed * .005;
    this.finger = { type: 'push', dir, x: dir > 0 ? Math.min(this.x, d.T) : Math.max(this.x, 0), v: clamp(speed, .004, 3), end: dir > 0 ? d.T + over : -over, lift: 0, age: 0 }; this.rest = 0;
  }
  /** A finger whose position you control exactly. It can only push. */
  place(u, dir = 1) { const f = this.finger; if (!f || f.type !== 'place') this.finger = { type: 'place', dir, x: this.x, want: 0 }; this.finger.want = u * this.d.T; this.finger.dir = dir; this.rest = 0; }
  /** Two fingers holding on, for things you drag. */
  hold(x) { if (this.finger?.type !== 'hold') this.finger = { type: 'hold', x: this.x, want: x }; this.finger.want = this.d.stops ? clamp(x, -.004, this.max + .004) : x; this.rest = 0; }
  release() { this.finger = null; this.rest = 0; }
  /** Let go, but a quick tap still finishes its stroke: nobody's finger vanishes halfway down. */
  letGo() { const f = this.finger; if (f?.type === 'push' && f.age < .13) f.free = true; else this.release(); }
  kick(v) { this.v += v; this.rest = 0; }

  force(x) { const d = this.d; return d.kind === 'press' ? pressForce(d, x / d.T) : d.kind === 'flip' ? flipForce(d, x / d.T) : wheelForce(d, x / d.pitch); }

  step(emit) {
    const d = this.d, m = d.m, f = this.finger, u0 = this.u; let F = -this.force(this.x), fForce = 0;
    if (f) {
      let vf = 0, k = FINGER;
      if (f.type === 'push') { const nx = f.x + f.dir * f.v * DT; const lim = f.end - f.dir * f.lift; const to = f.dir > 0 ? Math.min(nx, lim) : Math.max(nx, lim); vf = clamp((to - f.x) / DT, -3, 3); f.x = to; }
      else { const lim = (f.vmax || 9) * DT, to = f.x + clamp((f.want - f.x) * .012, -lim, lim); vf = (to - f.x) / DT; f.x = to; k = f.type === 'hold' || d.kind === 'wheel' ? 900 : 3.5 * d.F / d.T; }
      const c = Math.sqrt(k * m) * (f.type === 'hold' ? 1.1 : .7); fForce = k * (f.x - this.x) + c * (vf - this.v);
      if (f.type === 'hold') fForce = clamp(fForce, -9, 9); else { if (f.dir * (f.x - this.x) <= 0 || fForce * f.dir < 0) fForce = 0; fForce = clamp(fForce, -14, 14); }
      F += fForce;
    }
    if (f?.type === 'push') { f.age += DT; if (f.free && (this.x === (f.dir > 0 ? d.T : 0) && f.age > .03 || f.age > .3)) this.finger = null; }
    // losses: internal (material), bearing (dry)
    const visc = 2 * (.035 + Math.min(.35, d.mat.eta * .9)) * Math.sqrt(m * d.F / Math.max(.001, d.pitch || d.T * .5));
    F -= visc * (d.kind === 'wheel' ? .22 : 1) * this.v;
    const dry = (d.kind === 'wheel' ? .05 : .03) * d.F + .05 * d.F * Math.min(1, d.rough);
    if (Math.abs(this.v) > 1e-4) F -= Math.sign(this.v) * dry; else if (Math.abs(F) < dry) { F = 0; this.v = 0; }
    this.push1 = Math.abs(F) / m * DT; this.v += F / m * DT; this.x += this.v * DT; this.t += DT;
    const v = this.v, speed = Math.abs(v), held = !!f && fForce !== 0;

    if (d.kind !== 'wheel') {
      const u = this.u, mark = d.kind === 'press' ? (v > 0 ? valley(d) : d.p) : d.p;
      if (d.drop > .03 && speed > .003 && (u0 - mark) * (u - mark) < 0) emit?.({ type: 'snap', dir: Math.sign(v), v: speed, t: this.t, held });
      if (this.x > d.T) this.hit('bottom', d.T, held, emit); else if (this.x < 0) this.hit('top', 0, held, emit);
    } else {
      if (d.stops && (this.x < 0 || this.x > this.max)) this.hit(this.x < 0 ? 'top' : 'bottom', this.x < 0 ? 0 : this.max, held, emit);
      const c = Math.round(this.u);                    // the pawl drops off a crest into the next well
      if (Math.abs(this.u - this.cell) > .56 && c !== this.cell) {
        const drop = Math.sqrt(2 * d.F * d.pitch / Math.PI / (m + .02));
        this.cell = c; emit?.({ type: 'detent', dir: Math.sign(v), v: speed + drop * .35, spin: speed, t: this.t, held, at: c });
        if (!f) this.v *= 1 - .05 * (1 - d.e);
      }
    }
    // jelly has its own opinions
    const [hz, z, amt] = d.mat.wob;
    if (amt > .01) { const w = 2 * Math.PI * hz, a = clamp((this.v - (this.pv ?? 0)) / DT, -90, 90); this.wv += (-w * w * this.wob - 2 * z * w * this.wv + a * 5) * DT; this.wob = clamp(this.wob + this.wv * DT, -1.4, 1.4); }
    this.pv = this.v;
    const settled = Math.abs(this.v) < .002 && !f; this.rest = settled ? this.rest + DT : 0;
  }
  hit(type, at, held, emit) {
    // Leaning on the stop is not hitting it: ignore whatever speed this one step's force could have added.
    const v = Math.abs(this.v), real = v > .012 + 1.7 * this.push1; this.x = at; if (!real) { this.v = 0; return; }
    if (v > .015) emit?.({ type, dir: Math.sign(this.v), v, t: this.t, held });
    this.v = v > .02 ? -this.v * this.d.e * (held ? .5 : 1) : 0;
  }
  advance(dt, emit) { this.acc += Math.min(dt, .05); while (this.acc >= DT) { this.acc -= DT; this.step(emit); } }
}

/** Press and let go without anybody watching. Returns what hit what, and the path it took. */
export function rehearse(d, speed = .25, holdFor = .16) {
  const c = new Control(d), down = [], up = [], path = [], back = []; let ev = down;
  const emit = e => ev.push({ ...e, t: e.t - (ev === up ? holdFor : 0) });
  const every = 12; let i = 0;
  const turn = n => { c.hold(n * d.pitch); c.finger.vmax = .03 + speed; };
  if (d.kind === 'wheel') turn(1); else c.push(speed);
  while (c.t < holdFor) { c.step(emit); if (i++ % every === 0) path.push(c.u); }
  ev = up;
  if (d.kind === 'press') c.release(); else if (d.kind === 'flip') { c.release(); while (c.t < holdFor + .03) c.step(); c.push(speed * .8, -1); }
  else turn(0);
  i = 0; const end = c.t + .4; while (c.t < end) { c.step(emit); if (i++ % every === 0) back.push(c.u); }
  return { down, up, path, back, dt: DT * every };
}
