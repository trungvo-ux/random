// node dev/bot.mjs [balls]   plays and prints what happened. Used for tuning.
import { Game } from '../js/game.js'; import { makeBot, seeded } from '../js/bot.js'; import { TICK } from '../js/physics.js';
export function play(N = 200, seed = 7) {
  const rnd = seeded(seed), g = new Game({ rnd, balls: 1e9 }), bot = makeBot(rnd), times = [], count = {}, where = {}; g.start(); let t = 0, stuck = 0, saved = 0;
  while (times.length < N && t < N * 400) { bot(g, TICK); g.step(); t += TICK; for (const b of g.bodies) if (b.saved) { saved += b.saved; b.saved = 0; }
    for (const e of g.drain()) { const k = e.k === 'declare' ? `${e.d.prop}: ${e.d.value}` : e.k; count[k] = (count[k] || 0) + 1; if (e.k === 'lost' || e.k === 'saved') { const s = e.x < 58 ? 'outL' : e.x > 444 ? 'outR' : 'mid'; where[s] = (where[s] || 0) + 1; } if (e.k === 'search') { const s = `${Math.round(e.x / 20) * 20},${Math.round(e.y / 20) * 20}`; (count.at ||= {})[s] = (count.at[s] || 0) + 1; } if (e.k === 'drained') times.push(g.stats.time); }
    if (g.stats.time > 300) { console.log('LONG', g.phase, g.css.list.filter(d => d.state === 'live').map(d => d.prop + ':' + d.value).join(' '), JSON.stringify(g.bodies.map(({ x, y, vx, vy, r, ghost, high }) => ({ x: x | 0, y: y | 0, vx: vx | 0, vy: vy | 0, r, ghost, high }))), g.save); break; } }
  times.sort((a, b) => a - b); return { times, count, where, saved, g, t };
}
if (process.argv[1].endsWith('bot.mjs')) { const t0 = Date.now(), r = play(+process.argv[2] || 200, +process.argv[3] || 7), q = p => r.times[Math.floor(r.times.length * p)]?.toFixed(1);
  console.log('balls', r.times.length, 'p10', q(.1), 'p25', q(.25), 'median', q(.5), 'p75', q(.75), 'p90', q(.9), 'max', q(.999), 'cpu', Date.now() - t0, 'ms', 'net', r.saved); console.log(r.where, r.count); }
