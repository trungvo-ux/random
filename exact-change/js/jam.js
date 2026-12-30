// A thing hanging off the end of a coil is a pendulum with a grip. Rock the machine in time with it and it lets go.
// Rock it out of time, or in a temper, and the tilt switch wins.
export const OMEGA = 5.6;           // rad/s, so one swing takes 1.12 s
export const TILT_LIMIT = 1;
export const hang = (code, grip = 0.62) => ({ code, grip, ang: 0.16, vel: 0 });
export function stepHang(h, dt) {
  h.vel += (-OMEGA * OMEGA * h.ang - 0.55 * h.vel) * dt; h.ang += h.vel * dt;
  if (Math.abs(h.ang) > h.grip * 0.7) h.grip -= 0.05 * dt;   // it tires
  return Math.abs(h.ang) > h.grip;
}
export const kick = (h, dir, energy) => { h.vel += dir * energy * 2.9; };
export const tapGlass = h => { h.vel += (h.vel >= 0 ? 1 : -1) * 0.35; };
export const newTilt = () => ({ v: 0, tripped: false });
export function shove(t, energy) { t.v += 0.12 + energy * 0.28; if (t.v >= TILT_LIMIT) t.tripped = true; return t.tripped; }
export const stepTilt = (t, dt) => { t.v = Math.max(0, t.v - 0.13 * dt); };
// Does this one catch on the way out? Grudges make it likelier, favours less so. The first sale is never cruel.
export function catches(stickiness, love, sales, roll) {
  if (sales === 0) return false;
  if (sales === 2) return true;                      // everybody meets the coil by their third purchase
  return roll < stickiness - love * 0.02;
}
