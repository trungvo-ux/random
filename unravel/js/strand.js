// The loose yarn. One long stack of points: the bottom is the heap on the floor (cheap, settling to rest), the top is a live rope (Verlet) whose
// last point is held by the fabric. Unravelling pushes points on at the fabric end, knitting takes them off, so the yarn you free is the yarn you knit.
export const BREAK = -1, CAP = 12000;
export class Strand {
  constructor() { this.x = new Float32Array(CAP); this.y = new Float32Array(CAP); this.tx = new Float32Array(CAP); this.ty = new Float32Array(CAP); this.vy = new Float32Array(CAP); this.amp = new Float32Array(CAP); this.code = new Float32Array(CAP); this.n = 0; this.settled = 0; this.dirty = 0; this.rope = []; this.ball = []; this.hand = -1; this.S = 9; this.floor = 700; this.cx = 500; this.half = 300; this.maxH = 130; this.thick = 8; }
  get spare() { return this.n + this.ball.length; }
  heapAt(k) { const A = k * this.S * this.thick * .3, w = Math.min(this.half, 34 + Math.sqrt(A) * 1.25), h = Math.min(this.maxH, A / (w * 1.33)); return { w, h }; }
  /** Where point k of the heap comes to rest: slack coils wandering over a growing mound. */
  place(k) {
    const { w, h } = this.heapAt(k), a = k * .23 + 2.6 * Math.sin(k * .011), R = (.9 + .5 * Math.sin(k * .037)) * this.S * 4.2, u = Math.sin(k * .0071) * .62 + Math.sin(k * .0193 + 1) * .3, x = u * Math.max(0, w - R) + Math.cos(a) * R, q = Math.min(1, Math.abs(x) / w);
    return [this.cx + x, this.floor - h * (1 - q * q) ** 1.35 * (.55 + .45 * Math.sin(k * .0137 + 2)) - this.thick * .4 + Math.sin(a) * R * .34];
  }
  bake(p) { if (this.n >= CAP - 700) { return; } const k = this.n++, [tx, ty] = this.place(k); this.x[k] = p.x; this.y[k] = p.y; this.tx[k] = tx; this.ty[k] = ty; this.vy[k] = 200; this.amp[k] = p.amp; this.code[k] = p.code; this.settled = Math.min(this.settled, k); }
  settle(dt) {
    let s = this.settled; if (s >= this.n) return false; this.dirty = Math.min(this.dirty, s); let run = true;
    const ease = 1 - Math.exp(-7 * dt);
    for (let k = s; k < this.n; k++) { this.vy[k] = Math.min(1000, this.vy[k] + 1700 * dt); this.x[k] += (this.tx[k] - this.x[k]) * ease; let y = this.y[k] + Math.max(0, this.vy[k]) * dt; if (y > this.ty[k]) { y = this.y[k] + (this.ty[k] - this.y[k]) * ease * 2; this.vy[k] = 0; } this.y[k] = y;
      if (run && Math.abs(this.tx[k] - this.x[k]) < .3 && Math.abs(this.ty[k] - y) < .3) this.settled = k + 1; else run = false; }
    return true;
  }
  /** A new loose end of n points hanging near a pin. */
  start(pin, n, code, amp, side = -1) { this.rope = []; for (let i = n - 1; i >= 0; i--) { const x = pin.x + side * i * this.S * .55, y = pin.y + i * this.S * .8; this.rope.push({ x, y, px: x, py: y, amp, code }); } this.hand = -1; }
  /** Let the whole rope fall on the heap. */
  drop() { if (!this.rope.length) return; for (const p of this.rope) this.bake(p); if (this.n) this.code[this.n - 1] = BREAK; this.rope = []; this.hand = -1; }
  /** Keep only the last n points attached to the fabric. */
  trim(n) { while (this.rope.length > n) this.bake(this.rope.shift()); if (this.n) { this.code[this.n - 1] = BREAK; } }
  give(pin, code, amp, n) { const h = this.rope.at(-1); for (let i = 0; i < n; i++) this.rope.push({ x: pin.x, y: pin.y, px: h ? h.px + (pin.x - h.x) : pin.x, py: pin.y, amp, code }); if (this.hand >= 0) this.hand += n; }
  /** Bring yarn back from the heap, then the ball, then thin air. */
  feed(code, amp) { let p;
    if (this.n) { const k = --this.n; p = { x: this.x[k], y: this.y[k], px: this.x[k], py: this.y[k], amp: this.amp[k], code: this.code[k] < 0 ? code : this.code[k] }; this.settled = Math.min(this.settled, this.n); this.dirty = Math.min(this.dirty, this.n); }
    else { const c = this.ball.pop() ?? code, t = this.rope[0], x = this.cx, y = this.floor - 20; p = { x, y, px: x, py: y, amp, code: c < 0 ? code : c }; void t; }
    this.rope.unshift(p); }
  take(n) { while (n-- > 0 && this.rope.length > 2) this.rope.pop(); }
  /** Wind n points of heap onto the ball. */
  wind(n) { while (n-- > 0 && this.n) this.ball.push(this.code[--this.n]); this.settled = Math.min(this.settled, this.n); this.dirty = Math.min(this.dirty, this.n); return this.n > 0; }
  step(dt, m, { pin, hand, taut = 0, time = 0, free = 60 }) {
    const R = this.rope, n = R.length; if (!n) return; const S = this.S, damp = Math.exp(-m.drag * dt), g = m.grav * dt * dt, hi = hand && this.hand >= 0 ? Math.max(0, n - 1 - this.hand) : -1;
    for (const p of R) { const vx = (p.x - p.px) * damp, vy = (p.y - p.py) * damp; p.px = p.x; p.py = p.y; p.x += Math.max(-60, Math.min(60, vx)); p.y += Math.max(-60, Math.min(60, vy)) + g; }
    const head = R[n - 1], k = m.stretch;
    for (let it = 0; it < 12; it++) {
      if (pin) { head.x = pin.x; head.y = pin.y; } if (hi >= 0) { R[hi].x = hand.x; R[hi].y = hand.y; }
      const fwd = it & 1; for (let q = 0; q < n - 1; q++) { const i = fwd ? q : n - 2 - q, a = R[i], b = R[i + 1], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1e-4; if (L <= S && L >= S * .72) continue; const f = L < S ? (L - S * .72) / L * .4 : (L - S) / L * (it < 2 && k < 1 ? 1 : k), pa = (hi === i) ? 0 : (hi === i + 1 || (pin && i + 1 === n - 1)) ? 1 : .5; a.x += dx * f * pa; a.y += dy * f * pa; b.x -= dx * f * (1 - pa); b.y -= dy * f * (1 - pa); }
    }
    if (pin) { head.x = pin.x; head.y = pin.y; }
    // The far end is still joined to the heap, so it is led there rather than left lying where it fell.
    if (this.n && this.code[this.n - 1] >= 0) { const k = this.n - 1, lead = Math.min(6, n - 2); for (let i = 0; i < lead; i++) { const p = R[i], f = .5 * (1 - i / lead); if (i === hi) break; p.x += (this.x[k] - p.x) * f; p.y += (this.y[k] - p.y) * f; } }
    if (hi >= 0) { const H = R[hi], N = n - 1 - hi; H.x = hand.x; H.y = hand.y;
      for (let i = hi; i < n; i++) { const p = R[i], u = (i - hi) / Math.max(1, N), wob = Math.sin(u * Math.PI * 3 + time * 90) * Math.sin(u * Math.PI) * 2.2 * taut, nx = pin.y - hand.y, ny = hand.x - pin.x, L = Math.hypot(nx, ny) || 1; const f = taut * .5; p.x += (hand.x + (pin.x - hand.x) * u + nx / L * wob - p.x) * f; p.y += (hand.y + (pin.y - hand.y) * u + ny / L * wob - p.y) * f; } }
    for (let i = 0; i < n; i++) { const p = R[i], held = hi >= 0 && i > hi; p.amp += ((held ? m.crimp * (1 - .85 * taut) : m.crimp) - p.amp) * Math.min(1, dt * (held ? 20 : 4)); if (p.y > this.floor) { p.y = this.floor; p.px = p.x - (p.x - p.px) * .3; } }
    const tail = hi >= 0 ? hi : n; let over = tail - free; while (over-- > 0) { this.bake(R.shift()); }
  }
  /** Bottom of the heap first, top of the rope last. Returns how many points and where the changed part starts. */
  write(buf) { const from = Math.min(this.dirty, this.n); for (let k = from; k < this.n; k++) { const o = k * 4; buf[o] = this.x[k]; buf[o + 1] = this.y[k]; buf[o + 2] = this.amp[k]; buf[o + 3] = this.code[k]; }
    let o = this.n * 4; for (const p of this.rope) { buf[o++] = p.x; buf[o++] = p.y; buf[o++] = p.amp; buf[o++] = p.code; } this.dirty = this.n; return [from, this.n + this.rope.length]; }
}
