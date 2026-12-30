# Trunks, buttresses, strangler lattice, limbs, logs (bark meshes) and crowns (cluster cards). Buttressed bases are sculpted as distance fields.
import bpy, sys
from meshlib import *
import plants
from plants import side
from skimage import measure
from scipy import ndimage as ndi
OUT = os.path.join(HERE, '../../assets/flora/'); CR = json.load(open(HERE + '/cluster-rects.json')); RECT.update(CR)
smin = lambda a, b, k: (lambda h: b + (a - b) * h - k * h * (1 - h))(np.clip(.5 + .5 * (b - a) / k, 0, 1))
class Field:
    def __init__(s, R, y0, y1, h): s.h = h; s.o = V(-R, y0, -R); s.n = np.ceil(np.array([2 * R, y1 - y0, 2 * R]) / h).astype(int) + 1; s.X, s.Y, s.Z = np.meshgrid(*[np.arange(n) * h + o for n, o in zip(s.n, s.o)], indexing='ij', sparse=False); s.f = np.full(s.n, 9., np.float32)
    def strand(s, P, rad, k):
        for a, b, ra, rb in zip(P[:-1], P[1:], rad[:-1], rad[1:]):
            m = max(ra, rb) + k + .12; lo = np.maximum(((np.minimum(a, b) - m - s.o) / s.h).astype(int), 0); hi = np.minimum(((np.maximum(a, b) + m - s.o) / s.h).astype(int) + 2, s.n)
            if (hi <= lo).any(): continue
            q = np.s_[lo[0]:hi[0], lo[1]:hi[1], lo[2]:hi[2]]; d = b - a; px, py, pz = s.X[q] - a[0], s.Y[q] - a[1], s.Z[q] - a[2]; t = np.clip((px * d[0] + py * d[1] + pz * d[2]) / (d @ d), 0, 1); r = ra + (rb - ra) * t; s.f[q] = smin(s.f[q], np.sqrt((px - t * d[0]) ** 2 + (py - t * d[1]) ** 2 + (pz - t * d[2]) ** 2) - r, k)
    def noise(s, amp, cell, seed, vs=1.):
        r = np.random.default_rng(seed); g = r.random([int(n * s.h / c) + 4 for n, c in zip(s.n, (cell, cell * vs, cell))]) * 2 - 1; I = [np.arange(n) * s.h / c + 1 for n, c in zip(s.n, (cell, cell * vs, cell))]; s.f += amp * ndi.map_coordinates(g, np.meshgrid(*I, indexing='ij'), order=3, mode='nearest').astype(np.float32)
    def mesh(s, targets, moss):
        f = ndi.gaussian_filter(s.f, .7); v, fc, _, _ = measure.marching_cubes(f, 0); lab = measure.label(f < 0); out = []; G = np.gradient(f)
        for tg in targets:
            me = bpy.data.meshes.new('m'); me.from_pydata((v * s.h + s.o).tolist(), [], fc.tolist()); ob = bpy.data.objects.new('m', me); bpy.context.scene.collection.objects.link(ob); md = ob.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tg / len(fc)); md.use_collapse_triangulate = True; e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); p = np.zeros(len(e.vertices) * 3); e.vertices.foreach_get('co', p); p = p.reshape(-1, 3); e.calc_loop_triangles(); t = np.zeros(len(e.loop_triangles) * 3, int); e.loop_triangles.foreach_get('vertices', t); t = t.reshape(-1, 3); bpy.data.objects.remove(ob)
            gi = lambda A, q: ndi.map_coordinates(A, ((q - s.o) / s.h).T, order=1, mode='nearest'); n = unit(np.stack([gi(g, p) for g in G], 1)); ao = np.ones(len(p))
            for d, w in ((.12, .5), (.3, .4), (.6, .35)): ao -= w * np.clip(1 - gi(f, p + n * d) / d, 0, 1)
            fnv = np.cross(p[t[:, 1]] - p[t[:, 0]], p[t[:, 2]] - p[t[:, 0]]); 
            if (fnv * n[t[:, 0]]).sum() < 0: t = t[:, ::-1]
            ao = np.clip(ao, .12, 1); ms = np.clip(moss * (.30 + .75 * np.clip(n[:, 1], -.2, 1) + .35 * (1 - np.clip(p[:, 1] / 4, 0, 1)) + .3 * (1 - ao)), 0, 1); m = Mesh(); m.add(p, n, np.stack([p[:, 0], p[:, 1]], 1), np.stack([ao, ms, 0 * ao, 0 * ao], 1), t); out.append(m)
        return out
def giant(seed, nf=7, H=3.4, r0=.74, reach=2.5):
    r = np.random.default_rng(seed); F = Field(3.7, -.85, 7.0, .05); x, y, z = F.X, F.Y, F.Z; rho = np.hypot(x, z); th = np.arctan2(x, z); lobes = 1 + .05 * np.sin(th * 3 + seed) + .035 * np.sin(th * 5 + 2); F.f = (rho - (r0 + .22 * np.exp(-np.maximum(y, 0) / 1.3)) * lobes).astype(np.float32); an = np.linspace(0, 2 * PI, nf, endpoint=False) + r.normal(size=nf) * .22
    for a in an:
        Hk = H * (.6 + .65 * r.random()); Rk = reach * (.75 + .4 * r.random()); ph = r.random() * 6; am = .10 + .16 * r.random(); w = lambda q: am * np.sin(q * 1.9 + ph) * np.clip(q - r0, 0, 9); D = (th - a + PI) % (2 * PI) - PI; q = rho * np.sin(np.clip(D, -PI / 2, PI / 2)) - w(rho); u = np.clip((rho - r0 * .5) / (Rk - r0 * .5), 0, 1.4); top = Hk * np.clip(1 - u, 0, 1) ** 2.1 + .20 * np.clip(1.25 - u, 0, 1); thk = (.13 - .055 * u) * (1 + .55 * np.exp(-np.maximum(y, 0) * 2.2)) + .05 * np.exp(-((y - top) / .16) ** 2); e = np.abs(q) - thk; f = np.maximum(e, (y - top) * .62); f = np.where((np.abs(D) < PI / 2), -smin(-e, -(y - top) * .62, .10), 9.); f = np.maximum(f, (rho - Rk) * .8); F.f = smin(F.f, f.astype(np.float32), .16)
        for j in range(2): # toe roots that run on and dive
            k = 9; s = np.linspace(0, 1, k); a2 = a + (j - .5) * .32 + r.normal() * .1; rr = Rk * .62 + s * (3.55 - Rk * .5) * (.75 + .25 * r.random()); aa = a2 + np.sin(s * 5 + ph + j) * .10 * s; P = np.stack([np.sin(aa) * rr, .16 - .06 * s + .05 * np.sin(s * 9 + j) - .42 * s ** 3, np.cos(aa) * rr], 1); F.strand(P, .13 * (1 - .62 * s) , .10)
    F.noise(.05, .5, seed, 3); F.noise(.016, .14, seed + 1, 2.5); return F.mesh((7600, 2100, 520), .85), (r0, 7.0)
def fig(seed):
    r = np.random.default_rng(seed); F = Field(2.9, -.7, 8.0, .046); x, y, z = F.X, F.Y, F.Z; F.f = (np.hypot(x, z) - .50 - .05 * np.sin(np.arctan2(x, z) * 4 + y)).astype(np.float32)
    for i in range(26):
        k = 26; s = np.linspace(0, 1, k); a = r.random() * 6.28; y1 = 8.2 if i < 17 else 2.5 + 4 * r.random(); yy = y1 - s * (y1 + .35); tw = (r.random() - .5) * 2.4; base = .62 + .10 * r.random(); fl = np.clip(1 - yy / (1.6 + 1.2 * r.random()), 0, 1) ** 2.2 * (.7 + 1.3 * r.random()); rr = base + fl; aa = a + tw * s + .22 * np.sin(s * 9 + i); yy = np.where(fl > .75, np.minimum(yy, .22), yy); R = (.055 + .10 * r.random() ** 1.6) * (1 + .5 * np.exp(-np.maximum(yy, 0))); F.strand(np.stack([np.sin(aa) * rr, yy, np.cos(aa) * rr], 1), np.full(k, R) * np.where(fl > .9, .75, 1), .075)
        if i % 2: s2 = np.linspace(0, 1, 6); y0 = 1 + 5 * r.random(); a0 = r.random() * 6.28; F.strand(np.stack([np.sin(a0 + s2 * .9) * .68, y0 - s2 * .7, np.cos(a0 + s2 * .9) * .68], 1), np.full(6, .05 + .03 * r.random()), .06)
    F.noise(.03, .35, seed, 3); F.noise(.011, .12, seed + 1, 2); return F.mesh((8800, 2400, 620), .7), (.64, 8.0)
def limbs(M, r, q, b, az, el, L, rad, depth, tips, sway, moss, vl, curve=-.25, wig=.14):
    n = [7, 4, 2][q] if depth else [5, 3, 2][q]; P = arc(b, az, el, L, curve, n, 1.0, r.normal() * .5); jit = r.normal(size=(8, 3)) * wig * L * .12; P = P + np.stack([np.interp(np.linspace(0, 7, n + 1), np.arange(8), jit[:, k]) for k in range(3)], 1) * np.linspace(0, 1, n + 1)[:, None]; end = rad * (.55 if depth else .3)
    keep = r.random(); 
    if not (q == 2 and rad < .05) and not (q == 1 and rad < .022): tube(M, P, np.linspace(rad, end, n + 1), [9, 6, 4][q] if rad > .06 else [6, 4, 3][q], reps=max(1, round(rad * 6.28 / .5)), vlen=vl, ao=(.75, .9), moss=moss, sway=(sway, min(1, sway + .25)))
    d = unit(P[-1] - P[-2]) if True else 0
    if depth == 0: tips.append((P[-1], d, L)); tips.append((P[len(P) // 2], d, L * .8)); return
    az2 = np.arctan2(d[0], d[2]); el2 = np.arcsin(d[1]); k = 3 if depth > 1 else 2 + int(r.random() < .5); o = r.random() * 6.28
    for i in range(k): a = o + i * 2.1; limbs(M, r, q, P[-1] if i < 2 else P[-1] * .4 + P[-2] * .6, az2 + np.cos(a) * .85, np.clip(el2 + np.sin(a) * .55, -.15, 1.35), L * (.62 + .25 * r.random()), end * (.95 if i == 0 else .72), depth - 1, tips, min(1, sway + .2), moss * .8, vl, curve, wig)
def crown(tips, r, q, names, size, cen, per=3, flat=.5, droop=.5, thin=1.):
    """cluster cards at the twig ends. Normals lean outward so the crown shades as one mass"""
    M = Mesh(); T = tips[::[1, 1, 2][q]]; k = [per, per, per][q]; sz = size * [1, 1.12, 1.55][q]; rad = max(np.linalg.norm(t[0] - cen) for t in tips)
    for p, d, L in T:
        for j in range(k):
            if r.random() > thin: continue
            o = r.normal(size=3) * V(1, flat, 1) * .55 + unit(p - cen) * .7 + d * .5; az = np.arctan2(o[0], o[2]) + r.normal() * .5; S = sz * (.8 + .45 * r.random()); b = p + r.normal(size=3) * V(.35, .25, .35) * size * .5 - V(np.sin(az), 0, np.cos(az)) * S * .22; P = arc(b, az, r.choice([.15, 1.12]) + r.normal() * .30, S, droop + .3 * r.random(), [3, 2, 1][q], 1.2); m = Mesh(); nm = names[r.integers(len(names))]; dep = np.clip(np.linalg.norm(p - cen) / rad, 0, 1); a0 = .45 + .4 * dep
            leaf(m, nm, P, side(az) , width=S, cols=2 if q == 0 else 1, fold=.16 if q == 0 else 0, sag=.06, roll=r.normal() * .8, ao=(a0 * .85, min(1, a0 + .12)), sway=(.6, .85), flut=(.1, 1), hue=np.clip(.5 + r.normal() * .2, 0, 1)); out = unit(P[-1] - cen + V(0, rad * .35, 0)); m.n = [unit(n * .75 + out * .75) for n in m.n]; M.xf(m)
    return M
def path(r, H, wob, k=40):
    s = np.linspace(0, 1, k); w = r.random(4) * 6.28; f = lambda a, b: (np.sin(s * 4.2 + a) - np.sin(a)) * .6 + (np.sin(s * 9 + b) - np.sin(b)) * .22; return np.stack([f(w[0], w[1]) * wob * s ** .7, s * H, f(w[2], w[3]) * wob * s ** .7], 1)
at = lambda P, y: np.array([np.interp(y, P[:, 1], P[:, k]) for k in range(3)])
def tree(kind, seed):
    base, info = giant(seed) if kind == 'giant' else fig(seed) if kind == 'fig' else (None, None); bark = []; leaves = []; meta = {}
    for q in range(3):
        r = np.random.default_rng(seed * 7); M = Mesh(); tips = []; 
        if kind in ('giant', 'fig'):
            H, y0, (rb, _) = (27., 6.85, info) if kind == 'giant' else (19., 7.8, info); M.xf(base[q]); P = path(r, H, .9 if kind == 'giant' else .5); P[:, [0, 2]] *= np.clip((P[:, 1:2] - y0) / 9, 0, 1) ** 1.5; ys = np.linspace(y0, H * .82, [16, 8, 5][q]); Q = np.stack([at(P, y) for y in ys]); R = np.interp(ys, [y0, H * .55, H * .82], [rb * (1.04 if kind == 'giant' else 1.16), rb * .74, rb * .5]); s0 = .06; tube(M, Q, R, [22, 12, 7][q], reps=1, ao=(1, 1), moss=.35, sway=(0, .1), bump=lambda t, th: 1 + s0 * np.sin(th * 3 + seed + t * 2) + .03 * np.sin(th * 7 + t * 11)); cy = H * .80; nl = 7
            for i in range(nl): t = i / nl; b = at(P, H * (.60 + .22 * t)); limbs(M, r, q, b, i * 2.4 + r.normal() * .3, .55 + .5 * t, H * .21 * (1 - .25 * t), rb * (.34 - .10 * t), 2, tips, .1, .7, 1., -.30)
            cen = V(0, H * .80, 0); leaves.append(crown(tips, r, q, ('broadA', 'broadA', 'broadB', 'lance') if kind == 'giant' else ('broadC', 'broadA', 'big'), 2.7, cen, per=2 if q else 2, droop=.6)); meta = dict(H=H, r=[[0, rb + .2], [2, rb + .06], [y0, rb], [H * .55, rb * .74], [H * .82, rb * .5]])
        elif kind in ('tall', 'mossy'):
            tall = kind == 'tall'; H = 17.5 if tall else 9.5; rb = (.30 if tall else .19) * (1 + .1 * (seed % 2)); P = path(r, H, .7 if tall else 1.1); k = [26, 13, 6][q]; ys = np.r_[np.linspace(-.5, 1.4, k // 3), np.linspace(1.7, H * .92, k - k // 3)]; Q = np.stack([at(P, y) if y > 0 else V(0, y, 0) for y in ys]); R = rb * (np.interp(ys, [0, H * .5, H * .92], [1, .72, .10]) + .42 * np.exp(-np.maximum(ys, 0) / .38)); nn = 5 + seed % 2
            tube(M, Q, R, [18, 10, 6][q], reps=2 if tall else 1, vlen=2. if tall else 1.35, ao=(.75, 1), moss=.45 if tall else 1., sway=(0, .18), v0=0, bump=lambda t, th: 1 + (.34 * np.exp(-np.maximum(np.interp(t, np.linspace(0, 1, len(ys)), ys), 0) / .34)) * np.abs(np.sin(th * nn / 2 + seed)) + .035 * np.sin(th * 2 + t * 9) + .02 * np.sin(th * 5 - t * 23))
            for i in range([6, 5, 0][q]):      # surface roots
                a = i * 1.1 + r.normal() * .2; s = np.linspace(0, 1, [12, 7][min(q, 1)]); l = (1.5 if tall else 1.0) * (.7 + .5 * r.random()); rr = rb * .9 + s * l; aa = a + np.sin(s * 5 + i) * .22 * s; tube(M, np.stack([np.sin(aa) * rr, .10 * (1 - s) ** 1.5 + .035 * np.sin(s * 11 + i) * (1 - s) - .13 * s ** 2, np.cos(aa) * rr], 1), rb * .34 * (1 - .8 * s) + .008, [8, 5][min(q, 1)], reps=1, vlen=1.2, ao=(.6, .7), moss=.9)
            nl = 7 if tall else 8
            for i in range(nl): t = i / nl; y = H * (.58 + .34 * t) if tall else H * (.36 + .55 * t); limbs(M, r, q, at(P, y), i * 2.4 + r.normal() * .4, (.6 if tall else .35) + .5 * t, H * (.17 if tall else .24) * (1.1 - .4 * t), rb * (.34 - .12 * t), 1, tips, .15, .6 if tall else 1., 1.35, -.25 if tall else .15, .3)
            cen = V(0, H * (.76 if tall else .66), 0); leaves.append(crown(tips, r, q, (('broadB', 'big', 'broadA') if seed % 2 else ('mimosa', 'mimosa', 'broadC')) if tall else (('big', 'broadB') if seed % 2 else ('lance', 'broadC')), 1.9 if tall else 1.35, cen, per=4 if tall else 3)); meta = dict(H=H, r=[[0, rb * 1.4], [1, rb * 1.05], [H * .5, rb * .72], [H * .92, rb * .3]])
            if not tall and q < 2:   # moss beards along the boughs
                for p, d, L in tips[::3 if q == 0 else 6]: S = .5 + .5 * r.random(); az = r.random() * 6.28; b = p * .7 + at(P, p[1]) * .3; leaf(leaves[-1], 'beard', np.stack([b - V(0, S, 0), b - V(0, S / 2, 0), b + V(0, .03, 0)]), side(az), width=S * .8, cols=1, fold=0, ao=(.9, .7), sway=(.9, .5), flut=(.6, 0), hue=.5)
        elif kind == 'palm':
            H = 6.4 - .9 * (seed % 2); rb = .115; P = path(r, H, .55); k = [22, 11, 5][q]; ys = np.linspace(-.3, H, k); Q = np.stack([at(P, max(y, 0)) + V(0, min(y, 0), 0) for y in ys]); tube(M, Q, rb * (1 + .85 * np.exp(-np.maximum(ys, 0) / .22) - .25 * ys / H), [14, 9, 5][q], reps=1, vlen=.95, ao=(.7, .8), moss=.35, sway=(0, .35)); L = Mesh(); top = P[-1]
            if q < 2: s = np.linspace(0, 1, 7); tube(L, top + np.stack([0 * s, s * .85 - .05, 0 * s], 1), .10 * (1 - .55 * s) + .01, [10, 6][q], rect='stem', vlen=1., ao=(.75, .8), sway=(.35, .4), hue=.7)   # crownshaft
            n = [15, 15, 9][q]
            for i in range(n): az = i * 2.4; age = (i + .5) / n; m = Mesh(); plants.palm_frond(m, r, q, top + V(np.sin(az) * .05, .72 if q < 2 else .6, np.cos(az) * .05), az, -.05 + 1.35 * age + r.normal() * .1, 2.5 * (.8 + .3 * r.random()), 1.35 + .5 * (1 - age), np.clip(.4 + .35 * (age - .4) + r.normal() * .1, 0, 1), pairs=26, sway0=.35, w=.050, ll=.27, rows=3); L.xf(m)
            for i in range([3, 2, 1][q]): az = r.random() * 6.28; Q2 = arc(top + V(0, .05, 0), az, -.9, 1.9, .5, 4); leaf(L, 'palmfrond', Q2, side(az), width=.5, cols=1, ao=(.5, .8), sway=(.35, .6), hue=.0)
            leaves.append(L); meta = dict(H=H, r=[[0, rb * 1.8], [.5, rb * 1.1], [H, rb * .8]])
        bark.append(M)
    return bark, leaves, meta
def log(seed, q, L=8., R=.42):
    """fallen trunk lying along Z, axis at y = 0 (caller sinks it), hollow broken ends, stubs, bracket fungi"""
    r = np.random.default_rng(seed); M = Mesh(); k = [22, 10, 4][q]; s = np.linspace(-.5, .5, k + 1); P = np.stack([.10 * np.sin(s * 5 + seed), .05 * np.sin(s * 7), s * L], 1); sd = [22, 12, 7][q]; rag = lambda t, th: 1 + .06 * np.sin(th * 3 + t * 5) + .05 * np.sin(th * 2 - t * 14 + seed) + .03 * np.sin(th * 7 + t * 20); tube(M, P, R * np.linspace(1.06, .82, k + 1), sd, reps=3, vlen=1.3, moss=1.05, ao=(.95, .95), bump=rag)
    for e, sg in ((0, -1), (-1, 1)):   # splintered lip and dark hollow
        c = P[e]; rr = R * (1.06 if e == 0 else .82); th = np.linspace(0, 2 * PI, sd + 1); t = 0 if e == 0 else 1; ro = rr * rag(t, th); T, B = V(1, 0, 0), V(0, 1, 0) * (1 if e == 0 else -1) * -1; dirs = np.cos(th)[:, None] * V(1, 0, 0) + np.sin(th)[:, None] * V(0, 1, 0); jag = .05 + .16 * np.abs(np.sin(th * 5 + seed)) * np.abs(np.sin(th * 2.3)); rings = [c + dirs * ro[:, None], c + dirs * (ro * .86)[:, None] + V(0, 0, sg) * jag[:, None], c + dirs * (ro * .62)[:, None] - V(0, 0, sg) * .12, c + dirs * (ro * .45)[:, None] - V(0, 0, sg) * .8]; G = np.stack(rings); n = grid_normals(G); n = -n if (n[1] * V(0, 0, sg)).sum() < 0 else n; i = grid_idx(4, sd + 1); qv = G.reshape(-1, 3)[i[sd]]; i = i[:, ::-1] if np.dot(np.cross(qv[1] - qv[0], qv[2] - qv[0]), n.reshape(-1, 3)[i[sd, 0]]) < 0 else i; a = np.array([.9, .75, .35, .08])[:, None] * np.ones(sd + 1); M.add(G.reshape(-1, 3), n.reshape(-1, 3), np.stack([np.broadcast_to(th / 2, a.shape), np.array([0, .12, .3, .9])[:, None] * np.ones(sd + 1)], -1).reshape(-1, 2), np.stack([a, 0 * a, 0 * a + .25, 0 * a], -1).reshape(-1, 4), i)
    if q < 2:
        for i in range(4): z = (r.random() - .5) * L * .8; an = r.random() * 3.1; l = .25 + .5 * r.random(); d = V(np.cos(an), abs(np.sin(an)), .5 * r.normal()); b = V(np.interp(z / L, s, P[:, 0]), 0, z) + d * R * .7; t = np.linspace(0, 1, 5); tube(M, b + d * l * t[:, None], .07 * (1 - .5 * t) + .01, [8, 5][q], reps=1, vlen=1., moss=1.)
        for g in range(5):                  # shelves of bracket fungus
            z = (r.random() - .5) * L * .85; an = r.choice([.15, PI - .15]) + r.normal() * .4
            for j in range([9, 5][q]):
                a = an + r.normal() * .22; zz = z + r.normal() * .22; c = V(np.interp(zz / L, s, P[:, 0]) + np.cos(a) * R * .93, np.sin(a) * R * .93, zz); w = .045 + .075 * r.random(); o = unit(V(np.cos(a), .05, 0)); sd2 = V(0, 0, 1); nr, nc = 4, [10, 7][q]; ph = np.linspace(-PI / 2, PI / 2, nc); rad = np.linspace(0, 1, nr)
                for up in (1, -1): G = c + o * (np.cos(ph)[None, :, None] * rad[:, None, None] * w) + sd2 * (np.sin(ph)[None, :, None] * rad[:, None, None] * w * 1.25) + V(0, 1, 0) * (up * .016 * (1 - rad ** 2)[:, None, None] * (1.3 if up > 0 else .8) * np.ones((1, nc, 1)) + .15 * w * rad[:, None, None] ** 2); n = grid_normals(G); n = -n if n[..., 1].sum() * up < 0 else n; ix = grid_idx(nr, nc); qv = G.reshape(-1, 3)[ix[-1]]; ix = ix[:, ::-1] if np.cross(qv[1] - qv[0], qv[2] - qv[0])[1] * up < 0 else ix; rr2 = rad[:, None] * np.ones(nc); M.add(G.reshape(-1, 3), n.reshape(-1, 3), np.stack([rr2 * .3, ph[None, :] * np.ones((nr, 1)) * .1], -1).reshape(-1, 2), np.stack([.55 + .45 * rr2 if up > 0 else .4 + 0 * rr2, 0 * rr2, .55 + .45 * rr2, 0 * rr2], -1).reshape(-1, 4), ix)
    return M
def canopy(seed, q, R=7.):    # a loose patch of ceiling, hung over the gaps between crowns
    r = np.random.default_rng(seed); tips = [(V(np.sin(a) * d, r.normal() * 1.1, np.cos(a) * d), V(np.sin(a), 0, np.cos(a)), 1.) for a, d in zip(r.random(34) * 6.28, R * np.sqrt(r.random(34)))]; return crown(tips, np.random.default_rng(seed), q, ('broadA', 'broadC', 'lance', 'broadB'), 2.9, V(0, -3, 0), per=2)
def stemrect():   # a scrap of twig inside the atlas, for thin stems
    from PIL import Image
    a = np.asarray(Image.open(OUT + 'cluster-n.jpg'))[..., 2] / 255.; r = CR['broadA']['r']; S = a.shape[0]; y = int((r[1] + r[3] * .955) * S); x0, w = int(r[0] * S), int(r[2] * S); xs = np.where(a[y, x0:x0 + w] > .8)[0]; m = xs.mean(); RECT['cstem'] = {'r': [(x0 + m - 4) / S, (y - 14) / S, 8 / S, 28 / S], 'asp': .3, 'p': [1.] * 13}; print('stem at', m, len(xs))
def card(M, r, q, nm, b, az, el, S, droop, cen, ao, fat=1., roll=None, sway=(.3, .9)):
    m = Mesh(); P = arc(b, az, el, S, droop, [3, 2, 1][q], 1.2); leaf(m, nm, P, side(az), width=S * fat, cols=2 if q < 2 else 1, fold=.24 if q < 2 else 0, sag=.06, roll=r.normal() * .55 if roll is None else roll, ao=(ao * .8, min(1, ao + .15)), sway=sway, flut=(.1, 1), hue=np.clip(.5 + r.normal() * .2, 0, 1)); o = unit(P[-1] - cen); m.n = [unit(n * .8 + o * .6) for n in m.n]; M.xf(m)
stem = lambda M, P, rad, sd=4, sway=(0, .4): tube(M, P, rad, sd, rect='cstem', vlen=1., ao=(.7, .9), sway=sway, hue=.45)
def bushcards(q, seed, names, H, n, wide=.55):
    r = np.random.default_rng(seed); M = Mesh(); k = [0, n, max(4, int(n * .45))][q]; S = H * [0, .72, .95][q]
    for i in range(k): az = i * 2.4 + r.normal() * .3; t = i / k; card(M, r, q, names[i % len(names)], V(np.sin(az), 0, np.cos(az)) * .06 * H + V(0, H * (.02 + .34 * t), 0), az, .80 + .55 * t + r.normal() * .1, S * (.8 + .35 * r.random()), .6, V(0, H * .2, 0), .6 + .3 * t, fat=1.0 + wide * .3)
    return M
def saplingcards(q, seed, names, H, reach):
    r = np.random.default_rng(seed); M = Mesh(); s = np.linspace(0, 1, [0, 5, 3][q]); stem(M, np.stack([.08 * np.sin(s * 3), s * H * .98 - .1, .07 * np.sin(s * 2.3 + 1)], 1), np.linspace(.026, .010, len(s)) * (H / 4) ** .8); n = [0, 17, 8][q]
    for i in range(n): t = i / (n - 1); az = i * 2.4 + r.normal() * .3; card(M, r, q, names[i % len(names)], V(0, H * (.30 + .60 * t), 0), az, .90 + .45 * t, reach * [0, 1.05, 1.5][q] * (1.1 - .42 * t) * (.85 + .3 * r.random()), 1.1, V(0, H * .5, 0), .75)
    return M
def bushtree(q, seed, names, H, R):   # a leafy understorey tree, foliage nearly to the ground: this is what closes the view
    r = np.random.default_rng(seed); M = Mesh(); cen = V(0, H * .5, 0)
    for j in range(3): a = j * 2.1 + r.random(); s = np.linspace(0, 1, [8, 5, 3][q]); l = H * (.80 + .15 * r.random()); stem(M, np.stack([np.sin(a) * (.08 + R * .42 * s ** 1.4) + .06 * np.sin(s * 7), s * l - .1, np.cos(a) * (.08 + R * .42 * s ** 1.4) + .06 * np.sin(s * 5 + j)], 1), np.linspace(.050, .012, len(s)) * (H / 6), [8, 5, 3][q])
    n = [64, 34, 17][q]
    for i in range(n): t = ((i * .618) % 1); y = H * (.12 + .84 * t); w = R * np.sin(PI * (.20 + .72 * t)) ** .7; az = i * 2.4 + r.normal() * .4; d = w * (.15 + .5 * r.random()); card(M, r, q, names[i % len(names)], V(np.sin(az) * d, y - .35, np.cos(az) * d), az, .98 + .35 * t + r.normal() * .16, [.95, 1.22, 1.75][q] * (.8 + .4 * r.random()) * (H / 6) ** .4, 1.0, cen, .55 + .4 * d / R)
    return M
def fringe(q, seed, L=3.0):   # a low bough reaching out along +Z, hung with vines
    r = np.random.default_rng(seed); M = Mesh(); P = arc(V(0, 0, -.1), 0, .35, L, .55, [8, 5, 3][q], 1., .25); stem(M, P, np.linspace(.055, .012, len(P)), [7, 5, 3][q], (0, .5)); n = [26, 16, 8][q]; s = np.linspace(0, 1, len(P)); at_ = lambda t: np.array([np.interp(t, s, P[:, c]) for c in range(3)])
    for i in range(n): t = .25 + .75 * (i + .5) / n; card(M, r, q, ('broadB', 'big', 'broadA')[i % 3], at_(t), (-1) ** i * (1.1 - .7 * t) + r.normal() * .3, .75 + r.normal() * .3, [1.05, 1.2, 1.6][q] * (.8 + .4 * r.random()), 1.5, V(0, -1.5, L * .5), .75)
    for i in range([4, 3, 2][q]): hang(M, r, q, at_(.35 + .2 * i), 'vines' if i else 'beard', (1.4 if i else .45) * (.8 + .6 * r.random()))
    return M
def hang(M, r, q, b, nm, h, w=.75):
    k = [4, 3, 1][q]; s = np.linspace(0, 1, k + 1); az = r.random() * 6.28; leaf(M, nm, b + np.stack([.05 * np.sin(s * 4), -h * (1 - s), .06 * np.sin(s * 5 + 1)], 1), side(az), width=h * w, cols=1, fold=0, ao=(1, .8), sway=(1, .3), flut=(.7, .1), hue=np.clip(.5 + r.normal() * .2, 0, 1))
def curtaincards(q, seed, H, n):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range([0, n, max(2, n - 1)][q]): hang(M, r, q, V(r.normal() * .35, .15, r.normal() * .3), 'vines', H * (.5 + .5 * r.random()), .34)
    return M
if __name__ == '__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); bark = {}; crowns = {}; meta = {}
    for n, k, s in (('giant0', 'giant', 2), ('giant1', 'giant', 5), ('fig0', 'fig', 3), ('tall0', 'tall', 11), ('tall1', 'tall', 12), ('mossy0', 'mossy', 21), ('mossy1', 'mossy', 22), ('palm0', 'palm', 31), ('palm1', 'palm', 32)): bark[n], crowns['x-' + n], meta[n] = tree(k, s); print(n)
    for i in range(2): bark[f'log{i}'] = [log(41 + i, q) for q in range(3)]; crowns[f'canopy{i}'] = [canopy(51 + i, q) for q in range(3)]
    S = Mesh(); leaf(S, 'vines', V([0, -1, 0], [0, -.5, .03], [0, 0, 0]), V(1, 0, 0), width=.9, cols=2, fold=0, ao=(1, .8), sway=(1, .2), flut=(.8, .2)); crowns['vinecard'] = [S]
    stemrect(); two = lambda f, *a: [f(1, *a), f(2, *a)]
    crowns['c-shrub0'] = two(bushcards, 1, ('big', 'broadB'), 1.2, 13); crowns['c-shrub1'] = two(bushcards, 2, ('lance', 'big'), 1.45, 13); crowns['c-shrub2'] = two(bushcards, 3, ('broadA', 'broadB'), 1.0, 13); crowns['c-thick0'] = two(bushcards, 4, ('big', 'broadB', 'big'), 1.85, 20, .8)
    crowns['c-sapling0'] = two(saplingcards, 5, ('big', 'broadB'), 4.5, 1.3); crowns['c-sapling2'] = two(saplingcards, 6, ('broadA', 'lance'), 6.4, 1.6); crowns['c-curtain0'] = two(curtaincards, 7, 4.8, 4); crowns['c-curtain1'] = two(curtaincards, 8, 3.2, 5)
    crowns['bushtree0'] = [bushtree(q, 61, ('big', 'broadB', 'broadA'), 5.2, 1.7) for q in range(3)]; crowns['bushtree1'] = [bushtree(q, 62, ('lance', 'broadA', 'mimosa'), 7.6, 2.1) for q in range(3)]; crowns['fringe0'] = [fringe(q, 71) for q in range(3)]
    crowns.pop('vinecard'); pack(bark, OUT + 'bark'); pack(crowns, OUT + 'crowns'); json.dump(meta, open(OUT + 'trees.json', 'w'), separators=(',', ':')); os.system('du -ch ' + OUT + '*')
