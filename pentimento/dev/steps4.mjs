export default async ({ page, shot, sleep, ctx }) => {
  await page.waitForSelector('html.ready', { timeout: 30000 }); await sleep(400); const b = await page.locator('#paint').boundingBox(); console.log('paint', b);
  const c = await ctx.newCDPSession(page), T = (type, u, v) => c.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: b.x + u * b.width, y: b.y + v * b.height }] });
  await page.tap('#tools [data-id=swab]'); await T('touchStart', .3, .35); for (let k = 0; k < 50; k++) { await T('touchMove', .5 + .28 * Math.sin(k / 3), .36 + k * .003); await sleep(12); } await shot('touch'); await T('touchEnd'); console.log('dirt left', await page.evaluate(() => __pent.S.dirt.reduce((a, x) => a + x, 0) / 108000));
  await page.locator('#paint').focus(); await page.keyboard.press('r'); await page.keyboard.down(' '); await page.keyboard.down('ArrowDown'); await sleep(900); await page.keyboard.up('ArrowDown'); await page.keyboard.up(' '); console.log('after keys', await page.evaluate(() => __pent.S.dirt.reduce((a, x) => a + x, 0) / 108000)); await sleep(1500); await shot('keys');
  console.log('log', await page.evaluate(() => __pent.meta.log.join()), await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]));
  await page.evaluate(() => { const { S, poke } = __pent; for (const f of ['dirt', 'varnish', 'over', 'upper', 'inter']) S[f].fill(0); poke(); __pent.hang(); }); await sleep(1500); await shot('lowerlabel');
};
