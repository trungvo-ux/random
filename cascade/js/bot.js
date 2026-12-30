// A mediocre player. It flips when the ball is near a flipper, late or early, and sometimes for no reason.
export function makeBot(rnd = Math.random, skill = .62) {
  const hold = [0, 0], think = [0, 0];
  return (g, dt) => {
    if (g.phase === 'review') g.proceed();
    if (g.phase === 'serve') { const b = g.bodies.find(b => b.lane && !b.auto); if (b && b.y > 900 && Math.abs(b.vy) < 30) { if (!g.pulling) { g.plunger(true); g.want = rnd(); } else if (g.pull >= g.want) g.plunger(false); } }
    if (g.phase === 'center') { if (rnd() < dt * 2.5) g.flip(g.c.off > 0 ? 0 : 1, true); return; }
    g.flippers.forEach((f, i) => {
      if (hold[i] > 0) { hold[i] -= dt; if (hold[i] <= 0) { g.flip(i, false); think[i] = .12 + rnd() * .1; } return; } if ((think[i] -= dt) > 0) return;
      const near = g.bodies.some(b => !b.ghost && b.vy > -60 && b.y > 838 - Math.max(0, b.vy) * .02 && b.y < 925 && (b.x - f.x) * -f.side > 14 && (b.x - f.x) * -f.side < 88);
      if (near && rnd() < skill * dt * 26 || rnd() < dt * .12) { g.flip(i, true); hold[i] = .09 + rnd() * .16; }
    });
  };
}
export const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
