// Painted flats. Each act is a stack of cut paper, prerendered with real soft shadows between the layers.
const TAU = Math.PI * 2;
const seeded = s => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
export const ACTS = [
  { name: 'Act one, the seaside', floor: ['#ffc07f', '#f0a25e'], line: '#c9722f', light: '255,244,190', dim: 'rgba(20,70,90,', shade: '#1b5866', sky: '#bfe9ea' },
  { name: 'Act two, a wood in the rain', floor: ['#8fb08a', '#6d9272'], line: '#3f6a55', light: '214,255,232', dim: 'rgba(4,40,44,', shade: '#062a2c', sky: '#1a5c62' },
  { name: 'Act three, the drawing room', floor: ['#ffe9dc', '#e2435a'], line: '#a82742', light: '255,226,170', dim: 'rgba(80,10,40,', shade: '#7a1c36', sky: '#ff9a7d' },
  { name: 'Act four, the moon', floor: ['#eef1f3', '#cbd5de'], line: '#93a4b5', light: '226,238,255', dim: 'rgba(10,18,60,', shade: '#101a4c', sky: '#1c2a6b' },
];
const sheet = (g, fill, path, blur = 16, dy = 7) => { g.save(); g.shadowColor = 'rgba(30,6,20,.42)'; g.shadowBlur = blur; g.shadowOffsetY = dy; g.shadowOffsetX = 3; g.fillStyle = fill; g.beginPath(); path(); g.fill(); g.restore(); g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1.4; g.beginPath(); path(); g.stroke(); };

export function paintAct(n, G) { // three layers, back to front, drawn in virtual units
  const { W, x0, x1, back, floor } = G, w = x1 - x0, mid = W / 2, S = Math.min(1, w / 900), hz = back;
  const wave = (g, y, amp, len, fill, ph) => sheet(g, fill, () => { g.moveTo(-60, floor); g.lineTo(-60, y); for (let x = -60 + ph; x < W + 80; x += len) g.quadraticCurveTo(x + len / 2, y - amp, x + len, y); g.lineTo(W + 80, floor); g.closePath(); });
  const cloud = (g, x, y, s, c = '#fff') => sheet(g, c, () => { g.moveTo(x - 60 * s, y); g.arc(x - 40 * s, y - 8 * s, 20 * s, Math.PI * 0.8, Math.PI * 1.7); g.arc(x - 6 * s, y - 24 * s, 28 * s, Math.PI * 1.1, Math.PI * 1.95); g.arc(x + 34 * s, y - 10 * s, 22 * s, Math.PI * 1.4, Math.PI * 0.2); g.closePath(); }, 12, 6);
  const A = [
    [g => {
      g.fillStyle = '#bfe9ea'; g.fillRect(-80, 0, W + 160, floor); sheet(g, '#ffe14a', () => g.arc(mid + w * 0.17, 208, 66 * Math.max(S, 0.7), 0, TAU));
      for (let i = 0; i < 16; i++) { g.save(); g.translate(mid + w * 0.17, 208); g.rotate((i / 16) * TAU); sheet(g, '#ffb43a', () => { g.moveTo(-6, -80 * S - 8); g.lineTo(0, -116 * S - 8); g.lineTo(6, -80 * S - 8); g.closePath(); }, 6, 3); g.restore(); }
      cloud(g, mid - w * 0.24, 190, 1.1 * S + 0.2); cloud(g, mid + w * 0.36, 260, 0.8 * S + 0.1);
    }, g => {
      wave(g, hz - 74, 14, 70, '#1f8c96', 0); sheet(g, '#ffffff', () => { const x = mid - w * 0.12, y = hz - 72; g.moveTo(x, y - 86 * S); g.lineTo(x + 46 * S, y - 14); g.lineTo(x, y - 14); g.closePath(); g.moveTo(x - 5, y - 74 * S); g.lineTo(x - 5, y - 14); g.lineTo(x - 30 * S, y - 14); g.closePath(); }); sheet(g, '#ee4b2b', () => { const x = mid - w * 0.12, y = hz - 72; g.moveTo(x - 42 * S, y - 9); g.lineTo(x + 54 * S, y - 9); g.lineTo(x + 36 * S, y + 16); g.lineTo(x - 28 * S, y + 16); g.closePath(); });
      wave(g, hz - 46, 16, 84, '#37adb0', -30); wave(g, hz - 14, 15, 96, '#8ad8d2', -12);
    }, g => {
      const hut = (x, c, s) => { const b = floor - 44, t = 238; sheet(g, '#fff', () => { g.moveTo(x - 62 * s, b); g.lineTo(x - 62 * s, t); g.lineTo(x, t - 66); g.lineTo(x + 62 * s, t); g.lineTo(x + 62 * s, b); g.closePath(); }, 26, 10); g.fillStyle = c; for (let i = 0; i < 4; i++) g.fillRect(x + (-62 + i * 34) * s, t + 3, 17 * s, b - t - 4); sheet(g, c, () => { g.moveTo(x - 76 * s, t + 10); g.lineTo(x, t - 78); g.lineTo(x + 76 * s, t + 10); g.lineTo(x + 64 * s, t + 18); g.lineTo(x, t - 52); g.lineTo(x - 64 * s, t + 18); g.closePath(); }, 10, 5); };
      hut(x0 + 12, '#ff7a30', 0.55 + S * 0.5); hut(x1 - 12, '#d42657', 0.55 + S * 0.5);
    }],
    [g => {
      g.fillStyle = '#1a5c62'; g.fillRect(-80, 0, W + 160, floor); sheet(g, '#d9f5d0', () => g.arc(mid - w * 0.2, 200, 48, 0, TAU), 40, 0); const r = seeded(7); g.strokeStyle = 'rgba(217,245,208,.4)'; g.lineWidth = 2; for (let i = 0; i < 90; i++) { const x = r() * W, y = 60 + r() * 380; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 6, y + 22); g.stroke(); }
    }, g => {
      const r = seeded(11); for (let L = 0; L < 2; L++) for (let i = 0; i < 9; i++) { const x = x0 + ((i + (L ? 0.5 : 0)) / 8) * w, h = 180 + r() * 110 - L * 50; sheet(g, L ? '#3f9a7c' : '#24776d', () => { const b = hz + 10; g.moveTo(x - 7, b); for (let q = 0; q < 4; q++) { const y = b - 30 - (h / 4) * q, ww = 58 - q * 12; g.lineTo(x - ww, y); g.lineTo(x - ww * 0.42, y - h / 5); } g.lineTo(x, b - h - 34); for (let q = 3; q >= 0; q--) { const y = b - 30 - (h / 4) * q, ww = 58 - q * 12; g.lineTo(x + ww * 0.42, y - h / 5); g.lineTo(x + ww, y); } g.lineTo(x + 7, b); g.closePath(); }); }
    }, g => {
      const tree = (x, d) => { sheet(g, '#0d3d40', () => { g.moveTo(x - 60 * d, floor); g.bezierCurveTo(x - 20 * d, floor - 100, x - 26 * d, 260, x - 40 * d, 60); g.lineTo(x + 44 * d, 60); g.bezierCurveTo(x + 24 * d, 180, x + 60 * d, 200, x + 128 * d * (0.4 + S * 0.6), 190); g.bezierCurveTo(x + 70 * d, 226, x + 40 * d, 260, x + 36 * d, 330); g.bezierCurveTo(x + 36 * d, 420, x + 50 * d, floor - 50, x + 78 * d, floor - 40); g.closePath(); }, 28, 8); sheet(g, '#d9f5d0', () => g.ellipse(x + 16 * d, 306, 13, 19, 0, 0, TAU), 4, 2); g.fillStyle = '#0d3d40'; g.beginPath(); g.arc(x + 12 * d, 304, 4, 0, TAU); g.arc(x + 20 * d, 304, 4, 0, TAU); g.fill(); };
      tree(x0 - 4, 1); tree(x1 + 4, -1);
    }],
    [g => {
      g.fillStyle = '#ff9a7d'; g.fillRect(-80, 0, W + 160, floor); g.fillStyle = '#ffb096'; for (let x = 0; x < W; x += 58) g.fillRect(x, 0, 29, floor); g.fillStyle = '#d9506a'; for (let x = 14; x < W; x += 58) for (let y = 110; y < 420; y += 56) { g.beginPath(); g.ellipse(x, y, 5, 11, 0.4, 0, TAU); g.ellipse(x + 8, y + 3, 4, 9, 1.1, 0, TAU); g.fill(); }
    }, g => {
      const ww = 96 * (0.5 + S * 0.5), x = mid; sheet(g, '#fff', () => g.rect(x - ww, 128, ww * 2, 214), 20, 8); g.fillStyle = '#173f6b'; g.fillRect(x - ww + 13, 141, ww * 2 - 26, 188); g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(x + ww * 0.4, 190, 20, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(x - 4, 141, 8, 188); g.fillRect(x - ww + 13, 230, ww * 2 - 26, 8);
      sheet(g, '#a82742', () => g.rect(-80, hz - 72, W + 160, 90)); g.fillStyle = '#c43a53'; for (let q = -80; q < W + 80; q += 92) g.fillRect(q + 10, hz - 58, 72, 46);
      const l = mid + w * 0.3; sheet(g, '#ffe14a', () => g.ellipse(l, 226, 40 * S + 6, 52 * S + 6, 0, 0, TAU)); g.fillStyle = '#ff9a7d'; g.beginPath(); g.ellipse(l, 226, 28 * S + 4, 39 * S + 4, 0, 0, TAU); g.fill(); g.fillStyle = '#3b1426'; g.beginPath(); g.arc(l, 216, 11 * S + 3, 0, TAU); g.ellipse(l, 250, 20 * S + 3, 17 * S, 0, Math.PI, TAU); g.fill();
    }, g => {
      const door = (x, d) => { sheet(g, '#26707a', () => g.rect(x - 58, 150, 116, floor - 194), 28, 10); g.fillStyle = '#1b5560'; g.fillRect(x - 42, 172, 84, 110); g.fillRect(x - 42, 302, 84, 104); sheet(g, '#ffe14a', () => g.arc(x + 44 * d, 304, 6, 0, TAU), 5, 3); sheet(g, '#fff', () => { g.moveTo(x - 74, 152); g.lineTo(x, 116); g.lineTo(x + 74, 152); g.closePath(); }, 12, 5); }; door(x0 + 8, 1); door(x1 - 8, -1);
    }],
    [g => {
      g.fillStyle = '#1c2a6b'; g.fillRect(-80, 0, W + 160, floor); const r = seeded(5); for (let i = 0; i < 40; i++) { const x = x0 + r() * w, y = 70 + r() * 320, q = 3 + r() * 6; g.fillStyle = i % 5 ? '#dfe9ff' : '#ffe14a'; g.beginPath(); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU, R = k % 2 ? q * 0.3 : q; g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } g.fill(); }
      const ex = mid + w * 0.2, R = 62 * (0.4 + S * 0.6); sheet(g, '#3fb3c4', () => g.arc(ex, 206, R, 0, TAU), 40, 0); g.save(); g.beginPath(); g.arc(ex, 206, R, 0, TAU); g.clip(); g.fillStyle = '#8fd48b'; g.beginPath(); g.ellipse(ex - R * 0.4, 206 - R * 0.3, R * 0.5, R * 0.3, 0.5, 0, TAU); g.ellipse(ex + R * 0.4, 206 + R * 0.4, R * 0.45, R * 0.3, -0.6, 0, TAU); g.fill(); g.restore();
    }, g => {
      const hill = (y, a, c, p) => sheet(g, c, () => { g.moveTo(-80, floor); for (let x = -80; x <= W + 80; x += 12) g.lineTo(x, y - a * Math.sin((x + p) / 130) - a * 0.4 * Math.sin((x + p) / 47)); g.lineTo(W + 80, floor); g.closePath(); }); hill(hz - 58, 30, '#8295c9', 0); hill(hz - 20, 18, '#b3c1df', 190); g.fillStyle = 'rgba(80,96,150,.45)'; for (const [q, z] of [[0.2, 30], [0.5, 20], [0.78, 36]]) { g.beginPath(); g.ellipse(x0 + q * w, hz - 6, z, z * 0.28, 0, 0, TAU); g.fill(); }
    }, g => {
      const b = floor - 44, x = x0 + 20, y = x1 - 14; sheet(g, '#f4f6fa', () => { g.moveTo(x - 36, b); g.lineTo(x - 36, 250); g.quadraticCurveTo(x - 34, 176, x, 130); g.quadraticCurveTo(x + 34, 176, x + 36, 250); g.lineTo(x + 36, b); g.closePath(); }, 28, 8); sheet(g, '#ee4b2b', () => { g.moveTo(x + 36, 340); g.lineTo(x + 72, b); g.lineTo(x + 36, b - 20); g.closePath(); }, 10, 4); sheet(g, '#ee4b2b', () => { g.moveTo(x - 30, 200); g.quadraticCurveTo(x - 20, 156, x, 130); g.quadraticCurveTo(x + 20, 156, x + 30, 200); g.closePath(); }, 6, 3); sheet(g, '#3fb3c4', () => g.arc(x, 250, 16, 0, TAU), 6, 3);
      sheet(g, '#7485bd', () => { g.moveTo(y - 80, b); g.lineTo(y - 56, 330); g.lineTo(y - 30, 350); g.lineTo(y - 12, 200); g.lineTo(y + 80, 160); g.lineTo(y + 80, b); g.closePath(); }, 28, 8); sheet(g, '#ff7a30', () => { g.moveTo(y - 54, 262); g.lineTo(y - 14, 274); g.lineTo(y - 54, 290); g.closePath(); }, 6, 3); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.moveTo(y - 55, 260); g.lineTo(y - 55, 332); g.stroke();
    }],
  ];
  return A[n];
}

export function paintFloor(g, n, G) {
  const { W, back, floor } = G, A = ACTS[n], mid = W / 2, P = 26;
  g.fillStyle = A.floor[0]; g.fillRect(-80, back, W + 160, floor - back + 20);
  for (let i = -P; i < P; i++) { const f = q => mid + i * 34 * q; if (i % 2) { g.fillStyle = A.floor[1]; g.beginPath(); g.moveTo(f(1), back); g.lineTo(f(1) + 34, back); g.lineTo(f(1.75) + 34 * 1.75, floor + 20); g.lineTo(f(1.75), floor + 20); g.fill(); } }
  if (n === 2) { g.globalCompositeOperation = 'source-atop'; let y = back; for (let k = 0; k < 5; k++) { const h = 12 + k * 7; if (k % 2) for (let i = -P; i < P; i++) { const s = (yy) => 1 + (0.75 * (yy - back)) / (floor + 20 - back); g.fillStyle = A.floor[i % 2 ? 0 : 1]; g.beginPath(); g.moveTo(mid + i * 34 * s(y), y); g.lineTo(mid + (i + 1) * 34 * s(y), y); g.lineTo(mid + (i + 1) * 34 * s(y + h), y + h); g.lineTo(mid + i * 34 * s(y + h), y + h); g.fill(); } y += h; } g.globalCompositeOperation = 'source-over'; }
  const gr = g.createLinearGradient(0, back, 0, back + 60); gr.addColorStop(0, 'rgba(30,6,20,.42)'); gr.addColorStop(1, 'rgba(30,6,20,0)'); g.fillStyle = gr; g.fillRect(-80, back, W + 160, 60);
}

export function archPath(g, G, k = 0) { const { x0, x1, top, floor, W } = G, a = x0 - k, b = x1 + k, t = top - k; g.moveTo(a, floor + k * 0.4); g.lineTo(a, t + 130); g.bezierCurveTo(a, t + 64, a + 34, t + 48, a + 74, t + 44); g.bezierCurveTo(a + 130, t + 34, W / 2 - 90, t, W / 2, t); g.bezierCurveTo(W / 2 + 90, t, b - 130, t + 34, b - 74, t + 44); g.bezierCurveTo(b - 34, t + 48, b, t + 64, b, t + 130); g.lineTo(b, floor + k * 0.4); g.closePath(); }

export function paintProscenium(g, G, font) {
  const { W, H, x0, x1, top, floor, p } = G, WALL = '#8fd0bd';
  const board = (fill, k, blur, trim) => { g.save(); g.shadowColor = 'rgba(30,6,20,.5)'; g.shadowBlur = blur; g.shadowOffsetY = 9; g.shadowOffsetX = 4; g.fillStyle = fill; g.beginPath(); g.rect(-60, -60, W + 120, H + 120); archPath(g, G, k); g.fill('evenodd'); g.restore(); if (trim) { g.strokeStyle = trim; g.lineWidth = 2; g.beginPath(); archPath(g, G, k); g.stroke(); } };
  board('#3b1426', 0, 34, '#6d2f4a'); board('#ff7a30', p * 0.14, 14, '#ffc19a'); board('#ffffff', p * 0.32, 14, '#ffffff');
  // scalloped paper edge
  g.save(); g.beginPath(); g.rect(-60, -60, W + 120, floor + 60); g.clip(); board('#8fd0bd', p * 0.62, 18, '#d6f3e8'); g.restore();
  if (x0 - p > 40) for (let y = 236; y < floor - 60; y += 46) for (const x of [x0 - p * 0.9 - 8, x1 + p * 0.9 + 8]) { sheet(g, '#c9efe2', () => { g.moveTo(x, y - 17); g.quadraticCurveTo(x + 13, y, x, y + 17); g.quadraticCurveTo(x - 13, y, x, y - 17); }, 5, 3); }
  // apron and the footlight trough
  sheet(g, '#3b1426', () => g.rect(-60, floor - 2, W + 120, H), 18, -4); sheet(g, '#ff7a30', () => g.rect(x0 - p * 0.75, floor - 6, x1 - x0 + p * 1.5, 13), 8, 4); g.fillStyle = '#fff'; g.fillRect(x0 - p * 0.75, floor - 6, x1 - x0 + p * 1.5, 2.5);
  // sign
  const mid = W / 2, sw = Math.min(176, (x1 - x0) * 0.36); sheet(g, '#ee4b2b', () => { g.moveTo(mid - sw - 20, 10); g.lineTo(mid + sw + 20, 10); g.lineTo(mid + sw + 6, 34); g.lineTo(mid + sw + 20, 60); g.lineTo(mid - sw - 20, 60); g.lineTo(mid - sw - 6, 34); g.closePath(); }, 14, 6);
  sheet(g, '#ffffff', () => { g.moveTo(mid - sw, 4); g.quadraticCurveTo(mid, -8, mid + sw, 4); g.lineTo(mid + sw, 66); g.quadraticCurveTo(mid, 80, mid - sw, 66); g.closePath(); }, 16, 7);
  g.fillStyle = '#3b1426'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `400 ${sw * 0.335}px ${font}`; g.fillText('Understudy', mid, 38);
}
