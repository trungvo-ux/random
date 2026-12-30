// Modal synthesis. A struck thing is a handful of decaying sines; a harder, faster knock wakes up more of them.
// Everything is written into plain Float32Arrays, so it sounds the same live, offline and in Node.
import { clamp } from './materials.js';

/** Sum one impact into `out`. This exact function is what the export hands you. */
export function ring(out, rate, at, hit) {
  const n = Math.min(out.length - at, Math.ceil(hit.len * rate)); if (n <= 0) return out;
  const buf = new Float32Array(n), tau = hit.tau;
  for (const [f, decay, amp] of hit.modes) {
    if (f > rate * .45) continue;
    // A contact lasting tau seconds cannot excite anything much faster than 1/tau.
    let re = amp / (1 + (2.6 * f * tau) ** 2), im = 0, c = 1, s = 0; const fade = Math.exp(-decay / rate);
    for (let i = 0; i < n; i++) {
      if (i % 32 === 0) { const w = 2 * Math.PI * Math.min(rate * .45, f * (1 + hit.chirp * Math.exp(-i / rate * 38))) / rate; c = Math.cos(w) * fade; s = Math.sin(w) * fade; }
      const x = re * c - im * s; im = re * s + im * c; re = x; buf[i] += im;
    }
  }
  // Friction and grit: filtered noise, dying quickly.
  const [grit, tone, gone] = hit.noise, k = 1 - Math.exp(-2 * Math.PI * tone / rate); let seed = 7, lp = 0, hp = 0;
  for (let i = 0; i < n && grit > 0; i++) {
    seed = seed * 16807 % 2147483647; const w = seed / 1073741823.5 - 1;
    lp += k * (w - lp); hp += .06 * (lp - hp); const lumps = hit.crunch ? (Math.sin(i * i * 1e-5 + i * .011) > 1 - hit.crunch * .8 ? 1.7 : .35) : 1;
    buf[i] += grit * lumps * (lp - hp) * Math.exp(-i / rate * gone);
  }
  let peak = 1e-9; const soft = 1 / Math.max(1, tau * rate * .8);
  for (let i = 0; i < n; i++) { buf[i] *= (1 - Math.exp(-(i + 1) * soft)) * Math.min(1, (n - i) / (rate * .006)); peak = Math.max(peak, Math.abs(buf[i])); }
  for (let i = 0; i < n; i++) out[at + i] += buf[i] / peak * hit.gain;
  return out;
}

/** Turn "this hit that at v" into something ring() can play. */
export function strike(d, ev) {
  const { mat, M, m } = d, v = Math.max(.004, ev.v), type = ev.type;
  const hard = type === 'snap' ? .55 : type === 'detent' ? .7 : 1;
  const tau = clamp(mat.soft * hard * Math.pow(m / .02, .2) * Math.pow(v / .3, -.38), 2e-5, .014);
  const grip = ev.held ? 6 : 0;                                         // a finger on it deadens it
  // Which modes hear it depends on where it is hit: floor in the middle, ceiling at the rim, dome in a small circle.
  const where = { bottom: [1, .8, .62, .5, .4, .3, .22, .16], top: [.3, .9, .35, .85, .5, .6, .3, .34], snap: [.1, .22, .5, .8, 1, .8, .7, .5], detent: [.5, .7, .9, .7, .6, .5, .4, .3] }[type];
  const lift = type === 'top' ? 1.07 : type === 'snap' ? 1.03 : type === 'detent' ? 1 + clamp((ev.spin || 0) * .22, 0, .5) + (ev.dir < 0 ? -.03 : 0) : 1;
  const thick = Math.pow(d.thick, .35);
  const modes = M.ratios.map((r, i) => { const f = d.f0 * lift * Math.pow(r, i % 2 ? thick : 1); return [f, Math.PI * f * mat.eta + M.loss + grip + f * f * 6e-8 + (type === 'snap' ? 30 : type === 'detent' ? 16 : 0), where[i]]; });
  // The bench underneath, which hears momentum rather than hardness.
  const thump = { bottom: 1, top: .28, snap: .05, detent: .12 }[type] * clamp(Math.sqrt(m * v) * 3.6, .04, .8);
  for (const [f, dec, a] of [[92, 60, 1], [168, 80, .7], [317, 120, .45]]) modes.push([f, dec, a * thump * (1 + (2.6 * f * tau) ** 2)]);
  const loud = { bottom: .16 + .66 * (1 - Math.exp(-v / .42)), top: .1 + .5 * (1 - Math.exp(-v / .45)), snap: (.1 + .32 * (1 - Math.exp(-v / .3))) * (.35 + d.drop), detent: .1 + .46 * (1 - Math.exp(-v / .55)) }[type];
  const heft = clamp(.72 + .13 * Math.log10(m / .01), .55, 1), slow = Math.min(...modes.slice(0, 5).map(q => q[1]));
  const grit = (d.rough * .5 + mat.crunch * .9) * (type === 'detent' ? .8 : 1);
  return { tau, chirp: mat.chirp, modes, crunch: clamp(mat.crunch, 0, 1.2), noise: [grit, clamp(.4 / Math.sqrt(tau * .0004), 260, 9000), mat.crunch > .4 ? 34 : 130 + 60 * v],
    gain: Math.min(.95, loud * heft * clamp(.35 + v / .05, 0, 1) * 10 ** ((mat.dB + M.dB) / 20)), len: clamp(6.6 / slow, .06, type === 'detent' ? .45 : d.mat.eta < .0006 ? 2 : 1.3) };
}

/** All the impacts of one gesture in one buffer, never above 0.95. */
export function mixdown(d, events, rate) {
  const first = events.length ? events[0].t : 0, hits = events.slice(0, 7).map(e => [e.t - first, strike(d, e)]);
  let end = .05; for (const [t, h] of hits) end = Math.max(end, t + h.len);
  const out = new Float32Array(Math.ceil(end * rate) + 8);
  for (const [t, h] of hits) ring(out, rate, Math.max(0, Math.round(t * rate)), h);
  let pk = 0; for (const x of out) pk = Math.max(pk, Math.abs(x)); if (pk > .95) for (let i = 0; i < out.length; i++) out[i] *= .95 / pk;
  return out;
}

/** Numbers about a sound: peak, loudness, spectral centroid in Hz, seconds to fall 30 dB. */
export function measure(x, rate) {
  let peak = 0, sum = 0, bad = 0; for (const v of x) { if (!Number.isFinite(v)) bad++; peak = Math.max(peak, Math.abs(v)); sum += v * v; }
  const N = 2048, seg = Math.min(x.length, N * 2), mag = []; let a = 0, b = 0;
  for (let k = 1; k < 400; k++) { const f = 40 * Math.pow(rate * .45 / 40, k / 400), w = 2 * Math.PI * f / rate; let re = 0, im = 0; for (let i = 0; i < seg; i++) { re += x[i] * Math.cos(w * i); im += x[i] * Math.sin(w * i); } const p = (re * re + im * im) * f; mag.push(p); a += p * f; b += p; }
  const tail = new Float64Array(x.length + 1); for (let i = x.length - 1; i >= 0; i--) tail[i] = tail[i + 1] + x[i] * x[i]; let t30 = x.length; for (let i = 0; i < x.length; i++) if (tail[i] < tail[0] * 1e-3) { t30 = i; break; }
  return { bad, peak, rms: Math.sqrt(sum / x.length), centroid: a / (b || 1), t30: t30 / rate, bands: mag };
}
