// A quick conservator: drives the real pointer for close-ups, and the sheet directly for big areas.
export default async ({ page, shot, sleep }) => {
  await page.waitForSelector('html.ready', { timeout: 30000 }); await sleep(900); await shot('dirty');
  const b = await page.locator('#paint').boundingBox(), P = (u, v) => [b.x + u * b.width, b.y + v * b.height];
  const rub = async (pts, n = 14) => { await page.mouse.move(...P(...pts[0])); await page.mouse.down(); for (const p of pts.slice(1)) await page.mouse.move(...P(...p), { steps: n }); };
  await page.keyboard.press('2'); await rub([[.45, .12], [.9, .12], [.45, .2], [.9, .22], [.5, .28], [.9, .3], [.4, .2], [.88, .16], [.5, .24], [.86, .25]], 10); await shot('swab'); await page.mouse.up();
  await page.evaluate(() => { const { S, CW, CH, poke } = __pent; for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) if (x < CW * .56 + 9 * Math.sin(y / 17)) { const i = y * CW + x; S.dirt[i] = S.varnish[i] = 0; } poke(); }); await sleep(700); await shot('half');
  await page.keyboard.press('5'); await page.mouse.move(...P(.42, .5), { steps: 4 }); await sleep(1200); await shot('uv');
};
