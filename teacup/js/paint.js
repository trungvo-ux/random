// The china painter. Brush strokes on canvas, fired into textures.
export const INK = { viridian: '#00604f', poppy: '#ea3420', pink: '#ff8db4', yellow: '#ffc40c', white: '#fffaf3', plum: '#3b0f38' };
const cv = (w, h) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
// a loaded brush: swells, tapers, pools a little darker at one edge
function brush(c, pts, w, col, { taper = [0, 0], pool = 0.16 } = {}) {
  const n = pts.length, L = [], R = [], ph = rnd() * 9;
  for (let i = 0; i < n; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = i / (n - 1);
    const s = Math.min(1, taper[0] ? t / taper[0] : 1) ** 0.6 * Math.min(1, taper[1] ? (1 - t) / taper[1] : 1) ** 0.7, q = w / 2 * s * (1 + 0.07 * Math.sin(t * 9 + ph) + 0.03 * Math.sin(t * 31 + ph)), nx = -(b[1] - a[1]) / d, ny = (b[0] - a[0]) / d;
    L.push([pts[i][0] + nx * q, pts[i][1] + ny * q]); R.push([pts[i][0] - nx * q, pts[i][1] - ny * q]); }
  c.fillStyle = col; c.beginPath(); L.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); R.reverse().forEach(p => c.lineTo(...p)); c.closePath(); c.fill();
  c.save(); c.clip(); c.globalAlpha = pool; c.strokeStyle = '#000'; c.lineWidth = w * 0.3; c.beginPath(); L.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.stroke(); c.globalAlpha = pool * 0.9; c.strokeStyle = '#fff'; c.lineWidth = w * 0.16; c.beginPath(); R.forEach((p, i) => c[i ? 'lineTo' : 'moveTo'](...p)); c.stroke(); c.restore();
}
const along = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const dot = (c, x, y, r, col) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r * (1 + 0.1 * rnd()), r, rnd() * 3, 0, 7); c.fill(); };

export function outer() { // cup outside: u around, v from rim (0) down
  const W = 4096, H = 1024, k = cv(W, H), c = k.getContext('2d'); c.fillStyle = INK.white; c.fillRect(0, 0, W, H);
  brush(c, along(80, t => [t * W, 150]), 34, INK.poppy);
  const n = 12, s = W / n; for (let i = -1; i <= n; i++) { const x = i * s; // rolling breakers
    brush(c, along(40, t => { const a = Math.PI * (1.02 - 2.5 * t), r = s * 0.27 * (1 - t * 0.66); return [x + s * 0.55 + r * Math.cos(a) * 1.1 - t * 14, 520 - r * Math.sin(a)]; }), 46, INK.viridian, { taper: [0, 0.5] });
    brush(c, along(30, t => [x + s * (0.2 - 0.62 * t), 520 + 190 * Math.pow(t, 1.4)]), 46, INK.viridian, { taper: [0, 0.4] });
    if (i % 2) dot(c, x + s * 0.55, 330, 34, INK.yellow); else for (let q = 0; q < 3; q++) brush(c, along(8, t => [x + s * (0.4 + q * 0.13) - t * 16, 270 + t * 70]), 13, INK.poppy, { taper: [0.3, 0.5] }); }
  brush(c, along(80, t => [t * W, 800]), 70, INK.viridian); brush(c, along(80, t => [t * W, 880]), 18, INK.poppy);
  return k;
}
export function inner() { // the wall above the tea: a sea that gets worse as you go round, calm to twelve
  const W = 4096, H = 512, k = cv(W, H), c = k.getContext('2d'); c.fillStyle = INK.white; c.fillRect(0, 0, W, H); // v: 0 rim, 1 is y=0.5
  brush(c, along(90, t => [t * W, 26]), 34, INK.viridian);
  const N = 13; for (let i = 0; i < N; i++) { const s = W / N, x = i * s, f = i / 12, am = 4 + 74 * f, y0 = 175;
    if (f < 0.42) brush(c, along(30, t => [x + 26 + t * (s - 52), y0 - am * Math.sin(t * Math.PI * 4)]), 17 + 16 * f, INK.viridian, { taper: [0.15, 0.15] });
    else { const m = 1; for (let q = 0; q < m; q++) { const w = s * 0.86; brush(c, along(40, t => { const a = Math.PI * (1.05 - 2.35 * t), r = am * 1.05 * (1 - 0.62 * t); return [x + w * 0.62 + r * Math.cos(a), y0 - r * Math.sin(a)]; }), 20 + 14 * f, INK.viridian, { taper: [0, 0.5] }); brush(c, along(20, t => [x + w * 0.62 - am * 1.05 - t * (w * 0.5 - am * 0.3), y0 + t * 34]), 20 + 14 * f, INK.viridian, { taper: [0, 0.6] }); } }
    if (f > 0.6) for (let q = 0; q < 3; q++) dot(c, x + s * 0.55 + (q - 1) * 34, y0 - am - 22 - 12 * (q === 1), 7 + 4 * f, INK.poppy); }
  return k;
}
export function rose() { // bottom of the cup, seen when the tea allows: a compass
  const S = 1024, k = cv(S, S), c = k.getContext('2d'); c.translate(S / 2, S / 2);
  const star = (n, r, w, a0, A, B) => { for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * 2 * Math.PI + a0); c.fillStyle = A; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, -w); c.lineTo(0, -r); c.fill(); c.fillStyle = B; c.beginPath(); c.moveTo(0, 0); c.lineTo(-w, -w); c.lineTo(0, -r); c.fill(); c.restore(); } };
  brush(c, along(80, t => [330 * Math.cos(t * 6.2832), 330 * Math.sin(t * 6.2832)]), 20, INK.viridian); for (let i = 0; i < 32; i++) { const a = i / 32 * 6.2832; dot(c, 382 * Math.cos(a), 382 * Math.sin(a), i % 4 ? 6 : 13, i % 4 ? INK.viridian : INK.poppy); }
  star(4, 250, 52, Math.PI / 4, INK.viridian, '#5fb39b'); star(4, 330, 66, 0, INK.poppy, '#ff9a86'); dot(c, 0, 0, 30, INK.yellow); return k;
}
export function saucer() { // top down: eight gusts chasing each other round a viridian glaze
  const S = 2048, k = cv(S, S), c = k.getContext('2d'), u = S / 2 / 1.76; c.fillStyle = INK.viridian; c.fillRect(0, 0, S, S); c.translate(S / 2, S / 2);
  const ring = (r, w, col) => brush(c, along(160, t => [r * u * Math.cos(t * 6.2832), r * u * Math.sin(t * 6.2832)]), w * u, col);
  ring(1.69, 0.075, INK.poppy); ring(1.6, 0.018, INK.white); ring(0.86, 0.02, INK.white);
  // each gust is one long comma that curls over at the front, with a second riding inside it
  const n = 8, gust = (r0, len, R, w, col, turn) => { const pts = []; for (let i = 0; i <= 30; i++) { const t = i / 30, a = -len * (1 - t); pts.push([r0 * Math.cos(a) * u, r0 * Math.sin(a) * u]); } // straight run, then a spiral inwards
    for (let i = 1; i <= 44; i++) { const t = i / 44, q = R * (1 - 0.72 * t), th = t * turn, cx = r0 - R; pts.push([(cx + q * Math.cos(th)) * u, q * Math.sin(th) * u]); } brush(c, pts, w * u, col, { taper: [0.45, 0.12] }); };
  for (let i = 0; i < n; i++) { c.save(); c.rotate(i / n * 6.2832); gust(1.50, 0.62, 0.19, 0.085, INK.white, 5.2); gust(1.36, 0.50, 0.0, 0.05, INK.pink, 0.01); c.restore(); }
  for (let i = 0; i < n; i++) { const a = (i + 0.78) / n * 6.2832; dot(c, 1.17 * u * Math.cos(a), 1.17 * u * Math.sin(a), 0.055 * u, INK.yellow); for (const d of [-0.11, 0.11]) dot(c, 1.06 * u * Math.cos(a + d), 1.06 * u * Math.sin(a + d), 0.022 * u, INK.pink); }
  return k;
}
export function noise(n = 256) { // tiling fbm: soft clouds in r, finer in g, billows in b, grain in a
  const out = new Uint8Array(n * n * 4), lat = {}; const L = (p, s) => lat[p + '_' + s] ??= Float32Array.from({ length: p * p }, rnd);
  const N = (x, y, p, s) => { const l = L(p, s), i = Math.floor(x * p), j = Math.floor(y * p), f = x * p - i, g = y * p - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), q = (I, J) => l[((J % p) + p) % p * p + ((I % p) + p) % p]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = i / n, y = j / n; let a = 0, b = 0, c = 0; for (let o = 0; o < 5; o++) { const w = 0.5 ** (o + 1); a += w * N(x, y, 4 << o, o); b += w * N(x, y, 8 << Math.min(o, 4), 9 + o); c += w * Math.abs(N(x, y, 4 << o, 20 + o) * 2 - 1); } const k = (j * n + i) * 4; out[k] = 255 * a; out[k + 1] = 255 * b; out[k + 2] = 255 * Math.min(1, c * 1.6); out[k + 3] = 255 * rnd(); }
  return out;
}
