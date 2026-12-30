// How long is a clean, in strokes and turns? (node dev/pace.mjs)
import * as C from '../js/chem.js'; import { totals } from '../js/regions.js';
const s = C.sheet(), r = 19; let load = 0, turns = 0, len = 0, pass = 0; const step = r * .35;
for (; pass < 9 && totals(s, 0).cleaned < .97; pass++) for (let y = r * .6; y < C.CH + r; y += r * 1.1) for (let x = 0; x < C.CW; x += step) { const o = C.swab(s, x, y, r, .35, load); load += C.soil(o) / C.SIDE_CAPACITY; if (load > .8) { load = 0; turns++; } len += step; }
console.log({ pass, turns, seconds: Math.round(len / C.CW / 1.2), t: totals(s, 0) });
