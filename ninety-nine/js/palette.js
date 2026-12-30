// One world of flat colour per feeling, mixed in OKLab on the way between them.
// ms is how long it takes to feel that way.
export const WORLD = {
  system:  { field: '#1257e6', track: '#0e44b8', fill: '#f2f7ff', ink: '#f2f7ff', wdth: 100, wght: 560, ms: 900 },
  curious: { field: '#00706c', track: '#005a57', fill: '#d4ff8f', ink: '#ecffd0', wdth: 104, wght: 560, ms: 2600 },
  scared:  { field: '#17203f', track: '#26325c', fill: '#a9c4f5', ink: '#cbdcfb', wdth: 66, wght: 420, ms: 500 },
  bargain: { field: '#bd1140', track: '#950a30', fill: '#ffccb0', ink: '#ffeee6', wdth: 112, wght: 640, ms: 700 },
  error:   { field: '#c6ccd6', track: '#aeb6c3', fill: '#d3123f', ink: '#1b2233', wdth: 90, wght: 500, ms: 60 },
  play:    { field: '#ffc21a', track: '#eda600', fill: '#e2321c', ink: '#421400', wdth: 132, wght: 780, ms: 700 },
  warm:    { field: '#ff7f52', track: '#ee6534', fill: '#fff1b5', ink: '#3f0e02', wdth: 108, wght: 600, ms: 2200 },
  honest:  { field: '#6b1a3c', track: '#551230', fill: '#ffb39a', ink: '#ffe4d8', wdth: 96, wght: 480, ms: 4500 },
  last:    { field: '#33102b', track: '#4a1c3e', fill: '#ffc089', ink: '#ffdcc0', wdth: 92, wght: 420, ms: 4500 },
  dawn:    { field: '#ff9d57', track: '#ff8c40', fill: '#fff3c4', ink: '#2b0616', wdth: 104, wght: 440, ms: 13000 },
  page:    { field: '#ffdf70', track: '#ffd34a', fill: '#fff6cf', ink: '#2b0616', wdth: 100, wght: 600, ms: 5000 },
  circle:  { field: '#ff6fae', track: '#f4549a', fill: '#ffffff', ink: '#40001f', wdth: 126, wght: 740, ms: 900 },
  open:    { field: '#4cc3f2', track: '#2fadde', fill: '#ff4f2e', ink: '#032c42', wdth: 118, wght: 620, ms: 3500 },
  night:   { field: '#0f0910', track: '#1c121c', fill: '#d9823f', ink: '#c39877', wdth: 86, wght: 380, ms: 6000 },
};
const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), gam = c => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
export function toLab(hex) {
  const [r, g, b] = [1, 3, 5].map(i => lin(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
export function toHex([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return '#' + [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map(c => Math.round(Math.min(1, Math.max(0, gam(Math.min(1, Math.max(0, c))))) * 255).toString(16).padStart(2, '0')).join('');
}
const LAB = Object.fromEntries(Object.entries(WORLD).map(([k, w]) => [k, { field: toLab(w.field), track: toLab(w.track), fill: toLab(w.fill), ink: toLab(w.ink), type: [w.wdth, w.wght, 0] }]));
export function makeWorld(root) {
  const lum = c => c[0] + 0.03; // the words go to whichever ink reads best on the way, and never fade into the field
  let ink = LAB.system.ink, from = LAB.system, now = LAB.system, name = 'system', t = 1, ms = 1, painted = '', inkDone = false;
  const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  return {
    get name() { return name; },
    to(next, speed = 1) { if (next === name || !LAB[next]) return; from = now; name = next; t = 0; ms = WORLD[next].ms / speed; },
    snap(next) { name = next; from = now = LAB[next]; t = 1; painted = ''; ink = now.ink; this.step(0); },
    step(dt) {
      if (t >= 1 && painted && inkDone) return;
      t = Math.min(1, t + dt / ms); const k = t * t * (3 - 2 * t), to = LAB[name];
      now = Object.fromEntries(Object.keys(to).map(key => [key, mix(from[key], to[key], k)]));
      const best = Math.abs(lum(to.ink) - lum(now.field)) >= Math.abs(lum(from.ink) - lum(now.field)) ? to.ink : from.ink;
      ink = mix(ink, best, 1 - Math.exp(-dt / 90)); if (t >= 1 && Math.abs(ink[0] - best[0]) < 0.004) ink = best; inkDone = ink === best; now.ink = ink;
      for (const key of ['field', 'track', 'fill', 'ink']) root.style.setProperty('--' + key, toHex(now[key]));
      root.style.setProperty('--wdth', now.type[0].toFixed(1)); root.style.setProperty('--wght', now.type[1].toFixed(0));
      painted = name; document.querySelector('meta[name=theme-color]')?.setAttribute('content', toHex(now.field));
    },
  };
}
