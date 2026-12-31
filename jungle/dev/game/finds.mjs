// The six places in the real picture: climbing the stair in both views, the trunk, the hut, the end of the map with a find.
export default async ({ page, shot }) => {
  await page.waitForFunction(() => window.ready, null, { timeout: 110000 });
  await page.evaluate(() => { window.FREEZE = true; T.step(1 / 30); T.begin(); T.step(1 / 30); const { W, layout: L, input, game } = T, p = game.state.player, r = input.read, o = W.post.render; T.cmd = { moveX: 0, moveZ: 1, run: false }; input.read = d => ({ ...r(d), ...T.cmd }); W.post.render = function (...a) { if (T.draw) return o.apply(this, a); };
    game.state.animals.forEach(a => { a.x = a.view.x = 230; a.z = a.view.z = -230; a.mode = 'rest'; a.timer = 1e9; }); T.at = (x, z, yaw, pitch = -.12) => { Object.assign(p, { x, z, y: L.floorAt(x, z, 99), vx: 0, vz: 0 }); input.setLook(yaw, pitch); W.rig.cut(); }; T.go = n => { for (let i = 0; i < n; i++) { T.draw = i > n - 3; T.step(1 / 30); } return [p.x, p.y, p.z, W.human.object.position.y].map(v => +v.toFixed(2)).join(' ') + ' ' + (p.deck?.id || '') + ' ' + p.surface + JSON.stringify(game.state.finds); }; });
  const run = async (name, setup, n) => { console.log(name, await page.evaluate(([s, n]) => { (0, eval)('(' + s + ')')(T); return T.go(n); }, [setup.toString(), n])); await page.waitForTimeout(1700); await shot(name); };
  const only = (process.env.ONLY || '').split(',').filter(Boolean), list = [
    ['stair', T => T.at(-36, 183.5, 0), 75], ['stair1', T => { T.settings.set('view', 'first'); T.at(-36, 184, 0, -.35); }, 50], ['top', T => { T.settings.set('view', 'third'); T.at(-36, 194, Math.PI, -.2); T.cmd.moveZ = 0; }, 30],
    ['trunk', T => { T.cmd.moveZ = 1; const t = T.layout.decks.find(d => d.id === 'trunk'); T.at(t.x - Math.sin(t.rot) * 9, t.z - Math.cos(t.rot) * 9, t.rot); }, 60], ['hut', T => T.at(159, 131, 1.6), 90],
    ['falls', T => T.at(-196, -62, 4.1, 0), 40], ['edge', T => T.at(-242, 100, -Math.PI / 2, -.05), 60]];
  for (const [n, f, k] of list) if (!only.length || only.includes(n)) await run(n, f, k);
};
