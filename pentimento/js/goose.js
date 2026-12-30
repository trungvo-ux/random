// Canvas one. Above: a goose by a river, moonlit. Below: the person who should have been awake.
import { Guide } from './painter.js';
export const el = (x, y, rx, ry = rx, a = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, 7); return p; };
export const ALL = 'M-20-20H1020V1220H-20Z', PI = Math.PI;
const GOOSE = 'M168 684C210 676 236 640 306 612C372 588 440 592 500 566C540 545 534 498 512 452C488 398 474 340 506 302C534 268 586 278 604 312C640 326 664 336 676 350C654 366 618 370 596 372C574 396 578 440 604 492C636 552 712 604 736 690C756 770 716 852 636 896C560 934 420 938 340 900C262 864 220 790 190 740C178 720 168 700 168 684Z';

export function upper(over = false) {
  const g = new Guide(7), r = g.r, F = (x, y, a, l, w, c, o) => g.mark(x, y, a, l, w, c, o);
  // Sky: a wide green evening, brushed in arcs that all know where the moon is.
  g.shape(ALL, g.lin(0, 0, 0, 560, [0, '#0f3a52'], [.35, '#1b6675'], [.68, '#5fa594'], [.9, '#f2c48f'], [1, '#f4a878']), { dir: (x, y) => -.12 + .16 * Math.sin(x / 210 + y / 300), det: .1 });
  g.shape(el(715, 215, 330), g.rad(715, 215, 60, 330, [0, 'rgba(255,224,140,.85)'], [.35, 'rgba(210,214,140,.42)'], [1, 'rgba(120,190,160,0)']), { dir: (x, y) => -.1 - .5 * Math.sin((x - 715) / 220) * Math.sin((y - 215) / 160), det: .2 });
  // clouds
  const cloud = (x, y, w, h, a, b) => { g.shape(`M${x} ${y}C${x + w * .2} ${y - h * 1.2} ${x + w * .45} ${y - h * .5} ${x + w * .6} ${y - h}C${x + w * .8} ${y - h * 1.3} ${x + w * .95} ${y - h * .2} ${x + w} ${y}C${x + w * .7} ${y + h * .5} ${x + w * .3} ${y + h * .35} ${x} ${y}Z`, g.lin(x, y - h, x, y + h * .5, [0, a], [1, b]), { dir: (px, py) => -.1 + (px - x - w / 2) / w * .5, det: .35 }); };
  cloud(-60, 120, 420, 56, '#e98f7d', '#2c6478'); cloud(120, 212, 330, 34, '#f3b490', '#4c8489'); cloud(760, 96, 320, 44, '#ffc48c', '#377380'); cloud(800, 330, 280, 40, '#f8a07e', '#6b9c92'); cloud(-40, 352, 300, 30, '#f6b48d', '#7fae9b');
  // An arc of cloud that has no business being an arc. (It is the back of a chair.)
  g.line('M392 520C372 380 392 236 470 190C560 146 668 178 700 290', '#c78a78', 30, { alpha: .5, blur: 5 }); g.line('M398 520C380 386 402 248 474 204C556 162 650 190 684 292', '#f2b894', 9, { alpha: .55, blur: 2 });
  g.shape(el(715, 215, 70), g.rad(700, 200, 6, 74, [0, '#fff6cf'], [.6, '#ffe58f'], [1, '#fbc95f']), { dir: -.5, det: .8 });
  // far bank
  g.shape('M-20 520C120 486 240 500 380 492C520 486 700 500 820 478C900 466 960 474 1020 462V590H-20Z', g.lin(0, 470, 0, 590, [0, '#2f6a63'], [1, '#143f4a']), { dir: .02, det: .5 });
  for (const [x, h, w] of [[836, 78, 44], [902, 128, 58], [972, 96, 60], [40, 92, 52], [96, 58, 32]]) { g.shape(`M${x - 6} 536L${x - 4} ${540 - h}H${x + 5}L${x + 8} 536Z`, '#143c46', { dir: 1.5, det: .6 }); g.shape(el(x, 530 - h, w, w * .78), g.rad(x + (x > 500 ? -w * .3 : w * .4), 530 - h - w * .4, 4, w * 1.3, [0, '#8cc081'], [.45, '#2f7a68'], [1, '#143f4a']), { dir: (px, py) => Math.atan2(py - 540, px - x), det: .5 }); }
  // river, with the moon lying down in it
  g.shape('M-20 556C200 540 420 566 640 548C800 536 900 548 1020 540V800C800 770 600 800 400 780C240 764 100 800 -20 780Z', g.lin(0, 540, 0, 800, [0, '#f0b98c'], [.25, '#7fb9a4'], [.65, '#2f8088'], [1, '#175063']), { dir: 0, det: .35 });
  g.shape('M668 552H764L800 790H690Z', 'rgba(255,226,140,.8)', { dir: 0, det: .5, blur: 10 });
  // the house on the far bank: one window lit, one person in it, up late with a brush
  g.shape('M128 522V436L190 384L254 434V522Z', g.lin(128, 0, 254, 0, [0, '#e9e0cf'], [1, '#8fa8a5']), { dir: 1.5, det: .9 }); g.shape('M112 444L190 372L270 440L250 446L190 396L128 452Z', '#a8402f', { dir: -.7, det: 1 }); g.shape('M222 376H240V410L222 398Z', '#7c3b33', { det: 1, dir: 1.5 });
  g.shape('M164 446H216V500H164Z', '#ffc64a', { det: 1, dir: 1.5 }); g.t.save();
  const t = g.t; t.fillStyle = '#3a2338'; t.beginPath(); t.ellipse(186, 468, 7, 8, 0, 0, 7); t.fill(); t.beginPath(); t.moveTo(173, 500); t.quadraticCurveTo(176, 476, 187, 476); t.quadraticCurveTo(200, 478, 201, 500); t.fill(); t.strokeStyle = '#3a2338'; t.lineWidth = 3; t.beginPath(); t.moveTo(195, 484); t.lineTo(209, 472); t.stroke(); t.lineWidth = 2; t.strokeStyle = '#7c3b33'; t.strokeRect(164, 446, 52, 54);
  t.restore(); for (let i = 0; i < 9; i++) g.mark(190 + (r() - .5) * 26, 566 + i * 13, (r() - .5) * .1, 50 + r() * 40, 8, '#ffcf6d', { a: .85 });
  for (let i = 0; i < 46; i++) { const y = 562 + r() * 200; F(715 + (r() - .5) * (60 + (y - 560) * .35), y, (r() - .5) * .08, 26 + r() * 50, 7 + r() * 5, r() < .6 ? '#ffeaa0' : '#ffd070', { h: 1 }); }
  for (let i = 0; i < 40; i++) F(r() * 1000, 575 + r() * 170, (r() - .5) * .08, 50 + r() * 90, 6 + r() * 5, r() < .5 ? '#9fd0b8' : '#1f6577', { a: .7 });
  // meadow
  g.shape('M-20 752C140 716 300 742 470 764C660 786 820 748 1020 760V1220H-20Z', g.lin(0, 740, 200, 1200, [0, '#4f9a5c'], [.35, '#2b7a50'], [.75, '#155047'], [1, '#0d3a41']), { dir: (x, y) => -1.2 + .5 * Math.sin(x / 130) + (y - 900) / 900, det: .3 });
  g.shape('M560 930C720 880 900 900 1020 860V990C860 1010 700 1000 560 985Z', 'rgba(178,196,92,.65)', { blur: 14 }); g.shape('M-20 800C90 780 160 800 220 850C160 890 60 900 -20 890Z', 'rgba(160,190,96,.5)', { blur: 14 });
  // a bush shaped rather like somebody else's goose
  g.shape('M60 1010C40 900 60 830 104 806C96 770 104 726 128 716C156 712 160 744 152 790C196 850 214 930 196 1010Z', g.lin(60, 720, 200, 1000, [0, '#6fae63'], [.5, '#2a6b50'], [1, '#123f43']), { dir: (x, y) => -1.6 + (x - 130) / 110, det: .5 });
  g.shape('M250 1010C400 960 640 960 800 1010C700 1060 380 1064 250 1010Z', 'rgba(8,38,52,.75)', { blur: 12, dir: .05 });
  // legs
  for (const [x, k] of [[430, 0], [548, 14]]) { g.shape(`M${x - 12} 900L${x - 8} ${1000 + k}L${x + 14} ${1000 + k}L${x + 20} 900Z`, g.lin(x - 12, 0, x + 20, 0, [0, '#b34a22'], [1, '#ff9a3d']), { dir: 1.55, det: 1 }); g.shape(`M${x - 24} ${1022 + k}L${x - 4} ${990 + k}L${x + 26} ${994 + k}L${x + 78} ${1020 + k}L${x + 40} ${1022 + k}L${x + 34} ${1032 + k}L${x + 8} ${1024 + k}Z`, '#f0782c', { dir: .3, det: 1 }); }
  // THE goose
  const flow = (x, y) => y < 560 ? 1.35 + (x - 545) / 220 : Math.atan2((y - 640) * .55, (x - 120)) * .9 - (x > 600 ? .9 * (x - 600) / 140 : 0);
  g.shape(GOOSE, g.lin(230, 560, 660, 960, [0, '#fffbea'], [.35, '#f3efe2'], [.62, '#a9c6c9'], [.85, '#5c93a6'], [1, '#3a7088']), { dir: flow, det: .75 });
  g.shape('M500 566C540 545 534 498 512 452C488 398 474 340 506 302C520 288 530 300 522 330C516 380 540 420 560 480C580 540 560 590 500 600Z', 'rgba(110,160,175,.75)', { blur: 9 });
  g.shape('M604 380C590 420 610 480 640 530C690 590 730 640 736 700C744 770 720 830 670 870C710 780 690 690 640 620C600 560 580 480 590 380Z', 'rgba(255,240,190,.95)', { blur: 7 });
  g.shape('M236 660C340 610 470 620 560 690C610 740 600 810 540 842C420 850 300 800 200 720Z', g.lin(300, 620, 440, 860, [0, '#fffdf2'], [.6, '#e4ebe4'], [1, '#8db4bd']), { dir: (x, y) => .32 + (y - 740) / 500, det: .85 });
  g.shape('M168 684C230 690 300 730 360 800C300 800 230 780 196 742Z', g.lin(180, 690, 300, 800, [0, '#fff7dc'], [1, '#a7c3c4']), { dir: .5, det: .9 });
  // warmth under the breast where there should be none
  g.shape(el(372, 690, 46, 38), 'rgba(246,176,150,.42)', { blur: 14 });
  g.clear(GOOSE);
  for (let row = 3; row >= 0; row--) for (let i = 9 - row; i >= 0; i--) { const u = i / 9, x = 268 + u * 250 + row * 22, y = 664 + row * 33 + Math.sin(u * 2.4) * -26 + u * 46, a = PI + .5 - u * .5 + row * .04, l = 44 + row * 9; F(x - 3, y + 8, a, l + 4, 25, '#86adb8', { a: .85, bend: -.18 }); F(x, y, a, l, 23, ['#fffaf0', '#f6efdc', '#e6ebe2'][(i + row) % 3], { h: 1, bend: -.18 }); }
  for (let i = 6; i >= 0; i--) { const x = 300 + i * 34, y = 812 + i * 6; F(x, y + 11, PI + .34 - i * .04, 150, 17, '#4f889d', { a: .85, bend: .1 }); F(x, y, PI + .34 - i * .04, 150, 18, i % 2 ? '#fdf8e8' : '#dfe8e2', { h: 1, bend: .1 }); }
  for (let i = 0; i < 26; i++) { const k = i / 26, x = 540 + k * 90 + r() * 90, y = 590 + k * 230; F(x, y, 1 + k * .9, 30 + r() * 24, 14, r() < .6 ? '#fff6d8' : '#c2d6d2', { a: .85 }); }
  // head and beak
  g.shape('M596 312C630 322 664 334 678 350C654 366 618 372 590 370C584 350 584 326 596 312Z', g.lin(0, 310, 0, 372, [0, '#ffb04c'], [.55, '#f27a26'], [1, '#b8451f']), { dir: .25, det: 1 });
  t.save(); t.fillStyle = '#e9a23c'; t.beginPath(); t.ellipse(560, 322, 13, 12, 0, 0, 7); t.fill(); t.fillStyle = '#12222e'; t.beginPath(); t.ellipse(562, 322, 9, 9, 0, 0, 7); t.fill(); t.fillStyle = '#fff'; t.beginPath(); t.arc(565, 318, 3, 0, 7); t.fill();
  t.strokeStyle = 'rgba(60,96,112,.85)'; t.lineWidth = 4; t.lineCap = 'round'; t.beginPath(); t.moveTo(542, 306); t.quadraticCurveTo(558, 297, 577, 308); t.stroke(); t.strokeStyle = '#8c3015'; t.lineWidth = 3; t.beginPath(); t.moveTo(592, 350); t.quadraticCurveTo(630, 344, 668, 351); t.stroke(); t.fillStyle = '#8c3015'; t.beginPath(); t.ellipse(626, 332, 5, 2.5, .3, 0, 7); t.fill();
  // the watchman's whistle, on its cord
  t.strokeStyle = '#7a2b2e'; t.lineWidth = 5; t.beginPath(); t.moveTo(528, 508); t.quadraticCurveTo(590, 552, 632, 536); t.moveTo(596, 543); t.lineTo(602, 586); t.stroke();
  t.fillStyle = '#c98d1c'; t.beginPath(); t.roundRect(590, 584, 26, 50, 9); t.fill(); t.fillStyle = '#ffe28a'; t.fillRect(595, 590, 6, 36); t.fillStyle = '#4b3010'; t.fillRect(603, 598, 13, 8); t.restore();
  // grass over everything's feet
  for (let i = 0; i < 520; i++) { const x = r() * 1000, k = r(), y = 960 + k * 250, c = k < .35 ? ['#8dbb5a', '#4f9a5c', '#c9cf6b'] : ['#2f7d54', '#1b5a4c', '#6da954', '#0f4447']; if (x > 170 && x < 800 && y < 1016) continue; F(x, y, -PI / 2 + (r() - .5) * .9, 46 + r() * 70, 5 + r() * 5, c[r() * c.length | 0], { bend: (r() - .5) * .5, a: .9 }); }
  for (let i = 0; i < 60; i++) { const x = r() * 1000, y = 880 + r() * 290; if (x > 200 && x < 770 && y < 1040) continue; if (x > 590 && y > 1050) continue; const c = ['#fbe9b0', '#f59b87', '#ffd45e', '#ffffff'][i % 4]; const q = r() * 3, z = 5 + r() * 4; for (let k = 0; k < 5; k++) F(x + Math.cos(q + k * 1.257) * z, y + Math.sin(q + k * 1.257) * z * .8, q + k * 1.257, z * 1.7, z * 1.35, c, { h: 1 }); F(x, y, 0, 6, 6, '#c9702a', { h: 1 }); }
  // the inscription
  t.save(); t.translate(618, 1112); t.rotate(-.045); t.fillStyle = '#f7e6a8'; t.font = 'italic 600 46px "Shantell Sans", "Bradley Hand", cursive'; t.fillText('Nobody slept.', 0, 0); t.font = 'italic 500 30px "Shantell Sans", "Bradley Hand", cursive'; t.fillText('M. Voss, 1871', 82, 42); t.restore();
  if (over) dealer(g); return g;
}

// 1893: a dealer improves it.
function dealer(g) {
  const r = g.r; g.marks = g.marks.filter(m => !OVER.some(o => ((m.x - o.x) / o.rx) ** 2 + ((m.y - o.y) / o.ry) ** 2 < .95)); const t = g.t; t.save(); t.globalCompositeOperation = 'destination-out'; t.fill(el(190, 460, 130, 90)); t.fill(el(600, 575, 115, 90)); t.fill(el(775, 1125, 210, 80)); t.restore();
  // a barge, for buyers who like boats
  g.shape(el(190, 440, 130, 120), g.lin(0, 320, 0, 540, [0, '#6b9a88'], [.7, '#c49a70'], [1, '#2c5a56']), { dir: 0, det: .4, blur: 2 });
  g.shape('M176 330C250 370 276 440 270 500H176Z', g.lin(176, 0, 275, 0, [0, '#8a3a24'], [1, '#c0602f']), { dir: 1.3, det: .8 }); g.shape('M166 352C120 400 104 450 104 500H166Z', '#a34d2c', { dir: 1.8, det: .8 }); g.shape('M80 508H296C290 540 270 552 240 552H120C98 548 86 530 80 508Z', '#2b1d1c', { dir: 0, det: .9 }); g.mark(172, 415, 1.57, 200, 11, '#22191a');
  // a ribbon, for buyers who like Christmas
  g.shape('M500 520C540 566 620 560 640 520L668 566C620 612 540 610 498 566Z', '#c9252b', { dir: .1, det: 1 });
  g.shape('M588 584C540 520 498 552 506 596C512 640 560 622 588 584Z', g.lin(500, 540, 590, 620, [0, '#ef4a3e'], [1, '#8f1420']), { dir: .6, det: 1 }); g.shape('M588 584C634 520 690 540 688 588C684 634 628 626 588 584Z', g.lin(590, 540, 690, 620, [0, '#f0564a'], [1, '#a01824']), { dir: -.4, det: 1 }); g.shape('M578 590L548 660L578 648L592 664L596 596L616 656L640 640L606 588Z', '#b81c28', { dir: 1.3, det: 1 }); g.shape(el(588, 586, 18, 17), '#ff6a58', { det: 1 });
  // and some grass, where the writing was
  g.shape(el(775, 1125, 210, 76), g.lin(0, 1050, 0, 1200, [0, '#3d6f3a'], [1, '#1d4632']), { dir: -1.4, det: .4 });
  for (let i = 0; i < 150; i++) { const a = r() * 7, k = Math.sqrt(r()); g.mark(775 + Math.cos(a) * k * 190, 1125 + Math.sin(a) * k * 62, -1.57 + (r() - .5) * .7, 50 + r() * 34, 9, ['#5c8f3f', '#2f6134', '#7fa24a', '#234f35'][i % 4], { bend: (r() - .5) * .4 }); }
}
export const OVER = [{ id: 'barge', x: 190, y: 440, rx: 124, ry: 116 }, { id: 'ribbon', x: 592, y: 590, rx: 108, ry: 82 }, { id: 'grass', x: 775, y: 1125, rx: 206, ry: 74 }];

export function lower() {
  const g = new Guide(21), r = g.r, F = (x, y, a, l, w, c, o) => g.mark(x, y, a, l, w, c, o), t = g.t;
  // a small hot kitchen, one lamp
  g.shape(ALL, g.rad(715, 215, 40, 900, [0, '#ffd27a'], [.22, '#f79a4c'], [.5, '#d95a3c'], [.8, '#96322f'], [1, '#5c2030']), { dir: (x, y) => .95 + .45 * Math.sin(x / 170 + y / 260) + (x > 640 ? .3 : 0), det: .15 });
  // floor
  g.shape('M-20 960C300 930 700 930 1020 950V1220H-20Z', g.lin(0, 940, 0, 1220, [0, '#a84a36'], [.4, '#6d2f34'], [1, '#3a1c2e']), { dir: .03, det: .2 }); for (const [a, b] of [[80, -60], [330, 250], [560, 560], [780, 860], [960, 1120]]) g.line(`M${a} 945L${b} 1210`, '#3a1c2e', 5, { alpha: .7 });
  // window, night, the same moon but smaller
  g.shape('M58 190H300V566H58Z', '#f0c48a', { dir: 1.57, det: .6 }); g.shape('M78 212H280V546H78Z', g.lin(0, 210, 0, 546, [0, '#123c66'], [.6, '#2a7a96'], [1, '#7fc0a8']), { dir: -.4, det: .4 }); g.shape('M78 470C140 452 220 476 280 456V546H78Z', '#174a58', { dir: 0, det: .5 }); g.shape(el(232, 268, 19), '#fff3bd', { det: 1 });
  g.shape('M172 212H186V546H172Z', '#e8b478', { dir: 1.57, det: 1 }); g.shape('M78 372H280V384H78Z', '#e8b478', { dir: 0, det: 1 }); g.shape('M40 562H320V590H40Z', '#ffd79a', { dir: 0, det: 1 });
  // the armchair: that arc of cloud
  g.shape('M372 1020C356 700 352 330 440 214C520 140 676 152 730 262C800 420 800 760 780 1020Z', g.lin(372, 200, 800, 800, [0, '#2e7f6e'], [.5, '#1f5f5c'], [1, '#143a48']), { dir: (x, y) => 1.45 + (x - 570) / 700, det: .4 });
  g.shape('M398 600C390 420 410 290 470 240C540 190 650 200 694 280C740 400 744 500 742 600Z', g.lin(420, 200, 740, 560, [0, '#56a585'], [.5, '#2f7f70'], [1, '#1e5a5c']), { dir: 1.5, det: .4 }); for (const [x, y] of [[470, 290], [650, 290], [440, 420], [700, 420]]) g.shape(el(x, y, 9), '#143a48', { det: 1 });
  // him: coat first
  g.shape('M326 1010C300 800 300 610 372 540C430 486 500 470 556 470C640 470 716 500 752 566C800 670 790 850 770 1010Z', g.lin(330, 480, 800, 900, [0, '#2b5f94'], [.45, '#1c4577'], [1, '#122a50']), { dir: (x, y) => 1.3 + (x - 550) / 420, det: .5 });
  g.shape('M640 482C716 500 752 540 768 620C780 700 770 760 752 800C740 700 720 580 640 482Z', '#5f86a8', { blur: 7, alpha: .8 });
  g.line('M356 560C322 620 322 760 336 880', '#5b8fc0', 8, { alpha: .8, blur: 2 });
  // legs, boots, a sock with a hole
  g.shape('M340 960C420 930 700 930 780 960L770 1110H640L620 1010H500L470 1110H346Z', g.lin(0, 930, 0, 1110, [0, '#77708a'], [.5, '#4a4a6b'], [1, '#262742']), { dir: 1.5, det: .5 });
  g.shape('M326 1100H478C486 1150 470 1176 440 1178H276C262 1150 300 1136 326 1100Z', g.lin(270, 1100, 480, 1180, [0, '#f0a45a'], [.5, '#a4502f'], [1, '#42201f']), { dir: .1, det: .9 }); g.shape('M640 1096H764C786 1130 840 1136 846 1164C842 1180 700 1182 648 1176Z', g.lin(640, 1096, 840, 1180, [0, '#8d9a62'], [1, '#d8d08c']), { dir: .1, det: .9 }); g.shape(el(822, 1158, 14, 12), '#f3a17c', { det: 1 }); for (let i = 0; i < 5; i++) g.line(`M${668 + i * 22} 1104C${664 + i * 24} 1130 ${668 + i * 26} 1150 ${672 + i * 26} 1172`, '#a33a35', 6);
  // scarf, head, cap
  g.shape('M452 486C500 456 620 456 660 492C668 530 640 556 560 556C490 556 448 530 452 486Z', g.lin(450, 470, 660, 560, [0, '#d8322c'], [.6, '#f2654a'], [1, '#a51f2c']), { dir: .15, det: .9 });
  g.shape('M470 330C466 262 500 232 556 234C618 236 646 280 640 350C640 420 616 486 562 490C506 488 476 420 470 330Z', g.lin(470, 260, 650, 380, [0, '#b85a45'], [.4, '#e8936a'], [.8, '#ffc792'], [1, '#ffdca6']), { dir: (x, y) => 1.5 + (x - 556) / 160, det: .95 });
  g.shape(el(468, 372, 14, 26, .1), '#b5533f', { det: 1 }); g.shape(el(612, 398, 26, 20), 'rgba(240,96,72,.55)', { blur: 8 }); g.shape(el(505, 398, 22, 20), 'rgba(190,60,56,.5)', { blur: 8 });
  g.shape('M560 340C572 372 590 392 582 408C570 420 548 416 542 404C548 384 550 360 560 340Z', g.lin(542, 0, 590, 0, [0, '#c4654a'], [.6, '#ffc08e'], [1, '#ffd9a4']), { dir: 1.4, det: 1 });
  // the moustache (considerable) and the beard that follows it down
  g.shape('M486 408C500 480 520 520 566 524C610 520 630 480 636 404C610 440 586 430 562 428C536 432 510 444 486 408Z', g.lin(480, 400, 640, 520, [0, '#8c4326'], [.5, '#c96f35'], [1, '#f2ab5c']), { dir: (x, y) => 1.57 + (x - 562) / 130, det: .9 });
  for (let i = 0; i < 60; i++) { const s = i % 2 ? 1 : -1, k = r(); F(562 + s * (8 + k * 62), 420 + k * k * 22 + r() * 9, s > 0 ? .28 + k * .5 : PI - .28 - k * .5, 40, 6, ['#f0b46c', '#d9803f', '#a9562c', '#ffd79a'][r() * 4 | 0], { h: 1, bend: s * .25 }); }
  for (let i = 0; i < 40; i++) F(505 + r() * 118, 455 + r() * 50, 1.57 + (r() - .5) * .5, 38, 5, ['#e59a52', '#b05c2f', '#f6c27e'][i % 3], {});
  // cap, slid down
  g.shape('M452 306C440 226 500 176 566 180C634 184 672 230 660 296C600 268 520 272 452 306Z', g.lin(450, 180, 670, 300, [0, '#142b52'], [.6, '#235089'], [1, '#6f8fae']), { dir: .1, det: .8 }); g.shape('M448 312C520 268 606 264 664 296L670 320C606 292 520 296 456 336Z', '#0c1b36', { dir: -.05, det: 1 }); g.shape(el(560, 236, 17, 15), '#ffc84e', { det: 1 });
  // eyelids, thoroughly closed
  t.save(); t.lineCap = 'round'; t.strokeStyle = '#5b2320'; t.lineWidth = 5; t.beginPath(); t.moveTo(494, 358); t.quadraticCurveTo(516, 374, 538, 358); t.moveTo(584, 356); t.quadraticCurveTo(604, 372, 624, 352); t.stroke(); t.lineWidth = 2.5; for (const [x, y] of [[502, 366], [516, 369], [529, 366], [592, 364], [605, 366], [617, 360]]) { t.beginPath(); t.moveTo(x, y); t.lineTo(x - 1, y + 9); t.stroke(); } t.strokeStyle = '#a9562c'; t.lineWidth = 8; t.beginPath(); t.moveTo(490, 336); t.quadraticCurveTo(512, 326, 536, 338); t.moveTo(582, 336); t.quadraticCurveTo(604, 322, 628, 332); t.stroke(); t.restore();
  // the bundle. Goose-white. Goose-shaped, if you were in a hurry.
  g.shape('M300 690C290 620 350 588 420 606C520 630 640 700 668 772C686 832 640 872 566 864C452 850 320 800 300 690Z', g.lin(320, 600, 520, 880, [0, '#fff7e0'], [.45, '#f9e3c0'], [.8, '#c9a99a'], [1, '#7d7a92']), { dir: (x, y) => .5 + (y - 740) / 400, det: .7 });
  g.shape('M318 700C310 640 350 612 398 622C440 636 450 690 426 726C392 752 332 746 318 700Z', '#fffdf0', { dir: 1, det: .9 });
  g.shape(el(374, 686, 42, 40), g.rad(388, 672, 4, 52, [0, '#ffdcb4'], [.6, '#f7a887'], [1, '#cc6a5c']), { dir: (x, y) => Math.atan2(y - 686, x - 374) + PI / 2, det: 1 }); g.shape(el(396, 700, 11, 9), 'rgba(236,90,84,.6)', { blur: 4 }); g.shape(el(350, 696, 9, 8), 'rgba(220,80,80,.5)', { blur: 4 });
  t.save(); t.lineCap = 'round'; t.strokeStyle = '#6d2a2a'; t.lineWidth = 3.4; t.beginPath(); t.moveTo(352, 684); t.quadraticCurveTo(360, 690, 368, 685); t.moveTo(384, 684); t.quadraticCurveTo(392, 690, 400, 683); t.moveTo(369, 708); t.quadraticCurveTo(376, 713, 384, 707); t.stroke(); t.strokeStyle = '#d97a5c'; t.beginPath(); t.moveTo(374, 694); t.quadraticCurveTo(379, 699, 383, 695); t.stroke(); t.strokeStyle = '#b96a3a'; t.lineWidth = 3; t.beginPath(); t.moveTo(366, 652); t.quadraticCurveTo(378, 640, 384, 654); t.stroke(); t.restore();
  g.line('M440 650C520 690 590 740 640 800', '#c49a8c', 9, { alpha: .7, blur: 3 }); g.line('M420 730C500 770 560 800 620 840', '#a88f96', 9, { alpha: .7, blur: 3 }); g.line('M452 642C530 676 600 726 652 780', '#fffdf0', 8, { blur: 1 });
  // sleeves come round the front and hold on
  g.shape('M320 700C310 800 360 880 470 906C560 922 640 900 676 860L640 822C580 850 480 846 420 806C380 780 356 740 350 700Z', g.lin(330, 720, 600, 900, [0, '#2f6699'], [.6, '#1c4577'], [1, '#3a6a96']), { dir: .5, det: .7 }); g.shape('M770 640C790 740 760 830 700 860C640 880 560 850 530 820L556 780C600 806 660 806 690 760C706 730 700 690 700 650Z', g.lin(700, 650, 560, 860, [0, '#c08a78'], [.2, '#3b6f9e'], [1, '#173763']), { dir: 2.4, det: .7 });
  g.shape('M560 776C530 764 492 772 484 792C480 816 520 836 552 828C572 818 576 792 560 776Z', g.lin(484, 770, 570, 830, [0, '#e58c66'], [1, '#ffc592']), { dir: .2, det: 1 }); t.save(); t.strokeStyle = '#a8503c'; t.lineWidth = 3; t.lineCap = 'round'; for (const y of [788, 800, 812]) { t.beginPath(); t.moveTo(488, y); t.lineTo(522, y + 3); t.stroke(); } t.restore();
  for (const [x, y] of [[690, 570], [706, 622]]) g.shape(el(x, y, 9), '#ffcf5a', { det: 1 }); g.line('M610 540C640 580 650 600 652 626', '#e8c080', 5); // his whistle is gone: only the cord
  g.line('M356 716C366 770 410 812 470 838C540 862 610 856 654 838', '#79a9cc', 8, { alpha: .9, blur: 1 }); g.line('M690 760C672 800 630 812 562 790', '#0f2547', 7, { alpha: .7, blur: 2 });
  // table, right
  g.shape('M770 800C850 786 960 786 1020 790V842H776Z', g.lin(0, 786, 0, 842, [0, '#ffc77c'], [.5, '#d97b42'], [1, '#7c3330']), { dir: 0, det: .7 }); g.shape('M806 842H846V1090H812Z', '#6a2a2f', { dir: 1.57, det: .7 }); g.shape('M940 842H1020V980H950Z', '#4a1f2e', { dir: 1.57, det: .4 });
  g.shape('M832 800L852 742H982L1000 800Z', '#fff0c8', { dir: 0, det: 1 }); g.line('M917 744V798', '#c08a62', 4); g.shape('M786 798V738H830V798Z', g.lin(786, 0, 830, 0, [0, '#2f7f86'], [1, '#8fd0b8']), { dir: 1.57, det: 1 });
  t.save(); t.fillStyle = '#5b2a28'; t.font = 'italic 600 19px "Shantell Sans", cursive'; t.translate(862, 766); t.rotate(-.02); t.fillText('3 am.', 0, 0); t.fillText('all well', -4, 22); t.restore();
  // lamp: that moon
  g.mark(715, 70, 1.57, 190, 11, '#5c2030'); g.shape(el(715, 215, 120), g.rad(715, 215, 30, 120, [0, 'rgba(255,240,180,.95)'], [1, 'rgba(255,190,90,0)']), { det: .4 }); g.shape('M640 178C660 140 770 140 790 178Z', '#1f6a62', { dir: .1, det: 1 }); g.shape(el(715, 218, 56, 50), g.rad(705, 210, 4, 56, [0, '#ffffff'], [.6, '#ffefad'], [1, '#ffc84e']), { det: .9, dir: 1.57 }); for (let i = 0; i < 40; i++) { const a = r() * 6.3, d = 90 + r() * 190; if (Math.cos(a) * d < 60) continue; F(715 + Math.cos(a) * d, 215 + Math.sin(a) * d, a, 34 + r() * 30, 11, r() < .5 ? '#ffc56a' : '#ff9d57', { a: .55 }); }
  // the goose. Upright. On duty. With the whistle.
  g.shape('M58 1000C36 900 56 836 102 808C112 780 98 740 104 716C112 690 150 690 156 716C160 748 148 786 158 812C202 850 214 940 190 1002C150 1024 90 1022 58 1000Z', g.lin(50, 760, 210, 940, [0, '#8fb0bd'], [.4, '#dfe3d2'], [1, '#fff3d0']), { dir: (x, y) => 1.5 - (x - 125) / 130, det: .85 }); g.shape('M106 712L64 720L108 732Z', '#f28a2e', { det: 1, dir: 0 }); g.shape('M96 1010H118L112 1050H80Z', '#e8762c', { det: 1 }); g.shape('M146 1010H166L170 1050H134Z', '#e8762c', { det: 1 });
  for (let i = 0; i < 26; i++) F(80 + r() * 100, 850 + r() * 140, 1.45 - (r() - .3) * .6, 44, 11, ['#fffdf0', '#cfdad4', '#ffeec4'][i % 3], { h: 1 });
  t.save(); t.fillStyle = '#12222e'; t.beginPath(); t.arc(120, 712, 5.5, 0, 7); t.fill(); t.strokeStyle = '#7a2b2e'; t.lineWidth = 4; t.beginPath(); t.moveTo(106, 782); t.quadraticCurveTo(130, 800, 155, 782); t.moveTo(130, 792); t.lineTo(132, 812); t.stroke(); t.fillStyle = '#d99c22'; t.beginPath(); t.roundRect(124, 810, 17, 34, 6); t.fill(); t.fillStyle = '#ffe28a'; t.fillRect(127, 814, 4, 24); t.restore();
  t.save(); t.fillStyle = '#ffc98a'; t.font = 'italic 600 25px "Shantell Sans", cursive'; t.translate(54, 1160); t.rotate(-.03); t.fillText('My Watchman. Night 41.', 0, 0); t.restore();
  return g;
}
