// Five yarns. Each brings its own colourway for the top layer and the one underneath, and its own way of behaving.
// r: thickness in stitch widths. ks/kh/damp: cloth stiffness, pull home, damping. grav/drag/crimp/stretch: loose yarn. speed: how fast it rips. slip: how long it runs on after you let go.
const hex = h => [1, 3, 5].map(i => (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2);
const way = s => s.split(' ').map(hex); // ground, lettering, three accents, three darning wools
export const YARNS = [
  { id: 'wool', name: 'Wool', r: .275, ks: 4200, kh: 70, damp: 7, grav: 1500, drag: 1.6, crimp: 1, stretch: 1, speed: 1, slip: 0, tick: 1, wall: '#ffb3cf',
    front: way('#e5381b #ffd0e0 #2436b8 #ffb114 #6d0f33 #12b5a2 #ffe14a #ffffff'), under: way('#1f2fa3 #ffb71f #ff6fa5 #14b3a0 #f3f0ff #e5381b #b8f04a #ffffff') },
  { id: 'silk', name: 'Silk', r: .235, ks: 2600, kh: 34, damp: 3.2, grav: 1900, drag: 1.8, crimp: .38, stretch: 1, speed: 1.6, slip: .9, tick: .5, wall: '#ffd83d',
    front: way('#00795f #ffc9e2 #ff5a36 #ffe066 #053a5c #ff4f9a #ffffff #ffb114'), under: way('#d3156b #ffe27a #ff8a3c #0a5f63 #ffd3ea #00a37f #ffffff #ffd83d') },
  { id: 'elastic', name: 'Elastic', r: .22, ks: 3000, kh: 90, damp: 1.5, grav: 900, drag: 1, crimp: .8, stretch: .22, speed: .9, slip: 0, tick: .8, wall: '#8edcff',
    front: way('#ffc400 #1c34c9 #ff4a7d #00907c #ff7a1a #ffffff #1c34c9 #ff4a7d'), under: way('#ff4379 #fff06b #1c34c9 #ffffff #0a8f86 #ffc400 #1c34c9 #8edcff') },
  { id: 'chenille', name: 'Chenille', r: .36, ks: 5200, kh: 46, damp: 11, grav: 2200, drag: 3, crimp: .3, stretch: 1, speed: .62, slip: 0, tick: .35, wall: '#ffa286',
    front: way('#8a0f45 #ffc04d #ff6d8f #0d7f86 #f6e1ff #20b59c #ffe14a #ffffff'), under: way('#0b6e74 #ffb3cf #ffc04d #c5164f #d5f2df #ff6d3a #ffe14a #ffffff') },
  { id: 'tinsel', name: 'Tinsel', r: .2, ks: 4800, kh: 80, damp: 4, grav: 800, drag: 3.4, crimp: .6, stretch: 1, speed: .9, slip: 0, tick: 1.3, wall: '#7fe3bd',
    front: way('#b9c8dc #e00f5a #0f6fd0 #ffb114 #0b7a55 #ff4a7d #ffe14a #0f6fd0'), under: way('#e39a12 #b3093f #0b7a55 #f4f6ff #d1127a #0f6fd0 #ffffff #ff4a7d') },
];
export const PALETTE = new Float32Array(YARNS.flatMap(y => [...y.front, ...y.under]).flat());
/** Colour of a point of yarn: which yarn, which layer, which strand. */
export const paint = (yarn, layer, i) => (yarn * 2 + layer) * 8 + i;
