import { clamp, wrap, hyp, d2, eyeH, gauss, CLASS } from './util.js';
import { reaction } from './profile.js';
const HEAR = { step: 28, jump: 20, land: 20, reload: 12, scope: 8, drop: 10, shot: 80, plantStart: 15, defuseStart: 15, bounce: 20, throw: 8, pin: 5, swing: 8, draw: 5 };
export const contactOf = (b, id) => { let c = b.contacts.get(id); if (!c) b.contacts.set(id, c = { id, vis: 0, meter: 0, known: false, need: .5, x: 0, y: 0, z: 0, vx: 0, vz: 0, t: -99, seenT: -99, since: -99, src: '', head: false, rate: 0, burnt: 0, err: 1.5, told: -99, side: 0 }); return c; };
/** Is the straight line open, walls and smoke both? The same test the player's radar and hit logic use. */
export const clearLine = (env, ax, ay, az, bx, by, bz) => env.world.sight(ax, ay, az, bx, by, bz);

/** Ten times a second per bot, staggered: fill in how much of each enemy shows and how fast that gets noticed. */
export function look(b, env) {
  const P = b.P, ey = P.y + eyeH(P), blind = P.blind?.k || 0;
  for (const E of env.S.players) { if (E.team === P.team) continue; const c = b.contacts.get(E.id);
    if (!E.alive) { if (c) b.contacts.delete(E.id); continue; }
    const dx = E.x - P.x, dz = E.z - P.z, d = hyp(dx, dz) || .01, ang = Math.abs(wrap(Math.atan2(dx, dz) - b.view.yaw)), held = c && c.vis > 0; let vis = 0, head = false;
    if (blind < .45 && (ang < (held ? 1.15 : .88) || d < 1.6)) { const eh = eyeH(E), px = -dz / d * .22, pz = dx / d * .22;
      if (clearLine(env, P.x, ey, P.z, E.x, E.y + eh, E.z)) { vis += .3; head = true; }
      if (clearLine(env, P.x, ey, P.z, E.x, E.y + eh * .74, E.z)) vis += .3;
      if (vis === .6) vis = 1; else { const h = E.y + eh * .8; if (clearLine(env, P.x, ey, P.z, E.x + px, h, E.z + pz)) vis += .2; if (vis < .5 && clearLine(env, P.x, ey, P.z, E.x - px, h, E.z - pz)) vis += .2; } }
    if (!vis) { if (c) { c.vis = 0; c.head = false; } continue; }
    const k = c || contactOf(b, E.id);
    if (!k.vis) { // it just came into view: how ready was I for that?
      const expected = Math.max(env.now - k.t < 5 ? .6 : 0, b.holding && ang < .4 ? 1 : ang < .2 ? .35 : ang < .5 ? .15 : 0, k.known ? 1 : 0) * (hyp(P.vx, P.vz) > 3.5 ? .7 : 1); k.need = reaction(env.rnd, b.lvl, b.per, expected); if (k.meter < .15) k.since = env.now; k.fresh = !k.known; }
    const moving = hyp(E.vx, E.vz) > 1.2 ? 1.2 : .85, far = clamp(1.15 - d / 75, .55, 1), side = ang > .62 ? .5 : 1, flash = blind > .1 ? .5 : 1;
    k.vis = vis; k.head = head; k.rate = Math.min(1.2, (.45 + .55 * vis) * moving * far * side * flash) / k.need; k.d = d;
  }
}
/** Every tick: notice, keep track, forget. */
export function track(b, env, dt) {
  for (const c of b.contacts.values()) { const E = env.S.players[c.id];
    if (c.vis > 0) { if (c.meter < 1) { c.meter += c.rate * dt; if (c.meter >= 1) { c.meter = 1; if (!c.known) { c.known = true; c.first = env.now; b.onSpot?.(c, E); } } }
      if (c.known) { const k = 1 - Math.exp(-dt / .12); c.vx += (E.vx - c.vx) * k; c.vz += (E.vz - c.vz) * k; c.x = E.x; c.y = E.y; c.z = E.z; c.t = c.seenT = env.now; c.src = 'eye'; c.err = 0; } }
    else { c.meter = Math.max(0, c.meter - dt * .8); if (c.known && env.now - c.seenT > 1.2) c.known = false; if (env.now - c.t > 14) b.contacts.delete(c.id); } }
}
/** A rumour of a position: heard, called or felt. It never makes anyone fire, it makes them look. */
export const rumour = (b, env, id, x, y, z, err, src) => { const c = contactOf(b, id); if (env.now - c.seenT < .7) return c; if (src === 'call' && env.now - c.t < 1.5 && c.err < err) return c; const a = env.rnd() * 6.283, r = err * Math.sqrt(env.rnd()); c.x = x + Math.cos(a) * r; c.z = z + Math.sin(a) * r; c.y = y; c.vx = c.vz = 0; c.t = env.now; c.src = src; c.err = err; return c; };
export function hear(b, env, e) {
  const P = b.P, by = e.id ?? e.owner; let rad = HEAR[e.type]; if (!rad || by == null || by === b.id) return; const E = env.S.players[by]; if (!E || E.team === P.team || e.type === 'bounce') return;
  if (e.type === 'step') rad *= clamp(e.loud ?? 1, 0, 1); if (e.type === 'shot') { if (e.silent) rad = 25; if (e.item === 'knife') rad = 8; } if (P.blind?.k > .5) rad *= .6; rad *= b.lvl.hear;
  const x = e.x ?? e.ox ?? E.x, z = e.z ?? e.oz ?? E.z, d = hyp(x - P.x, z - P.z); if (d > rad) return; if (d > rad * .6 && !env.world.sight(P.x, P.y + 1.6, P.z, x, E.y + 1.4, z)) return;
  const c = rumour(b, env, by, x, E.y, z, Math.max(1, d * .08), 'ear'); c.sound = e.type; b.heard = { x: c.x, y: c.y, z: c.z, t: env.now, d, type: e.type, id: by }; b.onHear?.(c, e, d);
}
/** Being shot tells you roughly where from, a moment later. */
export function pain(b, env, e) { const A = env.S.players[e.by]; if (!A || A.team === b.P.team) return; const c = rumour(b, env, e.by, A.x, A.y, A.z, 1.5 + d2(A, b.P) * .06, 'hit'); c.meter = Math.max(c.meter, .25); b.hit = { t: env.now, x: c.x, y: c.y, z: c.z, by: e.by, dmg: (env.now - (b.hit?.t ?? -9) < 1 ? b.hit.dmg : 0) + (e.dmg || 0) }; }
