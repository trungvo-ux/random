// Writes the take-home version: this piece's own impacts as tables, plus the real motion as a CSS easing.
import { ring, strike } from './synth.js'; import { rehearse } from './physics.js'; import { full } from './catalogue.js'; import { derive } from './materials.js';
const r = (x, n) => +x.toPrecision(n);
const table = (d, evs) => { const t0 = evs[0]?.t || 0; return evs.slice(0, 7).map(e => { const s = strike(d, e); return { t: r(e.t - t0, 5), tau: r(s.tau, 3), chirp: s.chirp, crunch: r(s.crunch, 2), gain: r(s.gain, 3), len: r(s.len, 3), noise: s.noise.map(x => r(x, 3)), modes: s.modes.map(([f, k, a]) => [r(f, 5), r(k, 3), r(a, 3)]) }; }); };
/** The simulated travel, resampled into linear(). */
function easing(path, dt) {
  const end = Math.round(path.at(-1)), from = Math.round(path[0]), span = end - from || 1, y = path.map(v => (v - from) / span);
  let last = y.length - 1; while (last > 4 && Math.abs(y[last - 1] - 1) < .004) last--; let first = 0; while (first < last - 4 && Math.abs(y[first + 1]) < .004) first++;
  const n = 26, out = []; for (let i = 0; i <= n; i++) out.push(r(y[Math.round(first + (last - first) * i / n)], 3)); out[0] = 0; out[n] = 1;
  return { ms: Math.max(16, Math.round((last - first) * dt * 1000)), fn: `linear(${out.join(', ')})` };
}
export function takeHome(q) {
  const d = derive(q), rh = rehearse(d, .3), cls = `click-${q.a}-${q.mould}`, down = easing(rh.path, rh.dt), up = easing(rh.back, rh.dt), name = full(q, d.grams);
  const js = `// ${name}
// click(audioContext) for down, click(audioContext, { up: true }) for release.
// force is 1 for a normal press, 2 for a slap. Works in an OfflineAudioContext too.
export function click(ctx, { up = false, force = 1, at = ctx.currentTime, to = ctx.destination } = {}) {
  const hits = up ? UP : DOWN, rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(rate * Math.max(...hits.map(h => h.t + h.len))) + 8, rate), out = buffer.getChannelData(0);
  for (const h of hits) ring(out, rate, Math.round(h.t / force * rate), { ...h, tau: h.tau * force ** -.38, gain: Math.min(.9, h.gain * force ** .6) });
  let peak = .95; for (const x of out) peak = Math.max(peak, Math.abs(x));
  for (let i = 0; i < out.length; i++) out[i] *= .95 / peak;
  const source = ctx.createBufferSource(); source.buffer = buffer; source.connect(to); source.start(at); return source;
}

${ring.toString()}

// t seconds, tau contact time, modes [Hz, decay per second, level]
const DOWN = ${JSON.stringify(table(d, rh.down))};
const UP = ${JSON.stringify(table(d, rh.up))};
`;
  const move = { button: ['', 'translateY(6px)'], keycap: ['', 'translateY(5px)'], rocker: ['perspective(400px) rotateY(-9deg)', 'perspective(400px) rotateY(9deg)'], latch: ['rotate(-56deg)', 'rotate(0deg)'] }[q.mould];
  const css = d.kind === 'wheel' ? `/* ${name} One detent. Set --at to the notch number.${q.mould === 'slider' ? ' The parent is the track: give it container-type: inline-size.' : ''} */
.${cls} {
  transform: ${q.mould === 'dial' ? `rotate(calc(var(--at, 0) * ${r(360 / q.n, 4)}deg))` : `translateX(calc(var(--at, 0) * ${r(100 / (q.n - 1), 4)}cqw))`};
  transition: transform ${down.ms}ms ${down.fn};
}
` : `/* ${name} Bump at ${Math.round(q.p * 100)}% of travel. */
.${cls} {
  transform: ${move[0] || 'none'};
  transition: transform ${up.ms}ms ${up.fn};
}
.${cls}${d.kind === 'press' ? ':active' : '[aria-checked="true"]'} {
  transform: ${move[1]};
  transition: transform ${down.ms}ms ${down.fn};
}
`;
  const play = (up, rate) => { const hits = table(d, up ? rh.up : rh.down), out = new Float32Array(Math.ceil(rate * Math.max(.05, ...hits.map(h => h.t + h.len))) + 8); for (const h of hits) ring(out, rate, Math.round(h.t * rate), h); let peak = .95; for (const x of out) peak = Math.max(peak, Math.abs(x)); return out.map(x => x * .95 / peak); };
  return { js, css, cls, play };
}
