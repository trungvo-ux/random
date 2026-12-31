// Where each item sits in view and how each hand meets it. Metres and degrees. View space: +X the player's left, +Y up, +Z ahead. Gun space: see dev/guns/NODES.md.
// A hold gives two directions in the space of the thing held: f = from wrist to knuckles, n = out of the palm; `at` is the point the palm settles on.
// dev/hands/solve.html slides the palm until it touches, closes the fingers round the real mesh and writes grips.js.
const pistolR = { f: [-.62, -.25, .74], n: [.74, 0, .67], at: [.004, .006, -.024], reach: .060, back: 0, thumb: [.022, .034, .040], index: 'trigger' };
const pistolL = { f: [-.28, -.42, .87], n: [-.94, -.04, -.32], at: [.032, -.018, .016], fix: [16, 55, 0, 2, 4], curl: [1.1, 1.0, .8], hand: true };
const rifleR = { f: [-.24, -.24, .94], n: [.95, .04, .25], at: [-.004, .0, -.014], back: .5, thumb: [.020, .030, .018], index: 'trigger' };
const guard = (y, o = {}) => ({ f: [-.50, .06, .86], n: [.10, .98, .0], at: [0, y, 0], node: 'gripL', thumb: [.034, .014, .035], ...o });
const magL = (y = -.09, z = 0, o = {}) => ({ f: [-.10, .20, .97], n: [-.98, .0, -.10], at: [.012, y, z], node: 'mag', thumb: [-.004, y + .045, z - .024], ...o });
export const HOLDS = {
  wren: { pos: [-.078, -.104, .335], rot: [1.5, 1.2, 0], R: pistolR, L: pistolL, mag: magL(-.05, 0) },
  magpie: { pos: [-.078, -.104, .335], rot: [1.5, 1.2, 0], R: pistolR, L: pistolL, mag: magL(-.05, 0) },
  anvil: { pos: [-.080, -.110, .345], rot: [1.5, 1.2, 0], R: pistolR, L: pistolL, mag: magL(-.05, 0) },
  hornet: { pos: [-.088, -.120, .285], rot: [2, 1.0, 0], R: { ...rifleR }, L: guard(-.004, { f: [-.62, .10, .78], n: [-.34, .94, .0], at: [-.030, -.004, 0], thumb: [.024, .012, .060] }), mag: magL(-.085) },
  swift: { pos: [-.090, -.118, .270], rot: [2, 1.0, 0], R: rifleR, L: guard(-.004, { f: [-.62, .10, .78], n: [-.34, .94, .0], at: [-.030, -.004, 0], thumb: [.024, .012, .060] }), mag: magL(-.095) },
  marten: { pos: [-.092, -.124, .262], rot: [2, 1.2, 0], R: rifleR, L: guard(-.004), mag: magL(-.10, .022) },
  heron: { pos: [-.092, -.126, .262], rot: [2, 1.2, 0], R: rifleR, L: guard(-.004), mag: magL(-.10, .012) },
  longcase: { pos: [-.096, -.142, .262], rot: [1.6, 1.0, 0], R: rifleR, L: guard(-.004), mag: magL(-.05) },
  bellows: { pos: [-.092, -.120, .265], rot: [2, 1.2, 0], R: rifleR, L: guard(-.004), mag: null },
  knife: { pos: [-.120, -.118, .300], rot: [16, 24, -18], R: { f: [-.16, -.66, .74], n: [.98, -.10, .12], at: [-.004, 0, -.012], thumb: [.010, .014, .034] }, L: null },
  he: { pos: [-.095, -.085, .315], rot: [-6, 6, -8], R: { f: [.12, .42, .90], n: [.86, -.10, -.10], at: [-.004, 0, 0], thumb: [.014, .030, .024] }, L: null },
  flash: { pos: [-.095, -.090, .315], rot: [-6, 6, -8], R: { f: [.12, .38, .92], n: [.86, -.10, -.10], at: [-.004, 0, 0], thumb: [.012, .030, .022] }, L: null },
  smoke: { pos: [-.095, -.090, .315], rot: [-6, 6, -8], R: { f: [.12, .38, .92], n: [.86, -.10, -.10], at: [-.004, 0, 0], thumb: [.012, .030, .022] }, L: null },
  fire: { pos: [-.100, -.105, .330], rot: [-4, 4, -8], R: { f: [.12, .25, .96], n: [.90, -.05, -.10], at: [-.004, 0, 0], thumb: [.012, .034, .026] }, L: null },
  bomb: { pos: [0, -.185, .42], rot: [0, 14, 0], R: { f: [.20, -.10, .97], n: [.96, .10, -.10], at: [-.006, -.01, -.01], thumb: [.04, .045, .03], node: 'gripR' }, L: { f: [-.20, -.10, .97], n: [-.96, .10, -.10], at: [.006, -.01, -.01], thumb: [-.04, .045, .03], node: 'gripL' } },
  kit: { pos: [-.07, -.10, .36], rot: [14, -10, 0], R: { f: [-.10, -.10, .97], n: [.90, -.25, .10], at: [-.006, 0, 0], thumb: [.012, .018, .04] }, L: null }
};
// loose poses: thumb [swing, lift, roll, bend, bend], then index, middle, ring, little: [knuckle, middle, tip, spread]
export const POSES = {
  relax: [-8, -12, 0, 14, 14, 22, 30, 16, 2, 28, 36, 20, 0, 33, 40, 22, 0, 38, 42, 22, -3],
  open: [4, 4, 0, 6, 6, 4, 10, 6, 5, 4, 10, 6, 0, 6, 12, 8, -4, 8, 14, 10, -9],
  pinch: [-1, -54, -40, 5, 5, 52, 44, 18, -2, 58, 46, 20, 0, 66, 56, 28, 0, 70, 60, 30, 0],
  grab: [-22, -47, -8, 5, 5, 46, 40, 16, -1, 48, 42, 18, 0, 52, 46, 22, 0, 56, 50, 26, 0],
  wide: [-28, -49, -9, 5, 5, 40, 36, 14, 0, 42, 38, 16, 0, 48, 42, 20, 0, 52, 46, 24, 0],
  hook: [-20, -22, 0, 18, 20, 34, 62, 34, 0, 36, 64, 34, 0, 40, 64, 34, 0, 44, 62, 34, -2],
  claw: [-24, -30, 0, 22, 24, 48, 66, 38, 0, 50, 68, 38, 0, 54, 68, 38, 0, 58, 66, 38, -2],
  fist: [-10, -40, 0, 38, 40, 70, 88, 48, 0, 74, 90, 48, 0, 76, 90, 48, 0, 78, 88, 46, 0],
  point: [-10, -36, 0, 36, 34, 18, 16, 8, 0, 66, 84, 44, 0, 72, 86, 46, 0, 74, 86, 46, 0]
};
// pinches, from dev/hands/poses.html: middle of the pinch and the direction thumb -> fingers, as (along the hand, towards the thumb, out of the palm)
export const PINCH = { pinch: { ref: [.108, .017, .077], gap: [.897, -.441, .027] }, grab: { ref: [.115, .023, .077], gap: [.77, -.634, .074] }, wide: { ref: [.122, .025, .077], gap: [.822, -.568, .042] } };
