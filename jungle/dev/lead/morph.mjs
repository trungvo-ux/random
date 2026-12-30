// Does the figure hold its shape? Walks through the thickest growth and logs what the skeleton does.
//   node tools/shot.mjs 'jungle/index.html?tier=low' --size 700x500 --wait 100 --steps jungle/dev/lead/morph.mjs --out morph
export default async ({ page, shot }) => {
  await page.waitForFunction(() => window.ready, null, { timeout: 110000 }); await page.evaluate(() => { window.FREEZE = true; for (let i = 0; i < 6; i++) T.step(1 / 30); T.begin(); for (let i = 0; i < 6; i++) T.step(1 / 30); });
  const info = await page.evaluate(() => {
    const { W, layout: L, input, game } = T, p = game.state.player, h = W.human, r = h.rig; T._read = input.read; T.cmd = { moveX: 0, moveZ: 1, run: false, crouch: false };
    input.read = d => ({ ...T._read(d), ...T.cmd }); W.post.render = (o => function (...a) { if (T.draw) return o.apply(this, a); })(W.post.render);
    game.state.animals.forEach(a => { a.x = a.view.x = 160; a.z = a.view.z = -160; });
    // densest growth on flat dry land, plus every thicket and log
    let q = 7; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647; for (const o of [W.flora, W.ground, W.loose, W.atmo]) o.update = () => {}; const spots = []; for (let i = 0; i < 4000; i++) { const x = (rnd() - .5) * 280, z = (rnd() - .5) * 280, u = L.undergrowthAt(x, z); if (u > .8 && L.heightAt(x, z) > .5) spots.push([x, z]); if (spots.length > 11) break; }
    L.thickets.slice(0, 6).forEach(t => spots.push([t.x - 3, t.z - 3])); L.logs.slice(0, 8).forEach(t => spots.push([t.x - 2, t.z - 2])); T.spots = spots; return { n: spots.length, bones: r.names?.length, keys: Object.keys(p.view) };
  }); console.log(JSON.stringify(info));
  const res = await page.evaluate(FPS => {
    const { W, layout: L, input, game } = T, p = game.state.player, h = W.human, r = h.rig, out = []; T.trace = [];
    T.spots.forEach(([x, z], si) => { for (const mode of ['walk', 'run', 'crouch', 'zig']) {
      Object.assign(p, { x, z, vx: 0, vz: 0 }); const yaw = si * 1.7 % 6.28; input.setLook(yaw, -.1); let worst = {}, flips = 0, last = 0, lastHip = null;
      for (let i = 0; i < 2.6 * FPS; i++) { T.cmd = { moveX: mode === 'zig' ? Math.sin(i / FPS * 3) : 0, moveZ: mode === 'zig' ? Math.cos(i / FPS * 2) : 1, run: mode === 'run', crouch: false }; if (mode === 'crouch') p.crouched = true; else p.crouched = false; T.step(1 / FPS); if (i < 10) continue;
        const g = L.heightAt(p.x, p.z), hip = r.p('Hips', [0, 0, 0]), head = r.p('Head', [0, 0, 0]), lf = r.p('LeftFoot', [0, 0, 0]), rf = r.p('RightFoot', [0, 0, 0]), m = h.motion, k = m.k;
        const v = { lift: h.object.position.y - g, hipLow: (k < .1 ? .95 : .62) - hip[1], headOff: Math.hypot(head[0], head[2]), split: Math.abs(lf[1] - rf[1]), wide: Math.hypot(lf[0] - rf[0], lf[2] - rf[2]), need: -(m.need || 0), drop: -m.drop, nan: hip.concat(head).some(Number.isNaN) ? 1 : 0, hipJerk: lastHip ? Math.abs(hip[1] - lastHip) * FPS : 0, twist: Math.abs(m.dir) }; lastHip = hip[1];
        for (const q in v) if (!(worst[q] >= v[q])) worst[q] = +v[q].toFixed(3); }
      out.push({ si, mode, ...worst }); } }); return out; }, +(process.env.FPS || 30));
  for (const k of ['lift', 'hipLow', 'headOff', 'split', 'wide', 'need', 'drop', 'hipJerk', 'nan']) { const s = [...res].sort((a, b) => b[k] - a[k]).slice(0, 3); console.log(k, s.map(o => `${o.si}/${o.mode}:${o[k]}`).join('  ')); }
};
