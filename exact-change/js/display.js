// Sixteen characters of 5x7 dot matrix. Longer text scrolls through.
const F = { ' ': '0000000000', '!': '00005F0000', "'": '0005030000', '*': '14083E0814', '+': '08083E0808', ',': '0050300000', '-': '0808080808', '.': '0060600000', '/': '2010080402', ':': '0036360000', '?': '0201510906', '°': '0006090906', '>': '0041221408',
  0: '3E5149453E', 1: '00427F4000', 2: '4261514946', 3: '2141454B31', 4: '1814127F10', 5: '2745454539', 6: '3C4A494930', 7: '0171090503', 8: '3649494936', 9: '064949291E',
  A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941', F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F',
  N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543', 'Å': '782A2D2A78' };
const cols = ch => (F[ch] || F['?']).match(/../g).map(h => parseInt(h, 16));
export function drawDisplay(g, x, y, w, h, str, t, on, tint) {
  const s = str.toUpperCase(), long = s.length > 16, n = 16 * 6 - 1, px = Math.min((w * .94) / n, (h * .72) / 7), ox = x + (w - px * n) / 2, oy = y + (h - px * 7) / 2;
  const off = long ? Math.floor(Math.max(0, t - .5) * 34) : Math.floor((16 - s.length) / 2) * -6;
  const d = px * .84; g.fillStyle = 'rgba(11,58,74,.09)'; g.beginPath(); for (let c = 0; c < n; c++) if (c % 6 < 5) g.rect(ox + c * px, oy, d, px * 7); g.fill();
  if (!on) return; g.fillStyle = tint; g.beginPath();
  for (let c = 0; c < n; c++) { const k = c + off, i = Math.floor(k / 6), j = k - i * 6; if (j > 4 || i < 0 || i >= s.length) continue; const bits = cols(s[i])[j]; for (let r = 0; r < 7; r++) if (bits >> r & 1) g.rect(ox + c * px, oy + r * px, d, d); }
  g.fill();
}
export const showTime = s => s.length > 16 ? .7 + (s.length * 6) / 34 : 1.7;
