# (part of build.py) Lightmap packing and the packed mesh file.
PAGE = 1024; PAD = 2; NP_ = int(os.environ.get('PAGES', 3))
for q in panels:
    lk, ax, sg, pl = q.src; q.dens = lk[7]; p = q.part; p.mat(lk[2], lk[3], lk[4], lk[5], lk[6])
    if ax != 1:
        lo = p.p[:, 1].min(); U = AX[ax][0]; c = p.p[p.p[:, 1] < lo + .3].mean(0); c[ax] = pl + sg * .15; f = S.floor_below(c[0], lo + .15, c[2]); p.a[:, 2] = p.p[:, 1] - f; tops = p.p[:, 1].max(); p.a[:, 3] = tops - p.p[:, 1]
        if lo > 1.4: q.dens *= .8
def pack(sc):
    items = []
    for i, q in enumerate(panels): w, h = q.w * q.dens * sc, q.h * q.dens * sc; rot = h > w; w, h = (h, w) if rot else (w, h); items.append((int(np.ceil(h)) + 1 + 2 * PAD, int(np.ceil(w)) + 1 + 2 * PAD, i, rot))
    items.sort(reverse=True); shelves = []; out = {}; pg = 0; y = 0
    for h, w, i, rot in items:
        if w > PAGE: return None
        best = None
        for s in shelves:
            if s[3] + w <= PAGE and h <= s[2] and (best is None or s[2] < best[2]): best = s
        if best is None or best[2] > h * 1.6 and y + h <= PAGE:
            if y + h > PAGE: pg += 1; y = 0
            if pg >= NP_: return None
            best = [pg, y, h, 0]; shelves.append(best); y += h
        out[i] = (best[0], best[3], best[1], rot); best[3] += w
    return out
lo, hi = 4., 60.
for _ in range(14):
    m = (lo + hi) / 2
    if pack(m): lo = m
    else: hi = m
SC = lo; pk = pack(SC); say(f'lightmap {SC:.1f} texels per metre on {NP_} pages')
for i, q in enumerate(panels):
    pg, x, y, rot = pk[i]; l = q.lm * q.dens * SC; l = l[:, ::-1] if rot else l; q.kind = pg; q.lm = (l + [x + PAD + .5, y + PAD + .5]) / PAGE
# ---------- chunks ----------
CH = 12.
def cid(c): return (int(np.clip((c[0] - X0) // CH, 0, 5)), int(np.clip((c[2] - Z0) // CH, 0, 5)))
GAM = lambda c: np.minimum(np.clip(c, 0, 9) ** 2.2 / 1.25, 1)                  # tints are picked by eye (sRGB) and stored linear
for q in panels: q.part.c[:, :3] = GAM(q.part.c[:, :3])
for q, t in P_: q.c[:, :3] = GAM(q.c[:, :3])
for q in DEC: q.c[:, :3] = GAM(q.c[:, :3])
groups = {}
for q in panels: groups.setdefault(('shell', *cid(q.part.p.mean(0))), []).append((q.part, q.lm, q.kind))
SMALL_ = {'drift'}
for q, t in P_: groups.setdefault(('far', 0, 0) if t == 'far' else ('props', *cid(q.p.mean(0))), []).append((q, None, 0))
if DEC: groups[('decal', 0, 0)] = [(q, None, 0) for q in DEC]
if PALMS:
    q = palm(3); q.c[:, :3] = GAM(q.c[:, :3]); groups[('palm', 0, 0)] = [(q.move(-115, 0, 115), None, 0)]          # one tree, baked standing alone in the open
buf = bytearray(); man = []; geo = dict(p=[], n=[], t=[], uv1=[], page=[], col=[], kind=[]); vo = 0
i8 = lambda a: np.clip(np.round(a * 127), -127, 127).astype(np.int8); u8 = lambda a: np.clip(np.round(a * 255), 0, 255).astype(np.uint8); ORG = np.array([-128., -8., -128.]); STEP_ = 256 / 65535
def reorder(t):                                                       # keep neighbouring triangles together for the vertex cache
    return t[np.argsort(t.min(1), kind='stable')]
for key in sorted(groups):
    it = groups[key]; part = join([a for a, _, _ in it]); uv1 = np.concatenate([l if l is not None else np.zeros((len(a.p), 2)) for a, l, _ in it]); page = np.concatenate([np.full(len(a.p), g) for a, _, g in it]); t = reorder(part.t); used = np.unique(t); re = -np.ones(len(part.p), int); re[used] = np.arange(len(used)); t = re[t]
    P, N, UV, C, A = part.p[used], part.n[used], part.uv[used], part.c[used], part.a[used]; uv1 = uv1[used]; page = page[used]; n = len(P); N = N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-12)
    if key[0] != 'decal': c = np.round(UV.mean(0) / 0.0001) * 0; UV = UV.copy()
    V = np.zeros(n, dtype=[('p', '<u2', 3), ('g', '<u2'), ('n', 'i1', 3), ('s', 'i1'), ('uv', '<i2', 2), ('l', '<u2', 2), ('c', 'u1', 4), ('a', 'u1', 4)])
    V['p'] = np.round((P - ORG) / STEP_); V['g'] = page; V['n'] = i8(N); us = 16384. if key[0] == 'decal' else 256.; V['uv'] = np.clip(np.round(UV * us), -32767, 32767); V['l'] = np.round(np.clip(uv1, 0, 1) * 65535); V['c'] = u8(np.clip(C, 0, 1)); V['a'][:, 0] = A[:, 0]; V['a'][:, 1] = A[:, 1]; V['a'][:, 2] = np.clip(A[:, 2] * 32, 0, 255); V['a'][:, 3] = np.clip(A[:, 3] * 32, 0, 255)
    big = n > 65535; ib = t.astype('<u4' if big else '<u2').tobytes(); ib += b'\0' * (-len(ib) % 4); man.append(dict(kind=key[0], cell=key[1] + 6 * key[2], v=len(buf), n=n, i=len(buf) + n * 28, m=int(t.size), big=big, lo=P.min(0).round(2).tolist(), hi=P.max(0).round(2).tolist(), bake=vo)); buf += V.tobytes() + ib
    geo['p'].append(P); geo['n'].append(N); geo['t'].append(t + vo); geo['uv1'].append(uv1); geo['page'].append(page); geo['col'].append(np.concatenate([C, A], 1)); geo['kind'].append(np.full(n, {'shell': 0, 'props': 1, 'far': 2, 'decal': 3, 'palm': 4}[key[0]])); vo += n
np.savez(WORK + 'geo.npz', **{k: np.concatenate(v) for k, v in geo.items()}); open(WORK + 'map.raw', 'wb').write(buf)
json.dump(dict(org=ORG.tolist(), step=STEP_, pages=NP_, layers=LAYERS, palms=[[round(float(v), 3) for v in p] for p in PALMS], chunks=man), open(OUT + 'map.json', 'w'))
say('total', vo, 'verts', sum(c['m'] for c in man) // 3, 'tris', len(man), 'chunks', len(buf) // 1024, 'kB')
# ---------- what can be seen from where: rays from every 3 m of walkable ground to the 36 squares of town ----------
from mathutils.bvhtree import BVHTree
q = join([p.part for p in panels]); bvh = BVHTree.FromPolygons([Vector(v) for v in q.p], [tuple(map(int, t)) for t in q.t]); PC = 3.; nx, nz = int(np.ceil((X1 - X0) / PC)), int(np.ceil((Z1 - Z0) / PC)); seen = np.zeros((nz, nx, 36), bool); rr = R(11); NR = 700
dirs = rr.standard_normal((NR, 3)); dirs[:, 1] = np.abs(dirs[:, 1]) * .45 - .08; dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
for j in range(nz):
    for i in range(nx):
        for (a, b_) in ((.1, .1), (.9, .1), (.1, .9), (.9, .9), (.5, .5)):
            x, z = X0 + (i + a) * PC, Z0 + (j + b_) * PC
            for y0 in sorted({round(S.floor_below(x, h, z), 2) for h in (.5, 1.7, 2.6)}):
                y = y0 + 2.0
                if y0 > 2.7 or S.at(x, y, z) >= 0: continue
                seen[j, i, sum(np.array(cid((x, 0, z))) * [1, 6])] = True
                for d in dirs[rr.integers(4)::3]:
                    h = bvh.ray_cast(Vector((x, y, z)), Vector(d))[0]
                    if h is not None: seen[j, i, cid(h)[0] + 6 * cid(h)[1]] = True
sd = seen.copy()
for dj in (-1, 0, 1):
    for di in (-1, 0, 1): sd |= np.roll(np.roll(seen, dj, 0), di, 1)                      # be generous: whatever a neighbour sees
MAN = json.load(open(OUT + 'map.json')); MAN['vis'] = dict(x=X0, z=Z0, c=PC, nx=nx, nz=nz, rows=[''.join('%09x' % sum(1 << k for k in range(36) if c[k]) for c in row) for row in sd]); json.dump(MAN, open(OUT + 'map.json', 'w')); json.dump(MAN, open(WORK + 'man.json', 'w')); say('sight', sd[seen.any(2)].sum(1).mean().round(1), 'of 36 squares on average')
if os.environ.get('STAT'):
    c = Counter(); d = Counter()
    for q in panels: c[q.src[0][0], 'y' if q.src[1] == 1 else 'w'] += len(q.part.t); d[q.src[0][0], 'y' if q.src[1] == 1 else 'w'] += 1
    print([(k, v, d[k]) for k, v in c.most_common(30)])
    c = Counter()
    for (q, t) in P_: c[t] += len(q.p)
    print(c)
