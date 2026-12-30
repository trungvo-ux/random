// What is on the coils: name, colours, how it opens, how it is drawn at opening progress p, and what is left afterwards.
// Packages are drawn round 0,0 in a space of roughly 100 by 130.
import { rr, rect, circ, ell, poly, line, path, text, at, lerp, inv, smooth, clamp, TAU, alpha, outBack } from './draw.js';
const shine = (g, x, y, w, h, a = .22) => rect(g, x, y, w, h, `rgba(255,255,255,${a})`), dark = (g, x, y, w, h, a = .13) => rect(g, x, y, w, h, `rgba(8,30,50,${a})`);
const zig = (x0, x1, y, n, a) => Array.from({ length: n + 1 }, (_, i) => [lerp(x0, x1, i / n), y + (i % 2 ? a : -a)]);

export const PRODUCTS = {
  A1: { k: 1, name: 'THE LAST FOUR MINUTES OF A SUNDAY', w: 78, h: 114, stick: .3, bg: '#F2A33A', ink: '#1D2F6F', font: '"Abril Fatface"', paper: ['#1D2F6F', '#F2A33A', '#FFF3DC'], word: 'SUN',
    open: { kind: 'path', pts: [[-36, -40], [36, -40]], sound: 'tear' },
    pack(g, p) {
      const tx = lerp(-39, 39, p), top = zig(-39, 39, -40, 26, 1.3);
      const face = () => { rect(g, -39, -57, 78, 114, '#1D2F6F'); circ(g, 0, 22, 27, '#F2A33A'); rect(g, -39, 22, 78, 35, '#1D2F6F'); for (let i = 0; i < 5; i++) rect(g, -27 + i * 3.6, 25 + i * 5, 54 - i * 7.2, 2.4, '#F2A33A');
        text(g, 'the last four minutes of a', 0, -26, 6.4, '"Abril Fatface"', '#FFF3DC', { maxW: 70 }); text(g, 'Sunday', 0, -6, 21, '"Abril Fatface"', '#FFF3DC', { maxW: 70 }); rect(g, -39, -57, 78, 7, '#F2A33A'); for (let i = 0; i < 26; i++) dark(g, -39 + i * 3, -57, 1.2, 7, .16); shine(g, -34, -50, 4, 107, .12); dark(g, 33, -50, 6, 107, .18); };
      g.save(); g.beginPath(); g.moveTo(-39, 57); top.forEach(q => g.lineTo(...q)); g.lineTo(39, 57); g.closePath(); g.clip(); face(); g.restore();
      if (p > .02) { g.save(); g.beginPath(); g.rect(-39, -41, tx + 39, 3); g.fillStyle = '#FFF3DC'; g.fill(); g.restore(); }
      g.save(); g.beginPath(); g.rect(tx, -58, 80, 18); g.clip(); face(); g.restore();
      if (p > 0) at(g, tx, -41, .75 * Math.min(1, p * 2.4), 1, 1, () => { g.save(); g.beginPath(); g.rect(-(tx + 39), -17, tx + 39, 17); g.clip(); g.translate(-tx, 41); face(); g.restore(); });
      if (p === 0) line(g, [[-39, -40], [39, -40]], 'rgba(255,243,220,.5)', .8);
    },
    souvenir(g) { rr(g, -11, -24, 22, 24, 2, '#FFF3DC'); rr(g, -11, -24, 22, 7, 2, '#E8382C'); text(g, 'SUN', 0, -6, 9, '"Abril Fatface"', '#1D2F6F'); line(g, [[-6, -26], [-6, -21]], '#1D2F6F', 1.6); line(g, [[6, -26], [6, -21]], '#1D2F6F', 1.6); } },

  A2: { k: 1.1, name: 'A LIFT DOOR HELD OPEN', w: 76, h: 100, stick: .34, bg: '#9FD8C4', ink: '#17443E', font: '900 #px "Big Shoulders Display"', paper: ['#E9EFEA', '#17443E', '#FF5B3D'], word: 'LIFT',
    open: { kind: 'path', pts: [[0, -28], [0, -98]], sound: 'slide', back: 1 },
    pack(g, p) {
      const y = -p * 74; rr(g, -34, -46 + y, 68, 92, 2, '#FF5B3D'); rr(g, -29, -41 + y, 58, 82, 1, '#17443E'); for (const s of [-1, 1]) { rect(g, s < 0 ? -26 : 1, -36 + y, 25, 74, '#BFD0CB'); dark(g, s < 0 ? -4 : 1, -36 + y, 3, 74); } circ(g, 0, -42 + y, 5, '#FFF'); 
      rect(g, -38, -46, 76, 96, '#E9EFEA'); for (let i = 0; i < 12; i++) dark(g, -38 + i * 6.4, -46, .7, 96, .1);
      poly(g, [[-8, -28], [-8, -8], [-26, -18]], '#17443E'); poly(g, [[8, -28], [8, -8], [26, -18]], '#17443E');
      text(g, 'A LIFT DOOR', 0, 18, 18, '900 #px "Big Shoulders Display"', '#17443E', { maxW: 66 }); text(g, 'HELD OPEN', 0, 37, 21, '900 #px "Big Shoulders Display"', '#FF5B3D', { maxW: 66 }); rect(g, -38, 43, 76, 7, '#17443E'); dark(g, 31, -46, 7, 96);
      g.beginPath(); g.arc(0, -46, 7, 0, Math.PI); g.fillStyle = '#17443E'; g.fill();
    },
    souvenir(g) { poly(g, [[-7, -10], [7, -10], [5, 0], [-5, 0]], '#FF5B3D'); for (const [a, l] of [[-.8, 15], [-.3, 20], [.25, 22], [.8, 16]]) at(g, 0, -10, a, 1, 1, () => ell(g, 0, -l / 2, 3, l / 2, '#17443E')); } },

  A3: { k: 1, name: "SOMEBODY ELSE'S UMBRELLA", w: 34, h: 122, stick: .42, bg: '#2F6F8F', ink: '#FFF', font: '"Oleo Script"', paper: ['#E8382C', '#F6C9CF', '#0B3A4A'], word: 'not yours',
    open: { kind: 'path', pts: [[-17, -38], [20, -28], [-20, -14], [20, 0], [-20, 14], [20, 28], [-6, 42]], sound: 'ribbon' },
    pack(g, p) {
      const f = smooth(inv(.75, 1, p)) * 9; line(g, [[0, -61], [0, 46]], '#0B3A4A', 2.4); path(g, 'M0 44V54Q0 61 7 61T14 54', null, '#C98A3E', 5);
      poly(g, [[0, -55], [14 + f, 34], [7 + f, 40], [0, 34], [-7 - f, 40], [-14 - f, 34]], '#E8382C'); poly(g, [[0, -55], [3, 36], [-5, 38]], '#B9231F'); poly(g, [[4, -40], [14 + f, 34], [9 + f, 38]], '#FF6A54');
      const n = 6; for (let i = Math.floor(p * n); i < n; i++) { const y = -33 + i * 13, k = 6 + i * 1.7, c = clamp(p * n - i); g.globalAlpha = 1 - c * .5; poly(g, [[-k, y - 5], [k, y], [lerp(k, -k, 1 - c), y + 7], [-k, y + 3]], '#F6C9CF'); g.globalAlpha = 1; }
      if (p > .02) { const e = lerp(-30, 40, p); path(g, `M${10} ${e}q14 4 8 14t8 ${12 + p * 26}`, null, '#F6C9CF', 6); }
      at(g, 1, 4, -1.47, 1, 1, () => text(g, "Somebody else's umbrella", 0, 4, 11, '"Oleo Script"', '#FFF', { maxW: 68 }));
    },
    souvenir(g) { line(g, [[0, -34], [0, -5]], '#0B3A4A', 2); path(g, 'M0 -6v3q0 3 3 3t3 -3', null, '#C98A3E', 2.4); path(g, 'M-17 -20Q-14 -34 0 -34T17 -20Q12 -24 8 -20Q4 -24 0 -20Q-4 -24 -8 -20Q-12 -24 -17 -20Z', '#E8382C'); } },

  A4: { k: 1.4, name: 'BEING RIGHT, QUIETLY', w: 62, h: 74, stick: .22, bg: '#D8D2EE'.replace('D8D2EE', 'DDE6D2'), ink: '#2E4636', font: 'italic 500 #px "EB Garamond"', paper: ['#5E7A63', '#F4F3EA', '#2E4636'], word: 'hm.',
    open: { kind: 'path', pts: [[24, 20], [-30, -26]], sound: 'peel' },
    pack(g, p) {
      rr(g, -31, -37, 62, 74, 3, '#5E7A63'); rect(g, -31, -37, 62, 5, '#4C6651'); dark(g, 25, -32, 6, 69); path(g, 'M-8 2l6 7 11-15', null, 'rgba(244,243,234,.75)', 2);
      const L = -25, T0 = -20, W = 50, H = 40, d = [-.72, -.69], s = lerp(-1, 72, p), fx = 25 + d[0] * s, fy = 20 + d[1] * s; if (p >= 1) return;
      const half = side => { const n = [d[0] * side, d[1] * side], t = [-d[1], d[0]]; g.beginPath(); g.moveTo(fx + t[0] * 200, fy + t[1] * 200); g.lineTo(fx - t[0] * 200, fy - t[1] * 200); g.lineTo(fx - t[0] * 200 + n[0] * 300, fy - t[1] * 200 + n[1] * 300); g.lineTo(fx + t[0] * 200 + n[0] * 300, fy + t[1] * 200 + n[1] * 300); g.closePath(); };
      g.save(); half(1); g.clip(); rect(g, L, T0, W, H, '#F4F3EA'); text(g, 'Being right,', 0, -2, 9, 'italic 500 #px "EB Garamond"', '#2E4636'); text(g, 'quietly', 0, 7, 7, 'italic 500 #px "EB Garamond"', '#2E4636');
      if (p > .01) { const k = d[0] * fx + d[1] * fy; dark(g, fx - 60, fy - 60, 0, 0); g.transform(1 - 2 * d[0] * d[0], -2 * d[0] * d[1], -2 * d[0] * d[1], 1 - 2 * d[1] * d[1], 2 * k * d[0], 2 * k * d[1]); g.save(); g.shadowColor = 'rgba(0,30,20,.4)'; g.shadowBlur = 8; rect(g, L, T0, W, H, '#FFFFFF'); g.restore(); } g.restore();
    },
    souvenir(g) { path(g, 'M-14 -26h28v17h-14l-7 9v-9h-7z', '#F4F3EA'); path(g, 'M-14 -26h28v17h-14l-7 9v-9h-7z', null, '#2E4636', 1.4); } },

  B1: { k: 1.1, name: 'THE PAUSE BEFORE A SPRING OVERSHOOTS', w: 60, h: 102, stick: .28, bg: '#FF6F59', ink: '#FFF6E0', font: '"Bungee"', paper: ['#35B6A6', '#FFF6E0', '#FF6F59'], word: 'BOI',
    open: { kind: 'turn', turns: 1.6, sound: 'ratchet' },
    pack(g, p, t = 0) {
      const pop = p >= 1 ? 1 : 0, ly = -44 - p * 9 - pop * 60; if (p > .5) { line(g, Array.from({ length: 15 }, (_, i) => [(i % 2 ? 15 : -15), -40 - i * (p * 1 + pop * 6)]), '#0B3A4A', 3); }
      rect(g, -28, -42, 56, 88, '#35B6A6'); ell(g, 0, 46, 28, 5, '#2A9486'); for (let i = 0; i < 4; i++) path(g, `M-28 ${-28 + i * 7}q14 ${-9 + i} 28 0t28 0`, null, '#FFF6E0', 2);
      rect(g, -28, 0, 56, 36, '#FFF6E0'); text(g, 'the', -23, 9, 6, '"Bungee"', '#0B3A4A', { align: 'left' }); text(g, 'PAUSE', 0, 21, 14, '"Bungee"', '#FF6F59', { maxW: 50 }); text(g, 'before a spring', 0, 27.5, 5, '"Bungee"', '#0B3A4A', { maxW: 48 }); text(g, 'OVERSHOOTS', 0, 34, 6, '"Bungee"', '#0B3A4A', { maxW: 48 }); shine(g, -24, -42, 5, 88, .3); dark(g, 18, -42, 10, 88);
      at(g, pop * 22, ly, pop * .5, 1, 1, () => { rect(g, -30, -5, 60, 12, '#FFD02E'); ell(g, 0, -5, 30, 5, '#FFE27A'); for (let i = 0; i < 9; i++) { const a = (i / 9 + p * 1.6 / 1) % 1 * Math.PI; line(g, [[-Math.cos(a) * 30, -2 + Math.sin(a) * 4], [-Math.cos(a) * 30, 5 + Math.sin(a) * 2]], '#C79A10', 1.4); } });
    },
    souvenir(g, t = 0) { const s = Math.sin(t * 5) * 1.5; line(g, Array.from({ length: 9 }, (_, i) => [i % 2 ? 6 : -6, -i * (2 + s * .1)]), '#0B3A4A', 2); circ(g, 0, -23 - s, 6.5, '#FF6F59'); } },

  B2: { k: 1.3, name: 'THE FIRST FOOTPRINT IN SNOW', w: 88, h: 82, stick: .36, bg: '#E3EEF4', ink: '#2D5D86', font: '"Londrina Solid"', paper: ['#F7FBFD', '#2D5D86', '#BBD6E6'], word: 'ONE',
    open: { kind: 'press', secs: 1.3, sound: 'squeeze' },
    pack(g, p) {
      const b = p >= 1 ? -.22 : p * .16, W = 44 * (1 + b * .3), H = 40 * (1 + b); g.beginPath(); g.moveTo(-W, -H); g.quadraticCurveTo(0, -H * (.86 - b), W, -H); g.quadraticCurveTo(W * (.86 + b), 0, W, H); g.quadraticCurveTo(0, H * (.86 - b), -W, H); g.quadraticCurveTo(-W * (.86 + b), 0, -W, -H); g.fillStyle = '#F7FBFD'; g.fill();
      for (let i = 0; i < 20; i++) { const x = -W * .93 + i * W * .098; rect(g, x, -H * .97, 1.3, 8, '#BBD6E6'); rect(g, x, H * .97 - 8, 1.3, 8, '#BBD6E6'); }
      ell(g, 26, -8, 6 + p * 5, 16 + p * 4, 'rgba(187,214,230,.7)', -.4); if (p >= 1) { poly(g, [[-30, -36], [-12, -14], [2, -30], [16, -10], [30, -36]], '#2D5D86'); return; }
      text(g, 'FIRST', -5, -3, 27, '"Londrina Solid"', '#2D5D86', { maxW: 60 }); text(g, 'FOOTPRINT', 0, 13, 17, '"Londrina Solid"', '#2D5D86', { maxW: 64 }); text(g, 'in snow. contains one.', 0, 22, 7.5, '"Londrina Solid"', '#6E9CBD', { maxW: 58 });
    },
    souvenir(g) { path(g, 'M-7 -26h11v13q8 1 9 7v3h-20z', '#2D5D86'); rect(g, -8, -4, 22, 4, '#0B3A4A'); rect(g, -8, -27, 13, 5, '#F7FBFD'); } },

  B3: { k: 1.42, name: 'THE COLD SIDE OF THE PILLOW', w: 92, h: 72, stick: .4, bg: '#FF8E6E', ink: '#FFF', font: '"Modak"', paper: ['#8CCBEA', '#FFFFFF', '#2C6FB0'], word: 'brr',
    open: { kind: 'path', pts: [[-38, -20], [38, -20]], sound: 'zip', back: 0 },
    pack(g, p) {
      path(g, 'M-44 -33Q0 -39 44 -33Q49 0 44 34Q0 39 -44 34Q-49 0 -44 -33Z', '#8CCBEA'); path(g, 'M-40 28Q0 34 40 28', null, '#6FB2D6', 2); g.save(); g.globalAlpha = .45; for (const [x, y, r] of [[-36, -6, .4], [34, 20, -.5], [36, -4, .2]]) at(g, x, y, r, 1, 1, () => line(g, [[-5, 0], [6, 2]], '#5DA3CB', 2)); g.restore();
      text(g, 'the', -31, 3, 10, '"Modak"', '#2C6FB0'); text(g, 'COLD', 9, 12, 27, '"Modak"', '#FFF', { maxW: 52, stroke: '#2C6FB0', sw: 3 }); text(g, 'side of the pillow', 0, 24, 10, '"Modak"', '#2C6FB0', { maxW: 72 });
      const zx = lerp(-38, 38, p); if (p > 0) { g.beginPath(); g.moveTo(-40, -20); g.quadraticCurveTo(lerp(-40, zx, .4), -20 - 13 * p - 3, zx, -20); g.quadraticCurveTo(lerp(-40, zx, .4), -20 + 13 * p + 3, -40, -20); g.fillStyle = '#FFF'; g.fill(); g.strokeStyle = '#2C6FB0'; g.setLineDash([2, 1.6]); g.lineWidth = 2; g.stroke(); g.setLineDash([]); }
      g.setLineDash([1.6, 1.4]); line(g, [[zx, -20], [40, -20]], '#2C6FB0', 4, 'butt'); g.setLineDash([]); rr(g, zx - 4, -24, 8, 8, 2, '#FFD02E'); rr(g, zx - 2, -17, 4, 13, 2, '#FFD02E');
    },
    souvenir(g) { path(g, 'M-17 -20Q0 -24 17 -20Q20 -11 17 -1Q0 2 -17 -1Q-20 -11 -17 -20Z', '#FFF'); path(g, 'M-17 -6Q0 -2 17 -6L17 -1Q0 2 -17 -1Z', '#8CCBEA'); } },

  B4: { k: 1.45, name: 'APPLAUSE FROM ANOTHER ROOM', w: 100, h: 46, stick: .3, bg: '#8E2740', ink: '#FFE1B0', font: '"Ultra"', paper: ['#D62F3F', '#FFE1B0', '#0F5C4C'], word: 'BRAVO',
    open: { kind: 'pull', dist: 62, sound: 'crackle' },
    pack(g, p) {
      const s = p >= 1 ? 26 : p * 7; for (const d of [-1, 1]) at(g, d * s, 0, p >= 1 ? d * .12 : 0, d, 1, () => { poly(g, [[0, -17], [24, -17], [29, -8], [50, -21], [46, -10], [51, 0], [46, 10], [50, 21], [29, 8], [24, 17], [0, 17], ...(p >= 1 ? [[6, 10], [-3, 4], [5, -3], [-4, -10]] : [])], '#D62F3F'); poly(g, [[24, -17], [29, -8], [29, 8], [24, 17]], '#0F5C4C'); poly(g, [[50, -21], [46, -10], [51, 0], [46, 10], [50, 21], [44, 18], [44, -18]], '#FFE1B0'); shine(g, 0, -13, 23, 3, .25); dark(g, 0, 11, 24, 6); });
      if (p >= 1) { for (let i = 0; i < 9; i++) line(g, [[Math.cos(i * .7) * 8, Math.sin(i * .7) * 8], [Math.cos(i * .7) * 24, Math.sin(i * .7) * 24]], '#FFE1B0', 2.4); return; }
      const w = 42 + s * 2; rect(g, -w / 2, -13, w, 26, '#FFE1B0'); if (p > .05) for (let i = 0; i < 6; i++) line(g, [[-w / 2 + i * w / 5, -13], [-w / 2 + i * w / 5 + 2, 13]], `rgba(142,39,64,${p * .3})`, 1); text(g, 'APPLAUSE', 0, 1, 11, '"Ultra"', '#8E2740', { maxW: 39 }); text(g, 'from another room', 0, 8, 5, '"Ultra"', '#0F5C4C', { maxW: 38 });
    },
    souvenir(g) { path(g, 'M0 0Q-2 -10 1 -17', null, '#0F5C4C', 2); ell(g, -5, -8, 5, 2.4, '#0F5C4C', .5); circ(g, 1, -21, 7, '#D62F3F'); path(g, 'M-3 -22q4 -5 7 0t-5 3', null, '#8E1A2C', 1.5); } },

  C1: { k: 1.05, name: 'FINDING THE END OF THE TAPE', w: 78, h: 104, stick: .26, bg: '#CFE07A', ink: '#3A3A12', font: '"Bowlby One"', paper: ['#F04E23', '#CFE07A', '#FFF'], word: 'FOUND',
    open: { kind: 'path', pts: [[-29, -30], [-29, 42], [29, 42], [29, -30]], sound: 'snip' },
    pack(g, p) {
      rr(g, -39, -52, 78, 104, 5, '#F04E23'); circ(g, 0, -45, 3.4, '#0B3A4A'); text(g, 'FINDING THE', 0, -34, 8, '"Bowlby One"', '#FFF', { maxW: 64 }); text(g, 'END', 0, -14, 23, '"Bowlby One"', '#CFE07A', { maxW: 50 });
      const fall = p >= 1 ? 9 : 0; at(g, 0, 16 + fall, fall ? .1 : 0, 1, 1, () => { circ(g, 0, 0, 24, '#F0C987'); circ(g, 0, 0, 20, '#E2B268'); circ(g, 0, 0, 12, '#0B3A4A'); circ(g, 0, 0, 10, '#F04E23'); }); if (p < 1) { circ(g, 0, 16, 26, 'rgba(255,255,255,.2)'); path(g, 'M-18 4Q-10 -8 3 -7', null, 'rgba(255,255,255,.85)', 3); }
      text(g, 'of the tape', 0, 50, 6.5, '"Bowlby One"', '#FFF'); g.setLineDash([3, 3]); line(g, [[-29, -30], [-29, 42], [29, 42], [29, -30]], 'rgba(255,255,255,.8)', 1.1, 'butt'); g.setLineDash([]);
      const total = 202, d = p * total, pts = [[-29, -30]]; let h = [-29, -30, Math.PI / 2]; if (d > 0) { h = [-29, -30 + Math.min(72, d), Math.PI / 2]; pts.push([h[0], h[1]]); } if (d > 72) { h = [-29 + Math.min(58, d - 72), 42, 0]; pts.push([h[0], h[1]]); } if (d > 130) { h = [29, 42 - (d - 130), -Math.PI / 2]; pts.push([h[0], h[1]]); }
      line(g, pts, '#0B3A4A', 2.2, 'butt'); if (p < 1) at(g, h[0], h[1], h[2], 1, 1, () => { const o = .35 + .25 * Math.sin(d * .5); for (const s of [-1, 1]) at(g, 0, 0, s * o, 1, 1, () => { poly(g, [[0, 0], [17, -1.5], [17, 1.5]], '#E6EEF0'); circ(g, -10, s * 3, 5, '#0B3A4A'); circ(g, -10, s * 3, 2.6, '#F04E23'); }); });
    },
    souvenir(g) { circ(g, 0, -13, 13, '#E2B268'); circ(g, 0, -13, 7, '#F04E23'); circ(g, 0, -13, 5, '#FAD9C0'); path(g, 'M12 -11q3 8 -2 11h9', null, '#F0C987', 3); } },

  C2: { k: 1.36, name: 'THE RIGHT KEY, FIRST TRY', w: 98, h: 82, stick: .24, bg: '#1C5D6B', ink: '#FFD98A', font: '"Berkshire Swash"', paper: ['#F1C044', '#C5262C', '#D9E2E2'], word: 'click',
    open: { kind: 'turn', turns: 2.2, sound: 'wind' },
    pack(g, p) {
      g.save(); g.translate(0, -8); rr(g, -48, -30, 96, 63, 15, '#A9BABD'); rr(g, -48, -33, 96, 62, 15, '#DCE6E6'); rr(g, -43, -28, 86, 52, 11, '#2B4F57');
      g.save(); rr(g, -43, -28, 86, 52, 11); g.clip(); for (let i = 0; i < 4; i++) at(g, 0, -20 + i * 12.5, 0, 1, 1, () => { circ(g, -28, 0, 5, '#F1C044'); circ(g, -28, 0, 2, '#2B4F57'); rect(g, -23, -1.6, 48, 3.2, '#F1C044'); rect(g, 14, 0, 3, 5, '#F1C044'); rect(g, 20, 0, 3, 5, '#F1C044'); });
      const x = lerp(46, -44, p); g.beginPath(); g.rect(-50, -40, x + 50, 80); g.clip(); rr(g, -43, -28, 86, 52, 11, '#F1C044'); ell(g, -4, -2, 33, 20, '#C5262C'); text(g, 'The Right Key', -4, 0, 12, '"Berkshire Swash"', '#FFF', { maxW: 56 }); text(g, 'first try, in brine', -4, 9, 6.5, '"Berkshire Swash"', '#FFE9A8'); path(g, 'M-40 -14q5 -7 12 0q-7 7 -12 0zM22 14q5 -7 12 0q-7 7 -12 0z', '#2B4F57'); g.restore();
      const r = 4 + p * 8; rect(g, x - r, -31, r * 2, 58, '#D9A92C'); shine(g, x - r + 1, -31, r * .6, 58, .5); dark(g, x + r * .3, -31, r * .7, 58, .2);
      at(g, x, 30, 0, 1, 1, () => { rect(g, -1.6, -4, 3.2, 12, '#6E8488'); const c = Math.cos(p * 2.2 * TAU); g.save(); g.scale(Math.max(.18, Math.abs(c)), 1); ell(g, 0, 13, 9, 6, '#6E8488'); ell(g, 0, 13, 5, 2.8, '#1C5D6B'); g.restore(); }); g.restore();
    },
    souvenir(g) { circ(g, 0, -21, 7, '#F1C044'); circ(g, 0, -21, 3, '#C5262C'); rect(g, -1.6, -15, 3.2, 15, '#F1C044'); rect(g, 1, -5, 5, 2.6, '#F1C044'); rect(g, 1, -1.6, 4, 1.6, '#F1C044'); } },

  C3: { k: 1.18, name: 'ONE GOOD SNEEZE', w: 58, h: 94, stick: .32, bg: '#FFD23F', ink: '#4A2A7A'.replace('4A2A7A', '14513F'), font: '"Rammetto One"', paper: ['#14513F', '#FFD23F', '#F58FA8'], word: 'CHOO',
    open: { kind: 'shake', need: 2600, sound: 'rattle' },
    pack(g, p) {
      const o = p >= 1; rr(g, -27, -26, 54, 73, 8, '#14513F'); dark(g, 17, -18, 10, 57, .2); shine(g, -22, -20, 5, 62, .14); circ(g, 0, 8, 21, '#FFD23F'); text(g, 'one good', 0, 0, 7, '"Rammetto One"', '#14513F', { maxW: 32 }); text(g, 'SNEEZE', 0, 12, 12, '"Rammetto One"', '#E8382C', { maxW: 37 }); text(g, 'ground fine', 0, 19, 5, '"Rammetto One"', '#14513F');
      text(g, 'as needed', 0, 41, 6.4, '"Rammetto One"', '#F58FA8');
      at(g, o ? 20 : Math.sin(p * 90) * 1.2, -30 - p * 7 - (o ? 22 : 0), o ? .6 : Math.sin(p * 60) * .1, 1, 1, () => { path(g, 'M-24 5V-3Q-22 -17 0 -17T24 -3V5Z', '#F58FA8'); for (const [x, y] of [[-10, -8], [0, -11], [10, -8], [-5, -3], [5, -3]]) circ(g, x, y, 1.9, '#14513F'); });
    },
    souvenir(g) { path(g, 'M-12 0Q-15 -12 -5 -14Q-9 -24 0 -26Q3 -17 11 -15Q14 -6 12 0Z', '#FFF'); path(g, 'M-5 -14Q0 -10 0 0M4 -13Q8 -8 6 0', null, '#CFE0E4', 1.4); } },

  'Å': { k: 1.2, name: 'THE OTHER SIDE OF THE GLASS', w: 66, h: 92, stick: 0, bg: '#0E4A58', ink: '#F9BEC7', font: '"Chango"', paper: ['#CFE6EA', '#FFC71F', '#0B3A4A'], word: '',
    open: { kind: 'rub', need: 1500, sound: 'glass' },
    pack(g, p, t = 0, wiped) { // a small window that hangs by a ring. Somebody on the far side has breathed on it and written on it.
      g.beginPath(); g.arc(0, -52, 6, 0, TAU); g.strokeStyle = '#A8221B'; g.lineWidth = 4.6; g.stroke(); g.beginPath(); g.arc(-.4, -52.5, 6, 0, TAU); g.strokeStyle = '#E8382C'; g.lineWidth = 3.4; g.stroke();
      rr(g, -33, -46, 66, 92, 4, '#FFC71F'); g.save(); rr(g, -28, -41, 56, 82, 2, '#F9BEC7'); g.beginPath(); g.rect(-28, -41, 56, 82); g.clip(); circ(g, 15, -20, 7, '#FF5A3C'); rect(g, -28, 6, 56, 27, '#7FB3B8'); rect(g, -28, 22, 56, 19, '#C4CBC6');
      at(g, -4, 41, 0, 1.25, 1.25, () => { path(g, 'M-9 0Q-10 -22 0 -25T9 0Z', '#E8382C'); circ(g, 0, -27, 6, '#F3C5A2'); path(g, 'M-7 -26Q-7 -36 0 -36T7 -26Q0 -31 -7 -26Z', '#C92C23'); circ(g, -2.2, -26.5, .9, '#0B3A4A'); circ(g, 2.2, -26.5, .9, '#0B3A4A'); });
      if (wiped) wiped(g); else { g.globalAlpha = 1 - p; g.drawImage(breath(), -28, -41, 56, 82); g.globalAlpha = 1; } g.restore(); rect(g, -28, -41, 56, 2, 'rgba(120,80,0,.45)'); shine(g, -24, -41, 4, 82, .35);
    },
    souvenir(g) { path(g, 'M-9 0Q-10 -20 0 -22T9 0Z', '#E8382C'); circ(g, 0, -24, 6, '#F3C5A2'); path(g, 'M-7.5 -23Q-7 -34 0 -34T7.5 -23Q0 -28 -7.5 -23Z', '#E8382C'); circ(g, -2, -23, .9, '#0B3A4A'); circ(g, 2.4, -23, .9, '#0B3A4A'); path(g, 'M8 -12L15 -21', null, '#E8382C', 3.4); } },
};
// Breath on the glass, four pixels to a unit, with an Å drawn through it by a finger, running a little.
let fogged; export function breath() {
  if (fogged) return fogged; const c = fogged = document.createElement('canvas'); c.width = 224; c.height = 328; const f = c.getContext('2d'); const q = f.createLinearGradient(0, 0, 0, 328); q.addColorStop(0, 'rgba(222,238,240,.8)'); q.addColorStop(.55, 'rgba(222,238,240,.9)'); q.addColorStop(1, 'rgba(222,238,240,.72)'); f.fillStyle = q; f.fillRect(0, 0, 224, 328);
  f.globalCompositeOperation = 'destination-out'; f.lineCap = f.lineJoin = 'round'; f.lineWidth = 19; f.beginPath(); f.moveTo(60, 214); f.lineTo(112, 88); f.lineTo(162, 216); f.moveTo(80, 170); f.lineTo(146, 168); f.stroke(); f.lineWidth = 13; f.beginPath(); f.arc(112, 44, 20, 0, TAU); f.stroke();
  f.lineWidth = 6; f.beginPath(); for (const [x, y, l] of [[60, 214, 62], [163, 216, 34], [106, 168, 50], [125, 60, 18]]) { f.moveTo(x, y); f.lineTo(x, y + l); } f.stroke(); return c;
}
export const FONTS = ['Chango', 'Abril Fatface', '900 1px "Big Shoulders Display"', 'Oleo Script', 'italic 500 1px "EB Garamond"', 'Bungee', 'Londrina Solid', 'Modak', 'Ultra', 'Bowlby One', 'Berkshire Swash', 'Rammetto One', '600 1px "Barlow Condensed"'];

// An emptied wrapper: a crumpled thing in its own colours with half a word on it.
export function crumple(g, P, seed, r = 26) {
  let s = seed * 7919 + 13; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; const n = 9, out = []; for (let i = 0; i < n; i++) { const a = i / n * TAU, q = r * (.72 + rnd() * .36); out.push([Math.cos(a) * q * 1.2, Math.sin(a) * q * .8]); }
  poly(g, out, P.paper[0]); g.save(); poly(g, out); g.clip(); const c = [rnd() * 14 - 7, rnd() * 10 - 5]; poly(g, [c, out[1], out[2], out[3]], P.paper[1]); poly(g, [c, out[6], out[7]], P.paper[2]); text(g, P.word, 0, 6, 15, P.font, P.paper[1], { rot: rnd() * .8 - .4 });
  for (let i = 0; i < n; i++) if (i % 2) poly(g, [c, out[i], out[(i + 1) % n]], i % 4 === 1 ? 'rgba(255,255,255,.18)' : 'rgba(8,30,50,.2)'); g.restore();
}
