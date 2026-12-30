// node tools/shot.mjs "feral/?manual&q=0" --steps feral/dev/smoke.mjs [--touch --size 390x844]
// Plays the reserve with real pointer events and checks that each control changed the world.
import assert from 'node:assert/strict';
export default async ({ page, shot, sleep }) => {
  const R = (f, a) => page.evaluate(f, a); await page.waitForFunction(() => window.feral && !document.getElementById('splash'), null, { timeout: 60000 });
  await R(() => { localStorage.clear(); for (const b of feral.herd) { b.g.nerve = .3; b.mind.left = 1e6; } feral.run(1); });
  const at = (k, dy = .5) => R(([k, dy]) => { const a = feral.herd.find(a => a.g.control === k), v = a.c.group.position.clone(); v.y += a.c.height * dy; feral.camera.updateMatrixWorld(); v.project(feral.camera); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight]; }, [k, dy]);
  const freeze = () => R(() => feral.herd.forEach(a => { a.mind.left = 1e6; a.mind.state = 'idle'; a.mind.scare = 0; a.yaw = 0; }));
  for (const k of ['toggle', 'checkbox', 'stepper', 'button', 'spinner', 'input', 'slider', 'radio']) {
    await R(() => { feral.guide.hide(); feral.values; }); await sleep(700); await freeze(); await R(() => { document.querySelector('.g-close')?.click?.(); feral.run(.6); }); await freeze(); await R(() => feral.run(.1));
    const before = await R(k => feral.values[k], k), [x, y] = await at(k); await page.mouse.click(x, y); const s = await R(k => ({ v: feral.values[k], card: !document.querySelector('.g-card').hidden, seeds: feral.seeds.length }), k); await R(() => feral.run(.5));
    console.log(k, before, '→', s.v, 'card', s.card); if (['toggle', 'checkbox', 'button', 'spinner'].includes(k)) assert.notEqual(before, s.v, k);
    if (k === 'input') { await page.evaluate(() => document.activeElement?.blur()); for (const c of 'HELLO') await page.keyboard.press(c); assert.equal(await R(() => feral.values.input), 'HELLO'); }
  }
  await R(() => { feral.guide.hide(); }); await sleep(700); await freeze(); await R(() => feral.run(1)); await freeze(); await R(() => feral.run(.1));
  const a = await at('toggle', .95), b = await at('button'); await page.mouse.move(...a); await page.mouse.down(); await page.mouse.move(a[0], a[1] - 30, { steps: 3 }); await page.mouse.move(b[0], b[1] + 14, { steps: 8 }); await R(() => feral.run(1.2)); const held = await R(() => !!feral.carrying); await shot('carry'); await page.mouse.up(); await R(() => feral.run(4.5)); await shot('court');
  const eggs = await R(() => feral.eggs.length); console.log('held', held, 'eggs', eggs); assert.ok(held); assert.equal(eggs, 1);
  await R(() => { for (let i = 0; i < 3; i++) document.querySelectorAll('#herd button').forEach(b => /Egg/.test(b.textContent) && b.click()); }); await sleep(700); await R(() => feral.run(1.5)); await sleep(500); await shot('hatched'); assert.equal(await R(() => feral.herd.length), 9);
  await R(() => { feral.guide.hide(); feral.invade(0); feral.run(2.2); }); await sleep(500); await R(() => feral.run(.3)); await shot('banner'); for (let i = 0; i < 3; i++) await R(() => { [...document.querySelectorAll('#herd button')].find(b => b.textContent === 'Reject').click(); feral.run(.5); }); await shot('fall'); await R(() => feral.run(3)); await shot('lunch'); assert.equal(await R(() => feral.banners.length), 0);
};
