// Cloth: pleats hanging from rings. Rings are dragged along the rail one after another, each pleat is a chain.
import { clamp } from './motion.js';
export class Curtain {
  constructor(cols = 17, rows = 8) { this.C = cols; this.R = rows; this.open = 0; this.halves = null; }
  layout(g) { this.g = g; this.halves = [-1, 1].map(side => { const rings = [], pts = []; for (let i = 0; i <= this.C; i++) { const x = this.goal(side, i, this.open); rings.push({ x, v: 0 }); for (let j = 0; j <= this.R; j++) pts.push({ x, y: this.y(j), ox: x, oy: this.y(j) }); } return { side, rings, pts }; }); }
  y(j) { const { top, floor } = this.g; return top - 12 + ((floor + 22 - top + 12) * j) / this.R; }
  goal(side, i, o) { const { x0, x1 } = this.g, half = (x1 - x0) / 2 + 26, w = half * (1 - 0.86 * clamp(o, 0, 1.04)), k = i / this.C; return side < 0 ? x0 - 16 + w * k : x1 + 16 - w * k; }
  step(dt, open, wind = 0, wx = 0, t = 0) {
    this.open = open; const { C, R } = this, seg = this.y(1) - this.y(0);
    for (const h of this.halves) {
      h.rings.forEach((r, i) => { const w = 7 + (i / C) * 13; r.v += ((this.goal(h.side, i, open) - r.x) * w * w - 2 * 0.72 * w * r.v) * dt; r.x += r.v * dt; });
      for (let i = 0; i <= C; i++) {
        const r = h.rings[i], b = i * (R + 1); h.pts[b].x = r.x;
        for (let j = 1; j <= R; j++) {
          const p = h.pts[b + j], near = Math.exp(-Math.pow((p.x - wx) / 130, 2)), vx = (p.x - p.ox) * 0.985, vy = (p.y - p.oy) * 0.97; p.ox = p.x; p.oy = p.y;
          const L = i > 0 ? h.pts[b - R - 1 + j].x : p.x, Q = i < C ? h.pts[b + R + 1 + j].x : p.x, pull = i > 0 && i < C ? ((L + Q) / 2 - p.x) * 26 : 0;
          p.x += vx + (pull + wind * near * 1.6 * (j / R) + Math.sin(t * 0.9 + i * 0.5 + j * 0.3) * 7) * dt * dt; p.y += vy + 1500 * dt * dt;
        }
        for (let it = 0; it < 3; it++) for (let j = 1; j <= R; j++) { const a = h.pts[b + j - 1], p = h.pts[b + j], dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy) || 1, e = (d - seg) / d, k = j === 1 ? 0 : 0.5; a.x += dx * e * k; a.y += dy * e * k; p.x -= dx * e * (1 - k); p.y -= dy * e * (1 - k); }
      }
    }
  }
  draw(c, shadow) {
    const { C, R } = this;
    for (const h of this.halves) {
      const P = (i, j) => h.pts[i * (R + 1) + j], side = (i, down) => { for (let q = 0; q <= R; q++) { const j = down ? q : R - q, p = P(i, j); c.lineTo(p.x, p.y); } };
      if (shadow) { c.save(); c.translate(h.side < 0 ? 26 : -8, 14); c.fillStyle = 'rgba(40,8,24,.2)'; c.beginPath(); side(0, true); side(C, false); c.fill(); c.restore(); continue; }
      for (let i = 0; i < C; i++) {
        const a = P(i, R >> 1), b = P(i + 1, R >> 1), w = Math.abs(b.x - a.x), tight = clamp(1 - w / 38, 0, 1), up = i % 2 === 0;
        const gr = c.createLinearGradient(Math.min(a.x, b.x) - 1, 0, Math.max(a.x, b.x) + 1, 0), hi = '#f3ec52', mid = '#ddd226', lo = tight > 0.5 ? '#8f8a10' : '#b3ab17';
        const L = (up ? h.side < 0 : h.side > 0) ? [hi, mid, lo] : [lo, mid, hi]; gr.addColorStop(0, L[0]); gr.addColorStop(0.45, L[1]); gr.addColorStop(1, L[2]);
        c.fillStyle = gr; c.strokeStyle = gr; c.lineWidth = 0.8; c.beginPath(); side(i, true); const p = P(i, R), q = P(i + 1, R); c.quadraticCurveTo((p.x + q.x) / 2, Math.max(p.y, q.y) + (up ? 7 : -3), q.x, q.y); side(i + 1, false); c.closePath(); c.fill(); c.stroke();
        c.strokeStyle = '#ff7a30'; c.lineWidth = 9; c.beginPath(); const y = up ? 2 : -3; c.moveTo(p.x, p.y - 12); c.quadraticCurveTo((p.x + q.x) / 2, Math.max(p.y, q.y) - 12 + y, q.x, q.y - 12); c.stroke();
      }
    }
  }
}
