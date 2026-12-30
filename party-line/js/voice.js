// Text to babble: when each syllable starts, how long, which vowel. The caption and the synth both follow this. No DOM.
export const VOWELS = { a: [760, 1250, 2550], e: [520, 1850, 2550], i: [310, 2250, 2950], o: [470, 880, 2450], u: [340, 760, 2300], y: [400, 1650, 2500] };
export function timeline(text, rate = 5.5) {
  const out = [], re = /([^aeiouy\d\s]*)([aeiouy]+|\d)([^aeiouy\d\s]*(?=\s|$))?|[^aeiouy\d]+/gi; let t = .06, m;
  while ((m = re.exec(text))) {
    if (m[2]) {
      const caps = m[0].length > 1 && m[0] === m[0].toUpperCase() && /[A-Z]{2}/.test(m[0]), long = m[2].length > 1 || /[mnlrw]/.test(m[3] || '');
      const d = (long ? 1.25 : .95) / rate * (caps ? 1.5 : 1);
      out.push({ i: m.index, n: m[0].length, t, d: d * .86, v: VOWELS[m[2][0].toLowerCase()] ? m[2][0].toLowerCase() : 'aeiou'[+m[2] % 5 || 0], loud: caps ? 1.35 : 1, hiss: /^(s|sh|ch|f|t|k|h|x|z|c)/i.test(m[1]) });
      t += d;
    }
    const end = m[0].replace(/\s+$/, '').slice(-1);
    if (/[.!?]/.test(end)) t += .34; else if (/[,:;]/.test(end)) t += .17;
  }
  return { syl: out, dur: Math.max(.5, t) + .12 };
}
export const shown = (tl, t, len) => { let n = 0; for (const s of tl.syl) if (s.t <= t) n = s.i + s.n; else return n; return len; };
// what you catch through a closed key
export function muffle(text) {
  return text.split(' ').map((w, i) => { const p = /[.,!?:]+$/.exec(w)?.[0] || ''; return (i * 7 + w.length * 3) % 5 < 2 ? w : 'm'.repeat(Math.min(4, Math.max(1, w.length >> 1))) + (i % 3 ? '' : 'f') + p; }).join(' ');
}
