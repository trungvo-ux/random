import test from 'node:test'; import assert from 'node:assert/strict';
import { resample, edit, features, spring, fitSpring, fitLinear, evalStops, smooth, duration, trimStill, progress, settleTime } from '../js/motion.js';
import { perform, review, ACTORS, note } from '../js/cast.js'; import { direct, classify, title } from '../js/lines.js';
import { build, autoMode } from '../js/exporter.js'; import { TAKES } from '../js/takes.js';
const mk = (T, f) => { const a = []; for (let i = 0; i <= T * 120; i++) { const u = i / (T * 120), [x, y] = f(u, i / 120); a.push({ t: i / 120, x, y }); } return resample(a); };
const ss = u => (u = Math.min(1, Math.max(0, u)), u * u * (3 - 2 * u));
test('resampling uneven input is even in time and keeps the ends', () => {
  const s = resample([{ t: 5, x: 0, y: 0 }, { t: 5.013, x: 13, y: 0 }, { t: 5.013, x: 99, y: 0 }, { t: 5.1, x: 100, y: 50 }]);
  assert.equal(s.x[0], 0); assert.equal(s.x.at(-1), 100); assert.ok(Math.abs(duration(s) - 0.1) < 1e-9);
  const l = resample([0, .03, .031, .2, .5].map(t => ({ t, x: t * 100, y: 0 }))); l.x.forEach((x, i) => assert.ok(Math.abs(x - i * l.dt * 100) < 1e-9));
});
test('dead air goes, pauses stay', () => {
  const a = []; for (let t = 0; t < 3; t += 1 / 60) a.push({ t, x: t < 1 ? 0 : t < 1.3 ? (t - 1) * 500 : t < 1.8 ? 150 : t < 2 ? 150 + (t - 1.8) * 500 : 250, y: 0 });
  const d = duration(resample(trimStill(a))); assert.ok(d > 1 && d < 1.2, d);
});
test('smoothing pins both ends', () => { const a = Array.from({ length: 90 }, (_, i) => Math.sin(i) * 9 + i), b = smooth(a, 8); assert.ok(Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[89] - b[89]) < 1e-9); });
test('edits: trim and stretch', () => { const s = mk(1, u => [u * 100, 0]), e = edit(s, { from: .25, to: .75, stretch: 2 }); assert.ok(Math.abs(duration(e) - 1) < .02); assert.ok(Math.abs(e.x[0] - 25) < 1 && Math.abs(e.x.at(-1) - 75) < 1); });
test('springs are recovered', () => {
  for (const [k, c, d] of [[170, 26, 0], [300, 12, 0], [90, 14, .1], [500, 60, .05], [220, 9, .2]]) {
    const w = Math.sqrt(k), z = c / 2 / w, T = d + settleTime(w, z, .002), p = []; for (let i = 0; i <= T * 120; i++) p.push(spring(i / 120 - d, w, z));
    const f = fitSpring(p, 1 / 120); assert.ok(Math.abs(f.stiffness / k - 1) < .03, `${k} got ${f.stiffness}`); assert.ok(Math.abs(f.damping / c - 1) < .03, `${c} got ${f.damping}`); assert.ok(Math.abs(f.delay - d) < .01 && f.max < .01);
  }
});
test('spring survives noise', () => { const p = []; for (let i = 0; i <= 150; i++) p.push(spring(i / 120, 14, .6) + .01 * Math.sin(i * 7.7)); const f = fitSpring(p, 1 / 120); assert.ok(Math.abs(f.w - 14) < 1 && Math.abs(f.zeta - .6) < .06); });
test('linear() stays inside its tolerance after rounding, and parses', () => {
  for (const t of TAKES) for (const tol of [.003, .01, .03]) {
    const { p } = progress(resample(t.samples)), f = fitLinear(p, tol); assert.ok(f.maxErr <= tol, `${t.title} ${tol} ${f.maxErr}`);
    const v = f.css.slice(7, -1).split(', ').map(q => q.split(' ')); assert.equal(v.length, f.stops.length); const last = v.slice(1, -1).map(q => parseFloat(q[1])); last.forEach((q, i) => i && assert.ok(q >= last[i - 1]));
    if (tol === .01) assert.ok(f.stops.length < 40);
  }
  assert.equal(fitLinear([0, .25, .5, .75, 1], .01).css, 'linear(0, 1)'); assert.equal(evalStops([[0, 0], [1, 2]], .5), 1);
});
test('features and lines', () => {
  const pause = mk(1.2, u => [300 * (u < .4 ? .8 * ss(u / .4) : u < .75 ? .8 : .8 + .2 * ss((u - .75) / .25)), 0]), f = features(pause);
  assert.ok(f.hesitation.dur > .3 && f.hesitation.progress > .75); assert.equal(direct(f), 'You paused before the end. Keep that. It is the whole performance.');
  const over = features(mk(.8, u => [300 * spring(u * .8, 14, .4), 0])); assert.ok(over.overshoot > .15 && over.overshoot < .32); assert.equal(classify(over), 'over');
  assert.equal(classify(features(mk(.5, u => [300 * u * u * u, 0]))), 'slam');
  assert.equal(classify(features(mk(.7, u => [300 * (ss(u) - .09 * Math.sin(Math.PI * Math.min(1, u / .3))), 0]))), 'windup');
  assert.equal(classify(features(mk(2, u => [150 * Math.sin(u * 16), 0]))), 'wave'); assert.equal(classify(features(mk(.2, () => [1, 1]))), 'nothing');
  assert.equal(classify(features(mk(1, (u, t) => [300 * ss(u) + 8 * Math.sin(t * 60), 8 * Math.cos(t * 70)]))), 'shaky');
  const even = features(mk(.8, u => [300 * ss(u), 0])); assert.ok(even.symmetry > .95 && Math.abs(even.peakAt - .5) < .05); assert.equal(classify(even), 'even'); assert.ok(title(even));
});
test('each actor does what the programme says', () => {
  const s = mk(.6, u => [300 * ss(u), 0]), R = Object.fromEntries(ACTORS.map(a => [a, review(perform(a, s), s)]));
  assert.ok(R.ham.over > .05); assert.ok(R.shy.over === 0 && R.shy.arrives > R.pro.arrives && R.shy.short > .05); assert.ok(R.pro.over < .05);
  const a = perform('chorus', s, 0), c = perform('chorus', s, 2), l = Math.round(.26 / s.dt); assert.ok(Math.abs(a.x[40] - c.x[40 + l]) < 4); ACTORS.forEach(q => { const o = perform(q, s); assert.ok(o.x.every(Number.isFinite)); assert.ok(note(q, o, s).length > 20); });
});
test('export picks a sensible form and does not drift', () => {
  const by = Object.fromEntries(TAKES.map(t => [t.title, resample(t.samples)]));
  assert.equal(autoMode(by['Goodbye, Probably']), 'xy'); assert.equal(autoMode(mk(.5, u => [300 * ss(u), 4 * u])), 'line'); assert.equal(autoMode(mk(.8, u => [200 * Math.sin(ss(u) * 1.57), 200 * (1 - Math.cos(ss(u) * 1.57))])), 'path');
  for (const s of Object.values(by)) for (const mode of ['path', 'xy']) { const b = build(s, { mode }); assert.ok(b.drift < 14, `${mode} ${b.drift}`); assert.match(b.css, /linear\(/); assert.match(b.js, /el\.animate/); }
  assert.match(build(by.Almost, { mode: 'path' }).css, /offset-path: path\('M/);
});
test('direction lines have no em dashes', () => { for (const t of TAKES) for (const k of [0, 1]) assert.ok(!/\u2014/.test(direct(features(resample(t.samples)), k))); });

test('a shaky take exports short unless you insist', async () => {
  const { build } = await import('../js/exporter.js'), { resample, edit } = await import('../js/motion.js'); const P = []; for (let i = 0; i <= 90; i++) { const u = i / 90, k = u * u * (3 - 2 * u); P.push({ t: i / 70, x: 400 * k + (i % 2 ? 4 : -4) * Math.sin(i * 1.7), y: 0 }); }
  const s = edit(resample(P)), a = build(s, { tol: 0.0085 }), b = build(s, { tol: 0.0085, sand: true }); assert.ok(b.sanded && !a.sanded); assert.ok(b.stops < a.stops * 0.6, `${b.stops} vs ${a.stops}`); assert.ok(b.drift < 12, 'drift ' + b.drift);
});
