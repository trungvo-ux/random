import { gauss, clamp, range } from './util.js';
const D = Math.PI / 180;
// Numbers from RESEARCH section 6. react: unaware, ready: already looking there, err: first aim error, tau: how fast it settles, track: tremble once settled, forget: how often the counter-strafe is forgotten.
export const LEVELS = {
  easy: { react: .65, sd: .15, ready: .45, err: 7 * D, tau: .45, track: 1.6 * D, turn: 220 * D, omega: 12, head: .05, recoil: .30, hear: .6, forget: .6, lag: .15, misses: .7, maxOnHuman: 2, dodge: .1, crossfire: .5, callout: 1.5, nade: .45, fake: 0, spam: 0 },
  normal: { react: .45, sd: .10, ready: .32, err: 4.5 * D, tau: .32, track: 1.0 * D, turn: 360 * D, omega: 14, head: .20, recoil: .55, hear: .8, forget: .3, lag: .12, misses: .4, maxOnHuman: 2, dodge: .3, crossfire: .75, callout: 1.2, nade: .7, fake: 0, spam: 0 },
  hard: { react: .33, sd: .07, ready: .24, err: 3 * D, tau: .24, track: .6 * D, turn: 540 * D, omega: 16, head: .45, recoil: .75, hear: 1, forget: .12, lag: .1, misses: 0, maxOnHuman: 9, dodge: .5, crossfire: .9, callout: 1, nade: .85, fake: .2, spam: .35 },
  expert: { react: .26, sd: .05, ready: .20, err: 2 * D, tau: .18, track: .4 * D, turn: 720 * D, omega: 18, head: .65, recoil: .88, hear: 1, forget: .05, lag: .08, misses: 0, maxOnHuman: 9, dodge: .7, crossfire: 1, callout: .8, nade: .95, fake: .2, spam: .6 },
};
/** Nobody is exactly the difficulty: each bot is a little quicker, braver or steadier than the next. */
export const persona = (rnd, lvl) => ({ quick: clamp(1 + gauss(rnd) * .1, .82, 1.22), steady: clamp(1 + gauss(rnd) * .16, .7, 1.4), brave: rnd(), patient: rnd(), chatty: range(rnd, .4, 1), sniper: rnd(), util: clamp(lvl.nade + (rnd() - .5) * .3, 0, 1), side: rnd() < .5 ? -1 : 1 });
/** Seconds from seeing to acting: never under a fifth of a second. */
export const reaction = (rnd, lvl, p, ready) => { const base = lvl.react + (lvl.ready - lvl.react) * ready; return Math.max(.2, (base + gauss(rnd) * lvl.sd) * p.quick); };
