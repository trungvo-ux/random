export default async ({ page, shot, sleep }) => {
  const t0 = Date.now(); await page.waitForFunction('window.ready', null, { timeout: 300000 }); console.log('boot', Date.now() - t0); await shot('title');
  await page.evaluate(() => { window.FREEZE = true; T.fresh({ side: 'atk', seed: 5 }); T.play(); for (let i = 0; i < 6; i++) T.step(.05); }); await shot('freeze');
  await page.evaluate(() => { T.match.setReady(); for (let i = 0; i < 130; i++) T.step(.05); }); await shot('live');
  console.log(JSON.stringify(await page.evaluate(() => { const r = T.W.renderer; const m = []; for (let i = 0; i < 12; i++) { const a = performance.now(); T.step(.033); m.push(+(performance.now() - a).toFixed(1)); } return { phase: T.S.phase, calls: r.info.render.calls, tris: r.info.render.triangles, tex: r.info.memory, prog: r.info.programs.length, ms: m, alive: T.S.players.map(p => p.hp) }; })));
};
