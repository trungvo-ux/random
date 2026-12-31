// How a body moves: friction, then accelerate. No easing anywhere: the gap between letting go (203 ms) and counter-strafing (70 ms) IS the skill.
import { STAND, CROUCH } from './world.js';
export const DT = 1 / 64, GRAV = 20.32, JUMP = 7.67, EYE = 1.63, EYE_CROUCH = 1.17;
const FRICTION = 5.2, ACCEL = 5.5, STOP = 2.032, AIRACCEL = 12, AIRCAP = .762, WALK = .52, DUCK = .34, DUCK_TIME = .17;
export const FALL_SAFE = 12.9, FALL_DEAD = 26;

export function groundMove(b, wx, wz, max, dt, scale = 1) {
  const s = Math.hypot(b.vx, b.vz);
  if (s > 1e-4) { const k = Math.max(0, s - Math.max(s, STOP) * FRICTION * dt) / s; b.vx *= k; b.vz *= k; } else b.vx = b.vz = 0;
  if (wx || wz) { const add = max - (b.vx * wx + b.vz * wz); if (add > 0) { const a = Math.min(add, ACCEL * dt * Math.max(max, 6.35) * scale); b.vx += wx * a; b.vz += wz * a; } }
}
export function airMove(b, wx, wz, max, dt) {
  const add = Math.min(max, AIRCAP) - (b.vx * wx + b.vz * wz);
  if ((wx || wz) && add > 0) { const a = Math.min(add, AIRACCEL * max * dt); b.vx += wx * a; b.vz += wz * a; }
}
export const heightOf = c => STAND - (STAND - CROUCH) * c;

/** One tick of legs. `max` is the held item's top speed; `locked` = no walking (freeze, planting, defusing). */
export function movePlayer(world, p, cmd, max, dt, locked, emit, t) {
  // crouch
  let want = cmd.crouch ? 1 : 0;
  if (want && !p.wantCrouch) { if (t - p.duckT < .4) p.duckRate = Math.max(.4, p.duckRate * .75); p.duckT = t; } p.wantCrouch = want;
  p.duckRate = Math.min(1, p.duckRate + dt * .6);
  if (!want && p.crouch > 0 && p.grounded && !world.fits(p.x, p.y, p.z, STAND)) want = 1;          // no room to stand: stay right down
  if (p.crouch !== want) {
    let c = want ? Math.min(1, p.crouch + dt / DUCK_TIME * p.duckRate) : Math.max(0, p.crouch - dt / DUCK_TIME * p.duckRate); const dc = c - p.crouch, h = heightOf(c);
    if (!p.grounded) { const y = p.y + dc * .23; if (world.fits(p.x, y, p.z, h)) { p.y = y; p.crouch = c; } else if (world.fits(p.x, p.y, p.z, h)) p.crouch = c; }
    else if (dc < 0 ? world.fits(p.x, p.y, p.z, h) : true) p.crouch = c;
    p.h = heightOf(p.crouch);
  }
  // wish direction. right = (-cos yaw, 0, sin yaw)
  let wx = 0, wz = 0; p.walking = !!cmd.walk;
  if (!locked) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw), mx = cmd.moveX || 0, mz = cmd.moveZ || 0; wx = s * mz - c * mx; wz = c * mz + s * mx; }
  let l = Math.hypot(wx, wz); if (l < .05) { wx = wz = l = 0; } else { wx /= l; wz /= l; l = Math.min(1, l); }
  const mode = Math.min(p.walking ? WALK : 1, 1 - (1 - DUCK) * p.crouch), slow = p.tag * (1 - .25 * p.landSlow);
  const top = max * mode * slow * (l || 1);
  // jump: a fresh press each time
  if (cmd.jump && !p.jumpHeld && p.grounded && !locked) { p.vy = JUMP * (t - p.jumpT < .5 + .755 ? .85 : 1); p.jumpT = t; p.grounded = false; emit({ type: 'jump', id: p.id, x: p.x, y: p.y, z: p.z, mat: p.floorMat }); }
  p.jumpHeld = !!cmd.jump;
  const was = p.grounded; if (was) p.peak = p.y; else p.peak = Math.max(p.peak, p.y);
  if (was) groundMove(p, wx, wz, top, dt, Math.max(.62, mode)); else { airMove(p, wx, wz, max, dt); p.vy -= GRAV * dt / 2; }
  const px = p.x, pz = p.z; world.move(p, dt);
  if (!p.grounded && !was) p.vy -= GRAV * dt / 2;
  p.landSlow = Math.max(0, p.landSlow - dt / .3);
  let fell = 0;
  if (p.landV) { const drop = p.peak - p.y, v = p.landV; p.landSlow = Math.min(1, v / JUMP); fell = p.landSlow; const s = Math.hypot(p.vx, p.vz), m = max * (1 - .25 * p.landSlow); if (s > m) { p.vx *= m / s; p.vz *= m / s; }
    if (drop > .25) emit({ type: 'land', id: p.id, drop, mat: p.floorMat, x: p.x, y: p.y, z: p.z }); p.peak = p.y; p.stepD = 0; }
  if (p.tag < 1) p.tag = Math.min(1, p.tag + p.tagRate * dt);
  // steps
  const d = Math.hypot(p.x - px, p.z - pz); p.speed = Math.hypot(p.vx, p.vz);
  if (Math.abs(p.rose) > d * 1.05 + .005) p.smooth -= p.rose; p.smooth *= Math.exp(-dt / .055); if (Math.abs(p.smooth) < .001) p.smooth = 0; p.smooth = Math.max(-.6, Math.min(.6, p.smooth));
  if (p.grounded && p.speed > .8) { p.stepD += d; const stride = p.speed > 3.4 ? 1.95 : 1.35; if (p.stepD >= stride) { p.stepD -= stride; const quiet = p.walking || p.crouch > .5 || p.speed < max * .55; emit({ type: 'step', id: p.id, mat: p.floorMat, loud: quiet ? 0 : Math.min(1, p.speed / 5.4), x: p.x, y: p.y, z: p.z }); } }
  else if (p.speed < .3) p.stepD = Math.min(p.stepD, .9);
  p.eyeY = EYE - (EYE - EYE_CROUCH) * p.crouch + p.smooth;
  return fell;
}

/** Bodies push each other apart softly. The one who stands still barely budges. */
export function crowd(world, players, dt, frozen) {
  if (frozen) return;
  for (let i = 0; i < players.length; i++) { const a = players[i]; if (!a.alive) continue;
    for (let j = i + 1; j < players.length; j++) { const b = players[j]; if (!b.alive) continue; let dx = b.x - a.x, dz = b.z - a.z; const d2 = dx * dx + dz * dz; if (d2 > .5776 || Math.abs(a.y - b.y) > 1.6) continue;
      let d = Math.sqrt(d2); if (d < 1e-3) { dx = Math.sin(a.id * 2.4 + b.id); dz = Math.cos(a.id * 2.4 + b.id); d = 1; } dx /= d; dz /= d;
      const pen = .76 - Math.sqrt(d2), k = Math.min(pen, (a.side === b.side ? 3.2 : 7) * dt * (.4 + pen * 2)); let wa = .15 + a.speed, wb = .15 + b.speed; if (a.act) wa = 0; if (b.act) wb = 0; const s = wa + wb; if (!s) continue;
      world.push(a, -dx * k * wa / s, -dz * k * wa / s); world.push(b, dx * k * wb / s, dz * k * wb / s); } }
}
