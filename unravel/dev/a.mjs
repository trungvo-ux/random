export default async ({page,shot})=>{ const run=s=>page.evaluate(s=>unravel.run(s),s); await run(1.5); await shot('rest');
 const g=await page.evaluate(()=>({x:unravel.strand.rope[0].x,y:unravel.strand.rope[0].y,W:innerWidth,H:innerHeight})); 
 await page.mouse.move(g.x,g.y+10); await page.mouse.down(); await page.mouse.move(g.x-120,g.y+150,{steps:3}); await run(1.2); await page.mouse.move(g.W*.6,g.H*.55,{steps:3}); console.log(JSON.stringify(await run(.7))); await shot('pull');
 await run(2.6); await shot('half-held'); await page.mouse.up(); await run(1.6); await shot('half'); }
