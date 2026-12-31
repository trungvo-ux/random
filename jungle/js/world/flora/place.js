// What grows where. A cell is planted once, from its own seed, so the jungle is the same every time you come back.
import { rng, smooth } from '../../layout.js';
export const CELL = 8;
const TAU = Math.PI * 2;

export function createPlanter(ctx, types, meta, alias = {}) {
  const { layout, quality } = ctx, dens = Math.max(.52, quality.plants), N = layout.noise, { heightAt, undergrowthAt, trailDist, riverDist, riverWidth, flatAt } = layout;
  const byCell = new Map(), k = (i, j) => i * 4096 + j, ci = v => Math.floor(v / CELL), put = (o, what) => { const q = k(ci(o.x), ci(o.z)); (byCell.get(q) || byCell.set(q, { trees: [], logs: [], thickets: [] }).get(q))[what].push(o); };
  layout.trees.forEach(o => put(o, 'trees')); layout.logs.forEach(o => put(o, 'logs')); layout.thickets.forEach(o => put(o, 'thickets'));
  const slope = (x, z, e = .35) => { const h = heightAt(x, z); return [h, (heightAt(x + e, z) - h) / e, (heightAt(x, z + e) - h) / e]; };
  const radiusAt = (m, y) => { const r = m.r; for (let i = 1; i < r.length; i++) if (y <= r[i][0]) { const t = (y - r[i - 1][0]) / (r[i][0] - r[i - 1][0]); return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * Math.max(0, t); } return r[r.length - 1][1]; };
  const pick = (R, table) => { let s = 0; for (let i = 1; i < table.length; i += 2) s += Math.max(0, table[i]); if (s <= 0) return null; let q = R() * s; for (let i = 0; i < table.length; i += 2) { q -= Math.max(0, table[i + 1]); if (q <= 0) return table[i]; } return table[0]; };

  // ---- the crash clearing and the camps: nature is already taking them back. Same frame of reference as props.js.
  const sites = []; { const R = rng(layout.seed + 404), st = layout.start, f = { x: Math.sin(st.yaw), z: Math.cos(st.yaw) }, W = (a, b) => ({ x: st.x + f.x * a + f.z * b, z: st.z + f.z * a - f.x * b }), clear = (x, z) => trailDist(x, z) > 1.25 && Math.hypot(x - st.x, z - st.z) > 1.7;
    const p = W(3.4, 5.2), yw = st.yaw - .42, P = (lx, lz) => ({ x: p.x + Math.cos(yw) * lx + Math.sin(yw) * lz, z: p.z - Math.sin(yw) * lx + Math.cos(yw) * lz }), S = (name, q, s, o) => { if (clear(q.x, q.z) || o?.y !== undefined) sites.push({ name, x: q.x, z: q.z, s, lit: .5, ...o }); };
    for (let k = 0; k < 11; k++) { const lz = 2.4 - k * .62, sd = k & 1 ? 1 : -1, w = lz > -1.6 ? .60 : .42 + (lz + 5) * .05; S(k % 3 ? 'climb1' : 'climb0', P(sd * w, lz), (lz > -1.6 ? .85 : .62) + R() * .15, { y: -.12, yaw: yw + sd * Math.PI / 2 + (R() - .5) * .4 }); }   // creepers up both flanks
    for (const [lx, lz, y, n, s] of [[.1, .3, 1.12, 'epi0', .75], [-.1, -.9, 1.05, 'fern2', .5], [.05, -2.3, .72, 'epi0', .6], [0, -3.4, .62, 'fern2', .42], [1.7, .2, 1.08, 'creeper0', .55], [2.7, .1, .98, 'fern2', .45], [3.5, .25, .9, 'creeper0', .5], [-.05, 1.4, .92, 'creeper1', .42]]) S(n, P(lx, lz), s, { y });
    for (let k = 0; k < 26; k++) { const a = k / 26 * TAU + R() * .2, q = P(Math.sin(a) * (1.25 + R() * .7), Math.cos(a) * (4.6 + R() * .8) - .9); S(pick(R, ['fern0', 3, 'fern1', 3, 'fern2', 2, 'alocasia1', 1.4, 'heliconia1', 1.2, 'shrub2', 1.4, 'grass0', 1]), q, .75 + R() * .4); }
    for (const [a, b, n, s] of [[-2.4, 7.6, 'treefern0', 1.1], [1.0, 8.2, 'palmlet0', 1.8], [7.6, 6.8, 'heliconia2', 1.25], [9.2, 3.6, 'treefern1', 1.2], [-4.6, 5.2, 'thick0', .9], [5.4, 8.6, 'thick0', 1.05], [6.9, -3.4, 'shrub1', .9], [-1.8, -3.9, 'fern1', 1], [2.6, -3.3, 'fern0', .8], [4.9, -3.0, 'fern2', .9]]) S(n, W(a, b), s);
    for (const [a, b] of [[8.2, 1.9], [-5.6, 7.2], [7.4, -5.6], [-3.2, 3.0], [9.6, 6.4]]) S('snag0', W(a, b), .9 + R() * .35, { yaw: R() * TAU });
    for (const c of [{ ...st, r: 11, n: 120, first: 1 }, ...layout.camps.map(c => ({ ...c, n: 56 }))]) for (let k = 0; k < c.n * Math.min(1.1, .45 + dens * .6); k++) { const a = R() * TAU, u = Math.sqrt(R()), d = c.r * (c.first ? .62 : .66) + u * c.r * .95, x = c.x + Math.sin(a) * d, z = c.z + Math.cos(a) * d, e = d / c.r; if (trailDist(x, z) < 1.5 || heightAt(x, z) < .15 || layout.near(x, z, .4).length) continue; const lp = Math.hypot(x - p.x, z - p.z); if (c.first && lp < 3) continue;
      sites.push({ name: e < 1 ? pick(R, ['fern0', 3, 'fern2', 3, 'seedling0', 2, 'grass0', 3, 'creeper0', 3, 'alocasia1', 1, 'snag0', c.first ? .25 : 0]) : pick(R, ['fern1', 3, 'heliconia0', 2, 'shrub0', 2.5, 'shrub1', 2, 'palmlet0', 2, 'alocasia0', 1.5, 'treefern1', 1, 'thick0', 1.5]), x, z, s: .8 + R() * .45, lit: .5 }); } }

  // Nothing grows through a built floor, and the first look at the falls stays open.
  const fp = layout.places.find(p => p.id === 'falls'), fw = layout.fall, fx = fw.x - fp.x, fz = fw.z - fp.z, fl = fx * fx + fz * fz;
  const kept = (x, z, p = .95) => { if (layout.decks.some(d => Math.hypot(d.x - x, d.z - z) < Math.hypot(d.hx, d.hz) + p) && [[0, 0], [p, 0], [-p, 0], [0, p], [0, -p]].some(([a, b]) => layout.deckAt(x + a, z + b))) return true;
    const t = ((x - fp.x) * fx + (z - fp.z) * fz) / fl; return t > -.25 && t < 1.2 && Math.abs((x - fp.x) * fz - (z - fp.z) * fx) / Math.sqrt(fl) < 2.4 + 2.6 * t; };

  function cell(i, j) {
    const R = rng((i * 73856093 ^ j * 19349663 ^ layout.seed * 83492791) >>> 0), x0 = i * CELL, z0 = j * CELL, cx = x0 + CELL / 2, cz = z0 + CELL / 2, low = [], high = [], lianas = [], here = byCell.get(k(i, j)) || { trees: [], logs: [], thickets: [] };
    const add = (name, x, y, z, s, { yaw = R() * TAU, sx = 0, sz = 0, sy = 1, reach = 1, up = false, hue = .5, lit = .5 } = {}) => { const al = alias[name]; if (al) { name = al[0]; s *= al[1]; } const o = { t: types[name], x, y, z, s, yaw, sx, sz, sy, hue: Math.min(1, Math.max(0, hue + (R() - .5) * .5)), seed: R(), lit: Math.min(1, Math.max(0, lit + (R() - .5) * .5)), reach }; if (up && !/curtain|sap/.test(name) || !kept(x, z)) (up ? high : low).push(o); return o; };
    const ground = (name, x, z, s, o = {}) => { const [h, a, b] = slope(x, z), c = v => Math.max(-.7, Math.min(.7, v)); return add(name, x, h - (o.sink || 0), z, s, { ...o, sx: c(a), sz: c(b) }); };
    // ---- trees
    for (const t of here.trees) {
      const [h, sx, sz] = slope(t.x, t.z, 1), sp = ['giant', 'tall', 'mossy', 'palm', 'fig'][t.species], n0_ = t.species === 4 ? 'fig0' : sp + (t.tint * 97 % 1 < .5 ? 0 : 1), n = alias[n0_] ? alias[n0_][0] : n0_, girth = 1 + (t.scale - 1) * (t.species === 3 ? .6 : .35), sy = t.scale / girth, m = meta[n];
      const o = { yaw: t.rot, sx, sz, sy, up: true, hue: t.tint, lit: .3 + .4 * t.tint }; add(n, t.x, h - .04, t.z, girth, { ...o, reach: 1 }); add('x-' + n, t.x, h - .04, t.z, girth, o);
      const wrap = (name, y, a, s, out = 0, extra = {}) => { const r = radiusAt(m, y / t.scale) * girth + out; add(name, t.x + Math.sin(a) * r, h + y + .0, t.z + Math.cos(a) * r, s, { yaw: a, hue: .45, lit: .45, ...extra }); };
      if (t.species === 0 || t.species === 4) {
        const n0 = 2 + R() * 3 | 0; for (let q = 0; q < n0; q++) { const a = R() * TAU; let y = 1.8 + R() * 1.5; const name = pick(R, ['climb0', 3, 'climb2', 2, 'climb1', 3]); for (let e = 0; e < 3 && y < 9; e++, y += 1.25) wrap(name, y, a + (R() - .5) * .35, .85 + R() * .5, t.species === 4 ? .1 : .02); }
        for (let q = 0; q < 5; q++) wrap(R() < .55 ? 'epifern' : 'epi0', 3 + R() * 8, R() * TAU, .8 + R() * .7, .03, { reach: 1.5 });
        for (let q = 0; q < 6 * dens; q++) { const a = R() * TAU, d = 1.5 + R() * 1.6, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (trailDist(x, z) > 1.5) ground(pick(R, ['fern0', 3, 'fern2', 3, 'seedling0', 2, 'alocasia1', 1, 'bromel0', 1]), x, z, .7 + R() * .5, { lit: .35 }); }
      } else if (t.species === 1) { if (R() < .75) { const a = R() * TAU, nm = R() < .5 ? 'climb1' : 'climb0'; let y = .4 + R(); for (let e = 0; e < 4; e++, y += 1.2) wrap(nm, y, a + (R() - .5) * .6, .7 + R() * .4, .0); } if (R() < .5) wrap('epifern', 4 + R() * 4, R() * TAU, .7 + R() * .4, .01, { reach: 1.4 }); if (R() < .3) wrap('epi0', 3 + R() * 5, R() * TAU, .8 + R() * .4, .01, { reach: 1.4 }); }
      else if (t.species === 2) { for (let q = 0; q < 3; q++) if (R() < .7) wrap(R() < .6 ? 'epi0' : 'epifern', 1.7 + R() * 3.5, R() * TAU, .55 + R() * .4, .0, { reach: 1.3 }); }
      if (t.species !== 3) { const nf = t.species === 2 ? 1 : 3; for (let q = 0; q < nf; q++) wrap('fringe0', (t.species === 2 ? 2.8 : 3.6) + R() * (t.species === 2 ? 1.5 : 5.5), R() * TAU, (t.species === 2 ? .7 : .95) + R() * .5, -.05, { up: true, lit: .5 }); }
      // hanging leaves below the boughs
      if (t.species !== 3) { const top = t.species === 2 ? 4.6 : t.species === 1 ? 9.5 : 12; for (let q = 0; q < (t.species === 2 ? 1 : 3); q++) { const a = R() * TAU, d = 1.2 + R() * 3, x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (trailDist(x, z) > .8 || top > 8) add(R() < .5 ? 'curtain0' : 'curtain1', x, h + top * t.scale * (.72 + R() * .42), z, .9 + R() * .5, { up: true, lit: .6 }); } }
      // lianas: to a neighbour, or looping down to the soil
      if (t.species !== 3 && t.species !== 2 || R() < .3) for (let q = 0; q < (t.species === 1 ? 1 : 2); q++) {
        const ha = (t.species === 1 ? 5 : 6.5) + R() * 4, nb = layout.near(t.x, t.z, 13).filter(o => o.kind === 'tree' && o !== t && o.species !== 3 && Math.hypot(o.x - t.x, o.z - t.z) > 4.5); const L = { seed: R(), hue: R(), lit: .4, s: .016 + R() * R() * .045 }; let bx, by, bz, sag;
        if (nb.length && R() < .65) { const o = nb[R() * nb.length | 0]; bx = o.x; bz = o.z; by = heightAt(bx, bz) + 4 + R() * 4; sag = Math.max(.3, Math.min(ha, by - h) * .55 - 1.6) * (.4 + .6 * R()); if (trailDist((t.x + bx) / 2, (t.z + bz) / 2) < 3) sag = Math.min(sag, Math.min(ha, by - h) - 2.9); }
        else { const a = R() * TAU, d = 1.8 + R() * 2.4; bx = t.x + Math.sin(a) * d; bz = t.z + Math.cos(a) * d; if (trailDist(bx, bz) < 1.6) continue; by = heightAt(bx, bz) - .1; sag = .2 + R() * .9; }
        const o = { x: t.x, y: h + ha, z: t.z, yaw: bx, sx: by, sz: bz, sy: Math.max(.1, sag), r: Math.hypot(bx - t.x, by - h - ha, bz - t.z) * .55 + 1.5, ...L }; lianas.push(o); }
    }
    // ---- fallen trunks
    for (const l of here.logs) { const e = l.len / 2 * .7, a = heightAt(l.x - Math.sin(l.rot) * e, l.z - Math.cos(l.rot) * e), b = heightAt(l.x + Math.sin(l.rot) * e, l.z + Math.cos(l.rot) * e), s = l.r / .42, sl = (b - a) / (2 * e), o = add('log' + l.variant, l.x, (a + b) / 2 + l.r * .62, l.z, s, { yaw: l.rot, hue: .5, lit: .4, reach: 2.2 }); o.sx = sl * Math.sin(l.rot); o.sz = sl * Math.cos(l.rot); o.sy = l.len / 8 / s;
      for (let q = 0; q < 9; q++) { const t = (R() - .5) * l.len, sd = R() < .5 ? -1 : 1, d = l.r + .1 + R() * .5, x = l.x + Math.sin(l.rot) * t + Math.cos(l.rot) * d * sd, z = l.z + Math.cos(l.rot) * t - Math.sin(l.rot) * d * sd; if (trailDist(x, z) > 1.2) ground(pick(R, ['fern0', 3, 'fern2', 4, 'seedling1', 2, 'creeper0', 2]), x, z, .55 + R() * .5, { lit: .4 }); }
      if (R() < .8) for (let q = 0; q < 2; q++) { const t = (R() - .5) * l.len * .6; add(R() < .5 ? 'bromel0' : 'fern2', l.x + Math.sin(l.rot) * t, (a + b) / 2 + sl * t + l.r * 1.5, l.z + Math.cos(l.rot) * t, .5 + R() * .3); } }
    // ---- hiding places: a ring of tall leaves, looser in the middle
    for (const t of here.thickets) { const n = Math.round(t.r * t.r * 3.3 * Math.min(1.25, .55 + dens * .5)), ph = R() * TAU, theme = R();
      for (let q = 0; q < n; q++) { const a = ph + q * 2.39996, d = t.r * Math.sqrt((q + .8) / n) * (.95 + R() * .12), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (trailDist(x, z) < 1.2 || d < .95) continue; const e = d / t.r;
        const name = e < .45 ? pick(R, ['shrub1', 3, 'heliconia1', 2, 'fern1', 2]) : pick(R, theme < .35 ? ['heliconia2', 4, 'heliconia0', 3, 'thick0', 3, 'palmlet0', 1] : theme < .7 ? ['thick0', 5, 'shrub1', 2, 'palmlet0', 2, 'treefern1', .6] : ['palmlet0', 4, 'thick0', 3, 'heliconia0', 2, 'alocasia0', 2]); ground(name, x, z, .95 + R() * .38, { sink: .03, lit: .5 }); }
      for (let q = 0; q < 6; q++) { const a = R() * TAU, d = t.r * (.8 + R() * .4), x = t.x + Math.sin(a) * d, z = t.z + Math.cos(a) * d; if (trailDist(x, z) > 1.1) ground(pick(R, ['fern0', 2, 'alocasia1', 1, 'seedling0', 1]), x, z, .8 + R() * .4); } }
    // ---- undergrowth
    const wet0 = 1 - smooth(6, 20, riverDist(cx, cz) - riverWidth(cx, cz)), thick = (x, z) => layout.thickets.some(t => Math.abs(t.x - x) < 5 && Math.hypot(t.x - x, t.z - z) < t.r + .4);
    const M = Math.round(74 * dens), gj = Math.sqrt(M) + 1 | 0;
    for (let q = 0; q < gj * gj; q++) {
      const x = x0 + (q % gj + R()) * CELL / gj, z = z0 + ((q / gj | 0) + R()) * CELL / gj, u = undergrowthAt(x, z), td = trailDist(x, z); if (R() > u * 1.1 + .16 || td < .95) continue; const h = heightAt(x, z); if (h < .12 || layout.near(x, z, .25).length || thick(x, z)) continue;
      const a = N(x * .06 + 31, z * .06, 2), b = N(x * .05 - 77, z * .05 + 12, 2), c = N(x * .11 + 5, z * .11 - 40), wet = Math.max(wet0, 1 - smooth(.6, 2, h)), camp = flatAt(x, z), edge = 1 - smooth(1.2, 3, td);
      if (camp > .35) { if (R() < .5) ground(pick(R, ['seedling1', 2, 'grass0', 2, 'fern2', 1, 'creeper1', 2]), x, z, .6 + R() * .4); continue; }
      const tall = smooth(1.6, 3.4, td), name = pick(R, ['fern0', 1.6 + 2.2 * wet + a * 2, 'fern1', 1.2 + 1.6 * wet + a * 2, 'fern2', .9 + edge, 'heliconia0', (.5 + b * 3) * tall, 'heliconia1', .5 + b * 2.4, 'heliconia2', (.2 + b * 2.4) * tall, 'alocasia0', (.35 + wet - b * 1.5) * tall, 'alocasia1', .5 + wet, 'philo0', .6 - a, 'palmlet0', (.9 - a * 2.4) * tall, 'palmlet1', .9 - a * 1.6, 'shrub0', (.9 + c * 1.4) * tall, 'shrub1', (.55 + c * 1.4) * tall, 'shrub2', .7 + c, 'treefern0', (.12 + .3 * wet + a * .5) * tall, 'treefern1', (.12 + .3 * wet + a * .5) * tall, 'grass1', .3 + edge * .8 + wet * .4]);
      ground(name, x, z, (.72 + R() * .5) * (.75 + .35 * u), { sink: .02, hue: .42 + b * .3, lit: .5 + a * .3 });
    }
    // saplings and poles make the middle storey
    for (let q = 0; q < 2; q++) { const x = x0 + R() * CELL, z = z0 + R() * CELL; if (trailDist(x, z) < 2.1 || flatAt(x, z) > .15 || heightAt(x, z) < .5 || layout.near(x, z, .5).length) continue; ground(pick(R, ['sapling0', 3, 'sapling2', 2.4]), x, z, .8 + R() * .45, { sink: .05, lit: .55 }); }
    // understorey trees, big palms and tree ferns: the layer that closes the view, kept clear of the trails
    for (let q = 0; q < 4; q++) { const x = x0 + ((q & 1) + R()) * 4, z = z0 + ((q >> 1) + R()) * 4, td = trailDist(x, z), h = heightAt(x, z); if (td < 2.6 || flatAt(x, z) > .3 || h < .35 || layout.near(x, z, .6).length || thick(x, z)) continue; const v = N(x * .07 - 30, z * .07 + 60);
      const far = td > 4.4 ? 1 : 0, name = pick(R, ['bushtree0', 2.2 * far + v, 'bushtree1', 1.7 * far - v, 'palmlet0', 1.1, 'treefern0', 1 + wet0, 'heliconia2', .5 + v]); ground(name, x, z, name[0] === 'p' ? 1.7 + R() * .7 : name[0] === 't' ? 1.15 + R() * .5 : name[0] === 'h' ? 1.3 + R() * .4 : .72 + R() * .5, { sink: .05, up: name[0] === 'b', hue: .45 + v * .3, lit: .5 }); }
    // carpet: litter, seedlings, creepers, grass
    const S = Math.round(84 * Math.min(1.1, dens)), sj = Math.sqrt(S) + 1 | 0;
    for (let q = 0; q < sj * sj; q++) {
      const x = x0 + (q % sj + R()) * CELL / sj, z = z0 + ((q / sj | 0) + R()) * CELL / sj, td = trailDist(x, z), h = heightAt(x, z); if (h < .06) continue; const camp = flatAt(x, z), clear = td < .75; if (clear && R() < .55) continue;
      const c = N(x * .16 + 9, z * .16 + 3), g = 1 - smooth(.55, 1.6, h), name = pick(R, clear ? ['litter0', 2, 'litter1', 3] : ['litter0', 3, 'litter1', 2.4, 'creeper0', 1 + c * 2.4, 'creeper1', .8 + c * 2.4, 'seedling0', 1.0, 'seedling1', 1.3, 'seedling2', .8, 'grass0', .5 + g * 2 + (1 - smooth(1, 2.4, td)) * 1.2, 'fern2', .35]); if (camp > .3 && name === 'fern2') continue;
      const lit = name.startsWith('litter'); if (!lit && layout.near(x, z, .08).length) continue; ground(name, x, z, (.7 + R() * .5) * (lit ? 1 : 1 - camp * .4), { sink: lit ? 0 : .01, hue: lit ? .5 : .45 + c * .3 });
    }
    for (const s of sites) if (s.x >= x0 && s.x < x0 + CELL && s.z >= z0 && s.z < z0 + CELL) { const { name, x, z, s: k, y, ...o } = s; if (y === undefined) ground(name, x, z, k, { sink: .02, ...o }); else add(name, x, heightAt(x, z) + y, z, k, o); }
    // ---- ceiling, with holes
    { const x = cx + (R() - .5) * 5, z = cz + (R() - .5) * 5, open = Math.max(flatAt(x, z) * 1.2, 1 - smooth(0, 5, riverDist(x, z) - riverWidth(x, z) + 1)), v = N(x * .045 + 90, z * .045 - 20, 2); if ((i + j & 1) === 0 ? v > -.42 + open * 1.5 : v > .10 + open * 1.5) add('canopy' + (R() * 2 | 0), x, heightAt(x, z) + 14.5 + R() * 6, z, .85 + R() * .35, { up: true, hue: .5 + v * .3, lit: .55 }); }
    for (const o of low) o.reach *= .9 + .2 * o.seed;
    return { cx, cz, cy: heightAt(cx, cz), low, high, lianas };
  }
  return { cell };
}
