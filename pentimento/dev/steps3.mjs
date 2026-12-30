const set = (page, fn) => page.evaluate(f => { const { S, CW, CH, poke } = __pent; const g = new Function('x', 'y', 'n', 'return ' + f); for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const o = g(x / CW, y / CH, .03 * Math.sin(y / 13) + .02 * Math.sin(x / 9)), i = y * CW + x; if (o >= 1) S.dirt[i] = S.varnish[i] = 0; if (o >= 2) S.over[i] = 0; if (o >= 3) S.upper[i] = S.inter[i] = 0; } poke(); }, fn);
export default async ({ page, shot, sleep }) => {
  await page.waitForSelector('html.ready', { timeout: 30000 }); await page.evaluate(() => __pent.open('lemons')); await sleep(600); await shot('l-dirty');
  await set(page, 'x > .3 + n ? 1 : 0'); await page.evaluate(() => __pent.use('uv')); const b = await page.locator('#paint').boundingBox(); const m = async (u, v) => page.mouse.move(b.x + u * b.width, b.y + v * b.height, { steps: 3 }); if (b.width > 450) await m(.6, .4); await sleep(1200); await shot('l-uv');
  await page.evaluate(() => __pent.use('swab')); await set(page, 'y + x*.4 > .75 + n ? 3 : x > .3 + n ? 2 : 0'); await sleep(900); await shot('l-half'); await page.evaluate(() => __pent.use('fill')); await sleep(500);
  if (await page.locator('#logtab').isVisible()) { await page.click('#logtab'); await sleep(1500); await shot('l-log'); await page.click('#logtab'); }
  await page.evaluate(() => __pent.hang()); await sleep(1500); await shot('l-label'); await page.evaluate(() => scrollTo(0, 999)); await sleep(200); await shot('l-label2');
  console.log('overflow', await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]), await page.evaluate(() => JSON.stringify(localStorage).length)); await page.reload(); await page.waitForSelector('html.ready', { timeout: 30000 }); await sleep(900); await shot('l-reload');
};
