export default async ({ page, shot, sleep }) => {
  await shot('attract'); await page.keyboard.press('Space'); await sleep(400); await shot('serve');
  await page.keyboard.down('Space'); await sleep(700); await page.keyboard.up('Space'); await sleep(900); await shot('launch');
  await page.evaluate(async () => { const { makeBot } = await import('./js/bot.js'); window.cascade.bot = makeBot(); }); await sleep(6000); await shot('mid'); await sleep(5000); await shot('mid2');
};
