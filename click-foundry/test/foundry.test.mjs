import test from 'node:test'; import assert from 'node:assert/strict';
import { MATERIAL_IDS, MOULD_IDS, sane, derive } from '../js/materials.js';
import { Control, rehearse, pressForce, wheelForce, DT } from '../js/physics.js';
import { mixdown, measure } from '../js/synth.js';
const make = (a, mould, o = {}) => derive(sane({ a, mould, ...o }));
const all = f => { for (const a of MATERIAL_IDS) for (const m of MOULD_IDS) f(make(a, m), a + ' ' + m); };

test('a press snaps through its bump, reaches the floor and comes home', () => all((d, n) => {
  if (d.kind !== 'press') return; const r = rehearse(d, .15, .4);
  assert.ok(r.down.some(e => e.type === 'snap'), n + ' snap'); assert.ok(r.down.some(e => e.type === 'bottom'), n + ' bottom');
  assert.ok(r.up.some(e => e.type === 'top'), n + ' top'); assert.ok(Math.abs(r.back.at(-1)) < .01, n + ' home');
}));
test('the snap outruns the finger that caused it', () => {
  const c = new Control(make('porcelain', 'button', { drop: .85, F: 1.4 })); let fastest = 0; c.push(.02);
  while (c.t < .6) { c.step(); fastest = Math.max(fastest, c.v); } assert.ok(fastest > .1, 'got ' + fastest);
});
test('force curve really has a bump and a dip', () => { const d = make('brass', 'button'); assert.ok(pressForce(d, d.p) > pressForce(d, d.p + .3) + .3); });
test('a slap lands harder than a slow press', () => all((d, n) => {
  if (d.kind === 'wheel') return; const v = s => Math.max(0, ...rehearse(d, s, .5).down.filter(e => e.type === 'bottom').map(e => e.v)); assert.ok(v(1.6) > v(.02) * 1.25, `${n} ${v(1.6)} ${v(.02)}`);
}));
test('flips stay flipped, both ways', () => all((d, n) => {
  if (d.kind !== 'flip') return; const c = new Control(d); c.push(.3); while (c.t < .5) c.step(); c.release(); while (c.t < 1.2) c.step(); assert.ok(c.u > .97, n + c.u);
  c.push(.3, -1); while (c.t < 1.7) c.step(); c.release(); while (c.t < 2.4) c.step(); assert.ok(c.u < .03, n + c.u);
}));
test('a flicked wheel ticks and then settles in a well', () => all((d, n) => {
  if (d.kind !== 'wheel') return; const c = new Control(d); let ticks = 0; c.kick(1.2); while (c.t < 6 && !c.asleep) c.step(e => ticks += e.type === 'detent');
  assert.ok(ticks >= 1, n); assert.ok(Math.abs(c.u - Math.round(c.u)) < .06, `${n} rests at ${c.u}`); assert.ok(c.asleep, n + ' sleeps');
}));
test('heavier dials coast further', () => { const go = a => { const c = new Control(make(a, 'dial')); c.kick(1.2); while (c.t < 6) c.step(); return c.u; }; assert.ok(go('brass') > go('toast') + 3); });
test('detents give back what they take', () => { const d = make('brass', 'dial'); let s = 0; for (let i = 0; i < 1000; i++) s += wheelForce(d, i / 1000); assert.ok(Math.abs(s) < 1e-6); });
test('no NaN under abuse', () => {
  let seed = 1; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 120; k++) {
    const d = derive(sane({ a: MATERIAL_IDS[k % 12], b: MATERIAL_IDS[(k * 5 + 1) % 12], mix: R(), mould: MOULD_IDS[k % 6], size: .7 + R() * .65, tall: .6 + R() * .9, p: R(), F: R() * 3, drop: R(), n: R() * 50, presses: R() * 9999 }));
    const c = new Control(d); for (let i = 0; i < 3000; i++) { if (i % 150 === 0) { const w = R(); if (w < .3) c.push(R() * 3, R() < .5 ? 1 : -1); else if (w < .5) c.release(); else if (w < .7) c.hold(R() * .06); else if (w < .8) c.kick(R() * 4 - 2); else c.place(R()); } c.step(); }
    assert.ok(Number.isFinite(c.x + c.v + c.wob), k); if (d.kind !== 'wheel') assert.ok(c.x >= 0 && c.x <= d.T);
  }
});
test('junk becomes a castable piece', () => { for (const j of [null, 4, 'x', [], { a: '__proto__', mould: 'constructor', size: NaN, F: 'lots' }]) assert.ok(derive(sane(j)).m > 0); });
test('every pair makes a finite, audible, unclipped sound, and up is not down', () => all((d, n) => {
  const r = rehearse(d), a = mixdown(d, r.down, 24000), b = mixdown(d, r.up, 24000), A = measure(a, 24000), B = measure(b, 24000);
  for (const q of [A, B]) { assert.equal(q.bad, 0, n); assert.ok(q.peak > .05 && q.peak <= .951, `${n} peak ${q.peak}`); }
  const k = Math.min(a.length, b.length); let diff = 0; for (let i = 0; i < k; i++) diff += (a[i] - b[i]) ** 2; assert.ok(diff > .001, n);
}));
test('brass rings, rubber thuds', () => {
  const q = m => { const d = make(m, 'button'); return measure(mixdown(d, rehearse(d).up, 44100), 44100); };
  const b = q('brass'), r = q('rubber'); assert.ok(b.t30 > r.t30 * 5, `${b.t30} ${r.t30}`); assert.ok(b.centroid > r.centroid * 4, `${b.centroid} ${r.centroid}`);
});
test('an instant tap still clicks all the way and back', () => all((d, n) => { if (d.kind === 'wheel') return; const c = new Control(d), seen = []; c.push(.11); c.letGo(); while (c.t < 1.2) c.step(e => seen.push(e.type)); assert.ok(seen.includes('bottom'), n); assert.equal(c.finger, null); assert.ok(Math.abs(c.u - (d.kind === 'flip' ? 1 : 0)) < .03, n + c.u); }));
test('everything left alone falls asleep, so nothing redraws for no reason', () => all((d, n) => { const c = new Control(d); c.kick(.3); while (c.t < 4 && !c.asleep) c.step(); assert.ok(c.asleep, n); }));

test('no pair is lost next to another: loudness stays within 11 dB, and a soft latch still sounds', async () => {
  const { lk } = await import('../dev/loud.mjs'); const all_ = []; all((d, n) => all_.push([lk(mixdown(d, rehearse(d).down, 44100)), n])); all_.sort((a, b) => a[0] - b[0]); assert.ok(all_.at(-1)[0] - all_[0][0] < 11, all_[0] + ' ' + all_.at(-1));
  for (const a of MATERIAL_IDS) assert.ok(rehearse(make(a, 'latch'), .35).down.length, a + ' latch');
});
