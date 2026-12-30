// Rigid bodies for one kind of thing: a div. It is a disc, or (border-radius: 0) a true square with
// corners, inertia and friction. Every 240 Hz tick is cut into slices so short that nothing moves more than
// about a quarter of a radius, and a swept test of the centre path catches whatever is left.
import { R, FLIPPERS } from './table.js';

export const TICK = 1 / 240, G = 1000, VMAX = 3200;
const MU = .2, clamp = (v, a, b) => v < a ? a : v > b ? b : v;

export const makeBody = (x, y, o = {}) => ({ x, y, vx: 0, vy: 0, a: 0, w: 0, r: R, box: false, mass: 1, soft: 1, high: false, ...o });
const inertia = b => b.box ? b.mass * b.r * b.r * 2 / 3 : b.mass * b.r * b.r * .4;

export class Flipper {
  constructor(d) { Object.assign(this, d); this.a = d.rest; this.w = 0; this.held = false; this.sinceTop = 9; this.dir = Math.sign(d.up - d.rest); }
  get tipSpeed() { return Math.abs(this.w) * this.len; }
  step(dt) {
    // Solenoid: full current at once, then it builds. Let go early and the stroke dies early: that is a soft shot.
    if (this.held) { if (this.w * this.dir < 15) this.w = 15 * this.dir; this.w += this.dir * 340 * dt; } else { if (this.w * this.dir > 0) this.w *= .5; this.w -= this.dir * 190 * dt; }
    this.a += this.w * dt; this.sinceTop += dt;
    const lo = Math.min(this.rest, this.up), hi = Math.max(this.rest, this.up);
    if (this.a <= lo || this.a >= hi) { const v = this.w; this.a = clamp(this.a, lo, hi); if (Math.abs(this.a - this.up) < 1e-6 && Math.abs(v) > 6) this.sinceTop = 0; this.w = 0; }
    this.cx = Math.cos(this.a); this.cy = Math.sin(this.a);
  }
}
export const makeFlippers = () => FLIPPERS.map(f => { const o = new Flipper(f); o.cx = Math.cos(o.a); o.cy = Math.sin(o.a); return o; });

// One contact: point p on the body, unit normal n (out of the obstacle), penetration depth, moving-surface velocity s.
function resolve(b, px, py, nx, ny, depth, e, sx, sy) {
  b.x += nx * depth; b.y += ny * depth;
  const rx = px - b.x, ry = py - b.y, vx = b.vx - b.w * ry - sx, vy = b.vy + b.w * rx - sy, vn = vx * nx + vy * ny;
  if (vn >= 0) return 0;
  const I = inertia(b), rn = rx * ny - ry * nx, im = 1 / b.mass, j = -(1 + (vn > -45 ? 0 : e * b.soft)) * vn / (im + rn * rn / I);
  const tx = -ny, ty = nx, vt = vx * tx + vy * ty, rt = rx * ty - ry * tx, f = clamp(-vt / (im + rt * rt / I), -MU * j, MU * j);
  const ix = nx * j + tx * f, iy = ny * j + ty * f; b.vx += ix * im; b.vy += iy * im; b.w += (rx * iy - ry * ix) / I; return -vn;
}

const corners = b => { const c = Math.cos(b.a) * b.r, s = Math.sin(b.a) * b.r; return [[b.x + c - s, b.y + s + c], [b.x - c - s, b.y - s + c], [b.x - c + s, b.y - s - c], [b.x + c + s, b.y + s - c]]; };

// Square against a round thing. Returns [px,py,nx,ny,depth] or null.
function boxCircle(b, x, y, r) {
  const c = Math.cos(b.a), s = Math.sin(b.a), dx = x - b.x, dy = y - b.y, lx = dx * c + dy * s, ly = dy * c - dx * s, h = b.r;
  let qx = clamp(lx, -h, h), qy = clamp(ly, -h, h), nx, ny, d;
  if (qx === lx && qy === ly) { const ex = h - Math.abs(lx), ey = h - Math.abs(ly); if (ex < ey) { qx = lx < 0 ? -h : h; nx = -Math.sign(qx); ny = 0; d = r + ex; } else { qy = ly < 0 ? -h : h; nx = 0; ny = -Math.sign(qy); d = r + ey; } }
  else { nx = qx - lx; ny = qy - ly; const l = Math.hypot(nx, ny); if (l >= r) return null; nx /= l; ny /= l; d = r - l; }
  return [b.x + qx * c - qy * s, b.y + qx * s + qy * c, nx * c - ny * s, nx * s + ny * c, d];
}

// Calls hit(px,py,nx,ny,depth) for each contact between a body and a capsule whose radius runs r0..r1.
function capsule(b, ax, ay, ux, uy, len, r0, r1, hit) {
  const at = (x, y) => clamp((x - ax) * ux + (y - ay) * uy, 0, len), rad = t => r0 + (r1 - r0) * t / len;
  const t = at(b.x, b.y), qx = ax + ux * t, qy = ay + uy * t, dx = b.x - qx, dy = b.y - qy, d = Math.hypot(dx, dy) || 1e-6, reach = b.box ? b.r * 1.4143 : b.r;
  if (d >= reach + rad(t)) return;
  if (!b.box) { const nx = dx / d, ny = dy / d; hit(b.x - nx * b.r, b.y - ny * b.r, nx, ny, b.r + rad(t) - d); return; }
  const side = Math.sign((b.x - ax) * -uy + (b.y - ay) * ux) || 1, sx = -uy * side, sy = ux * side; let any = false;
  // A flat face landing on a wall has two corners down; take the deeper first so it settles rather than chatters.
  const cs = corners(b).map(([x, y]) => { const u = (x - ax) * ux + (y - ay) * uy; return u > 0 && u < len ? [x, y, rad(u) - ((x - ax) * sx + (y - ay) * sy)] : null; }).filter(c => c && c[2] > 0).sort((p, q) => q[2] - p[2]);
  if (cs.length && cs[0][2] < b.r * 1.5) { any = true; let moved = 0; for (const [x, y, dep] of cs.slice(0, 2)) { hit(x + sx * moved, y + sy * moved, sx, sy, Math.max(0, dep - moved)); moved = Math.max(moved, dep); } }
  if (!any) for (const u of [0, len]) { const c = boxCircle(b, ax + ux * u, ay + uy * u, u ? r1 : r0); if (c) hit(...c); }
}

/** Moves every body one tick. `world`: {bodies, colliders, flippers}. `onHit(body, collider, speed, nx, ny)` hears about it. */
export function tick(world, onHit) {
  const { bodies, colliders, flippers } = world; let top = 0;
  for (const b of bodies) if (!b.ghost) { const v = Math.hypot(b.vx, b.vy); if (v > VMAX) { b.vx *= VMAX / v; b.vy *= VMAX / v; } b.w = clamp(b.w, -90, 90); top = Math.max(top, Math.min(v, VMAX) + (b.box ? Math.abs(b.w) * b.r * .5 : 0)); }
  for (const f of flippers) if (f.held ? f.a !== f.up : f.a !== f.rest) top += Math.max(f.tipSpeed, 900);
  const n = Math.max(1, Math.ceil(top * TICK / 2.8)), dt = TICK / n;
  for (let i = 0; i < n; i++) {
    for (const f of flippers) f.step(dt);
    for (const b of bodies) if (!b.ghost) slice(b, dt, colliders, flippers, onHit);
    for (let p = 0; p < bodies.length; p++) for (let q = p + 1; q < bodies.length; q++) pair(bodies[p], bodies[q]);
  }
}

function slice(b, dt, colliders, flippers, onHit) {
  const x0 = b.x, y0 = b.y, tilt = b.tilt || 0, g = G * (b.weight || 1);
  b.vx += (-Math.sin(tilt) * g + (b.ax || 0)) * dt; b.vy += Math.cos(tilt) * g * dt; const drag = 1 - .06 * dt; b.vx *= drag; b.vy *= drag;
  b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt;
  let nx0 = 0, ny0 = 0; b.squeezed = false;
  const reach = b.box ? b.r * 1.4143 : b.r;
  for (const c of colliders) {
    if (!c.on || (b.high && (c.over || c.bumper))) continue;
    const hit = (px, py, nx, ny, depth) => {
      if (nx * nx0 + ny * ny0 < -.5) b.squeezed = true; nx0 = nx; ny0 = ny;
      const v = resolve(b, px, py, nx, ny, depth, c.e, 0, 0); if (v > 0) onHit?.(b, c, v, nx, ny);
    };
    if (c.k === 'seg') {
      if (b.x + reach < c.x0 || b.x - reach > c.x1 || b.y + reach < c.y0 || b.y - reach > c.y1) continue;
      if (c.oneway && ((b.x - c.ax) * -c.uy + (b.y - c.ay) * c.ux > -b.r * .2 || b.gate > 0)) { b.gate = .02; if ((b.x - c.ax) * -c.uy + (b.y - c.ay) * c.ux > -b.r - 3.5) continue; }
      capsule(b, c.ax, c.ay, c.ux, c.uy, c.len, c.rad, c.rad, hit);
    } else if (c.k === 'circ') {
      const dx = b.x - c.x, dy = b.y - c.y, d = Math.hypot(dx, dy); if (d >= c.r + reach) continue;
      if (b.box) { const k = boxCircle(b, c.x, c.y, c.r); if (k) hit(...k); } else hit(b.x - dx / d * b.r, b.y - dy / d * b.r, dx / d, dy / d, c.r + b.r - d);
    } else if (b.y < c.y) {
      for (const [x, y] of b.box ? corners(b) : [[b.x, b.y]]) { const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy) || 1e-6, over = d + (b.box ? 0 : b.r) - c.r; if (over > 0 && y < c.y) hit(x - (b.box ? 0 : dx / d * b.r), y - (b.box ? 0 : dy / d * b.r), dx / d, dy / d, over); }
    }
  }
  if (b.gate > 0) b.gate -= dt;
  for (const f of flippers) capsule(b, f.x, f.y, f.cx, f.cy, f.len, f.r0, f.r1, (px, py, nx, ny, depth) => {
    const sx = -f.w * (py - f.y), sy = f.w * (px - f.x), moving = f.w * f.dir > 0;
    // Live catch: a flipper that reached the top a moment ago is still ringing, and swallows the ball.
    const e = moving ? .05 : f.held && f.sinceTop < .05 ? .02 : .42;
    const v = resolve(b, px, py, nx, ny, depth, e, sx * (b.heavy ? .8 : 1), sy * (b.heavy ? .8 : 1)); if (v > 0) onHit?.(b, f, v, nx, ny);
  });
  // The safety net: the centre may never have crossed a wall, however the contacts above fought it out.
  for (const c of colliders) if (c.k === 'seg' && c.on && !c.oneway && !(b.high && c.over)) {
    const s0 = (x0 - c.ax) * -c.uy + (y0 - c.ay) * c.ux, s1 = (b.x - c.ax) * -c.uy + (b.y - c.ay) * c.ux; if (s0 * s1 >= 0) continue;
    const t = s0 / (s0 - s1), u = (x0 + (b.x - x0) * t - c.ax) * c.ux + (y0 + (b.y - y0) * t - c.ay) * c.uy; if (u < 0 || u > c.len) continue;
    const s = Math.sign(s0), nx = -c.uy * s, ny = c.ux * s, vn = b.vx * nx + b.vy * ny; b.x = x0; b.y = y0; if (vn < 0) { b.vx -= 1.3 * vn * nx; b.vy -= 1.3 * vn * ny; } b.saved = (b.saved || 0) + 1; break;
  }
}

function pair(a, b) {
  if (a.ghost || b.ghost) return; const ra = a.box ? a.r * 1.15 : a.r, rb = b.box ? b.r * 1.15 : b.r, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-6; if (d >= ra + rb) return;
  const nx = dx / d, ny = dy / d, o = Math.min(1.5, (ra + rb - d) / 2); a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
  const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const j = -.95 * v; a.vx -= nx * j; a.vy -= ny * j; b.vx += nx * j; b.vy += ny * j; }
}
