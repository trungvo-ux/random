// Opens each product half way, then plays its moment with a scripted hand. ONLY=A1,B2 to narrow.
export default async ({ page, shot, sleep }) => {
  const only = (process.env.ONLY || 'A1,A2,A3,A4,B1,B2,B3,B4,C1,C2,C3,Å').split(','), url = page.url();
  for (const c of only) {
    await page.goto(url + '&hold=' + encodeURIComponent(c), { waitUntil: 'load' }); await sleep(900);
    const { w, h } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight })), s = Math.min(w / 380, h / 620), m = page.mouse, P = (x, y) => [w / 2 + x * s, h / 2 + y * s];
    const to = async (x, y, n = 12) => { await m.move(...P(x, y), { steps: n }); }, tick = n => page.evaluate(n => dev.tick(n), n), snap = n => shot(c.replace('Å', 'AA') + n);
    await page.evaluate(() => { for (let i = 0; i < 4; i++) dev.state().cur.op.nudge(); dev.tick(.4); }); await snap('-0open'); await page.evaluate(() => { for (let i = 0; i < 6; i++) dev.state().cur.op.nudge(); dev.tick(2); });
    const info = () => page.evaluate(() => document.getElementById('live').textContent);
    if (c === 'A1') { await tick(3); await to(-5, -170); await m.down(); await to(-50, -160); await tick(1); await snap('-1'); await m.up(); await tick(24); await snap('-2'); }
    if (c === 'A2') { await tick(4); await to(20, 20); await m.down(); await tick(5); await snap('-1'); for (let i = 0; i < 8; i++) await tick(2); await snap('-2'); await m.up(); await tick(8); }
    if (c === 'A3') { await tick(1); await snap('-1'); await to(0, 60); await m.down(); await to(0, -60); await to(-110, -60); await tick(3); await snap('-2'); await to(110, -60); await tick(28); }
    if (c === 'A4') { await tick(3.4); await snap('-1'); await to(0, 90); await m.down(); for (let i = 0; i < 9; i++) await tick(2); await snap('-2'); await tick(5); }
    if (c === 'B1') { await to(0, -20); await m.down(); await to(0, 190); await tick(.4); await snap('-1'); await m.up(); await tick(3); await to(60, -160); await to(0, -100); await snap('-2'); await tick(8); await to(0, -20); await m.down(); await to(0, 190); await tick(.4); await m.up(); await tick(14); }
    if (c === 'B2') { await to(30, 0); await tick(1); await snap('-1'); await m.down(); await tick(3); await m.up(); await tick(2); await snap('-2'); await tick(14); }
    if (c === 'B3') { await tick(2); await snap('-1'); for (let i = 0; i < 4; i++) { await to(0, 120); await m.down(); await to(0, -60); await tick(1); await m.up(); await tick(2.4); if (!i) await snap('-2'); } await tick(6); }
    if (c === 'B4') { await to(80, 0); await m.down(); await to(0, 0); await tick(.8); await snap('-1'); await to(-140, 0); await tick(1); await snap('-2'); await to(90, 0); await tick(3); await to(-140, 0); await tick(1); await to(90, 0); await tick(9); }
    if (c === 'C1') { await tick(1); await snap('-1'); await to(0, -74); await m.down(); for (let i = 0; i < 62; i++) { const a = -Math.PI / 2 - i * .1; await m.move(...P(Math.cos(a) * 118, 44 + Math.sin(a) * 118)); await tick(.05); } await m.up(); await tick(.3); await to(0, -80); await m.down(); await to(120, -190, 20); await snap('-2'); for (let i = 0; i < 24; i++) { await to(i % 2 ? 150 : -150, -200 + i * 9, 6); } await tick(1); }
    if (c === 'C2') { await tick(1); await snap('-1'); await to(0, 140); await m.down(); await to(20, -40); await tick(1.4); await m.up(); await to(80, -70); await m.down(); await snap('-2'); await to(0, 20); await to(-80, -70); await m.up(); await tick(2); await snap('-3'); await tick(5); }
    if (c === 'C3') { for (let i = 0; i < 90; i++) { await m.move(...P(i % 2 ? 40 : -40, 22 + i % 3)); await tick(.12); if (i === 12) await snap('-1'); if ((await page.evaluate(() => dev.state().cur?.moment?.boom?.())) > 0) break; } await snap('-2'); await tick(6); }
    if (c === 'Å') { await tick(11); await snap('-1'); await to(0, 50); await m.down(); for (let i = 0; i < 90; i++) { const a = -Math.PI / 2 + i * .12; await m.move(...P(Math.cos(a) * 78, 128 + Math.sin(a) * 78)); } await m.up(); await tick(3); await snap('-2'); await tick(6); }
    await sleep(700); const l = await info(); console.log(c, 'finished:', l); if (l) await snap('-9');
  }
};
