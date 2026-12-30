// Reading the leaves. The stirring is logged, boiled down to a signature, and the signature grows the figure.
import { clamp } from './weather.js';

export const newLog = () => ({ net: 0, gross: 0, path: 0, turns: 0, flips: 0, sign: 0, run: 0, rSum: 0, rK: 0, peak: 0, storm: 0, strokes: 0, sx: 0, sy: 0 });
// one spoon movement, positions in cup radii
export function logStir(l, x0, y0, x1, y1, dt) {
  const d = Math.hypot(x1 - x0, y1 - y0); if (d < 1e-5) return l;
  const r = Math.hypot(x1, y1); l.path += d; l.rSum += r * d; l.rK += d; l.peak = Math.max(l.peak, d / dt);
  l.sx += Math.abs(x1 - x0); l.sy += Math.abs(y1 - y0);
  if (r > 0.08 && Math.hypot(x0, y0) > 0.08) {
    let a = Math.atan2(y1, x1) - Math.atan2(y0, x0); if (a > Math.PI) a -= 2 * Math.PI; if (a < -Math.PI) a += 2 * Math.PI;
    const t = a / (2 * Math.PI); l.net += t; l.gross += Math.abs(t);
    const s = Math.sign(a); if (s === l.sign || !l.sign) { l.run += Math.abs(t); l.sign = s; } else { l.back = (l.back || 0) + Math.abs(t); if (l.back > 0.18) { l.flips++; l.sign = s; l.run = l.back; l.back = 0; } }
    if (s === l.sign) l.back = 0;
  }
  return l;
}
export function signature(l) {
  return { turns: Math.abs(l.net), hand: Math.sign(l.net) || 1, round: l.path > 0.2 ? clamp(l.gross * 2 * Math.PI * Math.max(0.15, l.rSum / (l.rK || 1)) / l.path) * Math.sqrt(Math.abs(l.net) / (l.gross || 1)) : 0,
    flips: l.flips, reach: l.rK ? l.rSum / l.rK : 0, storm: l.storm, path: l.path, lean: l.sx + l.sy > 0 ? l.sx / (l.sx + l.sy) : 0.5 };
}
const nth = n => ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][n] ?? 'many';

// Which figure. Every branch is a way of stirring, not a dice roll.
export function read(s) {
  if (s.path < 0.6) return { figure: 'heap', name: 'A heap', n: 0, fortune: 'You did not stir. The sugar, the sea and at least one email are all still at the bottom.' };
  if (s.storm > 0.8 && s.round > 0.5) return { figure: 'eye', name: 'The eye', n: clamp(Math.round(s.turns), 1, 7), fortune: 'You will be very calm this week, and everyone around you will wonder why it is windy.' };
  if (s.flips >= 3 && s.lean > 0.22 && s.lean < 0.78) { const n = clamp(s.flips, 3, 8); return { figure: 'star', name: `A star, ${nth(n)} points`, n, fortune: `You changed your mind ${nth(clamp(s.flips, 3, 12))} times. The ${nth(n - 1 > 2 ? 2 : 1) === 'two' ? 'second' : 'first'} idea was the good one.` }; }
  if (s.round > 0.5 && s.turns >= 2) { const n = clamp(Math.round(s.turns), 2, 6); return { figure: 'spiral', name: `A spiral, ${s.hand > 0 ? 'clockwise' : 'anticlockwise'}`, n, fortune: s.hand > 0 ? 'Something you put off will come round again. Offer it a biscuit.' : 'You will undo a thing neatly, and nobody will notice, which is the point.' }; }
  if (s.round > 0.5 && s.reach > 0.55) return { figure: 'ring', name: 'A ring, not closed', n: 1, fortune: 'Nearly. A conversation wants one more minute than you gave it.' };
  if (s.round > 0.5) return { figure: 'anchor', name: 'An anchor', n: 1, fortune: 'Small careful circles. You will be asked to hold something, possibly a ladder.' };
  if (s.lean > 0.6) return { figure: 'waves', name: 'Three waves', n: 3, fortune: 'Side to side. A journey, or a door that says pull.' };
  if (s.lean < 0.4) return { figure: 'fish', name: 'A fish', n: 1, fortune: 'Straight up and down. Money is coming, in an unhelpful currency.' };
  return { figure: 'bird', name: 'A bird', n: 1, fortune: 'You stirred like someone being watched. News arrives, badly folded.' };
}

// Points of a figure in the unit disc, k of n. Turns, handedness and point counts come straight from the reading.
export function figurePoint(r, s, u, j1, j2) {
  const T = Math.PI * 2, h = s.hand || 1; let x = 0, y = 0, w = 0.03;
  const seg = pts => { let L = 0; const d = pts.slice(1).map((p, i) => { const q = pts[i]; const e = p === null || q === null ? 0 : Math.hypot(p[0] - q[0], p[1] - q[1]); L += e; return e; }); let t = u * L; for (let i = 0; i < d.length; i++) { if (t <= d[i] && d[i] > 0) { const f = t / d[i], a = pts[i], b = pts[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]; } t -= d[i]; } return pts.find(Boolean); };
  const arc = (cx, cy, rr, a0, a1, k = 14) => Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)]; });
  switch (r.figure) {
    case 'heap': { const q = Math.sqrt(u) * 0.34, a = j1 * T; x = q * Math.cos(a) * 1.25 + 0.06; y = q * Math.sin(a) * 0.9; w = 0.05; break; }
    case 'eye': { if (u < 0.45) { const a = u / 0.45 * T; x = 0.24 * Math.cos(a); y = 0.24 * Math.sin(a); w = 0.035; } else { const v = (u - 0.45) / 0.55, arm = Math.floor(v * 3), t = v * 3 - arm; const q = 0.3 + 0.48 * t, a = arm / 3 * T + h * t * (1.2 + r.n * 0.22); x = q * Math.cos(a); y = q * Math.sin(a); w = 0.05 * (1 - t * 0.6); } break; }
    case 'star': { const v = u * r.n, i = Math.floor(v), t = Math.abs((v - i) * 2 - 1), a = (i + (v - i)) / r.n * T - Math.PI / 2 - Math.PI / r.n, q = 0.2 + 0.52 * (1 - t); x = q * Math.cos(a); y = q * Math.sin(a); break; }
    case 'spiral': { const t = Math.sqrt(u), a = h * t * T * Math.min(3.4, r.n * 0.62 + 0.4), q = 0.05 + 0.68 * t; x = q * Math.cos(a); y = q * Math.sin(a); break; }
    case 'ring': { const a = 0.45 + u * (T - 0.9); x = 0.58 * Math.cos(a); y = 0.58 * Math.sin(a); w = 0.04; break; }
    case 'anchor': [x, y] = seg([...arc(0, -0.5, 0.11, Math.PI / 2, Math.PI / 2 + T), [0, 0.52], null, [-0.24, -0.26], [0.24, -0.26], null, ...arc(0, 0.08, 0.46, 0.25, Math.PI - 0.25)]); break;
    case 'waves': { const v = u * 3, i = Math.min(2, Math.floor(v)), t = v - i; x = (t * 2 - 1) * 0.6; y = (i - 1) * 0.32 + 0.09 * Math.sin(t * T * 2); break; }
    case 'fish': [x, y] = seg([...Array.from({ length: 15 }, (_, i) => [-0.6 + i / 14 * 0.9, -0.24 * Math.sin(i / 14 * Math.PI)]), [0.58, 0.24], [0.5, 0], [0.58, -0.24], [0.3, 0], ...Array.from({ length: 15 }, (_, i) => [0.3 - i / 14 * 0.9, 0.24 * Math.sin(i / 14 * Math.PI)])]); break;
    default: [x, y] = seg([[-0.66, -0.2], [-0.42, -0.34], [-0.18, -0.2], [0, 0.08], [0.18, -0.2], [0.42, -0.34], [0.66, -0.2], null, [0, 0.08], [0.02, 0.3], [-0.12, 0.46], null, [0.02, 0.3], [0.16, 0.44]]);
  }
  const a = j1 * T, q = w * Math.sqrt(j2); return [x + q * Math.cos(a), y + q * Math.sin(a)];
}
