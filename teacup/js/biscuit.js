// A biscuit in tea is an island with a deadline.
import { clamp } from './weather.js';
export const dunk = () => ({ soft: 0, fallen: false, age: 0, crumble: 0 });

// Softening: heat drives it, motion helps, the last third goes faster than you expect.
export function softening(b, { temp, wind }) { return (0.011 + 0.017 * temp + 0.018 * Math.min(wind, 1.5)) * (1 + 1.4 * b.soft * b.soft); }

// It waits for the worst moment. With somebody standing on it, a soft biscuit goes at the next excuse:
// a wave, lightning, or everyone having just got comfortable.
export function stepBiscuit(b, env, dt) {
  if (b.fallen) { b.crumble = clamp(b.crumble + dt / 5); return b; }
  b.age += dt; b.soft = clamp(b.soft + dt * softening(b, env));
  const worst = env.occupied && b.soft > 0.72 && (env.wave > 0.05 || env.lightning || env.comfort > 5);
  if (b.soft >= 1 || worst) { b.fallen = true; b.worst = !!worst; }
  return b;
}
