export default async ({ page, shot, sleep }) => { for (let i = 0; i < 120; i++) { if (await page.evaluate(() => window.ready)) break; await sleep(500); }
 console.log(JSON.stringify(await page.evaluate(() => info()))); await shot('a'); };
