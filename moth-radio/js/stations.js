// The music. Every station is a pure function from a phrase number to notes, so a broadcast exists whether or not
// anyone is tuned in: the phrase number comes from the clock on the wall.
// A note is { b: beat, d: beats, m: midi, v: 0..1, i: instrument, g?: midi to glide to }.
import { rng, seedOf, mod, mel, chord, shift, voicings, satb, scale, MODES, nearest, note } from './theory.js';
const cs = s => s.trim().split(/\s+/).filter(x => x !== '|').map(chord);
const put = (out, i, src, v, f) => { for (const n of src) out.push({ b: n.b, d: n.d, m: n.m, v, i, ...(f ? f(n) : 0) }); };

/* ---------------- 1. Cete: a barcarolle for a city that breathes. 6/8, D dorian. ---------------- */
const CETE = {
  A: [mel('D4:2 F4:1 A4:3 | G4:2 A4:1 B4:3 | A4:2 F4:1 D4:3 | E4:3 C4:3 | F4:2 G4:1 A4:2 C5:1 | G4:2 E4:1 G4:3 | A4:1 G4:1 F4:1 E4:2 C4:1 | D4:6', 6), cs('Dm G Dm Am F C Am Dm')],
  A2: [mel('D4:2 F4:1 A4:3 | G4:2 A4:1 B4:3 | A4:2 F4:1 D4:3 | E4:3 C4:3 | C5:2 A4:1 F4:3 | B4:2 G4:1 D5:3 | C5:1 B4:1 A4:1 G4:2 E4:1 | D4:6', 6), cs('Dm G Dm Am F G Am Dm')],
  B: [mel('F4:1 A4:1 C5:1 D5:3 | C5:2 G4:1 E4:3 | D5:2 B4:1 G4:3 | A4:6 | F4:1 A4:1 C5:1 F5:3 | E5:2 D5:1 C5:3 | B4:2 C5:1 A4:1 G4:1 E4:1 | D4:6', 6), cs('F C G Dm F C Em Dm')],
};
function cete(p) {
  const out = [], r = rng(seedOf(1, p)), part = ['A', 'A2', 'B', 'A2'][mod(p, 4)], [tune, ch] = CETE[part], solo = mod(p, 8) === 5;
  put(out, solo ? 'whistle' : 'reed', tune, .72, n => solo ? { m: n.m + 12 } : 0);
  if (part === 'B') put(out, 'reed', tune.filter(n => n.d >= 2), .4, n => { const c = ch[n.bar].pcs; return { m: [3, 4, 5, 6, 7].map(k => n.m - k).find(m => c.includes(mod(m, 12))) ?? n.m - 12 }; });
  let v = [50, 57, 62, 65];
  ch.forEach((c, k) => {
    v = voicings([c], v, 48, 69)[0]; const root = nearest(c.root, 41), t = k * 6;
    out.push({ b: t, d: 2.6, m: root, v: .8, i: 'bass' }, { b: t + 3, d: 2.4, m: nearest(c.pcs[2], root + 5), v: .55, i: 'bass' });
    const up = r() < .5 ? [0, 1, 2, 3, 2, 1] : [0, 2, 1, 3, 1, 2]; up.forEach((q, j) => { if (j || r() < .6) out.push({ b: t + j + (j % 3 ? .04 : 0), d: 2, m: v[q] + (j > 2 && r() < .3 ? 12 : 0), v: j % 3 ? .34 : .5, i: 'harp' }); });
    if (k % 4 === 1 || (k % 4 === 3 && r() < .5)) { const a = nearest(c.pcs[2], 45), b = nearest(c.root, 52); out.push({ b: t + .5, d: 7 + r() * 3, m: a, g: r() < .5 ? b : b - 12, v: .7, i: 'whale' }); }
  });
  if (mod(p, 4) === 0) out.push({ b: 0, d: 5, m: 38, v: .7, i: 'horn' }, { b: 0, d: 5, m: 41, v: .5, i: 'horn' });
  return { notes: out, chords: ch.map((c, k) => ({ b: k * 6, d: 6, c })) };
}

/* ---------------- 2. The Lift: a bossa that goes up a semitone every eight bars and never arrives. ---------------- */
const LIFT = [
  [mel('r:.5 E5:1 G5:.5 B5:1.5 A5:.5 | G5:2.5 E5:.5 D5:1 | r:.5 F5:1 A5:.5 C6:1.5 A5:.5 | B5:3 r:1 | r:.5 B5:1 G5:.5 E5:1 D5:1 | C#5:1.5 E5:.5 G5:1 Bb5:1 | A5:1.5 F5:.5 E5:2 | D5:1 E5:1 r:2', 4), 'Cmaj9 Cmaj9 Dm9 G13 Em7 A7b9 Dm9 G13'],
  [mel('A5:1.5 G5:.5 E5:1 C5:1 | D5:1.5 F5:.5 Ab5:2 | G5:1.5 B5:.5 D5:2 | C#5:1 Bb5:1 G5:1 E5:1 | F5:1.5 A5:.5 C6:1 E5:1 | D5:1 B5:1 A5:1 F5:1 | E5:3 r:1 | r:4', 4), 'Fmaj9 Fm6 Em7 A7b9 Dm9 G13 C6 G13'],
];
export const liftKey = p => mod(p + 5, 12) - 5;
function lift(p) {
  const out = [], r = rng(seedOf(2, p)), k = liftKey(p), [tune, names] = LIFT[mod(p, 2)], ch = cs(names).map(c => shift(c, k)), turn = shift(chord('G#13'), k);
  put(out, mod(p, 6) > 3 ? 'vibes' : 'flute', tune, .62, n => ({ m: n.m + k }));
  const hits = [[0, 1.5, 3], [.5, 2, 3.5]]; let v = [52, 55, 59, 62].map(m => m + k);
  const spans = [...ch.slice(0, 7).map((c, i) => ({ b: i * 4, d: 4, c })), { b: 28, d: 2, c: ch[7] }, { b: 30, d: 2, c: turn }]; const lo = 48 + k, hi = 69 + k;
  const vs = spans.map(s => (v = voicings([{ pcs: s.c.pcs.slice(1) }], v, lo, hi)[0]));
  spans.forEach((s, i) => {
    const bar = Math.floor(s.b / 4); for (const h of hits[bar % 2]) { const at = bar * 4 + h; if (at < s.b || at >= s.b + s.d) continue; vs[i].forEach((m, j) => out.push({ b: at + j * .012, d: h === 0 || h === .5 ? 1.2 : .8, m, v: .34 + .08 * r(), i: 'ep' })); }
    const R = nearest(s.c.root, 40 + k * .5), F = R + 7;
    if (s.d === 4) out.push({ b: s.b, d: 1.4, m: R, v: .8, i: 'bass' }, { b: s.b + 1.5, d: .4, m: F, v: .5, i: 'bass' }, { b: s.b + 2, d: 1.4, m: F, v: .7, i: 'bass' }, { b: s.b + 3.5, d: .4, m: R, v: .5, i: 'bass' });
    else out.push({ b: s.b, d: 1.8, m: R, v: .75, i: 'bass' });
  });
  for (let b = 0; b < 32; b += .5) out.push({ b, d: .2, m: 60, v: (b % 1 ? .5 : .3) * (.85 + .3 * r()), i: 'shaker' });
  for (let k2 = 0; k2 < 8; k2++) for (const h of k2 % 2 ? [1, 2.5] : [0, 1.5, 3]) out.push({ b: k2 * 4 + h, d: .2, m: 60, v: .4, i: 'rim' });
  out.push({ b: 30, d: 3, m: 76 + k, v: .5, i: 'ding' }, { b: 31, d: 3, m: 72 + k, v: .45, i: 'ding' });
  return { notes: out, chords: spans, key: k };
}

/* ---------------- 3 and 6. Skerry Light and The Snow: one tune, cut in half, given to two stations. ----------------
   Same tempo, same metre, same wall clock. The Snow sings bars 1-2 of every four and waits. The lighthouse answers in
   bars 3-4 and, in the gaps, reads out the numbers of the notes it is about to play. Tuned between them, you get the song. */
export const PAIR = [
  { ch: cs('Dmaj7 Gmaj7 Dmaj7 Gmaj7 F#m7 Bm7 Em7 A7 Dmaj7 Gmaj7 Bm7 F#m7 Gmaj7 Em7 A7 D'),
    tune: mel('A4:2 D5:1 | F#5:3 | A5:1 F#5:1 E5:1 | D5:3 | C#5:2 E5:1 | D5:3 | G5:1 E5:1 B4:1 | C#5:3 | A4:2 D5:1 | B5:3 | A5:1 F#5:1 D5:1 | E5:2 C#5:1 | B4:1 D5:1 G5:1 | G5:1 F#5:1 E5:1 | E5:1 C#5:1 E5:1 | D5:3', 3),
    cello: mel('A3:3 | B3:3 | F#3:3 | G3:3 | A3:3 | F#3:3 | G3:3 | E3:3 | F#3:3 | G3:3 | D4:3 | C#4:3 | B3:3 | G3:3 | C#4:3 | D4:3', 3) },
  { ch: cs('Bm7 Em7 A7 Dmaj7 Gmaj7 Em7 F#m7 Bm7 Gmaj7 A7 F#m7 Bm7 Em7 A7 D D'),
    tune: mel('F#5:2 D5:1 | G5:2 E5:1 | C#5:1 E5:1 A5:1 | F#5:3 | D5:2 B4:1 | B4:3 | A5:1 C#5:1 E5:1 | D5:3 | B4:1 D5:1 F#5:1 | E5:3 | C#5:1 E5:1 A5:1 | B5:2 F#5:1 | G5:2 F#5:1 | E5:2 C#5:1 | A5:1 F#5:1 E5:1 | D5:3', 3),
    cello: mel('D4:3 | B3:3 | C#4:3 | D4:3 | B3:3 | G3:3 | A3:3 | F#3:3 | G3:3 | A3:3 | C#4:3 | D4:3 | B3:3 | C#4:3 | D4:3 | A3:3', 3) },
];
const half = (t, which) => t.filter(n => (n.bar % 4 < 2) === (which === 'snow'));
const spans3 = ch => ch.map((c, k) => ({ b: k * 3, d: 3, c }));
function snow(p) {
  const out = [], r = rng(seedOf(6, p)), s = PAIR[mod(p, 2)]; let v = [54, 57, 61];
  put(out, 'felt', half(s.tune, 'snow'), .66, n => ({ b: n.b + (n.b % 3 ? .03 : 0), d: n.d + .6 }));
  s.ch.forEach((c, k) => {
    v = voicings([{ pcs: c.pcs.length > 3 ? c.pcs.slice(1) : c.pcs }], v, 50, 66)[0]; const R = nearest(c.root, 41);
    out.push({ b: k * 3, d: 3, m: R, v: .5, i: 'felt' }); if (k === 15) { v.forEach((m, j) => out.push({ b: k * 3 + 1 + j * .09, d: 2, m, v: .3, i: 'felt' })); return; }
    for (const h of [1, 2]) for (const m of v) out.push({ b: k * 3 + h + r() * .03, d: .9, m, v: h === 1 ? .3 : .22, i: 'felt' });
    if (k % 8 === 3 || k % 8 === 7) { const up = [...c.pcs].map(q => nearest(q, 88)).sort((a, b) => b - a); up.forEach((m, j) => out.push({ b: k * 3 + 1.5 + j * .375, d: 1.5, m, v: .17 + .05 * r(), i: 'celesta' })); }
  });
  return { notes: out, chords: spans3(s.ch) };
}
const WORDS = { 0: 'one', 2: 'two', 4: 'three', 5: 'four', 7: 'five', 9: 'six', 11: 'seven' };
export function lightNumbers(p) { // the numbers are the tune: scale degrees in D
  const a = half(PAIR[mod(p, 2)].tune, 'light'), out = [];
  for (let g = 0; g < 4; g++) { const n = a.filter(x => x.bar >> 2 === g); n.forEach((x, j) => out.push({ b: g * 12 + .5 + j * 1.25, word: WORDS[mod(x.m - 62, 12)], m: x.m })); }
  return out;
}
function light(p) {
  const out = [], s = PAIR[mod(p, 2)];
  put(out, 'box', half(s.tune, 'light'), .7, n => ({ m: n.m + 12, d: n.d + 1 }));
  for (let k = 0; k < 4; k++) out.push({ b: k * 12, d: 12.2, m: 47, v: .5, i: 'drone' }, { b: k * 12, d: 12.2, m: 54, v: .36, i: 'drone' });
  for (let k = 0; k < 8; k++) out.push({ b: k * 6, d: 1, m: 60, v: k % 2 ? .22 : .32, i: 'wave' });
  out.push({ b: 45, d: 3, m: 74, v: .3, i: 'bell' });
  return { notes: out, chords: spans3(s.ch) };
}
/** Only heard when both are: a cello under the join, and a hum that doubles the whole tune in thirds and sixths. */
function crossing(p) {
  const s = PAIR[mod(p, 2)], out = []; put(out, 'cello', s.cello, .7, n => ({ d: 3.05 }));
  for (const n of s.tune) { if (n.d < 2 && n.b % 3 !== 0) continue; const c = s.ch[n.bar].pcs, m = [3, 4, 5, 7, 8, 9].map(k => n.m - k).find(x => c.includes(mod(x, 12))) ?? n.m - 12; out.push({ b: n.b, d: Math.max(n.d, 1.8), m, v: .45, i: 'hum' }); }
  s.ch.forEach((c, k) => out.push({ b: k * 3, d: 2.8, m: nearest(c.root, 38), v: .55, i: 'low' }));
  return { notes: out, chords: spans3(s.ch) };
}

/* ---------------- 4. Nostalgia Hour, 2140: a chart single about a time that is, for us, later. ---------------- */
const HOOKS = [
  'E5:.5 E5:.5 C#5:.5 E5:1 F#5:.5 E5:1 | B4:.5 B4:.5 C#5:.5 B4:1 G#4:.5 B4:1 | A4:.5 A4:.5 C#5:.5 F#5:1 E5:.5 C#5:1 | D5:1 C#5:1 B4:1 A4:1',
  'C#5:1.5 B4:.5 A4:1 C#5:1 | E5:1.5 D5:.5 B4:2 | C#5:1.5 B4:.5 A4:1 F#4:1 | A4:1.5 B4:.5 A4:2',
  'A4:.5 C#5:.5 E5:1 A5:1 G#5:.5 E5:.5 | G#5:1 F#5:.5 E5:1.5 B4:1 | F#5:.5 E5:.5 C#5:1 A4:1 C#5:1 | D5:.5 E5:.5 F#5:1 E5:1 A4:1'].map(h => mel(h + ' | ' + h, 4));
const VERSE = mel(Array(2).fill('r:1 A4:.5 A4:.5 B4:.5 C#5:.5 B4:.5 A4:.5 | F#4:1.5 A4:.5 r:2 | r:1 E4:.5 A4:.5 C#5:.5 B4:.5 A4:1 | B4:2 G#4:1 E4:1').join(' | '), 4);
const PRE = mel(Array(2).fill('D5:1 C#5:.5 D5:1.5 B4:1 | F#5:1 E5:.5 D5:1.5 A4:1 | F#5:1 E5:.5 C#5:1.5 A4:1 | B4:2 G#4:2').join(' | '), 4);
function pop(p) {
  const out = [], r = rng(seedOf(4, p)), song = Math.floor(p / 4), part = mod(p, 4), hook = HOOKS[mod(song, 3)];
  const ch = cs(part === 0 ? 'F#m D A E F#m D A E' : part === 1 ? 'Bm D F#m E Bm D F#m E' : 'A E F#m D A E F#m D'), big = part > 1;
  put(out, 'lead', part === 0 ? VERSE : part === 1 ? PRE : hook, big ? .74 : .6); if (part === 3) put(out, 'vox', hook.filter(n => n.d >= 1), .5, n => { const c = ch[n.bar].pcs; return { m: [3, 4, 5, 6, 7, 8].map(k => n.m - k).find(m => c.includes(mod(m, 12))) ?? n.m - 12 }; });
  let v = [52, 57, 61, 64];
  ch.forEach((c, k) => {
    v = voicings([c], v, 50, 69)[0]; const t = k * 4, R = nearest(c.root, 38);
    for (const m of v) out.push({ b: t, d: 4, m, v: big ? .42 : .3, i: 'saws' });
    for (let j = 0; j < 8; j++) out.push({ b: t + j * .5, d: .42, m: R + (j % 2 && big ? 12 : 0), v: part ? .72 : j % 2 ? 0 : .6, i: 'bass' });
    if (part) for (let j = 0; j < 16; j++) out.push({ b: t + j * .25, d: .2, m: v[[0, 2, 1, 3, 2, 1, 3, 2][j % 8]] + 12 + (j % 8 === 3 ? 12 : 0), v: (.2 + .14 * (j % 4 === 0)) * (big ? 1 : .8), i: 'arp' });
    for (let j = 0; j < 4; j++) { if (big || j % 2 === 0) out.push({ b: t + j, d: .3, m: 36, v: .9, i: 'kick' }); if (j % 2) out.push({ b: t + j, d: .3, m: 60, v: part ? .7 : .45, i: 'snare' }); out.push({ b: t + j + .5, d: .1, m: 60, v: .36 + .1 * r(), i: 'hat' }); if (big) out.push({ b: t + j + .75, d: .1, m: 60, v: .18, i: 'hat' }); }
  });
  if (part === 1) for (let j = 0; j < 8; j++) out.push({ b: 30 + j * .25, d: .1, m: 60, v: .3 + j * .06, i: 'snare' });
  if (part === 2) out.push({ b: 0, d: 4, m: 60, v: .4, i: 'crash' });
  return { notes: out.filter(n => n.v > 0), chords: ch.map((c, k) => ({ b: k * 4, d: 4, c })), song: mod(song, 3), part };
}

/* ---------------- 5. Row C: a chorale for vending machines, in the key of the mains. ---------------- */
const HYMN = [
  [cs('Eb Bb Cm Gm Ab Eb Fm Bb Eb Cm Ab Fm Bb Bb7 Eb Eb'), 'G4 F4 G4 Bb4 C5 Bb4 Ab4 F4 G4 C5 Eb5 C5 Bb4 D5 Eb5 Eb5'.split(' ').map(note)],
  [cs('Cm Gm Ab Eb Fm Cm Bb Bb Ab Bb Gm Cm Fm Bb7 Eb Eb'), 'Eb5 D5 C5 Bb4 Ab4 G4 F4 Bb4 C5 D5 Bb4 Eb5 C5 Ab4 G4 G4'.split(' ').map(note)],
];
const sung = [];
export const hymn = p => { const i = mod(p, 2), [ch, s] = HYMN[i]; return (sung[i] ??= { ch, v: satb(ch, s) }); };
function vending(p) {
  const { ch, v } = hymn(p), out = [], r = rng(seedOf(5, p)), solo = mod(p, 4) === 3, key = scale(3, MODES.major);
  for (let part = 0; part < 4; part++) for (let k = 0; k < 16; k++) {
    let d = 1; while (k + d < 16 && v[k + d][part] === v[k][part] && (k + d) % 8) d++;
    const m = v[k][part], nx = v[k + d]?.[part], last = (k + d) % 8 === 0; let len = d * 2;
    if (nx != null && !last && part && part < 3 && Math.abs(nx - m) >= 3 && Math.abs(nx - m) <= 4 && r() < .7) { const pass = m + Math.sign(nx - m) * (key.includes(mod(m + Math.sign(nx - m) * 2, 12)) ? 2 : 1); if (key.includes(mod(pass, 12))) { len -= .5; out.push({ b: (k + d) * 2 - .5, d: .55, m: pass, v: .42, i: 'choir', part }); } }
    out.push({ b: k * 2, d: last ? len - .35 : len, m, v: (part === 3 ? .62 : .46) * (solo && part !== 3 ? .55 : 1), i: solo && part === 3 ? 'soloist' : 'choir', part }); k += d - 1;
  }
  out.push({ b: 0, d: 32.2, m: 34, v: .4, i: 'mains' }, { b: 0, d: 32.2, m: 46, v: .16, i: 'mains' });
  for (const k of [15, 31]) { [70, 75, 79].forEach((m, j) => out.push({ b: k + j * .13, d: 1, m: m + 12, v: .34, i: 'coin' })); }
  if (r() < .7) out.push({ b: 15.6, d: 1, m: 48, v: .6, i: 'clunk' }); out.push({ b: 31.5, d: 1, m: 43, v: .7, i: 'clunk' });
  return { notes: out, chords: ch.map((c, k) => ({ b: k * 2, d: 2, c })) };
}

/* ---------------- 7. The Pantry: swing for people who can no longer taste. C harmonic minor. ---------------- */
const GHOST = {
  A: [mel('G4:1 C5:.5 Eb5:1.5 D5:1 | C5:1 G4:1 Eb4:2 | D5:1 F5:.5 Ab5:1.5 G5:1 | F5:1 D5:1 B4:2 | C5:1 Ab4:.5 C5:1.5 F5:1 | Eb5:1 D5:.5 C5:1.5 G4:1 | F#4:.5 A4:.5 C5:1 B4:1 D5:1 | C5:2 r:2', 4), cs('Cm6 Cm6 G7 G7 Fm6 Cm6 D7 Cm6')],
  B: [mel('Ab4:3 C5:1 | G4:4 | Ab4:2 C5:1 D5:1 | Eb5:4 | Eb5:2 Gb5:2 | Eb5:2 C5:2 | D5:2 A4:2 | B4:2 r:1 G4:1', 4), cs('Fm6 Cm6 Fm6 Cm6 Ab7 Cm6 D7 G7')],
};
const swing = b => { const f = mod(b, 1); return Math.floor(b) + (f < .5 ? f * 1.32 : .66 + (f - .5) * .68); };
function ghost(p) {
  const out = [], r = rng(seedOf(7, p)), part = mod(p, 4) === 2 ? 'B' : 'A', [tune, ch] = GHOST[part]; let v = [55, 60, 63];
  put(out, part === 'B' ? 'theremin' : 'clar', tune, .66, n => ({ b: swing(n.b) }));
  if (part === 'A' && mod(p, 4) === 3) put(out, 'theremin', tune.filter(n => n.d >= 1.5), .3, n => ({ m: n.m + 12 }));
  const spans = []; ch.forEach((c, k) => { if (part === 'A' && k === 6) spans.push({ b: 24, d: 2, c }, { b: 26, d: 2, c: chord('G7') }); else spans.push({ b: k * 4, d: 4, c }); });
  for (const s of spans) {
    v = voicings([{ pcs: s.c.pcs.length > 3 ? s.c.pcs.slice(1) : s.c.pcs }], v, 52, 68)[0]; const R = nearest(s.c.root, 41);
    for (let j = 0; j < s.d; j += 2) { out.push({ b: s.b + j, d: .85, m: j % 4 ? R + (R > 43 ? -5 : 7) : R, v: .8, i: 'bass' }); v.forEach((m, q) => { out.push({ b: s.b + j + 1 + q * .015, d: .3, m, v: .46, i: 'guitar' }); if (r() < .16) out.push({ b: swing(s.b + j + 1.5), d: .2, m, v: .22, i: 'guitar' }); }); }
  }
  for (let b = 0; b < 32; b++) { out.push({ b, d: .3, m: 60, v: b % 2 ? .42 : .26, i: 'brush' }); if (b % 2) out.push({ b: swing(b + .5), d: .2, m: 60, v: .24, i: 'brush' }); }
  const pots = [67, 72, 75, 79]; for (let k = 0; k < 8; k++) if (k % 4 === 3) [0, .5, 1, 1.5, 2, 3].forEach((h, j) => out.push({ b: swing(k * 4 + h), d: .5, m: pots[Math.floor(r() * 4)] + 12, v: .2 + .1 * r(), i: 'pot' })); else if (k % 4 === 1) for (let j = 0; j < 8; j++) out.push({ b: swing(k * 4 + 2 + j * .25), d: .1, m: 60, v: .2 + .02 * j, i: 'chop' });
  return { notes: out, chords: spans };
}

/* ---------------- 8. Cumulus Park: terrace songs, brass, and a referee who is weather. Bb major. ---------------- */
const PITCH = [
  [mel('F4:1 Bb4:1.5 C5:.5 D5:1 | Eb5:1 D5:1 C5:2 | D5:1 Bb4:1 G4:1 Bb4:1 | C5:3 F4:1 | G4:1 Eb5:1.5 D5:.5 C5:1 | D5:1.5 C5:.5 Bb4:2 | C5:1 A4:1 F4:1 A4:1 | Bb4:3 r:1', 4), cs('Bb F7 Gm F Eb Bb F7 Bb')],
  [mel('Bb4:1 Bb4:.5 D5:1.5 C5:1 | Bb4:1 G4:1 F4:2 | G4:1 Bb4:1 C5:1 D5:1 | C5:2 r:2 | Bb4:1 Bb4:.5 D5:1.5 C5:1 | Bb4:1 G4:1 F4:2 | G4:1 Bb4:1 A4:1 C5:1 | Bb4:2 r:2', 4), cs('Bb Eb Gm F Bb Eb F7 Bb')],
];
function pitch(p) {
  const out = [], r = rng(seedOf(8, p)), q = mod(p, 4), [tune, ch] = PITCH[q % 2]; let v = [53, 58, 62];
  put(out, q % 2 ? 'terrace' : 'brass', tune, .7); if (q === 2) put(out, 'brass', tune.filter(n => n.d >= 1), .4, n => { const c = ch[n.bar].pcs; return { m: [3, 4, 5, 6, 7, 8].map(k => n.m - k).find(m => c.includes(mod(m, 12))) ?? n.m - 12 }; });
  if (q === 3) put(out, 'brass', tune, .4, n => ({ m: n.m - 12 }));
  ch.forEach((c, k) => {
    v = voicings([c], v, 50, 67)[0]; const t = k * 4, R = nearest(c.root, 41);
    out.push({ b: t, d: .9, m: R, v: .85, i: 'tuba' }, { b: t + 2, d: .9, m: nearest(c.pcs[2], 38), v: .7, i: 'tuba' });
    for (const h of [1, 3]) for (const m of v) out.push({ b: t + h, d: .5, m: m + 12, v: .3, i: 'organ' });
    out.push({ b: t, d: .4, m: 36, v: .8, i: 'bigdrum' }, { b: t + 2, d: .4, m: 36, v: .6, i: 'bigdrum' });
    for (const h of [1, 3]) out.push({ b: t + h, d: .2, m: 60, v: .42, i: 'march' }); for (const h of k % 2 ? [3.5, 3.67, 3.83] : [2.5]) out.push({ b: t + h, d: .1, m: 60, v: .22, i: 'march' });
    if (q % 2 && k % 4 === 3) [0, .5, 1, 1.5, 1.75, 2].forEach(h => out.push({ b: t + 1.5 + h, d: .1, m: 60, v: .5, i: 'claps' }));
  });
  for (let k = 0; k < 4; k++) out.push({ b: k * 8, d: 9, m: 60 + Math.floor(r() * 3), v: .3 + .25 * r() + (q === 2 && k === 3 ? .4 : 0), i: 'crowd' });
  return { notes: out, chords: ch.map((c, k) => ({ b: k * 4, d: 4, c })) };
}

/* ---------------- 9. Underlake: the drowned town's bells, struck by fish. Not our tuning. ---------------- */
export const PELOG = [0, 1.2, 2.7, 6.7, 7.85]; // five of the seven, in semitones
export const pelog = (d, base = 49) => base + 12 * Math.floor(d / 5) + PELOG[mod(d, 5)];
const BALUNGAN = ['2 1 2 3 4 3 2 1 2 3 2 1 0 1 1 0', '4 3 2 3 4 5 4 3 2 3 2 1 2 1 1 0', '0 2 0 1 0 2 3 4 5 4 3 2 3 2 1 0', '2 2 3 2 4 4 3 2 1 2 3 1 2 1 1 0'].map(s => s.split(' ').map(Number));
/** Kotekan: two parts that never strike together and between them never stop. */
export const kotekan = target => { const f = [1, 0, 2, 1, 0, 2, 1, 0].map(x => x + target); return f.map((d, j) => ({ d, who: mod(d - target, 3) === 2 || (j % 4 === 3) ? 'sangsih' : 'polos' })); };
function lake(p) {
  const out = [], r = rng(seedOf(9, p)), line = BALUNGAN[mod(p, 4)], dense = mod(p, 8) > 1;
  out.push({ b: 0, d: 14, m: pelog(-5), v: .85, i: 'gong' }, { b: 8, d: 8, m: pelog(-2), v: .5, i: 'gong' }); for (const b of [4, 12]) out.push({ b, d: 6, m: pelog(-5 + 3), v: .42, i: 'gong' });
  line.forEach((d, b) => { out.push({ b, d: 1.6, m: pelog(d), v: .6, i: 'metal' }); if (b % 2) out.push({ b, d: 3, m: pelog(d + 5), v: .26, i: 'metal' });
    const aim = line[(b | 1) % 16]; if (dense) kotekan(aim).slice(b % 2 * 4, b % 2 * 4 + 4).forEach((k, j) => out.push({ b: b + j * .25, d: .3, m: pelog(k.d + 10), v: (.3 + .1 * (j === 0)) * (.9 + .2 * r()), i: k.who })); });
  out.push({ b: 14, d: 4, m: pelog(5), v: .3, i: 'fishbell' }); if (r() < .6) out.push({ b: 6.5, d: 4, m: pelog(3 + 5), v: .2, i: 'fishbell' });
  return { notes: out, chords: [], gongs: [0] };
}

/* ---------------- 10. Depot Nought: dub for the last bus. E minor. ---------------- */
const RIFF = { Em: 'E2:1 r:.5 E2:.5 G2:.5 A2:.5 B2:1', Em2: 'r:.5 D2:.5 E2:1.5 r:1.5', Am: 'A2:1 r:.5 A2:.5 C3:.5 B2:.5 A2:1', Am2: 'r:.5 G2:.5 A2:1.5 r:1.5', CB: 'C3:1 G2:.5 C3:.5 B2:1 F#2:1' };
const DUBS = [mel('B4:1 D5:.5 E5:1.5 r:1 | r:4 | C5:1 B4:.5 A4:2.5 | r:4 | r:1 G4:.5 A4:.5 B4:2 | D5:.5 B4:3.5 | G4:1 E4:1 F#4:1 D4:1 | E4:3 r:1', 4), mel('r:4 | r:2 B4:.5 D5:.5 E5:1 | E5:.5 C5:3.5 | r:4 | G5:.5 F#5:.5 E5:1 D5:.5 B4:1.5 | r:4 | r:1 E4:.5 G4:.5 F#4:2 | E4:4', 4)];
function depot(p) {
  const out = [], r = rng(seedOf(10, p)), ch = [chord('Em'), chord('Em'), chord('Am'), chord('Am'), chord('Em'), chord('Em'), null, chord('Em')], bass = mel(['Em', 'Em2', 'Am', 'Am2', 'Em', 'Em2', 'CB', 'Em2'].map(k => RIFF[k]).join(' | '), 4);
  put(out, 'sub', bass, .9); if (mod(p, 3) !== 1) put(out, 'melodica', DUBS[mod(p, 2)], .6);
  let v = [55, 59, 64]; const spans = []; ch.forEach((c, k) => c ? spans.push({ b: k * 4, d: 4, c }) : spans.push({ b: k * 4, d: 2, c: chord('C') }, { b: k * 4 + 2, d: 2, c: chord('Bm') }));
  const drop = 1 + Math.floor(r() * 3); // the engineer leans on a fader for two bars
  for (const s of spans) { v = voicings([s.c], v, 53, 69)[0]; const g = Math.floor(s.b / 8); for (let j = 1; j < s.d; j += 2) for (const m of v) { if (g !== drop) out.push({ b: s.b + j, d: .22, m, v: .5, i: 'skank' }); else if (j === 1 && s.b % 8 === 0) out.push({ b: s.b + j, d: .25, m, v: .6, i: 'echoed' }); } }
  for (let k = 0; k < 8; k++) { const t = k * 4, off = Math.floor(k / 2) === drop && mod(p, 2); if (!off) { out.push({ b: t + 2, d: .4, m: 34, v: .95, i: 'kick' }, { b: t + 2, d: .2, m: 60, v: .5, i: 'rim' }); if (k % 4 === 3) out.push({ b: t + 3.33, d: .2, m: 60, v: .5, i: 'echorim' }); }
    for (let j = 0; j < 8; j++) out.push({ b: t + Math.floor(j / 2) + (j % 2 ? .62 : 0), d: .1, m: 60, v: (j % 2 ? .3 : .2) * (.8 + .4 * r()), i: 'hat' }); }
  if (mod(p, 2) === 0) out.push({ b: 28, d: 2, m: 83, v: .4, i: 'bell' }); out.push({ b: 30.5, d: 1.5, m: 60, v: .3, i: 'doors' });
  return { notes: out, chords: spans };
}

/* ---------------- 11. The Lamp Service: moths only. F lydian, in five, because of the legs left over. ---------------- */
const LAMP = [mel('C5:2 B4:1 A4:2 | B4:3 D5:2 | C5:2 E5:1 F5:2 | E5:3 B4:2 | A4:2 C5:1 F5:2 | D5:3 G5:2 | E5:2 D5:1 C5:2 | A4:5', 5), cs('F G F Em7 Dm7 G Am7 F')];
function lamp(p) {
  const out = [], r = rng(seedOf(11, p)), [tune, ch] = LAMP; let v = [53, 57, 60, 65]; put(out, 'glass', tune, .6, n => ({ m: n.m + (mod(p, 2) ? 12 : 0) }));
  ch.forEach((c, k) => { v = voicings([c], v, 50, 70)[0]; for (const m of v) out.push({ b: k * 5, d: 5.1, m, v: .4, i: 'wings' }); out.push({ b: k * 5, d: 5, m: 41, v: .5, i: 'low' }); const up = [0, 1, 2, 3, 2].map(q => v[q] + 24); up.forEach((m, j) => { if (r() < .75) out.push({ b: k * 5 + j, d: 1, m, v: .16, i: 'celesta' }); }); });
  return { notes: out, chords: ch.map((c, k) => ({ b: k * 5, d: 5, c })) };
}

/* ---------------- 12. Tomorrow, Quietly: each note arrives before it is played. Db major. ---------------- */
const TOM = [mel('F5:3 Eb5:1 | Db5:4 | Bb4:2 Db5:2 | Eb5:4 | Ab5:3 F5:1 | Eb5:2 C5:2 | Db5:2 Bb4:2 | Ab4:4', 4), cs('Dbmaj9 Bbm9 Gbmaj9 Ab9sus Dbmaj9 Fm7 Gbmaj9 Db')];
function tomorrow(p) {
  const out = [], [tune, ch] = TOM, r = rng(seedOf(12, p)); let v = [53, 56, 60, 63];
  for (const n of tune) { if (n.b % 4 === 0 || r() < .8) out.push({ b: n.b, d: n.d, m: n.m, v: .5, i: 'after' }); out.push({ b: n.b, d: 2, m: n.m, v: .55, i: 'before' }); }
  ch.forEach((c, k) => { v = voicings([{ pcs: c.pcs.length > 3 ? c.pcs.slice(1) : c.pcs }], v, 49, 68)[0]; for (const m of v) out.push({ b: k * 4, d: 4.4, m, v: .32, i: 'air' }); out.push({ b: k * 4, d: 4, m: nearest(c.root, 37), v: .5, i: 'low' }, { b: k * 4, d: 3, m: v[1] - 12, v: .3, i: 'before' }); });
  return { notes: out, chords: ch.map((c, k) => ({ b: k * 4, d: 4, c })) };
}

const S = (id, at, bpm, beats, bars, key, compose, more) => ({ id, at, bpm, beats, bars, len: beats * bars, key, compose, w: 2.1, ...more });
export const STATIONS = [
  S('cete', 7, 168, 6, 8, scale(2, MODES.dorian), cete, { tonic: 2 }),
  S('lift', 17, 124, 4, 8, null, lift, {}),
  S('pop', 27, 112, 4, 8, scale(9, MODES.major), pop, { tonic: 9 }),
  S('pantry', 36, 104, 4, 8, scale(0, MODES.harmonic), ghost, { tonic: 0 }),
  S('light', 46.5, 84, 3, 16, scale(2, MODES.major), light, { tonic: 2, w: 2.5 }),
  S('snow', 52, 84, 3, 16, scale(2, MODES.major), snow, { tonic: 2, w: 2.5 }),
  S('vending', 62, 72, 4, 8, scale(3, MODES.major), vending, { tonic: 3 }),
  S('lake', 71, 66, 16, 1, null, lake, {}),
  S('pitch', 80, 126, 4, 8, scale(10, MODES.major), pitch, { tonic: 10 }),
  S('depot', 90, 70, 4, 8, scale(4, MODES.minor), depot, { tonic: 4 }),
  S('lamp', 57.3, 88, 5, 8, scale(5, MODES.lydian), lamp, { tonic: 5, needs: 'moth', w: 1.7 }),
  S('tomorrow', 97, 56, 4, 8, scale(1, MODES.major), tomorrow, { tonic: 1, needs: 'bend', w: 1.7 }),
  S('crossing', 49.25, 84, 3, 16, scale(2, MODES.major), crossing, { tonic: 2, needs: 'both' }),
];
export const byId = Object.fromEntries(STATIONS.map(s => [s.id, s]));
/** Where a station is in its endless broadcast, given seconds since 1970. */
export const clock = (s, sec) => { const beat = sec * s.bpm / 60, phrase = Math.floor(beat / s.len); return { phrase, beat: beat - phrase * s.len }; };
