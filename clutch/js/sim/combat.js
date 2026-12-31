// Guns, knife, hits and hurt. Cone and damage follow RESEARCH 2 and 3 to the letter.
import { ITEMS, HIT, patternAt, armourSplit } from './items.js';
import { PIERCE } from './world.js';
import { carve, smokeDensity } from './nades.js';
const D2R = Math.PI / 180, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;

/** Current inaccuracy radius in mrad (without pellet spread). */
export function coneOf(p) {
  const it = ITEMS[p.weapon]; if (!it || it.kind !== 'gun') return 0;
  let st = it.stand, cr = it.crouch; if (it.scopes) { const k = p.scope ? clamp(p.scopeT / .2, 0, 1) : 0; st = lerp(st, it.standScoped, k); cr = lerp(cr, it.crouchScoped, k); }
  const max = p.scope ? it.speedScoped : it.speed, f = clamp((p.speed - .34 * max) / (.61 * max), 0, 1), moveK = f > 0 ? (p.walking ? f : Math.pow(f, .25)) : 0;
  return lerp(st, cr, p.crouch) + it.move * moveK + (p.grounded ? 0 : it.jump) + p.landPen + p.pen;
}

// ---- hit volumes: head sphere, chest and stomach capsules, two legs. Must match the soldiers.
const hit = { t: 0, part: '' };
export function hitVolumes(p) {
  const k = 1 - (1 - 1.37 / 1.83) * p.crouch, eye = 1.63 - .46 * p.crouch, s = Math.sin(p.yaw), c = Math.cos(p.yaw), rx = -c * .1, rz = s * .1, x = p.x, y = p.y, z = p.z;
  return [{ part: 'head', r: .12, a: [x + s * .06, y + eye + .02, z + c * .06] }, { part: 'chest', r: .2, a: [x, y + 1.42 * k, z], b: [x, y + 1.15 * k, z] }, { part: 'stomach', r: .19, a: [x, y + 1.12 * k, z], b: [x, y + .95 * k, z] },
    { part: 'leg', r: .1, a: [x + rx, y + .86 * k, z + rz], b: [x + rx, y + .1, z + rz] }, { part: 'leg', r: .1, a: [x - rx, y + .86 * k, z - rz], b: [x - rx, y + .1, z - rz] }];
}
function sphere(ox, oy, oz, dx, dy, dz, x, y, z, r) { const mx = ox - x, my = oy - y, mz = oz - z, b = mx * dx + my * dy + mz * dz, c = mx * mx + my * my + mz * mz - r * r; if (c > 0 && b > 0) return Infinity; const D = b * b - c; return D < 0 ? Infinity : Math.max(0, -b - Math.sqrt(D)); }
function capsule(ox, oy, oz, dx, dy, dz, x, y1, z, y0, r) { // upright, from y0 up to y1
  const mx = ox - x, mz = oz - z, a = dx * dx + dz * dz; let t = Infinity;
  if (a > 1e-9) { const b = mx * dx + mz * dz, c = mx * mx + mz * mz - r * r, D = b * b - a * c; if (D < 0) return Infinity; t = (-b - Math.sqrt(D)) / a; const y = oy + dy * t; if (t >= 0 && y >= y0 && y <= y1) return t; }
  return Math.min(sphere(ox, oy, oz, dx, dy, dz, x, y1, z, r), sphere(ox, oy, oz, dx, dy, dz, x, y0, z, r));
}
/** Ray against one player -> {t, part} (shared object) or null. A head in line wins over a shoulder just in front of it. */
export function rayPlayer(p, ox, oy, oz, dx, dy, dz, max) {
  const cy = p.y + p.h / 2, mx = p.x - ox, my = cy - oy, mz = p.z - oz, u = mx * dx + my * dy + mz * dz, R = p.h / 2 + .25; if (u < -R || u > max + R || mx * mx + my * my + mz * mz - u * u > R * R) return null;
  const k = 1 - (1 - 1.37 / 1.83) * p.crouch, eye = 1.63 - .46 * p.crouch, s = Math.sin(p.yaw), c = Math.cos(p.yaw), x = p.x, y = p.y, z = p.z;
  const head = sphere(ox, oy, oz, dx, dy, dz, x + s * .06, y + eye + .02, z + c * .06, .12); let t = capsule(ox, oy, oz, dx, dy, dz, x, y + 1.42 * k, z, y + 1.15 * k, .2), part = 'chest', q = capsule(ox, oy, oz, dx, dy, dz, x, y + 1.12 * k, z, y + .95 * k, .19);
  if (q < t) { t = q; part = 'stomach'; } const rx = -c * .1, rz = s * .1; q = Math.min(capsule(ox, oy, oz, dx, dy, dz, x + rx, y + .86 * k, z + rz, y + .1, .1), capsule(ox, oy, oz, dx, dy, dz, x - rx, y + .86 * k, z - rz, y + .1, .1)); if (q < t) { t = q; part = 'leg'; }
  if (head < t + .1) { t = head; part = 'head'; } if (t > max) return null; hit.t = t; hit.part = part; return hit;
}

const exitNormal = (s, x, y, z) => { const d = [Math.abs(x - s.x0), Math.abs(x - s.x1), Math.abs(y - s.y0), Math.abs(y - s.y1), Math.abs(z - s.z0), Math.abs(z - s.z1)]; let i = 0; for (let q = 1; q < 6; q++) if (d[q] < d[i]) i = q; return [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]][i]; };
/** Crates and barrels are hollow: only their skin counts. */
const thick = (s, th) => s.tag === 'crate' || s.tag === 'door' || s.src.bang ? Math.min(th, .08 + th * .22) : th;
/** One bullet through walls and people. Fills hits/ends, returns body hits [{p, part, raw, x,y,z, wall}] */
function bullet(g, p, it, o, dx, dy, dz, hits, ends) {
  const { S, world } = g, found = [], list = world.pierce(o.x, o.y, o.z, dx, dy, dz, 200).filter(w => w.t >= 0), out = [];
  for (const q of S.players) if (q !== p && q.alive && q.side !== p.side) { const h = rayPlayer(q, o.x, o.y, o.z, dx, dy, dz, 200); if (h) found.push({ p: q, t: h.t, part: h.part }); }
  found.sort((a, b) => a.t - b.t); let bi = 0, mult = 1, loss = 0, walls = 0, end = 200;
  const bodies = lim => { while (bi < found.length && found[bi].t < lim) { const f = found[bi++], raw = (it.dmg * Math.pow(it.rm, f.t / 12.7) * mult - loss) * HIT[f.part]; if (raw >= 1) out.push({ p: f.p, part: f.part, raw, x: o.x + dx * f.t, y: o.y + dy * f.t, z: o.z + dz * f.t, wall: walls > 0, t: f.t }); if (it.power < 1) return f.t; mult *= .6; if (mult < .3) return f.t; } return 0; };
  for (let i = 0; ;) {
    const w = list[i], stop = bodies(w ? w.t : 200); if (stop) { end = stop; break; } if (!w) break;
    let far = w.out, last = w.s, cost = 0, j = i; for (; j < list.length && list[j].t <= far + .01; j++) { const f = PIERCE[list[j].s.mat] ?? .45, th = thick(list[j].s, list[j].out - list[j].t); cost += f > 0 ? th / f : Infinity; if (list[j].out > far) { far = list[j].out; last = list[j].s; } } i = j;
    hits.push({ x: o.x + dx * w.t, y: o.y + dy * w.t, z: o.z + dz * w.t, nx: w.nx, ny: w.ny, nz: w.nz, mat: w.s.mat });
    walls++; if (walls > 2 || cost > .6 * it.power) { end = w.t; break; } mult *= .84; loss = loss * .84 + 30 * cost / it.power; if (it.dmg * Math.pow(it.rm, far / 12.7) * mult - loss < 1) { end = w.t; break; }
    const x = o.x + dx * far, y = o.y + dy * far, z = o.z + dz * far, n = exitNormal(last, x, y, z); hits.push({ x, y, z, nx: n[0], ny: n[1], nz: n[2], mat: last.mat, exit: true });
  }
  ends.push([o.x + dx * end, o.y + dy * end, o.z + dz * end]); return out;
}

export function fireGun(g, p) {
  const { S, emit, rnd } = g, it = ITEMS[p.weapon], am = p.ammo[p.weapon], cone = coneOf(p), o = { x: p.x, y: p.y + p.eyeY, z: p.z };
  am.mag--; p.cool[p.weapon] = it.interval + Math.max(-1 / 64, p.cool[p.weapon] || 0); p.since = 0; p.shots++;
  const pt = patternAt(it, p.idx), jy = (rnd() * 2 - 1) * it.jitter, jp = (rnd() * 2 - 1) * it.jitter * (p.idx > 0 ? 1 : 0), yaw = p.yaw - (pt[0] + (p.idx > 0 ? jy : 0)) * D2R, pitch = p.pitch + (pt[1] + jp) * D2R;
  const cp = Math.cos(pitch), sp = Math.sin(pitch), sy = Math.sin(yaw), cy = Math.cos(yaw), hits = [], ends = [], per = new Map(), r0 = rnd() * cone, a0 = rnd() * TAU;
  for (let i = 0; i < it.pellets; i++) {
    let a = Math.tan(r0 / 1000) * Math.cos(a0), b = Math.tan(r0 / 1000) * Math.sin(a0); if (it.spread) { const r = Math.sqrt(rnd()) * it.spread / 1000, q = rnd() * TAU; a += r * Math.cos(q); b += r * Math.sin(q); }
    let dx = sy * cp - cy * a - sy * sp * b, dy = sp + cp * b, dz = cy * cp + sy * a - cy * sp * b; const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    for (const h of bullet(g, p, it, o, dx, dy, dz, hits, ends)) { h.dx = dx; h.dy = dy; h.dz = dz; if (!per.has(h.p)) per.set(h.p, []); per.get(h.p).push(h); }
  }
  emit({ type: 'shot', id: p.id, item: it.id, x: o.x, y: o.y, z: o.z, ox: o.x, oy: o.y, oz: o.z, hits, ends, tracer: !p.human || it.tracer === 1 || p.shots % it.tracer === 1, silent: it.silent });
  for (const [q, list] of per) { const h = list.find(v => v.part === 'head') || list[0]; h.smoke = S.smokes.length > 0 && smokeDensity(S.smokes, o.x, o.y, o.z, h.x, h.y, h.z) >= .7; h.scoped = p.scope; g.hurt(q, p, it.id, list, it.ap, h); }
  if (S.smokes.length) for (let i = 0; i < Math.min(3, ends.length); i++) carve(S.smokes, o.x, o.y, o.z, ends[i][0], ends[i][1], ends[i][2], it.id === 'longcase' || it.pellets > 1 ? .25 : .12);
  p.pen += it.pen; p.idx = it.pattern ? Math.min(p.idx + 1, it.pattern.length - 1) : 0; if (!it.pattern) p.kick = Math.min(it.kick * 1.6, p.kick + it.kick);
  if (it.scopes && p.scope) { p.rescope = p.scope; p.scope = 0; p.scopeT = 0; emit({ type: 'scope', id: p.id, level: 0, auto: true }); }
}

export function swing(g, p, heavy) {
  const { S, world, emit } = g, k = ITEMS.knife, m = heavy ? k.heavy : k.light, ox = p.x, oy = p.y + p.eyeY, oz = p.z; p.cool.knife = m.cd; p.since = 0; let best = null, bd = Infinity;
  for (const q of S.players) { if (q === p || !q.alive || q.side === p.side) continue; for (const [a, b] of [[0, 0], [.14, 0], [-.14, 0], [.28, 0], [-.28, 0], [0, .16], [0, -.2], [0, -.45], [.16, -.25], [-.16, -.25]]) { const yaw = p.yaw + a, pt = p.pitch + b, c = Math.cos(pt), dx = Math.sin(yaw) * c, dy = Math.sin(pt), dz = Math.cos(yaw) * c, h = rayPlayer(q, ox, oy, oz, dx, dy, dz, m.reach); if (h && h.t < bd && !world.ray(ox, oy, oz, dx, dy, dz, h.t)) { bd = h.t; best = { q, part: h.part === 'head' ? 'chest' : h.part, x: ox + dx * h.t, y: oy + dy * h.t, z: oz + dz * h.t, dx, dy, dz }; break; } } }
  const c = Math.cos(p.pitch), w = best ? null : world.ray(ox, oy, oz, Math.sin(p.yaw) * c, Math.sin(p.pitch), Math.cos(p.yaw) * c, m.reach + .1);
  emit({ type: 'swing', id: p.id, heavy: !!heavy, hit: best ? 'body' : w ? 'wall' : null, mat: w ? w.mat : undefined, x: best ? best.x : w ? w.x : ox, y: best ? best.y : w ? w.y : oy, z: best ? best.z : w ? w.z : oz, nx: w ? w.nx : 0, ny: w ? w.ny : 0, nz: w ? w.nz : 0 });
  if (best) { const q = best.q, a = Math.atan2(q.x - p.x, q.z - p.z), back = Math.cos(a - q.yaw) > .5; best.back = back; g.hurt(q, p, 'knife', [{ part: 'chest', raw: back ? m.back : m.dmg }], back ? 1 : k.ap, best); }
}
export { armourSplit };
