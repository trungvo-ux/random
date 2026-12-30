// The table, as numbers. Units: 540 wide, 1000 tall, y points at the player.
// The playfield proper runs x 20..482 and is mirrored about CX; the plunger lane is 482..520.
export const W = 540, H = 1000, CX = 251, R = 11;
export const mir = x => 2 * CX - x;
export const DOME = { x: 270, y: 270, r: 250 };
export const LANE_X = 501, LANE_Y = 926;

const seg = (ax, ay, bx, by, o = {}) => ({ k: 'seg', ax, ay, bx, by, rad: 3, e: .32, ...o });
const poly = (pts, o) => pts.slice(1).map((p, i) => seg(...pts[i], ...p, o));
const both = (pts, o) => [...poly(pts, o), ...poly(pts.map(([x, y]) => [mir(x), y]), o)];

export const BUMPERS = [
  { id: 'blend', x: 185, y: 285, r: 27, prop: 'mix-blend-mode', value: 'multiply' },
  { id: 'rotate', x: 317, y: 285, r: 27, prop: 'rotate', value: '15deg' },
  { id: 'blur', x: 251, y: 345, r: 27, prop: 'filter', value: 'blur(2px)' },
];
export const BOX = { x: CX, y: 470, half: 42, top: 430, bottom: 512, gap: 18 };
export const SLINGS = [[[96, 700], [96, 772], [141, 797]], [[406, 700], [406, 772], [361, 797]]];
export const FLEX = [...'FLEX'].map((c, i) => ({ id: 'flex' + i, c, x: 34, y0: 562 + i * 32, y1: 590 + i * 32 }));
export const STANDUPS = [
  { id: 'square', x: 468, y0: 562, y1: 599, prop: 'border-radius', value: '0' },
  { id: 'round', x: 468, y0: 605, y1: 642, prop: 'border-radius', value: '50%' },
  { id: 'ghost', x: 468, y0: 648, y1: 685, prop: 'opacity', value: '.15' },
];
export const SAUCERS = [
  { id: 'fixed', x: 112, y: 236, r: 15, prop: 'position', value: 'fixed', kick: [250, 160] },
  { id: 'clip', x: 390, y: 236, r: 15, prop: 'overflow', value: 'hidden', kick: [-250, 160] },
];
export const AUTO = [...'AUTO'].map((c, i) => ({ id: 'auto' + i, c, x: 194 + i * 38, y: 178, r: 13 }));
export const MARGIN = [[39, 775], [77, 775], [206, 762], [296, 762], [425, 775], [463, 775]]
  .map(([x, y], i) => ({ id: 'margin' + i, c: 'MARGIN'[i], x, y, r: 14 }));
export const ORBITS = [{ id: 'orbitL', x: 41, y: 345, r: 16 }, { id: 'orbitR', x: 461, y: 345, r: 16 }];
export const FLIPPERS = [
  { side: -1, x: 160, y: 862, len: 74, r0: 10, r1: 6.5, rest: .5, up: -.5 },
  { side: 1, x: 342, y: 862, len: 74, r0: 10, r1: 6.5, rest: Math.PI - .5, up: Math.PI + .5 },
];

// Ramps are wire rails above the field: a smooth path the ball rides in one dimension.
const spline = pts => {
  const out = []; const g = i => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < 14; j++) {
    const t = j / 14, [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    out.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  out.push(pts.at(-1)); let s = 0; return out.map((p, i) => { if (i) s += Math.hypot(p[0] - out[i - 1][0], p[1] - out[i - 1][1]); return { x: p[0], y: p[1], s }; });
};
const left = [[124, 450], [122, 380], [86, 300], [104, 176], [190, 98], [300, 92], [392, 150], [424, 262], [446, 420], [438, 600], [425, 722]];
export const RAMPS = [
  { id: 'rampL', x: 124, y: 446, prop: 'z-index', value: '9999', path: spline(left) },
  { id: 'rampR', x: 378, y: 446, prop: 'transform', value: 'scale(2)', path: spline([...left.slice(0, -2).map(([x, y]) => [mir(x), y + (y > 80 && y < 200 ? 26 : 0)]), [64, 570], [104, 650]]), out: [230, 90] },
];
export const railAt = (path, s) => {
  let lo = 0, hi = path.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; path[m].s <= s ? lo = m : hi = m; }
  const a = path[lo], b = path[hi], L = b.s - a.s, t = (s - a.s) / L; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, tx: (b.x - a.x) / L, ty: (b.y - a.y) / L };
};

// Closed shapes a ball must never be dropped into.
export const SOLIDS = [
  [[209, 430], [251, 418], [293, 430], [293, 512], [209, 512]],
  ...SLINGS, [[104, 480], [104, 420], [124, 394], [144, 420], [144, 480]], [[358, 480], [358, 420], [378, 394], [398, 420], [398, 480]],
];

export function buildColliders() {
  const c = [
    { k: 'dome', ...DOME, e: .25 },
    ...poly([[20, 262], [20, 990]]), ...poly([[520, 262], [520, 990]]), ...poly([[482, 250], [482, 990]]),
    seg(482, 943, 520, 943, { e: .1, id: 'plunger' }),
    seg(482, 250, 510, 200, { oneway: true, id: 'gate' }),                    // up and out, never back
    ...both([[62, 292], [62, 392]], { rubber: 1 }),
    ...both([[58, 742], [58, 797], [158, 852]]),
    ...both([[31, 556], [31, 694]]), ...both([[20, 536], [34, 558]]), ...both([[34, 692], [20, 712]]),
    ...both([[104, 478], [104, 420], [124, 394], [144, 420], [144, 478]], { e: .2 }),
    ...[175, 213, 251, 289, 327].map(x => seg(x, 158, x, 198, { rad: 4, e: .45 })),
    ...poly([[209, 430], [251, 418], [293, 430]]),
    seg(209, 430, 209, 512, { id: 'grab', target: true }), seg(293, 430, 293, 512, { id: 'inherit', target: true }),
    seg(209, 512, CX - BOX.gap, 512), seg(CX + BOX.gap, 512, 293, 512),
    seg(CX - BOX.gap, 512, CX + BOX.gap, 512, { id: 'important', target: true, rad: 5, e: .4 }),
    ...BUMPERS.map(b => ({ k: 'circ', x: b.x, y: b.y, r: b.r, e: .5, id: b.id, bumper: b })),
    ...FLEX.map(t => seg(t.x, t.y0, t.x, t.y1, { id: t.id, target: true, drop: true, e: .3 })),
    ...STANDUPS.map(t => seg(t.x, t.y0, t.x, t.y1, { id: t.id, target: true, e: .5 })),
  ];
  SLINGS.forEach(([a, b, d], i) => c.push(seg(...a, ...b, { sling: 0, over: 1 }), seg(...b, ...d, { over: 1 }), seg(...a, ...d, { id: i ? 'slingR' : 'slingL', sling: 1, over: 1, e: .5, rad: 4 })));
  for (const o of c) { o.on = true; if (o.k === 'seg') { o.dx = o.bx - o.ax; o.dy = o.by - o.ay; o.len = Math.hypot(o.dx, o.dy); o.ux = o.dx / o.len; o.uy = o.dy / o.len;
    o.x0 = Math.min(o.ax, o.bx) - o.rad; o.x1 = Math.max(o.ax, o.bx) + o.rad; o.y0 = Math.min(o.ay, o.by) - o.rad; o.y1 = Math.max(o.ay, o.by) + o.rad; } }
  return c;
}
