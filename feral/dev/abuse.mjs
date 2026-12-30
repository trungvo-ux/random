// node tools/shot.mjs "feral/?manual&q=0" --steps feral/dev/abuse.mjs [--touch --size 390x844]
// Everything a visitor should not do, done with real pointers, fingers and keys. Then the lessons, the crowd and the leak check.
import assert from 'node:assert/strict';
export default async ({ page, shot, sleep, ctx }) => {
  const R = (f, a) => page.evaluate(f, a), run = s => R(s => feral.run(s), s), touchy = page.viewportSize().width < 640; await page.waitForFunction(() => window.feral && !document.getElementById('splash'), null, { timeout: 60000 });
  const at = (k, dy = .5) => R(([k, dy]) => { const a = feral.herd.find(a => a.g.control === k), v = a.c.group.position.clone(); v.y += a.c.height * dy; feral.camera.updateMatrixWorld(); v.project(feral.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [k, dy]);
  const calm = async () => { await R(() => { feral.guide.hide(); document.querySelector('.g-close').click(); feral.herd.forEach(a => { Object.assign(a.mind, { left: 1e6, state: 'idle', mate: null, scare: 0 }); a.yaw = 0; }); feral.run(.6); }); await sleep(500); await run(.4); }, line = () => R(() => document.querySelector('.g-sr').textContent);
  const S = () => R(() => ({ n: feral.herd.length, eggs: feral.eggs.length, carrying: !!feral.carrying, mates: feral.herd.filter(a => a.mind.mate).length, courting: feral.herd.filter(a => a.mind.state === 'court').length }));
  const cdp = await ctx.newCDPSession(page), finger = (type, ...p) => touchy ? cdp.send('Input.dispatchTouchEvent', { type: { down: 'touchStart', move: 'touchMove', up: 'touchEnd' }[type], touchPoints: p.map(([x, y], id) => ({ x, y, id })) }) : type === 'down' ? page.mouse.move(...p[0]).then(() => page.mouse.down()) : type === 'move' ? page.mouse.move(...p[0], { steps: 5 }) : page.mouse.up();
  const lift = async k => { const p = await at(k, .9); await finger('down', p); await finger('move', [p[0], p[1] - 50]); await run(.4); return p; }, reset = () => R(() => { const b = document.querySelector('.g-reset'); b.click(); b.click(); });
  await run(1); await calm();

  // lessons
  await run(16); assert.equal(await R(() => feral.values.input), 'TYPE'); await run(4); await shot('typeme'); await R(() => feral.herd.forEach(a => { a.mind.state = 'idle'; a.mind.left = 40; })); await run(17); console.log('hint:', await line()); await shot('shy');
  if (!touchy) { await page.keyboard.type('hey'); assert.equal(await R(() => feral.values.input), 'HEY'); }
  await calm(); let p = await at('button'); await finger('down', p); await run(.6); assert.ok((await S()).carrying, 'holding still lifts'); await shot('hold'); await finger('up'); await run(1); assert.ok(!(await S()).carrying);
  // near misses
  await calm(); let hits = 0; const near = touchy ? 34 : 8; for (const [dx, dy] of [[near, 0], [-near, 0], [0, near]]) { await calm(); p = await at('checkbox'); await finger('down', [p[0] + dx, p[1] + dy]); await finger('up'); hits += await R(() => !document.querySelector('.g-card').hidden); } console.log('near misses caught', hits, 'of 3');
  // a tap in the middle of a date does not end it
  await calm(); await R(() => { const [a, b] = feral.herd; b.x = a.x + 1.5; b.z = a.z; feral.court(a, b); }); await run(.3); p = await at('toggle'); await finger('down', p); await finger('up'); await run(6); let s = await S(); console.log('tapped on a date', s); assert.equal(s.mates, 0); assert.equal(s.eggs, 1);
  await reset(); await run(1); s = await S(); assert.deepEqual(s, { n: 8, eggs: 0, carrying: false, mates: 0, courting: 0 });
  // reset, Escape, and a second finger while carrying
  await calm(); await lift('button'); assert.ok((await S()).carrying); await reset(); await run(.4); assert.ok(!(await S()).carrying); await finger('up'); await run(1);
  await calm(); await lift('toggle'); await page.keyboard.press('Escape'); await run(.5); assert.ok(!(await S()).carrying); await finger('up'); await run(1);
  if (touchy) { await calm(); p = await lift('toggle'); await finger('down', [p[0], p[1] - 50], [300, 700]); await finger('move', [p[0], p[1] - 80], [320, 760]); await run(1); assert.ok(!(await S()).carrying); await finger('up'); await run(1); }
  // tuning somebody asleep
  await calm(); await R(() => { feral.operate('toggle', true); feral.run(9); feral.select(feral.herd.find(a => a.g.control === 'spinner')); }); await sleep(700); await R(() => { const i = document.querySelector('.g-gene input'); i.value = 95; i.dispatchEvent(new Event('input', { bubbles: true })); feral.run(1); }); await shot('asleep'); await R(() => feral.operate('toggle', false)); await run(2);
  // choosing a partner: everybody in view
  await R(() => { feral.guide.hide(); feral.select(feral.herd[0]); }); await sleep(800); await page.click('.g-mate'); await sleep(800); await run(2); await shot('pairing');
  const hidden = await R(() => { const c = document.querySelector('.g-card').getBoundingClientRect(); return feral.herd.filter(a => { const v = a.c.group.position.clone().project(feral.camera), x = (v.x + 1) / 2 * innerWidth, y = (1 - v.y) / 2 * innerHeight; return x < 0 || x > innerWidth || y < 0 || y > c.bottom || (x > c.left && y > c.top); }).map(a => a.g.control); }); console.log('hidden while pairing', hidden); assert.equal(hidden.length, 0);
  await page.keyboard.press('Escape'); assert.ok(!(await R(() => document.querySelector('.g-pair').classList.contains('on')))); await calm();
  // sixteen, and the window changing shape
  await R(() => { while (feral.herd.length < 16) { const i = feral.herd.length; feral.add(feral.breed(feral.herd[i % 8].g, feral.herd[(i * 3 + 1) % 8].g, i), (i % 5 - 2) * 2.4, i % 4 * 2 - 3); } feral.herd.forEach(a => a.mind.left = Math.random() * 3); }); await run(40); await sleep(1500); await shot('sixteen');
  // the last one leaves, somebody comes
  await R(() => { while (feral.herd.length > 1) feral.remove(feral.herd[1]); feral.guide.hide(); feral.select(feral.herd[0]); }); await sleep(100); await R(() => document.querySelector('.g-release').click()); console.log('last:', await line()); assert.equal((await S()).n, 0); await run(16); console.log('arrival:', await line(), await S()); assert.ok((await S()).n >= 2);
  // twenty eggs
  await reset(); await run(1); const tex = () => R(() => feral.renderer.info.memory.textures); let first = 0; for (let i = 0; i < 20; i++) { await R(() => { const [a, b] = feral.herd; b.x = a.x + 1.5; b.z = a.z; feral.court(a, b); feral.run(4); for (let k = 0; k < 3; k++) [...document.querySelectorAll('#herd button')].find(b => /Egg/.test(b.textContent))?.click(); }); await sleep(450); await R(() => { feral.guide.hide(); feral.run(.1); while (feral.herd.length > 8) feral.remove(feral.herd[8]); feral.run(.1); }); if (i === 7) first = await tex(); } console.log('textures', first, '→', await tex()); assert.ok(await tex() - first <= 3);
};
