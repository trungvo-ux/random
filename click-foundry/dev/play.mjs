// Drives every mould through the real UI and photographs it mid-motion.
export default async ({ page, shot, sleep }) => {
  await sleep(4500); const b = await page.locator('#thing').boundingBox(), P = (x, y) => [b.x + b.width * x, b.y + b.height * y];
  const mould = async (n, a) => { await page.evaluate(([n, a]) => foundry.begin({ a, mould: n }), [n, a]); await page.waitForFunction(() => !foundry.cast, null, { timeout: 40000 }); await sleep(600); }, u = () => page.evaluate(() => +foundry.c.u.toFixed(3));
  for (const [n, a] of [['rocker', 'porcelain'], ['latch', 'glass'], ['dial', 'brass'], ['slider', 'lake'], ['keycap', 'jelly']]) {
    await mould(n, a); const log = [await u()];
    if (n === 'rocker') { await page.mouse.click(...P(.64, .42)); await sleep(1200); log.push(await u()); await page.mouse.move(...P(.36, .5)); await page.mouse.down(); await sleep(900); log.push(await u()); await page.mouse.up(); }
    else if (n === 'latch') { await page.mouse.click(...P(.5, .5)); await sleep(1500); log.push(await u()); await page.mouse.move(...P(.62, .5)); await page.mouse.down(); await page.mouse.move(...P(.5, .3), { steps: 8 }); await sleep(500); log.push(await u()); await page.mouse.up(); }
    else if (n === 'dial') { await page.mouse.click(...P(.5, .4)); await sleep(900); log.push(await u()); await page.mouse.move(...P(.5, .25)); await page.mouse.down(); await page.mouse.move(...P(.66, .42), { steps: 6 }); await page.mouse.up(); await shot(n + '-mid'); log.push(await u()); await sleep(2500); log.push(await u()); }
    else if (n === 'slider') { await page.mouse.move(...P(.24, .52)); await page.mouse.down(); await page.mouse.move(...P(.6, .45), { steps: 8 }); await sleep(400); log.push(await u()); await page.mouse.up(); await sleep(900); log.push(await u()); }
    else { await page.mouse.move(...P(.5, .4)); await page.mouse.down(); await sleep(500); log.push(await u()); await shot(n + '-down'); await page.mouse.up(); await sleep(700); log.push(await u()); }
    console.log(n, log.join(' ')); await sleep(4500); await shot(n);
  }
  await mould('button', 'walnut'); const m = await page.locator('#rack button').first().boundingBox(); await page.mouse.move(m.x + 30, m.y + 30); await page.mouse.down(); await sleep(1900); await shot('alloy-pour'); await page.mouse.up(); await sleep(4500); await shot('alloy');
};
