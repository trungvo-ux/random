// The poster's inks. Sky and snow move through four printings from first light to dusk as the duration grows.
// Pistachio, raspberry, bordeaux, butter, bottle green.
const KEYS = [
  [0, { sky: '#d3e8d6', band: '#e4f1dc', sun: '#fff3b0', far: '#aed0b4', farSnow: '#eef6e8', mid: '#5f9f83', midSnow: '#f3f8ef', midShade: '#cfe0d2', snow: '#ffffff', shade: '#e6dbea', deep: '#cdbcd9', tree: '#3a1238', treeLit: '#6b2a5c', title: '#3f1238', rock: '#4a1c44', fore: '#f4f5ee' }],
  [.5, { sky: '#c6da82', band: '#d9e79c', sun: '#ffe04f', far: '#94bd72', farSnow: '#eff4cf', mid: '#2f7a5c', midSnow: '#fdf1ea', midShade: '#e9b9c2', snow: '#fffdf8', shade: '#f8ccd3', deep: '#ec9fb1', tree: '#4a1230', treeLit: '#7d2348', title: '#4a1230', rock: '#5c1a3a', fore: '#fff4ef' }],
  [.6, { sky: '#f7dd86', band: '#fbe8a6', sun: '#fff6c4', far: '#c9b55a', farSnow: '#fff3cf', mid: '#b04a63', midSnow: '#fff0e2', midShade: '#eeb0b6', snow: '#fffaf2', shade: '#f8c6cd', deep: '#ea97ab', tree: '#46112f', treeLit: '#7a2147', title: '#5c1236', rock: '#5a1939', fore: '#fff1ea' }],
  [.7, { sky: '#f3a3b7', band: '#f9bfc6', sun: '#ffec9a', far: '#de7690', farSnow: '#ffe6dd', mid: '#97305a', midSnow: '#ffe3dd', midShade: '#e58fa8', snow: '#fff6f0', shade: '#f5bac7', deep: '#e288a4', tree: '#3d0f2c', treeLit: '#6f1f45', title: '#6d1238', rock: '#58173a', fore: '#ffe9e4' }],
  [1, { sky: '#7a1c47', band: '#97284f', sun: '#ff9aa4', far: '#561239', farSnow: '#d98ba4', mid: '#380b2c', midSnow: '#d096ab', midShade: '#96587f', snow: '#f6d5da', shade: '#cf98b2', deep: '#a76a92', tree: '#1f0a20', treeLit: '#45163a', title: '#ffe27a', rock: '#320c2a', fore: '#e9bcc9' }],
];
export const INK = { cerise: '#e02a5b', butter: '#ffd52e', bottle: '#0f4a3c', bordeaux: '#4a1230', white: '#fffdf6', pink: '#f7a9b8', pistachio: '#c6da82', skin: '#f3b79b', skin2: '#9a5a44' };

const lin = c => (c /= 255) <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
const gam = c => Math.round(255 * Math.min(1, Math.max(0, c <= .0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - .055)));
function lab(hex) {
  const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16)));
  const l = Math.cbrt(.4122 * r + .5363 * g + .0515 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
  return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s];
}
function rgb([L, a, b]) {
  const l = (L + .3963 * a + .2158 * b) ** 3, m = (L - .1056 * a - .0639 * b) ** 3, s = (L - .0895 * a - 1.2915 * b) ** 3;
  return '#' + [4.0767 * l - 3.3077 * m + .231 * s, -1.2684 * l + 2.6098 * m - .3413 * s, -.0042 * l - .7034 * m + 1.7076 * s].map(c => gam(c).toString(16).padStart(2, '0')).join('');
}
export const mix = (a, b, k) => { const p = lab(a), q = lab(b); return rgb(p.map((v, i) => v + (q[i] - v) * k)); };
export function palette(day) { // day: 0 first light, 1 dusk
  let i = 1; while (i < KEYS.length - 1 && KEYS[i][0] < day) i++;
  const [a, A] = KEYS[i - 1], [b, B] = KEYS[i], k = Math.min(1, Math.max(0, (day - a) / (b - a)));
  return Object.fromEntries(Object.keys(A).map(n => [n, mix(A[n], B[n], k)]));
}
