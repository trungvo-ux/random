// Everything you can hold, buy or throw. Pure data plus four tiny helpers. Units: metres, seconds, degrees, milliradians, dollars.
// Patterns are cumulative [yaw right+, pitch up+] in degrees: where bullet i goes relative to the view.
const MARTEN = [[0,0],[0,.5],[-.1,1.4],[-.2,2.7],[-.1,4.2],[-.4,5.7],[-.8,7.1],[-1.1,8.2],[-.7,9.1],[.2,9.6],
  [1.2,9.9],[1.9,10],[2.3,10.3],[2.9,10.5],[3.2,10.6],[2.3,10.5],[1,10.6],[-.3,10.8],[-1.3,10.9],[-2,10.8],
  [-1.8,11],[-2.4,10.9],[-3.1,10.8],[-3.6,10.6],[-3.8,10.7],[-3,10.9],[-1.9,11],[-.7,11],[.6,10.9],[1.6,10.7]];
const HERON = [[0,0],[0,.4],[.1,1.1],[-.1,2.1],[-.3,3.3],[-.3,4.5],[.1,5.6],[.6,6.5],[.9,7.2],[.5,7.7],
  [-.3,8],[-1.1,8.2],[-1.8,8.4],[-2.4,8.5],[-2.8,8.5],[-2.2,8.6],[-1.2,8.7],[0,8.8],[1.1,8.9],[1.9,8.9],
  [2.6,8.8],[3.1,8.8],[3.4,8.7],[3.2,8.9],[2.5,9],[1.7,9],[.9,8.9],[.2,9],[-.5,8.9],[-1,8.9]];
const HORNET = HERON.map(([y, p]) => [-y * .75, p * .75]), SWIFT = HERON.map(([y, p]) => [y * .65, p * .65]);

// inaccuracy (mrad): crouch, stand, move = added at full run, jump, land, pen = added per shot, recC/recS = seconds for 90% of it to go
const gun = (id, name, slot, price, side, o) => ({ id, name, slot, price, side, kind: 'gun', auto: false, pellets: 1, spread: 0, power: 1, pattern: null, jitter: .08, kick: .6, reward: 300, tag: .5, scopes: 0, silent: false, tracer: 3, ...o, interval: 60 / o.rpm });
export const ITEMS = {
  wren: gun('wren', 'Wren', 'secondary', 200, 'atk', { cls: 'pistol', dmg: 30, ap: .47, rm: .85, rpm: 400, mag: 20, res: 120, reload: 2.2, draw: 1, speed: 6.10, power: .5, tag: .65, tracer: 1, crouch: 4.2, stand: 5.6, move: 12, jump: 90, land: 20, pen: 14, recC: .27, recS: .33 }),
  magpie: gun('magpie', 'Magpie', 'secondary', 200, 'def', { cls: 'pistol', silent: true, dmg: 35, ap: .505, rm: .91, rpm: 352, mag: 12, res: 24, reload: 2.2, draw: 1, speed: 6.10, power: .5, tag: .65, tracer: 1, crouch: 3.7, stand: 4.9, move: 14, jump: 100, land: 20, pen: 13, recC: .29, recS: .35 }),
  anvil: gun('anvil', 'Anvil', 'secondary', 700, 'both', { cls: 'pistol', dmg: 53, ap: .93, rm: .85, rpm: 267, mag: 7, res: 35, reload: 2.2, draw: 1, speed: 5.84, power: .75, kick: 3, tag: .55, tracer: 1, crouch: 3.2, stand: 4.2, move: 48, jump: 250, land: 45, pen: 55, recC: .45, recS: .65 }),
  hornet: gun('hornet', 'Hornet', 'primary', 1050, 'atk', { cls: 'smg', auto: true, dmg: 29, ap: .575, rm: .80, rpm: 800, mag: 30, res: 100, reload: 2.6, draw: 1, speed: 6.10, power: .5, tag: .65, reward: 600, pattern: HORNET, jitter: .15, crouch: 9, stand: 11, move: 16, jump: 60, land: 15, pen: 3.5, recC: .25, recS: .32 }),
  swift: gun('swift', 'Swift', 'primary', 1250, 'def', { cls: 'smg', auto: true, dmg: 26, ap: .60, rm: .87, rpm: 857, mag: 30, res: 120, reload: 2.1, draw: 1, speed: 6.10, power: .5, tag: .65, reward: 600, pattern: SWIFT, jitter: .15, crouch: 7, stand: 9, move: 18, jump: 70, land: 15, pen: 3.2, recC: .22, recS: .28 }),
  bellows: gun('bellows', 'Bellows', 'primary', 1050, 'both', { cls: 'shotgun', dmg: 26, ap: .50, rm: .70, rpm: 68, mag: 8, res: 32, reload: .5, shells: true, draw: 1, speed: 5.59, power: .4, kick: 2.6, reward: 900, tag: .5, pellets: 9, spread: 40, tracer: 1, crouch: 7, stand: 7, move: 36, jump: 90, land: 20, pen: 10, recC: .33, recS: .46 }),
  marten: gun('marten', 'Marten', 'primary', 2700, 'atk', { cls: 'rifle', auto: true, dmg: 36, ap: .775, rm: .98, rpm: 600, mag: 30, res: 90, reload: 2.5, draw: 1, speed: 5.46, pattern: MARTEN, crouch: 4.8, stand: 6.4, move: 175, jump: 380, land: 60, pen: 7.8, recC: .31, recS: .37 }),
  heron: gun('heron', 'Heron', 'primary', 2900, 'def', { cls: 'rifle', auto: true, dmg: 33, ap: .70, rm: .97, rpm: 666, mag: 30, res: 90, reload: 3.1, draw: 1.1, speed: 5.72, pattern: HERON, crouch: 4.1, stand: 4.9, move: 138, jump: 340, land: 55, pen: 7.0, recC: .28, recS: .34 }),
  longcase: gun('longcase', 'Longcase', 'primary', 4750, 'both', { cls: 'sniper', dmg: 115, ap: .975, rm: .99, rpm: 41, mag: 5, res: 30, reload: 3.7, draw: 1.25, speed: 5.08, speedScoped: 2.54, power: 1.25, kick: 2.2, reward: 100, tracer: 1, scopes: 2, fov: [1, .44, .2], crouch: 45, stand: 60, crouchScoped: 1.6, standScoped: 2.2, move: 176, jump: 400, land: 60, pen: 50, recC: .25, recS: .35 }),
  knife: { id: 'knife', name: 'Knife', slot: 'knife', kind: 'knife', price: 0, side: 'both', speed: 6.35, draw: .8, reward: 1500, ap: .85, tag: .65,
    light: { dmg: 40, back: 90, reach: 1.2, cd: .4 }, heavy: { dmg: 65, back: 180, reach: .8, cd: 1 } },
  he: { id: 'he', name: 'Frag', slot: 'nade', kind: 'nade', price: 300, side: 'both', max: 1, speed: 6.22, draw: .6, reward: 300, fuse: 1.6 },
  flash: { id: 'flash', name: 'Flash', slot: 'nade', kind: 'nade', price: 200, side: 'both', max: 2, speed: 6.22, draw: .6, reward: 300, fuse: 1.6 },
  smoke: { id: 'smoke', name: 'Smoke', slot: 'nade', kind: 'nade', price: 300, side: 'both', max: 1, speed: 6.22, draw: .6, reward: 300 },
  fire: { id: 'fire', name: 'Firebomb', slot: 'nade', kind: 'nade', price: 400, priceDef: 500, side: 'both', max: 1, speed: 6.22, draw: .6, reward: 300, fuse: 2 },
  bomb: { id: 'bomb', name: 'Bomb', slot: 'bomb', kind: 'bomb', price: 0, side: 'atk', speed: 6.35, draw: .6, reward: 0 },
  armour: { id: 'armour', name: 'Vest', slot: 'gear', kind: 'gear', price: 650, side: 'both' },
  helmet: { id: 'helmet', name: 'Vest + helmet', slot: 'gear', kind: 'gear', price: 1000, upgrade: 350, side: 'both' },
  kit: { id: 'kit', name: 'Defuse kit', slot: 'gear', kind: 'gear', price: 400, side: 'def' },
};
export const NADES = ['he', 'flash', 'smoke', 'fire'], NADE_MAX = 4;
export const HIT = { head: 4, chest: 1, stomach: 1.25, leg: .75 };
/** Buy menu order: numbered like the classic (1 pistols, 2 heavy, 3 SMGs, 4 rifles, 5 gear, 6 grenades). */
export const MENU = [{ key: 1, name: 'Pistols', items: ['wren', 'magpie', 'anvil'] }, { key: 2, name: 'Heavy', items: ['bellows'] }, { key: 3, name: 'SMGs', items: ['hornet', 'swift'] },
  { key: 4, name: 'Rifles', items: ['marten', 'heron', 'longcase'] }, { key: 5, name: 'Gear', items: ['armour', 'helmet', 'kit'] }, { key: 6, name: 'Grenades', items: ['flash', 'smoke', 'he', 'fire'] }];
export const forSide = (id, side) => ITEMS[id].side === 'both' || ITEMS[id].side === side;
export function priceOf(id, side, p) {
  const it = ITEMS[id]; if (!it) return Infinity;
  if (id === 'helmet' && p && p.armour >= 100 && !p.helmet) return it.upgrade;
  return side === 'def' && it.priceDef ? it.priceDef : it.price;
}
/** Pattern offset for a fractional recoil index -> [yaw right+, pitch up+] degrees. */
export function patternAt(it, idx) {
  const p = it.pattern; if (!p) return [0, 0];
  const i = Math.max(0, Math.min(p.length - 1, idx)), a = Math.floor(i), b = Math.min(p.length - 1, a + 1), f = i - a;
  return [p[a][0] + (p[b][0] - p[a][0]) * f, p[a][1] + (p[b][1] - p[a][1]) * f];
}
/** Raw bullet damage before armour. */
export const damageAt = (it, dist, part) => it.dmg * Math.pow(it.rm, dist / 12.7) * HIT[part];
/** RESEARCH 3: -> { hp, loss } for damage d on someone with this armour. */
export function armourSplit(d, ap, part, armour, helmet) {
  if (!(armour > 0) || part === 'leg' || (part === 'head' && !helmet)) return { hp: d, loss: 0 };
  let hp = d * ap, loss = (d - hp) * .5;
  if (loss > armour) { loss = armour; hp = d - armour * 2; }
  return { hp, loss };
}
