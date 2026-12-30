import test from 'node:test'; import assert from 'node:assert/strict';
import { CPUFluid, still, GRID } from '../js/fluid.js'; import { measure } from '../js/weather.js';
test('processor tea: stirring makes a swirl, milk spreads and stays finite, waves settle', () => {
  const f = new CPUFluid(null), q = still(); let px = 0.5, py = 0;
  for (let i = 1; i <= 240; i++) { const a = i / 60 * 5, x = 0.5 * Math.cos(a), y = 0.5 * Math.sin(a); q.time += q.dt; q.spoonA = [px, py, x, y]; q.spoonV = [(x - px) / q.dt, (y - py) / q.dt, 0.16, 0.8]; q.pour = [0.1, 0, i < 60 ? 1 : 0, 0.5]; q.drops = i % 20 ? [] : [0.2, 0.2, 0.1, 0.4]; f.step(q); px = x; py = y; }
  let m = measure(f.grid, GRID); assert.ok(m.swirl > 0.6, 'swirl ' + m.swirl); assert.ok(m.wind > 0.3 && m.wind < 6); assert.ok(m.milk > 0.01); assert.ok(f.grid.every(Number.isFinite));
  q.spoonV = [0, 0, 0.1, 0]; q.pour = [0, 0, 0, 0]; q.drops = []; for (let i = 0; i < 900; i++) f.step(q);
  const w = m.wind; m = measure(f.grid, GRID); assert.ok(m.wind < w * 0.6);
});
