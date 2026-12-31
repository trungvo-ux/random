// Bomb, death, other rounds. Uses the same helpers as play.mjs.
import play from './play.mjs';
export default async o => { const want = process.env.PICK2?.split(','), { page, shot } = o; process.env.PICK = 'none'; await play(o);
  const run = async (n, f) => { if (want && !want.includes(n)) return; const t = Date.now(); const r = await page.evaluate(f).catch(e => 'ERR ' + e.message); console.log(n, Date.now() - t, JSON.stringify(r ?? null)); await shot(n); };
  await run('dead', () => { G.begin(); G.live(); G.put(0, 0, 0, 11, Math.PI); [5, 6, 7].forEach((i, k) => G.put(i, -1 + k * 1.2, 0, 5 - k, 0)); let n = 0; while (T.S.players[0].alive && n++ < 200) G.go(1, .05); G.go(6, .05); return [n, T.S.players[0].hp]; });
  await run('spectate', () => { G.go(50, .05); return { spec: T.S.spec, can: T.S.canTakeOver, phase: T.S.phase }; });
  await run('takeover', () => { T.match.takeOver(T.S.spec); const n = T.S.me; G.go(6, .05); return { me: T.S.me, n, phase: T.S.phase }; });
  await run('plant', () => { G.begin(); const S = T.S; S.bomb.carrier = 0; S.players.forEach(p => p.inv.bomb = p.id === 0); G.live(); const s = T.layout.sites?.find?.(s => s.id === 'A') || T.layout.sites?.A; G.put(0, 23, 1.6, -21, Math.PI); [5,6,7,8,9].forEach((i, k) => G.put(i, -20 - k, 0, 28, 0)); G.cmd = { slot: 'bomb' }; G.go(12, .05); G.cmd = { fire: true, use: true, pitch: -.5 }; G.go(30, .05); return [S.players[0].y, S.players[0].act, S.players[0].weapon, S.bomb, s]; });
  await run('planted', () => { G.go(40, .05); G.cmd = { moveZ: -1, pitch: -.35 }; G.go(12, .05); G.cmd = { pitch: -.35 }; G.go(30, .05); return [T.S.phase, T.S.bomb]; });
  await run('boom', () => { let n = 0; while (T.S.bomb.state !== 'exploded' && T.S.phase !== 'over' && n++ < 60) { G.skip(1); } G.go(6, .04); return [n, T.S.phase, T.S.bomb.state, T.S.players.map(p => p.hp)]; });
  await run('half', () => { G.begin(); let n = 0; while (T.S.phase !== 'half' && T.S.phase !== 'match' && n++ < 600) { G.cmd = {}; T.match.setReady(); G.skip(3); } T.pause(); T.screens.show(T.S.phase === 'half' ? 'half' : 'end', { state: T.S }); G.go(3, .05); return [T.S.phase, T.S.round, T.S.teams]; });
  await run('end', () => { let n = 0; T.screens.show(null); while (T.S.phase !== 'match' && n++ < 900) { T.match.setReady(); G.skip(3); } T.pause(); T.screens.show('end', { state: T.S, boast: T.hud.recap.boast(T.S) }); G.go(3, .05); return [T.S.phase, T.S.round, T.S.teams.map(t => t.score)]; });
};
