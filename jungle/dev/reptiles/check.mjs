// numbers instead of pictures: planted feet must not slide, the snake must follow its own path, nothing may go NaN, tiers must compile
export default async ({ page, sleep }) => { for (let i = 0; i < 200 && !(await page.evaluate(() => window.ready)); i++) await sleep(250);
  console.log(JSON.stringify(await page.evaluate(() => window.check()), null, 1)); };
