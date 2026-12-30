// Frame sequence of one walk through growth: SPOT=log|bush|run, a picture every EVERY steps.
export default async ({ page, shot }) => {
  await page.waitForFunction(() => window.ready, null, { timeout: 110000 }); await page.evaluate(() => { window.FREEZE = true; T.step(1 / 30); T.begin(); T.step(1 / 30); });
  const kind = process.env.SPOT || 'log', every = +(process.env.EVERY || 4), n = +(process.env.N || 8);
  await page.evaluate(([kind, li]) => { T.logI = li; const { W, layout: L, input, game } = T, p = game.state.player; T._read = input.read; T.cmd = { moveX: 0, moveZ: 1, run: kind === 'run', crouch: false }; input.read = d => ({ ...T._read(d), ...T.cmd }); const o = W.post.render; W.post.render = function (...a) { if (T.draw) return o.apply(this, a); };
    game.state.animals.forEach(a => { a.x = a.view.x = 160; a.z = a.view.z = -160; }); let x, z, yaw = 1; if (kind === 'log') { const l = L.logs[+(T.logI) || 5]; const a = 2.2; x = l.x - Math.sin(a) * 2.4; z = l.z - Math.cos(a) * 2.4; yaw = Math.atan2(l.x - x, l.z - z); } else { let b = -1; for (let i = 0; i < 3000; i++) { const a = Math.sin(i * 12.9) * 120, c = Math.sin(i * 78.2) * 120, u = L.undergrowthAt(a, c); if (u > b && L.heightAt(a, c) > .6 && L.near(a, c, 4).length < 1) { b = u; x = a; z = c; } } } Object.assign(p, { x, z }); input.setLook(yaw, -.35); for (let i = 0; i < 14; i++) T.step(1 / 30); }, [kind, process.env.LOG]);
  for (let k = 0; k < n; k++) { await page.evaluate(e => { for (let i = 0; i < e; i++) { T.draw = i === e - 1; T.step(1 / 30); } }, every); await shot(String(k)); }
};
