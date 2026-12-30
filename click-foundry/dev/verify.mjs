// In a real browser: render every material and mould through OfflineAudioContext, from the code people take home, and compare.
export default async ({ page }) => {
  const out = await page.evaluate(async () => {
    const { MATERIAL_IDS, MOULD_IDS, sane, derive } = await import('/click-foundry/js/materials.js'), { takeHome } = await import('/click-foundry/js/export.js'), { measure, mixdown } = await import('/click-foundry/js/synth.js'), { rehearse } = await import('/click-foundry/js/physics.js');
    const rows = [], bad = []; const off = async f => { const c = new OfflineAudioContext(1, 44100 * 1.5, 44100); f(c); return (await c.startRendering()).getChannelData(0); };
    for (const m of MOULD_IDS) { const row = {}; for (const a of MATERIAL_IDS) { const t = takeHome(sane({ a, mould: m })), mod = await import(URL.createObjectURL(new Blob([t.js], { type: 'text/javascript' })));
      const [dn, up, slap] = [await off(c => mod.click(c)), await off(c => mod.click(c, { up: true })), await off(c => mod.click(c, { force: 2 }))].map(x => measure(x, 44100));
      const d = derive(sane({ a, mould: m })), app = measure(mixdown(d, rehearse(d, .3).down, 44100), 44100); if (Math.abs(app.centroid / dn.centroid - 1) > .03 || Math.abs(app.peak - dn.peak) > .02) bad.push([a, m, 'export differs', app.centroid | 0, dn.centroid | 0]);
      for (const [n, q] of [['down', dn], ['up', up], ['slap', slap]]) if (q.bad || q.peak < .05 || q.peak > .951) bad.push([a, m, n, q.peak]);
      if (!CSS.supports('transition', t.css.match(/transition: (.*);/)[1])) bad.push([a, m, 'css']); row[a] = [dn, up]; }
      let min = 9, who = ''; const K = Object.keys(row), dist = (p, q) => { const n = v => { const s = Math.sqrt(v.reduce((x, y) => x + y * y, 0)); return v.map(x => x / s); }, A = n(p.bands), B = n(q.bands); return 1 - A.reduce((s, x, i) => s + x * B[i], 0) + Math.abs(Math.log2(p.t30 / q.t30)) * .5; };
      for (let i = 0; i < K.length; i++) for (let j = 0; j < i; j++) { const v = dist(row[K[i]][0], row[K[j]][0]); if (v < min) { min = v; who = K[i] + '/' + K[j]; } }
      rows.push(`${m}: closest pair ${who} ${min.toFixed(2)} | ` + K.map(k => `${k} ${row[k][0].centroid | 0}/${(row[k][0].t30 * 1000) | 0}ms`).join(', ')); }
    return { rows, bad };
  });
  console.log(out.rows.join('\n')); console.log('problems:', JSON.stringify(out.bad));
};
