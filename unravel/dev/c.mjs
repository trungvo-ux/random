export default async ({page,shot})=>{ const run=s=>page.evaluate(s=>unravel.run(s),s); await run(1.5);
 const phone=await page.evaluate(()=>innerWidth<760);
 for(let i=1;i<5;i++){ await page.locator('.yarn').nth(i).click(); if(i===1){await run(.45); await shot('wave');} await run(2.5); 
  await page.evaluate(()=>{const r=unravel.strand.rope[0]; window.__e=[r.x,r.y,innerWidth,innerHeight]}); const [x,y,W,H]=await page.evaluate(()=>window.__e);
  await page.mouse.move(x,y+3); await page.mouse.down(); await page.mouse.move(W*.42,H*.62,{steps:4}); await run(1.4); await shot('yarn'+i); await page.mouse.up(); await run(1); await page.focus('#end'); await page.keyboard.press('ArrowUp'); await run(4.5); }
 console.log(JSON.stringify(await page.evaluate(()=>({l:unravel.L.map(l=>l.fab.live),n:unravel.strand.n,ov:document.documentElement.scrollWidth-innerWidth})))); }
