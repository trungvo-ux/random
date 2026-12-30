// Sounds made in the page rather than shipped: forest echo, wind, cicada shimmer, the low tension bed. Plain Float32 loops, seamless by construction.
const TAU = Math.PI * 2;
export function random(seed = 5) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const buffer = (ac, secs, make, ch = 2) => { const sr = ac.sampleRate, n = Math.round(secs * sr), b = ac.createBuffer(ch, n, sr); for (let c = 0; c < ch; c++) make(b.getChannelData(c), n, sr, c); return b; };
// noise(i) is run past the end of the loop and folded back over the start with equal power, so there is no seam
function fold(out, n, sr, next, secs = .8) { const m = Math.round(secs * sr), lead = new Float32Array(m); for (let i = 0; i < m; i++) lead[i] = next(); for (let i = m; i < n; i++) out[i] = next(); for (let i = 0; i < m; i++) { const u = i / m * Math.PI / 2; out[i] = lead[i] * Math.sin(u) + next() * Math.cos(u); } }
function level(out, rms) { let s = 0; for (const v of out) s += v * v; const g = rms / Math.sqrt(s / out.length || 1); for (let i = 0; i < out.length; i++) out[i] *= g; }
const reso = (f, bw, sr) => { const r = Math.exp(-Math.PI * bw / sr), a = 2 * r * Math.cos(TAU * f / sr), b = -r * r, g = 1 - r; let y1 = 0, y2 = 0; return x => { const y = x * g + a * y1 + b * y2; y2 = y1; return y1 = y; }; };

// Outdoors there is no room: a handful of trunk echoes, then a soft dark wash that is gone in under a second.
export function forestIR(ac, secs = 1.3) { return buffer(ac, secs, (d, n, sr, c) => { const R = random(31 + c * 7);
  for (let k = 0; k < 70; k++) { const t = .009 + R() ** 1.8 * .28, i = t * sr | 0, a = (R() < .5 ? -1 : 1) * Math.exp(-t * 9) * (.35 + R() * .65), w = 2 + t * 60 | 0; for (let j = 0; j < w && i + j < n; j++) d[i + j] += a / w * 1.6; }
  let lp = 0; for (let i = 0; i < n; i++) { const t = i / sr; lp += (.5 * Math.exp(-t * 3.2) + .03) * ((R() * 2 - 1) - lp); d[i] += lp * .16 * Math.min(1, t / .03) * Math.exp(-t * 5.2) * Math.min(1, (n - i) / (.1 * sr)); } }); }

export function wind(ac, secs = 7) { return buffer(ac, secs, (d, n, sr, c) => { const R = random(77 + c); let a = 0, b = 0, e = 0;
  fold(d, n, sr, () => { const w = R() * 2 - 1; a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; e = .57 * e + w * 1.0526913; return a + b + e + w * .1848; }); level(d, .12); }); }

// Three insects, each a narrow band of noise buzzing at its own wing rate and breathing slowly.
export function shimmer(ac, secs = 6) { return buffer(ac, secs, (d, n, sr, c) => { const R = random(9 + c * 3), S = [[4650, 160, 41, 1, .9], [6250, 240, 67, 2, .6], [7900, 380, 96, 1, .32]].map(([f, bw, am, slow, g], k) => ({ q: reso(f * (1 + c * .017), bw, sr), am: Math.round(am * secs) / secs, slow: slow / secs, g, p: k * 2.1 + c * 1.4 })), T = new Float32Array(n);
  for (const s of S) { fold(T, n, sr, () => s.q(R() * 2 - 1)); level(T, .1); for (let i = 0; i < n; i++) { const t = i / sr, saw = .5 + .5 * Math.sin(TAU * s.am * t); d[i] += T[i] * s.g * (.25 + .75 * saw * saw) * (.55 + .45 * Math.sin(TAU * s.slow * t + s.p)); } } level(d, .09); }); }

// No pitch centre: close, beating partials pushed through soft saturation, over sub noise.
export function drone(ac, secs = 8) { return buffer(ac, secs, (d, n, sr, c) => { const R = random(51 + c), P = [[41.125, 1], [43.5, .8], [58.25, .5], [61.875, .45], [87.5, .3], [139.25, .16], [147.125, .14], [211.75, .06]].map(([f, g], k) => [Math.round(f * secs) / secs, g, R() * TAU, (1 + k % 3) / secs, R() * TAU]); let l = 0, m = 0;
  fold(d, n, sr, () => { const w = R() * 2 - 1; l += .02 * (w - l); m += .02 * (l - m); return m * 9; });
  for (let i = 0; i < n; i++) { const t = i / sr; let s = d[i]; for (const [f, g, p, q, r] of P) s += g * Math.sin(TAU * f * t + p) * (.6 + .4 * Math.sin(TAU * q * t + r)); d[i] = Math.tanh(s * .8); } level(d, .16); }); }
