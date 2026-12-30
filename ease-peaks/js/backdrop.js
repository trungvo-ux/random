// Everything behind the slope: sky, sun rings, far peaks, clouds, falling snow. Shapes are cut once per resize, inked every frame.
export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const poly = pts => { const p = new Path2D(); pts.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; };

/** One poster peak: body, shaded flank, snow cap with a torn hem, and the cap's shaded half. */
export function cutPeak(x, base, w, h, seed, lean = 0, capTo = .62) {
  const r = rng(seed), ax = x + lean * w, top = base - h, L = [], R = [], M = [];
  const N = 7;
  for (let i = 0; i <= N; i++) {
    const k = i / N, y = top + h * k, j = i && i < N ? (r() - .5) * w * .055 : 0, flare = k ** 1.18;
    L.push([ax + (x - w / 2 - ax) * flare + j, y]);
    R.push([ax + (x + w / 2 - ax) * flare + (i && i < N ? (r() - .5) * w * .055 : 0), y]);
    M.push([ax + (i ? (i % 2 ? .055 : -.03) * w + (r() - .5) * w * .05 : 0) + k * w * .05, y]);
  }
  const at = (S, y) => { let i = 1; while (i < N && S[i][1] < y) i++; const [p, q] = [S[i - 1], S[i]]; return p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); };
  const hem = (S0, S1, n) => { // teeth running from one edge to the other
    const o = []; const y0 = top + h * capTo;
    for (let i = 0; i <= n; i++) { const y = y0 + (i % 2 ? h * (.1 + r() * .2) : -h * (.05 + r() * .13)); o.push([k => k, y, i / n]); }
    return o.map(([, y, k]) => { y = Math.min(base, y); const a = at(S0, y), b = at(S1, y); return [a + (b - a) * k, y]; });
  };
  const until = (S, y) => S.filter(p => p[1] < y);
  const hL = hem(L, M, 4), hR = hem(M, R, 6);
  hR[0] = hL[hL.length - 1];
  return {
    body: poly([...L, ...R.slice().reverse()]), flank: poly([...L, ...M.slice().reverse()]),
    capShade: poly([...until(L, hL[0][1]), ...hL, ...until(M, hL.at(-1)[1]).reverse()]),
    cap: poly([...until(M, hR[0][1]), ...hR, ...until(R, hR.at(-1)[1]).reverse()]),
  };
}
function inkPeak(c, p, rock, flank, snow, shade) {
  c.fillStyle = rock; c.fill(p.body); c.fillStyle = flank; c.fill(p.flank);
  c.fillStyle = shade; c.fill(p.capShade); c.fillStyle = snow; c.fill(p.cap);
}

export function cutBackdrop(G) {
  const { W, y0, y1, mobile } = G, u = mobile ? W / 390 : W / 1440, base = y1 + 60, D = y1 - y0;
  const P = (fx, w, top, seed, lean, cap) => cutPeak(W * fx, base, w * u, base - top, seed, lean, cap);
  const far = mobile
    ? [P(.05, 210, y0 + D * .1, 3, .05), P(.42, 230, y0 - D * .05, 8, -.06), P(.74, 200, y0 + D * .2, 5, .04), P(1.02, 220, y0 + D * .02, 9, -.05)]
    : [P(.02, 520, y0 + 10, 3, .05), P(.33, 560, y0 - 46, 8, -.07), P(.55, 420, y0 + D * .3, 5, .04), P(.72, 560, y0 + D * .06, 17, .06), P(.95, 620, y0 - D * .06, 9, -.05)];
  const mid = mobile
    ? [P(.60, 230, y0 + D * .36, 21, .05), P(.93, 230, y0 + D * .30, 33, -.05)]
    : [P(.46, 460, y0 + D * .34, 21, .06), P(.63, 420, y0 + D * .52, 12, -.05), P(.82, 600, y0 + D * .3, 33, .05), P(1.03, 440, y0 + D * .48, 14, -.04)];
  // a wooded shoulder behind the village
  const r = rng(4), woods = new Path2D(); woods.moveTo(-60, base + 60);
  for (let x = -60; x < W + 80;) {
    const g = y1 - 14 * u - Math.sin(x / (170 * u)) * 14 * u, w = (13 + r() * 9) * (mobile ? .75 : u), h = w * (1.7 + r() * 1.1);
    woods.lineTo(x, g); woods.lineTo(x + w * .2, g - h * .45); woods.lineTo(x + w * .3, g - h * .4); woods.lineTo(x + w / 2, g - h); woods.lineTo(x + w * .7, g - h * .4); woods.lineTo(x + w * .8, g - h * .45); woods.lineTo(x + w, g); x += w * (.8 + r() * .5);
  }
  woods.lineTo(W + 80, base + 60); woods.closePath();
  const clouds = (mobile ? [[.7, .35, .5], [.1, .62, .4]] : [[.36, .11, .9], [.78, .30, 1.1], [.93, .1, .7]]).map(([x, y, s], i) => ({ x: x * W, y: mobile ? y0 * y * 1.3 : G.viewH * y, s: s * (mobile ? .8 : u), i }));
  const flakes = Array.from({ length: mobile ? 60 : 130 }, () => ({ x: r() * W, y: r() * G.H, z: .4 + r() * .9, p: r() * 7 }));
  return { far, mid, woods, clouds, flakes };
}

function cloud(c, x, y, s) { // stacked lozenges, the way a lino cutter does it
  c.beginPath();
  for (const [dx, dy, w] of [[-70, 0, 150], [-40, -13, 96], [-96, 13, 118]]) c.roundRect(x + dx * s, y + dy * s, w * s, 14 * s, 7 * s);
  c.fill();
}

export function drawBackdrop(c, G, B, C, mix, t, par) {
  const { W, H, sun } = G;
  c.fillStyle = C.sky; c.fillRect(0, 0, W, H);
  const rings = [[7.4, mix(C.sky, C.band, .45)], [4.7, C.band], [2.7, mix(C.band, C.sun, .3)], [1.62, mix(C.band, C.sun, .62)]];
  for (const [k, col] of rings) { c.fillStyle = col; c.beginPath(); c.arc(sun.x, sun.y, sun.r * k + Math.sin(t * .7 + k) * 2, 0, 7); c.fill(); }
  c.fillStyle = C.sun; c.beginPath(); c.arc(sun.x, sun.y, sun.r, 0, 7); c.fill();
  c.fillStyle = mix(C.band, C.midSnow, .6);
  for (const k of B.clouds) cloud(c, ((k.x + t * (3 + k.i) + 200) % (W + 400)) - 200 + par * 4, k.y, k.s);
  c.save(); c.translate(par * 8, 0);
  const flank = mix(C.far, C.mid, .22); for (const p of B.far) inkPeak(c, p, C.far, flank, C.farSnow, mix(C.farSnow, C.far, .42));
  c.translate(par * 10, 0);
  const deep = mix(C.mid, C.tree, .4); for (const p of B.mid) inkPeak(c, p, C.mid, deep, C.midSnow, C.midShade);
  c.translate(par * 8, 0); c.fillStyle = mix(C.mid, C.tree, .72); c.fill(B.woods);
  c.restore();
}
export function drawFlakes(c, G, B, C, t, dt, wind) {
  c.fillStyle = '#fff'; c.globalAlpha = .85; c.beginPath();
  for (const f of B.flakes) {
    f.y += (18 + 34 * f.z) * dt; f.x += (wind * 26 * f.z + Math.sin(t + f.p) * 9) * dt;
    if (f.y > G.H) { f.y = -5; } if (f.x > G.W + 5) f.x = -5; if (f.x < -5) f.x = G.W + 5;
    c.moveTo(f.x + 3, f.y); c.arc(f.x, f.y, 1 + f.z * 1.25, 0, 7);
  }
  c.fill(); c.globalAlpha = 1;
}
