import { clamp, wrap, hyp, eyeH, gauss, CLASS } from './util.js';
/** The hand on the mouse: a damped spring with a top speed, so it overshoots a little and never snaps. */
export function turn(b, dt, yaw, pitch, omega, cap, zeta = .85) { const v = b.view, ey = wrap(yaw - v.yaw), ep = pitch - v.pitch;
  v.vy += (omega * omega * ey - 2 * zeta * omega * v.vy) * dt; v.vp += (omega * omega * ep - 2 * zeta * omega * v.vp) * dt; const s = hyp(v.vy, v.vp); if (s > cap) { v.vy *= cap / s; v.vp *= cap / s; } v.yaw = wrap(v.yaw + v.vy * dt); v.pitch = clamp(v.pitch + v.vp * dt, -1.45, 1.45); return hyp(ey, ep); }
/** Tremble: a slow random walk that is pulled back to zero (2 to 4 Hz). */
const ou = (x, sd, dt, rnd) => x + (-x * 8 * dt) + sd * Math.sqrt(16 * dt) * gauss(rnd);
export function aimAt(b, env, c, dt) {
  const { P, lvl, per } = b, E = env.S.players[c.id], rnd = env.rnd; let f = b.fight;
  if (f.id !== c.id) { const ang = Math.abs(wrap(Math.atan2(c.x - P.x, c.z - P.z) - b.view.yaw)); f = newFight(b, env, c, ang); }
  const seen = c.vis > 0, k = 1 - Math.exp(-dt / .09), tx = seen ? E.x : c.x + c.vx * Math.min(.35, env.now - c.seenT), tz = seen ? E.z : c.z + c.vz * Math.min(.35, env.now - c.seenT);
  if (seen && !f.wasSeen && env.now - f.since > .3) { f.ey += gauss(rnd) * lvl.err * .4; f.ep += gauss(rnd) * lvl.err * .2; } f.wasSeen = seen;
  if (c.vx * f.lvx + c.vz * f.lvz < -.6) { f.ey += gauss(rnd) * lvl.err * .35; } f.lvx = c.vx; f.lvz = c.vz;
  f.x += (tx - f.x) * k; f.z += (tz - f.z) * k; const head = f.head && c.head, eh = eyeH(E), ty = E.y + (head ? eh + .01 : c.vis >= .5 || !c.head ? eh * .68 : eh - .02); f.y += (ty - f.y) * (1 - Math.exp(-dt / .1));
  const lead = .09 * (.75 + .25 * lvl.recoil), ax = f.x + c.vx * lead, az = f.z + c.vz * lead, dx = ax - P.x, dz = az - P.z, d = hyp(dx, dz) || .01, dy = f.y - (P.y + eyeH(P));
  const q = Math.exp(-dt / (lvl.tau * per.steady)); f.ey *= q; f.ep *= q; const near = clamp(6 / d, .35, 1.6); f.ny = ou(f.ny, lvl.track * per.steady * .8 * near, dt, rnd); f.np = ou(f.np, lvl.track * per.steady * .5 * near, dt, rnd);
  const kick = env.recoil(P); // radians the next bullet will leave above and beside the crosshair
  const yaw = Math.atan2(dx, dz) + f.bias / d, pitch = Math.atan2(dy, d), wy = yaw + f.ey + f.ny - kick.yaw * lvl.recoil, wp = pitch + f.ep + f.np - kick.pitch * lvl.recoil;
  turn(b, dt, wy, wp, lvl.omega, lvl.turn); f.d = d;
  // How far off the bullet would go right now, against how big the target looks.
  const oy = wrap(b.view.yaw + kick.yaw - yaw), op = b.view.pitch + kick.pitch - pitch, size = (head ? .13 : .22) / d; f.off = hyp(oy, op * (head ? 1 : .55)) / size; return f;
}
export function newFight(b, env, c, ang = 0) { const { lvl, rnd = env.rnd } = b, P = b.P, s = lvl.err * (1 + ang / .7) * (1 + .4 * Math.min(1, hyp(P.vx, P.vz) / 5)) * (b.holding && ang < .4 ? .55 : 1), E = env.S.players[c.id], fx = Math.sin(b.view.yaw), fz = Math.cos(b.view.yaw), d = hyp(c.x - P.x, c.z - P.z), cls = CLASS[P.weapon];
  b.fight = { id: c.id, since: env.now, ey: gauss(env.rnd) * s, ep: gauss(env.rnd) * s * .45, ny: 0, np: 0, x: c.x, z: c.z, y: E.y + eyeH(E) * .8, lvx: 0, lvz: 0, head: env.rnd() < lvl.head * (cls === 'sniper' || cls === 'shotgun' ? 0 : cls === 'pistol' || cls === 'heavy' ? 1.3 : 1), off: 99, d, on: 0, shots: 0, burst: 0, pause: 0, strafe: 0, dir: env.rnd() < .5 ? -1 : 1, sloppy: env.rnd() < lvl.forget, spray: false, wasSeen: true, crouch: env.rnd() < .35, release: 0,
    bias: 0, grace: env.isHuman(E) && env.rnd() < lvl.misses && Math.abs(wrap(Math.atan2(P.x - E.x, P.z - E.z) - E.yaw)) > .9 ? 1 : 0 }; if (b.fight.grace) b.fight.bias = env.rnd() < .5 ? -.42 : .42; return b.fight; }
