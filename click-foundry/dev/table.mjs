// Prints how every pair moves and sounds: node dev/table.mjs [mould]
import { MATERIAL_IDS, MOULD_IDS, sane, derive } from '../js/materials.js'; import { rehearse } from '../js/physics.js'; import { mixdown, measure } from '../js/synth.js';
const f = (x, n = 2) => x.toFixed(n).padStart(7);
for (const m of process.argv[2] ? [process.argv[2]] : MOULD_IDS) for (const a of MATERIAL_IDS) {
  const d = derive(sane({ a, mould: m })); const s = rehearse(d, .03, .5), h = rehearse(d, 1.5), r = rehearse(d); const q = e => measure(mixdown(d, e, 32000), 32000);
  const S = q(s.down), H = q(h.down), U = q(r.up), b = e => Math.max(0, ...e.filter(x => x.type !== 'snap').map(x => x.v));
  console.log((a + ' ' + m).padEnd(18), 'g' + f(d.grams, 1), 'f0' + f(d.f0, 0), '| slow v' + f(b(s.down)), 'pk' + f(S.peak), 'Hz' + f(S.centroid, 0), '| slap v' + f(b(h.down)), 'pk' + f(H.peak), 'Hz' + f(H.centroid, 0), 't30' + f(H.t30, 3), '| up v' + f(b(r.up)), 'pk' + f(U.peak), 'Hz' + f(U.centroid, 0), 't30' + f(U.t30, 3), 'n', s.down.length, h.down.length, r.up.length);
}
