export const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, wrap = a => { a %= TAU; return a > Math.PI ? a - TAU : a < -Math.PI ? a + TAU : a; }, hyp = Math.hypot;
export const d2 = (a, b) => hyp(a.x - b.x, a.z - b.z), d3 = (a, b) => hyp(a.x - b.x, (a.y - b.y) * 1.5, a.z - b.z), yawTo = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const gauss = rnd => Math.sqrt(-2 * Math.log(1 - rnd() * .999999)) * Math.cos(TAU * rnd()), pick = (rnd, a) => a[Math.floor(rnd() * a.length)], range = (rnd, a, b) => a + (b - a) * rnd();
export const weighted = (rnd, list) => { let s = 0; for (const [, w] of list) s += w; let r = rnd() * s; for (const [v, w] of list) if ((r -= w) <= 0) return v; return list[list.length - 1][0]; };
/** Eye position of a player, whichever way eyeY is stored (height above the feet). */
export const eyeH = P => P.eyeY ?? 1.63 - .46 * (P.crouch || 0);
export const CLASS = { wren: 'pistol', magpie: 'pistol', anvil: 'heavy', hornet: 'smg', swift: 'smg', marten: 'rifle', heron: 'rifle', longcase: 'sniper', bellows: 'shotgun', knife: 'knife' };
