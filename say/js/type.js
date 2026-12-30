// Letterforms: outlines in the unit square of their own ink, hulls to collide with, and optical spacing.
import { GLYPHS } from './glyphs.js';
export const CAP = 770;
const cache = new Map();
const PROFILE = 14;

export function glyph(ch) {
  let c = GLYPHS[ch] ? ch : GLYPHS[ch.toUpperCase()] ? ch.toUpperCase() : null;
  if (!c) { const plain = ch.normalize('NFD')[0]; c = GLYPHS[plain] ? plain : '?'; }
  if (cache.has(c)) return cache.get(c);
  const [adv, d] = GLYPHS[c], cmds = [], flat = [];
  let cx = 0, cy = 0;
  for (const m of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const n = m[2] ? m[2].trim().split(' ').map(Number) : [];
    cmds.push({ t: m[1], n });
    if (m[1] === 'Q') for (let i = 1; i <= 4; i++) { const t = i / 4, s = 1 - t; flat.push([s * s * cx + 2 * s * t * n[0] + t * t * n[2], s * s * cy + 2 * s * t * n[1] + t * t * n[3]]); }
    else if (n.length) flat.push(n.slice(-2));
    if (n.length) [cx, cy] = n.slice(-2);
  }
  const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const U = x => (x - x0) / (x1 - x0), V = y => (y1 - y) / (y1 - y0);
  for (const s of cmds) for (let i = 0; i < s.n.length; i += 2) { s.n[i] = U(s.n[i]); s.n[i + 1] = V(s.n[i + 1]); }
  const left = [], right = []; // side profiles, for spacing by eye rather than by box
  for (let i = 0; i < PROFILE; i++) {
    const a = (i / PROFILE) * CAP, b = ((i + 1) / PROFILE) * CAP; let l = 1e4, r = -1e4;
    for (let j = 0; j < flat.length; j++) {
      const p = flat[j], q = flat[(j + 1) % flat.length];
      for (let k = 0; k <= 6; k++) { const y = p[1] + (q[1] - p[1]) * k / 6, x = p[0] + (q[0] - p[0]) * k / 6; if (y >= a - 8 && y <= b + 8) { l = Math.min(l, x); r = Math.max(r, x); } }
    }
    left.push(l); right.push(r);
  }
  // the same outline with long edges cut up, for letters that bend
  const fine = []; let px = 0, py = 0, mx = 0, my = 0; const line = (x, y) => { const n = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / .16)); for (let i = 1; i <= n; i++) fine.push({ t: 'L', n: [px + (x - px) * i / n, py + (y - py) * i / n] }); px = x; py = y; };
  for (const s of cmds) { if (s.t === 'M') { fine.push(s); [px, py] = [mx, my] = s.n; } else if (s.t === 'L') line(...s.n); else if (s.t === 'Z') { if (Math.hypot(px - mx, py - my) > .01) line(mx, my); fine.push(s); } else { fine.push(s); [px, py] = s.n.slice(-2); } }
  const g = { ch: c, fine, adv, x0, x1, y0, y1, w: x1 - x0, h: y1 - y0, cmds, hull: simplify(hullOf(flat.map(p => [U(p[0]), V(p[1])])), 8), left, right };
  cache.set(c, g); return g;
}

function hullOf(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = ps => { const h = []; for (const p of ps) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 1e-9) h.pop(); h.push(p); } h.pop(); return h; };
  return half(pts).concat(half(pts.reverse()));
}
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function simplify(h, n) { // drop the corner that costs least area until n are left
  h = h.slice();
  while (h.length > n) {
    let best = 0, area = Infinity;
    for (let i = 0; i < h.length; i++) { const a = Math.abs(cross(h[(i + h.length - 1) % h.length], h[i], h[(i + 1) % h.length])); if (a < area) { area = a; best = i; } }
    h.splice(best, 1);
  }
  return h;
}

// Space between two letters so the narrowest gap looks the same everywhere: LA, TY and AV tuck in.
export function pairGap(a, b, want = 44) {
  let tight = 1e4, sum = 0, n = 0;
  for (let i = 0; i < PROFILE; i++) { const g = (a.adv - a.right[i]) + b.left[i]; if (g < 5000) { tight = Math.min(tight, g); sum += Math.min(g, 260); n++; } }
  if (!n) return 0;
  return Math.max(-190, Math.min(30, (want - tight) * .75 + (want + 34 - sum / n) * .25));
}

// Set a line of type. Returns letters with centres and sizes in em/1000, origin at left end of the baseline.
export function setLine(text) {
  let x = 0, prev = null; const out = [];
  for (const ch of text) {
    if (ch === ' ') { x += 260; prev = null; continue; }
    const g = glyph(ch); if (prev) x += pairGap(prev, g);
    out.push({ ch, g, x: x + g.x0 + g.w / 2, y: -(g.y0 + g.h / 2), w: g.w, h: g.h });
    x += g.adv; prev = g;
  }
  return { letters: out, width: x };
}

// A phrase becomes one block of type: modifiers sit on top of the noun in small lines, justified to it.
export function setLockup(mods, main) {
  const base = setLine(main), out = base.letters.map(l => ({ ...l, s: 1, main: true }));
  const L = out.length ? out[0].x - out[0].w / 2 : 0, R = out.length ? out.at(-1).x + out.at(-1).w / 2 : 0;
  let top = Math.min(...out.map(l => l.y - l.h / 2)), W = Math.max(R - L, 300);
  for (const m of mods.slice().reverse()) {
    const line = setLine(m.toUpperCase()); if (!line.letters.length) continue;
    const a = line.letters[0].x - line.letters[0].w / 2, b = line.letters.at(-1).x + line.letters.at(-1).w / 2;
    const s = Math.min(.5, W / (b - a)); const y = top - 52;
    for (const l of line.letters) out.push({ ...l, s, x: L + (l.x - a) * s, y: y + l.y * s, w: l.w * s, h: l.h * s, main: false });
    top = y - CAP * s;
  }
  return { letters: out, left: L, right: R, top, width: W };
}
