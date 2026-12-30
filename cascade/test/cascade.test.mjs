import test from 'node:test'; import assert from 'node:assert/strict';
import * as T from '../js/table.js';
import { makeBody, makeFlippers, tick, TICK, VMAX, Flipper } from '../js/physics.js';
import { Cascade, review, tuple, ID, INLINE } from '../js/cascade.js';
import { Game, SKILL, NOTCH } from '../js/game.js';
import { seeded } from '../js/bot.js';
import { play } from '../dev/bot.mjs';

const world = b => ({ bodies: [b], colliders: T.buildColliders(), flippers: makeFlippers() });
const inside = b => b.x > 20 && b.x < 520 && b.y > 19 && (b.y > 270 || Math.hypot(b.x - 270, b.y - 270) < 250);
const playing = (o = {}) => { const g = new Game({ rnd: seeded(3) }); g.start(); g.phase = 'play'; g.save = 99; Object.assign(g.bodies[0], { x: 251, y: 600, lane: false, vx: 0, vy: 0 }, o); return g; };
const run = (g, s) => { for (let i = 0; i < s / TICK; i++) g.step(); };

test('nothing tunnels at top speed, round or square', () => {
  const rnd = seeded(5), probe = new Game({ rnd }); let n = 0;
  for (let i = 0; i < 700; i++) {
    const x = 30 + rnd() * 440, y = 60 + rnd() * 760; if (!probe.isFree(x, y, 16)) continue; n++;
    const a = rnd() * 6.283, b = makeBody(x, y, { vx: Math.cos(a) * VMAX, vy: Math.sin(a) * VMAX, box: i % 2 === 1, w: rnd() * 40 }), w = world(b); w.flippers.forEach(f => { f.held = i % 3 === 0; });
    for (let k = 0; k < 160; k++) { const v = Math.hypot(b.vx, b.vy); if (v > 100 && k < 60) { b.vx *= VMAX / v; b.vy *= VMAX / v; } tick(w);
      assert.ok(inside(b), `left the table at ${b.x},${b.y}`); assert.ok(!(b.y > 300 && b.x > 482), 'went through the plunger wall');
      for (const s of T.SOLIDS) { let hit = false; for (let p = 0, q = s.length - 1; p < s.length; q = p++) { const [ax, ay] = s[p], [bx, by] = s[q]; if (ay > b.y !== by > b.y && b.x < (bx - ax) * (b.y - ay) / (by - ay) + ax) hit = !hit; } if (hit && s !== T.SOLIDS[3] && s !== T.SOLIDS[4]) assert.fail(`inside a solid at ${b.x},${b.y}`); }
      if (b.y > 950) break; }
  } assert.ok(n > 200);
});
test('a square comes to rest flat, and gains no energy doing it', () => {
  const floor = { k: 'seg', ax: 0, ay: 500, bx: 500, by: 500, rad: 3, e: .32, on: true, len: 500, ux: 1, uy: 0, x0: -3, x1: 503, y0: 497, y1: 503 };
  for (let i = 0; i < 12; i++) { const b = makeBody(250, 300, { box: true, a: i * .13, w: i - 6 }), w = { bodies: [b], colliders: [floor], flippers: [] }; let peak = 1e9; for (let k = 0; k < 240 * 5; k++) { tick(w); if (k > 240) peak = Math.min(peak, b.y); }
    assert.ok(Math.abs(b.vy) < 12 && Math.abs(b.w) < .6, `still moving ${b.vy} ${b.w}`); assert.ok(Math.abs(b.y - (500 - 3 - b.r)) < 1.5, 'height ' + b.y); assert.ok(Math.abs(Math.sin(2 * b.a)) < .08, 'not flat ' + b.a); assert.ok(peak > 300); }
});
test('a square tumbles, a glancing disc spins', () => { const g = playing({ x: 251, y: 610, vx: 200, vy: 300 }); g.declare('border-radius', '0', 0, 0); let w = 0; for (let i = 0; i < 400; i++) { g.step(); w = Math.max(w, Math.abs(g.bodies[0].w)); } assert.ok(w > 2); });
test('a tap is a softer shot than a hold, and a fresh flipper catches', () => {
  const shot = hold => { const b = makeBody(212, 874, {}), w = world(b); w.colliders = []; w.flippers[0].held = false; for (let i = 0; i < 40; i++) tick(w); w.flippers[0].held = true; let v = 0; for (let i = 0; i < 60; i++) { if (i === hold) w.flippers[0].held = false; tick(w); v = Math.max(v, -b.vy); } return v; };
  const tap = shot(4), full = shot(60); assert.ok(full > 900, 'full ' + full); assert.ok(tap < full * .85, `${tap} vs ${full}`);
  const f = new Flipper(T.FLIPPERS[0]); f.held = true; f.step(TICK); assert.notEqual(f.a, f.rest, 'moves on the very first tick');
});
test('every declaration changes play, and lets go again', () => {
  const g = playing(), b = g.bodies[0], hold = s => { for (let i = 0; i < s / TICK; i++) { g.dress(b, TICK); } };
  const cases = [['border-radius', '0', () => b.box], ['transform', 'scale(2)', () => b.r > 21 && b.heavy], ['float', 'left', () => b.ax < 0], ['z-index', '9999', () => b.high], ['margin', '0 auto', () => { b.x = 180; g.dress(b, TICK); return b.ax > 0; }], ['filter', 'blur(2px)', () => b.soft < .5], ['rotate', '15deg', () => b.tilt > .2]];
  for (const [p, v, on] of cases) { Object.assign(b, { x: 180, y: 600, vx: 0, vy: 0 }); hold(.5); assert.ok(!on(), p + ' before'); g.declare(p, v, 0, 0); hold(.5); assert.ok(on(), p + ' applies'); g.css.tick(99); hold(1); assert.equal(g.css.live(p), undefined); assert.ok(!on(), p + ' reverts'); }
  const m = g.mult; g.declare('mix-blend-mode', 'multiply', 0, 0); assert.equal(g.mult, m * 2); g.css.end('mix-blend-mode'); assert.equal(g.mult, m);
});
test('fixed, flex and grab', () => {
  let g = playing({ x: 112, y: 236 }); let seen = 0; for (let i = 0; i < 240 * 7; i++) { g.step(); seen = Math.max(seen, g.scroll); } assert.ok(seen > 400); assert.ok(!g.css.live('position')); assert.ok(!g.bodies.some(b => b.fixed));
  g = playing(); g.split(g.bodies[0]); assert.equal(g.bodies.length, 3); run(g, .7); const xs = g.bodies.map(b => b.x).sort((a, b) => a - b); assert.ok(Math.abs(xs[1] - xs[0] - (xs[2] - xs[1])) < 1e-6);
  g = playing(); assert.ok(!g.grab(251, 600)); g.declare('cursor', 'grab', 0, 0); assert.ok(g.grab(251, 600)); g.dragTo(300, 560); run(g, .5); assert.ok(Math.hypot(g.bodies[0].x - 300, g.bodies[0].y - 560) < 12); g.drop(); assert.ok(!g.grab(), 'only once');
});
test('!important wins, multiplies, and runs out', () => {
  const c = new Cascade(); c.apply('float', 'left'); c.lock(); assert.equal(c.apply('float', 'right').state, 'overridden'); assert.equal(c.value('float'), 'left'); assert.equal(c.locks, 1); assert.match(c.sheet(), /float: left !important;/); c.tick(20); assert.equal(c.locks, 0); c.apply('float', 'right'); assert.equal(c.value('float'), 'right');
});
test('score is a specificity in bytes', () => { assert.deepEqual(tuple(ID + 3 * 256), [0, 1, 3, 0]); assert.deepEqual(tuple(256 * 256), [0, 1, 0, 0]); assert.deepEqual(tuple(INLINE + 5), [1, 0, 0, 5]); });
test('center a div: open door, a few pixels of work, 1,0,0,0', () => {
  const g = playing(); g.qualify('auto'); g.qualify('margin'); g.qualify('flex'); assert.ok(g.wizard); g.center(g.bodies[0]); run(g, .6); while (g.c.off) g.shim(-Math.sign(g.c.off)); run(g, 1); assert.equal(tuple(g.score)[0], 1); run(g, 6); assert.equal(g.phase, 'play'); assert.ok(!g.wizard);
});
test('200 balls by a mediocre bot: no NaN, nobody stuck, sane times, valid sheets', () => {
  const r = play(200, 7), q = p => r.times[Math.floor(200 * p)]; assert.equal(r.times.length, 200); assert.ok(!r.count.nan); console.log('ball time p10/median/p90:', q(.1).toFixed(1), q(.5).toFixed(1), q(.9).toFixed(1)); assert.ok(q(.5) > 20 && q(.5) < 60, 'median ' + q(.5));
  const VALUE = { 'border-radius': /^(0|50%)$/, transform: /^scale\(2\)$/, opacity: /^\.15$/, float: /^(left|none)$/, 'z-index': /^9999$/, position: /^fixed$/, overflow: /^hidden$/, display: /^(flex|none)$/, margin: /^0 auto$/, filter: /^blur\(2px\)$/, 'mix-blend-mode': /^multiply$/, rotate: /^-?\d+deg$/, transition: /^all 2s$/, cursor: /^grab(bing)?$/, background: /^[a-z]+$/ };
  for (const s of r.g.sheets) { const m = s.match(/^\/\* [^*]+ \*\/\n\.ball \{\n([\s\S]+)\n\}$/); assert.ok(m, s); const seen = new Set(); for (const l of m[1].split('\n')) { const d = l.match(/^  ([a-z-]+): (.+?)( !important)?;$/); assert.ok(d && VALUE[d[1]]?.test(d[2]), l); assert.ok(!seen.has(d[1])); seen.add(d[1]); } assert.match(s, /display: none;\n\}$/); }
  assert.equal(typeof review(r.g.css, r.g.stats), 'string');
});
test('the skill shot is learnable: anywhere in the lit notch reaches the lit lane', () => {
  SKILL.forEach((s, lane) => [-.7, 0, .7].forEach((o, k) => { const g = new Game({ rnd: seeded(k + 1) }); g.start(); g.skill = lane; run(g, .8); g.plunger(true); while (g.pull < s + o * NOTCH) g.step(); g.plunger(false); let hit = false; for (let i = 0; i < 240 * 4 && !hit; i++) { g.step(); hit = g.drain().some(e => e.k === 'skill'); } assert.ok(hit, `lane ${lane} at ${o}`); }));
});
test('a scale(2) ball gives up its size at the lane mouths instead of wedging there', () => { for (const x of [39, 77, 425, 463]) { const g = playing({ x, y: 690, r: 22 }); g.bodies[0].x = x; g.declare('transform', 'scale(2)', 0, 0); run(g, 1.6); assert.ok(g.bodies[0].y > 790 || g.bodies[0].y < 600 || g.saves, 'still at ' + g.bodies[0].x + ',' + g.bodies[0].y); } });
