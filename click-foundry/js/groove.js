// The force curve, carved into the bench. A ball bearing sits in it and shows where the piece is.
// Press moulds show force against travel. Everything that clicks between places shows the hills it has to climb.
import { pressForce, valley } from './physics.js'; import { clamp } from './materials.js';
const X0 = 28, W = 264, Y0 = 172, H = 140, FMAX = 2.6, CX = 160, NS = 'http://www.w3.org/2000/svg';
const el = (p, t, a) => { const e = p.appendChild(document.createElementNS(NS, t)); for (const k in a) e.setAttribute(k, a[k]); return e; };
const yF = f => Y0 - f / FMAX * H;
const gap = d => (d.stops ? 620 : 1500) / d.n;
const hill = (d, u) => { const w = u <= d.p ? u / d.p : (1 - u) / (1 - d.p); return .5 - .5 * Math.cos(Math.PI * clamp(w, 0, 1)); };

export class Groove {
  constructor(svg, on) {
    this.svg = svg; this.on = on; this.d = null; svg.innerHTML = '';
    const g = svg.appendChild(document.createElementNS(NS, 'defs')); g.innerHTML = '<radialGradient id="ball" cx=".36" cy=".3" r=".75"><stop offset="0" stop-color="#fff"/><stop offset=".25" stop-color="#cfe0dc"/><stop offset=".62" stop-color="#6d8a84"/><stop offset=".85" stop-color="#2f4a45"/><stop offset="1" stop-color="#8fb0a8"/></radialGradient><clipPath id="gc"><rect x="4" y="-10" width="312" height="214" rx="16"/></clipPath>';
    const c = el(svg, 'g', { 'clip-path': 'url(#gc)' });
    this.cuts = [['#5fc09b', 24, 2.5], ['#06412f', 22, 0], ['#0a5a43', 13, 3]].map(([s, w, dy]) => el(c, 'path', { class: 'cut', stroke: s, 'stroke-width': w, transform: `translate(0 ${dy})` }));
    this.lab = el(svg, 'text', { 'text-anchor': 'middle' }); this.low = el(svg, 'text', { x: 292, y: 204, 'text-anchor': 'end' }); this.low0 = el(svg, 'text', { x: 28, y: 204 });
    this.bump = this.handle('Bump: up and down for force, left and right to move it', 'bump'); this.dip = this.handle('Dip: how far it gives way', 'dip'); this.ball = this.handle('Ball: push the piece by hand', 'ball');
  }
  handle(label, kind) {
    const g = el(this.svg, 'g', { class: 'h', tabindex: 0, role: 'slider', 'aria-label': label, 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 });
    if (kind === 'ball') { el(g, 'ellipse', { cx: 2, cy: 5, rx: 11, ry: 9, fill: '#02261b', opacity: .6 }); el(g, 'circle', { r: 11, fill: 'url(#ball)' }); }
    else { el(g, 'circle', { r: kind === 'bump' ? 14 : 10, cy: 2.5, fill: '#c94863' }); el(g, 'circle', { r: kind === 'bump' ? 14 : 10, fill: '#ff9db0' }); el(g, 'path', { d: kind === 'bump' ? 'M-4-3 0-7 4-3M-4 3 0 7 4 3' : 'M-3-1.5 0-4.500 3-1.500M-3 1.500 0 4.500 3 1.500', fill: 'none', stroke: '#06382a', 'stroke-width': 2, 'stroke-linecap': 'round' }); }
    el(g, 'circle', { r: 22, class: 'hit' }); let grab = null;
    const at = e => { const r = this.svg.getBoundingClientRect(), k = 320 / r.width; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
    g.addEventListener('pointerdown', e => { e.preventDefault(); g.focus({ focusVisible: false }); g.setPointerCapture(e.pointerId); const [x, y] = at(e); grab = [x - g._x, y - g._y, x]; this.on.start?.(kind); });
    g.addEventListener('pointermove', e => { if (!grab) return; const [x, y] = at(e); this.move(kind, x - grab[0], y - grab[1], x - grab[2]); });
    const end = () => { if (grab) { grab = null; this.on.end?.(kind); } }; g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('keydown', e => { const k = { ArrowLeft: [-7, 0], ArrowRight: [7, 0], ArrowUp: [0, -7], ArrowDown: [0, 7] }[e.key]; if (!k) return; e.preventDefault(); e.stopPropagation(); if (kind === 'ball') this.on.nudge(k[0] ? k[0] / 7 : k[1] / 7); else this.move(kind, g._x + k[0], g._y + k[1], 0); });
    if (kind === 'ball') g.addEventListener('blur', () => this.on.end?.('ball')); return g;
  }
  move(kind, x, y, dx) {
    const d = this.d, F = clamp((Y0 - y) / H * FMAX, .2, 2.6);
    if (kind === 'ball') { if (d.kind === 'wheel') this.on.roll(dx / gap(d)); else this.on.push(clamp((x - X0) / W, 0, 1.05) * 1.5); return; }
    if (kind === 'dip') return this.on.change({ drop: clamp(1 - F / this.d.F0, 0, .92) });
    if (d.kind === 'wheel') { const g = clamp((x - CX) * 2, 20, 190); this.on.change({ F, n: Math.round((d.stops ? 620 : 1500) / g) }); }
    else this.on.change({ F, p: clamp((x - X0) / W, d.kind === 'flip' ? .25 : .15, .7) });
  }
  static path(pts) { return 'M' + pts.map(p => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L'); }
  draw(d, u) {
    d = this.d = { ...d, F0: d.F }; const pts = [], put = (g, x, y) => { g._x = x; g._y = y; g.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
    if (d.kind === 'wheel') {
      const g = gap(d), past = v => d.stops ? Math.max(0, -v, v - d.n + 1) : 0, y = v => past(v) ? Y0 - 164 * (1 - Math.exp(-((past(v) * 3.2) ** 2))) : yF(d.F * (.5 - .5 * Math.cos(2 * Math.PI * v)));
      for (let x = -4; x <= 324; x += 3) pts.push([x, y(u + (x - CX) / g)]); put(this.ball, CX, y(u) - 2); put(this.bump, CX + g / 2, yF(d.F)); this.lab.setAttribute('x', CX + g / 2); this.low.textContent = d.n + ' notches'; this.low0.textContent = '';
      this.ball.setAttribute('aria-valuenow', Math.round(((u % d.n) + d.n) % d.n / d.n * 100));
    } else {
      const f = d.kind === 'press' ? v => pressForce(d, v) : v => d.F * hill(d, v); for (let i = 0; i <= 66; i++) pts.push([X0 + W * i / 66, yF(f(i / 66))]);
      const v = clamp(u, 0, 1); put(this.ball, X0 + W * v, yF(f(v)) - 2); put(this.bump, X0 + W * d.p, yF(d.F)); this.lab.setAttribute('x', clamp(X0 + W * d.p, 40, 280)); this.low.textContent = (d.T * 1000).toFixed(d.T < .01 ? 1 : 0) + ' mm'; this.low0.textContent = d.kind === 'press' ? '0' : ''; this.ball.setAttribute('aria-valuenow', Math.round(v * 100));
      if (d.kind === 'press') put(this.dip, X0 + W * valley(d), yF(d.F * (1 - d.drop)));
    }
    this.dip.style.display = d.kind === 'press' ? '' : 'none'; this.lab.setAttribute('y', Math.max(8, yF(d.F) - 24)); this.lab.textContent = d.F.toFixed(2) + ' N'; this.bump.setAttribute('aria-valuenow', Math.round(d.F / FMAX * 100)); this.dip.setAttribute('aria-valuenow', Math.round(d.drop * 100));
    const s = Groove.path(pts); for (const c of this.cuts) c.setAttribute('d', s);
  }
}
