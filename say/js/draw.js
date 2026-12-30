// Letterforms, flat colour, no gradients. Letters are redrawn from their outlines every frame so they can bend.
import { DEFS } from './words.js';
import { setLine, CAP } from './type.js';
export const PAL = {
  day: { bg: '#FFB3C7', ink: '#C4122F', acc: '#1A3BBF', floor: '#F78BA8', drop: '#1A3BBF' },
  hot: { bg: '#FFC21A', ink: '#D3230F', acc: '#6B1020', floor: '#F79F0B', drop: '#1C4FC4' },
  cold: { bg: '#C9E8F4', ink: '#123C9C', acc: '#D42A1E', floor: '#9FD0E6', drop: '#2C66D8' },
  wet: { bg: '#6FC3E0', ink: '#0C2C66', acc: '#A8102F', floor: '#47A8CB', drop: '#1550B8' },
  night: { bg: '#17306B', ink: '#FFC4D3', acc: '#FFD34D', floor: '#0F2352', drop: '#7FC4F2' },
  green: { bg: '#B5DE94', ink: '#0F4A2E', acc: '#C81D3A', floor: '#8CC46A', drop: '#1657B8' },
  grey: { bg: '#D5DAE0', ink: '#1D2B3A', acc: '#D3230F', floor: '#B4BDC7', drop: '#2358B0' },
  love: { bg: '#E8324A', ink: '#FFDDE4', acc: '#3A0A1E', floor: '#C41D36', drop: '#8FD3FF' },
};
const FIRE = ['#FF4B1F', '#FFD12E'], PAPER = '#FFFFFF';
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const memo = new Map();
const mixc = (a, b, t) => { if (t <= .01) return a; const q = Math.round(t * 24), k = a + b + q; let r = memo.get(k); if (!r) { const A = rgb(a), B = rgb(b); r = '#' + A.map((v, i) => Math.round(v + (B[i] - v) * q / 24).toString(16).padStart(2, '0')).join(''); if (memo.size > 3000) memo.clear(); memo.set(k, r); } return r; };
export { mixc };

export function makeDraw(ctx) {
  const D = { pal: { ...PAL.day }, from: null, wipe: 1, wx: 0, wy: 0, sel: null, t: 0 };
  D.setPal = (name, x, y, instant) => { const n = PAL[name]; if (!n || n.bg === D.pal.bg) return false; D.from = { ...D.pal }; D.pal = { ...n }; D.wipe = instant ? 1 : 0; D.wx = x; D.wy = y; return true; };
  const col = c => c && c[0] === '#' ? c : D.pal[c] || D.pal.ink;
  const TL = [0, 0], TR = [0, 0], BL = [0, 0], BR = [0, 0];

  function corners(l, W) { // the letter's four corners after its pose, its word's squash and any mirror
    const w = l.word, b = l.body, k = W.z(w), p = l.pose, cap = CAP * k * l.s, ww = l.w * k * l.sc, hh = l.h * k * l.sc, sq = b ? b.sq : 0, sx = 1 + sq, sy = 1 - sq, oy = l.oy * k, ox = l.ox * k;
    const bc = Math.cos(b ? b.a : l.a), bs = Math.sin(b ? b.a : l.a), a = l.oa + p.a, c = Math.cos(a), s = Math.sin(a), hy = b ? b.hy : 0;
    const f = w.flip ? -1 : 1;
    for (const [q, u, v] of [[TL, -.5, -.5], [TR, .5, -.5], [BL, -.5, .5], [BR, .5, .5]]) {
      let x = u * ww * p.sx, y = v * hh * p.sy; x += (p.sk || 0) * -(y - hh / 2) ; const X = x * c - y * s, Y = x * s + y * c;
      let lx = (ox + p.x * cap + X) * sx * f, ly = hy - (hy - (oy + p.y * cap + Y)) * sy; q[0] = b.x + lx * bc - ly * bs; q[1] = b.y + lx * bs + ly * bc;
    }
    return [TL[0], TL[1], TR[0], TR[1], BR[0], BR[1], BL[0], BL[1]];
  }
  function skin(w, Q, W) { // chains share edges, so the word stretches as one piece
    const m = w.mains.filter(l => !l.gone); for (let i = 1; i < m.length; i++) { const a = Q.get(m[i - 1]), b = Q.get(m[i]); if (!a || !b) continue; const g = Math.max(2, 26 * W.z(w)); for (const [ai, bi] of [[2, 0], [4, 6]]) { const dx = b[bi] - a[ai], dy = b[bi + 1] - a[ai + 1], L = Math.hypot(dx, dy) || 1, mx = (a[ai] + b[bi]) / 2, my = (a[ai + 1] + b[bi + 1]) / 2, ux = dx / L, uy = dy / L, h = Math.min(g, L) / 2; a[ai] = mx - ux * h; a[ai + 1] = my - uy * h; b[bi] = mx + ux * h; b[bi + 1] = my + uy * h; } }
  }
  function trace(l, q, t) {
    const p = l.pose, bend = p.k || p.m, cmds = bend ? l.g.fine : l.g.cmds, m = p.m || 0, k = p.k || 0, h = Math.hypot(q[6] - q[0], q[7] - q[1]), wd = Math.hypot(q[2] - q[0], q[3] - q[1]);
    const P = (u, v) => { if (k) { const U = u, V = v; u += (U - .5) * Math.sin(V * Math.PI) * .2 * k; v += (V - .5) * Math.sin(U * Math.PI) * .13 * k; } const a = (1 - u) * (1 - v), b = u * (1 - v), c = u * v, d = (1 - u) * v; X = a * q[0] + b * q[2] + c * q[4] + d * q[6]; Y = a * q[1] + b * q[3] + c * q[5] + d * q[7]; if (m) { const z = Math.max(0, (v - .35) / .65); Y += h * m * z * z * (.2 + .34 * Math.max(0, Math.sin(u * 8.5 + l.i * 2.1 + l.word.id))) ; X += wd * m * .035 * Math.sin(v * 7 + l.i + t); } };
    let X = 0, Y = 0; ctx.beginPath();
    for (const c of cmds) { const n = c.n; if (c.t === 'M') { P(n[0], n[1]); ctx.moveTo(X, Y); } else if (c.t === 'L') { P(n[0], n[1]); ctx.lineTo(X, Y); } else if (c.t === 'Q') { P(n[0], n[1]); const x1 = X, y1 = Y; P(n[2], n[3]); ctx.quadraticCurveTo(x1, y1, X, Y); } else if (c.t === 'C') { P(n[0], n[1]); const a = X, b = Y; P(n[2], n[3]); const e = X, f = Y; P(n[4], n[5]); ctx.bezierCurveTo(a, b, e, f, X, Y); } else ctx.closePath(); }
  }
  const at = (q, u, v) => [(1 - u) * (1 - v) * q[0] + u * (1 - v) * q[2] + u * v * q[4] + (1 - u) * v * q[6], (1 - u) * (1 - v) * q[1] + u * (1 - v) * q[3] + u * v * q[5] + (1 - u) * v * q[7]];
  const dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, 7); ctx.fill(); };
  const poly = pts => { ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.fill(); };
  const any = (w, k) => w.defs.some(d => d[k]);
  function letterColour(w, l, base) {
    let c = base; if (any(w, 'poles') && l.main && l.i >= w.mains.length / 2 === (w.p.mag > 0)) c = col('acc'); if (any(w, 'stripes') && l.i % 2) c = col('acc'); if (!l.main && !w.hex) c = base;
    if (l.T > .35 && w.p.iron && !w.p.hot) c = mixc(c, '#FF6A1A', Math.min(.9, (l.T - .35))); if (l.burn > 0) c = mixc(c, '#2A1512', Math.min(1, l.burn * 1.3)); if (l.ice) c = mixc(c, PAPER, .55); if (w.p.cold && w.key !== 'snow') c = mixc(c, PAPER, .1); return c;
  }
  function flame(l, q, t, big = 1) { // fat tongues standing behind the letter
    const w = Math.hypot(q[2] - q[0], q[3] - q[1]), H = Math.hypot(q[6] - q[0], q[7] - q[1]) * big, n = Math.max(1, Math.round(w / (H * .42))); for (const [c, sc] of [[FIRE[0], 1], [D.pal.bg === PAL.hot.bg ? '#FF8A1F' : FIRE[1], .55]]) { ctx.fillStyle = c; for (let i = 0; i < n; i++) { const [x, y] = at(q, (i + .5) / n, .35), r = w / n * .66 * (.6 + .4 * sc), h = H * sc * (.85 + .3 * Math.sin(t * 8 + i * 2.3 + l.i * 1.7) + .14 * Math.sin(t * 19 + i * 4 + l.i)) + H * .3, tip = x + Math.sin(t * 6 + i * 1.9 + l.i) * r * .55; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.bezierCurveTo(x - r * 1.1, y - h * .45, tip - r * .1, y - h * .5, tip, y - h); ctx.bezierCurveTo(tip + r * .35, y - h * .6, x + r * 1.15, y - h * .4, x + r, y); ctx.closePath(); ctx.fill(); } }
  }
  function eyes(w, Q, W, n) {
    const m = w.mains.filter(l => !l.gone), l = w.face < 0 || n === 2 ? m[0] : m.at(-1), q = Q.get(l); if (!q) return; const r = Math.max(3, CAP * W.z(w) * .125), t = w.t; const asleep = w.p.energy < .4, you = w.look === 'you', bl = (t + w.id * 1.7) % 3.7 < .12 ? .1 : asleep ? .3 : 1;
    const pts = n === 1 ? [[.3, .16], [.72, .16]] : [[.3, .15], [.74, .15]]; const ca = Math.cos(l.a), sa = Math.sin(l.a);
    for (const [u, v] of pts) { const [x, y] = at(q, u, v); ctx.save(); ctx.translate(x, y); ctx.rotate(l.a); ctx.scale(1, bl); ctx.fillStyle = PAPER; dot(0, 0, r); let dx = 0, dy = 0; if (!you) { const T = w.look && typeof w.look === 'object' && Number.isFinite(w.look.x) ? w.look : { x: x + Math.sin(t * .6) * 200, y: y + 30 }; const X = T.x - x, Y = T.y - y, L = Math.hypot(X, Y) || 1, g = r * .42; dx = (X * ca + Y * sa) / L * g; dy = (-X * sa + Y * ca) / L * g; } ctx.fillStyle = '#14181F'; if (w.key === 'cat' || w.key === 'snake') { ctx.beginPath(); ctx.ellipse(dx, dy, r * (you ? .5 : .3), r * .78, 0, 0, 7); ctx.fill(); } else dot(dx, dy, r * (you ? .66 : .54)); ctx.restore(); if (asleep) { ctx.strokeStyle = D.pal.bg; ctx.lineWidth = r * .3; } }
  }
  function word(w, W) {
    const base = w.hex || col(w.tint || w.col), Q = new Map(), t = w.t, ls = w.letters.filter(l => !l.gone && l.body); if (!ls.length) return; for (const l of ls) Q.set(l, corners(l, W)); const defs = w.defs; if (w.mode === 'chain') skin(w, Q, W);
    const al = defs.reduce((a, d) => a * (d.al || 1), 1), kz = W.z(w), cap = CAP * kz, b0 = w.bodies[0]; ctx.globalAlpha = 1; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (w.s.cords && b0) { ctx.strokeStyle = base; ctx.lineWidth = Math.max(2, cap * .035); const c = Math.cos(b0.a), s = Math.sin(b0.a); for (const [ax, ay, lx, ly] of w.s.cords) { ctx.beginPath(); ctx.moveTo(ax, ay - 4); ctx.lineTo(b0.x + lx * c - ly * s, b0.y + lx * s + ly * c + 4); ctx.stroke(); } }
    if (any(w, 'legs')) { ctx.strokeStyle = base; ctx.lineWidth = Math.max(3, cap * .07); for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const x = w.x + sd * w.wid * .46, y = w.y - cap * .2 + i * cap * .15, r = Math.sin((w.s.gait || 0) * 2 + i * 1.7 + sd) * cap * .06; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sd * cap * (.3 + .06 * i), y - cap * (.34 - i * .16) + r); ctx.lineTo(x + sd * cap * (.52 + .04 * i), y + cap * (.1 + i * .16) + r); ctx.stroke(); } }
    if (any(w, 'rays')) { ctx.save(); ctx.translate(w.x, w.y); ctx.fillStyle = base; const n = 22, fl = w.s.flare = (w.s.flare || 0) * .95; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + t * .16, ex = w.wid * .5 + cap * .22, ey = cap * .5 + cap * .24, c = Math.cos(a), s = Math.sin(a), r = 1 / Math.sqrt((c / ex) ** 2 + (s / ey) ** 2), L = r + cap * (.26 + .08 * Math.sin(t * 3 + i * 2)) * (1 + fl); const W2 = .055; ctx.beginPath(); ctx.moveTo(Math.cos(a - W2) * r, Math.sin(a - W2) * r); ctx.lineTo(c * L, s * L); ctx.lineTo(Math.cos(a + W2) * r, Math.sin(a + W2) * r); ctx.fill(); } ctx.restore(); }
    if (any(w, 'petals')) { const o = w.mains.find(l => /[oOeE0]/.test(l.ch) && !l.gone) || w.mains.find(l => !l.gone), q = Q.get(o); if (q) { const [x, y] = at(q, .5, .5), r = cap * .3; ctx.fillStyle = col('acc'); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + Math.sin(t) * .15; dot(x + Math.cos(a) * r * 1.75, y + Math.sin(a) * r * 1.75, r * .82); } } }
    if (any(w, 'tail')) { const l = w.face < 0 ? w.mains.filter(l => !l.gone).at(-1) : w.mains.find(l => !l.gone), q = Q.get(l), sd = w.face < 0 ? 1 : -1; if (q) { const [x, y] = at(q, sd > 0 ? .8 : .2, .8), s = Math.sin((w.s.tail || t) * 1.3), z = cap; ctx.strokeStyle = base; ctx.lineWidth = z * (w.key === 'mouse' ? .06 : .15); ctx.beginPath(); ctx.moveTo(x, y); if (w.key === 'dog') ctx.quadraticCurveTo(x + sd * z * .5, y - z * .1, x + sd * z * (.62 + s * .16), y - z * (.7 - Math.abs(s) * .1)); else ctx.bezierCurveTo(x + sd * z * .6, y + z * .1, x + sd * z * .5, y - z * .6, x + sd * z * (.72 + s * .16), y - z * (.78 + s * .1)); ctx.stroke(); } }
    if (any(w, 'button') && b0) { const d = w.s.d || 0; ctx.save(); ctx.translate(b0.x, b0.y); ctx.rotate(b0.a); ctx.fillStyle = col('acc'); const W2 = w.layW * kz / 2, H2 = cap / 2; ctx.beginPath(); ctx.roundRect(-W2 - 26, -H2 * .1, W2 * 2 + 52, H2 * 1.1, 14); ctx.fill(); ctx.restore(); }
    if (any(w, 'keys')) for (const l of w.mains) { const q = Q.get(l); if (!q) continue; const [a, b] = at(q, -.03, -.1), [c, d] = at(q, 1.03, -.1), [e, f] = at(q, 1.03, 1.0), [g, h] = at(q, -.03, 1.0); ctx.fillStyle = l.key > .3 ? D.pal.floor : PAPER; poly([[a, b], [c, d], [e, f], [g, h]]); }
    if (any(w, 'string') && !w.s.pop && !W.joints.some(j => j.a.word === w || j.b.word === w)) { const x = w.x, y = w.bb.y1 - 4, sl = Math.max(0, Math.min(cap * 1.25, W.h - y - 6)); ctx.strokeStyle = base; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y); const s = Math.sin(t * 2) * 12 - w.vx * .06; ctx.bezierCurveTo(x + s, y + sl * .33, x - s, y + sl * .66, x + s * .7, y + sl); ctx.stroke(); ctx.fillStyle = base; poly([[x - 7, y + 10], [x + 7, y + 10], [x, y - 4]]); }
    for (const l of ls) { const q = Q.get(l); if (l.fire) flame(l, q, W.t, .8); else if (any(w, 'flames') && l.main) flame(l, q, W.t, 1.05 * (1 - Math.min(.8, l.wet))); }
    if (al === 1 && !any(w, 'outline')) { ctx.strokeStyle = D.pal.bg; ctx.lineWidth = Math.max(4, cap * .055); for (const l of ls) if (l.pose.al === 1 && !(l.pose.split > .01)) { trace(l, Q.get(l), t); ctx.stroke(); } } // a knockout edge, so words that touch stay readable
    for (const l of ls) {
      const q = Q.get(l), p = l.pose, c = letterColour(w, l, base); ctx.globalAlpha = Math.min(1, al * p.al); ctx.fillStyle = c;
      if (p.split > .01) { const e = p.split, n = 5; for (const sd of [-1, 1]) { ctx.save(); const go = sd < 0 ? -.7 : .06, dx = (q[6] - q[0]) * go * e, dy = (q[7] - q[1]) * go * e; ctx.translate(dx, dy); const r = sd < 0 ? [at(q, -.2, -.3), at(q, 1.2, -.3), at(q, 1.2, .5), at(q, -.2, .5)] : [at(q, -.2, .5), at(q, 1.2, .5), at(q, 1.2, 1.3), at(q, -.2, 1.3)]; ctx.beginPath(); r.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])); ctx.clip(); trace(l, q, t); ctx.fill(); ctx.restore(); ctx.fillStyle = col('acc'); for (let i = 0; i < n; i++) { const a = at(q, (i + (sd > 0 ? .5 : 0)) / n, .5 + sd * .01), b = at(q, (i + (sd > 0 ? 1 : .5)) / n, .5 + sd * .09); ctx.fillRect(Math.min(a[0], b[0]) + dx, Math.min(a[1], b[1]) + dy, Math.abs(b[0] - a[0]) + 1, Math.abs(b[1] - a[1]) + 1); } ctx.fillStyle = c; } continue; }
      trace(l, q, t);
      if (any(w, 'outline')) { ctx.save(); ctx.globalAlpha *= .4; ctx.fillStyle = PAPER; ctx.fill(); ctx.restore(); ctx.strokeStyle = c; ctx.lineWidth = Math.max(2, cap * .035) * (l.main ? 1 : .6); ctx.stroke(); } else ctx.fill();
      if (w.fat > .004) { ctx.strokeStyle = c; ctx.lineWidth = cap * w.fat; ctx.stroke(); }
      if ((any(w, 'gloss') || any(w, 'outline')) && l.main) { ctx.save(); ctx.clip(); ctx.globalAlpha *= .5; ctx.fillStyle = PAPER; poly([at(q, .1, -.05), at(q, .34, -.05), at(q, .02, .6), at(q, -.2, .6)]); poly([at(q, .5, -.05), at(q, .58, -.05), at(q, .2, .8), at(q, .1, .8)]); ctx.restore(); }
      if (l.wet > .3 && !w.p.moist && !any(w, 'outline')) { ctx.fillStyle = mixc(D.pal.drop, PAPER, .35); for (let i = 0; i < 2; i++) { const v = (l.i * .37 + i * .43 + W.t * .09 * (1 + i * .3)) % 1, [x, y] = at(q, .22 + i * .5, v); dot(x, y, cap * .035); } }
    }
    ctx.globalAlpha = al;
    if (any(w, 'cracks') && w.s.cr) { ctx.strokeStyle = D.pal.bg; ctx.lineWidth = Math.max(2, cap * .035); for (let i = 0; i < Math.min(3, w.s.cr); i++) { const l = w.mains[i % w.mains.length], q = Q.get(l); if (!q) continue; ctx.beginPath(); for (let j = 0; j < 6; j++) { const [x, y] = at(q, .3 + .3 * ((j + i) % 2) + i * .06, j / 5); j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke(); } }
    if (any(w, 'bar') && b0 && w.s.b > .02) { ctx.save(); ctx.translate(b0.x, b0.y); ctx.rotate(b0.a); ctx.fillStyle = col('acc'); const W2 = w.layW * kz + 20; ctx.fillRect(-W2 / 2, -cap * .56, W2 * w.s.b, cap * 1.12); ctx.restore(); }
    if (any(w, 'beak')) { const l = (w.face ?? 1) > 0 ? w.mains.filter(l => !l.gone).at(-1) : w.mains.find(l => !l.gone), q = Q.get(l); if (q) { const r = cap * .1, [x, y] = at(q, 1, .26); ctx.fillStyle = D.pal.acc === base ? D.pal.ink : D.pal.acc; poly([[x - 2, y - r], [x + r * 2.6, y + r * .3], [x - 2, y + r * 1.4]]); } }
    if (any(w, 'tongue') && w.s.tg > 0) { const l = w.s.dir > 0 ? w.mains.at(-1) : w.mains[0], q = Q.get(l), sd = w.s.dir > 0 ? 1 : -1; if (q) { const [x, y] = at(q, sd > 0 ? 1 : 0, .4); ctx.strokeStyle = col('acc'); ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + sd * cap * .26, y); ctx.lineTo(x + sd * cap * .38, y - 7); ctx.moveTo(x + sd * cap * .26, y); ctx.lineTo(x + sd * cap * .38, y + 7); ctx.stroke(); } }
    const ey = Math.max(...defs.map(d => d.eyes || 0)); if (ey) eyes(w, Q, W, ey);
    if (w.s.bolt > 0) { ctx.strokeStyle = FIRE[1]; for (const [c, lw] of [[PAPER, 15], [FIRE[1], 8]]) { ctx.strokeStyle = c; ctx.lineJoin = 'miter'; ctx.lineWidth = lw * w.s.bolt / .34; ctx.beginPath(); w.s.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); } }
    ctx.globalAlpha = 1;
  }
  function part(p, W) {
    if (p.t < 0) return; const u = p.t / p.life, s = p.size, f = 1 - u; ctx.save(); ctx.translate(p.x, p.y);
    if (p.kind === 'echo') { ctx.restore(); const w = p.word; if (w.dead) return; ctx.save(); const q = .84 ** p.size, cp = CAP * W.z(w); ctx.globalAlpha = f; ctx.translate(w.x, w.y - (1 - q) * cp * 5.2 - Math.min(1, u * 8) * 4); ctx.scale(q, q); ctx.translate(-w.x, -w.y); ctx.strokeStyle = col(w.col); ctx.lineWidth = 3; for (const l of w.letters) if (!l.gone && l.body) { trace(l, corners(l, W), 0); ctx.stroke(); } ctx.restore(); return; }
    ctx.fillStyle = col(p.col); ctx.strokeStyle = col(p.col);
    switch (p.kind) {
      case 'drop': { ctx.fillStyle = p.col[0] === '#' ? p.col : D.pal.drop; const v = Math.hypot(p.vx, p.vy), a = Math.atan2(p.vy, p.vx); ctx.rotate(a); ctx.beginPath(); ctx.ellipse(0, 0, s * (1 + Math.min(1.6, v / 500)), s * .72, 0, 0, 7); ctx.fill(); break; }
      case 'flake': ctx.rotate(p.a); ctx.strokeStyle = PAPER; ctx.lineWidth = s * .34; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { ctx.rotate(Math.PI / 3); ctx.beginPath(); ctx.moveTo(-s, 0); ctx.lineTo(s, 0); ctx.stroke(); } break;
      case 'spark': ctx.fillStyle = D.pal.bg === PAL.hot.bg ? (u < .5 ? FIRE[0] : D.pal.acc) : u < .5 ? FIRE[1] : FIRE[0]; ctx.rotate(p.a); ctx.fillRect(-s * f, -s * f, s * 2 * f, s * 2 * f); break;
      case 'ash': ctx.fillStyle = '#2A1512'; ctx.globalAlpha = f; ctx.rotate(p.a); ctx.fillRect(-s, -s * .4, s * 2, s * .8); break;
      case 'steam': case 'dust': ctx.fillStyle = p.kind === 'steam' ? PAPER : D.pal.floor; ctx.globalAlpha = p.kind === 'steam' ? f * .75 : 1; dot(0, 0, s * (p.kind === 'steam' ? .5 + u : f)); break;
      case 'bubble': ctx.lineWidth = 2.5; ctx.strokeStyle = PAPER; ctx.beginPath(); ctx.arc(0, 0, s * (.7 + u * .4), 0, 7); ctx.stroke(); break;
      case 'star': { ctx.fillStyle = D.pal.acc; ctx.rotate(p.a * .2); const r = s * Math.sin(Math.min(1, u) * Math.PI); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .3 : r; ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q); } ctx.fill(); break; }
      case 'shard': ctx.globalAlpha = .75; ctx.fillStyle = PAPER; ctx.rotate(p.a); poly([[-s, s * .4], [s * .2, -s], [s, s * .6]]); break;
      case 'shell': ctx.fillStyle = PAPER; ctx.rotate(p.a); ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI); ctx.lineTo(-s * .4, -s * .4); ctx.lineTo(0, 0); ctx.lineTo(s * .4, -s * .4); ctx.fill(); break;
      case 'petal': ctx.fillStyle = D.pal.acc; ctx.rotate(p.a); ctx.beginPath(); ctx.ellipse(0, 0, s, s * .5, 0, 0, 7); ctx.fill(); break;
      case 'feather': ctx.rotate(Math.sin(p.t * 4) * .7); ctx.beginPath(); ctx.ellipse(0, 0, s, s * .32, 0, 0, 7); ctx.fill(); break;
      case 'heart': { ctx.fillStyle = D.pal.acc; const r = s * Math.min(1, u * 6) * (u > .8 ? (1 - u) * 5 : 1); ctx.rotate(Math.sin(p.t * 5 + p.a) * .2); ctx.beginPath(); ctx.moveTo(0, r); ctx.bezierCurveTo(-r * 1.7, -r * .2, -r * .8, -r * 1.4, 0, -r * .45); ctx.bezierCurveTo(r * .8, -r * 1.4, r * 1.7, -r * .2, 0, r); ctx.fill(); break; }
      case 'ring': ctx.lineWidth = 9 * f; ctx.beginPath(); ctx.arc(0, 0, s * (.25 + u * 1.1), 0, 7); ctx.stroke(); break;
      case 'streak': { ctx.globalAlpha = Math.sin(u * Math.PI) * .9; ctx.fillStyle = PAPER; const d = p.vx < 0 ? 1 : -1; ctx.fillRect(Math.min(0, d * s * 1.6), -1.5, s * 1.6, 3); break; }
      case 'letter': { const g = setLine(p.ch).letters[0]; if (g) { const e = s / 1000, w = g.w * e, h = g.h * e; ctx.rotate(p.ch === 'z' ? Math.sin(p.t * 3) * .2 : p.a); ctx.globalAlpha = Math.min(1, f * 3); const q = [-w / 2, -h / 2, w / 2, -h / 2, w / 2, h / 2, -w / 2, h / 2]; trace({ g: g.g, pose: {}, word: { id: 0 }, i: 0 }, q, 0); ctx.fill(); } break; }
    }
    ctx.restore();
  }
  D.frame = (W, vw, vh, dt, line) => {
    D.t += dt; const P = D.pal; ctx.globalAlpha = 1; ctx.fillStyle = D.wipe < 1 ? D.from.bg : P.bg; ctx.fillRect(0, 0, vw, vh);
    const R = Math.hypot(vw, vh) * 1.05, ground = c => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(-20, vh + 30); const n = W.dents.length; for (let i = 0; i < n; i += 1) { const x = i / (n - 1) * vw; let y = W.h + W.dents[i]; if (W.swell) y -= W.swell.a * Math.exp(-(((x - W.swell.x) / 90) ** 2)); if (!i) ctx.lineTo(-20, y); ctx.lineTo(x, y); } ctx.lineTo(vw + 20, W.h + W.dents[n - 1]); ctx.lineTo(vw + 20, vh + 30); ctx.fill(); };
    ctx.save(); if (W.shake > .3 && !W.reduced) ctx.translate((Math.random() - .5) * W.shake, (Math.random() - .5) * W.shake);
    if (D.wipe < 1) { ground(D.from.floor); D.wipe = Math.min(1, D.wipe + dt / (W.reduced ? .01 : .55)); const e = 1 - (1 - D.wipe) ** 2.4; ctx.save(); ctx.beginPath(); ctx.arc(D.wx, D.wy, R * e, 0, 7); ctx.clip(); ctx.fillStyle = P.bg; ctx.fillRect(-30, -30, vw + 60, vh + 60); ground(P.floor); ctx.restore(); } else ground(P.floor);
    if (W.flash > 0) { W.flash -= dt; if (!W.reduced) { ctx.fillStyle = PAPER; ctx.fillRect(-30, -30, vw + 60, W.h + 30); } }
    const ws = W.words; for (const w of ws) if (w.under) word(w, W);
    for (const w of ws) if (!w.under && !w.p.ghost) word(w, W);
    for (const j of W.joints) if (j.draw) { const a = W.anchor(j.a, j.au), b = W.anchor(j.b, j.bu); ctx.strokeStyle = P.acc; ctx.lineWidth = 5; ctx.lineCap = 'round'; const L = Math.hypot(a[0] - b[0], a[1] - b[1]), sag = Math.max(0, j.len - L) * .6; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + sag, b[0], b[1]); ctx.stroke(); ctx.fillStyle = P.acc; dot(a[0], a[1], 8); dot(b[0], b[1], 8); }
    for (const w of ws) if (!w.under && w.p.ghost) word(w, W);
    if (W.water > 1) { ctx.globalAlpha = .62; ctx.fillStyle = P.drop; ctx.beginPath(); ctx.moveTo(-20, W.h + 60); for (let x = -20; x <= vw + 20; x += 14) ctx.lineTo(x, W.surf(x)); ctx.lineTo(vw + 20, W.h + 60); for (let i = W.dents.length - 1; i >= 0; i -= 2) ctx.lineTo(i / (W.dents.length - 1) * vw, W.h + W.dents[i]); ctx.fill(); ctx.globalAlpha = 1; }
    for (const p of W.parts) part(p, W); if (D.sel && !D.sel.dead) { const w = D.sel, x = Math.max(4, w.bb.x0 - 9), y = w.bb.y0 - 9, X = Math.min(vw - 4, w.bb.x1 + 9); for (const [c, t] of [[P.bg, 11], [P.acc, 5]]) { ctx.strokeStyle = c; ctx.lineWidth = t; ctx.lineJoin = 'round'; ctx.strokeRect(x, y, X - x, w.hgt + 18); } } if (line) typed(line, W, vw); ctx.restore();
  };
  // The line being typed: same letters, same size they will have when they drop.
  function typed(line, W, vw) {
    if (line.ghost) { const G = setLine(line.ghost), e = Math.min(line.em, vw * .8 / G.width * 1000) / 1000, x = (vw - G.width * e) / 2; ctx.fillStyle = D.pal.floor; for (const g of G.letters) { const w = g.w * e, h = g.h * e, X = x + g.x * e, Y = line.y + g.y * e; trace({ g: g.g, pose: {}, word: { id: 0 }, i: 0 }, [X - w / 2, Y - h / 2, X + w / 2, Y - h / 2, X + w / 2, Y + h / 2, X - w / 2, Y + h / 2], 0); ctx.fill(); } line.x = x - 10; line.em = e * 1000; }
    const c = D.pal.ink; ctx.fillStyle = c; ctx.lineJoin = 'round'; ctx.strokeStyle = D.pal.bg; ctx.lineWidth = Math.max(8, line.em * .12); const L = line.lay, e = line.em / 1000, x0 = line.x, y0 = line.y;
    for (const pass of [0, 1]) L.letters.forEach((g, i) => { const a = line.age[i] ?? 1, s = W.reduced ? 1 : 1 + Math.exp(-a * 11) * Math.cos(a * 24) * .3, w = g.w * e * s, h = g.h * e * s, x = x0 + g.x * e, y = y0 + g.y * e; trace({ g: g.g, pose: {}, word: { id: 0 }, i: 0 }, [x - w / 2, y - h / 2, x + w / 2, y - h / 2, x + w / 2, y + h / 2, x - w / 2, y + h / 2], 0); pass ? ctx.fill() : ctx.stroke(); });
    if (line.caret) { ctx.fillStyle = D.pal.acc; const h = CAP * e; ctx.fillRect(x0 + line.caretX * e + (L.letters.length ? 8 : -line.em * .035), y0 - h * 1.06, Math.max(5, line.em * .07), h * 1.12); }
  }
  return D;
}
