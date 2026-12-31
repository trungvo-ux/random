// Two impulse responses, made once: a small plastered room, and a walled yard with slaps from the houses round it. Unit energy, stereo, seeded.
export function random(seed = 1) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function ir(ac, secs, seed, taps, tau, start, dark) {
  const sr = ac.sampleRate, n = Math.round(secs * sr), b = ac.createBuffer(2, n, sr), R = random(seed);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let l = 0, h = 0;
    for (let i = 0; i < n; i++) { const t = i / sr, k = Math.min(1, t / start) * Math.exp(-t / tau) * Math.min(1, (secs - t) / .05), a = Math.exp(-2 * Math.PI * dark * Math.exp(-t / (tau * 1.6)) / sr); l = l * a + (R() * 2 - 1) * (1 - a); h += (l - h) * .02; d[i] = (l - h) * k * 6; }   // the air takes the top first
    for (const [s, g] of taps) { const at = Math.round(s * (.93 + R() * .14) * sr), m = Math.round((.002 + s * .03) * sr), f = Math.exp(-2 * Math.PI * dark * .7 / (1 + s * 6) / sr); let q = 0; for (let i = 0; i < m && at + i < n; i++) { q = q * f + (R() * 2 - 1) * (1 - f); d[at + i] += q * g * Math.exp(-i / m * 2.5) * 4; } }
    let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; e = 1 / Math.sqrt(e || 1); for (let i = 0; i < n; i++) d[i] *= e; }
  return b;
}
export const roomIR = (ac, secs) => ir(ac, secs, 11, [[.006, 1], [.011, .9], [.017, .8], [.026, .7], [.037, .5]], .1, .004, 6500);
export const yardIR = (ac, secs) => ir(ac, secs, 23, [[.045, 1], [.077, .85], [.12, .7], [.18, .55], [.27, .42], [.4, .3]], .2, .06, 3600);
