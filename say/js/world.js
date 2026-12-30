// The page as a physical place. Words are rigid blocks, chains or loose letters; position-based solver, no DOM.
import { setLockup, glyph } from './type.js';
export const G = 2300;            // px/s2
const SUB = 6, STEP = 1 / 60, H = STEP / SUB;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const mix = (a, b, t) => a + (b - a) * t;
let uid = 1;

export const PROPS = { dens: 1, fric: .55, bounce: .12, grav: 1, lift: 0, air: .5, soft: .35, flam: 0, iron: 0, mag: 0, stick: 0, hot: 0, cold: 0, moist: 0, alive: 0, energy: 1, fragile: 0, grip: 1, ghost: 0, damp: 0, turn: 0, conduct: .3 };

export function makeWorld(w = 1280, h = 720, seed = 7) {
  const W = {
    w, h, t: 0, words: [], joints: [], drags: new Map(), parts: [], events: [], gdir: 1, gs: 1, ceil: 58, wind: 0, windY: 0, zoom: 1.4, reduced: false,
    pointer: { x: -1e4, y: -1e4, on: false, speed: 0 }, dents: new Float32Array(200), water: 0, waterTo: 0, waveAmp: 3, frozen: 0, hush: 0, shake: 0, baseEm: 130, pad: 10, sink: 46, room: .24,
    hist: [], rewind: null, contacts: 0,
  };
  let s = seed >>> 0;
  W.rand = (a = 1, b) => { s = (s * 1664525 + 1013904223) >>> 0; const r = s / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
  W.emit = (kind, o) => { if (W.events.length < 200) W.events.push({ kind, ...o }); };
  W.sound = (name, o = {}) => { if (W.hush > 0 && !o.always) return; W.emit('sound', { name, v: 1, p: 1, x: W.w / 2, ...o }); };
  W.puff = (kind, x, y, n = 1, o = {}) => { for (let i = 0; i < (W.reduced ? Math.min(n, 3) : n) && W.parts.length < 420; i++) W.parts.push({ kind, x: x + W.rand(-1, 1) * (o.r || 0), y: y + W.rand(-1, 1) * (o.r || 0) * (o.flat ? .1 : 1), vx: (o.vx || 0) + W.rand(-1, 1) * (o.sp ?? 60), vy: (o.vy || 0) + W.rand(-1, 1) * (o.sp ?? 60), a: W.rand(6.28), va: W.rand(-4, 4), t: 0, life: (o.life || 1) * W.rand(.7, 1.3), size: (o.size || 6) * W.rand(.7, 1.3), g: o.g ?? 1, col: o.col || 'ink', ch: o.ch, word: o.word }); };

  /* ---------- words ---------- */
  W.add = (spec, x, y, o = {}) => {
    const lay = setLockup(spec.mods || [], spec.caseLow ? spec.text.toLowerCase() : spec.text);
    const w = { id: uid++, spec, text: spec.text, key: spec.key, defs: spec.defs || [], k: spec.k || 1, s: {}, t: 0, mode: 'rigid', letters: [], bodies: [], grow: 1, gz: 1, look: { x: 0, y: 0 }, touch: new Set(), ground: 0, groundT: 0, born: W.t, col: spec.col || 'ink', chain: { c: 2e-7, a: 2e-7 }, tint: null, ...structuredClone({ p: { ...PROPS, ...spec.props } }) };
    w.base = { ...w.p }; w.layW = lay.right - lay.left;
    w.em = o.em || W.baseEm; w.fit = W.w * (W.w < 640 ? .82 : .92) / Math.max(1, w.layW) * 1000;
    w.letters = lay.letters.map((l, i) => ({ ch: l.ch, g: l.g, lx: l.x - (lay.left + lay.right) / 2, ly: l.y, w: l.w, h: l.h, s: l.s, main: l.main, i, n: lay.letters.length, word: w, body: null, ox: 0, oy: 0, oa: 0, x: 0, y: 0, a: 0, T: 0, wet: 0, burn: 0, fire: 0, ice: 0, gone: false, sc: 1, pts: new Float64Array(l.g.hull.length * 2), pose: { x: 0, y: 0, a: 0, sx: 1, sy: 1, al: 1, k: 0 } }));
    w.mains = w.letters.filter(l => l.main);
    w.home = w.letters.map(l => [l.lx, l.ly]);
    W.words.push(w); build(w, 'rigid', x, y, o.a || 0);
    for (const b of w.bodies) { b.vx = o.vx || 0; b.vy = o.vy || 0; }
    refresh(w); for (const d of w.defs) d.init?.(w, W); return w;
  };
  const z = w => Math.min(w.em * W.zoom, w.fit) * w.gz / 1000;
  W.z = z;
  function body(w, ls, x, y, a) { const b = { word: w, ls, x, y, a, vx: 0, vy: 0, w: 0, px: x, py: y, pa: a, fx: 0, fy: 0, tq: 0, m: 1, I: 1, im: 1, ii: 1, still: 0, asleep: false, sq: 0, sqv: 0, hy: 0 }; for (const l of ls) l.body = b; mass(b); return b; }
  function mass(b) {
    const k = z(b.word), d = b.word.p.dens; let m = 0, I = 0, hy = 0;
    for (const l of b.ls) { const ww = l.w * k * l.sc, hh = l.h * k * l.sc, a = Math.max(30, ww * hh) * d / 1000; m += a; I += a * ((ww * ww + hh * hh) / 12 + (l.ox * l.ox + l.oy * l.oy) * k * k); hy = Math.max(hy, (l.oy + l.h / 2) * k); }
    b.m = Math.max(.02, m); b.I = Math.max(1, I); b.im = 1 / b.m; b.ii = 1 / b.I; b.hy = hy;
  }
  function centre(b) { // put the body origin on its centre of mass, keeping letters where they are
    const k = z(b.word); let mx = 0, my = 0, m = 0;
    for (const l of b.ls) { const a = l.w * l.h; mx += l.ox * a; my += l.oy * a; m += a; } if (!m) return; mx /= m; my /= m;
    const c = Math.cos(b.a), s = Math.sin(b.a);
    for (const l of b.ls) { l.ox -= mx; l.oy -= my; }
    b.x += (mx * c - my * s) * k; b.y += (mx * s + my * c) * k; b.px = b.x; b.py = b.y; mass(b);
  }
  function build(w, mode, x, y, a) {
    w.mode = mode; W.joints = W.joints.filter(j => j.chain !== w); const alive = w.letters.filter(l => !l.gone);
    if (mode === 'rigid') { const b = body(w, alive, x, y, a); alive.forEach(l => { [l.ox, l.oy] = w.home[l.i]; l.oa = l.turn || 0; }); w.bodies = [b]; if (alive.length) centre(b); }
    return w;
  }
  // rigid -> 'chain' (neighbours sprung together) or 'loose' (every letter for itself)
  W.split = (w, mode = 'loose') => {
    if (w.mode === mode) return; const old = new Map(w.letters.map(l => [l, l.body])); W.joints = W.joints.filter(j => j.chain !== w);
    geo(w); const groups = [];
    for (const l of w.letters) if (!l.gone && l.main) groups.push([l]);
    for (const l of w.letters) if (!l.gone && !l.main) { if (mode === 'loose' || !groups.length) groups.push([l]); else { let g = groups[0]; for (const q of groups) if (Math.abs(q[0].lx - l.lx) < Math.abs(g[0].lx - l.lx)) g = q; g.push(l); } }
    const k = z(w);
    w.bodies = groups.map(ls => {
      const o = old.get(ls[0]), l0 = ls[0], a = l0.a, c = Math.cos(a), s = Math.sin(a), X = l0.x, Y = l0.y;
      for (const l of ls) { const dx = l.x - X, dy = l.y - Y; l.nx = (dx * c + dy * s) / k; l.ny = (-dx * s + dy * c) / k; l.oa = l.a - a; }
      for (const l of ls) { l.ox = l.nx; l.oy = l.ny; }
      const b = body(w, ls, X, Y, a); centre(b); if (o) { b.vx = o.vx - o.w * (b.y - o.y); b.vy = o.vy + o.w * (b.x - o.x); b.w = o.w; } return b;
    });
    w.mode = mode;
    if (mode === 'chain') { const m = w.mains.filter(l => !l.gone); for (let i = 1; i < m.length; i++) { const A = m[i - 1], B = m[i], gap = (B.lx - B.w / 2) - (A.lx + A.w / 2); W.joints.push({ chain: w, a: A, b: B, au: [A.w / 2 + gap / 2, 0], bu: [-B.w / 2 - gap / 2, A.ly - B.ly], ang: true, len: 0 }); } }
  };
  W.join = w => { if (w.mode === 'rigid') return; const ls = w.letters.filter(l => !l.gone); if (!ls.length) return; let x = 0, y = 0, s = 0, c = 0, vx = 0, vy = 0, hx = 0, hy = 0; for (const l of ls) { x += l.x; y += l.y; s += Math.sin(l.a - (l.turn || 0)); c += Math.cos(l.a - (l.turn || 0)); vx += l.body.vx; vy += l.body.vy; hx += w.home[l.i][0]; hy += w.home[l.i][1]; } const n = ls.length, a = Math.atan2(s, c), k = z(w), C = Math.cos(a), S = Math.sin(a); hx /= n; hy /= n; build(w, 'rigid', x / n - (hx * C - hy * S) * k, y / n - (hx * S + hy * C) * k, a); w.bodies[0].vx = vx / n; w.bodies[0].vy = vy / n; geo(w); };
  // Pull loose letters back towards their places; returns the worst distance left.
  W.gather = (w, k = 14) => { const ls = w.letters.filter(l => !l.gone); if (!ls.length) return 0; const zz = z(w); let x = 0, y = 0, hx = 0; for (const l of ls) { x += l.x; y += l.y; hx += w.home[l.i][0]; } x /= ls.length; y /= ls.length; hx /= ls.length; let far = 0; for (const l of ls) { const b = l.body, tx = x + (w.home[l.i][0] - hx) * zz, ty = y + (w.home[l.i][1] + CAPH / 2) * zz; const dx = tx - l.x, dy = ty - l.y; far = Math.max(far, Math.hypot(dx, dy), Math.abs(norm(b.a)) * 40); b.vx = mix(b.vx, dx * k, .3); b.vy = mix(b.vy, dy * k, .3); b.w = mix(b.w, -norm(b.a) * k, .3); wake(b); } return far; };
  W.drop = (l) => { // one letter leaves a rigid word
    const w = l.word; if (l.gone || l.body.ls.length < 2) return null; geo(w); const o = l.body; o.ls = o.ls.filter(q => q !== l); centre(o); l.ox = l.oy = 0; const a = l.a - l.oa; const b = body(w, [l], l.x, l.y, a); b.vx = o.vx; b.vy = o.vy; w.bodies.push(b); if (w.mode === 'rigid') w.mode = 'part'; return b; };
  W.lose = (l, how = 'ash') => { if (l.gone) return; l.gone = true; const w = l.word, b = l.body; for (const [id, d] of W.drags) if (d.l === l) W.drags.delete(id); b.ls = b.ls.filter(q => q !== l); if (!b.ls.length) w.bodies = w.bodies.filter(q => q !== b); else centre(b); W.joints = W.joints.filter(j => j.a !== l && j.b !== l); if (how === 'ash') W.puff('ash', l.x, l.y, 5, { r: 14, sp: 50, vy: -40, g: -.02, size: 5, life: 1.6 }); if (!w.letters.some(q => !q.gone)) W.remove(w); };
  W.remove = w => { w.dead = true; w.why = w.why || 'gone'; W.words = W.words.filter(q => q !== w); W.joints = W.joints.filter(j => j.chain !== w && j.a.word !== w && j.b.word !== w); for (const [id, d] of W.drags) if (d.l.word === w) W.drags.delete(id); };
  W.tie = (a, b, o = {}) => { const j = { a, b, au: o.au || [0, 0], bu: o.bu || [0, 0], len: o.len ?? 0, comp: o.comp ?? 1e-7, brk: o.brk || 0, draw: o.draw || null, rope: o.rope ?? true, kind: o.kind }; W.joints.push(j); wake(a.body); wake(b.body); return j; };

  // Reset a word's setting: fn gets each main letter and returns its new [x, y, turn] in em/1000.
  W.relayout = (w, fn) => { const x = w.x, y = w.y, m = w.mains; let cx = 0, cy = 0; m.forEach((l, i) => { const [a, b, r = 0] = fn(l, i, m.length); w.home[l.i] = [a, b]; l.turn = r; cx += a / m.length; cy += b / m.length; }); w.home.forEach(h => { h[0] -= cx; }); build(w, 'rigid', x, y, 0); const b = w.bodies[0]; for (const l of b.ls) l.oa = l.turn || 0; b.x = x; b.y = y; geo(w); mass(b); refresh(w); };
  W.reglyph = (l, ch) => { l.ch = ch; l.g = glyph(ch); l.pts = new Float64Array(l.g.hull.length * 2); const hm = 1; l.h = l.g.h * hm * l.s; geoBody(l.body); };
  const wake = W.wake = b => { b.asleep = false; b.still = 0; };
  W.force = (w, fx, fy) => { let m = 0; for (const b of w.bodies) m += b.m; for (const b of w.bodies) { b.fx += fx * b.m / m; b.fy += fy * b.m / m; if (Math.abs(fx) + Math.abs(fy) > m * 60) wake(b); } };
  W.accel = (w, ax, ay) => { for (const b of w.bodies) { b.fx += ax * b.m; b.fy += ay * b.m; if (Math.abs(ax) + Math.abs(ay) > 60) wake(b); } };
  W.kick = (w, vx, vy, spin = 0) => { for (const b of w.bodies) { b.vx += vx; b.vy += vy; b.w += spin; wake(b); } };
  W.mass = w => { let m = 0; for (const b of w.bodies) m += b.m; return m; };
  W.upright = (w, k = 90, target = 0) => { for (const b of w.bodies) { const e = norm(b.a - target); if (Math.abs(e) > .015 || Math.abs(b.w) > .05) { b.w += (-e * k - b.w * Math.sqrt(k) * 1.3) * STEP; if (Math.abs(e) > .05) wake(b); } } };
  W.near = (w, r) => W.words.filter(o => o !== w && !o.dead && !o.leaving && gapBetween(w, o) < r).sort((a, b) => gapBetween(w, a) - gapBetween(w, b));
  const gapBetween = W.gap = (a, b) => Math.hypot(Math.max(0, a.bb.x0 - b.bb.x1, b.bb.x0 - a.bb.x1), Math.max(0, a.bb.y0 - b.bb.y1, b.bb.y0 - a.bb.y1));
  W.squash = (w, v) => { for (const b of w.bodies) b.sqv += v; };
  W.dent = (x, d, r = 60) => { const n = W.dents.length, c = W.w / n; for (let i = 0; i < n; i++) { const q = (i * c - x) / (r * 1.12); if (Math.abs(q) < 2) W.dents[i] = Math.min(W.sink, Math.max(W.dents[i], d * Math.exp(-(q ** 8)))); } };
  W.floorAt = x => { const f = clamp(x / W.w, 0, .9999) * (W.dents.length - 1), i = f | 0; return W.h + mix(W.dents[i], W.dents[i + 1], f - i); };
  W.surf = x => W.h - W.water + Math.sin(x * .012 + W.t * 2) * W.waveAmp + Math.sin(x * .027 - W.t * 3.1) * W.waveAmp * .5;

  /* ---------- geometry ---------- */
  function geoBody(b) {
    const k = z(b.word), c = Math.cos(b.a), s = Math.sin(b.a);
    for (const l of b.ls) {
      l.x = b.x + (l.ox * c - l.oy * s) * k; l.y = b.y + (l.ox * s + l.oy * c) * k; l.a = b.a + l.oa;
      const C = l.oa ? Math.cos(l.a) : c, S = l.oa ? Math.sin(l.a) : s, hull = l.g.hull, w = l.w * k * l.sc, h = l.h * k * l.sc, p = l.pts;
      let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
      for (let i = 0; i < hull.length; i++) { const u = (hull[i][0] - .5) * w, v = (hull[i][1] - .5) * h, X = l.x + u * C - v * S, Y = l.y + u * S + v * C; p[i * 2] = X; p[i * 2 + 1] = Y; if (X < x0) x0 = X; if (X > x1) x1 = X; if (Y < y0) y0 = Y; if (Y > y1) y1 = Y; }
      l.x0 = x0; l.x1 = x1; l.y0 = y0; l.y1 = y1;
    }
  }
  function geo(w) { for (const b of w.bodies) geoBody(b); }
  function refresh(w) {
    geo(w); let x = 0, y = 0, m = 0, vx = 0, vy = 0; const bb = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
    for (const b of w.bodies) { x += b.x * b.m; y += b.y * b.m; vx += b.vx * b.m; vy += b.vy * b.m; m += b.m; for (const l of b.ls) { bb.x0 = Math.min(bb.x0, l.x0); bb.x1 = Math.max(bb.x1, l.x1); bb.y0 = Math.min(bb.y0, l.y0); bb.y1 = Math.max(bb.y1, l.y1); } }
    if (m) { w.x = x / m; w.y = y / m; w.vx = vx / m; w.vy = vy / m; w.bb = bb; w.speed = Math.hypot(w.vx, w.vy); w.a = w.bodies[0].a; } else { w.bb ||= bb; }
    w.hgt = w.bb.y1 - w.bb.y0; w.wid = w.bb.x1 - w.bb.x0;
  }
  W.at = (x, y, slop = 0) => { let best = null, bd = slop; for (let i = W.words.length - 1; i >= 0; i--) { const w = W.words[i]; if (w.leaving) continue; for (const l of w.letters) { if (l.gone) continue; const d = distTo(l, x, y); if (d <= 0) return l; if (d < bd) { bd = d; best = l; } } } return best; };
  function distTo(l, x, y) { const c = Math.cos(l.a), s = Math.sin(l.a), k = z(l.word) * l.sc, dx = x - l.x, dy = y - l.y, u = Math.abs(dx * c + dy * s) - l.w * k / 2, v = Math.abs(-dx * s + dy * c) - l.h * k / 2; return u <= 0 && v <= 0 ? -1 : Math.hypot(Math.max(0, u), Math.max(0, v)); }

  /* ---------- solver ---------- */
  const cts = []; let nc = 0;
  const con = () => { if (nc === cts.length) cts.push({}); return cts[nc++]; };
  function solveContact(A, B, x, y, nx, ny, d, la, lb) { // n points from A to B; B may be null (the page)
    const rax = x - A.x, ray = y - A.y, ran = rax * ny - ray * nx; let wA = A.im + ran * ran * A.ii, wB = 0, rbx = 0, rby = 0, rbn = 0;
    if (B) { rbx = x - B.x; rby = y - B.y; rbn = rbx * ny - rby * nx; wB = B.im + rbn * rbn * B.ii; }
    const sum = wA + wB; if (!(sum > 0)) return;
    // speed of approach before anything is corrected
    const vax = A.vx - A.w * ray, vay = A.vy + A.w * rax, vbx = B ? B.vx - B.w * rby : 0, vby = B ? B.vy + B.w * rbx : 0;
    const vn = (vbx - vax) * nx + (vby - vay) * ny;
    const lam = Math.min(Math.max(0, d - .3), 3.2) * .85 / sum;
    A.x -= nx * lam * A.im; A.y -= ny * lam * A.im; A.a -= ran * lam * A.ii;
    if (B) { B.x += nx * lam * B.im; B.y += ny * lam * B.im; B.a += rbn * lam * B.ii; }
    const mu = (A.slip > 0 || B?.slip > 0 ? .04 : 1) * (B ? Math.sqrt(la.word.p.fric * (la.ice ? .1 : 1) * lb.word.p.fric * (lb.ice ? .1 : 1)) : la.word.p.fric * (la.ice ? .1 : 1)), tx = -ny, ty = nx;
    const dA = (A.x - A.px - (A.a - A.pa) * ray) * tx + (A.y - A.py + (A.a - A.pa) * rax) * ty, dB = B ? (B.x - B.px - (B.a - B.pa) * rby) * tx + (B.y - B.py + (B.a - B.pa) * rbx) * ty : 0;
    const rat = rax * ty - ray * tx, rbt = rbx * ty - rby * tx, wt = A.im + rat * rat * A.ii + (B ? B.im + rbt * rbt * B.ii : 0);
    const lt = clamp((dB - dA) / wt, -mu * (lam + .02 / sum), mu * (lam + .02 / sum));
    A.x += tx * lt * A.im; A.y += ty * lt * A.im; A.a += rat * lt * A.ii;
    if (B) { B.x -= tx * lt * B.im; B.y -= ty * lt * B.im; B.a -= rbt * lt * B.ii; }
    const c = con(); c.A = A; c.B = B; c.x = x; c.y = y; c.nx = nx; c.ny = ny; c.vn = vn; c.la = la; c.lb = lb;
  }
  const support = (p, nx, ny) => { let m = -1e9, j = 0; for (let i = 0; i < p.length; i += 2) { const v = p[i] * nx + p[i + 1] * ny; if (v > m) { m = v; j = i; } } return j; };
  const edge = { a0: 0, h0: 0, a1: 0, h1: 0 };
  function feature(p, nx, ny, out) { const n = p.length, j = support(p, nx, ny), k1 = (j + 2) % n, k0 = (j + n - 2) % n, h = p[j] * nx + p[j + 1] * ny, h1 = p[k1] * nx + p[k1 + 1] * ny, h0 = p[k0] * nx + p[k0 + 1] * ny, k = h1 > h0 ? k1 : k0, t = p[j] * -ny + p[j + 1] * nx, t2 = p[k] * -ny + p[k + 1] * nx, hk = Math.max(h0, h1); if (t < t2) { out.a0 = t; out.h0 = h; out.a1 = t2; out.h1 = hk; } else { out.a0 = t2; out.h0 = hk; out.a1 = t; out.h1 = h; } }
  const FA = { ...edge }, FB = { ...edge };
  // Words like a little room at the sides, or BRICK beside IRON reads as BRICKIRON. Stacked words may touch: the gap only counts along the line of the text.
  const reserve = (a, b) => a.word === b.word || a.word.mode === 'loose' || b.word.mode === 'loose' || ((a.word.p.mag || b.word.p.mag) && (a.word.p.iron || a.word.p.mag) && (b.word.p.iron || b.word.p.mag)) || a.word.p.stick || b.word.p.stick ? 0 : Math.max(10, CAPH * .27 * Math.min(z(a.word), z(b.word)));
  function axes(p, q, dx, dy, best, side) { // least overlap over p's edge normals; best.nx points away from p
    const n = p.length; for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, ex = p[j] - p[i], ey = p[j + 1] - p[i + 1], L = Math.hypot(ex, ey) || 1, nx = ey / L, ny = -ex / L; let sx = nx, sy = ny; const mid = (p[i] - dx) * nx + (p[i + 1] - dy) * ny; if (mid < 0) { sx = -nx; sy = -ny; }
      let m = 1e9; for (let k = 0; k < q.length; k += 2) { const v = (q[k] - p[i]) * sx + (q[k + 1] - p[i + 1]) * sy; if (v < m) m = v; } const d = side(sx, sy) - m; if (d < best.d) { best.d = d; best.nx = sx; best.ny = sy; } if (d <= 0) return false;
    } return true;
  }
  function pair(a, b) {
    const gap = reserve(a, b); if (a.x1 + gap < b.x0 || b.x1 + gap < a.x0 || a.y1 + gap < b.y0 || b.y1 + gap < a.y0) return; const ca = Math.cos(a.body.a), sa = Math.sin(a.body.a), cb = Math.cos(b.body.a), sb = Math.sin(b.body.a), side = (x, y) => { const q = (Math.abs(x * ca + y * sa) + Math.abs(x * cb + y * sb)) / 2; return q > .5 ? gap * q : gap * q * q * 2; }; const A = a.body, B = b.body; if (A.asleep && B.asleep) return;
    const m1 = { d: 1e9, nx: 0, ny: 0 }; if (!axes(a.pts, b.pts, a.x, a.y, m1, side)) return; const m2 = { d: 1e9, nx: 0, ny: 0 }; if (!axes(b.pts, a.pts, b.x, b.y, m2, side)) return;
    let nx = m1.nx, ny = m1.ny, d = m1.d; if (m2.d < m1.d - .2) { nx = -m2.nx; ny = -m2.ny; d = m2.d; }
    if (d > 9 + gap && A.ls.length + B.ls.length > 2) { // deep inside a word: leave through its top or bottom, not between its letters
      const C = A.ls.length >= B.ls.length ? A : B; let ux = -Math.sin(C.a), uy = Math.cos(C.a), q = (B.x - A.x) * ux + (B.y - A.y) * uy; if (Math.abs(q) < 3) q = A.y < B.y ? 1 : -1; if (q < 0) { ux = -ux; uy = -uy; }
      const i = support(a.pts, ux, uy), j = support(b.pts, -ux, -uy), e = (a.pts[i] - b.pts[j]) * ux + (a.pts[i + 1] - b.pts[j + 1]) * uy; if (e > 0 && e < d * 3.2) { nx = ux; ny = uy; d = e; }
    }
    feature(a.pts, nx, ny, FA); feature(b.pts, -nx, -ny, FB); const b0 = -FB.a1, b1 = -FB.a0, bh0 = -FB.h1, bh1 = -FB.h0;
    const lo = Math.max(FA.a0, b0), hi = Math.min(FA.a1, b1), hA = t => FA.a1 - FA.a0 < 1e-6 ? FA.h0 : mix(FA.h0, FA.h1, (t - FA.a0) / (FA.a1 - FA.a0)), hB = t => b1 - b0 < 1e-6 ? bh0 : mix(bh0, bh1, (t - b0) / (b1 - b0));
    if (A.asleep) wakeIf(A, B); if (B.asleep) wakeIf(B, A);
    a.word.touch.add(b); b.word.touch.add(a);
    const put = (t, dd) => { const h = (hA(t) + hB(t)) / 2; solveContact(A, B, nx * h - ny * t, ny * h + nx * t, nx, ny, dd, a, b); };
    if (hi - lo < 2) { const t = clamp((lo + hi) / 2, Math.max(FA.a0, b0 - 50), FA.a1); put(t, d); }
    else { const s = side(nx, ny), d0 = hA(lo) - hB(lo) + s, d1 = hA(hi) - hB(hi) + s; if (d0 > 0) put(lo, Math.min(d0, d + 1)); if (d1 > 0) put(hi, Math.min(d1, d + 1)); }
  }
  const wakeIf = (s, o) => { if (Math.hypot(o.vx, o.vy) + Math.abs(o.w) * 40 > 34) wake(s); };
  function anchor(l, u, out) { const k = z(l.word) * 1, c = Math.cos(l.a), s = Math.sin(l.a); out[0] = l.x + (u[0] * c - u[1] * s) * k * l.s; out[1] = l.y + (u[0] * s + u[1] * c) * k * l.s; }
  W.anchor = (l, u) => { const o = [0, 0]; anchor(l, u, o); return o; };
  const p1 = [0, 0], p2 = [0, 0];
  function fresh(l) { const b = l.body, k = z(b.word), c = Math.cos(b.a), s = Math.sin(b.a); l.x = b.x + (l.ox * c - l.oy * s) * k; l.y = b.y + (l.ox * s + l.oy * c) * k; l.a = b.a + l.oa; }
  function pull(A, B, x1, y1, x2, y2, len, comp, max, rope) {
    let dx = x2 - x1, dy = y2 - y1; const L = Math.hypot(dx, dy); if (L < 1e-6 || (rope && L <= len)) return 0; dx /= L; dy /= L; const c = L - len, r1 = (x1 - A.x) * dy - (y1 - A.y) * dx, r2 = B ? (x2 - B.x) * dy - (y2 - B.y) * dx : 0;
    const w = A.im + r1 * r1 * A.ii + (B ? B.im + r2 * r2 * B.ii : 0); let lam = c / (w + comp / (H * H)); if (max) lam = clamp(lam, -max * H * H, max * H * H);
    A.x += dx * lam * A.im; A.y += dy * lam * A.im; A.a += clamp(r1 * lam * A.ii, -.4, .4); if (B) { B.x -= dx * lam * B.im; B.y -= dy * lam * B.im; B.a -= clamp(r2 * lam * B.ii, -.4, .4); } return Math.abs(lam) / (H * H);
  }
  function solveJoints() {
    for (let i = W.joints.length - 1; i >= 0; i--) {
      const j = W.joints[i], A = j.a.body, B = j.b.body; if (A === B || (A.asleep && B.asleep)) continue; fresh(j.a); fresh(j.b); anchor(j.a, j.au, p1); anchor(j.b, j.bu, p2);
      const c = j.chain; const f = pull(A, B, p1[0], p1[1], p2[0], p2[1], j.len, c ? c.chain.c : j.comp, 0, j.len > 0 && j.rope); if (j.brk && f > j.brk) { W.joints.splice(i, 1); W.sound('snap', { x: p1[0] }); continue; }
      if (c && j.ang && c.chain.a < 1) { const e = norm(B.a - A.a - (c.chain.bend || 0)), w = A.ii + B.ii, lam = e / (w + c.chain.a / (H * H)); A.a += lam * A.ii; B.a -= lam * B.ii; }
    }
    for (const d of W.drags.values()) { const l = d.l, b = l.body; wake(b); fresh(l); anchor(l, d.u, p1); d.f = pull(b, null, p1[0], p1[1], d.x, d.y, 0, 2e-7, 2.7e6 * (d.grip ?? 1), false); }
  }
  const pairs = [];
  function broad() { pairs.length = 0; const ws = W.words; for (let i = 0; i < ws.length; i++) { const a = ws[i]; if (a.mode !== 'rigid' && a.mode !== 'chain') inner(a, a); if (a.p.ghost) continue; for (let j = i + 1; j < ws.length; j++) { const b = ws[j]; if (b.p.ghost) continue; const m = 30 + (a.speed + b.speed) * STEP; if (a.bb.x1 + m < b.bb.x0 || b.bb.x1 + m < a.bb.x0 || a.bb.y1 + m < b.bb.y0 || b.bb.y1 + m < a.bb.y0) continue; inner(a, b); } } }
  function inner(a, b) { const A = a.letters, B = b.letters, m = 28 + (a.speed + b.speed) * STEP; for (let i = 0; i < A.length; i++) { const p = A[i]; if (p.gone) continue; for (let j = a === b ? i + 1 : 0; j < B.length; j++) { const q = B[j]; if (q.gone || p.body === q.body) continue; if (p.x1 + m < q.x0 || q.x1 + m < p.x0 || p.y1 + m < q.y0 || q.y1 + m < p.y0) continue; pairs.push(p, q); } } }
  function bounds(w) { if (w.leaving) return; const P = W.pad + (w.key === 'bird' ? CAPH * .25 * z(w) : 0); /* beaks count */ for (const b of w.bodies) { if (b.asleep) continue; for (const l of b.ls) { const p = l.pts; for (let i = 0; i < p.length; i += 2) { const x = p[i], y = p[i + 1], f = W.floorAt(x); if (y > f) { solveContact(b, null, x, y, 0, 1, y - f, l); if (W.gdir > 0) w.ground = 3; } else if (y < W.ceil && w.t > .7 && !w.sky) { solveContact(b, null, x, y, 0, -1, W.ceil - y, l); if (W.gdir < 0) w.ground = 3; } if (x < P) solveContact(b, null, x, y, -1, 0, P - x, l); else if (x > W.w - P) solveContact(b, null, x, y, 1, 0, x - W.w + P, l); } } } }

  function substep() {
    const all = W.words;
    for (const w of all) for (const b of w.bodies) {
      b.px = b.x; b.py = b.y; b.pa = b.a; if (b.asleep) continue; const p = w.p, air = p.air / Math.max(.1, p.dens) * .8, wx = W.wind * (w.lee ?? 1);
      b.vy += (G * W.gs * p.grav - p.lift / p.dens) * W.gdir * H + b.fy * b.im * H; b.vx += b.fx * b.im * H; b.w += b.tq * b.ii * H;
      b.vx += (wx - b.vx * .35) * Math.min(1, air * H * 1.4); b.vy += (W.windY - b.vy * .35) * Math.min(1, air * H * 1.4); b.w *= 1 - Math.min(.5, (.6 + air + p.turn) * H); if (p.damp) { const q = 1 - Math.min(.9, p.damp * H); b.vx *= q; b.vy *= q; b.w *= q; }
      const v = Math.hypot(b.vx, b.vy); if (v > 2600) { b.vx *= 2600 / v; b.vy *= 2600 / v; } b.w = clamp(b.w, -26, 26);
      b.x += b.vx * H; b.y += b.vy * H; b.a += b.w * H;
    }
    nc = 0; solveJoints(); for (const w of all) for (const b of w.bodies) if (!b.asleep) geoBody(b);
    for (let i = 0; i < pairs.length; i += 2) { const a = pairs[i], b = pairs[i + 1]; if (!a.gone && !b.gone && a.body !== b.body) pair(a, b); }
    for (const w of all) bounds(w);
    for (const w of all) for (const b of w.bodies) { if (b.asleep) { b.x = b.px; b.y = b.py; b.a = b.pa; b.vx = b.vy = b.w = 0; continue; } b.vx = (b.x - b.px) / H; b.vy = (b.y - b.py) / H; b.w = (b.a - b.pa) / H; }
    for (let i = 0; i < nc; i++) { // bounce, and take out the speed the corrections put in
      const c = cts[i], { A, B, nx, ny } = c, rax = c.x - A.x, ray = c.y - A.y, rbx = B ? c.x - B.x : 0, rby = B ? c.y - B.y : 0, vax = A.vx - A.w * ray, vay = A.vy + A.w * rax, vbx = B ? B.vx - B.w * rby : 0, vby = B ? B.vy + B.w * rbx : 0;
      const vn = (vbx - vax) * nx + (vby - vay) * ny, e = c.vn < -90 ? Math.max(c.la.word.p.bounce, B ? c.lb.word.p.bounce : 0) : 0, want = Math.max(0, -e * c.vn, c.vn), dv = want - vn; if (dv > 0 && !e) continue;
      const ra = rax * ny - ray * nx, rb = rbx * ny - rby * nx, w = A.im + ra * ra * A.ii + (B ? B.im + rb * rb * B.ii : 0), P = dv / w; A.vx -= nx * P * A.im; A.vy -= ny * P * A.im; A.w -= ra * P * A.ii; if (B) { B.vx += nx * P * B.im; B.vy += ny * P * B.im; B.w += rb * P * B.ii; }
      if (c.vn < -70) knock(c);
    }
    W.contacts = nc;
  }
  const hits = new Map();
  function knock(c) { const k = c.la.word.id * 4096 + (c.lb ? c.lb.word.id % 4096 : 0), o = hits.get(k); if (!o || o.v < -c.vn) hits.set(k, { v: -c.vn, x: c.x, y: c.y, a: c.la, b: c.lb, nx: c.nx, ny: c.ny }); }

  /* ---------- a frame ---------- */
  W.step = () => {
    if (W.rewind) { playback(); return; }
    W.t += STEP; W.frozen = Math.max(0, W.frozen - STEP); W.hush = Math.max(0, W.hush - STEP); W.shake *= .9; W.wind *= .97; W.windY *= .95; W.water += (W.waterTo - W.water) * .012; W.waveAmp += (3 - W.waveAmp) * .01; if (Math.abs(W.waterTo) < .5 && W.water < 1) W.water = 0;
    for (let i = 0; i < W.dents.length; i++) if (W.dents[i] > 0) W.dents[i] = Math.max(0, W.dents[i] - STEP * 1.1);
    crowd();
    for (const w of W.words) { w.t += STEP; w.touchPrev = [...w.touch]; w.p.energy = w.base.energy; if (!w.bodies.every(b => b.asleep)) { w.touch.clear(); if (w.ground > 0) w.ground--; } // sleepers remember what they lean on
      for (const b of w.bodies) { b.fx = b.fy = b.tq = 0; if (b.slip > 0) b.slip--; } for (const l of w.letters) { const p = l.pose; p.x = p.y = p.a = p.k = 0; p.sx = p.sy = p.al = 1; } const g = w.grow; if (Math.abs(w.gz - g) > .002) { const f = z(w); w.gz += (g - w.gz) * .14; for (const b of w.bodies) { mass(b); wake(b); b.y -= b.hy * (z(w) / f - 1) * W.gdir; } } }
    if (!W.frozen) for (const w of W.words.slice()) if (!w.dead) for (const d of w.defs) if (!w.dead) d.step?.(w, W, STEP);
    if (W.reduced) for (const w of W.words) for (const l of w.letters) { const p = l.pose; p.x *= .3; p.y *= .3; p.a *= .3; p.sx = 1 + (p.sx - 1) * .4; p.sy = 1 + (p.sy - 1) * .4; }
    chemistry();
    if (W.frozen) { for (const w of W.words) if (!w.immune) for (const b of w.bodies) b.vx = b.vy = b.w = 0; }
    broad(); hits.clear(); if (!W.frozen) for (let i = 0; i < SUB; i++) substep();
    for (const w of W.words) { for (const b of w.bodies) { if (!(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.a))) { b.x = W.w / 2; b.y = W.h / 3; b.a = b.vx = b.vy = b.w = 0; W.nan = (W.nan || 0) + 1; } if (!w.leaving) { b.x = clamp(b.x, -40, W.w + 40); b.y = clamp(b.y, w.sky ? -4000 : -300, W.h + 80); }
      const mv = Math.hypot(b.vx, b.vy) + Math.abs(b.w) * 40; b.still = mv < 11 ? b.still + STEP : 0; if (b.still > .5 && w.p.lift === 0 && !w.busy && !W.frozen) { b.asleep = true; }
      b.sqv += (-b.sq * 420 - b.sqv * 15) * STEP; b.sq = clamp(b.sq + b.sqv * STEP, -.24, .3); if (Math.abs(b.sq) < 1e-4 && Math.abs(b.sqv) < 1e-3) b.sq = b.sqv = 0; } refresh(w); if (!w.leaving && w.wid < W.w - 2 * W.pad) { const out = w.bb.x0 < W.pad - 3 ? W.pad - w.bb.x0 : w.bb.x1 > W.w - W.pad + 3 ? W.w - W.pad - w.bb.x1 : 0; if (out) { for (const b of w.bodies) { b.x += out * .3; wake(b); } refresh(w); } } if (w.leaving && (w.bb.x0 > W.w + 60 || w.bb.x1 < -60 || w.bb.y1 < -700 || w.bb.y0 > W.h + 300)) { w.why = 'left'; W.remove(w); } }
    for (const h of hits.values()) hit(h);
    W.touched = null; parts(); if (W.words.length && W.words.some(w => w.bodies.some(b => !b.asleep))) record();
  };
  function hit(h) {
    const { a, b, v } = h, A = a.word, B = b?.word, sp = Math.min(1, v / 900);
    for (const [w, l, o] of [[A, a, B], [B, b, A]]) { if (!w || w.dead) continue; const m = Math.min(3, W.mass(w)); l.body.sqv += sp * 7 * w.p.soft * (Math.abs(h.ny) > .5 ? 1 : -.7); if (w.p.fragile && v > w.p.fragile && w.t > 1.5 && W.t > (w.safe || 0)) { shatter(w, v); continue; } for (const d of w.defs) if (!w.dead) d.hit?.(w, W, o, v, l, h); }
    if (v > 160) { const soft = A.p.soft, m = W.mass(A); if (!A.dead && W.t - (A.lastThud || 0) > .07) { A.lastThud = W.t; W.sound(A.p.iron ? 'clang' : soft > .7 ? 'plop' : 'thud', { v: sp * .8, p: clamp(3 / Math.sqrt(m + 1), .5, 2.4), x: h.x }); } if (!b && A.p.dens >= 3 && h.ny > 0 && v > 240) W.dent(A.x, Math.min(24, m * .12 * sp), A.wid * .5); }
  }
  const shatter = W.shatter = (w, v = 500) => { if (w.s.broken) return; w.s.broken = true; w.p.fragile = 0; if (w.mode !== 'loose') W.split(w, 'loose'); for (const b of w.bodies) { b.vx += W.rand(-1, 1) * v * .35; b.vy -= W.rand(.1, .5) * v * .5; b.w += W.rand(-9, 9); } W.sound('glass', { x: w.x }); W.puff('shard', w.x, w.y, 18, { r: w.wid * .4, sp: 260, vy: -120, size: 9, life: 1.1, flat: true }); };

  /* ---------- honest chemistry: temperature, wet, fire, frost, stick, iron ---------- */
  function chemistry() {
    const fires = [], mags = []; let chill = 0;
    for (const w of W.words) { if (w.p.mag) mags.push(w); const p = w.p;
      for (const l of w.letters) { if (l.gone) continue;
        if (p.hot) l.T = mix(l.T, p.hot * (1 - l.wet * .8), .06); else if (p.cold) l.T = Math.max(-p.cold, l.T - .04 * p.cold * STEP * 10); else l.T += -l.T * STEP * (l.fire ? 0 : .35);
        if (p.moist) l.wet = Math.min(1, l.wet + p.moist * STEP); else l.wet = Math.max(0, l.wet - STEP * (.03 + Math.max(0, l.T) * .25));
        if (W.water > 4 && l.y1 > W.surf(l.x)) { l.wet = Math.min(1, l.wet + STEP * 4); const sub = clamp((l.y1 - W.surf(l.x)) / Math.max(4, l.y1 - l.y0), 0, 1), b = l.body, k = z(w), ar = l.w * l.h * k * k / 1000; b.fy -= ar * G * 1.25 * sub * W.gdir; b.vx *= 1 - .035 * sub; b.vy *= 1 - .05 * sub; b.w *= 1 - .05 * sub; b.fx += Math.sin(l.x * .012 + W.t * 2) * ar * 30; if (Math.abs(b.vy) > 260 && !(l.plunk > W.t)) { l.plunk = W.t + .8; W.puff('drop', l.x, W.surf(l.x), 5, { r: 12, sp: 120, vy: -220, size: 6, life: .7 }); W.sound('splash', { x: l.x, v: .5 }); W.waveAmp = Math.min(16, W.waveAmp + 2); } }
        const canBurn = p.flam > 0 && l.wet < .25 && !l.ice; if (!l.fire && canBurn && l.T > 1.15 - p.flam * .5) { l.fire = 1; w.busy = true; W.sound('ignite', { x: l.x, v: .5 }); }
        if (l.fire) { if (l.wet > .4 || !p.flam) { l.fire = 0; W.sound('hiss', { x: l.x, v: .5 }); W.puff('steam', l.x, l.y, 5, { r: 14, vy: -90, g: -.05, size: 12, life: 1.2 }); } else { l.burn += STEP * .22 * p.flam; l.T = Math.min(2, l.T + STEP * 2); if (l.burn >= 1) W.lose(l); } }
        if (l.fire || l.T > 1.2) fires.push(l);
        if (l.wet > .3 && l.T < -.5 && !p.hot && !p.cold && !l.ice) { l.ice = 1; W.sound('frost', { x: l.x, v: .5 }); } if (l.ice && l.T > -.05) { l.ice = 0; l.wet = 1; }
        if (l.T > .7 && l.wet > .3 && W.rand() < .06) W.puff('steam', l.x, l.y - 10, 1, { r: 10, vy: -80, g: -.05, size: 11, life: 1.1 });
      } }
    for (const f of fires) { const R = f.word.p.hot ? 105 : 62, up = f.y - 26; for (const w of W.words) { if (w === f.word && w.p.hot) continue; if (w.bb.x0 - R > f.x || w.bb.x1 + R < f.x || w.bb.y0 - R > f.y || w.bb.y1 + R < f.y) continue; for (const l of w.letters) { if (l.gone || l === f) continue; const dx = Math.max(0, l.x0 - f.x, f.x - l.x1), dy = Math.max(0, l.y0 - up, up - l.y1), d = Math.hypot(dx, dy); if (d < R) l.T = Math.min(1.8, l.T + (1 - d / R) * STEP * 1.5 * (l.wet > .2 ? .4 : 1)); } } }
    for (const w of W.words) { // things that touch share heat and damp
      for (const o of w.touchPrev || []) if (!o.gone && !o.word.dead && !w.dead) { const l = closest(w, o); if (!l) continue; const dT = (o.T - l.T) * STEP * 2.2 * Math.max(w.p.conduct, o.word.p.conduct); if (!w.p.hot) l.T += dT; if (o.wet > l.wet + .1 && !w.p.moist) l.wet += STEP * .5; if (w.p.stick && !w.p.wetOff && w !== o.word) stickTo(w, l, o); } }
    for (const m of mags) for (const w of W.words) { if (w === m || !(w.p.iron || w.p.mag)) continue; const dx = m.x - w.x, dy = m.y - w.y, d = Math.max(50, W.gap(m, w) + 50), L = Math.hypot(dx, dy) || 1; if (d > 620) continue; const pol = w.p.mag && m.p.mag ? (Math.cos(m.a) * dx + Math.sin(m.a) * dy) * (Math.cos(w.a) * dx + Math.sin(w.a) * dy) >= 0 ? 1 : -1 : 1, f = pol * 5.2e6 * m.p.mag * (w.p.iron || .8) / (d * d + 6000), ma = pol > 0 ? Math.max(Math.min(f * 16, W.mass(w) * 6500), W.mass(w) * 1900) : Math.min(f * 16, W.mass(w) * 6500), mm = Math.min(Math.abs(ma), W.mass(m) * 5000) * Math.sign(ma || 1); W.force(w, dx / L * ma, dy / L * ma); W.force(m, -dx / L * mm, -dy / L * mm); }
  }
  W.touchers = w => (w.touchPrev || []).filter(l => !l.gone && !l.word.dead);
  function closest(w, o) { let b = null, d = 1e9; for (const l of w.letters) { if (l.gone) continue; const q = Math.hypot(Math.max(0, l.x0 - o.x1, o.x0 - l.x1), Math.max(0, l.y0 - o.y1, o.y0 - l.y1)) + Math.hypot(l.x - o.x, l.y - o.y) * .1; if (q < d) { d = q; b = l; } } return b; }
  W.closest = closest;
  function stickTo(w, l, o) { if (o.word.p.stick || l.wet > .8) return; let n = 0; for (const j of W.joints) if (j.kind === 'glue' && ((j.a.word === w && j.b.word === o.word))) n++; if (n > 1 || W.joints.length > 160) return; const x = (Math.max(l.x0, o.x0) + Math.min(l.x1, o.x1)) / 2, y = (Math.max(l.y0, o.y0) + Math.min(l.y1, o.y1)) / 2; W.tie(l, o, { au: loc(l, x, y), bu: loc(o, x, y), comp: 3e-6, kind: 'glue', brk: 6e5 * w.p.stick, rope: false }); W.sound('stick', { x }); }
  const loc = W.local = (l, x, y) => { const k = z(l.word) * l.s, c = Math.cos(l.a), s = Math.sin(l.a), dx = x - l.x, dy = y - l.y; return [(dx * c + dy * s) / k, (-dx * s + dy * c) / k]; };

  function parts() { let n = 0; for (const p of W.parts) { p.t += STEP; if (p.t > p.life) continue; const falls = p.kind === 'drop' || p.kind === 'flake'; p.vy += G * .45 * p.g * STEP * W.gdir; p.vx += (W.wind - p.vx) * (p.g < .2 ? .03 : .008); if (p.kind === 'flake') p.vx += Math.sin(p.t * 3 + p.a) * 5; p.x += p.vx * STEP; p.y += p.vy * STEP; p.a += p.va * STEP;
    if (falls && (n & 1) === (Math.round(W.t * 60) & 1)) { const l = W.at(p.x, p.y); if (l && l.word !== p.word) { if (p.kind === 'drop') { l.wet = Math.min(1, l.wet + .16); if (l.T > -.2) l.T -= .05; } else l.T = Math.max(-1, l.T - .1); if (p.kind === 'drop' && !(l.word.lastDrip > W.t)) { l.word.lastDrip = W.t + .09; W.sound('drip', { x: p.x, v: .35, p: 1 + (l.i % 5) * .2 }); } continue; } }
    if (p.g > 0 && p.y > W.floorAt(p.x) - 2) { if (p.kind === 'drop') { W.puddle = Math.min(1, (W.puddle || 0) + .002); continue; } p.y = W.floorAt(p.x) - 2; p.vy *= -.3; p.vx *= .7; p.va *= .6; }
    if (p.x < -40 || p.x > W.w + 40) continue; W.parts[n++] = p; } W.parts.length = n; }

  W.settle = () => { for (let i = 0; i < 200; i++) crowd(); for (const w of W.words) refresh(w); };
  function crowd() { let a = 0; for (const w of W.words) if (!w.leaving) a += w.layW * CAPH * w.em * w.em / 1e6; const want = clamp(Math.sqrt(W.w * W.h * W.room / Math.max(1, a)), .4, 1.4); if (Math.abs(want - W.zoom) > .004) { const o = W.zoom; W.zoom += (want - W.zoom) * .05; for (const w of W.words) for (const b of w.bodies) { mass(b); wake(b); } if (W.zoom > o) return; } }

  /* ---------- history, for UNDO ---------- */
  let tick = 0;
  function record() { if (tick++ % 3) return; W.hist.push(W.words.filter(w => !w.leaving || w.t > 0).map(w => ({ w, mode: w.mode, gz: w.gz, grow: w.grow, ls: w.letters.map(l => [l.x, l.y, l.a, l.T, l.wet, l.burn, l.gone, l.fire]) }))); if (W.hist.length > 170) W.hist.shift(); }
  W.undo = (by, secs = 4) => { if (W.rewind || W.hist.length < 4) return false; W.rewind = { by, n: Math.round(secs * 20) }; return true; };
  function playback() {
    const r = W.rewind, snap = W.hist.pop(); W.t += STEP; for (const p of W.parts) p.t += STEP; W.parts = W.parts.filter(p => p.t < p.life);
    if (!snap || r.n-- <= 0) { W.rewind = null; for (const w of W.words) w.safe = W.t + 1.6; for (const w of W.words) for (const b of w.bodies) { b.vx = b.vy = b.w = 0; wake(b); } return; }
    for (const s of snap) { const w = s.w; if (w === r.by) continue; if (!W.words.includes(w)) { if (w.why === 'eternal') continue; w.dead = false; w.leaving = false; W.words.push(w); } w.leaving = false; w.gz = s.gz; w.grow = s.grow; let back = false; s.ls.forEach((v, i) => { const l = w.letters[i]; if (l.gone && !v[6]) back = true; l.x = v[0]; l.y = v[1]; l.a = v[2]; l.T = v[3]; l.wet = v[4]; l.burn = v[5]; l.gone = v[6]; l.fire = v[7]; });
      if (back || w.mode !== s.mode) { const keep = s.ls; if (s.mode === 'rigid' || s.mode === 'part') { build(w, 'rigid', 0, 0, 0); } else { build(w, 'rigid', 0, 0, 0); W.split(w, s.mode); } keep.forEach((v, i) => { const l = w.letters[i]; l.x = v[0]; l.y = v[1]; l.a = v[2]; }); w.s.broken = false; w.p.fragile = w.base.fragile; }
      const k = z(w); for (const b of w.bodies) { const l = b.ls[0]; if (!l) continue; b.a = l.a - l.oa; const c = Math.cos(b.a), S = Math.sin(b.a); b.x = l.x - (l.ox * c - l.oy * S) * k; b.y = l.y - (l.ox * S + l.oy * c) * k; b.vx = b.vy = b.w = 0; b.sq = b.sqv = 0; wake(b); } refresh(w); }
  }

  /* ---------- hands ---------- */
  W.grab = (id, x, y, slop = 10) => { const l = W.at(x, y, slop); if (!l) return null; const w = l.word; const u = loc(l, x, y); const lim = Math.max(l.w, l.h) / l.s; const d = { l, u: [clamp(u[0], -lim / 2, lim / 2), clamp(u[1], -lim / 2, lim / 2)], x, y, x0: x, y0: y, t: W.t, moved: 0, grip: w.p.grip, f: 0, trail: [[W.t, x, y]] }; W.drags.set(id, d); wake(l.body); for (const f of w.defs) f.grab?.(w, W, l, d); return l; };
  W.move = (id, x, y) => { const d = W.drags.get(id); if (!d) return; d.moved = Math.max(d.moved, Math.hypot(x - d.x0, y - d.y0)); d.x = x; d.y = y; d.trail.push([W.t, x, y]); if (d.trail.length > 6) d.trail.shift(); };
  W.release = id => { const d = W.drags.get(id); if (!d) return null; W.drags.delete(id); const w = d.l.word; if (w.dead) return null; const tap = d.moved < 8 && W.t - d.t < .4; if (tap) W.tap(w, d.l, d.x, d.y); for (const f of w.defs) f.release?.(w, W, d.l, d, tap); return { word: w, tap }; };
  W.tap = (w, l, x = w.x, y = w.y) => { w.taps = (w.taps || 0) + 1; for (const b of w.bodies) wake(b); let did = false; for (const f of w.defs) if (f.tap) { did = true; f.tap(w, W, l || w.letters.find(q => !q.gone), x, y); } if (!did) { W.squash(w, 4); W.kick(w, 0, -160 * W.gdir, clamp((w.x - x) / 200, -1, 1)); W.sound('tok', { x, p: 1.2 }); } };
  W.held = w => { const o = []; for (const d of W.drags.values()) if (d.l.word === w) o.push(d); return o; };
  W.resize = (nw, nh) => { const dy = nh - W.h; if (nw !== W.w) { const f = nw / W.w; for (const w of W.words) for (const b of w.bodies) b.x *= f; } W.w = nw; W.h = nh; for (const w of W.words) { w.fit = nw * (nw < 640 ? .82 : .92) / Math.max(1, w.layW) * 1000; w.em = W.baseEm; for (const b of w.bodies) mass(b); } for (const w of W.words) for (const b of w.bodies) { b.y += dy; wake(b); } W.hist.length = 0; };
  W.baseOf = z; W.refresh = refresh; return W;
}
export const CAPH = 770;
export const norm = a => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI; };
