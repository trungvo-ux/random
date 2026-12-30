// Puts the table into each interesting state and photographs it.
export default async ({ page, shot, sleep }) => {
  
  const run = f => page.evaluate(f); await run(() => { const c = window.cascade; document.querySelector('#play').click(); c.serve = () => { c.g.plunger(true); }; });
  const ball = (x, y, vx = 0, vy = 0) => page.evaluate(([x, y, vx, vy]) => { const g = window.cascade.g; g.phase = 'play'; g.save = 30; g.bodies = g.bodies.slice(0, 1); Object.assign(g.bodies[0], { x, y, vx, vy, lane: false, auto: 0, rail: null, cup: null, ghost: false, fixed: null, flexing: null }); }, [x, y, vx, vy]);
  await ball(180, 540, 210, -260); await run(() => { const g = window.cascade.g; for (const [p, v] of [['background', 'tomato'], ['filter', 'blur(2px)'], ['border-radius', '0'], ['rotate', '15deg'], ['background', 'gold']]) g.declare(p, v, 0, 0); g.css.lock(); g.score = 2 * 65536 + 41 * 256 + 88; }); await run(() => { window.cascade.g.bodies[0].w = 7; }); await sleep(420); await shot('square'); const clear = () => run(() => { const c = window.cascade.g.css; c.list = []; c.rev++; window.cascade.g.bodies[0].r = 11; });
  await run(() => { const g = window.cascade.g; g.css.end('filter'); g.css.end('rotate'); g.css.end('opacity'); g.declare('border-radius', '50%', 0, 0); g.declare('transform', 'scale(2)', 0, 0); }); await ball(230, 560, 60, -300); await sleep(700); await shot('fat');
  await clear(); await ball(124, 470, 0, -1500); await sleep(330); await shot('ramp');
  await clear(); await ball(112, 242); await sleep(2300); await shot('fixed'); await sleep(3500);
  await ball(250, 640, 90, -500); await run(() => { const g = window.cascade.g; g.css.end('position'); g.declare('overflow', 'hidden', 0, 0); }); await sleep(500); await shot('clip'); await run(() => window.cascade.g.css.end('overflow'));
  await ball(120, 600); await run(() => { const g = window.cascade.g; g.split(g.bodies[0]); }); await sleep(700); await shot('flex0'); await sleep(900); await shot('flex');
  await run(() => { const g = window.cascade.g; g.css.end('display'); g.bodies = g.bodies.slice(0, 1); g.done = { auto: 1, margin: 1, flex: 0 }; g.qualify('flex'); }); await ball(200, 700, 60, -400); await sleep(800); await shot('lit'); await ball(251, 505, 0, -400); await sleep(1300); await shot('center');
  await run(() => { const g = window.cascade.g; for (let i = 0; i < 8 && g.c.off; i++) g.shim(-Math.sign(g.c.off)); }); await sleep(1500); await shot('won1'); await sleep(1700); await shot('won2'); await sleep(3500);
  await run(() => { const g = window.cascade.g; g.save = 0; g.bodies = g.bodies.slice(0, 1); g.bodies[0].flexing = null; g.bodies[0].ghost = false; }); await ball(251, 970, 0, 300); await run(() => { window.cascade.g.save = 0; }); await sleep(1500); await shot('card');
};
