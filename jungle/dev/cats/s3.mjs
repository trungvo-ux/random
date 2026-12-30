const n = { fresh: false }; const sets = {
  stalk: [{ state: 'stalk', speed: .55, sec: 3, name: 'stalk' }, { ...n, state: 'stalk', speed: .55, sec: .5 }, { ...n, state: 'stalk', speed: .55, sec: .4, cam: [2.2, .8, 2.4] }, { ...n, state: 'stalk', speed: .55, sec: .5, cam: [.5, .6, 3] }],
  walk: [{ state: 'walk', speed: 1.2, sec: 2 }, { ...n, state: 'walk', speed: 1.2, sec: .25 }, { ...n, state: 'walk', speed: 1.2, sec: .25, cam: [2.2, .8, 2.4] }, { ...n, state: 'walk', speed: 1.2, sec: .25, cam: [2.2, .8, -2.4] }],
  gallop: [{ state: 'chase', speed: 8, sec: 2 }, { ...n, state: 'chase', speed: 8, sec: .1 }, { ...n, state: 'chase', speed: 8, sec: .1, cam: [2.2, .8, 2.4] }, { ...n, state: 'chase', speed: 8, sec: .1, cam: [2.2, .8, 2.4] }],
  rest: [{ state: 'rest', sec: 5 }, { ...n, state: 'rest', sec: .5, cam: [2.2, 1.1, 2.4] }, { state: 'eat', sec: 3 }, { ...n, state: 'eat', sec: .6, cam: [2.2, .8, 2.4] }],
  strike: [.12, .24, .36, .48].map(t => ({ state: 'chase', speed: 0, sec: t, strike: [0, 0, 2.2], cam: [3, .7, 1.4], at: [0, .5, .7], fov: 40, name: 'strike ' + t })),
  far: [6, 12, 20, 30].map(d => ({ state: 'walk', speed: 1.2, sec: .5, cam: [d * .8, 1.4, d * .6], fov: 30, name: d + ' m' })),
  head: [{ state: 'alert', sec: .6, cam: [1.1, .78, 1.7], at: [0, .72, .74], fov: 18 }, { state: 'chase', speed: 7, sec: 1.2, cam: [.9, .66, 1.9], at: [0, .6, .74], fov: 20 }, { state: 'chase', speed: 0, sec: .33, strike: [0, 0, 1.5], cam: [1.2, .7, 2.6], at: [0, .7, 1.4], fov: 22 }, { s: 'panther', state: 'stalk', speed: .4, sec: 1.4, cam: [.8, .62, 1.9], at: [0, .52, .7], fov: 20 }],
};
export default async ({ page, shot }) => { await page.waitForFunction('window.ready', null, { timeout: 90000 }); 
  for (const k of process.env.SETS.split(',')) { await page.evaluate(([l]) => sheet(l, 2, 700, 440), [sets[k]]); await shot(k); } };
