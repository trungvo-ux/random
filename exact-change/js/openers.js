// Ways to open a thing by hand. Each opener takes pointer events in package space and turns them into progress p, 0 to 1.
import { clamp, spring } from './draw.js';
import * as A from './audio.js';
const S = { // sound while p moves: called with speed 0..1 and progress
  tear: v => A.noise(.05, .1 + v * .18, 2600 + Math.random() * 2600, { q: .6 }), slide: v => A.noise(.05, .05 + v * .06, 700, { q: .7 }), ribbon: (v, p) => A.noise(.07, .07 + v * .08, 1500 + p * 1500, { q: 1.4 }),
  peel: (v, p) => { A.noise(.04, .06 + v * .07, 3600, { q: 2 }); A.tone(420 + p * 500, .04, .02, { type: 'triangle' }); }, zip: (v, p) => { A.noise(.016, .22, 2200 + p * 2600, { q: 5 }); A.tone(300 + p * 420, .02, .05, { type: 'square', lp: 2500 }); },
  snip: () => { A.noise(.03, .22, 4200, { q: 2 }); A.noise(.02, .16, 2400, { q: 4, at: .05 }); }, ratchet: (v, p) => { A.tock(620 + p * 300, .14); }, wind: (v, p) => { A.tone(170 + p * 60, .08, .05, { type: 'sawtooth', lp: 900 }); A.noise(.04, .09, 1300 + p * 700, { q: 3 }); },
  squeeze: (v, p) => A.tone(260 + p * p * 700, .07, .035, { type: 'triangle', to: 300 + p * p * 800 }), crackle: (v, p) => A.noise(.02, .1 + p * .1, 1800 + Math.random() * 2000, { q: 2 }), rattle: () => { for (let i = 0; i < 4; i++) A.noise(.02, .1, 5200 + Math.random() * 2500, { at: i * .013, q: 2 }); A.tock(1400, .06); }, glass: v => A.tone(1300 + Math.random() * 260, .09, .02 + v * .02, { a: .03 }),
};
const END = { tear: () => A.noise(.16, .3, 3000, { to: 1200 }), slide: () => A.tock(500, .3), ribbon: () => A.noise(.3, .12, 2400, { to: 500 }), peel: () => { A.noise(.12, .2, 4000, { to: 900 }); A.tock(900, .1); }, zip: () => A.tock(1900, .2), snip: () => A.thunk(.3), ratchet: () => { A.tone(180, .7, .25, { to: 760, type: 'triangle' }); A.tock(1200, .3); }, wind: () => A.ting(5, 1.4),
  squeeze: () => { A.noise(.1, .7, 900, { q: .4 }); A.tone(240, .1, .4, { to: 70 }); }, crackle: () => { A.noise(.16, .8, 1500, { q: .3 }); A.bang(.5); }, rattle: () => { A.tone(300, .12, .3, { to: 900 }); A.noise(.25, .14, 6000); }, glass: () => A.chord([659, 988, 1319], 1.6, .05) };
const GAP = { tear: .012, slide: .05, ribbon: .03, peel: .03, zip: .022, snip: .055, ratchet: .035, wind: .03, squeeze: .07, crackle: .05, rattle: .05, glass: .04 };

export function makeOpener(spec) {
  const o = { p: 0, show: 0, done: false, shakeX: 0, held: false }; let last = 0, grab = null, side = 0, reversals = null, spots = [], soundAt = 0; const s = spring(0, 420, 30);
  const segs = []; let len = 0; if (spec.kind === 'path') for (let i = 1; i < spec.pts.length; i++) { const [a, b] = [spec.pts[i - 1], spec.pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push({ a, b, l, at: len }); len += l; }
  const point = p => { const d = p * len; for (const q of segs) if (d <= q.at + q.l + .001) { const t = (d - q.at) / q.l; return [q.a[0] + (q.b[0] - q.a[0]) * t, q.a[1] + (q.b[1] - q.a[1]) * t]; } return spec.pts.at(-1); };
  const set = p => { p = clamp(p); if (o.done || p === o.p) return; o.p = p; if (Math.abs(p - soundAt) >= GAP[spec.sound]) { S[spec.sound](clamp(Math.abs(p - last) * 20), p); soundAt = p; navigator.vibrate?.(4); } last = p; if (p >= 1) { o.done = true; END[spec.sound](); navigator.vibrate?.(30); } };
  // where the hand should go next, for the idle wiggle and the keyboard
  o.handle = () => spec.kind === 'path' ? point(o.p) : spec.kind === 'turn' ? [0, -40] : [0, 0];
  o.down = (x, y) => { o.held = true; if (spec.kind === 'path') { const h = point(o.p); grab = Math.hypot(x - h[0], y - h[1]) < 34 ? 1 : 0; } else if (spec.kind === 'turn') grab = Math.atan2(y, x); else if (spec.kind === 'pull') { side = x < 0 ? -1 : 1; grab = x; } else if (spec.kind === 'rub') { grab = 1; spots.push([x, y]); } else grab = 1; };
  o.move = (x, y, dx, dy) => {
    if (grab === null || o.done) return;
    if (spec.kind === 'path') { if (!grab) { const h = point(o.p); if (Math.hypot(x - h[0], y - h[1]) < 24) grab = 1; else return; }
      let best = o.p, bd = 46; for (let q = Math.max(0, o.p - (spec.back ? .5 : 0)); q <= Math.min(1, o.p + .22); q += .004) { const h = point(q), d = Math.hypot(x - h[0], y - h[1]); if (d < bd) { bd = d; best = q; } } if (best > .985) best = 1; if (spec.back || best > o.p) set(best); }
    else if (spec.kind === 'turn') { const a = Math.atan2(y, x); let d = a - grab; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; grab = a; if (Math.abs(d) < 1) set(o.p + Math.abs(d) / (spec.turns * 2 * Math.PI)); }
    else if (spec.kind === 'pull') set((x - grab) * side / spec.dist);
    else if (spec.kind === 'shake') { o.shakeX = clamp(o.shakeX + dx, -26, 26); const d = Math.sign(dx || dy); if (reversals !== d) { set(o.p + .035); reversals = d; } set(o.p + Math.hypot(dx, dy) / spec.need); }
    else if (spec.kind === 'rub') { spots.push([x, y]); set(o.p + Math.hypot(dx, dy) / spec.need); }
  };
  o.up = () => { o.held = false; grab = null; };
  // One key press worth of opening.
  o.nudge = () => { if (spec.kind === 'shake') { o.shakeX = o.shakeX > 0 ? -22 : 22; } if (spec.kind === 'rub') for (let i = 0; i < 6; i++) spots.push([Math.random() * 56 - 28, Math.random() * 82 - 41]); set(o.p + (spec.kind === 'press' ? .22 : .125)); o.nudged = 1; };
  o.step = dt => { if (spec.kind === 'press' && !o.done) { if (o.held) set(o.p + dt / spec.secs); else if (!o.nudged) set(Math.max(0, o.p - dt * .8)); }
    if (!o.held && !o.done && (spec.back && o.p < .8 || spec.kind === 'pull') && !o.nudged) set(o.p * (1 - dt * 7) < .004 ? 0 : o.p * (1 - dt * 7)); o.shakeX *= 1 - dt * 9; s.to = o.p; o.show = o.done ? 1 : clamp(s.step(dt), 0, .995); };
  o.spots = spots; return o;
}
