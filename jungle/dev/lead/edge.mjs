// Walks at the end of the map: a picture on the way, leaning, and turning back.
export default async ({ page, shot }) => {
  await page.waitForFunction(() => window.ready, null, { timeout: 60000 }); await page.evaluate(() => { window.FREEZE = true; T.step(1 / 30); T.begin(); T.step(1 / 30);
    const { W, layout: L, input, game } = T, p = game.state.player, r = input.read; T.cmd = { moveX: 0, moveZ: 1, run: false }; input.read = d => ({ ...r(d), ...T.cmd }); const o = W.post.render; W.post.render = function (...a) { if (T.draw) return o.apply(this, a); };
    game.state.animals.forEach(a => { a.x = a.view.x = 200; a.z = a.view.z = -200; a.mode = 'rest'; a.timer = 1e9; }); Object.assign(p, { x: -(L.HALF - 19), z: 128 }); input.setLook(-Math.PI / 2, -.05); T.go = n => { for (let i = 0; i < n; i++) { T.draw = i > n - 3; T.step(1 / 30); } return [p.x, p.lean, W.post.fx.edge].map(v => +(v || 0).toFixed(2)); }; });
  for (const [n, name] of [[60, 'a'], [110, 'b'], [120, 'c']]) { console.log(name, await page.evaluate(n => T.go(n), n)); await shot(name); }
  console.log('run', await page.evaluate(() => { T.cmd.run = true; return T.go(90); })); await page.evaluate(() => { T.cmd.run = false; T.input.setLook(Math.PI / 2, -.05); T.go(3); }); await shot('d'); await page.evaluate(() => T.go(150)); await shot('e');
};
