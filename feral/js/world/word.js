// A stroke font and a rasteriser. Each texel of the word texture stores how deep it sits inside a stroke (R) and when the
// pen reaches it (G), so the shader can grow the word along its strokes without redrawing anything.
export const WORD_W = 480, WORD_H = 288, WORD_SX = 19, WORD_SZ = 11.4, WORD_Z = .2; // texels, and world size and centre
const FORESHORTEN = .55; // the camera pitch flattens the ground by about this much, so letters are laid out taller on the land

const arc = (cx, cy, rx, ry, a, b) => { const n = Math.ceil(Math.abs(b - a) / 12), out = []; for (let i = 0; i <= n; i++) { const t = (a + (b - a) * i / n) * Math.PI / 180; out.push(cx + rx * Math.cos(t), cy + ry * Math.sin(t)); } return out; };
const turn = pts => pts.map(v => 1 - v);
const six = [.8, 0, .42, .16, .12, .4, ...arc(.5, .68, .5, .32, -180, 180)];
const P = [0, 1, 0, 0, .5, 0, ...arc(.5, .28, .5, .28, -90, 90), 0, .56];
// glyph: [width, ...strokes], each stroke a flat x,y list in a unit box, y down
export const GLYPHS = {
  A: [1.1, [0, 1, .5, 0, 1, 1], [.2, .66, .8, .66]], B: [.9, [0, 1, 0, 0, ...arc(.5, .24, .44, .24, -90, 90), 0, .48], [.5, .48, ...arc(.5, .74, .5, .26, -90, 90), 0, 1]],
  C: [1, arc(.52, .5, .52, .5, -45, -315)], D: [1, [0, 1, 0, 0, .4, 0, ...arc(.4, .5, .6, .5, -90, 90), 0, 1]], E: [.8, [1, 0, 0, 0, 0, 1, 1, 1], [0, .5, .85, .5]],
  F: [.8, [1, 0, 0, 0, 0, 1], [0, .5, .85, .5]], G: [1.05, [...arc(.5, .5, .5, .5, -45, -360), .58, .52]], H: [.95, [0, 0, 0, 1], [0, .5, 1, .5], [1, 0, 1, 1]], I: [0, [.5, 0, .5, 1]],
  J: [.7, [1, 0, 1, .7, ...arc(.5, .7, .5, .3, 0, 170)]], K: [.95, [0, 0, 0, 1], [1, 0, 0, .6], [.36, .4, 1, 1]], L: [.75, [0, 0, 0, 1, 1, 1]], M: [1.25, [0, 1, 0, 0, .5, .65, 1, 0, 1, 1]], N: [1, [0, 1, 0, 0, 1, 1, 1, 0]],
  O: [1.1, arc(.5, .5, .5, .5, -90, -450)], P: [.9, P], Q: [1.1, arc(.5, .5, .5, .5, -90, -450), [.6, .68, 1.02, 1.05]], R: [.9, P, [.45, .56, 1, 1]],
  S: [.9, [...arc(.5, .25, .46, .25, -25, -270), ...arc(.5, .75, .5, .25, -90, 155)]], T: [1, [0, 0, 1, 0], [.5, 0, .5, 1]], U: [1, [0, 0, 0, .58, ...arc(.5, .58, .5, .42, 180, 0), 1, 0]], V: [1.05, [0, 0, .5, 1, 1, 0]],
  W: [1.45, [0, 0, .25, 1, .5, .3, .75, 1, 1, 0]], X: [1, [0, 0, 1, 1], [1, 0, 0, 1]], Y: [1, [0, 0, .5, .5, 1, 0], [.5, .5, .5, 1]], Z: [.95, [0, 0, 1, 0, 0, 1, 1, 1]],
  0: [.85, arc(.5, .5, .5, .5, -90, -450)], 1: [.4, [0, .2, 1, 0, 1, 1]], 2: [.85, [...arc(.5, .28, .48, .28, -165, 40), 0, 1, 1, 1]], 3: [.85, arc(.47, .25, .44, .25, -150, 90), arc(.47, .75, .53, .25, -90, 150)],
  4: [.95, [.75, 1, .75, 0, 0, .7, 1.05, .7]], 5: [.85, [.92, 0, .14, 0, .06, .44, ...arc(.47, .68, .53, .32, -125, 150)]], 6: [.85, six], 7: [.85, [0, 0, 1, 0, .35, 1]],
  8: [.85, arc(.5, .24, .42, .24, 90, 450), arc(.5, .74, .5, .26, -90, 270)], 9: [.85, turn(six)], ' ': [.45],
};
export const clean = s => String(s ?? '').toUpperCase().replace(/[^A-Z0-9 ]/g, '').slice(0, 10).trimEnd();

// → { sdf: Uint8Array (R, G pairs), ends: per-character arrival at which that character is complete, flowers: [x, z, arrival, …], n }
export function rasterWord(word, maxWidth = 16.2, rand = Math.random) {
  const out = new Uint8Array(WORD_W * WORD_H * 2), ends = [], flowers = [], W = .72, GAP = .52;
  if (!word.trim()) return { sdf: out, ends, flowers, scale: 1, n: 0 };
  const chars = [...word], total = chars.reduce((s, c) => s + GLYPHS[c][0] * W, 0) + GAP * (chars.length - 1);
  const sx = Math.min(3.9, maxWidth / Math.max(total, .01)), sy = Math.min(3.9, sx * 1.95); // seen size of one letter height; long words get taller letters
  const hw = Math.max(maxWidth < 12 ? .13 : .19, Math.min(.4, sx * .125)), kx = WORD_W / WORD_SX, kz = WORD_H / WORD_SZ;
  const strokes = []; let x = -total * sx / 2, len = 0;
  for (const c of chars) {
    const [w, ...ss] = GLYPHS[c];
    for (const s of ss) {
      const pts = []; for (let i = 0; i < s.length; i += 2) pts.push(x + (w ? s[i] * w * W : 0) * sx, (s[i + 1] - .5) * sy);
      const start = len; for (let i = 2; i < pts.length; i += 2) len += Math.hypot(pts[i] - pts[i - 2], pts[i + 1] - pts[i - 1]);
      strokes.push({ pts, start }); len += .5;
    }
    ends.push(len); x += (w * W + GAP) * sx;
  }
  const best = new Float32Array(WORD_W * WORD_H).fill(1e9), reach = hw * 2;
  for (const { pts, start } of strokes) { let at = start;
    for (let i = 2; i < pts.length; i += 2) {
      const ax = pts[i - 2], ay = pts[i - 1], bx = pts[i], by = pts[i + 1], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy) || 1e-6;
      const c0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach + WORD_SX / 2) * kx)), c1 = Math.min(WORD_W - 1, Math.ceil((Math.max(ax, bx) + reach + WORD_SX / 2) * kx));
      const r0 = Math.max(0, Math.floor(((Math.min(ay, by) - reach) / FORESHORTEN + WORD_SZ / 2) * kz)), r1 = Math.min(WORD_H - 1, Math.ceil(((Math.max(ay, by) + reach) / FORESHORTEN + WORD_SZ / 2) * kz));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const px = (c + .5) / kx - WORD_SX / 2, py = ((r + .5) / kz - WORD_SZ / 2) * FORESHORTEN, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (L * L))), d = Math.hypot(px - ax - dx * t, py - ay - dy * t), k = r * WORD_W + c;
        if (d < best[k] && d < reach) { best[k] = d; out[k * 2] = (1 - d / reach) * 255; out[k * 2 + 1] = (at + L * t) / len * 255; }
      }
      at += L;
    }
  }
  const step = .11 + hw * .18, stepZ = step / FORESHORTEN * .82;
  for (let z = -WORD_SZ / 2, row = 0; z < WORD_SZ / 2; z += stepZ, row++) for (let q = -WORD_SX / 2 + (row % 2) * step / 2; q < WORD_SX / 2; q += step) {
    const px = q + (rand() - .5) * step * .7, pz = z + (rand() - .5) * stepZ * .7, k = Math.min(WORD_H - 1, Math.max(0, ((pz + WORD_SZ / 2) * kz) | 0)) * WORD_W + Math.min(WORD_W - 1, Math.max(0, ((px + WORD_SX / 2) * kx) | 0));
    if (out[k * 2] > 140) flowers.push(px, pz + WORD_Z, out[k * 2 + 1] / 255);
  }
  return { sdf: out, scale: Math.min(1.1, .3 + hw * 1.9), ends: ends.map(e => e / len), flowers, n: chars.length };
}
