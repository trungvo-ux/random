// Canvas two. Above: too many lemons. Below: exactly as many women, in a very cold bay.
import { Guide } from './painter.js';
import { el, ALL } from './goose.js';
const PI = Math.PI;
// One list serves both pictures: every lemon sits where a bathing cap is. The twelfth got ahead.
export const TWELVE = [[250, 960, 47], [420, 905, 46], [600, 950, 47], [335, 780, 42], [520, 745, 41], [705, 800, 42], [445, 640, 36], [620, 610, 35], [560, 500, 30], [705, 485, 29], [668, 390, 25], [872, 262, 22]];
const WAVES = [[1010, 26], [860, 24], [700, 20], [560, 16], [440, 12], [345, 9]];

export function upper(over = false) {
  const g = new Guide(33), r = g.r, F = (x, y, a, l, w, c, o) => g.mark(x, y, a, l, w, c, o), t = g.t;
  // the wall
  g.shape(ALL, g.lin(0, 0, 1000, 300, [0, '#8c2f3f'], [.5, '#c2473f'], [1, '#e8805a']), { dir: (x, y) => .8 + .4 * Math.sin(x / 150), det: .15 });
  g.shape('M-20 205C160 176 320 226 520 196C720 168 860 204 1020 180V248H-20Z', 'rgba(96,30,52,.6)', { blur: 12 }); // a stain, or a coast
  // the cloth, which will not lie flat
  g.shape('M-20 238C240 226 700 242 1020 224V1220H-20Z', g.lin(0, 230, 240, 1100, [0, '#8fd2c4'], [.3, '#3fa3a6'], [.65, '#1f7690'], [1, '#17496f']), { dir: (x, y) => .12 * Math.sin(x / 120 + y / 90), det: .3 });
  for (const [y, a] of WAVES) { const w = k => `M-30 ${y + k}C130 ${y - a * 2 + k} 220 ${y + a + k} 370 ${y - a * .4 + k}S640 ${y + a * 1.6 + k} 780 ${y - a * .6 + k}S960 ${y + a + k} 1040 ${y - a + k}`; g.line(w(a * .9), '#14486a', a * 1.5, { alpha: .55, blur: 7 }); g.line(w(0), '#c8f0dc', a * .8, { alpha: .85, blur: 3 }); g.line(w(-a * .7), '#6cc3b8', a * 1.1, { alpha: .6, blur: 6 }); }
  g.line('M120 1080C180 900 160 700 250 520S330 330 320 250', '#d5f2dc', 9, { alpha: .5, blur: 5 }); g.line('M900 1080C840 900 900 720 850 560S840 380 900 240', '#12466a', 14, { alpha: .45, blur: 8 });
  // the hem: stripes, for no reason anyone recorded
  g.shape('M-20 1092C200 1074 420 1104 620 1086S900 1076 1020 1090V1220H-20Z', '#f4e6c8', { dir: 1.57, det: .8 });
  for (let i = 0; i < 13; i++) { const x = i * 80 - 10; g.shape(`M${x} 1088L${x + 40} 1090L${x + 38} 1220H${x + 2}Z`, i % 3 === 1 ? '#f08a3c' : '#d23c3c', { dir: 1.57, det: .9 }); } g.shape('M-20 1080C200 1062 420 1092 620 1074S900 1064 1020 1078V1096C900 1082 800 1090 620 1096S200 1080-20 1100Z', '#fffbe6', { dir: 0, det: .9 });
  // the jug. Very upright. Two blue bands.
  g.shape('M70 372C140 400 260 398 330 384C300 420 120 424 70 372Z', 'rgba(14,58,88,.7)', { blur: 9 });
  g.shape('M112 372C94 300 118 220 128 168C124 130 122 96 128 74H226C236 100 230 132 224 168C236 230 262 300 240 372C210 394 140 394 112 372Z', g.lin(105, 0, 250, 0, [0, '#fff8e4'], [.4, '#f4ead8'], [.75, '#b3bcc4'], [1, '#6f8ba1']), { dir: 1.57, det: .8 });
  g.shape('M126 74C110 52 100 62 92 52C120 36 220 38 232 74Z', '#fffdf2', { dir: .1, det: 1 }); g.shape(el(178, 76, 44, 9), '#5e6f87', { det: 1, dir: 0 });
  for (const y of [150, 262]) g.shape(`M${y === 150 ? 126 : 111} ${y}C150 ${y + 12} 210 ${y + 12} ${y === 150 ? 226 : 241} ${y}V${y + 36}C210 ${y + 50} 150 ${y + 50} ${y === 150 ? 122 : 107} ${y + 36}Z`, g.lin(110, 0, 240, 0, [0, '#3f83c4'], [1, '#1a3d74']), { dir: .05, det: 1 });
  g.shape('M228 112C300 104 312 210 236 254L232 232C282 200 276 132 228 134Z', '#c3cad0', { dir: 1.2, det: 1 });
  // a white dish, rather boat-like, with a hand's breadth of cloth to itself
  g.shape(el(150, 742, 132, 34), 'rgba(12,54,84,.7)', { blur: 9 }); g.shape(el(146, 716, 124, 40, -.05), g.lin(30, 0, 270, 0, [0, '#fffcec'], [.6, '#e4e6de'], [1, '#90a9b6']), { dir: 0, det: .8 }); g.shape(el(146, 710, 98, 27, -.05), g.lin(50, 0, 240, 0, [0, '#9db4bd'], [1, '#f7f1e0']), { dir: .1, det: .9 });
  // a knife, pointing out to sea
  g.shape('M806 1078L836 1078L870 866L858 860Z', g.lin(806, 0, 870, 0, [0, '#5a7d90'], [.5, '#f6fbf0'], [1, '#a9c4c8']), { dir: -1.35, det: 1 }); g.shape('M796 1168L838 1172L846 1070L804 1066Z', '#4b2730', { dir: 1.6, det: 1 });
  // napkin's corner of the table: a rubber cap, left out, still damp
  g.shape('M770 646C772 606 806 590 842 596C880 602 900 634 892 662C850 684 800 676 770 646Z', g.lin(770, 590, 890, 680, [0, '#ffe36b'], [.6, '#f2b52c'], [1, '#a9691d']), { dir: .3, det: 1 }); g.line('M772 650C750 730 800 760 850 730S900 700 890 664', '#e8a02a', 9); g.line('M772 640C800 668 850 676 894 652', '#fff2a8', 5); g.shape(el(838, 700, 56, 7), 'rgba(12,54,84,.6)', { blur: 5 });
  // lemons
  TWELVE.forEach(([x, y, s], i) => { lemon(g, x, y, s * 1.12, (i * 1.7) % 1.2 - .5, i); });
  t.save(); t.translate(258, 1062); t.rotate(-.02); t.fillStyle = '#fff6cf'; t.font = 'italic 600 36px "Shantell Sans", cursive'; t.fillText('Count them. W. Tarn 1908', 0, 0); t.restore();
  if (over) council(g); return g;
}
function lemon(g, x, y, s, a, i) {
  const c = Math.cos(a), n = Math.sin(a), P = (u, v) => `${(x + (u * c - v * n) * s).toFixed(1)} ${(y + (u * n + v * c) * s).toFixed(1)}`;
  g.shape(el(x + s * .35, y + s * .72, s * 1.15, s * .3), 'rgba(10,50,86,.75)', { blur: s * .12 });
  g.shape(`M${P(-1.12, .02)}C${P(-1, -.3)} ${P(-.7, -.82)} ${P(0, -.8)}C${P(.62, -.8)} ${P(.9, -.36)} ${P(1.02, -.16)}C${P(1.2, -.12)} ${P(1.24, .08)} ${P(1.04, .16)}C${P(.86, .5)} ${P(.55, .84)} ${P(0, .82)}C${P(-.6, .8)} ${P(-.98, .4)} ${P(-1.12, .02)}Z`,
    g.rad(x - s * .3, y - s * .35, s * .05, s * 1.35, [0, '#fff3a0'], [.3, '#ffd838'], [.65, '#f0a91e'], [1, i % 3 ? '#a8761f' : '#7f8a3a']), { dir: (px, py) => Math.atan2(py - y, px - x) + PI / 2, det: .95 });
  g.mark(x - s * .32, y - s * .42, a - .4, s * .55, s * .2, '#fffbe0', { h: 1 }); g.mark(x + s * .3, y + s * .55, a - .2, s * .8, s * .13, '#7fb0a0', { a: .6 });
}
// 1909: the Improvements Committee.
function council(g) {
  const r = g.r, t = g.t, [px, py] = TWELVE[11]; const gone = OVER.map(o => el(o.x, o.y, o.rx, o.ry)); g.marks = g.marks.filter(m => !OVER.some(o => ((m.x - o.x) / o.rx) ** 2 + ((m.y - o.y) / o.ry) ** 2 < 1)); t.save(); t.globalCompositeOperation = 'destination-out'; t.fill(gone[2]); t.restore();
  g.shape(gone[0], '#6fbdb4', { dir: 0, det: .4, blur: 3 }); g.shape(`M${px - 60} ${py + 44}H${px + 80}L${px + 40} ${py + 58}H${px - 30}Z`, 'rgba(14,60,90,.7)', { blur: 5 });
  g.shape(`M${px + 2} ${py - 62}C${px + 26} ${py - 60} ${px + 22} ${py - 26} ${px + 40} ${py - 4}C${px + 62} ${py + 30} ${px + 30} ${py + 54} ${px} ${py + 52}C${px - 36} ${py + 54} ${px - 58} ${py + 28} ${px - 38} ${py - 4}C${px - 20} ${py - 28} ${px - 24} ${py - 60} ${px + 2} ${py - 62}Z`, g.rad(px - 14, py + 4, 3, 74, [0, '#e4e27a'], [.5, '#8ea63a'], [1, '#4a5a22']), { dir: 1.2, det: .9 }); g.mark(px + 6, py - 72, -1.2, 28, 6, '#4a2a1c');
  g.shape(gone[1], '#23788f', { dir: 0, det: .3, blur: 3 }); g.shape('M744 664L816 572L916 606L900 690L812 716Z', g.lin(744, 580, 900, 710, [0, '#fffdf2'], [.6, '#dfe2d8'], [1, '#8ca6b0']), { dir: .5, det: .9 }); g.line('M816 574L836 650L812 714M836 650L902 640', '#92a9b2', 6, { blur: 1 }); for (let i = 0; i < 12; i++) g.mark(780 + r() * 100, 610 + r() * 80, .5, 40, 11, i % 3 ? '#fffdf4' : '#c3d0cf', { h: 1 });
  g.shape(gone[2], '#1c6484', { dir: 0, det: .3, blur: 2 }); g.shape('M246 1016H672L678 1074H240Z', g.lin(0, 1016, 0, 1074, [0, '#ffe08a'], [.5, '#c08a2c'], [1, '#76491a']), { dir: 0, det: 1 });
  t.save(); t.fillStyle = '#3b2210'; t.textAlign = 'center'; t.font = '700 26px "Caprasimo", Georgia, serif'; t.fillText('GIFT OF ALDERMAN CRUMB', 459, 1054); t.restore();
}
export const OVER = [{ id: 'pear', x: 872, y: 262, rx: 92, ry: 88 }, { id: 'napkin', x: 832, y: 645, rx: 104, ry: 86 }, { id: 'plaque', x: 459, y: 1046, rx: 236, ry: 48 }];

export function lower() {
  const g = new Guide(44), r = g.r, F = (x, y, a, l, w, c, o) => g.mark(x, y, a, l, w, c, o), t = g.t;
  g.shape(ALL, g.lin(0, 0, 300, 240, [0, '#7fc7d9'], [.5, '#f7d9b0'], [1, '#ffb08c']), { dir: (x, y) => -.15 + .2 * Math.sin(x / 200), det: .15 });
  for (const [x, y, w] of [[420, 60, 260], [700, 104, 340], [330, 128, 190], [900, 40, 200]]) { g.shape(`M${x - w / 2} ${y}C${x - w / 4} ${y - 40} ${x} ${y - 16} ${x + w * .15} ${y - 34}C${x + w * .35} ${y - 40} ${x + w * .45} ${y - 8} ${x + w / 2} ${y}C${x + w * .2} ${y + 16} ${x - w * .2} ${y + 14} ${x - w / 2} ${y}Z`, g.lin(0, y - 34, 0, y + 14, [0, '#fffbe8'], [1, '#f49a92']), { dir: .05, det: .4 }); }
  // the other side
  g.shape('M300 226C420 190 500 214 600 186C720 150 800 190 900 168C960 156 1000 176 1020 170V250H300Z', g.lin(300, 160, 1000, 250, [0, '#7f9bb5'], [.6, '#e78f86'], [1, '#d5605f']), { dir: .1, det: .5 }); g.shape('M786 232C860 222 940 226 1020 218V250H786Z', '#ffe2a8', { dir: 0, det: .8 }); for (const [x, c] of [[900, '#fffdf0'], [930, '#ffcf5a'], [962, '#fffdf0']]) { g.shape(`M${x - 11} 226V206H${x + 11}V226Z`, c, { dir: 1.57, det: 1 }); g.shape(`M${x - 15} 207L${x} 192L${x + 15} 207Z`, '#b8323c', { dir: 0, det: 1 }); }
  // the bay
  g.shape('M-20 240H1020V1220H-20Z', g.lin(0, 240, 200, 1100, [0, '#bfe6cf'], [.15, '#6ccabd'], [.45, '#1fa0a8'], [.8, '#12708f'], [1, '#2b8c8c']), { dir: (x, y) => .1 * Math.sin(x / 100 + y / 60), det: .35 });
  for (const [y, a] of WAVES) { const w = k => `M-30 ${y + k}C130 ${y - a * 2 + k} 220 ${y + a + k} 370 ${y - a * .4 + k}S640 ${y + a * 1.6 + k} 780 ${y - a * .6 + k}S960 ${y + a + k} 1040 ${y - a + k}`; g.line(w(a), '#0d5a7c', a * 1.6, { alpha: .6, blur: 6 }); g.line(w(0), '#e8fbe8', a * .5, { alpha: .8, blur: 2 }); g.line(w(-a * .8), '#6fd6c2', a, { alpha: .6, blur: 5 }); }
  for (let i = 0; i < 420; i++) { const k = r(), y = 250 + k * k * 800, z = .3 + (y - 250) / 800; F(r() * 1000, y, (r() - .5) * .25, 90 * z + 14, 15 * z + 3, ['#a8ecd4', '#0f6b8e', '#46bfb6', '#f7d9a8', '#1a8fa6', '#0d5478'][r() * 6 | 0], { a: .75, bend: (r() - .5) * .3 }); }
  for (let i = 0; i < 60; i++) { const y = 262 + r() * 300; F(890 + (r() - .5) * 170, y, 0, 24 + r() * 40, 6 + (y - 262) / 40, '#fff0b8', { h: 1, a: .9 }); }
  // headland and lighthouse, where the jug is
  g.shape('M-20 318C20 280 80 300 140 296C220 290 290 330 330 384C220 408 60 420-20 404Z', g.lin(0, 290, 0, 410, [0, '#8fbf5c'], [.4, '#4d8a56'], [.7, '#8a4a44'], [1, '#54303f']), { dir: (x, y) => .3 + x / 700, det: .6 }); g.clear('M-20 318C20 280 80 300 140 296C220 290 290 330 330 384C220 408 60 420-20 404Z');
  g.shape('M134 326L148 92H208L226 330Z', g.lin(134, 0, 226, 0, [0, '#c9d6dd'], [.5, '#fff6e6'], [1, '#ffe0b4']), { dir: 1.57, det: .9 }); g.shape('M144 150H212L215 188H141Z', '#d8383c', { dir: 0, det: 1 }); g.shape('M138 262H221L224 300H135Z', '#d8383c', { dir: 0, det: 1 }); g.shape('M150 92V62H206V92Z', '#ffd45e', { dir: 1.57, det: 1 }); g.shape('M140 64L178 32L216 64Z', '#8f2436', { dir: 0, det: 1 }); g.shape('M140 90H216V101H140Z', '#3a2440', { dir: 0, det: 1 });
  // the rescue boat, containing one (1) gentleman, asleep
  g.shape(el(150, 752, 140, 22), 'rgba(8,58,88,.7)', { blur: 8 }); g.clear(el(150, 700, 150, 76)); g.shape('M12 692C100 716 200 714 284 684C270 746 220 762 146 764C74 764 26 742 12 692Z', g.lin(0, 690, 0, 764, [0, '#fff7e0'], [.5, '#e4d2b8'], [1, '#6f6f8c']), { dir: .02, det: .9 }); g.shape('M12 692C100 716 200 714 284 684L282 698C200 728 90 730 14 706Z', '#d8383c', { dir: 0, det: 1 });
  g.shape('M70 704C76 660 112 648 150 660C190 668 214 690 212 704C160 716 110 714 70 704Z', '#33476e', { dir: .4, det: .9 }); g.shape(el(86, 652, 22, 21), '#f2a583', { dir: 1, det: 1 }); g.shape('M60 644C62 622 108 618 112 640L120 644L58 650Z', '#f4dc9a', { dir: 0, det: 1 }); g.line('M160 690L330 640', '#c98a4c', 7); F(245, 665, -.285, 190, 10, '#d59a58');
  // the jetty, where the knife is, and on it the vicar, looking away very hard
  g.shape('M800 1090L858 862H872L856 1090Z', g.lin(800, 0, 870, 0, [0, '#7c4a3c'], [1, '#e8a468']), { dir: 0, det: .9 }); g.clear('M740 1100V800H900V1100Z'); for (let i = 0; i < 7; i++) F(842 - i * 3, 905 + i * 27, 0, 30 + i * 4, 8, i % 2 ? '#f2bd80' : '#8d5442'); g.shape('M838 936C836 880 842 850 860 850C880 850 886 884 884 936Z', '#241c33', { dir: 1.5, det: 1 }); g.shape(el(862, 834, 13, 15), '#f0a888', { det: 1 }); g.shape('M838 826H888V819H877V805H849V819H838Z', '#241c33', { det: 1, dir: 0 }); g.shape('M852 850H872V857H852Z', '#fffdf0', { det: 1, dir: 0 });
  // twelve swimmers, twelve caps
  TWELVE.forEach(([x, y, s], i) => {
    g.clear(el(x, y, s * 1.7, s * 1.15)); const k = s / 40, L = i % 2 ? 1 : -1, sun = '#ffd0a2', shade = '#d9735f', last = i === 11;
    g.shape(el(x, y + s * .85, s * 1.9, s * .42), 'rgba(8,70,100,.6)', { blur: s * .2 });
    if (last) { g.shape(`M${x - s * 2} ${y + s * 1.1}L${x} ${y + s * .4}L${x + s * 2.1} ${y + s}Z`, '#e8fbe8', { det: .8, dir: 0 }); }
    g.shape(`M${x - s * .95} ${y + s * .9}C${x - s * .9} ${y + s * .3} ${x + s * .9} ${y + s * .3} ${x + s * .95} ${y + s * .9}Z`, i % 3 === 1 ? '#d8383c' : '#274a86', { det: 1, dir: 0 });
    // one arm over, mid-stroke
    g.shape(`M${x + L * s * .6} ${y + s * .75}C${x + L * s * 1} ${y - s * .5} ${x + L * s * 1.3} ${y - s * 1.2} ${x + L * s * 1.75} ${y - s * 1.25}C${x + L * s * 1.95} ${y - s * 1.2} ${x + L * s * 1.9} ${y - s} ${x + L * s * 1.75} ${y - s * .95}C${x + L * s * 1.45} ${y - s * .7} ${x + L * s * 1.2} ${y - s * .1} ${x + L * s} ${y + s * .85}Z`, g.lin(x - s, y, x + s * 2, y, [0, shade], [1, sun]), { det: 1, dir: L * -1.05 });
    g.shape(el(x, y + s * .12, s * .6, s * .68), g.lin(x - s * .6, y, x + s * .6, y, [0, shade], [.6, '#f7ab84'], [1, sun]), { det: 1, dir: 1.5 });
    g.shape(`M${x - s * .82} ${y + s * .22}C${x - s * .95} ${y - s * 1.2} ${x + s * .95} ${y - s * 1.2} ${x + s * .82} ${y + s * .22}C${x + s * .72} ${y + s * .3} ${x + s * .66} ${y - s * .1} ${x + s * .5} ${y - s * .14}C${x + s * .2} ${y - s * .22} ${x - s * .2} ${y - s * .22} ${x - s * .5} ${y - s * .14}C${x - s * .66} ${y - s * .1} ${x - s * .72} ${y + s * .3} ${x - s * .82} ${y + s * .22}Z`, g.rad(x + s * .2, y - s * .6, 1, s * 1.1, [0, '#fff6a8'], [.45, '#ffd42e'], [1, '#d98a1c']), { det: 1, dir: 0 });
    t.save(); t.lineCap = 'round'; t.strokeStyle = '#c97a16'; t.lineWidth = 3 * k; t.beginPath(); t.moveTo(x - s * .56, y - s * .16); t.quadraticCurveTo(x, y - s * .34, x + s * .56, y - s * .16); t.stroke(); if (!last) { t.strokeStyle = '#ffd42e'; t.lineWidth = 4 * k; t.beginPath(); t.moveTo(x - s * .7, y + s * .2); t.quadraticCurveTo(x - s * .5, y + s * .86, x, y + s * .84); t.quadraticCurveTo(x + s * .5, y + s * .86, x + s * .7, y + s * .2); t.stroke(); } t.restore();
    t.save(); t.strokeStyle = '#6a2a2c'; t.lineCap = 'round'; t.lineWidth = 2.6 * k; const E = (ex) => { t.beginPath(); t.arc(x + ex * s, y + s * .12, s * .1, PI * 1.05, PI * 1.95); t.stroke(); }; if (!last) { E(-.23); E(.23); t.lineWidth = 3 * k; t.beginPath(); t.arc(x, y + s * .3, s * .2, .25, PI - .25); t.stroke(); } t.restore();
    for (let j = 0; j < 9; j++) { const u = (r() - .5) * 2; F(x + u * s * 1.7, y + s * (.82 + r() * .3), (r() - .5) * .5, s * (.5 + r() * .5), s * .2, j % 3 ? '#fbfff2' : '#a8ecd4', { h: 1 }); }
    for (let j = 0; j < 5; j++) F(x + L * s * (1.7 + r() * .5), y - s * (.9 - r() * .8), 1.2, s * .2, s * .13, '#fbfff2', { h: 1 });
    if (i < 11) for (let j = 0; j < 5; j++) F(x + (r() - .5) * s * 1.2, y + s * (1.35 + j * .22), (r() - .5) * .3, s * (.7 + r() * .7), s * .13, '#d8f7e4', { a: .75 });
  });
  // bathing huts along the bottom, where the hem is
  g.shape('M-20 1130H1020V1220H-20Z', '#f3cf96', { dir: 0, det: .4 }); for (let i = 0; i < 7; i++) { const x = i * 160 - 30, c = ['#d23c3c', '#f08a3c', '#2f7fa6'][i % 3]; g.shape(`M${x} 1112L${x + 60} 1060L${x + 120} 1112V1220H${x}Z`, '#fdf1d8', { dir: 1.57, det: .9 }); for (let j = 0; j < 3; j++) g.shape(`M${x + 8 + j * 40} 1106H${x + 28 + j * 40}V1220H${x + 8 + j * 40}Z`, c, { dir: 1.57, det: 1 }); g.shape(`M${x - 12} 1116L${x + 60} 1046L${x + 132} 1116L${x + 122} 1124L${x + 60} 1068L${x - 2} 1124Z`, c, { dir: .6, det: 1 }); }
  g.clear('M-20 1140L30 1050L970 1050L1020 1140V1220H-20Z');
  t.save(); t.translate(300, 1038); t.rotate(-.015); t.fillStyle = '#fff6cf'; t.font = 'italic 600 27px "Shantell Sans", cursive'; t.fillText('The Tuesday Club, crossing', 0, 0); t.restore();
  return g;
}
