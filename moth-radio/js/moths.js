// Moths. Each is drawn once as a left forewing and hindwing; the right side is the same drawing in a mirror, as it should be.
import { rng, mod } from './theory.js';
const TAU = Math.PI * 2;
const KINDS = [
  { n: 'Luna', base: '#cfeaa6', two: '#e9f7cf', bar: '#8fbf7a', edge: '#a3324f', eye: ['#f7e08a', '#2f5d50', '#fff'], body: '#fbf6e4', tail: 1, bands: 1, size: 1.2 },
  { n: 'Rosy', base: '#ffe07d', two: '#ffd257', bar: '#f4718a', edge: '#f4718a', body: '#ffe9a0', wide: 1, bands: 2, size: .82 },
  { n: 'Tiger', base: '#5b3527', two: '#f2683c', bar: '#fff0d4', edge: '#fff0d4', body: '#f2683c', net: 1, spots: '#1f3f55', size: 1.02 },
  { n: 'Cinnabar', base: '#25434a', two: '#e23a48', bar: '#e23a48', edge: '#e23a48', body: '#25434a', stripe: 1, size: .76 },
  { n: 'Atlas', base: '#c4553a', two: '#b14532', bar: '#ffe2b4', edge: '#f3a65e', eye: ['#ffe2b4', '#7a2c26', '#ffd98a'], body: '#a03c2c', bands: 3, size: 1.32, hook: 1 },
  { n: 'Emperor', base: '#a9b7ad', two: '#f0a85a', bar: '#5e6f69', edge: '#fbf4e2', eye: ['#1f3338', '#f2c15c', '#7fb8c9'], body: '#d9ded2', bands: 3, size: 1.05 },
  { n: 'Ermine', base: '#fbf7ea', two: '#f3ecd6', bar: '#39545a', edge: '#e2d8bb', body: '#ffd98a', dots: 1, size: .8 },
  { n: 'Merveille', base: '#5f8f7b', two: '#48766a', bar: '#d8efb4', edge: '#1f4a48', eye: ['#f7a8a0', '#1f4a48', '#fff'], body: '#8fb89a', bands: 2, size: .95 },
  { n: 'Underwing', base: '#8d8a78', two: '#f4793f', bar: '#4e5a55', edge: '#e9e2c9', body: '#8d8a78', arc: 1, bands: 3, size: .98 },
];
const SUR = ['of the Hall Light', 'Who Meant Well', 'the Unhurried', 'of Cardigans', 'in Good Company', 'the Third', 'of the Back Step', 'With Dust', 'the Nearly', 'of Late Evenings', 'Junior', 'on Loan'];
const PX = 3; // sprite pixels per unit
function wing(k, hind, r) {
  const W = 78, H = 84, c = document.createElement('canvas'); c.width = W * PX; c.height = H * PX; const x = c.getContext('2d'); x.scale(PX, PX); x.translate(3, hind ? 14 : 58); // the root sits at the origin, wing grows to +x
  const p = new Path2D(), sc = 2 + r() * 1.4, n = 7;
  if (!hind) { const ax = 58 + r() * 8, ay = -(38 + r() * 14), hook = k.hook ? 7 : r() * 3; p.moveTo(0, -3); p.bezierCurveTo(14, -18 - r() * 6, ax - 22, ay - 6, ax, ay); const bx = 44 + r() * 8, by = 12 + r() * 6; for (let i = 1; i <= n; i++) { const a = (i - .5) / n, b = i / n, q = t => [ax + (bx - ax) * t - Math.sin(Math.PI * t) * hook + (t < .25 ? hook * .5 : 0), ay + (by - ay) * t]; const [mx, my] = q(a), [ex, ey] = q(b); p.quadraticCurveTo(mx + sc, my, ex, ey); } p.bezierCurveTo(30, 15, 12, 9, 0, 5); }
  else { const ax = 44 + r() * 7, ay = -4; p.moveTo(0, -6); p.bezierCurveTo(16, -12, ax - 10, -14, ax, ay); const bx = 13 + r() * 5, by = 40 + r() * 8; if (k.tail) { p.bezierCurveTo(ax + 2, 20, 34, 26, 30, 36); p.bezierCurveTo(28, 48, 40, 54, 37, 64); p.bezierCurveTo(30, 70, 22, 60, 21, 48); p.bezierCurveTo(18, 40, 12, 36, 8, 28); } else for (let i = 1; i <= n; i++) { const q = t => { const g = t * 1.5; return [ax * Math.cos(g) + bx * t * .6 + 3 * Math.sin(Math.PI * t), ay + (by - ay) * Math.sin(g)]; }, [mx, my] = q((i - .5) / n), [ex, ey] = q(i / n); p.quadraticCurveTo(mx + sc * .8, my + sc * .8, ex, ey); } p.bezierCurveTo(6, 26, 2, 12, 0, 4); }
  p.closePath(); const base = hind ? k.two : k.base; x.fillStyle = base; x.fill(p); x.save(); x.clip(p);
  const ring = (rad, w, col, wob = 2.2) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); for (let a = -1.6; a < 1.7; a += .06) { const R = rad + Math.sin(a * 11 + rad) * wob * .5 + Math.sin(a * 23) * wob * .25; x.lineTo(Math.cos(a) * R, Math.sin(a) * R * (hind ? 1.05 : .92)); } x.stroke(); };
  if (k.wide) { ring(hind ? 46 : 70, hind ? 15 : 24, k.bar); ring(4, hind ? 8 : 20, k.bar); }
  if (k.net) { if (!hind) { x.lineWidth = 3.4; x.strokeStyle = k.bar; for (let i = 0; i < 6; i++) { x.beginPath(); const y = -44 + i * 11 + r() * 4; x.moveTo(-4, y * .3); x.bezierCurveTo(18, y * .7 + 8 * (i % 2 ? 1 : -1), 40, y + 8 * (i % 2 ? -1 : 1), 74, y - 6 + r() * 12); x.stroke(); } for (const g of [18, 37, 54]) ring(g, 3, k.bar, 7); } else for (let i = 0; i < 6; i++) { const a = .05 + i * .26, R = i % 2 ? 20 + r() * 6 : 34; x.fillStyle = '#1f2f38'; x.beginPath(); x.ellipse(Math.cos(a) * R, Math.sin(a) * R, 5.6, 4.2, a, 0, TAU); x.fill(); x.fillStyle = '#4f8fa8'; x.beginPath(); x.ellipse(Math.cos(a) * R, Math.sin(a) * R, 2.8, 1.8, a, 0, TAU); x.fill(); } }
  if (k.stripe && !hind) { x.fillStyle = k.bar; x.beginPath(); x.moveTo(6, -10); x.quadraticCurveTo(26, -30, 54, -41); x.lineTo(55, -36); x.quadraticCurveTo(28, -24, 8, -5); x.fill(); for (const [a, b] of [[54, -14], [50, 4]]) { x.beginPath(); x.arc(a, b, 5.4, 0, TAU); x.fill(); } } if (k.stripe && hind) ring(48, 5, k.base);
  if (k.dots) for (let i = 0; i < (hind ? 9 : 20); i++) { x.fillStyle = k.bar; x.beginPath(); x.arc(10 + r() * 50, hind ? r() * 40 - 6 : -44 + r() * 54, 1.1 + r() * 1.4, 0, TAU); x.fill(); }
  if (k.arc && hind) { ring(24, 7, '#26343a', 3); ring(44, 8, '#26343a', 2); } const nb = hind ? Math.min(2, k.bands ?? 0) : k.bands ?? 0; if (!(k.arc && hind)) for (let i = 0; i < nb; i++) { const R = (hind ? 22 : 27) + i * (hind ? 13 : 15) + r() * 4; ring(R, 1.5 + r() * 2.6, k.bar); if (r() < .7) { x.globalAlpha = .55; ring(R + 3.4, 1, k.edge); x.globalAlpha = 1; } }
  x.globalAlpha = .2; x.strokeStyle = k.net ? '#2a1712' : '#23383a'; x.lineWidth = .55; for (let i = 0; i < 8; i++) { const a = hind ? -.3 + i * .27 : -.88 + i * .17; x.beginPath(); x.moveTo(2, 0); x.quadraticCurveTo(Math.cos(a) * 30, Math.sin(a) * 30 - 3, Math.cos(a) * 84, Math.sin(a) * 84); x.stroke(); } x.globalAlpha = 1;
  if (!k.net && !k.stripe && !k.tail) for (let i = 0; i < 7; i++) { const a = hind ? -.1 + i * .24 : -.62 + i * .15, R = hind ? 37 : 60 - Math.abs(i - 1) * 1.5; x.fillStyle = k.edge; x.beginPath(); x.ellipse(Math.cos(a) * R, Math.sin(a) * R, 1.6, 2.4, a, 0, TAU); x.fill(); }
  if (k.eye) { const [ex, ey, R] = hind ? [25, 12, 6.4] : [36, -17, 6.8], e = k.eye; for (const [q, f] of [[R + 1.6, k.edge], [R, e[0]], [R * .68, e[1]], [R * .32, e[2]]]) { x.fillStyle = f; x.beginPath(); x.ellipse(ex, ey, q, q * .92, -.5, 0, TAU); x.fill(); } x.strokeStyle = '#fff'; x.lineWidth = .9; x.beginPath(); x.arc(ex, ey, R * .8, -2.6, -1.2); x.stroke(); }
  if (k.tail && !hind) { x.strokeStyle = k.edge; x.lineWidth = 5; x.beginPath(); x.moveTo(0, -4); x.bezierCurveTo(14, -21, 40, -52, 64, -46); x.stroke(); } x.globalAlpha = .28; x.fillStyle = '#fff'; for (let i = 0; i < 90; i++) x.fillRect(r() * 70, r() * 110 - 60, .7, .7); x.globalAlpha = .18; x.fillStyle = '#15282b'; for (let i = 0; i < 90; i++) x.fillRect(r() * 70, r() * 110 - 60, .7, .7); x.globalAlpha = 1; x.restore();
  x.strokeStyle = k.edge; x.globalAlpha = .85; x.lineWidth = 1.5; x.setLineDash([1.6, .9]); x.stroke(p); x.setLineDash([]); return c;
}
const dim = src => { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(8,44,54,.66)'; x.fillRect(0, 0, c.width, c.height); return c; };
function body(k, r) { const c = document.createElement('canvas'); c.width = 40 * PX; c.height = 64 * PX; const x = c.getContext('2d'); x.scale(PX, PX); x.translate(20, 26); x.lineCap = 'round'; x.strokeStyle = '#7a5f3e'; for (const s of [-1, 1]) { x.lineWidth = 1; x.beginPath(); x.moveTo(s * 2, -11); x.quadraticCurveTo(s * 6, -20, s * 13, -23); x.stroke(); x.lineWidth = .6; for (let i = 0; i < 8; i++) { const t = i / 8, a = s * (3 + 10 * t), b = -13 - 10 * t ** .7; x.beginPath(); x.moveTo(a, b); x.lineTo(a + s * 1.5, b + 3.6); x.moveTo(a, b); x.lineTo(a - s * .4, b - 3); x.stroke(); } }
  const tuft = (cx, cy, a, b, col, n) => { x.fillStyle = col; x.beginPath(); x.ellipse(cx, cy, a, b, 0, 0, TAU); x.fill(); x.strokeStyle = col; x.lineWidth = 1.1; for (let i = 0; i < n; i++) { const t = i / n * TAU, q = 1.12 + r() * .16; x.beginPath(); x.moveTo(cx + Math.cos(t) * a * .8, cy + Math.sin(t) * b * .8); x.lineTo(cx + Math.cos(t) * a * q, cy + Math.sin(t) * b * q); x.stroke(); } }; const ab = k.net ? '#f2683c' : k.body;
  for (let i = 0; i < 6; i++) { tuft(0, 8 + i * 3.6, 5 - i * .55, 3, ab, 14); x.strokeStyle = k.net || k.stripe ? '#1f2f38' : 'rgba(50,60,50,.3)'; x.lineWidth = 1; x.beginPath(); x.moveTo(-4 + i * .5, 9 + i * 3.6); x.quadraticCurveTo(0, 10.6 + i * 3.6, 4 - i * .5, 9 + i * 3.6); x.stroke(); } tuft(0, 0, 6.6, 8.4, k.body, 34); x.fillStyle = 'rgba(255,255,255,.32)'; x.beginPath(); x.ellipse(-1.6, -2, 2.6, 4.4, .2, 0, TAU); x.fill(); tuft(0, -10, 3.8, 3.2, k.body, 14); for (const s of [-1, 1]) { x.fillStyle = '#152426'; x.beginPath(); x.arc(s * 3, -11.4, 1.6, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.fillRect(s * 3 - .7, -12.2, .7, .7); } return c; }
let made = 0; export function hatch(seed, kind = made++) { const r = rng(seed), k = KINDS[mod(kind, KINDS.length)], s = [wing(k, 0, r), wing(k, 1, r), body(k, r)]; return { k, seed, lit: s, dark: s.map(dim), size: k.size * (.9 + r() * .2), name: k.n + ' ' + SUR[Math.floor(r() * SUR.length)] }; }
/** open: 0 folded back, 1 spread flat. */
export function drawMoth(c, m, x, y, rot, k, open, lightness, lift = 0) {
  // each piece is painted dark, then lit, before the next goes over it: otherwise overlaps would glow
  const both = (i, x0, y0) => { for (const [S, al] of [[m.dark, 1], [m.lit, lightness]]) { c.globalAlpha = al; c.drawImage(S[i], x0, y0, S[i].width / PX, S[i].height / PX); } };
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(k, k); for (const h of [1, 0]) for (const s of [-1, 1]) { c.save(); c.scale(s, 1); c.rotate((h ? .5 : .34) * (1 - open) * 1.5); c.scale(.24 + .76 * open, 1); both(h, h ? -2 : -1, h ? -11 : -60); c.restore(); } both(2, -20, -26); c.restore(); c.globalAlpha = 1;
}
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export class Flock {
  /** perch(kind, m) gives {u, v, rot} for a sitting moth, or null if that place is gone. */
  constructor(perch, opt = {}) { this.list = []; this.perch = perch; this.t = 0; this.next = 1.2; this.seed = opt.seed ?? (Date.now() % 1e6); this.calm = opt.calm; this.onland = opt.onland ?? (() => { }); this.hand = null; this.seen = opt.seen ?? 0; }
  add(kind, at) { const r = rng(++this.seed * 7919), m = { ...hatch(this.seed * 131, kind), u: at?.u ?? (r() < .5 ? -520 : 420) * (.7 + r() * .4), v: at?.v ?? 420 + r() * 220, vu: 0, vv: 0, rot: 0, st: 'fly', ph: r() * 9, wait: 1 + r() * 4, spin: r() < .5 ? 1 : -1, rad: 230 + r() * 120, open: 1, hop: 0, hv: 0, r }; this.list.push(m); return m; }
  sitting(p) { return this.list.filter(m => m.st === 'sit' && m.on === p); }
  scare(m, du, dv, f = 1) { const d = Math.hypot(du, dv) || 1; m.st = 'fly'; m.on = null; m.vu = du / d * 420 * f; m.vv = dv / d * 420 * f + 90; m.wait = 3.5 + m.r() * 4; m.fear = 1.4; m.goal = null; }
  step(dt, e) { // e: {light, level, pointer:{u,v,speed,still,down}, dialSpeed}
    this.t += dt; const want = Math.round(e.light < .1 ? 0 : 1 + e.light * (this.calm ? 3 : 6)); this.next -= dt; if (this.next < 0) { this.next = 2 + Math.random() * 5; const here = this.list.filter(m => m.st !== 'leave'); if (here.length < want) this.add(); else if (here.length > want) { const m = here[Math.floor(Math.random() * here.length)]; m.st = 'leave'; m.on = null; } }
    const P = e.pointer;
    for (const m of this.list) {
      m.ph += dt; const near = P ? Math.hypot(P.u - m.u, P.v - m.v) : 1e9;
      if (P && near < 95 && P.speed > 700 && m.st !== 'leave' && !(m.fear > .8)) this.scare(m, m.u - P.u + (Math.random() - .5) * 60, m.v - P.v + 30);
      if (m.st === 'sit') {
        const q = this.perch(m.on, m, e); if (!q) { this.scare(m, m.r() - .5, 1, .6); continue; } const a = 1 - Math.exp(-dt * 16); m.u += (q.u - m.u) * a; m.v += (q.v - m.v) * a; let d = mod(q.rot - m.rot + Math.PI, TAU) - Math.PI; m.rot += d * Math.min(1, dt * 7);
        if (m.on === 'cloth') { m.hv += (-m.hop * 260 - m.hv * 14 + e.level * 900 * (Math.sin(m.ph * 19) > 0 ? 1 : -.35)) * dt; m.hop = clamp(m.hop + m.hv * dt, -3, 22); m.rot += Math.sin(m.ph * 6) * e.level * .9 * dt * 4; } else { m.hop *= .9; }
        const breath = .5 + .5 * Math.sin(m.ph * (m.on === 'cloth' ? 1.1 : .8)); m.open += ((m.on === 'cloth' ? .62 + .38 * breath * (1 - e.level) + e.level * .3 * Math.sin(m.ph * 24) : .42 + .56 * breath) - m.open) * Math.min(1, dt * 8);
        m.wait -= dt * (e.light < .15 ? 6 : m.on === 'hand' ? .12 : .35 + e.level * .2); if (m.on === 'knob' && Math.abs(e.dialSpeed) > 5) this.scare(m, m.u - 193, m.v + 223); if (m.wait < 0) { if (e.light < .15) { m.st = 'leave'; m.on = null; } else this.scare(m, m.r() - .5, .8, .5); } continue;
      }
      let tu, tv, pull = 5; m.fear = Math.max(0, (m.fear ?? 0) - dt);
      if (m.st === 'leave') { tu = -240 + m.spin * 260; tv = 900; if (m.v > 760) { m.gone = 1; continue; } }
      else if (m.goal) { const q = this.perch(m.goal, m, e); if (!q) { m.goal = null; continue; } tu = q.u; tv = q.v; pull = 9; const d = Math.hypot(tu - m.u, tv - m.v); if (d < 24) { m.st = 'sit'; m.on = m.goal; m.goal = null; m.wait = (m.on === 'cloth' ? 6 : 8) + m.r() * 10; m.vu = m.vv = 0; if (m.on === 'aerial') m.wait += 14; this.onland(m); continue; } }
      else { const a = Math.atan2(m.v - 178, m.u) + m.spin * .8, R = m.rad * (1 + .25 * Math.sin(m.ph * .9)); tu = Math.cos(a) * R; tv = 178 + Math.sin(a) * R * .95; m.wait -= dt; if (m.wait < 0 && !m.fear) { const free = ['needle', 'cloth', 'cloth', 'aerial', 'aerial', 'bezel', 'bezel', 'knob', 'shoulder'].filter(p => !this.list.some(o => o !== m && (o.on === p || o.goal === p)) || p === 'cloth' && this.sitting('cloth').length < 2); m.goal = free[Math.floor(m.r() * free.length)] ?? null; if (m.goal) this.place(m); m.wait = 3; } if (P?.still > 1.1 && !P.over && this.hand == null && near < 420 && !m.fear && !this.list.some(o => o.on === 'hand' || o.goal === 'hand')) m.goal = 'hand'; }
      const n = m.fear ? 1.8 : 1, w = this.calm ? .4 : 1; m.vu += ((tu - m.u) * pull * .7 + Math.sin(m.ph * 7.3 + m.seed) * 520 * n * w - m.vu * 2.6) * dt; m.vv += ((tv - m.v) * pull * .7 + Math.cos(m.ph * 8.9 + m.seed) * 560 * n * w - m.vv * 2.6) * dt; const sp = Math.hypot(m.vu, m.vv), mx = (m.goal ? 300 : 380) * (this.calm ? .5 : 1) * (m.fear ? 1.7 : 1); if (sp > mx) { m.vu *= mx / sp; m.vv *= mx / sp; } m.u += m.vu * dt; m.v += m.vv * dt;
      const h = Math.atan2(m.vu, m.vv), d = mod(h - m.rot + Math.PI, TAU) - Math.PI; m.rot += d * Math.min(1, dt * 5); m.open = .5 + .5 * Math.cos(m.ph * (this.calm ? 16 : 46 / m.size)) * .95; m.hop *= .9;
    }
    this.list = this.list.filter(m => !m.gone);
  }
  place(m) { m.a = m.r() * TAU; m.q = Math.sqrt(m.r()); m.f = .55 + m.r() * .35; }
}
