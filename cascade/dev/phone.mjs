export default async ({ page, shot, sleep }) => {
  await shot('attract'); await page.tap('#play'); await sleep(500); await shot('serve');
  await page.evaluate(async () => { const { makeBot, seeded } = await import('./js/bot.js'); window.cascade.bot = makeBot(seeded(4)); }); await sleep(9000); await shot('play');
  await page.evaluate(() => { const c = window.cascade, g = c.g; c.bot = null; g.save = 0; g.phase = 'play'; g.bodies = g.bodies.slice(0, 1); Object.assign(g.bodies[0], { ghost: false, lane: false, rail: null, cup: null, fixed: null, x: 251, y: 980 }); }); await sleep(1500); await shot('card');
  const o = await page.evaluate(() => [document.documentElement.scrollWidth, innerWidth]); console.log('overflow', o);
};
