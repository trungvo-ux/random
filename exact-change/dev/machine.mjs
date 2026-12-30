// The whole ritual with a mouse: coins, keys, coil, flap. Then a jam and a tilt.
export default async ({ page, shot, sleep }) => {
  const c = await page.evaluate(() => { const L = dev.L(); return { L, G: dev.G }; }); const L = c.L; await shot('1-rest');
  const drag = async (x0, y0, x1, y1, n = 14) => { await page.mouse.move(x0, y0); await page.mouse.down(); for (let i = 1; i <= n; i++) { await page.mouse.move(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n); await sleep(16); } };
  const d = L.dish; await drag(d.cx, d.y + d.h * .45, L.slot.cx - 60, L.slot.cy + 40); await sleep(150); await shot('2-coin'); await page.mouse.move(L.slot.cx, L.slot.cy); await sleep(900); await page.mouse.up(); console.log('credit', await page.evaluate(() => dev.G.purse.credit));
  await page.evaluate(() => { dev.G.purse.credit = 40; }); const k = async n => { const q = L.keys[n]; await page.mouse.click(q.cx, q.cy); await sleep(120); }; await k('B'); await k('1'); await sleep(900); await shot('3-coil'); await sleep(850); await shot('4-fall'); await sleep(1500); await shot('5-tray');
  await page.evaluate(() => { dev.G.mood.sales = 2; }); await k('A'); await k('3'); await sleep(2100); await drag(L.win.cx, L.m.y + 5, L.win.cx + 200, L.m.y + 5, 8); await shot('6-jam'); await page.mouse.up(); await sleep(500);
  console.log('hung', await page.evaluate(() => JSON.stringify(dev.state().hung))); for (let i = 0; i < 6; i++) { await page.keyboard.press('ArrowRight'); await sleep(90); } await sleep(300); await shot('7-tilt'); console.log(await page.evaluate(() => JSON.stringify([dev.state().hung, dev.G.mood])));
  await page.mouse.click(L.flap.cx, L.flap.cy); await sleep(1500); await shot('8-hold'); console.log(await page.evaluate(() => dev.state().mode));
};
