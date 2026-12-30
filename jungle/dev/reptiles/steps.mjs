// SHEET=name node tools/shot.mjs "jungle/dev/reptiles/test.html?species=caiman" --steps jungle/dev/reptiles/steps.mjs --out jungle-reptiles
import { sheets } from './sheets.mjs';
export default async ({ page, sleep }) => { for (let i = 0; i < 200 && !(await page.evaluate(() => window.ready)); i++) await sleep(250);
  for (const n of process.env.SHEET.split(',')) { const r = await page.evaluate(s => window.run(s), sheets[n]); await page.setViewportSize({ width: r.w, height: r.h }); const f = new URL(`../../../.shots/jungle-reptiles-${n}.png`, import.meta.url).pathname; await page.locator('#sheet').screenshot({ path: f, timeout: 120000 }); console.log(f, r.ms + ' ms/update', r.tris, 'tris'); } };
