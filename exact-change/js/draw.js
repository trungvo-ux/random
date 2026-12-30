// Small drawing kit. g is always a 2D context.
export const TAU = Math.PI * 2;
export const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => clamp((v - a) / (b - a));
export const smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
export const outBack = t => { t = clamp(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };
export const outBounce = t => { t = clamp(t); if (t < .36) return 7.6 * t * t; if (t < .73) return 7.6 * (t -= .545) * t + .75; if (t < .91) return 7.6 * (t -= .818) * t + .94; return 7.6 * (t -= .955) * t + .985; };
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
export const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(lerp(v, B[i], clamp(t))).toString(16).padStart(2, '0')).join(''); };
export const alpha = (c, a) => { const [r, g, b] = hex(c); return `rgba(${r},${g},${b},${clamp(a)})`; };
export const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
export const spring = (x = 0, k = 200, c = 18) => ({ x, v: 0, to: x, k, c, step(dt) { const n = Math.ceil(dt / 0.008); for (let i = 0; i < n; i++) { this.v += (this.k * (this.to - this.x) - this.c * this.v) * dt / n; this.x += this.v * dt / n; } return this.x; } });
export function rr(g, x, y, w, h, r, fill) { g.beginPath(); g.roundRect(x, y, Math.max(0, w), Math.max(0, h), r); if (fill) { g.fillStyle = fill; g.fill(); } }
export function rect(g, x, y, w, h, fill) { g.fillStyle = fill; g.fillRect(x, y, w, h); }
export function circ(g, x, y, r, fill) { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } }
export function ell(g, x, y, a, b, fill, rot = 0) { g.beginPath(); g.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } }
export function poly(g, pts, fill) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } }
export function line(g, pts, color, w = 2, cap = 'round') { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.strokeStyle = color; g.lineWidth = w; g.lineCap = cap; g.lineJoin = 'round'; g.stroke(); }
export function path(g, d, fill, stroke, w = 2) { const p = new Path2D(d); if (fill) { g.fillStyle = fill; g.fill(p); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(p); } }
// Text that shrinks to maxW. font is e.g. '900 #px "Ultra"'.
export function text(g, str, x, y, size, font, color, o = {}) {
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot);
  g.font = font.includes('#') ? font.replace('#', size) : `${size}px ${font}`; g.textAlign = o.align || 'center'; g.textBaseline = o.base || 'alphabetic';
  if (o.spacing && 'letterSpacing' in g) g.letterSpacing = o.spacing + 'px';
  let sx = o.sx || 1, sy = o.sy || 1; const w = g.measureText(str).width * sx; if (o.maxW && w > o.maxW) { const k = o.maxW / w; sx *= k; if (!o.tall) sy *= k; }
  g.scale(sx, sy); if (o.stroke) { g.lineJoin = 'round'; g.lineWidth = o.sw || 3; g.strokeStyle = o.stroke; g.strokeText(str, 0, 0); }
  if (color) { g.fillStyle = color; g.fillText(str, 0, 0); } g.restore(); return w;
}
export function at(g, x, y, rot, sx, sy, fn) { g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx !== 1 || sy !== 1) g.scale(sx, sy); fn(); g.restore(); }
