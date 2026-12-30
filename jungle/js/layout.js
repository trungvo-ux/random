// The jungle as pure data. No DOM, no three. Everything here is deterministic from one seed, so the picture, the
// animals and the tests all agree about where a tree is. Metres, Y up, north is -Z, east is +X.
export const SIZE = 340, HALF = SIZE / 2, WATER = 0;           // playable square; still water surface is y = 0
export const CLIMB = .95;                                        // anything lower than this can be stepped up on

export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

function noise2(seed) {
  const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
  const v = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * f * (f * (f * 6 - 15) + 10), w = g * g * g * (g * (g * 6 - 15) + 10);
    return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), w) * 2 - 1; };
  return (x, y, oct = 1) => { let s = 0, a = 1, t = 0; for (let o = 0; o < oct; o++) { s += v(x, y) * a; t += a; a *= .5; x = x * 2.03 + 17.1; y = y * 2.03 - 9.7; } return s / t; };
}
const segDist = (px, pz, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - a.x - dx * t, pz - a.z - dz * t); };
function spline(p, step = 3) { const out = []; for (let i = 0; i < p.length - 1; i++) { const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c, n = Math.ceil(Math.hypot(c.x - b.x, c.z - b.z) / step);
  for (let k = 0; k < n; k++) { const t = k / n, q = (A, B, C, D) => .5 * (2 * B + (C - A) * t + (2 * A - 5 * B + 4 * C - D) * t * t + (3 * B - A - 3 * C + D) * t * t * t); out.push({ x: q(a.x, b.x, c.x, d.x), z: q(a.z, b.z, c.z, d.z) }); } } out.push(p[p.length - 1]); return out; }

// Uniform grid of circles, for "what is near here" questions.
class Grid { constructor(cell = 8) { this.c = cell; this.m = new Map(); }
  k(i, j) { return i * 4096 + j; }
  add(o) { const c = this.c, r = o.r || 0; for (let i = Math.floor((o.x - r + 1e3) / c); i <= Math.floor((o.x + r + 1e3) / c); i++) for (let j = Math.floor((o.z - r + 1e3) / c); j <= Math.floor((o.z + r + 1e3) / c); j++) { const k = this.k(i, j); (this.m.get(k) || this.m.set(k, []).get(k)).push(o); } }
  near(x, z, r, out = []) { const c = this.c; out.length = 0; for (let i = Math.floor((x - r + 1e3) / c); i <= Math.floor((x + r + 1e3) / c); i++) for (let j = Math.floor((z - r + 1e3) / c); j <= Math.floor((z + r + 1e3) / c); j++) for (const o of this.m.get(this.k(i, j)) || []) if (Math.hypot(o.x - x, o.z - z) < r + (o.r || 0) && !out.includes(o)) out.push(o); return out; } }

export function createLayout(seed = 7) {
  const R = rng(seed), N = noise2(seed), M = noise2(seed + 91);
  // The river enters north-west, wanders, and leaves east. A side pool sits off it.
  const river = spline([{ x: -190, z: -60 }, { x: -120, z: -38 }, { x: -62, z: -62 }, { x: -8, z: -18 }, { x: 46, z: -34 }, { x: 92, z: 12 }, { x: 150, z: -8 }, { x: 200, z: 20 }], 5);
  const start = { x: -128, z: 134, yaw: Math.PI * .8 };         // crash clearing, south-west. yaw 0 looks along +Z
  const exit = { x: 134, z: -14, r: 5 };                        // the boat, on the river bank to the east
  // Three things the boat needs. Each camp has a different neighbour.
  const camps = [
    { id: 'fuel', name: 'fuel can', x: -98, z: 34, r: 7, near: 'jaguar' },
    { id: 'battery', name: 'battery', x: 38, z: 96, r: 7, near: 'panther' },
    { id: 'prop', name: 'propeller', x: 30, z: -112, r: 7, near: 'anaconda' }];
  const trailPts = [[start, { x: -138, z: 92 }, { x: -116, z: 62 }, camps[0]], [camps[0], { x: -58, z: 44 }, { x: -18, z: 72 }, camps[1]], [camps[1], { x: 74, z: 72 }, { x: 98, z: 44 }, { x: 120, z: 22 }, exit],
    [{ x: -18, z: 72 }, { x: -16, z: 28 }, { x: -20, z: -18 }, { x: -4, z: -58 }, camps[2]], [camps[2], { x: 72, z: -92 }, { x: 104, z: -52 }, { x: 128, z: -34 }, exit]];
  const trails = trailPts.map(p => spline(p, 4));
  const pathGrid = new Grid(16), polyDist = (poly, x, z) => { let d = 1e9; for (let i = 0; i < poly.length - 1; i++) d = Math.min(d, segDist(x, z, poly[i], poly[i + 1])); return d; };
  // Distance fields are cached on a 2 m lattice and read bilinearly: cheap enough for every plant and every footstep.
  const L = 2, G = Math.ceil((SIZE + 80) / L) + 1, O = -(SIZE + 80) / 2, bake = f => { const a = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) a[j * G + i] = f(O + i * L, O + j * L); return (x, z) => { const u = clamp((x - O) / L, 0, G - 1.001), v = clamp((z - O) / L, 0, G - 1.001), i = u | 0, j = v | 0, s = u - i, t = v - j, k = j * G + i; return mix(mix(a[k], a[k + 1], s), mix(a[k + G], a[k + G + 1], s), t); }; };
  const riverDist = bake((x, z) => polyDist(river, x, z)), trailDist = bake((x, z) => Math.min(...trails.map(t => polyDist(t, x, z))));
  const flats = [{ ...start, r: 11 }, ...camps, exit];
  const flatAt = (x, z) => { let f = 0; for (const c of flats) f = Math.max(f, 1 - smooth(c.r * .8, c.r * 2, Math.hypot(x - c.x, z - c.z))); return f; };
  const riverWidth = (x, z) => 6.5 + N(x * .012 + 40, z * .012) * 2.2;

  function heightAt(x, z) {
    const hill = 4.6 + N(x * .009, z * .009, 3) * 7.5 + N(x * .045 + 9, z * .045, 2) * 1.1, d = riverDist(x, z), w = riverWidth(x, z);
    let h = Math.max(1.1, hill); h = mix(1.5, h, smooth(w + 2, w + 30, d));
    h = mix(h, Math.min(h, 1.25), flatAt(x, z) * smooth(w, w + 6, d) * (x > 100 ? 1 : 0)); // the boat landing is low
    h -= (1 - smooth(.6, 2.4, trailDist(x, z))) * .22;                                       // trails are worn in
    h += N(x * .31, z * .31, 2) * .13;
    const bank = 1 - smooth(w - 3.2, w + 2.4, d); h = mix(h, mix(-.5, -1.7, smooth(3, 8, trailDist(x, z))) + N(x * .12, z * .12) * .2, bank); // trails cross at fords
    const edge = Math.max(Math.abs(x), Math.abs(z)); return h + smooth(HALF - 8, HALF + 22, edge) * 13 * smooth(w, w + 12, d);
  }
  const waterDepthAt = (x, z) => Math.max(0, WATER - heightAt(x, z));
  // loudness per surface lives in the simulation; this only names what is underfoot
  function surfaceAt(x, z) {
    const h = heightAt(x, z); if (h < WATER - .05) return 'water'; if (h < .55) return 'mud';
    for (const o of near(x, z, .1)) if (o.kind === 'log') return 'wood'; else if (o.kind === 'rock') return 'rock';
    if (trailDist(x, z) < 1.3) return 'dirt'; return N(x * .06 + 200, z * .06, 2) > .12 ? 'moss' : 'litter';
  }
  // 0 = bare, 1 = a wall of leaves. Drives plant density, sight lines and how loud brushing through is.
  function undergrowthAt(x, z) {
    let u = .42 + M(x * .035, z * .035, 3) * .95; for (const t of tnear.near(x, z, .1, tbuf)) u = Math.max(u, 1 - .55 * Math.pow(Math.hypot(x - t.x, z - t.z) / t.r, 3));
    u *= smooth(.7, 3.2, trailDist(x, z)); u *= 1 - flatAt(x, z) * .85; const h = heightAt(x, z); return clamp(u * smooth(.1, .8, h), 0, 1);
  }
  const tnear = new Grid(12), tbuf = [], thickets = [], solid = new Grid(8), sbuf = [], trees = [], rocks = [], logs = [];
  const near = (x, z, r, out = sbuf) => solid.near(x, z, r, out);
  const ok = (x, z, r, gap) => riverDist(x, z) > riverWidth(x, z) + 1.5 + r && trailDist(x, z) > 1.5 + r && flats.every(c => Math.hypot(c.x - x, c.z - z) > c.r + r) && near(x, z, r + gap).length === 0;
  const lay = (n, tries, make) => { for (let i = 0, k = 0; k < n && i < tries; i++) { const o = make((R() - .5) * (SIZE + 44), (R() - .5) * (SIZE + 44)); if (o) k++; } };
  // Thickets are where you hide. They hug the trails so there is always a next one.
  for (const t of trails) for (let i = 4; i < t.length - 3; i += 4 + (R() * 3 | 0)) { const s = R() < .5 ? -1 : 1, a = t[i], b = t[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, d = 4 + R() * 3, o = { x: a.x - (b.z - a.z) / l * d * s, z: a.z + (b.x - a.x) / l * d * s, r: 2.4 + R() * 1.4 }; if (riverDist(o.x, o.z) > riverWidth(o.x, o.z) + 4 && thickets.every(q => Math.hypot(q.x - o.x, q.z - o.z) > 8) && flatAt(o.x, o.z) < .3) { thickets.push(o); tnear.add(o); } }
  const put = (list, o) => { o.y = heightAt(o.x, o.z); list.push(o); solid.add(o); return o; };
  // species: 0 buttressed emergent giant, 1 smooth-barked canopy tree, 2 mossy mid-storey tree, 3 palm, 4 strangler fig
  lay(70, 4000, (x, z) => { const s = R() < .22 ? 4 : 0, r = s ? 1.5 : 1.25; return ok(x, z, r, 7) && !tnear.near(x, z, r).length && put(trees, { kind: 'tree', species: s, x, z, r, scale: .85 + R() * .45, rot: R() * 6.283, tint: R() }); });
  lay(420, 12000, (x, z) => { const s = R() < .55 ? 1 : 2, r = s === 1 ? .42 : .3; return ok(x, z, r, 2.6) && !tnear.near(x, z, r).length && put(trees, { kind: 'tree', species: s, x, z, r, scale: .75 + R() * .6, rot: R() * 6.283, tint: R() }); });
  lay(230, 8000, (x, z) => ok(x, z, .22, 1.8) && put(trees, { kind: 'tree', species: 3, x, z, r: .22, scale: .7 + R() * .6, rot: R() * 6.283, tint: R() }));
  lay(130, 5000, (x, z) => { const r = .5 + R() * R() * 1.7; return ok(x, z, r, .6) && put(rocks, { kind: 'rock', x, z, r, h: r * (.7 + R() * .5), variant: R() * 3 | 0, rot: R() * 6.283 }); });
  // river stones: wading past them is slow but the banks are mud
  for (let i = 3; i < river.length - 3; i += 3) { const a = river[i], w = riverWidth(a.x, a.z), s = R() < .5 ? -1 : 1, r = .5 + R(), x = a.x + (R() - .5) * 3, z = a.z + s * (w - 1 + R() * 2); if (Math.hypot(x - exit.x, z - exit.z) > 12) put(rocks, { kind: 'rock', x, z, r, h: r * .9, variant: R() * 3 | 0, rot: R() * 6.283, wet: true }); }
  // fallen trunks: walkable length is approximated for physics by a row of circles
  lay(34, 2500, (x, z) => { if (!ok(x, z, 2.5, .5)) return; const len = 5 + R() * 6, r = .32 + R() * .3, rot = R() * 6.283, o = { kind: 'log', x, z, r, len, rot, y: heightAt(x, z), variant: R() * 2 | 0 }; for (let t = -len / 2; t <= len / 2; t += r * 1.5) { const cx = x + Math.sin(rot) * t, cz = z + Math.cos(rot) * t; if (trailDist(cx, cz) < 1.8) return; } logs.push(o); for (let t = -len / 2; t <= len / 2; t += r * 1.5) solid.add({ kind: 'log', x: x + Math.sin(rot) * t, z: z + Math.cos(rot) * t, r, h: r * 2, log: o }); return o; });

  // What a boot finds at a spot: the ground, or the back of a low rock or log on it. The game climbs by it and the feet land on it, so the two never disagree.
  const rise = (x, z, pad = 0) => { let y = 0; for (const o of near(x, z, pad)) if (o.kind !== 'tree' && (o.h || 9) < CLIMB) { const t = Math.hypot(o.x - x, o.z - z) / (o.r + pad); if (t < 1) y = Math.max(y, (o.kind === 'log' ? o.h : o.h * .85) * Math.sqrt(1 - t * t)); } return y; };
  // Slide a circle out of everything solid. Logs and low rocks can be climbed by the caller if it wants (o.h).
  function collide(x, z, r, skip) { for (let pass = 0; pass < 3; pass++) for (const o of near(x, z, r)) { if (skip && skip(o)) continue; const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1e-4, m = r + o.r * (o.kind === 'rock' ? .85 : 1); if (d < m) { x = o.x + dx / d * m; z = o.z + dz / d * m; } } const e = HALF - 2; return { x: clamp(x, -e, e), z: clamp(z, -e, e) }; }
  // How much of a sight line survives, 0..1. Trunks and hills stop it; leaves eat it by the metre if it passes low.
  const buf = []; function sight(ax, ay, az, bx, by, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(d / 1.2)); let t = 1;
    for (let i = 1; i < n; i++) { const s = i / n, x = mix(ax, bx, s), y = mix(ay, by, s), z = mix(az, bz, s), g = heightAt(x, z); if (y < g + .02) return 0;
      for (const o of near(x, z, .05, buf)) if (o.kind === 'tree' || y < g + (o.h || 1)) return 0;
      const u = undergrowthAt(x, z), top = .35 + u * 1.5; if (y < g + top) t *= Math.pow(1 - u * .62, d / n); if (t < .02) return 0; }
    return t; }

  // Things people left behind arrive with their own circles once the scene is built (before a game is created).
  const props = []; function addSolids(list) { for (const o of list) { const s = { kind: 'prop', h: 1, ...o }; props.push(s); solid.add(s); } }

  // Beats: loops the animals walk when nothing is bothering them.
  const loop = (cx, cz, r, n = 7) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, q = r * (.7 + .5 * R()); let p = { x: clamp(cx + Math.cos(a) * q, -HALF + 8, HALF - 8), z: clamp(cz + Math.sin(a) * q, -HALF + 8, HALF - 8) }; for (let k = 0; k < 20 && riverDist(p.x, p.z) < riverWidth(p.x, p.z) + 4; k++) p = { x: p.x + (cx - p.x) * .15, z: p.z + (cz - p.z) * .15 }; return collide(p.x, p.z, .6); });
  const along = (i0, i1) => river.slice(i0, i1).map(p => ({ x: p.x, z: p.z }));
  const spawns = [
    { species: 'jaguar', beat: loop(-84, 44, 34, 8) }, { species: 'jaguar', beat: loop(82, 46, 36, 8) },
    { species: 'panther', beat: loop(28, 84, 32, 8) }, { species: 'panther', beat: loop(70, -82, 36, 8) },
    { species: 'caiman', beat: along(18, 34) }, { species: 'caiman', beat: along(50, 64) },
    { species: 'anaconda', beat: loop(22, -100, 17, 6) }, { species: 'anaconda', beat: loop(-34, -34, 15, 6) }];
  return { props, addSolids, seed, SIZE, HALF, WATER, river, trails, start, exit, camps, trees, rocks, logs, thickets, spawns, heightAt, waterDepthAt, surfaceAt, undergrowthAt, riverDist, riverWidth, trailDist, flatAt, near, collide, rise, sight, noise: N };
}
