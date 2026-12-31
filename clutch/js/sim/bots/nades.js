import { clamp, hyp, wrap, d2, eyeH, range } from './util.js';
import { go, halt, follow } from './move.js';
import { turn } from './aim.js';
import { predictThrow } from '../nades.js';
const HOLD = { full: [1, 0], medium: [1, 1], under: [0, 1] };
/** Throw at a place from where I stand: tries arcs, one per tick, keeps the best. */
export function plan(b, env, kind, at, opt = {}) { b.nade = { kind, at, tries: [], i: 0, best: null, solve: true, max: opt.max ?? 1.8, from: opt.from || null, by: env.now + (opt.wait || 4), side: opt.side, tag: opt.tag }; for (const mode of ['full', 'medium']) for (const p of kind === 'flash' ? [0, 8, 16, 26, 38] : [-6, 2, 10, 18, 27, 38, 50]) b.nade.tries.push([mode, p * Math.PI / 180, 0]); }
/** A learned line-up from layout.throws. */
export function lineup(b, env, t, opt = {}) { b.nade = { kind: t.kind, from: t.from, yaw: t.yaw, pitch: t.pitch, mode: t.mode || 'full', solve: false, by: env.now + (opt.wait || 9), at: t.lands, tag: opt.tag, id: t.id }; }
const count = (P, k) => P.inv.nades?.[k] || 0;
/** Returns true while the throw owns the body. */
export function runNade(b, env, dt, cmd) {
  const n = b.nade, { P } = b, now = env.now; n.owns = true; if (!count(P, n.kind) && !n.pinned && !n.gone) { b.nade = null; return false; } if (now > n.by && !n.pinned) { b.nade = null; return false; }
  if (n.gone) { if (now > n.gone) { b.nade = null; b.nadeCool = now + 3; return false; } cmd.yaw = b.view.yaw; return true; }
  if (n.from && !n.there) { const d = d2(P, n.from); if (d > .16) { n.owns = false; if (!b.move.goal || d2(b.move.goal, n.from) > .1) go(b, env, n.from, { near: .12 }); n.close = d < 1.2 ? (n.close || now) : 0; if (!(n.close && now - n.close > 1.6 && d < .4)) { if (d > 5) return false; n.owns = true; follow(b, env, dt); turnTo(b, env, n, dt); return true; } } n.there = true; halt(b); }
  if (n.solve) { const e = { x: P.x, y: P.y + eyeH(P), z: P.z }, y0 = Math.atan2(n.at.x - P.x, n.at.z - P.z); if (hyp(P.vx, P.vz) > .4) { return true; } const t = n.tries[n.i++]; if (t) { const r = predictThrow(env.world, e, y0, t[1], t[0], n.kind), m = r.lands; let d = hyp(m.x - n.at.x, m.z - n.at.z) + Math.abs(m.y - (n.at.y + (n.kind === 'flash' ? 1.5 : 0))) * .6; if (n.kind === 'flash' && (!env.world.clear(m.x, m.y, m.z, n.at.x, n.at.y + 1.5, n.at.z) || m.y < n.at.y + .3)) d += 4; if (n.kind === 'flash' && env.world.clear(m.x, m.y, m.z, e.x, e.y, e.z)) d += .8; if (!n.best || d < n.best.d) n.best = { d, mode: t[0], pitch: t[1] }; }
    if (n.i >= n.tries.length || n.best.d < .5) { if (n.best.d > (n.kind === 'flash' ? 4.5 : n.max)) { b.nade = null; b.nadeCool = now + 4; return false; } n.solve = false; n.yaw = y0; n.pitch = n.best.pitch; n.mode = n.best.mode; } return true; }
  const off = turnTo(b, env, n, dt), it = env.items[n.kind];
  if (P.slot !== 'nade' || P.weapon !== n.kind) { if (now > (n.selT || 0)) { cmd.nade = n.kind; cmd.slot = 'nade'; n.selT = now + .35; } return true; } if (P.draw) return true;
  const [f, a] = HOLD[n.mode] || HOLD.full; if (!n.pinned) { if (n.hold && now < n.hold) return true; n.pinned = now; } cmd.fire = !!f; cmd.alt = !!a; // pin out, wait for the arm and the line, let go
  if (now - n.pinned > .6 && off < .008 && hyp(P.vx, P.vz) < .3 && (!n.release || now >= n.release) || now - n.pinned > 2.6) { cmd.fire = cmd.alt = false; n.gone = now + .55; env.count.nades[n.kind]++; b.team?.threw(b, n); } return true;
}
const turnTo = (b, env, n, dt) => { if (n.yaw == null) return 9; return turn(b, dt, n.yaw, n.pitch, 11, 6, 1); };
