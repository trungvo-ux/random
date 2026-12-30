// What the aerial hears at a point on the band. Pure.
import { STATIONS } from './stations.js';
export const LO = 0, HI = 102;
const W = { pair: 2.9, rare: 1.9, plain: 2.6 }, smooth = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export const curve = (d, w) => Math.max(0, (1 / (1 + Math.abs(d / w) ** 3) - .035) / .965);
export const widthOf = s => s.id === 'light' || s.id === 'snow' ? W.pair : s.needs ? W.rare : W.plain;
/** @param pos dial position @param env {moth: 0..1 on the aerial, bend: -1..1} */
export function reception(pos, { moth = 0, bend = 0 } = {}) {
  const g = {}; for (const s of STATIONS) if (s.needs !== 'both') g[s.id] = curve(pos - s.at, widthOf(s)) * (s.needs === 'moth' ? moth : s.needs === 'bend' ? smooth(.45, .75, Math.abs(bend)) : 1);
  if (g.lamp > .3) for (const id of ['snow', 'vending']) g[id] *= 1 - .9 * smooth(.3, .8, g.lamp);
  const both = smooth(.26, .46, Math.min(g.light, g.snow)); g.crossing = both; g.light += both * .3 * (1 - g.light); g.snow += both * .3 * (1 - g.snow);
  let best = null; for (const id in g) if (g[id] > 0 && (!best || g[id] > g[best] || (id === 'crossing' && both > .6))) best = id;
  const top = Math.max(0, ...Object.values(g)), near = STATIONS.filter(s => !s.needs).reduce((a, s) => Math.abs(s.at - pos) < Math.abs(a.at - pos) ? s : a), d = Math.abs(near.at - pos);
  return { g, best: top > .2 ? best : null, top, static: Math.min(1, (1 - top) ** 1.15 + .012), whistle: { hz: 60 + d * 780, g: d > .35 && d < 4 ? smooth(.35, 1.1, d) * smooth(4, 2, d) * (1 - .7 * both) : 0 } };
}
/** Weight on the needle: a moth sitting out at the tip pulls it down whichever side it leans. */
export const sag = (angle, moths) => moths.reduce((s, m) => s + m.w * m.r * Math.sin(angle), 0);
/** Old sets had a circuit that leaned towards the nearest carrier once you let go. Null when there is nothing plain to lean on,
 *  and never near the stations that have to be earned, so the gap between Skerry and Snow stays where you leave it. */
export function settle(pos) { let best = null; for (const s of STATIONS) if (!best || Math.abs(s.at - pos) < Math.abs(best.at - pos)) best = s; const d = Math.abs(best.at - pos); return best.needs || d > 3.6 || d < .12 ? null : best.at; }
/** Whatever localStorage hands back, turned into a radio that works. A new one is found playing, not between stations. */
export function settings(v) {
  const n = (x, d, a, b) => Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : d, p = Array.isArray(v?.presets) && v.presets.length === 5 ? v.presets.map(x => Number.isFinite(x) ? n(x, 0, LO, HI) : null) : [7, 36, 62, null, null];
  return { pos: n(v?.pos, 27.3, LO, HI), vol: n(v?.vol, .72, 0, 1), tone: n(v?.tone, .62, 0, 1), light: n(v?.light, .74, 0, 1), bend: n(v?.bend, 0, -1, 1), presets: p, latched: [0, 1, 2, 3, 4].includes(v?.latched) ? v.latched : -1 };
}
