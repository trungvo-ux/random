// What things are made of. SI units, E in GPa, eta is the loss factor (how greedily it eats its own ringing).
//   soft   contact time of a 20 g piece landing at 0.3 m/s, in seconds. Hard things touch briefly, so they sound bright.
//   e      how much speed survives a bounce      rough  dry friction, and how much hiss lands in the sound
//   crunch broken-up noise in the impact         chirp  high frequencies arriving first (a real thing lake ice does)
//   dB     loudness trim, measured (dev/loud.mjs), so a soft thing is quieter than a hard one but never lost next to it
//   wear   presses until it is about two thirds worn in
//   wob    [Hz, damping] of the visible wobble, how far it goes
//   hot    colour when poured
export const MATERIALS = {
  brass:     { name: 'Brass',       dB: -0.9, rho: 8500, E: 100,   eta: .0007, soft: .00005, e: .42, rough: .12, crunch: 0,   chirp: 0,   wear: 900,  wob: [60, .5, 0],     hot: [1, .42, .08], tint: '#e0a83c' },
  walnut:    { name: 'Walnut',      dB: 3.2, rho: 640,  E: 1.3,   eta: .022,  soft: .00026, e: .3,  rough: .34, crunch: .1,  chirp: 0,   wear: 700,  wob: [60, .5, 0],     hot: [.62, .26, .08], tint: '#6b3f25' },
  porcelain: { name: 'Porcelain',   dB: 0, rho: 2400, E: 70,    eta: .0032, soft: .00007, e: .48, rough: .06, crunch: 0,   chirp: 0,   wear: 6000, wob: [60, .5, 0],     hot: [1, .62, .32], tint: '#f4f7fb' },
  glass:     { name: 'Glass',       dB: -1.8, rho: 2500, E: 72,    eta: .0013, soft: .00004, e: .55, rough: .04, crunch: 0,   chirp: 0,   wear: 5000, wob: [60, .5, 0],     hot: [1, .5, .12],  tint: '#a9e4dc' },
  stone:     { name: 'River stone', dB: 1.5, rho: 2750, E: 42,    eta: .009,  soft: .0001,  e: .34, rough: .3,  crunch: .12, chirp: 0,   wear: 9000, wob: [60, .5, 0],     hot: [1, .3, .06],  tint: '#5d6a76' },
  rubber:    { name: 'Rubber',      dB: 2.8, rho: 1150, E: .012,  eta: .24,   soft: .0021,  e: .55, rough: .6,  crunch: 0,   chirp: 0,   wear: 1200, wob: [26, .22, .35], hot: [.22, .2, .22], tint: '#2b2d33' },
  clay:      { name: 'Wet clay',    dB: 3.1, rho: 1900, E: .02,   eta: .42,   soft: .0017,  e: .02, rough: .6,  crunch: 1.3, chirp: -.3, wear: 30,   wob: [20, .8, .5],    hot: [.5, .2, .12], tint: '#a4492f' },
  tooth:     { name: 'A tooth',     dB: 2.2, rho: 2200, E: 24,    eta: .012,  soft: .00009, e: .4,  rough: .14, crunch: .06, chirp: 0,   wear: 3000, wob: [60, .5, 0],     hot: [1, .8, .6],   tint: '#f3e3b8' },
  lake:      { name: 'Frozen lake', dB: -0.8, rho: 917,  E: 9,     eta: .0045, soft: .00012, e: .3,  rough: .08, crunch: .3,  chirp: 3.4, wear: 150,  wob: [60, .5, 0],     hot: [.42, .8, 1],  tint: '#9fd4ee' },
  moon:      { name: 'The moon',    dB: -2, rho: 3340, E: .9,    eta: .0004, soft: .0005,  e: .2,  rough: .7,  crunch: .25, chirp: 0,   wear: 9999, wob: [60, .5, 0],     hot: [.8, .85, 1],  tint: '#a3a3a8' },
  toast:     { name: 'Toast',       dB: 3.4, rho: 260,  E: .05,   eta: .16,   soft: .0004,  e: .1,  rough: .9,  crunch: 1.5, chirp: 0,   wear: 22,   wob: [40, .5, .05],   hot: [1, .36, .06], tint: '#c8873d' },
  jelly:     { name: 'Jelly',       dB: 1.4, rho: 1050, E: .0009, eta: .2,    soft: .0062,  e: .5,  rough: .1,  crunch: .06, chirp: -.35, wear: 80,  wob: [7.5, .075, 1], hot: [.8, .9, .1],  tint: '#cfdc1e' },
};
export const MATERIAL_IDS = Object.keys(MATERIALS);

// kind: press (one stable end), flip (two), wheel (many). vol cm3, T travel in metres, lever: share of the mass you actually move.
// ratios: overtone series of the shape. hz: fundamental if it were made of something with a 3500 m/s sound speed.
export const MOULDS = {
  button: { name: 'button', dB: 0, kind: 'press', vol: 12.5, T: .004,  lever: 1,   loss: 3.4,  hz: 1500, ratios: [1, 1.73, 2.33, 3.91, 4.11, 6.3, 6.71, 9.1],   curve: { p: .36, F: 1.0, drop: .55 } },
  dial:   { name: 'dial',   dB: 5.5, kind: 'wheel', vol: 24,   T: 0,     lever: .5,  loss: 3.4,  hz: 1150, ratios: [1, 1.52, 2.8, 3.46, 5.2, 6.1, 8.2, 11.4],     curve: { p: .5, F: .8, drop: .5, n: 24 }, ring: .132, stops: false },
  rocker: { name: 'rocker', dB: -1.5, kind: 'flip',  vol: 7.5,  T: .006,  lever: .34, loss: 6, hz: 1320, ratios: [1, 1.41, 2.76, 3.3, 5.4, 6.9, 8.93, 10.2],     curve: { p: .5, F: 1.5, drop: .5 } },
  latch:  { name: 'latch',  dB: -4, kind: 'flip',  vol: 9,    T: .045,  lever: .4,  loss: 4,  hz: 880,  ratios: [1, 2.09, 2.76, 4.3, 5.4, 7.2, 8.93, 13.3],     curve: { p: .5, F: 1.7, drop: .5 } },
  slider: { name: 'slider', dB: 5.5, kind: 'wheel', vol: 4.6,  T: .06,   lever: 1,   loss: 8, hz: 1750, ratios: [1, 1.34, 1.87, 2.51, 3.6, 4.4, 6.2, 7.9],      curve: { p: .5, F: .9, drop: .5, n: 9 }, ring: .06, stops: true },
  keycap: { name: 'keycap', dB: 0, kind: 'press', vol: 2.4,  T: .0036, lever: 1,   loss: 9, hz: 2150, ratios: [1, 1.42, 1.9, 2.58, 3.31, 4.7, 5.6, 7.7],      curve: { p: .42, F: .62, drop: .4 } },
};
export const MOULD_IDS = Object.keys(MOULDS);

export const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const glerp = (a, b, t) => Math.exp(lerp(Math.log(a), Math.log(b), t));
const num = (v, d, a, b) => Number.isFinite(+v) && v !== null && v !== '' ? clamp(+v, a, b) : d;

/** Any junk in, a castable piece out. */
export function sane(q) {
  q = q && typeof q === 'object' ? q : {};
  const mould = Object.hasOwn(MOULDS, q.mould) ? q.mould : 'button', c = MOULDS[mould].curve;
  const a = Object.hasOwn(MATERIALS, q.a) ? q.a : 'brass';
  let b = Object.hasOwn(MATERIALS, q.b) && q.b !== a ? q.b : null;
  const mix = b ? num(q.mix, 0, 0, .9) : 0; if (mix < .01) b = null;
  return { a, b, mix: b ? mix : 0, mould, size: num(q.size, 1, .7, 1.35), tall: num(q.tall, 1, .6, 1.5),
    p: num(q.p, c.p, .15, .7), F: num(q.F, c.F, .2, 2.6), drop: num(q.drop, c.drop, 0, .92),
    n: Math.round(num(q.n, c.n || 0, mould === 'slider' ? 4 : 8, mould === 'slider' ? 14 : 40)), presses: Math.floor(num(q.presses, 0, 0, 1e6)) };
}
/** Alloy: stiffness and losses mix geometrically, which is how most awkward mixtures behave. */
export function blend(q) {
  const A = MATERIALS[q.a]; if (!q.b) return A;
  const B = MATERIALS[q.b], t = q.mix, o = {};
  for (const k of ['rho', 'E', 'eta', 'soft', 'wear']) o[k] = glerp(A[k], B[k], t);
  for (const k of ['e', 'rough', 'crunch', 'chirp', 'dB']) o[k] = lerp(A[k], B[k], t);
  o.wob = [glerp(A.wob[0], B.wob[0], t), glerp(A.wob[1], B.wob[1], t), lerp(A.wob[2], B.wob[2], t)];
  o.hot = A.hot.map((v, i) => lerp(v, B.hot[i], t));
  // Two materials never quite bond. The seam eats sound.
  o.eta *= 1 + 1.2 * t * (1 - t); return o;
}
/** Everything the motion and the sound need, from one description of the thing. */
export function derive(q) {
  const mat = blend(q), M = MOULDS[q.mould];
  const grams = mat.rho * M.vol * q.size ** 2 * q.tall / 1000;
  const worn = 1 - Math.exp(-q.presses / mat.wear);
  const T = M.kind === 'wheel' ? 0 : M.T, len = Math.cbrt(q.size ** 2 * q.tall);
  const F = q.F * (1 - .3 * worn), c = Math.sqrt(mat.E * 1e9 / mat.rho);
  const m = .003 + (M.kind === 'wheel' && !M.stops ? .009 : 0) + grams / 1000 * M.lever;
  const f0 = clamp(M.hz * Math.pow(c / 3500, .46) / Math.pow(len, 1.25), 45, 5200);
  return { ...q, mat, M, kind: M.kind, grams, worn, m, T, F, pitch: M.ring ? M.ring * (M.stops ? 1 : q.size) / q.n : 0, stops: !!M.stops, f0,
    e: mat.e, rough: mat.rough * (1 + .5 * worn), thick: q.tall / q.size };
}
export const grams = g => g < 10 ? String(+g.toFixed(1)) : String(Math.round(g));
