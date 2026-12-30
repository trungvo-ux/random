// Struck, plucked and hissing things, computed sample by sample into Float32Arrays. Pure: runs in node too.
import { rng } from './theory.js';
export const hz = m => 440 * 2 ** ((m - 69) / 12);
const TAU = Math.PI * 2;
const buf = (sr, dur) => new Float32Array(Math.max(1, Math.floor(sr * dur)));
export function finish(a, sr, peak = .9, tail = .02) { let m = 0; for (const x of a) { const y = Math.abs(x); if (y > m) m = y; } const g = m ? peak / m : 0, n = Math.min(a.length, Math.floor(sr * tail)); for (let i = 0; i < a.length; i++) a[i] *= g; for (let i = 0; i < n; i++) a[a.length - 1 - i] *= i / n; return a; }
/** Sum of decaying sines: [ratio, level, seconds]. */
function modal(sr, f, dur, modes, { hit = 0, hitLp = .3, soft = .002, seed = 1 } = {}) {
  const a = buf(sr, dur), r = rng(seed);
  for (const [q, g, dec] of modes) { const w = TAU * f * q / sr; if (w > 2.9) continue; const k = Math.exp(-1 / (dec * sr)), c = 2 * Math.cos(w) ; let y1 = 0, y0 = Math.sin(w) , e = g; for (let i = 0; i < a.length; i++) { a[i] += y1 * e; const t = c * y0 - y1; y1 = y0; y0 = t; e *= k; } }
  if (hit) { let l = 0, e = hit; const k = Math.exp(-1 / (.012 * sr)); for (let i = 0; i < sr * .08 && i < a.length; i++) { l += hitLp * (r() * 2 - 1 - l); a[i] += l * e; e *= k; } }
  const s = Math.floor(soft * sr); for (let i = 0; i < s; i++) a[i] *= .5 - .5 * Math.cos(Math.PI * i / s); return a;
}
/** Karplus and Strong's string, with a fractional delay so it is actually in tune. */
function string(sr, f, dur, { bright = .5, damp = .996, pick = .2, seed = 3 } = {}) {
  const a = buf(sr, dur), P = sr / f - .5, N = Math.floor(P), fr = P - N, line = new Float32Array(N + 2), r = rng(seed); let l = 0;
  for (let i = 0; i < N + 2; i++) { l += bright * (r() * 2 - 1 - l); line[i] = l; } const pk = Math.floor(N * pick), src = line.slice(); for (let i = 0; i < N + 2; i++) line[i] = src[i] - .8 * src[(i + pk) % (N + 2)]; let mean = 0; for (const x of line) mean += x / line.length; for (let i = 0; i < line.length; i++) line[i] -= mean;
  let i0 = 0, last = 0; const L = N + 2; const at = k => line[((i0 - k) % L + L) % L];
  for (let i = 0; i < a.length; i++) { const x = at(N) * (1 - fr) + at(N + 1) * fr, y = damp * (.5 * x + .5 * last); last = x; line[i0] = i < L ? line[i0] * .0 + (i < N ? src[i] - .8 * src[(i + pk) % L] - mean : y) : y; a[i] = line[i0]; i0 = (i0 + 1) % L; }
  return a;
}
function noise(sr, dur, seed, fn) { const a = buf(sr, dur), r = rng(seed); let lp = 0, lp2 = 0; for (let i = 0; i < a.length; i++) { const t = i / sr, w = r() * 2 - 1, [c1, c2, g] = fn(t); lp += c1 * (w - lp); lp2 += c2 * (lp - lp2); a[i] = (lp - lp2) * g; } return a; }
const sweep = (sr, dur, f0, f1, fall, dec, click = 0) => { const a = buf(sr, dur), r = rng(9); let ph = 0; for (let i = 0; i < a.length; i++) { const t = i / sr; ph += TAU * (f1 + (f0 - f1) * Math.exp(-t / fall)) / sr; a[i] = Math.sin(ph) * Math.exp(-t / dec) + click * (r() - .5) * Math.exp(-t / .004); } return a; };
const pair = (modes, beat, f) => modes.flatMap(([q, g, d]) => [[q, g * .6, d], [q + beat / f, g * .5, d * .93]]);

export const GEN = {
  bass: (sr, f) => { const a = string(sr, f, 1.6, { bright: .16, damp: .994, pick: .28 }), b = modal(sr, f, 1.6, [[1, .7, .5], [2, .12, .25]]); let l = 0; for (let i = 0; i < a.length; i++) { l += .25 * (a[i] * 1.6 - l); a[i] = l + b[i] * .55; } return a; },
  harp: (sr, f) => string(sr, f, 2.2, { bright: .42, damp: .9975, pick: .33 }),
  guitar: (sr, f) => string(sr, f, .7, { bright: .7, damp: .985, pick: .12 }),
  ep: (sr, f) => { const a = buf(sr, 2.4); for (let i = 0; i < a.length; i++) { const t = i / sr, m = 1.5 * Math.exp(-t / .5) + .25, tine = .34 * Math.exp(-t / .09); a[i] = Math.exp(-t / .95) * (Math.sin(TAU * f * t + m * Math.sin(TAU * f * t)) * .8 + tine * Math.sin(TAU * f * 14 * t * (f < 500 ? 1 : .5)) * .3 + .2 * Math.sin(TAU * f * 1.003 * t)) * Math.min(1, t / .003); } return a; },
  vibes: (sr, f) => modal(sr, f, 2.6, [[1, 1, 1.1], [4, .22, .35], [10.2, .06, .06]], { soft: .003 }),
  felt: (sr, f) => { const B = .0004, m = []; for (let n = 1; n < 13; n++) m.push([n * Math.sqrt(1 + B * n * n), Math.exp(-n * (.42 + f / 1700)) * (n % 7 === 0 ? .3 : 1), 2.1 * Math.min(1.4, 260 / f) / (1 + n * .45)], [n * Math.sqrt(1 + B * n * n) * 1.0011, .5 * Math.exp(-n * (.45 + f / 1700)), 3 * Math.min(1.4, 260 / f) / (1 + n * .5)]); return modal(sr, f, 3.4, m, { hit: .35, hitLp: .07, soft: .007 }); },
  celesta: (sr, f) => modal(sr, f, 1.8, [[1, 1, .8], [2.01, .12, .4], [4.02, .25, .25], [9.1, .05, .06]], { hit: .05 }),
  box: (sr, f) => modal(sr, f, 2.6, [[1, 1, 1.2], [2.0, .1, .8], [5.41, .28, .28], [9.3, .1, .09]], { hit: .16, hitLp: .7 }),
  bell: (sr, f) => modal(sr, f, 4, [[.5, .3, 3], [1, .8, 2], [1.19, .5, 1.6], [1.5, .3, 1.2], [2, .5, 1.1], [2.66, .2, .6], [4.1, .15, .3]], { hit: .1 }),
  ding: (sr, f) => modal(sr, f, 3, [[1, 1, 1.5], [2.76, .3, .5], [5.4, .1, .15]], {}),
  coin: (sr, f) => modal(sr, f, .7, [[1, 1, .16], [2.32, .7, .12], [3.9, .5, .08], [6.1, .3, .05]], { hit: .4, hitLp: .9 }),
  pot: (sr, f) => modal(sr, f, .8, [[1, 1, .2], [1.52, .6, .14], [2.37, .5, .12], [3.6, .4, .07], [5.3, .2, .04]], { hit: .4, hitLp: .7 }),
  gong: (sr, f) => modal(sr, f, 9, pair([[1, 1, 4.5], [1.52, .3, 2.4], [2.02, .5, 2.6], [2.71, .22, 1.5], [3.43, .12, .8]], 1.3, f), { hit: .3, hitLp: .04, soft: .012 }),
  metal: (sr, f) => modal(sr, f, 3.4, pair([[1, 1, 1.5], [2.72, .2, .4], [5.2, .1, .12]], 5.5, f), { hit: .16, hitLp: .3 }),
  tick: (sr, f) => modal(sr, f, .9, pair([[1, 1, .3], [2.75, .3, .1], [5.3, .1, .04]], 6, f), { hit: .22, hitLp: .6 }),
  fishbell: (sr, f) => modal(sr, f, 4, pair([[1, 1, 1.8], [2.1, .3, 1], [3.03, .2, .6]], .8, f), { soft: .02 }),
  glass: (sr, f) => modal(sr, f, 3.6, pair([[1, 1, 1.8], [2.8, .12, .5]], 3, f), { soft: .06 }),
  before: (sr, f) => { const a = GEN.felt(sr, f).slice(0, Math.floor(sr * 2.143)); a.reverse(); return a; },
  kick: sr => sweep(sr, .45, 150, 47, .03, .16, .5), dubkick: sr => sweep(sr, .6, 110, 41, .04, .24, .25), bigdrum: sr => sweep(sr, .8, 95, 55, .05, .25, .8),
  snare: sr => { const a = noise(sr, .5, 5, t => [.8, .08, 1.5 * (Math.exp(-t / .05) + .22 * (t < .2 ? 1 : Math.exp(-(t - .2) / .025)))]), b = sweep(sr, .5, 260, 180, .02, .06); for (let i = 0; i < a.length; i++) a[i] += .5 * b[i]; return a; },
  march: sr => { const a = noise(sr, .2, 6, t => [.9, .15, 1.6 * Math.exp(-t / .045)]), b = sweep(sr, .2, 300, 230, .02, .03); for (let i = 0; i < a.length; i++) a[i] += .4 * b[i]; return a; },
  hat: sr => noise(sr, .09, 7, t => [.95, .6, Math.exp(-t / .016)]), crash: sr => noise(sr, 1.8, 8, t => [.95, .5, Math.exp(-t / .5)]),
  shaker: sr => noise(sr, .11, 9, t => [.8, .45, Math.sin(Math.PI * Math.min(1, t / .09)) ** 2]), brush: sr => noise(sr, .28, 10, t => [.6, .2, Math.min(1, t / .02) * Math.exp(-t / .07)]),
  rim: sr => modal(sr, 1650, .1, [[1, 1, .012], [1.47, .7, .01], [.31, .6, .02]], { hit: .4, hitLp: .9 }), chop: sr => modal(sr, 420, .1, [[1, 1, .014], [2.3, .6, .01]], { hit: .8, hitLp: .5 }),
  clunk: sr => { const a = modal(sr, 86, .7, [[1, 1, .1], [2.4, .5, .06], [5.7, .3, .04]], { hit: 1, hitLp: .2 }), b = modal(sr, 140, .7, [[1, .6, .07], [3.1, .4, .04]], { hit: .8, hitLp: .3 }), o = Math.floor(sr * .11); for (let i = o; i < a.length; i++) a[i] += b[i - o] * .7; return a; },
  claps: sr => noise(sr, .3, 11, t => [.5, .12, (Math.exp(-((t * 1000 % 9)) / 3) * (t < .03 ? 1 : 0) + Math.exp(-t / .06) * .7) * 1.4]),
  crowd: sr => { const a = buf(sr, 5), r = rng(12); let b1 = 0, b2 = 0, c1 = 0, c2 = 0, l = 0; for (let i = 0; i < a.length; i++) { const t = i / sr, w = r() * 2 - 1, f = 620 + 160 * Math.sin(t * .9), g = 1150; const k = TAU * f / sr, k2 = TAU * g / sr; b1 += k * b2; b2 += k * (w - b1 - .3 * b2); c1 += k2 * c2; c2 += k2 * (w - c1 - .25 * c2); l += .3 * (b2 + .5 * c2 - l); a[i] = l * Math.sin(Math.PI * t / 5) ** 1.4 * (1 + .25 * Math.sin(t * 7 + Math.sin(t * 3))); } return a; },
  wave: sr => noise(sr, 5, 13, t => { const e = Math.sin(Math.PI * Math.min(1, t / 4.8)) ** 2; return [.05 + .16 * e, .02, e]; }),
  doors: sr => noise(sr, .9, 14, t => [.7, .25, t < .5 ? Math.min(1, t / .02) * Math.exp(-t / .25) : .5 * Math.exp(-(t - .5) / .03)]),
};
export const UNPITCHED = new Set('kick dubkick bigdrum snare march hat crash shaker brush rim chop clunk claps crowd wave doors'.split(' '));
/** A room, as a decaying noise tail that loses its treble faster than its bass. */
export function room(sr, secs, damp, pre, seed) { const n = Math.floor(sr * (secs + pre)), a = new Float32Array(n), r = rng(seed), o = Math.floor(pre * sr); let l = 0; for (let k = 0; k < 9; k++) { const at = Math.floor(o * (.3 + r()) + r() * .035 * sr); if (at < n) a[at] += (r() < .5 ? -1 : 1) * .5 * (1 - k / 11); } for (let i = o; i < n; i++) { const t = (i - o) / sr / secs, c = Math.max(.03, (1 - damp) * (1 - t * .85)); l += c * (r() * 2 - 1 - l); a[i] += l / Math.sqrt(c) * Math.exp(-t * 6.2) * .5; } let e = 0; for (const x of a) e += x * x; e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) a[i] *= e; return a; }
