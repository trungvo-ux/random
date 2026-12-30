// A paper boat's stability, the way a naval architect would do it, only smaller.
import { clamp } from './weather.js';

export const VANISH = 1.05; // radians of heel past which paper stops pushing back
// Righting arm: rises, peaks, disappears. Water aboard lowers the peak and the vanishing angle (free surface effect).
export const vanishing = water => VANISH * (1 - 0.45 * clamp(water));
export function righting(heel, water = 0) {
  const v = vanishing(water), a = Math.abs(heel);
  if (a >= Math.PI) return 0;
  const arm = a < v ? Math.sin(a / v * Math.PI) : -0.8 * Math.sin((a - v) / (Math.PI - v) * Math.PI);
  return -Math.sign(heel) * arm * (1 - 0.35 * clamp(water));
}

export const launch = (o = {}) => ({ heel: 0, heelV: 0, pitch: 0, pitchV: 0, water: 0, paper: 1, state: 'sailing', sinkT: 0, ...o });

// env: slope across the beam, slope along the keel, chop (steepness), rain 0..1, bump (impulse from ice)
export function stepBoat(b, env, dt) {
  if (b.state === 'sunk') return b;
  if (b.state === 'sailing') {
    const drive = 46 * (env.beam - Math.sin(b.heel) * 0) + (env.gust || 0) + (env.bump || 0) / dt;
    b.heelV += dt * (62 * righting(b.heel, b.water) + drive - 5.5 * b.heelV);
    b.heel += dt * b.heelV;
    b.pitchV += dt * (90 * (Math.atan(env.keel) - b.pitch) - 9 * b.pitchV); b.pitch += dt * b.pitchV;
    // Tuned so a full storm takes about twenty seconds to fill it: long enough to notice and to do something.
    // gunwales go under past about 35 degrees; chop and rain come in over the top; the crew bail a little
    const over = Math.max(0, Math.abs(b.heel) - 0.6) * 0.6 + Math.max(0, env.chop - 0.3) * 0.13 + (env.rain || 0) * 0.008;
    b.water = clamp(b.water + dt * (over - 0.022 * (b.water > 0 ? 1 : 0)));
    b.paper = clamp(b.paper - dt * (0.0006 + 0.012 * b.water));
    if (Math.abs(b.heel) > vanishing(b.water) + 0.12) b.state = 'capsized';
    else if (b.water >= 0.98) b.state = 'foundering';
  } else { // going down: capsized boats turn turtle first
    const goal = b.state === 'capsized' ? Math.sign(b.heel || 1) * 2.7 : b.heel * 0.96;
    b.heelV += dt * (22 * (goal - b.heel) - 5 * b.heelV); b.heel += dt * b.heelV;
    b.pitchV += dt * (6 * (0.7 - b.pitch) - 3 * b.pitchV); b.pitch += dt * b.pitchV;
    b.sinkT += dt / 6; if (b.sinkT >= 1) b.state = 'sunk';
  }
  return b;
}
