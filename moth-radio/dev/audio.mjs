// node tools/shot.mjs moth-radio/dev/audio.html --steps moth-radio/dev/audio.mjs --out moth-radio-audio
// Renders every station offline and fails if one is silent, clipped, too quiet, or indistinguishable from another.
export default async ({ page }) => {
  await page.waitForFunction(() => window.ready); const ids = await page.evaluate(() => window.ids), R = []; let bad = 0; const no = m => { bad++; console.log('  FAIL', m); };
  for (const id of ids) { const r = await page.evaluate(i => window.bench(i, 11, 2), id); R.push(r); console.log(id.padEnd(9), 'peak', r.peak.toFixed(2), 'rms', r.rms.toFixed(3), 'silent', r.silent.toFixed(2), 'centroid', r.centroid.toFixed(0).padStart(5), 'onsets/s', r.onsets.toFixed(1), 'render', (r.ms / 110).toFixed(1) + '% of realtime');
    if (r.peak > .99) no('clips'); if (r.rms < .06 || r.rms > .24) no('level'); if (r.silent > .1) no('silence'); if (Math.abs(r.dc) > .01) no('dc'); }
  let min = 9; for (const a of R) for (const b of R) { if (a.id >= b.id) continue; const d = Math.hypot(...a.bands.map((x, i) => x - b.bands[i])) + Math.abs(Math.log(a.onsets / b.onsets)) * .4 + Math.abs(Math.log(a.centroid / b.centroid)) * .3; if (d < .22) no(`${a.id} sounds like ${b.id} (${d.toFixed(2)})`); if (d < min) min = d; } console.log('closest pair distance', min.toFixed(2)); if (bad) throw new Error(bad + ' audio checks failed');
};
