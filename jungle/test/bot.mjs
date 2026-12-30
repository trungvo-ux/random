// A player made of rules. It is allowed to know what the map would show it and a little more; it never touches the simulation except through input.
const hyp = Math.hypot;
export function sneak(game, { maxMinutes = 30, onTick } = {}) {
  const { state: S, layout, nav, step } = game, p = S.player; let path = null, pi = 0, goal = null, wait = 0, still = 0, lx = p.x, lz = p.z, t = 0, cover = null, threw = -99;
  const input = { moveX: 0, moveZ: 0, yaw: p.yaw, pitch: 0, crouch: false, run: false, aim: false, throwIt: false, interact: false, listen: false };
  const toward = (x, z, m = 1) => { input.yaw = Math.atan2(x - p.x, z - p.z); input.moveZ = m; };
  const follow = (g, m = 1) => { if (!path || !goal || hyp(goal.x - g.x, goal.z - g.z) > 1 || !path[pi]) { path = nav.path(p.x, p.z, g.x, g.z, 'cat'); pi = 0; goal = { x: g.x, z: g.z }; } let q = path && path[pi]; while (q && hyp(q.x - p.x, q.z - p.z) < .7) q = path[++pi]; toward(q ? q.x : g.x, q ? q.z : g.z, m); };
  while (S.phase !== 'won' && t < maxMinutes * 60) { t += 1 / 60; input.moveX = input.moveZ = 0; input.crouch = input.run = input.interact = input.aim = input.throwIt = input.listen = false;
    if (S.phase === 'dead') { game.respawn(); path = cover = null; } else if (S.phase === 'play') {
      const near = S.animals.map(a => ({ a, d: hyp(a.x - p.x, a.z - p.z) })).sort((x, y) => x.d - y.d), hot = near.find(n => ['chase', 'growl'].includes(n.a.mode) && n.d < 45), warm = near.find(n => ['curious', 'investigate', 'stalk', 'search'].includes(n.a.mode) && n.d < 30), close = near[0], e = S.engineOn ? layout.exit : S.objective;
      const den = () => layout.thickets.map(k => ({ k, d: hyp(k.x - p.x, k.z - p.z) })).filter(o => o.d < 22 && (!hot && !warm || hyp(o.k.x - (hot || warm).a.x, o.k.z - (hot || warm).a.z) > 5)).sort((x, y) => x.d - y.d)[0]?.k;
      if (S.engineOn) { hyp(e.x - p.x, e.z - p.z) > 3 && toward(e.x, e.z); }
      else if (hot) { cover ||= den(); if (cover && hyp(cover.x - p.x, cover.z - p.z) > 1) { follow(cover); input.run = true; } else if (cover) input.crouch = true; else { const a = hot.a; toward(p.x * 2 - a.x, p.z * 2 - a.z); input.run = true; } wait = 4; }
      else if (warm) { cover ||= den(); if (cover && hyp(cover.x - p.x, cover.z - p.z) > .8) { follow(cover); } input.crouch = true; wait = 2.5; if (hyp(p.x - (cover?.x ?? 1e9), p.z - (cover?.z ?? 1e9)) > 1.5 && warm.d < 6) input.moveZ = 1; }
      else if (wait > 0) { wait -= 1 / 60; input.crouch = true; }
      else { cover = null; if (p.interact) { input.interact = true; input.crouch = true; } else { follow(e); input.crouch = close.d < 21 || close.a.species === 'caiman' && close.d < 24 && p.depth > 0; if (!input.crouch && S.weather.cover > .5) input.run = true;
        if (close.d < 7 && close.a.species !== 'caiman' && hyp(close.a.x - e.x, close.a.z - e.z) > close.d) { const a = Math.atan2(p.x - close.a.x, p.z - close.a.z), g = Math.atan2(e.x - p.x, e.z - p.z), s = Math.sin(g - a) > 0 ? 1 : -1; toward(p.x + Math.sin(a + s) * 3, p.z + Math.cos(a + s) * 3); } } }
      if ((still += 1 / 60) > 2) { if (input.moveZ && hyp(p.x - lx, p.z - lz) < .3) { path = null; input.moveX = Math.sin(t) > 0 ? 1 : -1; } lx = p.x; lz = p.z; still = 0; } }
    step(1 / 60, input); onTick?.(S, t); }
  return { won: S.phase === 'won', minutes: S.stats.time / 60, ...S.stats, rank: S.rank?.title };
}
