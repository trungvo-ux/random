// node tools/shot.mjs clutch/dev/ui/mock.html?bare --steps clutch/dev/ui/snap.mjs --out clutch-ui-d  with SNAP=title,live,buy
export default async ({ page, shot, sleep }) => { for (const n of (process.env.SNAP || 'live').split(',')) { await page.evaluate(n => window.stage(n), n); await sleep(+(process.env.WAIT || 650)); await shot(n); } };
