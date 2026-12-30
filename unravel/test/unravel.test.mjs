import test from 'node:test'; import assert from 'node:assert/strict';
import { Fabric, GONE, LOOP, RUNG, EATEN, DARN } from '../js/topology.js';
import { encode, decode, clean, LETTERS, MAX } from '../js/code.js';
import { chart, FONT, layout, width, firstDifference } from '../js/pattern.js';

test('loops free from the top right corner and turn at each edge', () => {
  const f = new Fabric(3, 4), got = []; let s; while ((s = f.pop())) got.push([s.r, s.c].join());
  assert.deepEqual(got, ['2,3', '2,2', '2,1', '2,0', '1,0', '1,1', '1,2', '1,3', '0,3', '0,2', '0,1', '0,0']); assert.equal(f.pop(), null);
});
test('knitting is unravelling backwards', () => {
  const f = new Fabric(5, 7), a = [], b = []; for (let i = 0; i < 17; i++) { const s = f.pop(); a.unshift([s.r, s.c]); } for (let i = 0; i < 17; i++) { const s = f.push(); b.push([s.r, s.c]); }
  assert.deepEqual(a, b); assert.equal(f.push(), null);
});
test('letting go leaves open loops exactly where a stitch was lost', () => {
  const f = new Fabric(4, 5); for (let i = 0; i < 7; i++) f.pop();
  assert.deepEqual([0, 1, 2, 3, 4].map(c => f.isOpen(1, c)), [true, true, false, false, false]); assert.ok([2, 3, 4].every(c => f.isOpen(2, c)));
});
test('a ladder runs down one column and stops at the cast-on', () => {
  const f = new Fabric(12, 9); f.eat(7, 4, 0); let n = 0, r; while ((r = f.nextDrop(4, 7)) >= 0) { assert.ok(f.drop(r, 4)); n++; }
  assert.equal(n, 6); assert.equal(f.kind(0, 4), LOOP); assert.equal(f.kind(1, 4), RUNG); assert.equal(f.kind(3, 3), LOOP); assert.equal(f.kind(8, 4), LOOP);
  assert.equal(f.drop(5, 3), false, 'a held loop cannot drop');
});
test('mending hooks the ladder up from the bottom, then darns the hole', () => {
  const f = new Fabric(12, 9); f.eat(8, 4, 1); let r; while ((r = f.nextDrop(4, 8)) >= 0) f.drop(r, 4);
  const plan = f.mendPlan(8, 4), rungs = plan.filter(p => p.to === LOOP); assert.deepEqual(rungs.map(p => p.r), [1, 2, 3, 4, 5, 6]);
  assert.equal(plan.at(-1).to, DARN); plan.forEach(p => f.mend(p)); assert.equal(f.firstDamage(), null); assert.equal(f.kind(8, 4), DARN); assert.equal(f.kind(3, 4), LOOP);
  assert.ok(plan.some(p => p.to === DARN)); assert.equal(f.nextDrop(4, 8), -1); void EATEN; void GONE;
});
test('codes carry both messages and the yarn', () => {
  for (const [front, under, yarn] of [["I'M FINE", 'I MISS YOU', 0], ['', '', 4], ['A♥B', '', 2], ['W'.repeat(MAX), '9'.repeat(MAX), 3]]) assert.deepEqual(decode(encode({ front, under, yarn })), { front, under, yarn });
  const c = encode({ front: "I'M FINE", under: 'I MISS YOU', yarn: 1 }); assert.ok(c.length < 48, c); assert.ok(!c.includes('MISS'));
  assert.deepEqual(decode(`here you go: ${c.toLowerCase().replaceAll('-', ' ')}`)?.under, undefined ?? decode(c).under);
});
test('damaged codes and ordinary words are refused', () => {
  const c = encode({ front: 'HELLO', under: 'BYE' }); let caught = 0, n = 0;
  for (let i = 5; i < c.length; i++) if (c[i] !== '-') { n++; if (!decode(c.slice(0, i) + (c[i] === 'A' ? 'B' : 'A') + c.slice(i + 1))) caught++; }
  assert.equal(caught, n); assert.equal(decode('KNIT ME A HAT'), null); assert.equal(decode('hello'), null); assert.equal(decode(c.slice(0, -2)), null);
});
test('clean keeps what can be knitted', () => { assert.equal(clean('  nhớ em <3 đi…  '), ' NHO EM ♥ DI... '); assert.equal(clean('日本'), ''); });
test('every letter has a glyph seven rows tall', () => { for (const c of LETTERS) { assert.equal(FONT[c]?.length, 7, c); assert.ok(FONT[c].every(r => r.length === FONT[c][0].length), c); } });
test('charts: same words same pattern, two yarns a row, lettering present', () => {
  const sizes = [[82, 57], [76, 51], [44, 80], [40, 84]];
  for (const [cols, rows] of sizes) for (const t of ["I'M FINE", 'I MISS YOU', '', 'HAPPY BIRTHDAY GRANDMA, SORRY ITS LATE', 'SUPERCALIFRAGILISTIC']) {
    const a = chart(t, cols, rows); assert.deepEqual(a, chart(t, cols, rows));
    for (let r = 0; r < rows; r++) assert.ok(new Set(a.subarray(r * cols, r * cols + cols)).size <= 2, `${t} row ${r}`);
    if (t) { const L = layout(t, cols, rows - 2); assert.ok(L.w <= cols - 2); assert.ok(L.lines.every(l => width(l) * L.sx <= cols - 2)); assert.equal(L.lines.join('').replaceAll(' ', ''), t.replaceAll(' ', '')); }
  }
  assert.notDeepEqual(chart('YES', 60, 40), chart('NO', 60, 40));
});
test('a new message rips only as far as it must', () => { const a = new Uint8Array(20), b = new Uint8Array(20); b[13] = 1; assert.equal(firstDifference(a, b, 5), 2); assert.equal(firstDifference(a, a, 5), 4); });
