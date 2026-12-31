// The other nine. One brain each, one head per team; they only press the keys a player has.
import { createBrain, think, act } from './bots/brain.js';
import { hear as hearOne, pain } from './bots/senses.js';
import { createTeam, studyMap } from './bots/team.js';
import { shop, gifting } from './bots/econ.js';
import { LEVELS } from './bots/profile.js';
import { patternAt } from './items.js';
const D = Math.PI / 180;
export function createBots({ state, world, layout, nav, items, difficulty = 'normal', rnd = Math.random, emit = () => {}, buy = () => false, log = null }) {
  const S = state, env = { S, world, layout, nav, items, rnd, emit, buy, log, lvl: LEVELS[difficulty] || LEVELS.normal, now: 0, liveT: 0, live: false, paths: 2, me: S.me, brains: [], humanFire: new Map(), flashSeen: new Map(), count: { stuck: 0, nades: { he: 0, flash: 0, smoke: 0, fire: 0 }, react: [] }, stuckAt: log ? [] : null };
  const kick = { yaw: 0, pitch: 0 }; env.recoil = P => { const it = items[P.weapon], i = P.idx || 0; if (!it || !it.pattern || !i) { kick.yaw = kick.pitch = 0; return kick; } const p = patternAt(it, i); kick.yaw = -p[0] * D; kick.pitch = p[1] * D; return kick; };
  env.isHuman = E => E.human && (!S.autoMe || S.dummy);
  // Two people may shoot at the human at once on the gentler levels; the rest aim and wait their turn.
  env.mayFire = id => { let n = 0; for (const [k, t] of env.humanFire) if (k !== id && env.now - t < .6 && S.players[k].alive) n++; return n < env.lvl.maxOnHuman; };
  env.map = studyMap(env); nav.lazy = true; const warm = [env.map.home.atk, env.map.home.def, ...env.map.spots, ...env.map.mid.stage]; // distance fields, one per tick while people are still buying
  const cmds = Array(10).fill(null), pool = S.players.map(() => ({ moveX: 0, moveZ: 0, yaw: 0, pitch: 0, fire: false, alt: false, jump: false, crouch: false, walk: false, reload: false, use: false, slot: null, nade: null, drop: false, inspect: false }));
  for (const P of S.players) env.brains[P.id] = createBrain(P.id, env); const teams = [createTeam(0, env), createTeam(1, env)]; env.teams = teams; for (const b of env.brains) b.team = teams[b.P.team];
  let tick = 0, lastMe = S.me, started = false;
  function roundStart() { started = true; env.liveT = 0; env.live = false; env.humanFire.clear(); env.flashSeen.clear(); for (const b of env.brains) { b.reset(); b.role = null; b.post = null; b.joined = b.saidPlant = b.saidDef = b.fetch = b.faker = false; b.plantAt = null; b.buyAt = 0; b.lane = null; b.back = null; b.rotT = 0; b.rtN = false; b.wall = 0; b.opened = false; b.openAt = 5 + rnd() * 8; } for (const t of teams) t.roundStart(); }
  function hear(e) { switch (e.type) {
    case 'roundEnd': { teams.forEach(t => t.result(e.winner === t.id)); return; }
    case 'kill': { teams.forEach(t => t.killed(e)); const K = S.players[e.by]; if (K && S.teams[K.team].side === 'atk' && S.players[e.id].team !== K.team) teams[K.team].lastKill = env.map.area(S.players[e.id]) === 'mid' ? null : env.map.area(S.players[e.id]); return; }
    case 'hurt': { const b = env.brains[e.id]; if (b && b.P.alive && (e.id !== S.me || S.autoMe) && e.by != null && e.by !== e.id) { if (e.item === 'fire') b.move.wait = !!b.move.goal; else pain(b, env, e); } return; }
    case 'flashed': { const b = env.brains[e.id]; if (b && e.k > .6 && (e.id !== S.me || S.autoMe)) b.team.talk.say(b, 'blind'); return; }
    case 'say': case 'bought': case 'denied': case 'phase': case 'beep': case 'clock': return; }
    if (!env.live) return; for (const b of env.brains) if (b.P.alive && (b.id !== S.me || S.autoMe)) hearOne(b, env, e); }
  function thinkAll(dt) {
    env.now += dt; tick++; env.me = S.me; env.live = S.phase === 'live' || S.phase === 'planted'; if (env.live) env.liveT += dt; if (!started) roundStart(); env.paths = tick & 1; if (S.me !== lastMe) { const old = env.brains[lastMe]; if (old && S.players[lastMe].alive) old.reset(); lastMe = S.me; }
    if (warm.length && tick % 8 === 0) nav.field(warm.pop()); nav.tick();
    if (tick % 16 === 0) teams[0].think(); else if (tick % 16 === 8) teams[1].think(); if (S.orders) for (const o of S.orders.splice(0)) command(o.key, o.id);
    for (let i = 0; i < 10; i++) { const P = S.players[i], b = env.brains[i]; if (i === S.me && !S.autoMe || !P.alive) { cmds[i] = null; continue; } const c = pool[i]; b.P = P;
      if (b.buyAt && env.now > b.buyAt && !env.live) { b.buyAt = 0; if (i !== S.human || S.autoMe) shop(b, env, b.team); }
      if (tick % 6 === (i * 7) % 6 || tick < 3) think(b, env); act(b, env, dt, c); cmds[i] = c; }
    gifting(env, teams[0], cmds); gifting(env, teams[1], cmds); return cmds; }
  /** Orders from the human: 'follow' | 'hold' | 'goA' | 'goB' | 'backup' | 'drop'. */
  function command(key, from = S.me) { const P = S.players[from]; if (P) teams[P.team].command(key); }
  return { think: thinkAll, hear, roundStart, command, env };
}
