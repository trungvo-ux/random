// node tools/shot.mjs clutch/dev/soldiers/game.html --size 1280x720 --steps clutch/dev/soldiers/game.mjs
const j = x => console.log(JSON.stringify(x));
export default async ({ page, shot }) => { await page.waitForFunction(() => window.ready, null, { timeout: 240000 });
  j(await page.evaluate(() => { const r = run(3), P = M.state.players.filter(p => p.side === 'atk'), c = P[2], f = c.yaw; r.v = look(c.x + Math.sin(f) * 5, c.y + 1.6, c.z + Math.cos(f) * 5, c.x, c.y + 1, c.z); r.P = P.map(p => [p.x, p.z, p.weapon].join()); return r; })); await shot('spawnA');
  j(await page.evaluate(() => { const P = M.state.players.filter(p => p.side === 'def'), c = P[2], f = c.yaw; return look(c.x + Math.sin(f) * 5, c.y + 1.6, c.z + Math.cos(f) * 5, c.x, c.y + 1, c.z); })); await shot('spawnD');
  for (let i = 0; i < 3; i++) { j(await page.evaluate(() => { const r = run(90, { stopOn: 'kill' }); if (r.ev) { const p = M.state.players[r.ev.id]; r.at = [p.x, p.y, p.z]; run(2.2); r.v = look(p.x + 2.2, p.y + 2.0, p.z + 2.2, p.x, p.y + .3, p.z); } return r; })); await shot('kill' + i); }
  for (let k = 0; k < 4; k++) j(await page.evaluate(() => { const r = run(75, { follow: 4 }); return r; }));
};
