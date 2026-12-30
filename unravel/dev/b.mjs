export default async ({page,shot})=>{ const run=s=>page.evaluate(s=>unravel.run(s),s); await run(1.5); await shot('rest');
 const st=()=>page.evaluate(()=>({q:unravel.queue.length,live:unravel.L.map(l=>l.fab.live),n:unravel.strand.n,rope:unravel.strand.rope.length,err:unravel.S.sealed}));
 const e=()=>page.evaluate(()=>({x:unravel.strand.rope[0].x,y:unravel.strand.rope[0].y,W:innerWidth,H:innerHeight})); 
 const pull=async(dx,dy,s)=>{const g=await e(); await page.mouse.move(g.x,g.y+4); await page.mouse.down(); await page.mouse.move(Math.max(10,g.x+dx),Math.min(g.H-10,g.y+dy),{steps:4}); await run(s);};
 await pull(-90,110,1.3); await shot('tug'); await page.mouse.move(await page.evaluate(()=>innerWidth*.55),await page.evaluate(()=>innerHeight*.6),{steps:3}); await run(3); await page.mouse.up(); await run(1.8); await shot('half'); console.log(JSON.stringify(await st()));
 await page.fill('#say','NEVER MIND'); await page.waitForTimeout(700); await run(1.9); await page.waitForTimeout(300); await shot("knit"); console.log(JSON.stringify(await st())); await run(5); await shot('knitted'); console.log(JSON.stringify(await st()));
 const m=await page.evaluate(()=>{const g=unravel.G;return {x:g.x+g.cols*.5*g.cw,y:g.y-g.rows*.62*g.ch}}); 
 const b=await page.locator('#moth').boundingBox(); await page.mouse.move(b.x+b.width/2,b.y+b.height/2); await page.mouse.down(); await page.mouse.move(m.x,m.y,{steps:6}); await page.mouse.up();
 for(let i=0;i<9;i++){await page.waitForTimeout(170);await run(.17);} await shot('moth'); await run(3); await page.waitForTimeout(900); await run(1); await shot('hole');
 await page.locator('#hook').click(); await page.waitForTimeout(700); await run(3); await page.waitForTimeout(800); await run(.5); await shot('mended'); console.log(JSON.stringify(await st()));
 await page.mouse.move(m.x-60,m.y+60); await page.mouse.down(); await run(.5); await shot('poke'); await page.mouse.move(m.x-160,m.y+170,{steps:5}); await run(.5); await shot('stretch'); await page.mouse.up(); }
