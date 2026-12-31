// Where animals may walk: a one-metre grid stamped once from the layout, A* on top, and string pulling so paths read as intent, not as squares.
export function createNav(layout) {
  const { SIZE: N, HALF } = layout, n = N * N, solid = new Uint8Array(n), depth = new Float32Array(n), river = new Float32Array(n), leaf = new Float32Array(n);
  const id = (x, z) => { const i = Math.floor(x + HALF), j = Math.floor(z + HALF); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; }, cx = c => c % N - HALF + .5, cz = c => (c / N | 0) - HALF + .5;
  const stamp = (x, z, r) => { const m = r + .62; for (let j = Math.max(0, Math.floor(z - m + HALF)); j <= Math.min(N - 1, Math.floor(z + m + HALF)); j++) for (let i = Math.max(0, Math.floor(x - m + HALF)); i <= Math.min(N - 1, Math.floor(x + m + HALF)); i++) if (Math.hypot(i - HALF + .5 - x, j - HALF + .5 - z) < m) solid[j * N + i] = 1; };
  for (const o of layout.trees) stamp(o.x, o.z, o.r); for (const o of layout.rocks) stamp(o.x, o.z, o.r * .85); for (const o of layout.props || []) stamp(o.x, o.z, o.r);
  for (const o of layout.logs) for (let t = -o.len / 2; t <= o.len / 2; t += o.r * 1.5) stamp(o.x + Math.sin(o.rot) * t, o.z + Math.cos(o.rot) * t, o.r);
  // Ground is sampled every two metres: that is all a path needs to know.
  for (let j = 0; j < N; j += 2) for (let i = 0; i < N; i += 2) { const x = i - HALF + 1, z = j - HALF + 1, d = layout.waterDepthAt(x, z), r = layout.riverDist(x, z) - layout.riverWidth(x, z), u = layout.undergrowthAt(x, z);
    for (const k of [j * N + i, j * N + i + 1, (j + 1) * N + i, (j + 1) * N + i + 1]) { depth[k] = d; river[k] = r; leaf[k] = u; } }
  // Built floors that are solid stone: each cell knows how high it is, and a step between cells may climb a stair but not a wall. Bridges are left out: things pass beneath.
  const built = new Uint8Array(n), floor = new Float32Array(n), RISE = .75, DROP = 1.7;
  for (const o of (layout.decks || []).filter(o => !o.under)) { const m = Math.hypot(o.hx, o.hz) + 2; for (let j = Math.floor(o.z - m + HALF); j <= o.z + m + HALF; j++) for (let i = Math.floor(o.x - m + HALF); i <= o.x + m + HALF; i++) { const c = j * N + i; if (c >= 0 && c < n && !built[c]) { built[c] = 1; floor[c] = layout.heightAt(cx(c), cz(c)); } } }
  for (let c = 0; c < n; c++) if (built[c]) { const d = layout.deckAt(cx(c), cz(c)); if (d && !d.deck.under) { floor[c] = d.y; leaf[c] = depth[c] = 0; } }
  for (let c = 0; c < n; c++) if (built[c] === 1) { const d = layout.deckAt(cx(c), cz(c)); if (d?.deck.stair) continue; for (const t of [c - 1, c + 1, c - N, c + N]) if (built[t] && floor[t] - floor[c] > RISE + .3) built[c] = 2; } // hard against a wall: allowed, not liked
  const step = (a, b, d) => { const r = floor[b] - floor[a]; return r < RISE * d && r > -DROP; };
  const edge = c => { const i = c % N, j = c / N | 0; return i < 4 || j < 4 || i > N - 5 || j > N - 5; };
  // cost to enter a cell, 0 = never
  const cost = {
    cat: c => solid[c] || edge(c) ? 0 : depth[c] > .95 ? 16 : depth[c] > .15 ? 2.4 : 1,
    panther: c => solid[c] || edge(c) ? 0 : depth[c] > .95 ? 16 : depth[c] > .15 ? 2.4 : 1.8 - leaf[c] * .8,
    caiman: c => solid[c] || edge(c) || river[c] > 5 ? 0 : depth[c] > .3 ? 1 : 1.7,
    snake: c => solid[c] || edge(c) ? 0 : depth[c] > .4 ? 7 : 1.3 - leaf[c] * .3
  };
  const G = new Float32Array(n), from = new Int32Array(n), mark = new Uint32Array(n), shut = new Uint32Array(n); let gen = 0; const heap = [], key = [];
  const push = (c, f) => { let i = heap.length; heap.push(c); key.push(f); while (i) { const p = i - 1 >> 1; if (key[p] <= key[i]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; [key[p], key[i]] = [key[i], key[p]]; i = p; } };
  const pop = () => { const top = heap[0], c = heap.pop(), k = key.pop(); if (heap.length) { heap[0] = c; key[0] = k; for (let i = 0; ;) { let m = i, l = i * 2 + 1; if (l < heap.length && key[l] < key[m]) m = l; if (l + 1 < heap.length && key[l + 1] < key[m]) m = l + 1; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; [key[m], key[i]] = [key[i], key[m]]; i = m; } } return top; };
  const open = (x, z, mask) => { const c = id(x, z); return c >= 0 && cost[mask](c) > 0; };
  function nearest(x, z, mask, max = 40) { if (open(x, z, mask)) return { x, z }; let best = null, bd = 1e9; const lim = HALF - 5; x = Math.max(-lim, Math.min(lim, x)); z = Math.max(-lim, Math.min(lim, z));
    for (let r = 1; r <= max && !best; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue; const c = id(x + i, z + j); if (c < 0 || !cost[mask](c)) continue; const d = Math.hypot(i, j); if (d < bd) { bd = d; best = { x: cx(c), z: cz(c) }; } } return best; }
  // Straight and dry enough? Deep water counts as in the way for anything that would rather go round.
  function line(ax, az, bx, bz, mask) { const f = cost[mask], d = Math.hypot(bx - ax, bz - az), k = Math.max(1, Math.ceil(d / .4)); for (let i = 1, last = id(ax, az); i <= k; i++) { const c = id(ax + (bx - ax) * i / k, az + (bz - az) * i / k); if (i < k) { const w = c < 0 ? 0 : f(c); if (!w || w > 5) return false; } if (c >= 0 && last >= 0 && c !== last && built[c] && built[last] && !step(last, c, 1)) return false; last = c; } return true; }
  function path(ax, az, bx, bz, mask, limit = 26000) {
    const a = nearest(ax, az, mask, 6), b = nearest(bx, bz, mask); if (!a || !b) return null; const s = id(a.x, a.z), e = id(b.x, b.z), f = cost[mask], ex = e % N, ey = e / N | 0; gen++; heap.length = key.length = 0; G[s] = 0; mark[s] = gen; from[s] = -1; push(s, 0);
    const h = c => { const dx = Math.abs(c % N - ex), dy = Math.abs((c / N | 0) - ey); return (dx + dy - .586 * Math.min(dx, dy)) * 1.15; }; let best = s, bh = h(s), k = 0;
    while (heap.length && k++ < limit) { const c = pop(); if (shut[c] === gen) continue; shut[c] = gen; const q = h(c); if (q < bh) { bh = q; best = c; } if (c === e) break; const i = c % N, j = c / N | 0;
      for (let dj = -1; dj < 2; dj++) for (let di = -1; di < 2; di++) { if (!di && !dj) continue; const u = i + di, v = j + dj; if (u < 0 || v < 0 || u >= N || v >= N) continue; const t = v * N + u; if (shut[t] === gen) continue; let w = f(t); if (!w) continue; if (built[t]) { if (built[c] && !step(c, t, di && dj ? 1.414 : 1)) continue; if (built[t] === 2) w += 2; } if (di && dj && (!f(j * N + u) || !f(v * N + i))) continue;
        const g = G[c] + w * (di && dj ? 1.414 : 1); if (mark[t] !== gen || g < G[t]) { G[t] = g; mark[t] = gen; from[t] = c; push(t, g + h(t)); } } }
    const cells = []; for (let c = best; c >= 0; c = from[c]) cells.push({ x: cx(c), z: cz(c) }); cells.reverse(); if (best === e) cells[cells.length - 1] = { x: b.x, z: b.z };
    const out = []; for (let i = 0; i < cells.length - 1;) { let j = Math.min(cells.length - 1, i + 24); while (j > i + 1 && !line(cells[i].x, cells[i].z, cells[j].x, cells[j].z, mask)) j--; out.push(cells[j]); i = j; } return out.length ? out : [cells[0]]; }
  return { open, nearest, line, path, floorOf: (x, z) => { const c = id(x, z); return c >= 0 && built[c] ? floor[c] : null; }, depthAt: (x, z) => { const c = id(x, z); return c < 0 ? 0 : depth[c]; }, bankAt: (x, z) => { const c = id(x, z); return c < 0 ? 99 : river[c]; } };
}
