import test from 'node:test'; import assert from 'node:assert/strict';
import { Snow, ride, newRider, liftLine, cableAt, RIDERS } from '../js/ski.js'; import { bezier, RUNS, springFromPeak } from '../js/ease.js';
const X0 = 200, X1 = 950, Y0 = 234, D = 288;
const hill = f => { const s = new Snow(1440); s.aim(x => Y0 + D * f((x - X0) / (X1 - X0)), true); return s; };
export function descend(f, kind) {
  const T = hill(f), r = newRider(kind, X0 - 10, Y0), log = { crash: 0, crashX: 0, air: 0, top: 0, t: 0 };
  while (r.x < X1 + 30 && log.t < 40) { const e = ride(r, T, 1 / 120); log.t += 1 / 120; log.top = Math.max(log.top, r.v); if (e) { log.air = Math.max(log.air, e.air); if (e.type === 'crash') { log.crash++; log.crashX ||= (r.x - X0) / (X1 - X0); r.v = 0; } } }
  return log;
}
test('everyone always gets down every run', () => {
  for (const run of RUNS) for (const k of Object.keys(RIDERS)) { const f = run.p ? bezier(...run.p) : springFromPeak(...run.peak).f, l = descend(f, k); assert.ok(l.t < 25, `${run.id} ${k} ${l.t}`); if (process.env.LOG) console.log(run.id.padEnd(12), k.padEnd(9), 't', l.t.toFixed(1), 'top', l.top | 0, 'air', l.air.toFixed(2), 'crash', l.crash, l.crashX.toFixed(2)); }
});
test('ease-in ends in a wall, ease-out does not', () => {
  const w = descend(bezier(.42, 0, 1, 1), 'phone'); assert.ok(w.crash && w.crashX > .97);
  for (const k of Object.keys(RIDERS)) assert.equal(descend(bezier(0, 0, .58, 1), k).crash, 0, k);
});
test('a drop gives air, a linear slope gives none worth mentioning', () => {
  assert.ok(descend(bezier(.16, 1, .3, 1), 'showoff').air > .25); assert.ok(descend(bezier(0, 0, 1, 1), 'elder').air < .2);
});
test('snow settles exactly on the curve', () => { const s = hill(t => t < 0 ? 0 : t > 1 ? 1 : t); s.aim(() => 300); for (let i = 0; i < 400; i++) s.tick(1 / 120); assert.ok(Math.abs(s.at(500) - 300) < .05); });
test('lift line clears the terrain', () => {
  for (const p of [[.42, 0, 1, 1], [0, 0, .58, 1], [.68, -.6, .32, 1.6]]) { const T = hill(bezier(...p)), l = liftLine(T, [110, 330, 500, 680, 850, 1005], 74); for (let x = 112; x < 1005; x += 5) assert.ok(cableAt(l, x) < T.at(x) - 40, p + ' ' + x); }
});
