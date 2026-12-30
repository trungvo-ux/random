// Message in, knitting chart out. Same words and same size give the same chart. Every row uses at most two yarns, the rule real fair isle keeps.
// Chart values: 0 ground, 1 lettering, 2 3 4 accents. Row 0 is the bottom.
const F = {}; const g = (ch, s) => { F[ch] = s.split('/').map(r => [...r].map(c => c === '#')); };
g('A', '.###./#...#/#...#/#####/#...#/#...#/#...#'); g('B', '####./#...#/#...#/####./#...#/#...#/####.'); g('C', '.###./#...#/#..../#..../#..../#...#/.###.');
g('D', '####./#...#/#...#/#...#/#...#/#...#/####.'); g('E', '#####/#..../#..../####./#..../#..../#####'); g('F', '#####/#..../#..../####./#..../#..../#....');
g('G', '.###./#...#/#..../#.###/#...#/#...#/.###.'); g('H', '#...#/#...#/#...#/#####/#...#/#...#/#...#'); g('I', '###/.#./.#./.#./.#./.#./###');
g('J', '..###/...#./...#./...#./...#./#..#./.##..'); g('K', '#...#/#..#./#.#../##.../#.#../#..#./#...#'); g('L', '#..../#..../#..../#..../#..../#..../#####');
g('M', '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#'); g('N', '#...#/##..#/#.#.#/#.#.#/#..##/#...#/#...#'); g('O', '.###./#...#/#...#/#...#/#...#/#...#/.###.');
g('P', '####./#...#/#...#/####./#..../#..../#....'); g('Q', '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#'); g('R', '####./#...#/#...#/####./#.#../#..#./#...#');
g('S', '.####/#..../#..../.###./....#/....#/####.'); g('T', '#####/..#../..#../..#../..#../..#../..#..'); g('U', '#...#/#...#/#...#/#...#/#...#/#...#/.###.');
g('V', '#...#/#...#/#...#/#...#/#...#/.#.#./..#..'); g('W', '#...#/#...#/#...#/#.#.#/#.#.#/##.##/#...#'); g('X', '#...#/#...#/.#.#./..#../.#.#./#...#/#...#');
g('Y', '#...#/#...#/.#.#./..#../..#../..#../..#..'); g('Z', '#####/....#/...#./..#../.#.../#..../#####');
g('0', '.###./#...#/#..##/#.#.#/##..#/#...#/.###.'); g('1', '.#./##./.#./.#./.#./.#./###'); g('2', '.###./#...#/....#/..##./.#.../#..../#####'); g('3', '####./....#/....#/.###./....#/....#/####.');
g('4', '#..#./#..#./#..#./#####/...#./...#./...#.'); g('5', '#####/#..../####./....#/....#/#...#/.###.'); g('6', '.###./#..../#..../####./#...#/#...#/.###.'); g('7', '#####/....#/...#./..#../..#../..#../..#..');
g('8', '.###./#...#/#...#/.###./#...#/#...#/.###.'); g('9', '.###./#...#/#...#/.####/....#/....#/.###.');
g('.', './././././././#'.replace(/^\.\//, '')); g(',', '../../../../../.#/#.'); g('!', '#/#/#/#/#/./#'); g('?', '.###./#...#/....#/..##./..#../...../..#..'); g("'", '#/#/././././.'); g('-', '.../.../.../###/.../.../...');
g('&', '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#'); g('♥', '......./.##.##./#######/#######/.#####./..###../...#...'); g(':', '././#/././#/.'); g('+', '...../..#../..#../#####/..#../..#../.....');
g('/', '...#/...#/..#./..#./.#../#.../#...'); g('(', '.#/#./#./#./#./#./.#'); g(')', '#./.#/.#/.#/.#/.#/#.'); g('"', '#.#/#.#/.../.../.../.../...'); g('#', '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.');
g('=', '.../.../###/.../###/.../...'); g('*', '...../#.#.#/.###./#####/.###./#.#.#/.....'); g('%', '#...#/#..#./...#./..#../.#.../.#..#/#...#'); g('<', '...#/..#./.#../#.../.#../..#./...#'); g('>', '#.../.#../..#./...#/..#./.#../#...');
g(' ', '.../.../.../.../.../.../...');
export const FONT = F;

export function hash(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; h ^= h >>> 15; h = Math.imul(h, 2246822507) >>> 0; return (h ^ h >>> 13) >>> 0; }
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export const width = s => [...s].reduce((w, c) => w + (F[c]?.[0].length ?? 0) + 1, -1);
/** Every sensible way to break words over lines. */
function wraps(words, most) {
  const out = []; for (let n = 1; n <= most; n++) {
    let lo = Math.max(...words.map(width)), hi = width(words.join(' ')), best = null;
    for (let w = lo; w <= hi; w++) { const L = ['']; for (const x of words) { const t = L.at(-1) ? L.at(-1) + ' ' + x : x; if (width(t) <= w) L[L.length - 1] = t; else L.push(x); } if (L.length <= n) { best = L; break; } }
    if (best && !out.some(o => o.length === best.length)) out.push(best);
  } return out;
}
/** Biggest lettering that fits, keeping room for borders. Knit stitches are wider than tall, so letters use more rows than columns. */
export function layout(text, cols, rows) {
  const words = text.split(' ').filter(Boolean); if (!words.length) return null;
  const cut = w => { const o = []; let s = ''; for (const c of w) { if (s && width(s + c) > cols - 2) { o.push(s); s = ''; } s += c; } o.push(s); return o; };
  let best = null; const W = words.flatMap(cut);
  for (const lines of wraps(W, 9)) for (const [sx, sy] of [[1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [3, 4], [4, 5], [4, 6], [5, 7]]) {
    const gap = Math.max(1, sy), w = Math.max(...lines.map(width)) * sx, h = lines.length * 7 * sy + (lines.length - 1) * gap;
    if (w > cols - 2 || h > rows - (rows > 40 ? 18 : 12)) continue;
    const score = sx * sy * (1 - .06 * lines.length); if (!best || score > best.score) best = { lines, sx, sy, gap, w, h, score };
  }
  return best ?? { lines: W.slice(0, Math.max(1, Math.floor(rows / 8))), sx: 1, sy: 1, gap: 1, w: cols - 2, h: Math.min(W.length * 8 - 1, rows - 2), score: 0 };
}
/** Scales a glyph up with rounded corners and joined diagonals. */
export function big(ch, sx, sy) {
  const s = F[ch], h = 7, w = s[0].length, at = (y, x) => s[y]?.[x] ? 1 : 0, out = [];
  for (let j = 0; j < h * sy; j++) { out.push([]); for (let i = 0; i < w * sx; i++) {
    const x = (i + .5) / sx - .5, y = (j + .5) / sy - .5, x0 = Math.floor(x), y0 = Math.floor(y), u = x - x0, v = y - y0;
    out[j].push(at(y0, x0) * (1 - u) * (1 - v) + at(y0, x0 + 1) * u * (1 - v) + at(y0 + 1, x0) * (1 - u) * v + at(y0 + 1, x0 + 1) * u * v > .44);
  } } return out;
}

const SALT = 'b'; // chosen because the opening pair of messages looks good in it
// Border motifs. Each returns { w, rows: boolean[][] }, symmetric left to right.
const mot = s => { const r = s.split('/').map(x => [...x].map(c => c === '#')); return { w: r[0].length, rows: r }; };
const CLASSICS = [
  mot('..#../.###./##.##/#...#'.replace(/.(?=\/|$)/g, '')), mot('...#..../..###.../.##.##../##...##./.##.##../..###.../...#....'),
  mot('.....#....../....###...../.#..###..#../.##.###.##../.###.#.###../..###.###.../#####.#####./..###.###.../.###.#.###../.##.###.##../.#..###..#../....###...../.....#......'),
  mot('...#..../...#..../..###.../..###.../.#####../.#####../#######./...#....'), mot('.##.##../#######./#######./.#####../..###.../...#....'), mot('##..##../..##..##/##..##..'), mot('#...../##...#/.##.##/..###./...#..'),
];
function invented(r) { // a random tile folded down the middle and across the waist always looks intended
  const half = 3 + Math.floor(r() * 4), w = half * 2, h = 5 + 2 * Math.floor(r() * 3), mid = h >> 1, q = [], square = r() < .3, first = r() < .5, thick = r() < .5 ? 1 : 2, rings = Array.from({ length: half * 2 + 1 }, (_, i) => i > half ? r() < .5 : (Math.floor(i / thick) % 2 === 0) === first);
  for (let i = half + 2; i < rings.length; i++) rings[i] = rings[half + 1];
  for (let y = 0; y <= mid; y++) { q.push([]); for (let x = 0; x <= half; x++) { const d = square ? Math.max(half - x, (mid - y) * half / mid) : half - x + (mid - y) * half / mid; q[y].push(rings[Math.min(rings.length - 1, Math.round(d))]); } }
  if (q.flat().every(v => v === q[0][0])) q[mid][half] = !q[mid][half];
  const rows = []; for (let y = 0; y < h; y++) { const a = q[y <= mid ? y : h - 1 - y]; rows.push(Array.from({ length: w }, (_, x) => a[Math.abs(x - half)])); }
  return { w, rows };
}
/** A stack of bands exactly `n` rows tall, from the text outwards. Each row: { on(c), a, b }. */
function border(r, n) {
  const out = [], solid = a => ({ m: null, a, b: a }), acc = [2, 3, 4]; let guard = 0, last = 0;
  const pick = () => { let c; do c = acc[Math.floor(r() * 3)]; while (c === last); return last = c; };
  while (out.length < n && guard++ < 40) {
    const left = n - out.length;
    if (left < 5) { const a = pick(); while (out.length < n) out.push(solid(out.length % 2 ? a : 0)); break; }
    const fits = CLASSICS.filter(m => m.rows.length + 2 <= left), m = r() < .6 && fits.length ? fits[Math.floor(r() * fits.length)] : invented(r);
    if (m.rows.length + 2 > left) continue;
    const ground = r() < .5 ? pick() : 0, ink = r() < .35 ? 1 : pick();
    out.push(solid(ground || ink)); m.rows.forEach((row, y) => out.push({ m, y, a: ground, b: ink })); out.push(solid(ground || ink));
    if (out.length + 2 < n) { out.push(solid(0)); if (r() < .6 && out.length + 3 < n) { const d = pick(); out.push({ m: { w: 2, rows: [[true, false]] }, y: 0, a: 0, b: d }); out.push(solid(0)); } }
  }
  return out.slice(0, n);
}
export function chart(text, cols, rows) {
  const out = new Uint8Array(cols * rows), r = rng(hash(SALT + text)), L = layout(text, cols, rows - 2);
  const h = L ? L.h + 4 : Math.min(9, rows >> 2), low = Math.floor((rows - h) / 2), high = low + h, mid = Math.floor(cols / 2);
  const paint = (row, y) => { for (let c = 0; c < cols; c++) { const m = row.m; out[y * cols + c] = m ? (m.rows[row.y][(((c - mid) + (m.w >> 1)) % m.w + m.w) % m.w] ? row.b : row.a) : row.a; } };
  // One border, reflected about the words. When the space is uneven the spare row goes at the hem.
  const B = border(r, Math.max(low, rows - high)); for (let i = 0; i < low; i++) paint(B[i], low - 1 - i); for (let i = 0; i < rows - high; i++) paint(B[i], high + i);
  // Lice: the single stitches scattered over a Setesdal jumper. Kept clear of the letters.
  const step = 6 + 2 * Math.floor(r() * 2), near = new Set(), put = [];
  if (L) L.lines.forEach((line, k) => {
    const w = width(line) * L.sx; let x = Math.floor((cols - w) / 2); const top = high - 3 - k * (7 * L.sy + L.gap);
    for (const ch of line) { const G = big(ch, L.sx, L.sy); G.forEach((row, j) => row.forEach((on, i) => { if (on) put.push([top - j, x + i]); })); x += (F[ch][0].length + 1) * L.sx; }
  });
  for (const [y, x] of put) for (let a = -2; a <= 2; a++) for (let b = -3; b <= 3; b++) near.add((y + a) * cols + x + b);
  for (let y = low + 1; y < high - 1; y++) if ((y - low) % 3 === 1) for (let c = 0; c < cols; c++) if (((c - mid + ((y - low) % 6 === 1 ? 0 : step / 2)) % step + step) % step === 0 && !near.has(y * cols + c)) out[y * cols + c] = 1;
  for (const [y, x] of put) if (y >= 0 && y < rows && x >= 0 && x < cols) out[y * cols + x] = 1;
  return out;
}
/** The lowest row where two charts differ: how far down the needles have to rip before they can start again. */
export function firstDifference(a, b, cols) { if (a.length !== b.length) return 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return Math.floor(i / cols); return a.length / cols; }
