// The chemistry of a dirty picture. Pure. Every amount is 0..1 per cell and never negative.
// From the top: dirt, varnish, over (someone's later improvements), upper, inter (a thin varnish between), lower.
export const CW = 300, CH = 360, FIELDS = ['dirt', 'varnish', 'over', 'upper', 'inter', 'lower', 'gel', 'ripe', 'fill', 'heat'];
export const SIDE_CAPACITY = 19000, WARN = .55, HURT = 1;
export function sheet(w = CW, h = CH) { const s = { w, h }; for (const f of FIELDS) s[f] = new Float32Array(w * h); s.dirt.fill(1); s.varnish.fill(1); s.upper.fill(1); s.inter.fill(1); s.lower.fill(1); s.hue = new Uint8Array(w * h); return s; }
export function addOver(s, list, W = 1000, H = 1200) { for (const o of list) { const cx = o.x / W * s.w, cy = o.y / H * s.h, rx = o.rx / W * s.w, ry = o.ry / H * s.h; // nobody overpaints in a neat oval
  each(s, cx, cy, rx * 1.2, ry * 1.2, (i, d) => { const a = Math.atan2(((i / s.w | 0) - cy) / ry, (i % s.w - cx) / rx); if (Math.sqrt(d) * 1.2 < 1 + .07 * Math.sin(a * 3 + o.x) + .05 * Math.sin(a * 7 + o.y) + .025 * Math.sin(a * 17)) s.over[i] = 1; }); } return s; }
export function each(s, cx, cy, rx, ry, f) { const x0 = Math.max(0, Math.ceil(cx - rx)), x1 = Math.min(s.w - 1, Math.floor(cx + rx)), y0 = Math.max(0, Math.ceil(cy - ry)), y1 = Math.min(s.h - 1, Math.floor(cy + ry)); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const d = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2; if (d <= 1) f(y * s.w + x, d); } }
const take = (a, i, k) => { const t = Math.min(a[i], Math.max(0, k)); a[i] -= t; if (a[i] < .012) a[i] = 0; return t; };
// Every conservator starts with a test window: one tidy patch, rubbed clean, to see what is there.
export function testWindow(s, [x, y, rx, ry], W = 1000, H = 1200) { const cx = x / W * s.w, cy = y / H * s.h, a = rx / W * s.w, b = ry / H * s.h; each(s, cx, cy, a * 1.5, b * 1.5, i => { const u = Math.abs(i % s.w - cx) / a, v = Math.abs((i / s.w | 0) - cy) / b, e = Math.pow(u ** 4 + v ** 4, .25), k = Math.min(1, Math.max(0, (e - .86) / .2)); s.dirt[i] = Math.min(s.dirt[i], k); s.varnish[i] = Math.min(s.varnish[i], k); }); return s; }
export const grip = load => load < .7 ? 1 : Math.max(.14, 1 - (load - .7) * 2.9);

// Roll a swab. `amt` is roughly how much of a full pass this is; `load` how filthy the cotton already is.
// Returns what came off, so the cotton can show it: {dirt, varnish, over, upper, lower, warn}.
export function swab(s, cx, cy, r, amt, load = 0) {
  const o = { dirt: 0, varnish: 0, over: 0, upper: 0, lower: 0, inter: 0, warn: 0, n: 0 }, g = grip(load);
  each(s, cx, cy, r, r, (i, d) => {
    const k = amt * g * (1 - d * d * .75); o.n++;
    if (s.gel[i] > .08) { // swollen: one layer lifts, and the gel goes with it
      const p = k * 1.5 * (.12 + s.ripe[i]); let q = p;
      const t = take(s.dirt, i, q); o.dirt += t; q -= t * .4;
      const v = take(s.varnish, i, q); o.varnish += v; q -= v;
      if (s.varnish[i] <= .05) { const a = take(s.over, i, q); o.over += a; q -= a;
        if (s.over[i] <= .05) { const u = take(s.upper, i, q * .7); o.upper += u; q -= u * 1.4;
          if (s.upper[i] <= .02 && s.inter[i] <= .02) { o.lower += take(s.lower, i, q * .09); o.warn++; } } }
      s.gel[i] = Math.max(0, s.gel[i] - k * .55); if (s.gel[i] <= .08) s.gel[i] = s.ripe[i] = 0; return;
    }
    if (s.dirt[i] > .3) { o.dirt += take(s.dirt, i, k * .8); return; }
    if (s.dirt[i] > 0 || s.varnish[i] > 0) { o.dirt += take(s.dirt, i, k * .6); o.varnish += take(s.varnish, i, k * .5); return; }
    if (s.over[i] > .02) { o.over += take(s.over, i, k * .012); return; } // old overpaint shrugs at a swab
    if (s.upper[i] <= .02 && s.inter[i] > 0) { o.inter += take(s.inter, i, k * .5); return; }
    s.heat[i] = Math.min(2, s.heat[i] + k * .09); if (s.heat[i] > WARN) o.warn++;
    if (s.heat[i] > HURT) { if (s.upper[i] > .02) o.upper += take(s.upper, i, k * .08); else o.lower += take(s.lower, i, k * .08); }
  });
  o.warn = o.n ? o.warn / o.n : 0; return o;
}
export const soil = o => o.dirt + o.varnish * .75 + (o.over + o.upper + o.lower) * .9;
// Dry brush: only ever takes the loose third of the dirt.
export function dust(s, cx, cy, r, amt) { let n = 0; each(s, cx, cy, r, r, (i, d) => { if (s.dirt[i] > .66) n += take(s.dirt, i, Math.min(s.dirt[i] - .66, amt * .3 * (1 - d))); if (s.gel[i] > 0 && s.gel[i] < .08) s.gel[i] = 0; }); return n; }
export function gel(s, cx, cy, r, amt) { each(s, cx, cy, r, r, (i, d) => { s.gel[i] = Math.min(1, s.gel[i] + amt * (1.15 - d)); }); }
// Time passes: gel ripens, paint cools down.
export function tick(s, dt) { let live = false; const { gel: g, ripe: p, heat: h } = s; for (let i = 0; i < g.length; i++) { if (g[i] > .02) { if (p[i] < 1) { p[i] = Math.min(1, p[i] + dt / 2.6); live = true; } } else p[i] = 0; if (h[i] > 0) h[i] = Math.max(0, h[i] - dt * .035); } return live; }
// Flakes are cells of a jittered grid; each has a stable id.
export const PITCH = 11;
const hash = (a, b) => { let t = Math.imul(a * 374761393 + b * 668265263 | 0, 1274126177); t = Math.imul(t ^ t >>> 13, 1103515245); return ((t ^ t >>> 16) >>> 0) / 4294967296; };
export function flakeAt(x, y) { const gx = Math.floor(x / PITCH), gy = Math.floor(y / PITCH); let b = 1e9, id = null; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = gx + i, c = gy + j, sx = (a + .15 + .7 * hash(a, c)) * PITCH, sy = (c + .15 + .7 * hash(c + 991, a)) * PITCH, d = (x - sx) ** 2 + (y - sy) ** 2; if (d < b) { b = d; id = { a, c, x: sx, y: sy }; } } return id; }
export const blunted = (s, i) => s.dirt[i] + s.varnish[i] > .5;
// Scalpel tip at a cell. {kind:'blunt'} varnish in the way; 'flake' + cells; 'scratch' (warn or cut); 'none'.
export function scalpel(s, cx, cy, amt = 1) {
  const x = Math.round(cx), y = Math.round(cy); if (x < 0 || y < 0 || x >= s.w || y >= s.h) return { kind: 'none' }; const i = y * s.w + x;
  if (s.over[i] > .05) { if (blunted(s, i)) return { kind: 'blunt' }; const f = flakeAt(x, y), cells = [];
    for (let v = Math.floor(f.y - PITCH * 1.6); v <= f.y + PITCH * 1.6; v++) for (let u = Math.floor(f.x - PITCH * 1.6); u <= f.x + PITCH * 1.6; u++) { if (u < 0 || v < 0 || u >= s.w || v >= s.h) continue; const k = v * s.w + u; if (s.over[k] > 0) { const q = flakeAt(u, v); if (q.a === f.a && q.c === f.c) { cells.push(k); s.over[k] = 0; } } } return { kind: 'flake', f, cells }; }
  if (blunted(s, i)) return { kind: 'blunt' };
  let cut = 0, warn = 0; each(s, cx, cy, 1.8, 1.8, k => { s.heat[k] = Math.min(2, s.heat[k] + amt * .3); warn = Math.max(warn, s.heat[k]); if (s.heat[k] > HURT) cut += s.upper[k] > .02 ? take(s.upper, k, amt * .35) : take(s.lower, k, amt * .35); }); return { kind: 'scratch', cut, warn };
}
// Retouching only holds where something is missing. Good conservators do not paint on paint.
export const loss = (s, i) => s.dirt[i] + s.varnish[i] > .5 ? 0 : s.upper[i] > .02 ? 1 - s.upper[i] : s.inter[i] > .3 ? 0 : 1 - s.lower[i];
export function retouch(s, cx, cy, r, amt, hue) { let n = 0; each(s, cx, cy, r, r, (i, d) => { const l = loss(s, i); if (l < .12) return; const f = Math.min(1, s.fill[i] + amt * (1.1 - d)); if (s.fill[i] < .5 || s.hue[i] !== hue) { s.hue[i] = hue; n++; } s.fill[i] = f; }); return n; }
