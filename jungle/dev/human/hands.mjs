// A walk through the wired game, driven by hand-cranked steps so the software GPU does not matter.
const pick = (process.env.ONLY || '').split(',').filter(Boolean);
export default async ({ page, shot, sleep }) => {
  await page.waitForFunction(() => window.ready, null, { timeout: 110000 }); await page.evaluate(() => { window.FREEZE = true; });
  const run = (n, f, a) => page.evaluate(([n, src, a]) => { const f = src && (0, eval)('(' + src + ')'); if (f) f(window.T, a); for (let i = 0; i < n; i++) T.step(1 / 30); }, [n, f && f.toString(), a]);
  const want = n => !pick.length || pick.includes(n), snap = async n => { await shot(n); };
  if (want('title')) { await run(8); await snap('title'); }
  await run(1, T => { T.begin(); });
  if (want('start')) { await run(10); await snap('start'); }
  if (want('walk')) { await run(10, T => { T.game.debugMove?.(); const p = T.game.state.player, t = T.layout.trails[0]; Object.assign(p, { x: t[8].x, z: t[8].z }); p.yaw = Math.atan2(t[12].x - t[8].x, t[12].z - t[8].z); T.input.setLook(p.yaw, -.04); const r = T.input.read; T.input.read = d => ({ ...r(d), moveX: 0, moveZ: 1, run: false }); T._r = r; }); await run(8); await snap('walk'); }
  if (want('first')) { await run(12, T => { T.settings.set('view', 'first'); }); await snap('first'); await run(1, T => T.settings.set('view', 'third')); }
  await run(1, T => { if (T._r) T.input.read = T._r; });
  const meet = (sp, d, st, view) => run(6, (T, [sp, d, st, view]) => { T.game.step = () => {}; T.game.drain = () => []; const S = T.game.state, p = S.player, t = T.layout.trails[0], a = S.animals.find(a => a.species === sp); T.settings.set('view', view); const y = Math.atan2(t[13].x - t[9].x, t[13].z - t[9].z); Object.assign(p, { x: t[9].x, z: t[9].z, yaw: y, body: y, speed: 0, stance: 'crouch' }); const H = T.layout.heightAt; Object.assign(p.view, { x: p.x, y: H(p.x, p.z), z: p.z, yaw: y, body: y }); const ax = p.x + Math.sin(y - .12) * d, az = p.z + Math.cos(y - .12) * d; Object.assign(a.view, { x: ax, z: az, y: H(ax, az), yaw: y + 2.2 }); a.state = st; a.speed = 0; a.look = { x: p.x, y: H(p.x, p.z) + 1, z: p.z }; T.input.setLook(y, -.1); for (const o of S.animals) if (o !== a) o.view.x = 900; }, [sp, d, st, view]);
  if (want('jaguar')) { await meet('jaguar', 4.5, 'alert', 'third'); await run(10); await snap('jaguar'); }
  if (want('hands')) { const go = (st, sp, aim) => run(24, (T, [st, sp, aim]) => { const h = T.W?.human || T.world?.human || T.human; const set = h._s || (h._s = h.set); h.set = o => set.call(h, { ...o, stance: st, speed: sp, moveZ: sp ? 1 : 0, moveX: 0, aim, stone: aim > .1, pitch: -.1 }); }, [st, sp, aim]); await meet('panther', 3.4, 'stalk', 'first'); await go('crouch', 1.2, 0); await snap('hands'); await go('crouch', 0, 1); await snap('aim'); }
};
