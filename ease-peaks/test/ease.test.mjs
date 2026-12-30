import test from 'node:test'; import assert from 'node:assert/strict';
import { bezier, springFromPeak, clampPeak, simplify, cssLinear, cssBezier, parse, parseTransition, RUNS } from '../js/ease.js';
import { measure, kindOf, GUIDE, say, paceNote } from '../js/advice.js';
const near = (a, b, e = 1e-3) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);

test('bezier matches known values and is linear when it should be', () => {
  near(bezier(0, 0, 1, 1)(.3), .3); near(bezier(.42, 0, .58, 1)(.5), .5);
  near(bezier(.25, .1, .25, 1)(.5), .8024); near(bezier(.42, 0, 1, 1)(.5), .3154);
});
test('time axis is honest even with vertical tangents', () => {
  for (const p of [[0, 1, 0, 1], [1, 0, 1, 0], [1, 0, 0, 1], [0, 1.6, 1, -.6]]) {
    const f = bezier(...p); let worst = 0;
    for (let i = 1; i < 400; i++) { // compare with brute force parametric sampling
      const u = i / 400, q = 1 - u, t = 3 * q * q * u * p[0] + 3 * q * u * u * p[2] + u ** 3, y = 3 * q * q * u * p[1] + 3 * q * u * u * p[3] + u ** 3;
      if (t > .001 && t < .999 && !(p[0] === 1 && Math.abs(u - .5) < .08)) worst = Math.max(worst, Math.abs(f(t) - y));
    }
    assert.ok(worst < 2e-3, p + ' ' + worst);
  }
});
test('spring peaks where the flag is planted and settles by the end', () => {
  const [tp, o] = clampPeak(.28, .2), s = springFromPeak(tp, o, 800);
  near(s.f(tp), 1 + o); assert.ok(s.f(tp - .02) < s.f(tp) && s.f(tp + .02) < s.f(tp));
  for (let t = .97; t < 1; t += .005) near(s.f(t), 1, .012);
  const T = .8, w = Math.sqrt(s.stiffness), z = s.damping / (2 * w); near(z, s.zeta); near(Math.PI / (w * Math.sqrt(1 - z * z)), tp * T);
});
test('linear() stays short and close to the spring', () => {
  const s = springFromPeak(...clampPeak(.2, .35)), pts = simplify(s.f);
  assert.ok(pts.length < 45, pts.length); assert.match(cssLinear(s.f), /^linear\(0, .+%, 1\)$/);
  for (let i = 0; i <= 500; i++) { const t = i / 500, j = Math.max(1, pts.findIndex(p => p[0] >= t)), [a, b] = [pts[j - 1], pts[j]]; near(a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]), s.f(t), .006); }
});
test('parse accepts what people paste and rejects what CSS rejects', () => {
  assert.deepEqual(parse(' cubic-bezier(.16,1,.3,1); '), [.16, 1, .3, 1]); assert.deepEqual(parse('0.4, 0 0.2 1'), [.4, 0, .2, 1]);
  assert.deepEqual(parse('ease-out'), [0, 0, .58, 1]); assert.equal(parse('cubic-bezier(1.2,0,0,1)'), null); assert.equal(parse('soup'), null);
  assert.deepEqual(parse(cssBezier([.1, -.2, .33, 1.5])), [.1, -.2, .33, 1.5]);
});
test('the sign reads back what Copy writes, and whole transitions', () => {
  assert.deepEqual(parseTransition('400ms cubic-bezier(0, 0, 0.58, 1)'), { p: [0, 0, .58, 1], dur: 400 });
  assert.deepEqual(parseTransition('transition: transform .25s cubic-bezier(.2, 0, 0, 1) 50ms;'), { p: [.2, 0, 0, 1], dur: 250 });
  assert.deepEqual(parseTransition('opacity 200ms ease-out'), { p: [0, 0, .58, 1], dur: 200 });
  assert.deepEqual(parseTransition('.4 0 .2 1'), { p: [.4, 0, .2, 1] }); assert.equal(parseTransition('400ms'), null); assert.equal(parseTransition('400ms soup'), null);
});
test('each run is recognised for what it is', () => {
  const want = { linear: 'linear', ease: 'out', 'ease-out': 'out', 'ease-in-out': 'inout', 'out-quart': 'snap', 'out-expo': 'snap', 'ease-in': 'in', 'out-back': 'over', 'in-back': 'dip', spring: 'spring' };
  for (const r of RUNS) { const f = r.p ? bezier(...r.p) : springFromPeak(...r.peak).f, k = kindOf(measure(f), !r.p); assert.equal(k, want[r.id], r.id + ' ' + JSON.stringify(measure(f))); assert.equal(GUIDE[k].length, 2); }
  assert.ok(say('wall', 'dog', 3) && paceNote(200));
});
