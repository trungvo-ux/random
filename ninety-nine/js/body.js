// The bar as a physical thing. Pure maths, no DOM.
// A row of nodes on springs makes the centre line. Each node also has its own thickness on a spring, so
// pressure bulges sideways and slosh travels. The leading edge is a separate mass with a tilt, like liquid in a tube.
export const N = 56;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const spring = (o, to, k, c, dt) => { o.v += ((to - o.x) * k - o.v * c) * dt; o.x += o.v * dt; };

export const FEEL = {
  //         thickness, droop, shiver, stiffness, damping, edge stiffness, lean (+ towards the cursor, - away), breath
  system:  { thick: 0.86, droop: 0, shiver: 0, k: 260, c: 24, ek: 90, lean: 0.25, breath: 0 },
  curious: { thick: 1, droop: 0, shiver: 0, k: 150, c: 11, ek: 70, lean: 1, breath: 0.5 },
  scared:  { thick: 0.52, droop: 0.15, shiver: 1, k: 320, c: 16, ek: 190, lean: -1.1, breath: 0.2 },
  bargain: { thick: 1.05, droop: 0, shiver: 0.12, k: 190, c: 12, ek: 130, lean: 0.4, breath: 0.4 },
  error:   { thick: 0.9, droop: 0, shiver: 0.3, k: 500, c: 40, ek: 400, lean: 0, breath: 0 },
  play:    { thick: 1.28, droop: 0, shiver: 0, k: 130, c: 6.5, ek: 80, lean: 0.7, breath: 0.8 },
  warm:    { thick: 1.14, droop: 0, shiver: 0, k: 130, c: 10, ek: 45, lean: 1.1, breath: 0.8 },
  honest:  { thick: 1.05, droop: 0.55, shiver: 0, k: 70, c: 9, ek: 24, lean: 1.2, breath: 1 },
  last:    { thick: 1.12, droop: 0.9, shiver: 0, k: 60, c: 9, ek: 20, lean: 1.5, breath: 1.2 },
  dawn:    { thick: 1.6, droop: 0, shiver: 0, k: 40, c: 8, ek: 12, lean: 1.6, breath: 1.4 },
  circle:  { thick: 1.1, droop: 0, shiver: 0, k: 170, c: 9, ek: 60, lean: 0.5, breath: 0.6 },
  open:    { thick: 1.3, droop: 0, shiver: 0, k: 90, c: 7, ek: 30, lean: 1, breath: 1.4 },
  night:   { thick: 0.6, droop: 0.5, shiver: 0, k: 40, c: 9, ek: 12, lean: 0.8, breath: 1.6 },
};

export function makeBody() {
  const col = () => new Float64Array(N);
  return { x: col(), y: col(), vx: col(), vy: col(), h: col().fill(1), hv: col(), edge: { x: 0, v: 0 }, tail: { x: 0, v: 0 }, tilt: { x: 0, v: 0 },
    thick: { x: 1, v: 0 }, droop: { x: 0, v: 0 }, thumb: { x: 0, v: 0 }, bulb: { x: 0, v: 0 }, gap: { x: 0, v: 0 }, wedge: { x: 0, v: 0 }, closed: { x: 0, v: 0 }, t: 0, born: false };
}

// Where each pose wants the centre line. box: { x0, x1, y, w, h }
export function pose(name, u, box, t) {
  if (name === 'ring') {
    const R = clamp(Math.min(box.w, box.h) * 0.13, 54, 104), a = -Math.PI / 2 + u * TAU * (N - 1) / N;
    return [box.x0 + R + 26 + Math.cos(a) * R, box.y - R * 0.1 + Math.sin(a) * R];
  }
  if (name === 'scroll') return [box.w - Math.max(26, box.w * 0.03), box.h * (0.1 + 0.7 * u)];
  if (name === 'thermo') { const x = box.w > 700 ? box.w * 0.82 : box.w - 62; return [x, box.y + 20 - (box.y * 0.72) * u]; }
  if (name === 'line') return [box.x0 + (box.w + 160 - box.x0) * u, box.y + Math.sin(u * 5 - t * 0.7) * 3];
  return [box.x0 + (box.x1 - box.x0) * u, box.y];
}

// one step. In: feel, pose name, box, edge and tail targets (0..1), pointer { x, y, on, down }, calm (reduced motion)
export function stepBody(b, dt, { feel: f, name, box, edge, tail = 0, pointer, calm, squeeze = 0 }) {
  if (!(dt > 0)) dt = 1e-4;
  b.t += dt;
  spring(b.thick, f.thick, 60, 11, dt); spring(b.droop, f.droop, 12, 6, dt);
  spring(b.thumb, name === 'slider' ? 1 : 0, 220, 15, dt); spring(b.bulb, name === 'thermo' ? 1 : 0, 180, 14, dt);
  spring(b.gap, name === 'segments' ? 1 : 0, 160, 14, dt); spring(b.wedge, name === 'volume' ? 1 : 0, 130, 14, dt);
  const v0 = b.edge.v;
  const ec = 2 * Math.sqrt(f.ek) * (calm ? 1 : 0.62);
  spring(b.edge, edge, f.ek, ec, dt); spring(b.tail, tail, f.ek, ec, dt);
  const push = clamp((b.edge.v - v0) / dt, -14, 14);
  b.tilt.v += (-b.tilt.x * 130 - b.tilt.v * 5.5 - push * 26) * dt; b.tilt.x = clamp(b.tilt.x + b.tilt.v * dt, -1.1, 1.1);
  const T = box.T, still = calm ? 0.15 : 1, ei = b.edge.x * (N - 1);
  const flat = name === 'bar' || name === 'slider' || name === 'segments' || name === 'volume', e = Math.max(0.08, b.edge.x);
  const want = Array.from({ length: N }, (_, i) => {
    const u = i / (N - 1), t = pose(name, u, box, calm ? 0 : b.t);
    if (flat) t[1] += b.droop.x * T * 0.62 * (u < e ? Math.pow(u / e, 2.2) : Math.max(0, 1 - (u - e) / Math.max(0.05, 1.06 - e))) * Math.sin(Math.min(1, e + 0.12) * 2.6);
    return t;
  });
  for (let i = 0; i < N; i++) {
    const [tx, ty] = want[i]; if (!b.born) { b.x[i] = tx; b.y[i] = ty; }
    let fx = 0, fy = 0;
    if (pointer?.on) {
      const dx = pointer.x - b.x[i], dy = pointer.y - b.y[i], d2 = dx * dx + dy * dy, R = pointer.down ? T * 1.7 : T * 3.2, g = Math.exp(-d2 / (2 * R * R));
      if (pointer.down) { fy += clamp(dy, -T, T) * g * 60; fx += clamp(dx, -T, T) * g * (name === 'ring' ? 40 : 6); b.hv[i] += -g * 26 * dt * 60 * 0.02; }
      else { const L = f.lean * still, m = Math.sqrt(d2) + 1; fx += (dx / m) * g * L * 1500 * 0.4; fy += (dy / m) * g * L * 1500; b.hv[i] += g * Math.max(0, L) * 0.05; }
    }
    if (f.shiver && !calm) { fy += Math.sin(b.t * 61 + i * 1.9) * f.shiver * 2100 * (0.35 + 0.65 * Math.exp(-Math.pow((i - ei) / 9, 2))) * (pointer?.down ? 0.25 : 1); }
    const l = Math.max(0, i - 1), r = Math.min(N - 1, i + 1), T2 = 620;
    const ox = b.x[i] - tx, oy = b.y[i] - ty;
    const [lx, ly] = want[l], [rx, ry] = want[r];
    const near = Math.abs(b.x[l] - lx) + Math.abs(b.x[r] - rx) + Math.abs(ox);
    if (near < 400) { fx += ((b.x[l] - lx) + (b.x[r] - rx) - 2 * ox) * T2 * 0.4; fy += ((b.y[l] - ly) + (b.y[r] - ry) - 2 * oy) * T2; }
    b.vx[i] += (fx - ox * f.k * (calm ? 1.4 : 1) - b.vx[i] * f.c * 1.15) * dt; b.vy[i] += (fy - oy * f.k - b.vy[i] * f.c * (calm ? 2 : 1)) * dt;
  }
  for (let i = 0; i < N; i++) { b.x[i] += b.vx[i] * dt; b.y[i] += b.vy[i] * dt; }
  // thickness: a second, slower wave. Fast travel thins the body and it fattens on arrival.
  const rush = clamp(Math.abs(b.edge.v) * 0.5, 0, 0.42);
  for (let i = 0; i < N; i++) {
    const l = Math.max(0, i - 1), r = Math.min(N - 1, i + 1), near = Math.exp(-Math.pow((i - ei) / 5, 2));
    const full = 1 - rush * 0.7 + Math.sin(b.t * 1.7 - i * 0.16) * 0.035 * f.breath * still + squeeze * Math.exp(-Math.pow((i - ei + 4) / 6, 2));
    b.hv[i] += ((full - b.h[i]) * 95 + (b.h[l] + b.h[r] - 2 * b.h[i]) * 300 - b.hv[i] * 6 - push * near * 1.6) * dt;
  }
  for (let i = 0; i < N; i++) b.h[i] = clamp(b.h[i] + b.hv[i] * dt, 0.35, 2.1);
  b.born = true;
}

export function kick(b, u, power, width = 5) { for (let i = 0; i < N; i++) b.vy[i] += power * Math.exp(-Math.pow((i - u * (N - 1)) / width, 2)); }
export function swell(b, u, power, width = 3) { for (let i = 0; i < N; i++) b.hv[i] += power * Math.exp(-Math.pow((i - u * (N - 1)) / width, 2)); }

// point, unit tangent and thickness at u. A ring wraps.
export function at(b, u, ring) {
  let f = u * (N - 1), i, j;
  if (ring) { f = ((u % 1) + 1) % 1 * N; i = Math.floor(f) % N; j = (i + 1) % N; } else { f = clamp(f, 0, N - 1); i = Math.min(N - 2, Math.floor(f)); j = i + 1; }
  const k = f - Math.floor(f) || (f >= N - 1 && !ring ? 1 : 0), tx = b.x[j] - b.x[i], ty = b.y[j] - b.y[i], m = Math.hypot(tx, ty) || 1;
  return { x: b.x[i] + tx * k, y: b.y[i] + ty * k, tx: tx / m, ty: ty / m, h: b.h[i] + (b.h[j] - b.h[i]) * k };
}
export function nearest(b, x, y) {
  let best = 1e9, u = 0;
  for (let i = 0; i < N - 1; i++) {
    const ax = b.x[i], ay = b.y[i], dx = b.x[i + 1] - ax, dy = b.y[i + 1] - ay, k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const d = Math.hypot(x - ax - dx * k, y - ay - dy * k); if (d < best) { best = d; u = (i + k) / (N - 1); }
  }
  return { d: best, u };
}

const p = n => n.toFixed(1);
// smooth closed outline through points
function smooth(pts) {
  let d = ''; const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[i], b = pts[(i + 1) % n], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    d += i ? `Q${p(a[0])} ${p(a[1])} ${p(mx)} ${p(my)}` : `M${p(mx)} ${p(my)}`;
    if (i === n - 1) { const c = pts[0]; d += `Q${p(c[0])} ${p(c[1])} ${p((c[0] + pts[1][0]) / 2)} ${p((c[1] + pts[1][1]) / 2)}`; }
  }
  return d + 'Z';
}
// A stretch of body from u=a to u=b as an outline with soft caps. The front cap leans with the slosh.
export function shape(b, a, e, r, { ring = false, tilt = 0, wedge = 0 } = {}) {
  const top = [], bot = [], n = clamp(Math.ceil((e - a) * 64), 2, 72);
  const rad = q => r * q.h * (1 + wedge * (q.u * 1.5 - 0.72));
  for (let i = 0; i <= n; i++) {
    const u = a + ((e - a) * i) / n, q = at(b, u, ring); q.u = u; const h = rad(q);
    top.push([q.x + q.ty * h, q.y - q.tx * h]); bot.push([q.x - q.ty * h, q.y + q.tx * h]);
  }
  const cap = (u, dir, lean) => {
    const q = at(b, u, ring); q.u = u; const h = rad(q), out = [];
    for (let i = 1; i < 9; i++) {
      const th = -Math.PI / 2 + (Math.PI * i) / 9, along = Math.cos(th) * h * (1 + Math.abs(lean) * 0.25) - Math.sin(th) * lean * h * 0.75, side = Math.sin(th) * h;
      out.push([q.x + q.tx * along * dir - q.ty * side, q.y + q.ty * along * dir + q.tx * side]);
    }
    return out;
  };
  return smooth([...top, ...cap(e, 1, tilt), ...bot.reverse(), ...cap(a, -1, 0).reverse()]);
}
export function track(b, from = 0, to = 1, ring = false) {
  let d = ''; const n = 40;
  for (let i = 0; i <= n; i++) { const q = at(b, from + ((to - from) * i) / n, ring); d += (i ? 'L' : 'M') + p(q.x) + ' ' + p(q.y); }
  return d + (ring ? 'Z' : '');
}
