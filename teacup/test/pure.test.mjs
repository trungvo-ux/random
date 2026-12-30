import test from 'node:test'; import assert from 'node:assert/strict';
import { beaufort, stage, stepStorm, cool, HALF_LIFE, steam, stepSkin, measure } from '../js/weather.js';
import { forecast, windName, hazard, visibility } from '../js/forecast.js';
import { launch, stepBoat, righting, vanishing } from '../js/boat.js';
import { dunk, stepBiscuit } from '../js/biscuit.js';
import { newLog, logStir, signature, read, figurePoint } from '../js/leaves.js';

const areas = (vx, vy) => [{ name: 'Rim', vx: 0, vy: 0, wind: 0.01, wave: 0 }, { name: 'Saucer', vx, vy, wind: Math.hypot(vx, vy), wave: 0 }];
const base = { level: 0.8, areas: areas(0, 0), wave: 0.02, power: 0, swirl: 0, milk: 0, deep: 0, steam: 0, temp: 0.8 };

test('Beaufort is monotonic and capped', () => { let p = 0; for (let v = 0; v < 6; v += 0.05) { const b = beaufort(v); assert.ok(b >= p && b <= 12); p = b; } assert.equal(beaufort(0), 0); assert.equal(beaufort(5), 12); });
test('winds are named for where they come from', () => { assert.equal(windName(0, 1), 'northerly'); assert.equal(windName(-1, 0), 'easterly'); assert.equal(windName(1, 0), 'westerly'); assert.equal(windName(0, -1), 'southerly'); });
test('the line from the brief comes out of the state that deserves it', () => {
  assert.equal(forecast({ ...base, areas: areas(0, 0.93), biscuit: { soft: 0.2 }, milk: 0.6 }), 'Saucer: northerly 7, occasionally biscuit. Visibility: milky.');
});
test('calm tea has nothing to report, storms go cyclonic, empties read the leaves', () => {
  assert.match(forecast({ ...base, wave: 0 }), /calm, nothing to report\. Visibility: good, to the bottom\.$/);
  assert.match(forecast({ ...base, areas: areas(0, 1.9), power: 0.9, swirl: 0.9 }), /cyclonic 11.*goodbye/);
  assert.match(forecast({ ...base, level: 0 }), /^Dregs/);
});
test('hazards rank by alarm', () => { assert.equal(hazard({ overboard: 2, monster: true }), 'two hands overboard'); assert.equal(hazard({ biscuit: { soft: 0.9 }, monster: true }), 'biscuit losing its nerve'); assert.equal(visibility({ milk: 0.3 }), 'milk in patches'); });
test('stages have hysteresis', () => { assert.equal(stage('calm', 0.35), 'gale'); assert.equal(stage('gale', 0.3), 'gale'); assert.equal(stage('gale', 0.2), 'breeze'); assert.equal(stage('cyclone', 0), 'calm'); });
test('a storm needs wind and heat', () => {
  const run = (wind, temp) => { let p = 0; for (let i = 0; i < 1200; i++) p = stepStorm(p, { wind, swirl: 0.95 }, temp, 1 / 60); return p; };
  assert.ok(run(1.4, 0.9) > 0.84); assert.ok(run(0.2, 0.9) < 0.05); assert.ok(run(1.4, 0.05) < 0.5);
});
test('tea halves its heat on schedule, blowing hurries it, steam and skin follow', () => {
  assert.ok(Math.abs(cool(1, HALF_LIFE) - 0.5) < 1e-9); assert.ok(cool(1, 10, { blow: 1 }) < cool(1, 10)); assert.ok(steam(0.9) > steam(0.4)); assert.equal(steam(0.1), 0);
  let still = 0, stirred = 0.5; for (let i = 0; i < 1800; i++) { still = stepSkin(still, { temp: 0.25, wind: 0, milk: 0.6 }, 1 / 60); stirred = stepSkin(stirred, { temp: 0.25, wind: 0.8, milk: 0.6 }, 1 / 60); }
  assert.ok(still > 0.6); assert.ok(stirred < 0.01);
});
test('measure finds a vortex, its direction and its eye', () => {
  const n = 48, g = new Float32Array(n * n * 8);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = (i + .5) / n * 2 - 1 - 0.2, y = (j + .5) / n * 2 - 1, r2 = x * x + y * y, o = (j * n + i) * 8, f = Math.exp(-r2 * 6) * 4; g[o] = -y * f; g[o + 1] = x * f; g[o + 4] = Math.max(0, 1 - r2 * 6) * f * 2; }
  const m = measure(g, n); assert.ok(m.swirl > 0.6); assert.ok(Math.abs(m.eye.x - 0.2) < 0.03 && Math.abs(m.eye.y) < 0.03); assert.equal(m.wave, 0);
});
test('paper boat: rights itself when dry, not past vanishing, worse with water aboard', () => {
  assert.ok(righting(0.4) < 0); assert.ok(righting(1.4) > 0); assert.ok(vanishing(0.8) < vanishing(0));
  const settle = (heel, water, beam = 0) => { const b = launch({ heel, water }); for (let i = 0; i < 600; i++) stepBoat(b, { beam, keel: 0, chop: 0 }, 1 / 60); return b; };
  assert.equal(settle(0.7, 0).state, 'sailing'); assert.ok(Math.abs(settle(0.7, 0).heel) < 0.01); assert.notEqual(settle(1.3, 0).state, 'sailing'); assert.notEqual(settle(0.85, 0.9).state, 'sailing');
});
test('paper boat rides a breeze and loses to steep breaking chop', () => {
  const sail = amp => { const b = launch(); for (let i = 0; i < 60 * 40; i++) stepBoat(b, { beam: amp * Math.sin(i / 60 * 5), keel: amp * Math.cos(i / 60 * 4), chop: amp }, 1 / 60); return b.state; };
  assert.equal(sail(0.15), 'sailing'); assert.notEqual(sail(1.1), 'sailing');
});
test('biscuit softens in about half a minute, and betrays anyone standing on it', () => {
  const t = env => { const b = dunk(); let s = 0; while (!b.fallen && s < 300) { stepBiscuit(b, env, 1 / 30); s += 1 / 30; } return [s, b.worst]; };
  const [alone] = t({ temp: 0.9, wind: 0.05, wave: 0 }), [crowded, worst] = t({ temp: 0.9, wind: 0.05, wave: 0.1, occupied: true });
  assert.ok(alone > 22 && alone < 50, String(alone)); assert.ok(crowded < alone && worst);
});
test('the leaves know how you stirred', () => {
  const stir = f => { const l = newLog(); let p = f(0); for (let i = 1; i <= 600; i++) { const q = f(i / 600); logStir(l, ...p, ...q, 1 / 60); p = q; } return signature(l); };
  const circ = (n, h, r = 0.6) => t => [r * Math.cos(h * t * n * 6.2832), r * Math.sin(h * t * n * 6.2832)];
  assert.equal(read(stir(circ(5, 1))).name, 'A spiral, clockwise'); assert.equal(read(stir(circ(5, -1))).name, 'A spiral, anticlockwise');
  assert.equal(read(stir(t => [0.6 * Math.sin(t * 30), 0.3])).figure, 'waves'); assert.equal(read(stir(t => [0.02, 0.6 * Math.sin(t * 30)])).figure, 'fish');
  assert.equal(read(signature(newLog())).figure, 'heap'); assert.equal(read({ ...stir(circ(8, 1)), storm: 1 }).figure, 'eye');
  const star = read(stir(t => { const a = 2.2 * Math.sin(t * 6.2832 * 2.5); return [0.6 * Math.cos(a), 0.6 * Math.sin(a)]; })); assert.equal(star.figure, 'star');
  for (const figure of ['heap', 'eye', 'star', 'spiral', 'ring', 'anchor', 'waves', 'fish', 'bird']) for (let u = 0; u <= 1; u += 0.01) { const [x, y] = figurePoint({ figure, n: 4 }, { hand: 1 }, u, 0.3, 0.9); assert.ok(Math.hypot(x, y) < 0.95, figure + u); }
});

test('the wireless says what to do about the boat, in order of urgency', () => {
  const gale = { ...base, areas: areas(0, 1.9), power: 0.9, swirl: 0.9, boat: 'sailing' };
  assert.match(forecast({ ...gale, aboard: 0 }), /reconsider/); assert.match(forecast({ ...gale, aboard: 0.3 }), /bailing/); assert.match(forecast({ ...gale, aboard: 0.7 }), /pick them up/);
  assert.match(forecast({ ...gale, boat: 'none', overboard: 3 }), /three hands overboard.*any finger/);
});
test('a boat in a full storm takes long enough to sink that it can be rescued', () => {
  const b = launch(); let t = 0; while (b.state === 'sailing' && t < 200) { t += 1 / 60; stepBoat(b, { beam: 0.25 * Math.sin(t * 5), keel: 0, chop: 0.75 + 0.35 * Math.sin(t * 3), rain: 1 }, 1 / 60); }
  assert.ok(t > 18 && t < 60, `sank after ${t.toFixed(1)} s`);
});
