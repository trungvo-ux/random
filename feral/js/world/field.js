// The memory of the grass: a coarse grid where every cell is three small springs (push x, push z, press).
// Actors and the pointer set targets; when they move on, the grass springs back and wobbles. Costs the same for 1 actor or 40.
export const FIELD_N = 112, FIELD_SIZE = 34;
const N = FIELD_N, CELL = FIELD_SIZE / N, HALF = FIELD_SIZE / 2;

export function createField() {
  const n = N * N, pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), goal = new Float32Array(n * 3), shade = new Float32Array(n), data = new Uint8Array(n * 4).fill(128);
  for (let i = 3; i < data.length; i += 4) data[i] = 0;
  const last = { x: 0, z: 0, on: false, vx: 0, vz: 0 };

  // Push outward around (x, z); press flat inside r. `soft` is how far the parting reaches past r.
  function stamp(x, z, r, soft, push, press, cx = 0, cz = 0) {
    const reach = r + soft, x0 = Math.max(0, Math.floor((x - reach + HALF) / CELL)), x1 = Math.min(N - 1, Math.ceil((x + reach + HALF) / CELL)), z0 = Math.max(0, Math.floor((z - reach + HALF) / CELL)), z1 = Math.min(N - 1, Math.ceil((z + reach + HALF) / CELL));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const dx = (i + .5) * CELL - HALF - x, dz = (j + .5) * CELL - HALF - z, d = Math.hypot(dx, dz); if (d >= reach) continue;
      const k = (j * N + i) * 3, f = d < r ? 1 : 1 - (d - r) / soft, s = f * f * (3 - 2 * f), q = push * s * Math.min(1, d / (r * .5 + .1)) / (d + .001);
      goal[k] += dx * q + cx * s; goal[k + 1] += dz * q + cz * s; goal[k + 2] = Math.max(goal[k + 2], press * s);
    }
  }
  function blob(x, z, r, a) {
    const x0 = Math.max(0, Math.floor((x - r + HALF) / CELL)), x1 = Math.min(N - 1, Math.ceil((x + r + HALF) / CELL)), z0 = Math.max(0, Math.floor((z - r + HALF) / CELL)), z1 = Math.min(N - 1, Math.ceil((z + r + HALF) / CELL));
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) { const d = Math.hypot((i + .5) * CELL - HALF - x, (j + .5) * CELL - HALF - z) / r; if (d < 1) shade[j * N + i] = Math.max(shade[j * N + i], a * (1 - d * d)); }
  }
  return {
    data, blob,
    begin() { goal.fill(0); shade.fill(0); },
    actor(a) { stamp(a.x, a.z, a.r * .8, a.r * .55 + .25, .62, .92); blob(a.x, a.z, a.r * 1.35 + .2, .75); },
    pointer(p, dt) {
      if (!p) { last.on = false; last.vx = last.vz = 0; return; }
      if (last.on && dt > 0) { const e = 1 - Math.exp(-dt * 14); last.vx += ((p.x - last.x) / dt - last.vx) * e; last.vz += ((p.z - last.z) / dt - last.vz) * e; }
      last.x = p.x; last.z = p.z; last.on = true;
      const s = Math.hypot(last.vx, last.vz), c = s > .01 ? Math.min(.75, s * .07) / s : 0; // moving fast combs the grass along
      stamp(p.x, p.z, .35, 1.25, .8, .3, last.vx * c, last.vz * c);
    },
    step(dt) {
      let left = Math.min(dt, .05);
      while (left > 1e-5) {
        const h = Math.min(left, 1 / 60); left -= h;
        for (let i = 0; i < pos.length; i++) {
          const g = goal[i], d = g - pos[i]; if (d === 0 && vel[i] === 0) continue;
          const on = g !== 0; // quick to part, slower and wobblier to recover
          vel[i] += (d * (on ? 260 : 62) - vel[i] * (on ? 24 : 5.2)) * h; pos[i] += vel[i] * h;
          if (!on && Math.abs(pos[i]) < 2e-3 && Math.abs(vel[i]) < 2e-2) pos[i] = vel[i] = 0;
        }
      }
      for (let i = 0, k = 0, m = 0; i < n; i++, k += 3, m += 4) {
        data[m] = Math.max(0, Math.min(255, 128.5 + pos[k] * 127)); data[m + 1] = Math.max(0, Math.min(255, 128.5 + pos[k + 1] * 127)); data[m + 2] = Math.max(0, Math.min(255, 128.5 + pos[k + 2] * 127)); data[m + 3] = Math.min(255, shade[i] * 255);
      }
    },
  };
}
