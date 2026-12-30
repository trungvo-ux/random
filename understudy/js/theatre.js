// Draws the house: layers, light, cloth, puppets, audience. Virtual stage is always 640 units tall.
import { clamp, lerp } from './motion.js';
import { ACTS, paintAct, paintFloor, paintProscenium } from './scenery.js';
import { Curtain } from './curtain.js';
const TAU = Math.PI * 2, M = 40;
export class Theatre {
  constructor(canvas) { this.cv = canvas; this.g = canvas.getContext('2d'); this.curtain = new Curtain(); this.act = 0; this.px = 0; this.py = 0; this.mx = 0; this.my = 0; this.shake = 0; this.sv = 0; this.flap = 0; this.fv = 0; this.clap = 0; this.roses = []; this.dim = 0; this.spot = { x: 500, y: 380 }; this.sh = document.createElement('canvas'); this.pull = 0; this.crowd = []; }
  resize() {
    const r = this.cv.getBoundingClientRect(); if (!r.width || !r.height) return; const dpr = Math.min(window.devicePixelRatio || 1, 2); this.rect = r; this.s = r.height / 640; this.k = this.s * dpr;
    this.cv.width = Math.round(r.width * dpr); this.cv.height = Math.round(r.height * dpr); const W = r.width / this.s, fw = Math.min(W, 1180), p = clamp(fw * 0.085, 40, 92), m = (W - fw) / 2;
    this.G = { W, H: 640, x0: m + p, x1: W - m - p, p, top: 84, floor: 556, back: 424 }; this.curtain.layout(this.G); this.sh.width = Math.ceil(W / 3); this.sh.height = 214;
    this.crowd = []; const n = Math.round(W / 62); for (let i = 0; i <= n; i++) this.crowd.push({ x: (i + 0.5 * Math.sin(i * 3.3)) * (W / n), r: 21 + 6 * Math.abs(Math.sin(i * 7.1)), h: (i * 7) % 5, ph: i * 2.4, y: 640 + 8 * Math.sin(i * 5) }); this.paint();
  }
  layer(fn, M2 = M) { const c = document.createElement('canvas'); c.width = Math.ceil((this.G.W + M2 * 2) * this.k); c.height = this.cv.height; const g = c.getContext('2d'); g.scale(this.k, this.k); g.translate(M2, 0); fn(g); return c; }
  paint() { const L = paintAct(this.act, this.G); this.L = L.map(f => this.layer(f)); this.F = this.layer(g => { g.beginPath(); g.rect(-60, this.G.back, this.G.W + 120, 300); g.clip(); paintFloor(g, this.act, this.G); }); this.P = this.layer(g => paintProscenium(g, this.G, "'Londrina Solid', 'Arial Narrow', sans-serif")); }
  toStage(e) { const r = this.cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / this.s, y: (e.clientY - r.top) / this.s }; }
  thump(v) { this.sv += 520 * v; this.fv += 26 * v; }
  throwRoses(n) { const { W } = this.G; for (let i = 0; i < n; i++) this.roses.push({ x: W * Math.random(), y: 650, vx: (W / 2 + (Math.random() - 0.5) * W * 0.5) , t: -Math.random() * 1.6, gx: 0, a: Math.random() * 6, fy: 500 + Math.random() * 45, d: 0.8 + Math.random() * 0.4 }); if (this.roses.length > 40) this.roses.splice(0, this.roses.length - 40); }
  step(dt, t, st) {
    this.px += (this.mx - this.px) * (1 - Math.exp(-dt * 5)); this.py += (this.my - this.py) * (1 - Math.exp(-dt * 5)); this.sv += (-this.shake * 900 - this.sv * 16) * dt; this.shake += this.sv * dt;
    this.fv += (-this.flap * 130 - this.fv * 7) * dt; this.flap += this.fv * dt; if (this.flap < 0) { this.flap = 0; this.fv *= -0.35; } this.dim += ((st.rec ? 1 : st.playing ? 0.5 : 0) - this.dim) * (1 - Math.exp(-dt * 4)); this.clap = Math.max(0, this.clap - dt);
  }
  draw(st, t) {
    const { g, G, k } = this; if (!G) return; const { W, x0, x1, floor, back, p } = G, A = ACTS[this.act];
    const lay = (c, d) => g.drawImage(c, Math.round((-M - this.px * d) * k), Math.round((-this.py * d * 0.4) * k)); g.setTransform(1, 0, 0, 1, 0, 0); g.save(); g.translate(0, Math.round(this.shake * k));
    lay(this.L[0], 5); lay(this.L[1], 10); lay(this.F, 14); g.scale(k, k);
    // Everyone's shadow, at a third of the resolution: the upscale is the softness.
    const live = st.puppets.filter(q => q.pts && q.fly < 1.02).sort((a, b) => a.floor - b.floor), s = this.sh.getContext('2d'); s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, 9999, 999); s.scale(1 / 3, 1 / 3); for (const q of live) if (q.trap <= 0) q.draw(s, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = A.shade; s.fillRect(0, 0, 3000, 900);
    if (!st.hidden) { g.save(); g.beginPath(); g.rect(0, 0, W, back); g.clip(); g.globalAlpha = 0.3; g.drawImage(this.sh, 30 + (W / 2 - this.spot.x) * 0.06, -34, W, 642); g.globalAlpha = 0.16; g.drawImage(this.sh, 48 + (W / 2 - this.spot.x) * 0.1, -46, W, 642); g.restore(); }
    g.save(); g.setTransform(1, 0, 0, 1, 0, Math.round(this.shake * k)); lay(this.L[2], 22); g.restore();
    this.trapdoor(g, A); for (const c of st.chalk) this.chalk(g, c);
    for (const q of live) { const h = clamp((q.floor - 68 * q.k() - q.y) / 260, 0, 1); if (q.trap <= 0 && q.fly < 0.6) { const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(30,6,20,${0.5 - h * 0.36})`); gr.addColorStop(1, 'rgba(30,6,20,0)'); g.save(); g.translate(q.x + 8, q.floor + 1); g.scale((46 + h * 40) * q.k(), (11 + h * 9) * q.k()); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, TAU); g.fill(); g.restore(); } }
    for (const q of live) { g.save(); g.translate(-this.px * (14 + (q.floor - 490) * 0.1), 0); if (q.trap > 0) { g.beginPath(); g.rect(0, -100, W, q.floor + 104); g.clip(); } q.strings(g, 20); q.draw(g, st.mood); g.restore(); }
    this.drawRoses(g, t); this.light(g, A, st); this.curtain.draw(g, true); this.curtain.draw(g, false); g.restore();
    lay(this.P, -6); g.setTransform(k, 0, 0, k, 0, 0); this.ropeAndLamps(g, A, t); this.audience(g, t); if (st.trail) { g.globalAlpha = st.ink ?? 1; if (g.globalAlpha > 0.01) this.trail(g, st.trail, st.hand); g.globalAlpha = 1; } if (st.tag > 0) this.tag(g, st.tag, t);
  }
  trapdoor(g, A) { const { W } = this.G, m = W / 2 - this.px * 14, y = 496, y2 = 540, a = 66, b = 82, o = clamp(this.flap, 0, 1); g.fillStyle = '#1c0711'; g.globalAlpha = o > 0.02 ? 1 : 0.0; g.beginPath(); g.moveTo(m - a, y); g.lineTo(m + a, y); g.lineTo(m + b, y2); g.lineTo(m - b, y2); g.fill(); g.globalAlpha = 1; const yy = y2 - o * 74; g.fillStyle = o > 0.02 ? A.floor[1] : 'rgba(255,255,255,.08)'; g.strokeStyle = A.line; g.lineWidth = 2.5; g.beginPath(); g.moveTo(m - a, y); g.lineTo(m + a, y); g.lineTo(m + b + o * 6, yy); g.lineTo(m - b - o * 6, yy); g.closePath(); g.fill(); g.stroke(); g.lineWidth = 4; g.beginPath(); g.ellipse(m, lerp(y2 - 9, yy + 10, o), 9, 3, 0, 0, TAU); g.stroke(); }
  chalk(g, c) { // equal time between marks: bunched is slow, spread is fast
    g.save(); g.translate(-this.px * 14, 0); for (let i = 0; i < c.pts.length; i++) { const on = i * c.every <= c.t; g.globalAlpha = on ? 0.95 : 0.3; g.fillStyle = c.col; g.beginPath(); g.ellipse(c.pts[i], c.y + 7, on ? 4 : 3, on ? 2.4 : 1.8, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(59,20,38,.45)'; g.lineWidth = 1; g.stroke(); } g.restore(); }
  drawRoses(g, t) { for (const r of this.roses) { if (r.t < 0) continue; const u = Math.min(1, r.t / r.d), x = lerp(r.x, r.vx, u), y = lerp(650, r.fy, u) - Math.sin(u * Math.PI) * 260, a = r.a + u * 7; g.save(); g.globalAlpha = clamp(6 - r.t, 0, 1); g.translate(x, y); g.rotate(a); g.strokeStyle = '#1f8c5c'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 26); g.stroke(); g.fillStyle = '#d42657'; g.beginPath(); g.arc(0, 0, 8, 0, TAU); g.fill(); g.strokeStyle = '#ffb3c4'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 0, 4, 0, 4.4); g.stroke(); g.restore(); } }
  light(g, A, st) {
    const { W, floor, x0, x1 } = this.G, s = this.spot, R = lerp(520, 235, this.dim); let gr = g.createRadialGradient(s.x, s.y, R * 0.42, s.x, s.y, R * 1.9); gr.addColorStop(0, A.dim + '0)'); gr.addColorStop(1, A.dim + (0.2 + this.dim * 0.4) + ')'); g.fillStyle = gr; g.fillRect(0, 0, W, floor + 10);
    g.globalCompositeOperation = 'screen'; for (const [a, d] of [[x0 + 30, 0.13], [x1 - 30, 0.1]]) { gr = g.createLinearGradient(a, 90, s.x, s.y); gr.addColorStop(0, `rgba(${A.light},${d + this.dim * 0.12})`); gr.addColorStop(1, `rgba(${A.light},0)`); g.fillStyle = gr; g.beginPath(); g.moveTo(a - 6, 80); g.lineTo(a + 6, 80); g.lineTo(s.x + R * 0.42, s.y + 60); g.lineTo(s.x - R * 0.42, s.y + 60); g.fill(); }
    gr = g.createLinearGradient(0, floor, 0, floor - 210); gr.addColorStop(0, `rgba(${A.light},.34)`); gr.addColorStop(1, `rgba(${A.light},0)`); g.fillStyle = gr; g.fillRect(0, floor - 210, W, 214); g.globalCompositeOperation = 'source-over';
  }
  ropeXY() { const { x1, p } = this.G; return { x: x1 + p * 0.42, y: 330 + this.pull }; }
  ropeAndLamps(g, A, t) {
    const { x0, x1, floor } = this.G, r = this.ropeXY(), n = Math.round((x1 - x0) / 82);
    g.strokeStyle = 'rgba(40,8,24,.3)'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(r.x + 5, 96); g.lineTo(r.x + 6, r.y); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(r.x, 92); g.lineTo(r.x, r.y - 20); g.stroke(); g.strokeStyle = '#d9a878'; g.lineWidth = 1.6; for (let y = 96; y < r.y - 22; y += 9) { const q = y + (this.pull % 9); g.beginPath(); g.moveTo(r.x - 3, q + 3); g.lineTo(r.x + 3, q - 2); g.stroke(); }
    g.fillStyle = '#ee4b2b'; g.beginPath(); g.arc(r.x, r.y - 16, 10, 0, TAU); g.fill(); g.beginPath(); g.moveTo(r.x - 8, r.y - 8); g.lineTo(r.x + 8, r.y - 8); g.lineTo(r.x + 14, r.y + 30); for (let i = 0; i < 7; i++) g.lineTo(r.x + 14 - i * 4.7, r.y + (i % 2 ? 30 : 36)); g.closePath(); g.fill(); g.fillStyle = '#ffe14a'; g.fillRect(r.x - 9, r.y - 9, 18, 5);
    for (let i = 0; i < n; i++) { const x = x0 + ((i + 0.5) / n) * (x1 - x0), y = floor + 3, f = 0.85 + 0.15 * Math.sin(t * 7 + i * 4); const gr = g.createRadialGradient(x, y - 4, 2, x, y - 4, 40); gr.addColorStop(0, `rgba(255,240,150,${0.75 * f})`); gr.addColorStop(1, 'rgba(255,240,150,0)'); g.fillStyle = gr; g.fillRect(x - 40, y - 44, 80, 60); g.fillStyle = '#3b1426'; g.beginPath(); g.arc(x, y + 9, 19, Math.PI, TAU); g.fill(); g.fillStyle = '#8fd0bd'; g.beginPath(); g.arc(x, y + 11, 15, Math.PI, TAU); g.fill(); g.strokeStyle = '#3b1426'; g.lineWidth = 1.5; for (let a = -1; a <= 1; a++) { g.beginPath(); g.moveTo(x, y + 11); g.lineTo(x + a * 9, y - 1 + Math.abs(a) * 2); g.stroke(); } }
  }
  audience(g, t) {
    const c = clamp(this.clap, 0, 1); for (const a of this.crowd) {
      const bob = Math.sin(t * 1.1 + a.ph) * 1.6 - c * 5 * Math.abs(Math.sin(t * 9 + a.ph)), y = a.y - 12 + bob, turn = clamp((this.spot.x - a.x) * 0.012, -5, 5); g.fillStyle = '#230a16'; g.strokeStyle = 'rgba(255,190,120,.6)'; g.lineWidth = 2;
      if (c > 0) { const o = 5 + 8 * Math.abs(Math.sin(t * 13 + a.ph)); for (const q of [-1, 1]) { g.beginPath(); g.ellipse(a.x + q * o, y - a.r - 20 * c - 6, 5.5, 12, q * -0.25, 0, TAU); g.fill(); g.stroke(); } }
      g.beginPath(); g.arc(a.x + turn, y, a.r, 0, TAU); g.fill(); g.beginPath(); g.arc(a.x + turn, y, a.r, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); g.beginPath(); if (a.h === 0) g.arc(a.x + turn, y - a.r - 5, 9, 0, TAU); if (a.h === 1) { g.rect(a.x + turn - 13, y - a.r - 20, 26, 26); g.rect(a.x + turn - 22, y - a.r + 1, 44, 6); } if (a.h === 3) { g.moveTo(a.x + turn - 20, y - 8); g.lineTo(a.x + turn - 17, y - a.r - 13); g.lineTo(a.x + turn - 3, y - a.r + 1); g.moveTo(a.x + turn + 20, y - 8); g.lineTo(a.x + turn + 17, y - a.r - 13); g.lineTo(a.x + turn + 3, y - a.r + 1); } g.fill();
    }
  }
  trail(g, P, h) {
    g.lineCap = 'round'; g.lineJoin = 'round'; for (const pass of [0, 1]) for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], v = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.004, b.t - a.t); g.strokeStyle = pass ? '#ffe14a' : 'rgba(40,8,24,.4)'; g.lineWidth = clamp(15 - v / 130, 3, 15); g.beginPath(); g.moveTo(a.x + (pass ? 0 : 3), a.y + (pass ? 0 : 6)); g.lineTo(b.x + (pass ? 0 : 3), b.y + (pass ? 0 : 6)); g.stroke(); }
    if (P.length) { let q = P[0].t; g.fillStyle = '#d42657'; for (const p of P) if (p.t >= q) { g.beginPath(); g.arc(p.x, p.y, 3, 0, TAU); g.fill(); q += 1 / 15; } } if (h) this.cross(g, h.x, h.y, clamp(h.v * 0.0004, -0.5, 0.5)); }
  cross(g, x, y, a) { g.save(); g.translate(x, y); g.rotate(a - 0.2); for (const [c, o] of [['rgba(40,8,24,.4)', 5], ['#8a4a23', 0], ['#e09a58', -1.5]]) { g.strokeStyle = c; g.lineWidth = o < 0 ? 5 : 12; g.beginPath(); g.moveTo(-40, o); g.lineTo(40, o); g.moveTo(0, -20 + o); g.lineTo(0, 30 + o); g.stroke(); } g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(0, 0, 5, 0, TAU); g.fill(); g.restore(); }
  tag(g, a, t) { const { W } = this.G, x = W / 2, y = 176 + Math.sin(t * 1.6) * 5; g.save(); g.globalAlpha = a; g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - 74, 60); g.lineTo(x - 74, y - 20); g.moveTo(x + 74, 60); g.lineTo(x + 74, y - 20); g.stroke(); g.translate(x, y); g.rotate(Math.sin(t * 1.3) * 0.02); g.fillStyle = 'rgba(40,8,24,.35)'; g.fillRect(-105, -17, 218, 46); g.fillStyle = '#fff'; g.fillRect(-109, -23, 218, 46); g.fillStyle = '#3b1426'; g.font = "400 25px 'Londrina Solid', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Drag here. They copy.', 0, 1); g.restore(); }
}
