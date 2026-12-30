import test from 'node:test'; import assert from 'node:assert/strict';
import * as M from '../js/money.js'; import * as S from '../js/stock.js'; import * as J from '../js/jam.js'; import * as F from '../js/mood.js'; import * as R from '../js/ring.js'; import { PRICES } from '../js/prices.js';
const run = (h, s) => { for (let i = 0; i < s * 120; i++) if (J.stepHang(h, 1 / 120)) return true; return false; };

test('change is exact and uses few coins', () => { for (let n = 0; n < 80; n++) assert.equal(M.makeChange(n).reduce((a, b) => a + b, 0), n); assert.deepEqual(M.makeChange(36), [20, 10, 5, 1]); });
test('inserting and refunding never makes or loses money', () => {
  const p = M.newPurse(), w = M.wealth(p); while (p.dish.length) M.insert(p, p.dish.pop()); assert.equal(M.wealth(p), w); M.refund(p); assert.equal(p.credit, 0); assert.equal(M.wealth(p), w); });
test('a grubby coin is spat into the cup until it is rubbed', () => {
  const p = M.newPurse(), c = M.coin(10, 0.9); assert.equal(M.insert(p, c), 'spat'); assert.equal(p.credit, 0); assert.ok(p.cup.includes(c));
  let done = 0; for (let i = 0; i < 30; i++) if (M.rub(c, 50)) done++; assert.equal(done, 1); p.cup.pop(); assert.equal(M.insert(p, c), 'ok'); assert.equal(p.credit, 10); });
test('broke is impossible: 400 random greedy shoppers can always afford something', () => {
  let r = 7; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (let k = 0; k < 400; k++) { const p = M.newPurse(), s = S.newStock(); let wrappers = [];
    for (let i = 0; i < 60; i++) {
      if (S.empty(s)) S.CODES.forEach(c => S.restock(s, c));
      const gap = M.shortfall(p, wrappers.length, S.cheapest(s, PRICES)); if (gap) p.dish.push(...M.makeChange(gap).map(v => M.coin(v)));
      const can = () => S.CODES.filter(c => c !== 'Å' && s[c] && PRICES[c] <= M.wealth(p));
      while (!can().length) { assert.ok(wrappers.length); S.restock(s, wrappers.pop()); p.cup.push(M.coin(M.PANT)); }
      const c = can()[Math.floor(rnd() * can().length)]; p.credit = M.wealth(p); p.dish = []; p.cup = []; p.under = []; assert.ok(M.pay(p, PRICES[c])); S.take(s, c); wrappers.push(c); M.refund(p); } } });
test('keypad: letters then numbers, D4 does not exist, Å needs its ring', () => {
  assert.deepEqual(S.press('', 'B', false), { entry: 'B' }); assert.equal(S.press('B', '2', false).code, 'B2'); assert.equal(S.press('', '2', false).error, 'letter');
  assert.equal(S.press('D', '4', false).error, 'noÅ'); assert.equal(S.press('', 'A', true).code, 'Å'); assert.equal(S.press('', 'A', false).code, undefined);
  for (const a of 'ABCD') for (const b of '1234') assert.notEqual(S.press(a, b, false).code, 'Å'); });
test('a hung item stays hung if left alone', () => assert.equal(run(J.hang('A1'), 60), false));
test('rocking in time frees it without tilting', () => {
  const h = J.hang('A1'), t = J.newTilt(); let fell = false, n = 0;
  while (!fell && n < 6) { J.kick(h, h.vel >= 0 ? 1 : -1, 0.5); J.shove(t, 0.5); n++; for (let i = 0; i < 68 && !fell; i++) { fell = J.stepHang(h, 1 / 120); J.stepTilt(t, 1 / 120); } }
  assert.ok(fell); assert.ok(n >= 2 && n <= 5, 'took ' + n); assert.equal(t.tripped, false); });
test('a temper trips the tilt, and patience lets it settle', () => {
  const t = J.newTilt(); for (let i = 0; i < 3; i++) J.shove(t, 1); assert.ok(t.tripped);
  const u = J.newTilt(); for (let i = 0; i < 20; i++) { J.shove(u, 0.4); for (let k = 0; k < 240; k++) J.stepTilt(u, 1 / 120); } assert.equal(u.tripped, false); });
test('first sale never jams, third always does', () => { assert.equal(J.catches(1, 0, 0, 0), false); assert.equal(J.catches(0, 8, 2, 0.99), true); });
test('every line fits a 16 character display', () => { for (const a of Object.values(F.LINES)) for (const l of a) assert.ok(l.length <= F.WIDTH, l); });
test('sulks end, sooner with patting; tilts are remembered', () => {
  const m = F.feel(F.newMood(), 'tilt'); assert.equal(m.grudge, 1); assert.ok(m.love < 0); let s = 0; while (!F.calm(m, 0.1)) s++; assert.ok(s > 100);
  const n = F.feel(F.newMood(), 'tilt'); for (let i = 0; i < 4; i++) F.feel(n, 'pat'); assert.ok(n.sulk < 5); });
test('the ring only turns for a friend, and only fits the A', () => {
  const r = R.newRing(); for (let i = 0; i < 99; i++) R.twist(r, 1, 0); assert.equal(r.at, 'sign');
  let out; for (let i = 0; i < 20 && r.at === "sign"; i++) out = R.twist(r, 1, F.FOND); assert.equal(out, 'off'); assert.equal(R.place(r, 'slot'), 'vowel'); assert.equal(r.at, 'dish'); R.place(r, 'keyA'); assert.equal(r.at, 'key'); });
test('three opened moments and kindness are enough for the ring', () => { const m = F.newMood(); for (let i = 0; i < 3; i++) F.feel(m, 'moment'); assert.ok(m.love >= F.FOND); });
