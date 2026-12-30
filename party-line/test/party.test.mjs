import test from 'node:test'; import assert from 'node:assert/strict';
import { IDS, PEOPLE } from '../js/people.js'; import { PAIRS, pairKey } from '../js/pairs.js'; import { pairLines, partyLines, selfLines, dawnScene, chooseDawn, freshLog, DAWNS, CALLS } from '../js/night.js';
import { Exchange, CORDS } from '../js/exchange.js'; import { Rope, step, SEG, H } from '../js/ropes.js'; import { timeline, shown, muffle } from '../js/voice.js';
const okLines = (ls, ids, max = 6) => { assert.ok(ls.length >= 2 && ls.length <= max); for (const l of ls) { assert.ok(ids.includes(l.who)); assert.ok(l.text && !/undefined|\u2014/.test(l.text)); } };
test('all 66 pairs, four visits each, and every self call', () => {
  assert.equal(Object.keys(PAIRS).length, 66); let n = 0;
  for (const a of IDS) for (const b of IDS) { if (a === b) { okLines(selfLines(a), [a]); continue; } if (a < b) n++; for (let v = 0; v < 4; v++) { const l = pairLines(a, b, v, v); okLines(l, [a, b]); assert.equal(new Set(l.map(x => x.who)).size, 2); } }
  assert.equal(n, 66);
});
test('any three or more can hold a party', () => { for (const a of IDS) for (const b of IDS) for (const c of IDS) if (a < b && b < c) okLines(partyLines([a, b, c], 5), [a, b, c]); okLines(partyLines(IDS), IDS, 7); });
test('voices are distinct and captions reach the end', () => {
  assert.equal(new Set(IDS.map(i => PEOPLE[i].voice.f + '/' + PEOPLE[i].voice.tract)).size, 12);
  for (const i of IDS) for (const t of [...PEOPLE[i].idle, PEOPLE[i].hurt, ...PEOPLE[i].r]) { const tl = timeline(t, PEOPLE[i].voice.rate); assert.ok(tl.dur > .4 && tl.dur < 14 && tl.syl.length); assert.equal(shown(tl, tl.dur, t.length), t.length); assert.ok(muffle(t).length); }
  assert.ok(timeline('C4 11', 5).syl.length); assert.ok(timeline('...', 5).dur > 0);
});
// a night with a policy: who to connect the caller to
function play(policy, o = {}) {
  const x = new Exchange(o); x.start(); let t = 0;
  while (x.mode === 'night' && t < 3000) { x.tick(.1); t += .1; for (const e of x.drain()) if (e.type === 'clear' && !o.leave) for (let i = 0; i < CORDS * 2; i++) x.unplug(i);
    if (policy) for (const [who, c] of Object.entries(x.calls)) { const free = [0, 1, 2, 3, 4].find(c => !x.plugs[c * 2].at && !x.plugs[c * 2 + 1].at); if (c.state === 'ring' && free !== undefined) { x.plug(free * 2, who); x.want = free; } else if (c.state === 'answered' && !x.cur && !x.scenes.length) { const p = x.used(who)[0]; policy(x, p.i ^ 1, c, who); } } }
  return { x, t };
}
test('a right-minded night takes about six minutes and ends on the last row', () => {
  const { x, t } = play((x, i, c) => x.plug(i, c.want)); assert.equal(x.dawn.id, 'row'); console.log('  night without hands:', t | 0, 's'); assert.ok(t > 150 && t < 480);
  let n = 0; while (x.scenes.length && n++ < 2000) x.tick(.1); assert.ok(x.drain().some(e => e.type === 'dawned')); x.free(); for (let i = 0; i < 400; i++) x.tick(.1); assert.ok(Object.keys(x.calls).length);
});
test('all dawns are reachable by playing', () => {
  const got = new Set(); let k = 0;
  got.add(play((x, i, c) => x.plug(i, c.want)).x.dawn.id); got.add(play(null).x.dawn.id);
  got.add(play((x, i, c, who) => x.plug(i, who)).x.dawn.id); got.add(play((x, i, c, who) => x.plug(i, who === 'cat' ? 'tea' : 'cat')).x.dawn.id);
  const pol = other => { let n = 0; return (x, i, c, who) => { const o = IDS.filter(z => z !== who && !x.log.pairs[pairKey(who, z)] && !(z === 'bar' || z === 'knit')); x.plug(i, other && who !== 'bar' && who !== 'knit' ? (who === 'tea' ? 'moth' : who === 'moth' ? 'tea' : o[n++ % o.length]) : o[n++ % o.length]); }; };
  got.add(play(pol(false)).x.dawn.id); got.add(play(pol(true)).x.dawn.id);
  got.add(play((x, i, c, who) => { const o = IDS.filter(z => z !== who && !x.used(z).length); x.plug(i, o[k++ % o.length]); const f = [0, 1, 2, 3, 4].find(c => !x.plugs[c * 2].at && !x.plugs[c * 2 + 1].at), o2 = IDS.filter(z => !x.used(z).length); if (f !== undefined) { x.plug(f * 2, who); x.plug(f * 2 + 1, o2[k % o2.length]); } }).x.dawn.id);
  assert.deepEqual([...got].sort(), [...DAWNS].sort()); for (const d of DAWNS) { const s = dawnScene(freshLog(), d); assert.ok(s.title && s.after && s.lines.length > 3); }
});
test('ten careless operators never jam the board', () => {
  for (let seed = 1; seed <= 10; seed++) { let s = seed * 7919; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, x = new Exchange(); x.start(); let t = 0;
    while (x.mode === 'night' && t < 3000) { x.tick(.1); t += .1; if (r() < .06) r() < .6 ? x.plug(r() * 10 | 0, IDS[r() * 12 | 0]) : x.unplug(r() * 10 | 0); if (r() < .01) x.setListen(!x.listen);
      const seen = new Set(); for (const p of x.plugs) if (p.at) { const k = p.at.id + p.at.hole; assert.ok(!seen.has(k)); seen.add(k); } }
    assert.equal(x.mode, 'dawn', 'seed ' + seed); }
});
test('the key: closed is muffled, noticing leads to a confidence', () => {
  const x = new Exchange(); x.mode = 'free'; x.wait = 1e9; x.talks = 1; x.plug(0, 'tea'); x.plug(1, 'cat'); let notice = 0, leak = 0;
  for (let i = 0; i < 900; i++) { x.tick(.05); for (const e of x.drain()) if (e.type === 'line') { if (e.notice) { notice++; x.setListen(false); } if (e.leak) { leak++; assert.ok(e.heard); } } } assert.equal(notice, 1); assert.equal(leak, 1);
});
test('state survives nonsense', () => { for (const s of [{}, { next: 'x', log: 4 }, { mode: 'dawn' }, { mode: 'night', next: 99, pending: ['nobody', 'bar'] }]) { const x = new Exchange(s); for (let i = 0; i < 100; i++) x.tick(.1); x.save(); } });
test('cords stay finite, near length, and settle', () => {
  let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, ropes = Array.from({ length: 10 }, (_, i) => new Rope(100 + i * 120, 700, 100 + i * 120, 640, 80));
  for (let f = 0; f < 120 * 20; f++) { if (f < 1500 && f % 9 === 0) { const q = ropes[r() * 10 | 0]; q.hold(r() * 1440, r() * 700, r() - .5, 1); q.want = Math.hypot(q.px - q.ax, q.py - q.ay) * 1.1 + 20; } if (f === 500) { ropes[0].hold(NaN, 3); ropes[1].x[4] = NaN; } step(ropes, 2400, 880); }
  for (const q of ropes) { let v = 0, len = 0; for (let i = 0; i <= SEG; i++) { assert.ok(Number.isFinite(q.x[i] + q.y[i])); v = Math.max(v, Math.hypot(q.x[i] - q.ox[i], q.y[i] - q.oy[i]) / H); if (i) len += Math.hypot(q.x[i] - q.x[i - 1], q.y[i] - q.y[i - 1]); } assert.ok(len < q.len * 1.12, len + ' vs ' + q.len); assert.ok(v < 60, 'still moving ' + v); }
});
