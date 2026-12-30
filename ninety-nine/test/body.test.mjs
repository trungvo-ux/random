import test from 'node:test';
import assert from 'node:assert/strict';
import { FEEL, N, makeBody, stepBody, shape, track, nearest, kick } from '../js/body.js';
const box = { w: 1280, h: 800, T: 40, x0: 100, x1: 1160, y: 500 };
const POSES = ['bar', 'slider', 'volume', 'scroll', 'thermo', 'segments', 'ring', 'line'];
test('it stays in one piece in every pose and mood, however it is treated', () => {
  const b = makeBody(); stepBody(b, 0, { feel: FEEL.system, name: 'bar', box, edge: 0 });
  for (const name of POSES) for (const feel of Object.values(FEEL)) {
    for (let i = 0; i < 240; i++) {
      if (i % 60 === 0) kick(b, 0.5, 900);
      stepBody(b, 0.0045, { feel, name, box, edge: i % 80 < 40 ? 0.9 : 0.2, pointer: { x: 600, y: 480, on: true, down: i % 100 > 50 } });
    }
    for (let i = 0; i < N; i++) assert.ok(Number.isFinite(b.x[i] + b.y[i] + b.h[i]) && Math.abs(b.y[i]) < 3000, name);
    assert.ok(!/NaN/.test(shape(b, 0.1, 0.8, 20, { ring: name === 'ring', tilt: b.tilt.x }) + track(b)));
  }
});
test('it settles where it should', () => {
  const b = makeBody(); for (let i = 0; i < 2400; i++) stepBody(b, 0.004, { feel: FEEL.curious, name: 'bar', box, edge: 0.4 });
  assert.ok(Math.abs(b.edge.x - 0.4) < 0.005); assert.ok(Math.abs(b.y[30] - 500) < 2); assert.ok(nearest(b, 630, 500).d < 3);
});
