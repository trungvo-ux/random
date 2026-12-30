// The painted playfield. Everything here is drawn once per resize into a bitmap.
import * as T from './table.js';
import { seeded } from './bot.js';
export const C = { ice: '#d9efe6', water: '#8fcbc2', deep: '#2f7f88', moss: '#666f15', pine: '#3c4712', trout: '#f3937f', mustard: '#ecb021', red: '#df3c18', ink: '#26200e', butter: '#fff1c2', brown: '#7d441a' };
export const DISPLAY = 'Chango, "Cooper Black", "Arial Rounded MT Bold", sans-serif', TEXT = 'Grandstander, "Comic Neue", "Trebuchet MS", sans-serif';
const { W, H, CX } = T;

let rnd = seeded(11);
/** A line drawn by a hand: smooth, a little unsure. */
export function wob(c, pts, close = false, amp = 1.2) {
  const q = pts.map(([x, y]) => [x + (rnd() - .5) * amp * 2, y + (rnd() - .5) * amp * 2]); c.beginPath();
  if (close) { const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = q.length; c.moveTo(...m(q[n - 1], q[0])); q.forEach((p, i) => c.quadraticCurveTo(...p, ...m(p, q[(i + 1) % n]))); c.closePath(); }
  else { c.moveTo(...q[0]); for (let i = 1; i < q.length - 1; i++) c.quadraticCurveTo(...q[i], (q[i][0] + q[i + 1][0]) / 2, (q[i][1] + q[i + 1][1]) / 2); c.lineTo(...q.at(-1)); }
}
const fill = (c, f) => { c.fillStyle = f; c.fill(); }, ink = (c, w = 2.4, s = C.ink) => { c.lineWidth = w; c.strokeStyle = s; c.lineCap = c.lineJoin = 'round'; c.stroke(); };
export const text = (c, s, x, y, size, { font = TEXT, color = C.ink, stroke, sw = 5, weight = 700, rot = 0, align = 'center' } = {}) => {
  c.save(); c.translate(x, y); c.rotate(rot); c.font = `${font === DISPLAY ? 400 : weight} ${size}px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = sw; c.strokeText(s, 0, 0); } c.fillStyle = color; c.fillText(s, 0, 0); c.restore();
};

/** The outline of everything the ball can be in. */
export function outline(c, o = 0) { c.beginPath(); c.moveTo(20 - o, H + 2); c.lineTo(20 - o, 270); c.arc(T.DOME.x, T.DOME.y, 250 + o, Math.PI, 0); c.lineTo(520 + o, H + 2); c.closePath(); }

function cliffs(c, flip) {
  c.save(); if (flip) { c.translate(2 * CX, 0); c.scale(-1, 1); }
  const strata = [[C.trout, [118, 96, 132, 92, 110, 70, 96, 78, 60]], [C.mustard, [92, 74, 104, 66, 84, 50, 70, 56, 40]], [C.red, [62, 50, 72, 40, 58, 30, 44, 36, 24]], [C.brown, [36, 28, 44, 20, 34, 12, 22, 18, 8]]];
  for (const [col, ws] of strata) { // each rock layer is a stack of ledges
    const p = [[-30, 150]]; ws.forEach((w, i) => { const y = 190 + i * 88; p.push([w * .55, y - 34], [w + 10, y - 16], [w + 20, y + 10], [w + 8, y + 34], [w * .8, y + 52]); }); p.push([-30, 1010]);
    wob(c, p, true, 3); fill(c, col); ink(c, 2.2);
  }
  c.restore();
}
function pine(c, x, y, s, col = C.pine) { // three scalloped skirts and a trunk
  c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = C.brown; c.fillRect(-3, 0, 6, 12);
  for (let i = 0; i < 3; i++) { const w = 22 - i * 5, y0 = 2 - i * 14; wob(c, [[-w, y0], [-w * .5, y0 - 12], [0, y0 - 26], [w * .5, y0 - 12], [w, y0]], false, .8); for (let j = 0; j < 4; j++) c.quadraticCurveTo(w - (j + .5) * w / 2, y0 + 7, w - (j + 1) * w / 2, y0); c.closePath(); fill(c, i % 2 ? C.moss : col); ink(c, 2 / s ** .5); } c.restore();
}
function trout(c, x, y, s, rot, flip) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(flip ? -s : s, s);
  wob(c, [[-46, 0], [-70, -18], [-66, 0], [-72, 18]], true, .5); fill(c, C.red); ink(c);
  c.beginPath(); c.moveTo(-50, 0); c.bezierCurveTo(-26, -26, 26, -28, 54, -3); c.bezierCurveTo(30, 20, -24, 20, -50, 0); fill(c, C.mustard); ink(c);
  c.beginPath(); c.moveTo(-48, 2); c.bezierCurveTo(-20, 8, 20, 10, 50, 2); c.bezierCurveTo(28, 20, -24, 20, -48, 2); fill(c, C.butter); ink(c, 1.6);
  c.beginPath(); c.moveTo(-10, -20); c.quadraticCurveTo(-6, -36, 14, -34); c.quadraticCurveTo(10, -26, 14, -20); fill(c, C.red); ink(c);
  c.fillStyle = C.red; for (const [a, b, r] of [[-34, -4, 2.4], [-22, -10, 3], [-10, -5, 2.6], [2, -13, 3], [12, -5, 2.6], [-26, 1, 2], [22, -12, 2.2]]) { c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); }
  c.beginPath(); c.arc(38, -7, 4, 0, 7); fill(c, C.butter); ink(c, 1.6); c.beginPath(); c.arc(39, -7, 1.7, 0, 7); fill(c, C.ink); c.beginPath(); c.arc(26, -1, 9, -1.1, 1.1); ink(c, 1.8); c.restore();
}
function falls(c) { // The cascade proper: five terraces, each a little wider, each spilling onto the next
  const steps = [[196, 74, 150], [330, 104, 150], [470, 128, 160], [612, 156, 150], [748, 190, 190]];
  steps.forEach(([y, w, h], i) => {
    const l = CX - w, r = CX + w; c.beginPath(); c.moveTo(l, y); c.bezierCurveTo(l + 30, y - 16, r - 30, y - 16, r, y); c.lineTo(r + 12, y + h); c.lineTo(l - 12, y + h); c.closePath(); fill(c, i % 2 ? C.water : C.deep); ink(c, 2.4);
    c.save(); c.clip(); const n = 9 + i * 2; for (let j = 0; j <= n; j++) { const x = l + (r - l) * j / n, ww = 3 + rnd() * 7, y0 = y - 10 + rnd() * 26, len = h * (.35 + rnd() * .5); c.beginPath(); c.roundRect(x - ww / 2, y0, ww, len, ww); fill(c, [C.ice, i % 2 ? C.deep : C.water, C.butter][(j + i) % 3]); } c.restore();
    c.beginPath(); const m = 8 + i * 2, fy = y + h - 4; c.moveTo(l - 24, fy + 10); for (let j = 0; j < m; j++) { const a = l - 24 + (r - l + 48) * j / m, b = l - 24 + (r - l + 48) * (j + 1) / m; c.bezierCurveTo(a, fy - 16 - rnd() * 8, b, fy - 16 - rnd() * 8, b, fy + 10); } c.quadraticCurveTo(CX, fy + 26, l - 24, fy + 10); fill(c, C.butter); ink(c, 2.2);
  });
}
export function lettering(c, x, y, size, step = .16, { word = 'Cascade', fillA = C.butter, fillB = C.mustard, sh = C.red } = {}) {
  c.save(); c.font = `400 ${size}px ${DISPLAY}`; const ws = [...word].map(l => c.measureText(l).width * .97), total = ws.reduce((a, b) => a + b, 0); let px = x - total / 2;
  const each = fn => { let q = px; [...word].forEach((l, i) => { fn(l, q + ws[i] / 2, y + (i - (word.length - 1) / 2) * size * step, i); q += ws[i]; }); };
  each((l, a, b) => text(c, l, a + size * .06, b + size * .09, size, { font: DISPLAY, color: C.ink, stroke: C.ink, sw: size * .24 }));
  each((l, a, b) => text(c, l, a + size * .035, b + size * .055, size, { font: DISPLAY, color: sh, stroke: sh, sw: size * .13 }));
  each((l, a, b) => text(c, l, a, b, size, { font: DISPLAY, color: C.ink, stroke: C.ink, sw: size * .13 })); each((l, a, b, i) => text(c, l, a, b, size, { font: DISPLAY, color: i % 2 ? fillB : fillA })); c.restore();
}

export function paintField(c) {
  rnd = seeded(11); c.save(); outline(c, 14); fill(c, C.brown); ink(c, 3); outline(c, 6); fill(c, C.mustard); ink(c, 2); outline(c); fill(c, C.ice); c.save(); c.clip();
  // Sky and a sun with opinions
  c.fillStyle = C.trout; c.fillRect(0, 0, W, 250); for (let i = 0; i < 26; i++) { const a = Math.PI + (i + .5) * Math.PI / 26, b = a + .062; c.beginPath(); c.moveTo(CX, 214); c.lineTo(CX + Math.cos(a - .062) * 330, 214 + Math.sin(a - .062) * 330); c.lineTo(CX + Math.cos(b) * 330, 214 + Math.sin(b) * 330); fill(c, i % 2 ? C.mustard : C.trout); }
  c.beginPath(); c.arc(CX, 214, 112, 0, 7); fill(c, C.red); ink(c, 2.6); c.beginPath(); c.arc(CX, 214, 97, 0, 7); fill(c, C.butter); ink(c, 1.8);
  wob(c, [[0, 262], [60, 214], [110, 236], [150, 200], [200, 240], [250, 214], [300, 240], [350, 200], [400, 236], [440, 212], [540, 262], [540, 420], [0, 420]], true, 2); fill(c, C.moss); ink(c, 2.4);
  c.fillStyle = C.ice; c.fillRect(0, 372, W, 640); falls(c); cliffs(c, false); cliffs(c, true);
  // Lower basin, where everything ends up
  wob(c, [[-20, 880], [70, 846], [150, 872], [251, 850], [352, 872], [432, 846], [530, 880], [560, 1030], [-40, 1030]], true, 2); fill(c, C.deep); ink(c, 2.6);
  for (let i = 0; i < 9; i++) { const x = 40 + i * 54, y = 900 + (i * 37 % 30); c.beginPath(); c.arc(x, y, 12, Math.PI * 1.1, Math.PI * 1.9); ink(c, 3, C.water); }
  pine(c, 30, 520, .8); pine(c, 472, 520, .8); pine(c, 172, 412, .8); pine(c, 330, 412, .8); pine(c, 160, 398, .6, C.deep); pine(c, 344, 398, .6, C.deep);
  trout(c, 168, 580, .82, -.6, false); trout(c, 334, 580, .82, .6, true); 
  lettering(c, CX, 668, 50, .13);
  // Lane carpets
  for (const s of [0, 1]) { c.save(); if (s) { c.translate(2 * CX, 0); c.scale(-1, 1); } c.beginPath(); c.moveTo(20, 742); c.lineTo(96, 720); c.lineTo(96, 772); c.lineTo(152, 802); c.lineTo(158, 852); c.lineTo(58, 797); c.lineTo(58, 990); c.lineTo(20, 990); c.closePath(); fill(c, C.butter); ink(c, 2);
    c.fillStyle = C.red; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(30, 846 + i * 24); c.lineTo(48, 846 + i * 24); c.lineTo(39, 860 + i * 24); c.fill(); } c.restore(); }
  c.beginPath(); c.roundRect(20, 290, 42, 106, 4); fill(c, C.butter); ink(c, 2); c.beginPath(); c.roundRect(440, 290, 42, 106, 4); fill(c, C.butter); ink(c, 2);
  c.beginPath(); c.roundRect(175, 156, 152, 44, 6); fill(c, C.butter); ink(c, 2);
  // Plunger lane
  c.fillStyle = C.butter; c.fillRect(485, 262, 40, 760); c.beginPath(); for (let i = 0; i < 9; i++) { c.moveTo(492, 850 - i * 62); c.lineTo(501, 838 - i * 62); c.lineTo(510, 850 - i * 62); } ink(c, 4, C.trout);
  text(c, 'initial', 501, 900, 13, { rot: -Math.PI / 2, color: C.red });
  // The drain
  c.beginPath(); c.moveTo(166, 1010); c.quadraticCurveTo(176, 936, CX, 934); c.quadraticCurveTo(326, 936, 336, 1010); fill(c, C.ink); text(c, 'display:', CX, 958, 17, { color: C.butter }); text(c, 'none', CX, 980, 24, { font: DISPLAY, color: C.red });
  c.restore(); outline(c); ink(c, 5); labels(c, false); c.fillStyle = C.brown; c.fillRect(6, 992, 528, 8); c.fillStyle = C.ink; c.fillRect(6, 989, 528, 3); c.restore();
}
function labels(c, glass) {
  const tag = (s, x, y, o = {}) => { c.save(); c.translate(x, y); c.rotate(o.rot || 0); c.font = `700 ${o.size || 11.5}px ${TEXT}`; const w = c.measureText(s).width + 9, h = (o.size || 11.5) + 5; c.beginPath(); c.roundRect(-w / 2, -h / 2 - .5, w, h, 4); fill(c, o.bg || C.butter); ink(c, 1.6); c.restore(); text(c, s, x, y + 1, o.size || 11.5, { rot: o.rot, color: o.color || C.ink }); };
  if (!glass) { tag('z-index: 9999', 124, 498); tag('scale(2)', 378, 498); tag('grab', 197, 470, { rot: -Math.PI / 2 }); tag('inherit', 305, 470, { rot: Math.PI / 2 }); tag('!important', CX, 529, { bg: C.red, color: C.butter }); return; }
  tag('position: fixed', 108, 264, { rot: -.08 }); tag('overflow: hidden', 394, 264, { rot: .08 });
  tag('float: left', 76, 340, { rot: -Math.PI / 2 }); tag('transition: all', 426, 340, { rot: Math.PI / 2 });
  tag('radius: 0', 450, 580, { rot: Math.PI / 2 }); tag('50%', 450, 624, { rot: Math.PI / 2 }); tag('opacity', 450, 667, { rot: Math.PI / 2 }); tag('display: flex', 52, 625, { rot: -Math.PI / 2 });
}

/** Wire ramps, on the glass above the ball. */
export function paintRails(c) {
  T.RAMPS.forEach((r, k) => { const off = 9, P = r.path, side = s => P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y); return [p.x - (b.y - a.y) / l * off * s, p.y + (b.x - a.x) / l * off * s]; });
    const L = side(1), Q = side(-1); c.globalAlpha = .3; c.beginPath(); L.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); [...Q].reverse().forEach(p => c.lineTo(...p)); fill(c, k ? C.red : C.deep); c.globalAlpha = 1;
    for (const line of [L, Q]) { c.beginPath(); line.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); ink(c, 5); ink(c, 2.2, k ? C.trout : C.water); }
    for (let i = 8; i < P.length; i += 9) { c.beginPath(); c.moveTo(...L[i]); c.lineTo(...Q[i]); ink(c, 3.4); }
  });
  labels(c, true);
}
