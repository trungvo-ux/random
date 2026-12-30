// What has actually been uncovered. Pure: counts cells, has no opinions.
export function mask(s, r, W = 1000, H = 1200) { const o = []; for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const u = (x + .5) / s.w * W, v = (y + .5) / s.h * H; if (((u - r.x) / r.rx) ** 2 + ((v - r.y) / r.ry) ** 2 <= 1) o.push(y * s.w + x); } return o; }
export const clean = (s, i) => s.dirt[i] < .3 && s.varnish[i] < .35;
export const seenUpper = (s, i) => clean(s, i) && s.over[i] < .3 && s.upper[i] > .55;
export const seenLower = (s, i) => clean(s, i) && s.over[i] < .3 && s.upper[i] < .35 && s.inter[i] < .5 && s.lower[i] > .55;
export const lost = (s, i) => s.lower[i] < .5 && s.upper[i] < .5;
export function track(s, masks) { const o = {}; for (const k in masks) { const m = masks[k]; let c = 0, u = 0, l = 0, v = 0, x = 0; for (const i of m) { if (clean(s, i)) c++; if (seenUpper(s, i)) u++; if (seenLower(s, i)) l++; if (s.over[i] > .3) v++; if (lost(s, i)) x++; } const n = m.length || 1; o[k] = { clean: c / n, upper: u / n, lower: l / n, over: v / n, lost: x / n }; } return o; }
export function totals(s, overCells) {
  const n = s.w * s.h; let c = 0, d = 0, u = 0, l = 0, w = 0, ov = 0, f = 0, worn = 0;
  for (let i = 0; i < n; i++) { if (clean(s, i)) c++; if (s.dirt[i] < .3) d++; if (s.over[i] > .3) ov++; if (seenLower(s, i)) l++; if (s.upper[i] > .55) u++; const x = s.upper[i] <= .02 ? 1 - s.lower[i] : 0, y = s.upper[i] > .02 && s.upper[i] < .55 ? 1 : 0; if (x > .4) { w++; if (s.fill[i] > .4) f++; } if (y) { worn++; if (s.fill[i] > .4) f++; } }
  return { cleaned: c / n, dusted: d / n, overLeft: overCells ? ov / overCells : 0, upper: u / n, lower: l / n, bare: w / n, worn: worn / n, filled: w + worn ? f / (w + worn) : 0 };
}
