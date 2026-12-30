const sets = {
  walk: () => Array.from({ length: 8 }, (_, i) => ({ state: 'walk', speed: 1.2, sec: 2 + i * .11, name: 'walk ' + i })),
  stalk: () => Array.from({ length: 8 }, (_, i) => ({ state: 'stalk', speed: .55, sec: 3 + i * .17, name: 'stalk ' + i })),
  trot: () => Array.from({ length: 8 }, (_, i) => ({ state: 'investigate', speed: 3, sec: 2 + i * .065, name: 'trot ' + i })),
  gallop: () => Array.from({ length: 12 }, (_, i) => ({ state: 'chase', speed: 8.5, sec: 2 + i * .032, name: 'gallop ' + i })),
  still: () => [{ state: 'rest', sec: 4, name: 'rest' }, { state: 'rest', sec: 4.6, cam: [2.2, 1.2, 2.4], name: 'rest' }, { state: 'eat', sec: 3, name: 'eat' }, { state: 'eat', sec: 3.4, cam: [2.2, 1, 2.4], name: 'eat' }, { state: 'alert', sec: 2, look: [3, 1.6, 2], cam: [2.2, 1, 2.4], name: 'look' }, { state: 'swim', sec: 2, name: 'swim' }, { state: 'walk', speed: .9, turn: .9, sec: 2.4, cam: [.6, 3.4, .1], name: 'turn top' }, { state: 'walk', speed: 1.1, sec: 2.2, cam: [0, .8, 3.4], name: 'front' }],
  strike: () => Array.from({ length: 8 }, (_, i) => ({ state: 'chase', speed: 0, sec: .06 + i * .075, strike: [0, 0, 2.4], cam: [3.6, .8, .9], at: [0, .5, .7], fov: 40, name: 'strike ' + (.06 + i * .075).toFixed(2) })),
};
export default async ({ page, shot }) => { await page.waitForFunction('window.ready', null, { timeout: 90000 }); 
  for (const k of (process.env.SETS || 'walk,stalk,trot,gallop,still,strike').split(',')) { await page.evaluate(([l]) => sheet(l, 4, 350, 230), [sets[k]()]); await shot(k); } };
