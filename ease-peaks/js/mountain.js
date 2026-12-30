// The slope itself and everything standing on it. Reads heights from the snow each frame, so all of it rides the springs.
import { INK, mix } from './palette.js'; import { rng } from './backdrop.js'; import { cableAt } from './ski.js';

export function cutMountain(G) {
  const { W, S, x0, x1 } = G, r = rng(11), ribs = [], trees = [];
  for (let x = -50; x < W + 40; x += (78 + r() * 46) * S) ribs.push({ x, l: .45 + r() * .55, w: (46 + r() * 50) * S, j: Array.from({ length: 6 }, () => (r() - .5) * 26 * S), deep: r() < .45 });
  const T = (x, h, d) => trees.push({ x, h: h * S, d: d * S, a: 0, av: 0, flip: r() < .5 });
  for (const [dx, h] of [[-176, 40], [-152, 62], [-134, 46]]) T(x0 + dx * S, h, 0);
  for (const [f, h] of [[.13, 34], [.17, 52], [.29, 40], [.44, 58], [.475, 38], [.62, 44], [.75, 56], [.785, 36], [.9, 42]]) T(x0 + (x1 - x0) * f, h, 0);
  for (const [f, h, d] of [[-.2, 54, 84], [-.155, 74, 120], [-.06, 44, 74], [.08, 62, 128], [.115, 46, 100], [.31, 50, 88], [.36, 70, 150], [.40, 50, 118], [.58, 60, 96], [.62, 44, 74], [.68, 66, 140], [.86, 52, 84], [.9, 70, 112]]) if (!G.mobile || h > 48) T(x0 + (x1 - x0) * f, h * (G.mobile ? .8 : 1), d);
  trees.sort((a, b) => a.d - b.d);
  return { ribs, trees };
}

export function tickTrees(trees, T, dt, onShed) {
  for (const t of trees) { // the ground rotates them, then they fight their way back up
    const twist = (T.vel(t.x + 12) - T.vel(t.x - 12)) / 24;
    t.av += (-120 * t.a - 7.5 * t.av) * dt; t.a += (t.av + twist * 1.1) * dt;
    t.a = Math.max(-1.1, Math.min(1.1, t.a));
    if (Math.abs(t.a) > .4 && !t.shed) { t.shed = 1; onShed(t); } if (Math.abs(t.a) < .1) t.shed = 0;
  }
}
export function drawTree(c, x, y, h, a, C, stretch = 0) {
  c.save(); c.translate(x, y); c.rotate(a); c.scale(1 - stretch * .4, 1 + stretch);
  c.fillStyle = C.rock; c.fillRect(-h * .035, -h * .12, h * .07, h * .16);
  for (let i = 0; i < 3; i++) {
    const w = h * (.27 - i * .058), b = -h * (.1 + i * .25), t = b - h * .42 + i * h * .03;
    c.fillStyle = C.tree; c.beginPath(); c.moveTo(-w, b); c.lineTo(0, t); c.lineTo(w, b); c.lineTo(w * .3, b + h * .035); c.lineTo(-w * .35, b + h * .03); c.fill();
    c.fillStyle = C.treeLit; c.beginPath(); c.moveTo(w, b); c.lineTo(0, t); c.lineTo(w * .3, b + h * .035); c.fill();
    c.fillStyle = C.snow; c.beginPath(); c.moveTo(0, t); c.lineTo(w * .62, b - h * .16 + i * .02 * h); c.lineTo(w * .3, b - h * .2); c.lineTo(w * .08, b - h * .13); c.lineTo(-w * .2, b - h * .24); c.fill();
  }
  c.restore();
}
const ridge = (c, G, T, a, b, off) => { for (let x = a; x <= b; x += 4) c.lineTo(x, T.at(x) + off); };

export function drawGhost(c, G, ghost, C) { // the pinned curve, as a second range behind this one
  if (!ghost) return; const { x0, x1, y0, D, W, S } = G, y = x => y0 + D * ghost.f((x - x0) / (x1 - x0));
  c.fillStyle = mix(C.mid, C.farSnow, .62); c.beginPath(); c.moveTo(x0 - 60 * S, y0 + 400); c.lineTo(x0 - 40 * S, y0);
  for (let x = x0; x <= x1; x += 3) c.lineTo(x, y(x)); c.lineTo(x1 + 50 * S, y0 + D); c.lineTo(W, y0 + D + 200); c.lineTo(x0, y0 + 600); c.fill();
}
export function drawGhostLine(c, G, ghost, C) {
  if (!ghost) return; const { x0, x1, y0, D, S } = G;
  c.setLineDash([2, 9 * S]); c.lineCap = 'round'; c.lineWidth = 4 * S; c.strokeStyle = INK.bottle; c.beginPath();
  for (let x = x0; x <= x1; x += 3) c.lineTo(x, y0 + D * ghost.f((x - x0) / (x1 - x0))); c.stroke(); c.setLineDash([]);
}

export function drawLift(c, G, T, tops, C) {
  const { S } = G; c.lineCap = 'round';
  for (let i = 0; i < tops.length; i++) {
    const [x, y] = tops[i], g = T.at(x);
    c.fillStyle = C.rock; c.beginPath(); c.moveTo(x - 2.2 * S, y - 5 * S); c.lineTo(x + 2.2 * S, y - 5 * S); c.lineTo(x + 5 * S, g + 12); c.lineTo(x - 5 * S, g + 12); c.fill();
    c.fillRect(x - 13 * S, y - 5 * S, 26 * S, 4 * S);
  }
  for (const o of [-5, 0]) { c.strokeStyle = o ? mix(C.rock, C.sky, .45) : C.rock; c.lineWidth = 1.6; c.beginPath(); for (let x = tops[0][0]; x <= tops.at(-1)[0]; x += 6) c.lineTo(x, cableAt(tops, x) + o * S); c.stroke(); }
}
export function drawChair(c, x, y, S, C, sway, down) {
  c.save(); c.translate(x, y); c.rotate(sway); c.scale(S, S); c.strokeStyle = down ? mix(C.rock, C.sky, .45) : C.rock; c.lineWidth = 2.2; c.lineJoin = 'round';
  c.beginPath(); c.moveTo(0, 0); c.lineTo(-7, 8); c.lineTo(-7, 32); c.lineTo(11, 32); c.stroke(); c.restore();
}
export function drawStation(c, x, g, y, S, C, dir) {
  c.save(); c.translate(x, g); c.scale(S, S); const h = (g - y) / S + 14;
  c.fillStyle = INK.bottle; c.fillRect(-20, -30, 40, 42); c.fillStyle = INK.butter; c.fillRect(-12 * dir - 5, -21, 11, 11);
  c.fillStyle = C.rock; c.fillRect(-4, -h, 8, h - 20); c.fillStyle = C.snow; c.beginPath(); c.moveTo(-27, -27); c.lineTo(-19, -39); c.lineTo(19, -39); c.lineTo(27, -27); c.fill();
  c.fillStyle = INK.cerise; c.beginPath(); c.arc(0, -h + 14, 9, 0, 7); c.fill(); c.fillStyle = C.rock; c.beginPath(); c.arc(0, -h + 14, 3, 0, 7); c.fill(); c.restore();
}

export function drawFace(c, G, M, T, C, tracks) {
  const { W, H, S, x0, x1, y0, y1 } = G, P = 30 * S;
  c.fillStyle = mix(C.snow, C.shade, .3); c.beginPath(); c.moveTo(-4, H); ridge(c, G, T, -4, W + 4, 0); c.lineTo(W + 4, H); c.fill();
  const floor = G.foreY + 30;
  for (const r of M.ribs) { // shaded gullies hang from the ridge
    const y = T.at(r.x) + P * .9, L = Math.max(40, (floor - y) * r.l), j = r.j, w = r.w, x = r.x;
    c.fillStyle = C.shade; c.beginPath(); c.moveTo(x + w * .2, y); c.lineTo(x - w * .25 + j[0], y + L * .3); c.lineTo(x + w * .08, y + L * .36); c.lineTo(x - w * .4 + j[1], y + L * .72); c.lineTo(x, y + L * .74); c.lineTo(x - w * .1 + j[2], y + L);
    c.lineTo(x + w * .75, y + L * .7); c.lineTo(x + w * .5 + j[3] * .4, y + L * .62); c.lineTo(x + w * 1.02, y + L * .36); c.lineTo(x + w * .7, y + L * .3); c.lineTo(x + w * .8 + j[4] * .4, y + L * .1); c.fill();
    if (r.deep) { c.fillStyle = C.deep; c.beginPath(); c.moveTo(x + w * .2, y + 2); c.lineTo(x - w * .25 + j[0], y + L * .3); c.lineTo(x + w * .08, y + L * .36); c.lineTo(x - w * .3 + j[1], y + L * .6); c.lineTo(x + w * .22, y + L * .4); c.lineTo(x + w * .12, y + L * .26); c.fill(); }
  }
  c.fillStyle = C.rock; // cliffs: where it is steep, the snow has slid off
  for (let x = x0 - 100 * S, i = 0; x < x1 + 20; x += 11 * S, i++) {
    const s = T.slope(x); if (s < 1.0) continue; const y = T.at(x) + P * 1.05, l = Math.min(120, (s - .8) * 34 * (1 + (i * 7 % 5) * .3)) * S;
    c.beginPath(); c.moveTo(x - 4 * S, y - 6 * S); c.lineTo(x + 10 * S, T.at(x + 10 * S) + P * 1.02); c.lineTo(x + 7 * S, y + l * .7); c.lineTo(x + 1 * S, y + l); c.fill();
  }
  // the groomed piste, tied to the exact curve
  c.fillStyle = C.snow; c.beginPath(); ridge(c, G, T, -4, W + 4, 0); for (let x = W + 4; x >= -4; x -= 4) c.lineTo(x, T.at(x) + P); c.fill();
  c.strokeStyle = C.deep; c.lineWidth = 1.5; c.beginPath(); ridge(c, G, T, -4, W + 4, P); c.stroke();
  c.lineWidth = 1.15; c.lineCap = 'round';
  for (const t of tracks) {
    c.strokeStyle = C.deep; c.globalAlpha = Math.min(1, Math.max(0, (60 - t.age) / 20));
    for (const o of [-1.4, 1.4]) { c.beginPath(); let pen = false; for (const p of t.pts) { if (p === null) { pen = false; continue; } const y = T.at(p[0]) + t.lane + p[1] + o * S; if (pen) c.lineTo(p[0], y); else c.moveTo(p[0], y); pen = true; } c.stroke(); }
  }
  c.globalAlpha = 1;
  c.setLineDash([7, 6]); c.lineWidth = 1.6; c.strokeStyle = C.rock; c.globalAlpha = .55; // start and finish heights, shown only where the curve strays past them
  for (const [y, past] of [[y1, x => T.at(x) > y1 + 4], [y0, x => T.at(x) < y0 - 4]]) { let a = null, b = null; for (let x = x0; x <= x1; x += 6) if (past(x)) { a ??= x; b = x; } if (a !== null) { c.beginPath(); c.moveTo(a, y); c.lineTo(b, y); c.stroke(); } }
  c.setLineDash([]); c.globalAlpha = 1;
}

export function drawMarkers(c, G, T, C, ms) { // piste discs every quarter of the duration
  const { x0, x1, S, mobile } = G; c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const k of [.25, .5, .75]) {
    const x = x0 + (x1 - x0) * k, y = T.at(x) + 30 * S; c.fillStyle = C.rock; c.fillRect(x - 1.5, y - 3, 3, 24 * S);
    const R = mobile ? 14 : 15; c.fillStyle = INK.white; c.beginPath(); c.arc(x, y + 24 * S + R - 2, R, 0, 7); c.fill(); c.strokeStyle = INK.cerise; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = INK.bordeaux; c.font = `700 ${ms * k >= 1000 ? 11 : 12}px "Bricolage Grotesque", sans-serif`; c.fillText(Math.round(ms * k), x, y + 24 * S + R - 1.5);
  }
}
export function drawGate(c, x, g, S, C, text) {
  c.save(); c.translate(x, g); c.scale(S, S); c.font = '800 13px "Bricolage Grotesque", sans-serif'; const w = c.measureText(text).width / 2 + 9;
  c.fillStyle = C.rock; c.fillRect(-w, -50, 3.5, 56); c.fillRect(w - 3.5, -50, 3.5, 56);
  c.fillStyle = INK.bottle; c.beginPath(); c.roundRect(-w - 3, -62, 2 * w + 6, 21, 3); c.fill(); c.fillStyle = C.snow; c.beginPath(); c.roundRect(-w - 5, -67, 2 * w + 10, 7, 4); c.fill();
  c.fillStyle = INK.white; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, -51); c.restore();
}

/** A handle: rope from its end of the run, pole through the snow, pennant on top. The ring you grab is the DOM element. */
export function drawFlag(c, G, T, h, from, t, C) {
  const { S } = G, g = T.at(h.x), low = Math.min(h.y, g) - h.tall * S, w0 = h.w * Math.max(1, S); let need = 0;
  for (const x of [G.x0, G.x1]) { // a banner in the way: the pole grows until the pennant flies over it
    const roof = T.at(x) - 67 * S, a = Math.min(h.x, h.x + h.dir * w0), b = Math.max(h.x, h.x + h.dir * w0);
    if (b > x - 40 * S && a < x + 40 * S && low + 31 > roof && low < roof + 32 * S) need = low + 35 - roof;
  }
  h.up = h.up === undefined ? need : h.up + (need - h.up) * .18;
  const top = Math.max(8, low - h.up), foot = Math.max(h.y, g + 14 * S);
  if (from) for (const [col, w] of [[INK.white, 5], [INK.cerise, 2.4]]) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(from[0], from[1]); const sag = Math.min(26, Math.hypot(h.x - from[0], h.y - from[1]) * .05) * S; c.quadraticCurveTo((from[0] + h.x) / 2, (from[1] + h.y) / 2 + sag, h.x, h.y); c.stroke(); }
  c.lineCap = 'round'; for (const [col, w] of [[INK.white, 7], [INK.bordeaux, 3.6]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(h.x, foot); c.quadraticCurveTo(h.x - h.bend * .3, (foot + top) / 2, h.x - h.bend, top); c.stroke(); }
  const fx = h.x - h.bend, dir = h.dir, fw = h.w * Math.max(1, S), fh = 27; h.box = [Math.min(fx, fx + dir * fw), top, fw, fh]; // cloth
  c.beginPath(); const wave = k => Math.sin(k * 5 - t * 6) * 3.2 * k - h.bend * dir * k * .5;
  for (let i = 0; i <= 8; i++) c.lineTo(fx + dir * fw * i / 8, top + wave(i / 8));
  c.lineTo(fx + dir * (fw - 9), top + fh / 2 + wave(.95)); for (let i = 8; i >= 0; i--) c.lineTo(fx + dir * fw * i / 8, top + fh + wave(i / 8)); c.closePath();
  c.fillStyle = INK.cerise; c.fill(); c.strokeStyle = INK.white; c.lineWidth = 1.5; c.stroke();
  c.fillStyle = INK.white; c.font = '800 15px "Bricolage Grotesque", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(h.text, fx + dir * (fw / 2 - 3), top + fh / 2 + wave(.5));
}

export function drawBubble(c, G, b) {
  const k = Math.min(1, b.t / .16), out = Math.min(1, (b.life - b.t) / .15), s = Math.max(0, Math.min(k, out)) * (1 + .12 * Math.sin(Math.min(1, b.t / .3) * Math.PI));
  if (s <= 0) return; const size = 15; c.font = `600 ${size}px "Bricolage Grotesque", sans-serif`;
  if (!b.lines) { const max = G.mobile ? 170 : 196; b.lines = []; let l = ''; for (const w of b.text.split(' ')) { if (l && c.measureText(l + ' ' + w).width > max) { b.lines.push(l); l = w; } else l = l ? l + ' ' + w : w; } b.lines.push(l); b.w = Math.max(...b.lines.map(q => c.measureText(q).width)) + 24; b.h = b.lines.length * 19 + 14; }
  const x = Math.max(b.w / 2 + 8, Math.min((G.mobile ? G.W : G.vx + 8) - b.w / 2 - 8, b.x + 20)), y = Math.max(b.h + 8, b.y - 14 - (b.up || 0)), tx = Math.max(x - b.w / 2 + 14, Math.min(x + b.w / 2 - 14, b.x));
  b.box = [x - b.w / 2, y - b.h, b.w, b.h];
  c.save(); c.translate(b.x, y + 12); c.scale(s, s); c.translate(-b.x, -y - 12);
  c.fillStyle = INK.white; c.strokeStyle = INK.bordeaux; c.lineWidth = 2; c.lineJoin = 'round';
  c.beginPath(); c.roundRect(x - b.w / 2, y - b.h, b.w, b.h, 12); c.stroke(); c.beginPath(); c.moveTo(tx - 7, y - 2); c.lineTo(b.x, y + 11 + (b.up || 0) * .8); c.lineTo(tx + 7, y - 2); c.stroke();
  c.fill(); c.beginPath(); c.roundRect(x - b.w / 2, y - b.h, b.w, b.h, 12); c.fill();
  c.fillStyle = INK.bordeaux; c.textAlign = 'left'; c.textBaseline = 'middle'; b.lines.forEach((l, i) => c.fillText(l, x - b.w / 2 + 12, y - b.h + 17 + i * 19)); c.restore();
}

export function drawFore(c, G, C, t) { // the near hill the signs stand on
  const { W, H, S, foreY, mobile } = G; c.fillStyle = C.fore; c.beginPath(); c.moveTo(0, H); c.lineTo(0, foreY + 16 * S);
  c.bezierCurveTo(W * .2, foreY - 26 * S, W * .42, foreY + 34 * S, W * .62, foreY + 20 * S); c.bezierCurveTo(W * .8, foreY + 6 * S, W * .92, foreY - 14 * S, W, foreY - 4 * S); c.lineTo(W, H); c.fill();
  c.fillStyle = mix(C.fore, C.shade, .75); c.beginPath(); c.moveTo(0, H); c.lineTo(0, foreY + (H - foreY) * .55); c.bezierCurveTo(W * .3, foreY + (H - foreY) * .35, W * .5, foreY + (H - foreY) * .9, W, foreY + (H - foreY) * .5); c.lineTo(W, H); c.fill();
  const sway = Math.sin(t * .8) * .012;
  if (!mobile) { drawTree(c, 14 * S, foreY + 70 * S, 250 * S, sway, C); drawTree(c, 78 * S, foreY + 50 * S, 150 * S, -sway, C); }
  else { drawTree(c, 6, foreY + 34, 120, sway, C); }
}
