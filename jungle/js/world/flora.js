// The jungle's plants: trees and logs from the layout, undergrowth grown cell by cell around the player, lianas, epiphytes, crowns and a leafy ceiling.
import * as THREE from 'three';
import { rng, smooth } from '../layout.js';
import { loadLib, Batch } from './flora/batch.js';
import { leafMaterial, barkMaterial, lianaMaterial } from './flora/materials.js';
import { createPlanter, CELL } from './flora/place.js';

// near / mid switch distances and reach in metres at quality 1; w is how wide the cross-fade is
const D = { small: [3.6, 9, 19], med: [5.5, 15, 40], big: [7, 20, 130], bush: [8, 17, 60], tree: [11, 30, 170], crown: [15, 38, 170], palmtop: [7, 34, 170], ceil: [14, 30, 170], log: [9, 22, 70], epi: [5, 12, 36], sap: [9.5, 22, 110] };
const KIND = { fern: 'med', treefern: 'big', heliconia: 'big', alocasia: 'med', philo: 'med', palmlet: 'big', shrub: 'bush', thick: 'bush', seedling: 'small', grass: 'small', bromel: 'small', epi: 'epi', epifern: 'epi', creeper: 'small', litter: 'small', sapling: 'sap', climb: 'epi', curtain: 'sap', snag: 'med', bushtree: 'sap', fringe: 'sap', giant: 'tree', fig: 'tree', tall: 'tree', mossy: 'tree', palm: 'tree', log: 'log', canopy: 'ceil', vinecard: 'ceil' };
const CASTS = { treefern: 1, heliconia: 1, alocasia: 1, philo: 1, palmlet: 1, shrub: 1, thick: 1, fern: 2, sapling: 2, bushtree: 2, snag: 1, giant: 1, fig: 1, tall: 1, mossy: 1, palm: 1, log: 1 };

export async function createFlora(ctx) {
  const { layout, quality } = ctx, group = new THREE.Group(); group.name = 'flora'; ctx.flora = { wet: { value: .85 }, lens: { value: .42 } };
  const lo = quality.name === 'low' || quality.name === 'medium', T = (p, o) => ctx.tex('flora/' + p, o), C = { srgb: true }, R = { repeat: true }, CR = { srgb: true, repeat: true };
  const half = t => { if (!lo || t.image.width <= 1024) return t; const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(t.image, 0, 0, 1024, 1024); t.image = c; t.needsUpdate = true; return t; };   // phones keep the branch atlas at half size
  const [plants, bark, crowns, trees, leafC, leafN, clC, clN, mossC, mossN, gC, gN, mC, mN, pC, pN, aC, aN] = await Promise.all([loadLib(ctx, 'plants'), loadLib(ctx, 'bark'), loadLib(ctx, 'crowns'), ctx.json('flora/trees.json'),
    T('leaf-c.webp', C), T(`leaf-n.jpg`), T('cluster-c.webp', C).then(half), T('cluster-n.jpg').then(half), T('moss-c.webp', CR), T('moss-n.jpg', R), T('bark-giant-c.webp', CR), T('bark-giant-n.jpg', R), T('bark-mossy-c.webp', CR), T('bark-mossy-n.jpg', R), T('bark-pale-c.webp', CR), T('bark-pale-n.jpg', R), T('bark-palm-c.webp', CR), T('bark-palm-n.jpg', R)]);
  const moss = { moss: mossC, mossN };
  const mat = {
    leaf: leafMaterial(ctx, { map: leafC, normal: leafN, key: 'p' }), palmtop: leafMaterial(ctx, { map: leafC, normal: leafN, sway: .5, flutter: .03, part: false, key: 't' }),
    crown: leafMaterial(ctx, { map: clC, normal: clN, sway: .55, flutter: .05, part: false, cluster: true, size: lo ? 1024 : 2048, key: 'c' }),
    bush: leafMaterial(ctx, { map: clC, normal: clN, sway: .20, flutter: .02, cluster: true, size: lo ? 1024 : 2048, key: 'b' }),
    giant: barkMaterial(ctx, { map: gC, normal: gN, ...moss, tri: .78, key: 'g', bump: 1.25 }), fig: barkMaterial(ctx, { map: mC, normal: mN, ...moss, tri: 1.3, key: 'f', bump: 1.0, mossy: .9 }),
    tall: barkMaterial(ctx, { map: pC, normal: pN, ...moss, key: 't', mossy: .9 }), mossy: barkMaterial(ctx, { map: mC, normal: mN, ...moss, key: 'm', mossy: 1.1 }), palm: barkMaterial(ctx, { map: aC, normal: aN, ...moss, key: 'p', mossy: .7 }), log: barkMaterial(ctx, { map: mC, normal: mN, ...moss, key: 'l', mossy: 1.05, lengthways: true }) };
  // ---- models
  const types = {}, list = [], far = quality.view * 1.35, K = { low: .5, medium: .56, high: 1.05, ultra: 1.6 }[quality.name] || 1, shadowR = { low: 9, medium: 13, high: 17, ultra: 28 }[quality.name] || 13;
  // phones draw one model of each kind at several sizes: half the draw calls
  const ALIAS = lo ? { fern1: ['fern0', 1.15], fern2: ['fern0', .8], treefern1: ['treefern0', .75], heliconia1: ['heliconia0', .72], heliconia2: ['heliconia0', 1.2], alocasia1: ['alocasia0', .68], palmlet1: ['palmlet0', .68], shrub2: ['shrub0', .8], seedling1: ['seedling0', .75], seedling2: ['seedling0', 1.1], grass1: ['grass0', 1.3], creeper1: ['creeper0', .8], litter1: ['litter0', .85], sapling2: ['sapling0', 1.35], climb2: ['climb0', 1], curtain1: ['curtain0', .7], bushtree1: ['bushtree0', 1.35], bromel0: ['epi0', 1], tall1: ['tall0', 1], mossy1: ['mossy0', 1], palm1: ['palm0', 1], giant1: ['giant0', 1], log1: ['log0', 1], canopy1: ['canopy0', 1], 'x-tall1': 1, 'x-mossy1': 1, 'x-palm1': 1, 'x-giant1': 1 } : {}, FLAT = { small: 1, epi: 1, crown: 1, ceil: 1, log: 1, med: 1 }, LOCAST = { giant: 1, fig: 1, tall: 1, mossy: 1, palm: 1, heliconia: 1, thick: 1, palmlet: 1 };
  const add = (name, lods, material) => { if (ALIAS[name]) return; const base = name.replace(/^x-/, '').replace(/\d+$/, ''), kind = name.startsWith('x-') ? (base === 'palm' ? 'palmtop' : 'crown') : KIND[base], d = D[kind], t = types[name] = { name, i: list.length, kind, d0: d[0] * K * (lo && kind === 'bush' ? .7 : 1), d1: d[1] * K, d2: Math.min(d[2] * Math.sqrt(K), far), lods: lods.map((l, i) => { if (lo && FLAT[kind] && i === 0 && lods.length > 2) return null; const b = new Batch(l, i && name in plants && crowns['c-' + name] ? mat.bush : material); group.add(b.mesh); return b; }), r: Math.max(...lods.map(l => l.r)), y0: Math.min(...lods.map(l => l.y0)), y1: Math.max(...lods.map(l => l.y1)), h: 0 }; t.lods[0] ||= t.lods[1]; t.h = Math.max(t.r, (t.y1 - t.y0) / 2);
    const cast = !name.startsWith('x-') && (!lo || LOCAST[base]) && CASTS[base]; if (cast) { const k = Math.min(lods.length - 1, lo && kind !== 'tree' ? 2 : cast); t.shadow = new Batch(lods[k], k && name in plants && crowns['c-' + name] ? mat.bush : material, { shadowOnly: true }); group.add(t.shadow.mesh); t.sr = kind === 'tree' ? shadowR * 2.2 : shadowR; } list.push(t); return t; };
  for (const k in plants) add(k, crowns['c-' + k] ? [plants[k][0], ...crowns['c-' + k]] : plants[k], mat.leaf); for (const k in bark) add(k, bark[k], mat[k.replace(/\d+$/, '')]); for (const k in crowns) if (!k.startsWith('c-')) add(k, crowns[k], k.startsWith('x-palm') ? mat.palmtop : /bushtree|fringe/.test(k) ? mat.bush : mat.crown);
  // lianas share one tube
  const tube = (() => { const N = 34, S = 6, p = [], n = [], u = [], c = [], ix = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= S; j++) { const a = j / S * 6.28318, w = i / N * 26; p.push(Math.cos(a + w) * (1 + .3 * Math.cos(a * 2)), i / N, Math.sin(a + w) * (1 + .3 * Math.cos(a * 2))); n.push(Math.cos(a + w), 0, Math.sin(a + w)); u.push(j / S, i / N * 5); c.push(.95, .55, 0, 0); if (i < N && j < S) { const q = i * (S + 1) + j; ix.push(q, q + S + 1, q + 1, q + 1, q + S + 1, q + S + 2); } }
    return { tris: ix.length / 3, attrs: { position: new THREE.Float32BufferAttribute(p, 3), normal: new THREE.Float32BufferAttribute(n, 3), uv: new THREE.Float32BufferAttribute(u, 2), aC: new THREE.Float32BufferAttribute(c, 4) }, index: new THREE.Uint16BufferAttribute(ix, 1) }; })();
  const lianas = new Batch(tube, lianaMaterial(ctx, { map: mC, normal: mN, ...moss, mossy: .9 }), { cap: 64 }); lianas.mesh.name = 'lianas'; group.add(lianas.mesh);

  // ---- growing
  const planter = createPlanter(ctx, types, trees, ALIAS), cells = new Map(), key = (i, j) => i * 1024 + j, G = quality.view * 1.3, wantR = Math.ceil(G / CELL), order = [];
  for (let i = -wantR; i <= wantR; i++) for (let j = -wantR; j <= wantR; j++) { const d = Math.hypot(i, j) * CELL; if (d <= G) order.push([d, i, j]); } order.sort((a, b) => a[0] - b[0]);
  const ci = v => Math.floor(v / CELL) + 512; let lastI = 1e9, lastJ = 1e9, cursor = 0;
  function grow(px, pz, ms, limit = 1e9) { const i0 = ci(px), j0 = ci(pz); if (i0 !== lastI || j0 !== lastJ) { lastI = i0; lastJ = j0; cursor = 0; for (const [k, c] of cells) if (Math.hypot(c.cx - px, c.cz - pz) > G + CELL * 3) cells.delete(k); }
    const t0 = performance.now(); while (cursor < order.length && order[cursor][0] <= limit) { const i = i0 + order[cursor][1], j = j0 + order[cursor][2], k = key(i, j); if (!cells.has(k)) { cells.set(k, planter.cell(i - 512, j - 512)); if (performance.now() - t0 > ms) { cursor++; return; } } cursor++; } }

  const fr = new THREE.Frustum(), pm = new THREE.Matrix4(), sp = new THREE.Sphere(), cam = new THREE.Vector3(); let first = true, stats = { tris: 0, calls: 0, shadowCalls: 0, inst: 0, cells: 0 };
  function update(dt, camera, playerPos) {
    const at = playerPos || camera.getWorldPosition(cam); if (first) { grow(at.x, at.z, 700, Math.min(G, 34)); first = false; } else grow(at.x, at.z, .5); const tg = performance.now();
    camera.updateMatrixWorld(); camera.getWorldPosition(cam); pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); fr.setFromProjectionMatrix(pm); const zoom = Math.max(1, (1 / Math.tan(camera.fov * Math.PI / 360)) / 1.9);
    { const e = Math.hypot(cam.x - at.x, cam.y - at.y - 1.5, cam.z - at.z); ctx.flora.lens.value = playerPos ? .42 + .95 * smooth(.6, 1.7, e) : .42; }   // third person: clear a wider bubble in front of the lens
    for (const t of list) { t.lods.forEach(b => { b.n = 0; }); if (t.shadow) t.shadow.n = 0; } lianas.n = 0;
    for (const c of cells.values()) {
      const cd = Math.hypot(c.cx - cam.x, c.cz - cam.z) - CELL * .75; if (cd > far) continue; sp.center.set(c.cx, c.cy + 3, c.cz); sp.radius = CELL * .72 + 4; const see = fr.intersectsSphere(sp);
      if (see || cd < shadowR) for (const o of c.low) place(o, see, cd < 5); for (const o of c.high) place(o, true, false);
      for (const o of c.lianas) if (cd < 45) { sp.center.set((o.x + o.yaw) / 2, (o.y + o.sx) / 2, (o.z + o.sz) / 2); sp.radius = o.r; if (fr.intersectsSphere(sp)) lianas.push(o, Math.max(.001, 1 - smooth(34, 44, cd))); }
    }
    let tris = 0, calls = 0, sc = 0, inst = 0; for (const t of list) { for (let i = 0; i < t.lods.length; i++) { const b = t.lods[i]; if (i && b === t.lods[0]) continue; b.flush(); if (b.n) { tris += b.n * b.tris; calls++; inst += b.n; } } if (t.shadow) { t.shadow.flush(); if (t.shadow.n) sc++; } } lianas.flush(); tris += lianas.n * lianas.tris; calls += lianas.n ? 1 : 0; Object.assign(stats, { ms: performance.now() - tg, tris, calls, shadowCalls: sc, inst, cells: cells.size });
    function place(o, see, near) {
      const t = o.t, dx = o.x - cam.x, dz = o.z - cam.z, dy = t.kind === 'crown' || t.kind === 'ceil' || t.kind === 'palmtop' ? (o.y + t.y1 * o.s * o.sy * .8 - cam.y) : 0, d = Math.sqrt(dx * dx + dz * dz + dy * dy) / zoom, reach = t.d2 * o.reach; 
      if (t.shadow && d < t.sr) t.shadow.push(o, 1); if (d > reach || !see) return;
      if (!near || d > t.r * o.s + 1) { sp.center.set(o.x, o.y + (t.y0 + t.y1) * .5 * o.s * o.sy, o.z); sp.radius = t.h * o.s * Math.max(1, o.sy) * 1.12 + .2; if (!fr.intersectsSphere(sp)) return; }
      const L = t.lods; if (L.length < 3) { L[0].push(o, Math.max(.001, 1 - smooth(reach * .85, reach, d))); return; }
      const w0 = 1 - smooth(t.d0 * .85, t.d0 * 1.12, d); if (w0 > .999) { L[0].push(o, 1); return; } if (w0 > .001) { L[0].push(o, w0); L[1].push(o, -w0); return; }
      const w1 = 1 - smooth(t.d1 * .88, t.d1 * 1.12, d); if (w1 > .999) { L[1].push(o, 1); return; } if (w1 > .001) { L[1].push(o, w1); L[2].push(o, -w1); return; }
      L[2].push(o, Math.max(.001, 1 - smooth(reach * .86, reach, d)));
    }
  }
  return { group, update, stats, types, materials: mat, setWet(v) { ctx.flora.wet.value = v; }, grow, cells: () => cells, dispose() { group.traverse(o => o.geometry?.dispose()); Object.values(mat).forEach(m => m.dispose()); } };
}
