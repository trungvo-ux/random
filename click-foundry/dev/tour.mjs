export default async ({ page, shot, sleep }) => {
  await sleep(6000); await shot('1-rest'); const b = await page.locator('#thing').boundingBox(); const x = b.x + b.width / 2, y = b.y + b.height * .45;
  await page.mouse.move(x, y); await sleep(200); await page.mouse.down(); await sleep(700); await shot('2-press'); await page.mouse.up(); await sleep(1500);
  await page.locator('#rack button').first().click(); await sleep(900); await shot('3-pour'); await sleep(1200); await shot('4-crack'); await sleep(1500); await shot('5-hot');
  console.log(await page.evaluate(() => [foundry.motion, foundry.thumbs.length, foundry.q.a, document.documentElement.scrollWidth, innerWidth].join(' ')));
};
