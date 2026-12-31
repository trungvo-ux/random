// The jungle as pure data. No DOM, no three. Everything here is deterministic from one seed, so the picture, the
// animals and the tests all agree about where a tree is. Metres, Y up, north is -Z, east is +X.
export const SIZE = 500, HALF = SIZE / 2, WATER = 0;           // playable square; still water surface is y = 0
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
  // The river wanders from the west and leaves east.
  // It falls off a cliff in the west, and a black lagoon lies to the south-east: both count as river to everything that asks (depth, nav, water).
  const fall = { x: -214, z: -80, r: 3, dir: 1.245, lip: 11.5, h: 11 }, lagoon = { x: 190, z: 130, r: 17 }, lakes = [fall, lagoon]; // dir: yaw the stream leaves by
  const river = spline([fall, { x: -170, z: -64 }, { x: -120, z: -38 }, { x: -62, z: -62 }, { x: -8, z: -18 }, { x: 46, z: -34 }, { x: 92, z: 12 }, { x: 150, z: -8 }, { x: 200, z: 20 }, { x: 246, z: 30 }, { x: 292, z: 44 }], 5);
  const start = { x: -128, z: 134, yaw: Math.PI * .8 };         // crash clearing, south-west. yaw 0 looks along +Z
  const exit = { x: 134, z: -14, r: 5 };                        // the boat, on the river bank to the east
  // Three things the boat needs. Each camp has a different neighbour.
  const camps = [
    { id: 'fuel', name: 'fuel can', x: -98, z: 34, r: 7, near: 'jaguar' },
    { id: 'battery', name: 'battery', x: 38, z: 96, r: 7, near: 'panther' },
    { id: 'prop', name: 'propeller', x: 30, z: -112, r: 7, near: 'anaconda' }];
  // Six places that need nothing from you. Finding one is the point. (x, z) is where the trail arrives; r is how near counts as found; pad levels the ground.
  const places = [
    { id: 'steps', name: 'The Steps', x: -36, z: 180, r: 13, pad: { x: -36, z: 196, r: 14 } },
    { id: 'falls', name: 'The Falls', x: -201, z: -62, r: 11 },
    { id: 'trunk', name: 'The Long Trunk', x: -143, z: -34, r: 8 },
    { id: 'old', name: 'The Old One', x: -192, z: 88, r: 12, pad: { x: -198, z: 88, r: 8 } },
    { id: 'hut', name: 'The Stilt Hut', x: 157, z: 131, r: 11 },
    { id: 'tail', name: 'The Other Half', x: 134, z: -180, r: 12, pad: { x: 138, z: -186, r: 8 } }], P = Object.fromEntries(places.map(p => [p.id, p]));
  const trailPts = [[start, { x: -138, z: 92 }, { x: -116, z: 62 }, camps[0]], [camps[0], { x: -58, z: 44 }, { x: -18, z: 72 }, camps[1]], [camps[1], { x: 74, z: 72 }, { x: 98, z: 44 }, { x: 120, z: 22 }, exit],
    [{ x: -18, z: 72 }, { x: -16, z: 28 }, { x: -20, z: -18 }, { x: -4, z: -58 }, camps[2]], [camps[2], { x: 72, z: -92 }, { x: 104, z: -52 }, { x: 128, z: -34 }, exit],
    [start, { x: -108, z: 170 }, { x: -72, z: 178 }, P.steps], [P.steps, { x: 2, z: 166 }, { x: 24, z: 130 }, camps[1]], [start, { x: -160, z: 118 }, P.old], [P.old, { x: -178, z: 52 }, { x: -136, z: 44 }, camps[0]],
    [camps[0], { x: -132, z: 8 }, P.trunk], [P.trunk, { x: -172, z: -36 }, P.falls], [{ x: -156, z: -66 }, { x: -120, z: -98 }, { x: -56, z: -138 }, { x: -8, z: -128 }, camps[2]],
    [camps[1], { x: 84, z: 122 }, { x: 126, z: 138 }, P.hut], [P.hut, { x: 158, z: 92 }, { x: 166, z: 44 }, { x: 152, z: 4 }, exit], [camps[2], { x: 66, z: -150 }, { x: 98, z: -178 }, P.tail], [P.tail, { x: 176, z: -138 }, { x: 170, z: -72 }, exit]];
  const trails = trailPts.map(p => spline(p, 4));
  // a polyline in short runs with a bounding circle each, so far ones cost one distance
  const runs = p => { const out = []; for (let a = 0; a < p.length - 1; a += 6) { const b = Math.min(p.length - 1, a + 6), m = p[a + b >> 1]; let r = 0; for (let i = a; i <= b; i++) r = Math.max(r, Math.hypot(p[i].x - m.x, p[i].z - m.z)); out.push({ a, b, x: m.x, z: m.z, r }); } return out; };
  const polyDist = (poly, x, z, d = 1e9) => { for (const c of poly.runs ||= runs(poly)) { if (Math.hypot(x - c.x, z - c.z) - c.r >= d) continue; for (let i = c.a; i < c.b; i++) { const q = segDist(x, z, poly[i], poly[i + 1]); if (q < d) d = q; } } return d; };
  const lakeDist = (x, z) => { let d = 1e9; for (const l of lakes) d = Math.min(d, Math.max(0, Math.hypot(x - l.x, z - l.z) - l.r)); return d; };
  // Distance fields are cached on a 2 m lattice and read bilinearly, and stop counting at 70 m (river) and 30 m (trail): cheap enough for every plant and every footstep.
  const L = 2, G = Math.ceil((SIZE + 80) / L) + 1, O = -(SIZE + 80) / 2, bake = f => { const a = new Float32Array(G * G); for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) a[j * G + i] = f(O + i * L, O + j * L); return (x, z) => { const u = clamp((x - O) / L, 0, G - 1.001), v = clamp((z - O) / L, 0, G - 1.001), i = u | 0, j = v | 0, s = u - i, t = v - j, k = j * G + i; return mix(mix(a[k], a[k + 1], s), mix(a[k + G], a[k + G + 1], s), t); }; };
  const riverDist = bake((x, z) => polyDist(river, x, z, Math.min(70, lakeDist(x, z)))), trailDist = bake((x, z) => trails.reduce((d, t) => polyDist(t, x, z, d), 30));
  const pads = places.filter(p => p.pad).map(p => p.pad), flats = [{ ...start, r: 11 }, ...camps, exit, P.falls, P.hut, ...pads].map(c => ({ x: c.x, z: c.z, r: c === P.falls || c === P.hut ? 5 : c.r }));
  const flatAt = (x, z) => { let f = 0; for (const c of flats) f = Math.max(f, 1 - smooth(c.r * .8, c.r * 2, Math.hypot(x - c.x, z - c.z))); return f; };
  const riverWidth = (x, z) => 6.5 + N(x * .012 + 40, z * .012) * 2.2;

  // The cliff the river falls from: a horseshoe, open downstream, that runs out into ordinary hillside at its two ends.
  const cliffAt = (x, z) => { const dx = x - fall.x, dz = z - fall.z, d = Math.hypot(dx, dz); if (d < 8 || d > 70) return 0; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - fall.dir), Math.cos(Math.atan2(dx, dz) - fall.dir))); return fall.h * smooth(fall.lip, fall.lip + 2, d + N(x * .4, z * .4, 2) * .7) * smooth(1.35, 2.0, a) * (1 - smooth(34, 66, d)); };
  function heightAt(x, z) { let h = land(x, z); for (const p of pads) { const d = Math.hypot(x - p.x, z - p.z); if (d < p.r * 1.8) h = mix(p.y ??= Math.max(1.6, land(p.x, p.z)), h, smooth(p.r, p.r * 1.8, d)); } return h; }
  function land(x, z) {
    const hill = 4.6 + N(x * .009, z * .009, 3) * 7.5 + N(x * .045 + 9, z * .045, 2) * 1.1, d = riverDist(x, z), w = riverWidth(x, z);
    let h = Math.max(1.1, hill); h = mix(1.5, h, smooth(w + 2, w + 30, d));
    h = mix(h, Math.min(h, 1.25), flatAt(x, z) * smooth(w, w + 6, d) * (x > 100 ? 1 : 0)); // the boat landing is low
    h -= (1 - smooth(.6, 2.4, trailDist(x, z))) * .22;                                       // trails are worn in
    h += N(x * .31, z * .31, 2) * .13;
    const bank = 1 - smooth(w - 3.2, w + 2.4, d); h = mix(h, mix(-.5, -1.7, smooth(3, 8, trailDist(x, z))) + N(x * .12, z * .12) * .2, bank); // trails cross at fords
    const edge = Math.max(Math.abs(x), Math.abs(z)); return h + smooth(HALF - 8, HALF + 22, edge) * 13 * smooth(w, w + 12, d) + cliffAt(x, z);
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
  const ok = (x, z, r, gap) => riverDist(x, z) > riverWidth(x, z) + 1.5 + r && trailDist(x, z) > 1.5 + r && flats.every(c => Math.hypot(c.x - x, c.z - z) > c.r + r) && near(x, z, r + gap).length === 0 && segDist(x, z, P.trunk, trailPts[11][0]) > 2.6 + r && segDist(x, z, P.falls, fall) > 4.5 + r; // the trunk stays clear to walk, and the first look at the falls open
  const lay = (n0, tries0, make) => { const k0 = ((SIZE + 44) / 384) ** 2, n = Math.round(n0 * k0), tries = tries0 * k0; for (let i = 0, k = 0; k < n && i < tries; i++) { const o = make((R() - .5) * (SIZE + 44), (R() - .5) * (SIZE + 44)); if (o) k++; } };
  // Thickets are where you hide. They hug the trails so there is always a next one.
  for (const t of trails) for (let i = 4; i < t.length - 3; i += 4 + (R() * 3 | 0)) { const s = R() < .5 ? -1 : 1, a = t[i], b = t[i + 1], l = Math.hypot(b.x - a.x, b.z - a.z) || 1, d = 4 + R() * 3, o = { x: a.x - (b.z - a.z) / l * d * s, z: a.z + (b.x - a.x) / l * d * s, r: 2.4 + R() * 1.4 }; if (riverDist(o.x, o.z) > riverWidth(o.x, o.z) + 4 && thickets.every(q => Math.hypot(q.x - o.x, q.z - o.z) > 8) && flatAt(o.x, o.z) < .3) { thickets.push(o); tnear.add(o); } }
  const put = (list, o) => { o.y = heightAt(o.x, o.z); list.push(o); solid.add(o); return o; };
  // species: 0 buttressed emergent giant, 1 smooth-barked canopy tree, 2 mossy mid-storey tree, 3 palm, 4 strangler fig
  // the Old One: a giant that was old when the river moved
  put(trees, { kind: 'tree', species: 0, x: P.old.pad.x, z: P.old.pad.z, r: 2.5, scale: 2.05, rot: 1.1, tint: .5, old: true });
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
  function collide(x, z, r, skip, y) { for (let pass = 0; pass < 3; pass++) for (const o of near(x, z, r)) { if (skip && skip(o)) continue; const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz) || 1e-4, m = r + o.r * (o.kind === 'rock' ? .85 : 1); if (d < m) { x = o.x + dx / d * m; z = o.z + dz / d * m; } } const q = wall(x, z, r, y), e = HALF - 2; return { x: clamp(q.x, -e, e), z: clamp(q.z, -e, e) }; }
  // Metres left before the end of the world.
  const edgeAt = (x, z) => HALF - 2 - Math.max(Math.abs(x), Math.abs(z));
  // How much of a sight line survives, 0..1. Trunks and hills stop it; leaves eat it by the metre if it passes low.
  const buf = []; function sight(ax, ay, az, bx, by, bz) {
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.ceil(d / 1.2)); let t = 1;
    for (let i = 1; i < n; i++) { const s = i / n, x = mix(ax, bx, s), y = mix(ay, by, s), z = mix(az, bz, s), g = heightAt(x, z); if (y < g + .02) return 0;
      for (const o of near(x, z, .05, buf)) if (o.kind === 'tree' || y < g + (o.h || 1)) return 0;
      const u = undergrowthAt(x, z), top = .35 + u * 1.5; if (y < g + top) t *= Math.pow(1 - u * .62, d / n); if (t < .02) return 0; }
    return t; }

  // Built floors: { x, z, rot, hx, hz, y0, y1, under, surface }. Local +z runs along yaw `rot`; the top slopes from y0 at -hz to y1 at +hz. `under` ones can be walked beneath.
  const decks = [], local = (o, x, z) => { const s = Math.sin(o.rot), c = Math.cos(o.rot), dx = x - o.x, dz = z - o.z; return [dx * c - dz * s, dx * s + dz * c]; }, topOf = (o, v) => mix(o.y0, o.y1, clamp((v + o.hz) / (2 * o.hz), 0, 1));
  const STEP = .7; // what a floor may rise above your feet before it is a wall
  { const p = P.steps.pad, y = heightAt(p.x, p.z), T = (h, half) => decks.push({ id: 'steps', x: p.x, z: p.z, rot: 0, hx: half, hz: half, y0: y + h, y1: y + h, surface: 'rock' }); T(1.5, 9); T(3, 6.6); T(4.5, 4.2);
    decks.push({ id: 'steps', stair: true, x: p.x, z: p.z - 7.6, rot: 0, hx: 1.7, hz: 3.5, y0: y, y1: y + 4.5, surface: 'rock' }); } // the stair faces north, where the trail comes from
  { const a = P.trunk, b = trailPts[11][0], dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), rot = Math.atan2(dx, dz); decks.push({ id: 'trunk', x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, rot, hx: .62, hz: l / 2 - .5, y0: heightAt(a.x, a.z) + .45, y1: heightAt(b.x, b.z) + .45, under: true, surface: 'wood' }); }
  { const h = P.hut, dx = lagoon.x - h.x, dz = lagoon.z - h.z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, rot = Math.atan2(dx, dz), y = 1.75, g = heightAt(h.x + ux * 1.5, h.z + uz * 1.5), D = (from, len, half, y0, y1) => decks.push({ id: 'hut', x: h.x + ux * (from + len / 2), z: h.z + uz * (from + len / 2), rot, hx: half, hz: len / 2, y0, y1, under: true, surface: 'wood' });
    D(1.5, 3, .7, g, y); D(4.5, 4.5, .8, y, y); D(9, 5, 2.6, y, y); D(14, 6, .7, y, .55); } // ramp, gangway, the hut's floor, a jetty going down to the water
  // The floor under a point for someone whose feet are at y: the highest thing they could be standing on. null when it is only the ground.
  const deckAt = (x, z, y = 1e9) => { let best = null, by = -1e9; for (const o of decks) { const [u, v] = local(o, x, z); if (Math.abs(u) > o.hx || Math.abs(v) > o.hz) continue; const t = topOf(o, v); if (t <= y + STEP && t > by) { by = t; best = o; } } return best && by > heightAt(x, z) - .05 ? { deck: best, y: by } : null; };
  const floorAt = (x, z, y) => { const g = heightAt(x, z), d = deckAt(x, z, y); return d ? Math.max(g, d.y) : g; };
  // Keep a circle out of the sides of floors that are walls to it. Without y (animals, plants) every closed floor is a wall.
  function wall(x, z, r, y = -1e9) { for (const o of decks) { if (o.under) continue; const [u, v] = local(o, x, z), a = o.hx + r - Math.abs(u), b = o.hz + r - Math.abs(v); if (a <= 0 || b <= 0) continue; if (topOf(o, v) <= y + STEP) continue; if (decks.some(q => q.stair && Math.abs(local(q, x, z)[0]) < q.hx && Math.abs(local(q, x, z)[1]) < q.hz + r && topOf(q, local(q, x, z)[1]) <= y + STEP && topOf(q, local(q, x, z)[1]) >= y - 1.2)) continue; const s = Math.sin(o.rot), c = Math.cos(o.rot), du = a < b ? a * (Math.sign(u) || 1) : 0, dv = a < b ? 0 : b * (Math.sign(v) || 1); x += du * c + dv * s; z += dv * c - du * s; } return { x, z }; }

  // Things people left behind arrive with their own circles once the scene is built (before a game is created).
  const props = []; function addSolids(list) { for (const o of list) { const s = { kind: 'prop', h: 1, ...o }; props.push(s); solid.add(s); } }

  // Beats: loops the animals walk when nothing is bothering them.
  const loop = (cx, cz, r, n = 7) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, q = r * (.7 + .5 * R()); let p = { x: clamp(cx + Math.cos(a) * q, -HALF + 8, HALF - 8), z: clamp(cz + Math.sin(a) * q, -HALF + 8, HALF - 8) }; for (let k = 0; k < 20 && riverDist(p.x, p.z) < riverWidth(p.x, p.z) + 4; k++) p = { x: p.x + (cx - p.x) * .15, z: p.z + (cz - p.z) * .15 }; return collide(p.x, p.z, .6); });
  const at = x => { let b = 0; river.forEach((p, i) => { if (Math.abs(p.x - x) < Math.abs(river[b].x - x)) b = i; }); return b; };
  const along = (i0, i1) => river.slice(i0, i1).map(p => ({ x: p.x, z: p.z }));
  const spawns = [
    { species: 'jaguar', beat: loop(-84, 44, 34, 8) }, { species: 'jaguar', beat: loop(82, 46, 36, 8) },
    { species: 'panther', beat: loop(28, 84, 32, 8) }, { species: 'panther', beat: loop(70, -82, 36, 8) },
    { species: 'caiman', beat: along(at(-104), at(-26)) }, { species: 'caiman', beat: along(at(52), at(116)) },
    { species: 'anaconda', beat: loop(22, -100, 17, 6) }, { species: 'anaconda', beat: loop(-34, -34, 15, 6) },
    { species: 'jaguar', beat: loop(-52, 158, 34, 8) }, { species: 'panther', beat: loop(132, -156, 36, 8) }, { species: 'panther', beat: loop(-176, 30, 32, 8) },
    { species: 'caiman', beat: Array.from({ length: 7 }, (_, i) => ({ x: lagoon.x + Math.sin(i / 7 * 6.283) * 14, z: lagoon.z + Math.cos(i / 7 * 6.283) * 14 })) }];
  // behind the falls: rock you cannot walk up
  for (let a = -1.75; a <= 1.75; a += .085) { const q = fall.dir + Math.PI + a, d = fall.lip + .9; solid.add({ kind: 'cliff', x: fall.x + Math.sin(q) * d, z: fall.z + Math.cos(q) * d, r: .8, h: fall.h }); }
  return { props, addSolids, places, fall, lagoon, lakes, decks, deckAt, floorAt, edgeAt, seed, SIZE, HALF, WATER, river, trails, start, exit, camps, trees, rocks, logs, thickets, spawns, heightAt, waterDepthAt, surfaceAt, undergrowthAt, riverDist, riverWidth, trailDist, flatAt, near, collide, rise, sight, noise: N };
}
