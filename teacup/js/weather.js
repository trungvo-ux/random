// What the sea is doing, from measurements. No DOM, no GL: everything here is testable.
// Speeds are cup radii per second, heights are cup radii, temperature runs 1 (just poured) to 0 (room).

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// One cup radius per second is treated as 17 m/s, then the real Beaufort formula applies: v = 0.836 B^1.5
export const MS_PER_RADIUS = 17;
export const beaufort = v => clamp(Math.round(Math.pow(Math.max(0, v) * MS_PER_RADIUS / 0.836, 2 / 3)), 0, 12);

// Stages have separate thresholds for getting in and getting out, so the forecast does not flap.
export const STAGES = [
  { name: 'calm', up: 0, down: 0 },
  { name: 'breeze', up: 0.1, down: 0.06 },
  { name: 'gale', up: 0.34, down: 0.24 },
  { name: 'storm', up: 0.6, down: 0.44 },
  { name: 'cyclone', up: 0.84, down: 0.68 },
];
export function stage(prev, power) {
  let i = Math.max(0, STAGES.findIndex(s => s.name === prev));
  while (i < STAGES.length - 1 && power >= STAGES[i + 1].up) i++;
  while (i > 0 && power < STAGES[i].down) i--;
  return STAGES[i].name;
}

// The storm feeds on wind and on heat, like the real ones. Cold tea cannot hold one for long.
export function stepStorm(power, { wind, swirl }, temp, dt) {
  const drive = smooth(0.32, 1.15, wind) * (0.45 + 0.55 * clamp(Math.abs(swirl) * 1.4));
  const heat = 0.35 + 0.65 * smooth(0.12, 0.55, temp);
  const target = drive * heat;
  const rate = target > power ? 0.34 : 0.075 + 0.12 * (1 - heat);
  return clamp(power + (target - power) * (1 - Math.exp(-rate * dt)) + Math.sign(target - power) * 0.004 * dt);
}

// Newton's law, sped up so that a cup is worth hurrying for. Blowing and stirring both help it along.
export const HALF_LIFE = 170;
export const cool = (temp, dt, { blow = 0, wind = 0 } = {}) =>
  temp * Math.exp(-Math.LN2 / HALF_LIFE * dt * (1 + blow * 5 + wind * 0.6));
export const celsius = t => Math.round(20 + 68 * t);
export const steam = (temp, blow = 0) => smooth(0.12, 0.85, temp) * (1 - 0.7 * clamp(blow));

// Skin wants milk, lukewarm tea and to be left alone.
export function stepSkin(skin, { temp, wind, milk }, dt) {
  const grow = smooth(0.62, 0.3, temp) * smooth(0.12, 0.03, wind) * (0.25 + 0.75 * clamp(milk * 1.6));
  return clamp(skin + dt * (grow * 0.03 - wind * 0.8 * skin));
}

// Reduce the readback grid (n by n cells of 8 floats: vx, vz, height, milk, curl, deep milk, foam, skin).
export function measure(g, n) {
  const m = { wind: 0, swirl: 0, wave: 0, milk: 0, deep: 0, mass: 0, peak: 0, eye: { x: 0, y: 0 }, areas: [] };
  const area = ['Rim', 'Handle', 'Saucer', 'Spout', 'Dregs'].map(name => ({ name, vx: 0, vy: 0, sp: 0, wave: 0, k: 0 }));
  let k = 0, h1 = 0, h2 = 0, sw = 0, sp = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, r = Math.hypot(x, y); if (r > 0.93) continue;
    const o = (j * n + i) * 8, vx = g[o], vy = g[o + 1], h = g[o + 2], s = Math.hypot(vx, vy), c = g[o + 4];
    k++; m.wind += s * s; h1 += h; h2 += h * h; m.peak = Math.max(m.peak, s);
    m.milk += clamp(g[o + 3] * 1.5); m.deep += clamp(g[o + 5]); m.mass += g[o + 3] + g[o + 5];
    if (r > 0.15) { sw += (x * vy - y * vx) / r; sp += s; }
    const a = area[r < 0.34 ? 4 : Math.abs(x) > Math.abs(y) ? (x > 0 ? 1 : 3) : (y > 0 ? 2 : 0)];
    a.k++; a.vx += vx; a.vy += vy; a.sp += s; a.wave += h * h;
  }
  k = k || 1; m.wind = Math.sqrt(m.wind / k); m.wave = 4 * Math.sqrt(Math.max(0, h2 / k - (h1 / k) ** 2)); // significant wave height: four sigma
  m.milk /= k; m.deep /= k; m.mass /= k; m.swirl = sp > 1e-6 ? sw / sp : 0;
  // eye: centre of the vorticity that agrees with the overall spin
  let w = 0, ex = 0, ey = 0; const sg = Math.sign(m.swirl) || 1;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1; if (x * x + y * y > 0.5) continue;
    const c = Math.max(0, g[(j * n + i) * 8 + 4] * sg) ** 2; w += c; ex += x * c; ey += y * c;
  }
  if (w > 1e-9) m.eye = { x: ex / w, y: ey / w };
  m.areas = area.map(a => ({ name: a.name, vx: a.vx / (a.k || 1), vy: a.vy / (a.k || 1), wind: a.sp / (a.k || 1), wave: 4 * Math.sqrt(a.wave / (a.k || 1)) }));
  return m;
}

export function sampleGrid(g, n, x, y, out = {}) {
  const u = clamp((x + 1) / 2 * n - 0.5, 0, n - 1.001), v = clamp((y + 1) / 2 * n - 0.5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j;
  const f = c => (g[(j * n + i) * 8 + c] * (1 - a) + g[(j * n + i + 1) * 8 + c] * a) * (1 - b) + (g[((j + 1) * n + i) * 8 + c] * (1 - a) + g[((j + 1) * n + i + 1) * 8 + c] * a) * b;
  out.vx = f(0); out.vy = f(1); out.h = f(2); out.milk = f(3); out.curl = f(4);
  const e = 1.4 / n; const hh = (p, q) => { const uu = clamp((p + 1) / 2 * n - 0.5, 0, n - 1.001), vv = clamp((q + 1) / 2 * n - 0.5, 0, n - 1.001), ii = uu | 0, jj = vv | 0, aa = uu - ii, bb = vv - jj; const G = (I, J) => g[(J * n + I) * 8 + 2]; return (G(ii, jj) * (1 - aa) + G(ii + 1, jj) * aa) * (1 - bb) + (G(ii, jj + 1) * (1 - aa) + G(ii + 1, jj + 1) * aa) * bb; };
  out.hx = (hh(x + e, y) - hh(x - e, y)) / (2 * e); out.hy = (hh(x, y + e) - hh(x, y - e)) / (2 * e);
  return out;
}
