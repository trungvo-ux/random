import { clamp, hyp, d2, wrap } from './util.js';
/** Ask to be somewhere. Cheap to call every think: it only searches again when the goal really moved. */
export function go(b, env, p, opt = {}) { const m = b.move; if (m.goal && d2(m.goal, p) < .7 && Math.abs(m.goal.y - p.y) < 1 && (m.path || m.wait)) { m.opt = opt; return; } m.goal = { x: p.x, y: p.y ?? b.P.y, z: p.z }; m.opt = opt; m.path = null; m.wait = true; m.at = 0; m.done = false; m.askT = env.now; }
export const halt = b => { const m = b.move; m.goal = null; m.path = null; m.wait = false; m.done = true; m.left = 0; };
export function search(b, env) { const m = b.move, P = b.P; if (!m.goal || !m.wait || env.paths <= 0) return; env.paths--; m.wait = false; const avoid = [...(m.opt.avoid || []), ...m.bad]; for (const f of env.S.fires || []) for (const c of f.cells || []) { avoid.push({ x: c[0], z: c[2], r: 1.1, cost: 12 }); if (avoid.length > 40) break; }
  const p = env.nav.path(P, m.goal, { avoid }); if (!p) { m.fail = (m.fail || 0) + 1; m.done = true; m.path = null; m.goal = null; return; } m.fail = 0; m.path = p; m.at = Math.min(1, p.length - 1); m.jumpT = 0; m.left = remaining(b); }
export const remaining = b => { const m = b.move, p = m.path; if (!p) return m.goal ? d2(b.P, m.goal) : 0; let s = d2(b.P, p[m.at]); for (let i = m.at + 1; i < p.length; i++) s += d2(p[i - 1], p[i]); return s; };
/** The point on the path s metres ahead. */
export function ahead(b, s) { const p = b.move.path; if (!p) return null; let x = b.P.x, z = b.P.z, y = b.P.y; for (let i = b.move.at; i < p.length; i++) { const d = hyp(p[i].x - x, p[i].z - z); if (d >= s) { const k = s / d; return { x: x + (p[i].x - x) * k, y: y + (p[i].y - y) * k, z: z + (p[i].z - z) * k }; } s -= d; x = p[i].x; y = p[i].y; z = p[i].z; } return { x, y, z }; }
/** Turn a path into a wish direction for this tick. Writes b.wish {x,z} (length 0..1). */
export function follow(b, env, dt) {
  const m = b.move, P = b.P, w = b.wish; w.x = w.z = 0; b.jump = false; if (!m.path) { m.arrive = !m.goal || m.done; return; } const p = m.path; let q = p[m.at], d = d2(P, q); const last = m.at === p.length - 1;
  // Look a little past the next corner when the ground between is open, which rounds corners off like a person does.
  if (!last && !q.jump && !p[m.at + 1].jump && d < (q.clear > .6 ? .75 : .4)) { m.at++; q = p[m.at]; d = d2(P, q); }
  else if (q.jump || q.drop) { if (d < .45 && P.y > q.y - .35 && P.y < q.y + .5 && !last) { m.at++; q = p[m.at]; d = d2(P, q); } } else if (!last && d < .28) { m.at++; q = p[m.at]; d = d2(P, q); }
  if (m.at === p.length - 1 && d < (m.opt.near || .22) && Math.abs(P.y - p[m.at].y) < 1.2) { m.path = null; m.done = true; m.arrive = true; m.left = 0; return; }
  m.arrive = false; let tx = q.x, tz = q.z; const n = p[m.at + 1]; if (n && !n.jump && !q.jump && !q.drop && d < 1.6 && q.clear > .5) { const k = (1.6 - d) / 1.6 * .5; tx += (n.x - q.x) * k * Math.min(1, 1.2 / (d2(q, n) || 1)); tz += (n.z - q.z) * k * Math.min(1, 1.2 / (d2(q, n) || 1)); }
  const dx = tx - P.x, dz = tz - P.z, l = hyp(dx, dz) || 1; w.x = dx / l; w.z = dz / l; if (last && d < .5) { const s = clamp(d / .5, .35, 1); w.x *= s; w.z *= s; }
  if (q.jump && P.grounded !== false && P.y < q.y - .4) { const f = P.vx * w.x + P.vz * w.z; if (d < 1.35 && (d > .55 || f < 1)) b.jump = env.now - (m.jumpT || 0) > .7; if (b.jump) m.jumpT = env.now; }
}
/** Manners: do not walk into people, do not cork a doorway, and always make room for the human. */
export function manners(b, env, dt) {
  const P = b.P, w = b.wish, moving = hyp(w.x, w.z) > .1; let px = 0, pz = 0, hold = false;
  for (const o of env.S.players) { if (o.id === P.id || !o.alive || o.team !== P.team) continue; const dx = o.x - P.x, dz = o.z - P.z, d = hyp(dx, dz); if (d > 1.7 || d < .001 || Math.abs(o.y - P.y) > 1.5) continue; const ox = dx / d, oz = dz / d;
    const toMe = -(o.vx * ox + o.vz * oz), me = o.id === env.me; if (!moving) { if (d < (me ? 1.05 : .8) && (toMe > .4 || d < .8)) { const s = b.per.side; px += -ox * .5 + -oz * s; pz += -oz * .5 + ox * s; } continue; }
    const fwd = ox * w.x + oz * w.z; if (fwd < .15) { if (d < .85) { px -= ox * .4; pz -= oz * .4; } continue; } const s = (ox * w.z - oz * w.x) > 0 ? 1 : -1, k = (1.7 - d) / 1.7; px -= w.z * s * k * 1.3; pz += w.x * s * k * 1.3;
    const same = (o.vx * w.x + o.vz * w.z) > .8; if (d < 1.15 && fwd > .75 && (same || me || toMe > .3 && o.id < P.id)) { if (env.now > (b.yieldT || 0) + 1.4) b.yieldT = env.now; if (env.now - b.yieldT < .7) hold = true; } }
  if (px || pz) { const nx = w.x + px, nz = w.z + pz, l = hyp(nx, nz) || 1, s = Math.min(1, l), ax = nx / l, az = nz / l; if (env.nav.walkable(P.x + ax * .55, P.y, P.z + az * .55)) { w.x = ax * s; w.z = az * s; } else if (hold) { w.x *= .05; w.z *= .05; } } if (hold && moving) { w.x *= .4; w.z *= .4; }
}
/** Nobody stays wedged: sidestep, hop, then find another way. */
export function unstick(b, env, dt) {
  const m = b.move, P = b.P, want = hyp(b.wish.x, b.wish.z) > .5; if (m.side > 0) { m.side -= dt; b.wish.x = m.sx; b.wish.z = m.sz; if (m.hop) { b.jump = true; m.hop = false; } }
  if (!want) { m.ckT = env.now; m.ckX = P.x; m.ckZ = P.z; m.jam = 0; return; } if (env.now - m.ckT < .5) return; const moved = hyp(P.x - m.ckX, P.z - m.ckZ); m.ckT = env.now; m.ckX = P.x; m.ckZ = P.z;
  if (moved > .3) { m.jam = 0; return; } m.jam++; if (m.jam === 2) { const s = env.rnd() < .5 ? 1 : -1; m.sx = -b.wish.z * s; m.sz = b.wish.x * s; m.side = .3; m.hop = false; } else if (m.jam === 3) { m.hop = true; m.side = .05; m.sx = b.wish.x; m.sz = b.wish.z; } else if (m.jam === 4) { m.bad = [{ x: P.x + b.wish.x * .8, z: P.z + b.wish.z * .8, r: 1, cost: 14 }]; m.badT = env.now; m.wait = true; }
  else if (m.jam >= 6) { env.count.stuck++; env.stuckAt?.push({ t: env.now, id: b.id, x: +P.x.toFixed(2), y: +P.y.toFixed(2), z: +P.z.toFixed(2), goal: m.goal && { ...m.goal }, next: m.path?.[m.at] }); const c = env.nav.around(P, 2.5, 2).filter(q => q.clear > .3); if (c.length) { const q = c[Math.floor(env.rnd() * c.length)], l = d2(P, q) || 1; m.sx = (q.x - P.x) / l; m.sz = (q.z - P.z) / l; m.side = .5; } m.wait = !!m.goal; m.jam = 1; }
  if (m.bad.length && env.now - m.badT > 6) m.bad = [];
}
