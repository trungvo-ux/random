// Light probes from nothing but the layout: every free cell of a coarse grid looks out along a fixed fan of rays, collects sky where it sees sky and
// sunlit or shaded wall where it hits one, then light is passed on between cells for two more bounces. Runs at boot in slices so the page stays alive.
// Stored per cell: irradiance from above (rgb) and from below (rgb) plus a sideways lean in x and z: two half-float texels.
import * as THREE from 'three';

export const ALBEDO = { plaster: [.66, .56, .43], stone: [.52, .43, .32], brick: [.45, .32, .23], wood: [.34, .24, .15], metal: [.32, .31, .29], sheet: [.38, .36, .33], dirt: [.50, .40, .28], tile: [.48, .36, .27], cloth: [.42, .26, .18], sandbag: [.46, .39, .28] };
const DEF = [.5, .42, .31];
const SKY = [[0, 1.15, 1.15, 1.15], [.2588, .80, 1.00, 1.35], [.7071, .42, .68, 1.22], [1, .28, .52, 1.08]];
export function skyAt(y, out) { if (y < 0) { out[0] = .35; out[1] = .27; out[2] = .18; return out; } const e = Math.asin(Math.min(1, y)) * 57.29578, st = [0, 15, 45, 90]; let i = 0; while (i < 2 && e > st[i + 1]) i++; const k = (e - st[i]) / (st[i + 1] - st[i]); for (let c = 0; c < 3; c++) out[c] = SKY[i][c + 1] + (SKY[i + 1][c + 1] - SKY[i][c + 1]) * k; return out; }

// solids as plain boxes; ramps become a few steps
export function solids(layout, steps = 5) {
  const S = []; for (const b of layout.boxes) if (b.tag !== 'clip') S.push({ a: b.min, b: b.max, mat: b.mat });
  for (const r of layout.ramps || []) { const ax = r.dir[1] === 'x' ? 0 : 2, up = r.dir[0] === '+'; for (let i = 0; i < steps; i++) { const a = [...r.min], b = [...r.max], L = r.max[ax] - r.min[ax], k0 = i / steps, k1 = (i + 1) / steps; a[ax] = up ? r.min[ax] + L * k0 : r.max[ax] - L * k1; b[ax] = up ? r.min[ax] + L * k1 : r.max[ax] - L * k0; b[1] = r.min[1] + (r.max[1] - r.min[1]) * (k0 + k1) / 2; S.push({ a, b, mat: r.mat }); } }
  return S;
}
// Ray caster over columns of a 2 m grid. hit.t < 0 when the ray gets away.
export function tracer(S, lo, hi) {
  const G = 2, nx = Math.ceil((hi[0] - lo[0]) / G), nz = Math.ceil((hi[2] - lo[2]) / G), cells = Array.from({ length: nx * nz }, () => []), B = new Float32Array(S.length * 6), stamp = new Uint32Array(S.length); let top = -1e9, tick = 0;
  S.forEach((s, i) => { B.set(s.a, i * 6); B.set(s.b, i * 6 + 3); top = Math.max(top, s.b[1]); const f = (v, l, n) => Math.min(n - 1, Math.max(0, Math.floor((v - l) / G))); for (let z = f(s.a[2], lo[2], nz); z <= f(s.b[2], lo[2], nz); z++) for (let x = f(s.a[0], lo[0], nx); x <= f(s.b[0], lo[0], nx); x++) cells[z * nx + x].push(i); });
  const hit = { t: -1, i: -1, f: 0 };
  function cast(ox, oy, oz, dx, dy, dz, any = false) {
    if (++tick > 4294967290) { stamp.fill(0); tick = 1; } const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); let cx = Math.floor((ox - lo[0]) / G), cz = Math.floor((oz - lo[2]) / G); hit.t = -1; hit.i = -1; let best = 1e9;
    const sx = dx > 0 ? 1 : -1, sz = dz > 0 ? 1 : -1; let tx = ((cx + (dx > 0 ? 1 : 0)) * G + lo[0] - ox) * ix, tz = ((cz + (dz > 0 ? 1 : 0)) * G + lo[2] - oz) * iz; const ddx = Math.abs(G * ix), ddz = Math.abs(G * iz); let t0 = 0;
    while (cx >= 0 && cz >= 0 && cx < nx && cz < nz) { if (dy > 0 && oy + dy * t0 > top) break; const c = cells[cz * nx + cx];
      for (let q = 0; q < c.length; q++) { const i = c[q]; if (stamp[i] === tick) continue; stamp[i] = tick; const o = i * 6; let a = (B[o] - ox) * ix, b = (B[o + 3] - ox) * ix, f = 0; if (a > b) { const h = a; a = b; b = h; } let n = a, m = b; a = (B[o + 1] - oy) * iy; b = (B[o + 4] - oy) * iy; if (a > b) { const h = a; a = b; b = h; } if (a > n) { n = a; f = 1; } if (b < m) m = b; if (n > m) continue; a = (B[o + 2] - oz) * iz; b = (B[o + 5] - oz) * iz; if (a > b) { const h = a; a = b; b = h; } if (a > n) { n = a; f = 2; } if (b < m) m = b; if (n > m || m < 1e-3 || n < 1e-4) continue; if (n < best) { best = n; hit.t = n; hit.i = i; hit.f = f; if (any) return hit; } }
      const nxt = Math.min(tx, tz); if (best <= nxt) break; t0 = nxt; if (tx < tz) { cx += sx; tx += ddx; } else { cz += sz; tz += ddz; } }
    return hit; }
  const inside = (x, y, z) => { const cx = Math.floor((x - lo[0]) / G), cz = Math.floor((z - lo[2]) / G); if (cx < 0 || cz < 0 || cx >= nx || cz >= nz) return false; for (const i of cells[cz * nx + cx]) { const o = i * 6; if (x > B[o] && x < B[o + 3] && y > B[o + 1] && y < B[o + 4] && z > B[o + 2] && z < B[o + 5]) return true; } return false; };
  return { cast, inside, top };
}

export async function bakeProbes(layout, { sun, sunE, cell = 1, rays = 40, slice = 24 }) {
  const t00 = performance.now(), S = solids(layout), lo = [...layout.bounds.min], hi = [...layout.bounds.max]; for (const s of S) for (const k of [0, 2]) { lo[k] = Math.min(lo[k], s.a[k]); hi[k] = Math.max(hi[k], s.b[k]); }
  const tr = tracer(S, lo, hi); let floor = 1e9; for (const s of S) floor = Math.min(floor, s.b[1]); const y0 = Math.max(lo[1], Math.min(floor, 0)) + .05, y1 = Math.min(tr.top + 1.5, y0 + 11);
  const n = [Math.max(2, Math.round((hi[0] - lo[0]) / cell)), Math.max(2, Math.round((y1 - y0) / (cell * .95))), Math.max(2, Math.round((hi[2] - lo[2]) / cell))], size = [hi[0] - lo[0], y1 - y0, hi[2] - lo[2]], org = [lo[0], y0, lo[2]], st = size.map((s, i) => s / n[i]), N = n[0] * n[1] * n[2];
  const D = new Float32Array(rays * 3), sky = [], tmp = []; for (let i = 0; i < rays; i++) { const y = 1 - (i + .5) / rays * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996323 + .3; D[i * 3] = Math.cos(a) * r; D[i * 3 + 1] = y; D[i * 3 + 2] = Math.sin(a) * r; sky.push([...skyAt(y, tmp)]); }
  const solid = new Uint8Array(N), L0 = new Float32Array(rays * 3), hitCell = new Int32Array(N * rays).fill(-1), hitMat = new Uint8Array(N * rays), mats = Object.keys(ALBEDO), alb = [...mats.map(m => ALBEDO[m]), DEF], matOf = S.map(s => { const k = mats.indexOf(s.mat); return k < 0 ? mats.length : k; });
  const E = new Float32Array(N * 8), base = new Float32Array(N * 18), lit = new Int8Array(N * 6), W = 4 * Math.PI / rays, sx = sun[0], sy = sun[1], sz = sun[2]; // six faces rgb
  const at = (x, y, z) => Math.min(n[0] - 1, Math.max(0, ((x - org[0]) / st[0]) | 0)) + n[0] * (Math.min(n[1] - 1, Math.max(0, ((y - org[1]) / st[1]) | 0)) + n[1] * Math.min(n[2] - 1, Math.max(0, ((z - org[2]) / st[2]) | 0)));
  let mark = performance.now(); const breathe = async () => { if (performance.now() - mark > slice) { await new Promise(r => setTimeout(r)); mark = performance.now(); } };
  const add = (o, dx, dy, dz, r, g, b) => { const f = [dx, -dx, dy, -dy, dz, -dz]; for (let k = 0; k < 6; k++) if (f[k] > 0) { const w = f[k] * W, q = o + k * 3; base[q] += r * w; base[q + 1] += g * w; base[q + 2] += b * w; } };
  for (let k = 0; k < n[2]; k++) { for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) { const c = i + n[0] * (j + n[1] * k), x = org[0] + (i + .5) * st[0], y = org[1] + (j + .5) * st[1], z = org[2] + (k + .5) * st[2]; if (tr.inside(x, y, z)) { solid[c] = 1; continue; }
      for (let r = 0; r < rays; r++) { const dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2], h = tr.cast(x, y, z, dx, dy, dz); if (h.t < 0) { const s = sky[r]; add(c * 18, dx, dy, dz, s[0], s[1], s[2]); continue; }
        const f = h.f, m = matOf[h.i], t = h.t - .02, hx = x + dx * t, hy = y + dy * t, hz = z + dz * t, face = f * 2 + ((f === 0 ? dx : f === 1 ? dy : dz) > 0 ? 1 : 0), sg = face & 1 ? -.55 : .55, hc = at(hx + (f === 0 ? sg * st[0] : 0), hy + (f === 1 ? sg * st[1] : 0), hz + (f === 2 ? sg * st[2] : 0)), ndl = (f === 0 ? sx : f === 1 ? sy : sz) * (face & 1 ? -1 : 1); hitCell[c * rays + r] = hc * 6 + face; hitMat[c * rays + r] = m;
        if (ndl > 0) { let q = lit[hc * 6 + face]; if (!q) q = lit[hc * 6 + face] = tr.cast(hx, hy, hz, sx, sy, sz, true).t < 0 ? 1 : 2; if (q === 1) { const a = alb[m], w = ndl / Math.PI; add(c * 18, dx, dy, dz, a[0] * sunE[0] * w, a[1] * sunE[1] * w, a[2] * sunE[2] * w); } } } } await breathe(); }
  // pass it on: what a wall was given it gives again, tinted. A face looks out of the wall, so its own light is the cell's light from that side
  let cur = base.slice(); for (let b = 0; b < 3; b++) { const nx = base.slice(); for (let c = 0; c < N; c++) { if (solid[c]) continue; for (let r = 0; r < rays; r++) { const h = hitCell[c * rays + r]; if (h < 0) continue; const hc = (h / 6) | 0, face = h % 6; if (solid[hc]) continue; const o = hc * 18 + face * 3 /* face&1: ray went +, so the wall faces -, and slot 2k+1 is the -k side */, a = alb[hitMat[c * rays + r]], w = W / Math.PI, dx = D[r * 3], dy = D[r * 3 + 1], dz = D[r * 3 + 2], R = cur[o] * a[0] * w, Gg = cur[o + 1] * a[1] * w, Bb = cur[o + 2] * a[2] * w, q = c * 18;
        let g = dx > 0 ? q : q + 3, v = Math.abs(dx); nx[g] += R * v; nx[g + 1] += Gg * v; nx[g + 2] += Bb * v; g = dy > 0 ? q + 6 : q + 9; v = Math.abs(dy); nx[g] += R * v; nx[g + 1] += Gg * v; nx[g + 2] += Bb * v; g = dz > 0 ? q + 12 : q + 15; v = Math.abs(dz); nx[g] += R * v; nx[g + 1] += Gg * v; nx[g + 2] += Bb * v; } if ((c & 1023) === 0) await breathe(); } cur = nx; }
  const lum = o => cur[o] * .2126 + cur[o + 1] * .7152 + cur[o + 2] * .0722;
  for (let c = 0; c < N; c++) { if (solid[c]) continue; const o = c * 18, e = c * 8, xp = lum(o), xm = lum(o + 3), zp = lum(o + 12), zm = lum(o + 15); for (let q = 0; q < 3; q++) { const side = (cur[o + q] + cur[o + 3 + q] + cur[o + 12 + q] + cur[o + 15 + q]) / 4, m = (cur[o + 6 + q] + cur[o + 9 + q]) / 2, fix = (side - m) * .5; E[e + q] = Math.max(0, cur[o + 6 + q] + fix); E[e + 4 + q] = Math.max(0, cur[o + 9 + q] + fix); } E[e + 3] = (xp - xm) / (xp + xm + 1e-5); E[e + 7] = (zp - zm) / (zp + zm + 1e-5); }
  // cells inside walls borrow from their free neighbours, so nothing dark leaks out of a wall
  const done = Uint8Array.from(solid, s => s ? 0 : 1); for (let p = 0; p < 3; p++) { const was = done.slice(); for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) { const c = i + n[0] * (j + n[1] * k); if (was[c]) continue; let w = 0; for (const [a, b, d, v] of NB) { const x = i + a, y = j + b, z = k + d; if (x < 0 || y < 0 || z < 0 || x >= n[0] || y >= n[1] || z >= n[2]) continue; const q = x + n[0] * (y + n[1] * z); if (!was[q]) continue; w += v; for (let s = 0; s < 8; s++) E[c * 8 + s] += E[q * 8 + s] * v; } if (w) { for (let s = 0; s < 8; s++) E[c * 8 + s] /= w; done[c] = 1; } } }
  const half = THREE.DataUtils.toHalfFloat, tex = o => { const d = new Uint16Array(N * 4); for (let c = 0; c < N; c++) for (let q = 0; q < 4; q++) d[c * 4 + q] = half(E[c * 8 + o + q]); return d; };
  const s2 = E, at3 = [0, 0, 0]; function sample(x, y, z, out) { at3[0] = (x - org[0]) / st[0] - .5; at3[1] = (y - org[1]) / st[1] - .5; at3[2] = (z - org[2]) / st[2] - .5; const i = [0, 0, 0], f = [0, 0, 0]; for (let q = 0; q < 3; q++) { const v = Math.min(n[q] - 1.001, Math.max(0, at3[q])); i[q] = v | 0; f[q] = v - i[q]; } out.fill(0); for (let q = 0; q < 8; q++) { const a = q & 1, b = q >> 1 & 1, d = q >> 2, w = (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (d ? f[2] : 1 - f[2]), c = (i[0] + a + n[0] * (i[1] + b + n[1] * (i[2] + d))) * 8; for (let s = 0; s < 8; s++) out[s] += s2[c + s] * w; } return out; }
  return { A: tex(0), B: tex(4), n, org, size, sample, tr, solids: S, lo, hi, ms: performance.now() - t00, cells: N };
}
const NB = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) { const q = Math.abs(a) + Math.abs(b) + Math.abs(d); if (q) NB.push([a, b, d, [0, 1, .35, .15][q]]); }
