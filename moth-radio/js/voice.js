// Announcers. Text goes in, mouth noises come out: vowels are three resonances read off the spelling, consonants are
// bursts, hisses and hums, and pitch follows the punctuation. You cannot understand it, but you know what it meant.
import { rng, seedOf, mod } from './theory.js';
const V = { a: [760, 1300, 2500], e: [530, 1850, 2550], i: [340, 2250, 2950], o: [500, 880, 2450], u: [360, 950, 2300], y: [330, 2100, 2800], '@': [500, 1450, 2450] };
const DI = { ee: 'i', ea: 'i', oo: 'u', ai: 'ei', ay: 'ei', ou: 'au', ow: 'ou', oa: 'ou', igh: 'ai', ie: 'i', oi: 'oi', oy: 'oi', au: 'o', aw: 'o', ew: 'iu', ue: 'u', ei: 'ei', ey: 'i' };
const NUM = 'nought one two three four five six seven eight nine ten eleven twelve'.split(' ');
const C = { p: 'P', b: 'B', t: 'P', d: 'B', k: 'P', c: 'P', g: 'B', q: 'P', x: 'S', s: 'S', z: 'Z', f: 'F', v: 'Z', h: 'H', j: 'Z', m: 'M', n: 'M', l: 'L', r: 'L', w: 'L' };
const SMALL = new Set('a an the of to in is it and or but at on for by as was be are that this with from its your you we i he she they has had have will not so if no my our'.split(' '));
/** Words to a list of phones: {k: kind, d: seconds, v: vowel path, stress}. */
export function phones(word) {
  let w = word.toLowerCase().replace(/[^a-z0-9]/g, ''); if (/^\d+$/.test(w)) w = +w <= 12 ? NUM[+w] : [...w].map(d => NUM[+d]).join('');
  const out = []; let i = 0; if (/[^aeiou]e$/.test(w) && /[aeiouy].*e$/.test(w)) w = w.slice(0, -1);
  while (i < w.length) {
    const di = w.startsWith('igh', i) ? 'igh' : DI[w.slice(i, i + 2)] ? w.slice(i, i + 2) : null;
    if (di) { out.push({ k: 'V', v: DI[di], d: .15 }); i += di.length; continue; }
    const c = w[i]; if ('aeiou'.includes(c) || (c === 'y' && i)) { out.push({ k: 'V', v: c, d: .1 }); i++; continue; }
    if (/^(sh|ch|th|ph|ck|ng|wh)/.test(w.slice(i))) { const two = w.slice(i, i + 2); out.push({ k: { sh: 'H2', ch: 'H2', th: 'F', ph: 'F', ck: 'P', ng: 'M', wh: 'L' }[two], d: .075 }); i += 2; continue; }
    if (w[i + 1] === c) { i++; continue; } const k = C[c] ?? 'L'; out.push({ k, d: { P: .06, B: .045, S: .085, Z: .06, F: .07, H: .05, M: .065, L: .05 }[k], hi: c === 't' || c === 'k' || c === 's' }); i++;
  }
  const vs = out.filter(p => p.k === 'V'); if (!vs.length) { out.push({ k: 'V', v: '@', d: .08 }); vs.push(out.at(-1)); } const st = vs[vs.length > 2 ? vs.length - 3 + (w.length % 2) : 0]; if (!SMALL.has(w)) { st.stress = 1; st.d *= 1.25; } else vs.forEach(v => { v.d *= .75; }); return out;
}
/** A whole line: timed phones and words, plus the pitch contour. who: {pitch, rate, range, size, breath, tune?} */
export function plan(text, who, seed = 1) {
  const r = rng(seedOf(seed, text.length)), toks = text.split(/\s+/).filter(Boolean), seq = [], words = []; let t = .03; const say = 1 / (who.rate ?? 1);
  const clauses = []; let cur = []; toks.forEach((w, i) => { cur.push(i); if (/[.?!,:;]["')]?$/.test(w) || i === toks.length - 1) { clauses.push({ ids: cur, end: (/[.?!,:;]/.exec(w.slice(-2)) ?? ['.'])[0] }); cur = []; } });
  let fresh = 1; for (const c of clauses) {
    c.ids.forEach((id, n) => { const ps = phones(toks[id]), last = n === c.ids.length - 1, w0 = t, x = c.ids.length > 1 ? n / (c.ids.length - 1) : 1; const vs = ps.filter(p => p.k === 'V');
      for (const p of ps) { let d = p.d * say * (.92 + .16 * r()); if (last && p === vs.at(-1)) d *= 1.7; let f = 1.1 * fresh - .2 * x + (p.stress ? .16 * (who.range ?? 1) * (.7 + .6 * r()) : 0); let f1 = f - .04; if (last && p === vs.at(-1)) { if (c.end === '?') f1 = f + .38 * (who.range ?? 1); else if (c.end === ',' || c.end === ':') f1 = f + .12; else if (c.end === '!') { f += .25; f1 = f - .2; } else f1 = f - .2; } seq.push({ ...p, t, d, f, f1 }); t += d; }
      words.push({ i: id, t: w0, end: t }); if (!last) t += .018 * say; });
    t += ({ ',': .2, ':': .32, ';': .28 }[c.end] ?? .46) * say * (who.pause ?? 1); fresh = c.end === ',' ? .95 : 1;
  }
  return { seq, words, toks, dur: t + .1 };
}
/** Rendering in slices, so a long sentence does not stop the moths. Drain it for the whole line at once. */
export function* speaking(text, who, sr = 16000, seed = 1) {
  const p = plan(text, who, seed), n = Math.floor(p.dur * sr), out = new Float32Array(n), r = rng(seed + 77), size = who.size ?? 1, br = who.breath ?? .06;
  let F = [500, 1450, 2450], ph = 0, s1 = [0, 0, 0], s2 = [0, 0, 0], amp = 0, nz = 0, na = 0, gl = 0, f0 = who.pitch, hp = 0; const k = 1 - Math.exp(-1 / (.016 * sr)), ka = 1 - Math.exp(-1 / (.007 * sr)); let si = 0;
  for (let i = 0; i < n; i++) {
    if (i % 4000 === 3999) yield i / n;
    const t = i / sr; while (si < p.seq.length && t >= p.seq[si].t + p.seq[si].d) si++; const s = p.seq[si]; let A = 0, N = 0, bright = .5, tgt = null;
    if (s && t >= s.t) { const x = (t - s.t) / s.d; let semi = s.f + (s.f1 - s.f) * x; let want = who.pitch * semi; if (who.tune) { const m = 69 + 12 * Math.log2(want / 440), q = Math.round(m); let b = q; for (let j = 0; j < 7; j++) { if (who.tune.includes(mod(q + j, 12))) { b = q + j; break; } if (who.tune.includes(mod(q - j, 12))) { b = q - j; break; } } want = 440 * 2 ** ((b - 69) / 12); } f0 += .0025 * (want - f0);
      switch (s.k) { case 'V': { const path = s.v; tgt = V[path[Math.min(path.length - 1, Math.floor(x * path.length))]] ?? V['@']; A = (s.stress ? 1 : .72) * Math.min(1, 6 * (1 - x) + .35); N = br; bright = .4; break; } case 'M': A = .34; tgt = [270, 1100, 2200]; break; case 'L': A = .5; tgt = [380, 1100, 2100]; break; case 'P': N = x > .55 ? .55 * (1 - x) * 2.2 : 0; bright = s.hi ? .95 : .4; break; case 'B': A = .22; N = x > .6 ? .2 : 0; tgt = [300, 1200, 2300]; break; case 'S': N = .3; bright = .97; break; case 'H2': N = .34; bright = .6; break; case 'F': N = .14; bright = .8; break; case 'H': N = .2; bright = .4; break; case 'Z': N = .16; A = .3; bright = .9; tgt = [300, 1500, 2400]; break; } }
    amp += ka * (A - amp); na += ka * (N - na); if (tgt) for (let j = 0; j < 3; j++) F[j] += k * (tgt[j] * size - F[j]);
    ph += f0 * (1 + .012 * Math.sin(t * 34) * (who.shake ?? .5)) / sr; if (ph >= 1) ph -= 1; const g = ph < .6 ? Math.sin(Math.PI * ph / .6) ** 2 : -.35 * Math.sin(Math.PI * (ph - .6) / .4); const src = (g - gl) * 3.2; gl = g; const w = r() * 2 - 1;
    let y = 0; const e = src * amp + w * br * .5 * amp; for (let j = 0; j < 3; j++) { const wv = 2 * Math.PI * F[j] / sr, q = [.93, .92, .9][j], R = Math.pow(q, F[j] / 900 + .35), a1 = 2 * R * Math.cos(wv), a2 = -R * R; const v = e * (1 - R) * [2.6, 2.4, 2][j] + a1 * s1[j] + a2 * s2[j]; s2[j] = s1[j]; s1[j] = v; y += v * [1, .75, .45][j] * (j === 1 ? -1 : 1); }
    nz += bright * (w - nz); hp += .3 * (nz - hp); out[i] = y + (nz - (bright > .7 ? hp : hp * .3)) * na * .5;
  }
  let m = 0; for (const x of out) m = Math.max(m, Math.abs(x)); for (let i = 0; i < n; i++) out[i] = Math.tanh(out[i] / m * 1.5) * .8; return { data: out, sr, dur: p.dur, words: p.words, toks: p.toks };
}
export const speak = (...a) => { const g = speaking(...a); for (;;) { const x = g.next(); if (x.done) return x.value; } };
