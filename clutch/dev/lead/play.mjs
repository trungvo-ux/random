// Puts the player into situations and takes a picture of each. PICK=a,b picks some.
export default async ({ page, shot }) => {
  await page.waitForFunction('window.ready', null, { timeout: 300000 }); const want = process.env.PICK?.split(',');
  await page.evaluate(() => { window.FREEZE = true;
    window.G = { cmd: {}, begin(o) { T.buy.close(); G.cmd = {}; T.fresh({ seed: 5, side: 'atk', ...o }); T.play(); T.input.lock = () => {}; T.input.enabled = true; const r = T.input.read0 ||= T.input.read; T.input.read = (dt, p, x) => { r.call(T.input, dt, p, x); return { moveX: 0, moveZ: 0, yaw: T.input.look.yaw, pitch: T.input.look.pitch, ...G.cmd }; }; G.go(4, .05); },
      go(n, dt = .033) { for (let i = 0; i < n; i++) T.step(dt); }, skip(s) { for (let t = 0; t < s; t += .05) { T.match.step(.05, { moveX: 0, moveZ: 0, yaw: T.input.look.yaw, pitch: 0 }); T.match.drain(); } },
      live() { T.match.setReady(); G.skip(.8); }, put(i, x, y, z, yaw) { const p = T.S.players[i]; p.x = x; p.y = y; p.z = z; p.vx = p.vz = 0; if (yaw != null) p.yaw = yaw; p.prev && Object.assign(p.prev, { x, y, z, yaw: p.yaw }); if (i === T.S.me) T.input.setLook(p.yaw, 0); },
      gun(id, i = 0) { const p = T.S.players[i]; p.money = 16000; const r = T.match.buy(i, id); return r; } }; });
  const run = async (n, f) => { if (want && !want.includes(n)) return; const t = Date.now(); const r = await page.evaluate(f); console.log(n, Date.now() - t, JSON.stringify(r ?? null)); await shot(n); };
  await run('title', () => {});
  await run('buy', () => { G.begin(); T.buy.toggle(); G.go(4); });
  await run('rifle', () => { G.begin(); const r = G.gun('marten'); G.live(); G.go(25, .05); return [r, T.S.players[0].inv, T.S.players[0].weapon]; });
  await run('foes', () => { G.begin({ difficulty: 'easy' }); G.live(); G.put(0, 0, 0, 11, Math.PI); [5, 6, 7].forEach((i, k) => G.put(i, -2 + k * 2, 0, 5 - k, 0)); G.go(2, .02); });
  await run('fire', () => { G.cmd = { fire: true }; G.go(3, .03); G.cmd = {}; });
  await run('friends', () => { G.begin(); [1, 2, 3, 4].forEach((i, k) => G.put(i, -2.4 + k * 1.6, 0, 28.6, 0)); G.put(0, 0, 0, 32, Math.PI); G.go(20, .02); });
  await run('smoke', () => { G.begin(); G.live(); G.put(0, 0, 0, 11, Math.PI); T.S.nades ||= []; G.gun('smoke'); G.gun('longcase'); const p = T.S.players[0]; p.inv.nades.smoke = 1; G.cmd = { nade: 'smoke' }; G.go(12, .05); G.cmd = { fire: true, pitch: .1 }; G.go(8, .05); G.cmd = { pitch: .1 }; G.go(70, .05); });
};
