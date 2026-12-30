// Weighted cloth cable. Verlet, fixed step, a counterweight that takes up slack, ropes that rub on each other. No DOM.
export const SEG = 15, H = 1 / 120;
export class Rope {
  constructor(ax, ay, px, py, rest) { // a: hole in the desk, p: tail of the plug
    this.ax = ax; this.ay = ay; this.len = rest; this.want = rest; this.vl = 0; this.x = new Float64Array(SEG + 1); this.y = new Float64Array(SEG + 1); this.ox = new Float64Array(SEG + 1); this.oy = new Float64Array(SEG + 1);
    for (let i = 0; i <= SEG; i++) { this.x[i] = this.ox[i] = ax + (px - ax) * i / SEG; this.y[i] = this.oy[i] = ay + (py - ay) * i / SEG; }
    this.px = px; this.py = py; this.dirx = 0; this.diry = 1;
  }
  hold(x, y, dx = 0, dy = 1) { if (Number.isFinite(x + y + dx + dy)) { this.px = x; this.py = y; this.dirx = dx; this.diry = dy; } }
}
export function step(ropes, g, floor = 1e9, damp = .986) {
  for (const r of ropes) {
    // the counterweight: a damped spring on paid-out length, never shorter than the straight line
    r.vl += ((r.want - r.len) * 260 - r.vl * 21) * H; r.len += r.vl * H; const d = Math.hypot(r.px - r.ax, r.py - r.ay); if (r.len < d * 1.004) { r.len = d * 1.004; if (r.vl < 0) r.vl = 0; } if (!(r.len < 1e5)) { r.len = d + 1; r.vl = 0; }
    const G = g * H * H;
    for (let i = 1; i < SEG; i++) { let vx = (r.x[i] - r.ox[i]) * damp, vy = (r.y[i] - r.oy[i]) * damp; const v = Math.hypot(vx, vy); if (v > 40) { vx *= 40 / v; vy *= 40 / v; } r.ox[i] = r.x[i]; r.oy[i] = r.y[i]; r.x[i] += vx; r.y[i] += vy + G; }
  }
  // cloth on cloth: crossing cables drag each other along a little, and shoulder apart
  for (let a = 0; a < ropes.length; a++) for (let b = a + 1; b < ropes.length; b++) { const p = ropes[a], q = ropes[b]; if (p.still && q.still) continue;
    for (let i = 2; i < SEG - 1; i++) for (let j = 2; j < SEG - 1; j++) { const dx = q.x[j] - p.x[i], dy = q.y[j] - p.y[i], d2 = dx * dx + dy * dy; if (d2 > 260 || d2 < 1e-6) continue; const d = Math.sqrt(d2), k = (16.1 - d) / d * .03, ex = dx * k, ey = dy * k; p.x[i] -= ex; p.y[i] -= ey; q.x[j] += ex; q.y[j] += ey;
      const wx = ((q.x[j] - q.ox[j]) - (p.x[i] - p.ox[i])) * .06, wy = ((q.y[j] - q.oy[j]) - (p.y[i] - p.oy[i])) * .06; p.ox[i] -= wx; p.oy[i] -= wy; q.ox[j] += wx; q.oy[j] += wy; } }
  for (const r of ropes) { const L = r.len / SEG;
    for (let k = 0; k < 14; k++) {
      r.x[0] = r.ax; r.y[0] = r.ay; r.x[SEG] = r.px; r.y[SEG] = r.py;
      // the first stretch out of a plug is stiff and follows its axis
      r.x[SEG - 1] += (r.px + r.dirx * L - r.x[SEG - 1]) * .35; r.y[SEG - 1] += (r.py + r.diry * L - r.y[SEG - 1]) * .35;
      for (let i = 0; i < SEG; i++) { const dx = r.x[i + 1] - r.x[i], dy = r.y[i + 1] - r.y[i], d = Math.hypot(dx, dy) || 1e-6; const wa = i ? 1 : 0, wb = i < SEG - 1 ? 1 : 0, w = wa + wb; if (!w) continue; const e = (d - L) / d / w; r.x[i] += dx * e * wa; r.y[i] += dy * e * wa; r.x[i + 1] -= dx * e * wb; r.y[i + 1] -= dy * e * wb; }
      for (let i = 1; i < SEG - 1; i++) { const mx = (r.x[i - 1] + r.x[i + 1]) / 2, my = (r.y[i - 1] + r.y[i + 1]) / 2; r.x[i] += (mx - r.x[i]) * .012; r.y[i] += (my - r.y[i]) * .012; }
    }
    for (let i = 1; i < SEG; i++) if (r.y[i] > floor) { r.y[i] = floor; r.ox[i] += (r.x[i] - r.ox[i]) * .3; }
    for (let i = 0; i <= SEG; i++) if (!Number.isFinite(r.x[i] + r.y[i] + r.ox[i] + r.oy[i])) { for (let j = 0; j <= SEG; j++) { r.x[j] = r.ox[j] = r.ax + (r.px - r.ax) * j / SEG; r.y[j] = r.oy[j] = r.ay + (r.py - r.ay) * j / SEG; } break; }
  }
}
// where two polylines cross, as positions along each
export function crossings(p, q) {
  const out = []; for (let i = 0; i < SEG; i++) { const ax = p.x[i], ay = p.y[i], bx = p.x[i + 1], by = p.y[i + 1], x0 = Math.min(ax, bx), x1 = Math.max(ax, bx), y0 = Math.min(ay, by), y1 = Math.max(ay, by);
    for (let j = 0; j < SEG; j++) { const cx = q.x[j], cy = q.y[j], dx = q.x[j + 1], dy = q.y[j + 1]; if (Math.max(cx, dx) < x0 || Math.min(cx, dx) > x1 || Math.max(cy, dy) < y0 || Math.min(cy, dy) > y1) continue; const D = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(D) < 1e-9) continue; const s = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / D, t = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / D; if (s >= 0 && s < 1 && t >= 0 && t < 1) out.push([i + s, j + t]); } }
  return out;
}
