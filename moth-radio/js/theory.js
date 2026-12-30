// Pitches, chords, voice leading and a small notation. No audio, no DOM.
export const mod = (a, n) => ((a % n) + n) % n;
export const rng = seed => { let a = (seed ^ 0x9e3779b9) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const seedOf = (...n) => n.reduce((h, x) => Math.imul(h ^ (Math.floor(x) >>> 0), 16777619) >>> 0, 2166136261);
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = s => [...s].reduce((n, c) => n + (c === '#' ? 1 : c === 'b' ? -1 : 0), 0);
export const note = s => { const m = /^([A-G])([#b]*)(-?\d)$/.exec(s); if (!m) throw new Error('bad note ' + s); return PC[m[1]] + acc(m[2]) + 12 * (+m[3] + 1); };
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14], maj9: [0, 4, 7, 11, 14], 13: [0, 4, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], m6: [0, 3, 7, 9], 6: [0, 4, 7, 9], '9sus': [0, 5, 7, 10, 14], 5: [0, 7] };
export const chord = s => { const m = /^([A-G])([#b]?)(.*)$/.exec(s), root = mod(PC[m[1]] + acc(m[2]), 12), k = KIND[m[3]]; if (!k) throw new Error('bad chord ' + s); return { name: s, root, pcs: k.map(i => mod(root + i, 12)) }; };
export const shift = (c, n) => ({ name: c.name + (n ? '+' + n : ''), root: mod(c.root + n, 12), pcs: c.pcs.map(p => mod(p + n, 12)) });
export const scale = (root, steps) => steps.map(s => mod(root + s, 12));
export const MODES = { major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], lydian: [0, 2, 4, 6, 7, 9, 11] };

/** 'D4:2 F4:1 r:3 | ...' to [{b, d, m, bar}]. Bars are checked: a bar that does not add up throws. */
export function mel(src, beats) {
  const out = [];
  src.split('|').forEach((bar, i) => {
    let b = 0; for (const tok of bar.trim().split(/\s+/)) { const [n, d] = tok.split(':'); if (n !== 'r') out.push({ b: i * beats + b, d: +d, m: note(n), bar: i }); b += +d; }
    if (Math.abs(b - beats) > 1e-6) throw new Error(`bar ${i + 1} has ${b} beats of ${beats}: ${bar}`);
  });
  return out;
}
export const nearest = (pc, target) => { let m = target + mod(pc - target, 12); return m - target > 6 ? m - 12 : m; };

/** Move an ascending voicing to a new chord with as little motion as possible, keeping the needed tones covered. */
export function lead(prev, pcs, lo, hi) {
  const cand = prev.map(p => { const c = []; for (let m = Math.max(lo, p - 6); m <= Math.min(hi, p + 6); m++) if (pcs.includes(mod(m, 12))) c.push(m); return c; });
  let best = null, cost = 1e9; const need = pcs.slice(0, Math.min(pcs.length, prev.length));
  const go = (i, v, c) => {
    if (c >= cost) return;
    if (i === prev.length) { const miss = need.filter(p => !v.some(m => mod(m, 12) === p)).length; if (c + miss * 7 < cost) { cost = c + miss * 7; best = v.slice(); } return; }
    for (const m of cand[i]) { if (i && m <= v[i - 1]) continue; const j = Math.abs(m - prev[i]), tight = i && m - v[i - 1] < 2 ? 2.5 : 0; v[i] = m; go(i + 1, v, c + j + (j > 4 ? 3 : 0) + tight); } v.length = i;
  };
  go(0, [], 0);
  return best ?? prev.map((p, i) => nearest(pcs[i % pcs.length], p)).sort((a, b) => a - b);
}
export function voicings(chords, start, lo, hi) { let v = start; return chords.map(c => (v = lead(v, c.pcs, lo, hi))); }

export function parallels(a, b) { // consecutive fifths or octaves between any two moving voices
  let n = 0; for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const p = mod(a[j] - a[i], 12), q = mod(b[j] - b[i], 12); if (p === q && (p === 7 || p === 0) && a[i] !== b[i] && a[j] !== b[j] && Math.sign(b[i] - a[i]) === Math.sign(b[j] - a[j])) n++; } return n;
}
/** Four-part harmony under a written soprano. A beam search over whole phrases, scored on motion, spacing, doubling and parallels. */
export function satb(chords, sop) {
  let beam = [{ cost: 0, path: [] }];
  chords.forEach((c, k) => {
    const S = sop[k], opts = [], has = (v, i) => c.pcs[i] == null || v.some(m => mod(m, 12) === c.pcs[i]);
    for (let B = 39; B <= 55; B++) { const inv = mod(B - c.root, 12); if (inv && (inv !== mod(c.pcs[1] - c.root, 12) || k === 0 || k >= chords.length - 2)) continue;
      for (let T = Math.max(48, B); T <= 66; T++) { if (!c.pcs.includes(mod(T, 12))) continue;
        for (let A = Math.max(55, T); A < S; A++) { if (!c.pcs.includes(mod(A, 12)) || S - A > 12 || A - T > 12) continue;
          const v = [B, T, A, S], thirds = v.filter(m => mod(m, 12) === c.pcs[1]).length;
          opts.push({ v, s: (inv ? 3 : 0) + (thirds === 0 ? 30 : thirds > 1 ? 4 : 0) + (has(v, 2) ? 0 : 2) + (has(v, 3) ? 0 : 8) + (A === T || T === B ? 6 : 0) + (k ? 0 : (Math.abs(T - 58) + Math.abs(A - 65) + Math.abs(B - 48)) * .4) }); } } }
    const next = [];
    for (const b of beam) for (const o of opts) { const p = b.path.at(-1); let s = b.cost + o.s; if (p) { const db = Math.abs(o.v[0] - p[0]); s += .35 * db + (db > 7 && db !== 12 ? 6 : 0) + 60 * parallels(p, o.v); for (const j of [1, 2]) { const d = Math.abs(o.v[j] - p[j]); s += d + (d > 4 ? 2 * (d - 4) : 0); } } next.push({ cost: s, path: [...b.path, o.v] }); }
    beam = next.sort((a, b) => a.cost - b.cost).slice(0, 48);
  });
  return beam[0].path;
}
