# The prop kit. Each maker returns a Part with its foot at the origin, facing +z, in metres.
import numpy as np
from prims import *
R = np.random.default_rng
WOODS = [(1.08, .98, .86), (.95, .82, .68), (1.18, 1.10, 1.0), (.82, .70, .58)]
PAINT = {'blue': (.24, .43, .52), 'green': (.33, .47, .36), 'teal': (.25, .47, .45), 'white': (.92, .89, .82), 'red': (.55, .22, .16), 'ochre': (.78, .56, .28), 'grey': (.52, .54, .52), 'olive': (.42, .42, .28), 'brown': (.42, .29, .19), 'sand': (.76, .66, .49), 'black': (.13, .12, .11)}
def wood(p, r, t=None): return p.mat('timber', 'timber', t or WOODS[r.integers(4)], 0).shift(*(r.random(2) * 8))
def painted(p, r, c, amt=.32): return p.mat('paintwood', 'timber', np.array(PAINT[c] if isinstance(c, str) else c) * (.9 + .2 * r.random()), amt).shift(*(r.random(2) * 8))
def iron(p, r, c=None, amt=.45): return p.mat('steel', 'rust', np.array(PAINT[c or 'grey'] if isinstance(c or 'grey', str) else c), amt).shift(*(r.random(2) * 5))
def plank(x0, y0, z0, x1, y1, z1, r, b=.005, wob=.004, faces='xXyYzZ'):
    q = box(x0, y0, z0, x1, y1, z1, b, faces, long=int(np.argmax([x1 - x0, y1 - y0, z1 - z0]))); q.p += (r.random(3) - .5) * wob * 2; return q
def nails(pts, r, n=(0, 0, 1)):
    out = []; n = np.array(n, float); u = np.cross(n, [.3, 1, .2]); u /= np.linalg.norm(u); v = np.cross(n, u)
    for p in pts: a = np.arange(4) * np.pi / 2; q = np.array(p) + .008 * (np.cos(a)[:, None] * u + np.sin(a)[:, None] * v) + n * .002; out.append(fix(Part(np.concatenate([q, [np.array(p) + n * .006]]), np.tile(n, (5, 1)), np.zeros((5, 2)), [[i, (i + 1) % 4, 4] for i in range(4)])))
    return join(out).mat('rust', 'rust', (.8, .75, .7))
def crate(w, h, d, seed, kind='crate'):
    """Nailed box: boards on every side, battens, a diagonal brace, sheet corners. Fills w x h x d exactly, centred on x and z"""
    r = R(seed); W, D = w / 2, d / 2; t = .03; base = WOODS[r.integers(4)] if kind == 'crate' else (1.25, 1.2, 1.12); g = []; f = min(.13, w * .1); inn = .022
    tint = lambda: tuple(np.array(base) * (.88 + .24 * r.random()))
    def side(L_, H, place, brace):                                     # built facing +z with its face at z = 0
        q = []; n = max(4, int(round((H - 2 * f) / .15))); e = np.linspace(f, H - f, n + 1)
        for i in range(n): q.append(wood(plank(-L_ / 2 + f - .002, e[i] + .003, -t - inn, L_ / 2 - f + .002, e[i + 1] - .003, -inn, r, faces='yYZ'), r, tint()))
        for x in (-L_ / 2, L_ / 2 - f): q.append(wood(plank(x, 0, -inn, x + f, H, 0, r, .006, 0, 'xXYZ'), r, tint()))
        for y in (0, H - f): q.append(wood(plank(-L_ / 2 + f, y, -inn, L_ / 2 - f, y + f, 0, r, .006, 0, 'yYZ'), r, tint()))
        if brace:
            a = np.array([-L_ / 2 + f, f]); b = np.array([L_ / 2 - f, H - f]); a, b = (a, b) if r.random() < .5 else (a * [-1, 1], b * [-1, 1]); v = b - a; l = np.hypot(*v); k = wood(plank(-l / 2 + .06, -f / 2, -inn, l / 2 - .06, f / 2, -.003, r, .006, 0, 'yYZ'), r, tint()); q.append(k.rot(rz=np.arctan2(v[1], v[0])).move(*((a + b) / 2)))
        elif L_ > 1.3: q.append(wood(plank(-f / 2, f, -inn, f / 2, H - f, -.002, r, .006, 0), r, tint()))
        q.append(nails([(sx * (L_ / 2 - f / 2) + dx, y, 0) for sx in (-1, 1) for y in (f * .5, H * .36, H * .64, H - f * .5) for dx in (0,)], r)); return place(join(q))
    br = r.random() < .7
    for k, L_ in enumerate((w, d, w, d)): g.append(side(L_ - (0 if k % 2 == 0 else 2 * inn), h, lambda q, k=k: q.move(0, 0, (D, W, D, W)[k]).rot(ry=k * np.pi / 2), br))
    n = max(4, int(round((d - 2 * f) / .16))); e = np.linspace(-D + f, D - f, n + 1); g += [wood(plank(-W + f - .002, h - .03, e[i] + .003, W - f + .002, h - .008, e[i + 1] - .003, r, faces='zZY'), r, tint()) for i in range(n)]
    for x in (-W, W - f): g.append(wood(plank(x, h - .02, -D, x + f, h, D, r, .006, 0), r, tint()))
    for z in (-D, D - f): g.append(wood(plank(-W + f, h - .02, z, W - f, h, z + f, r, .006, 0), r, tint()))
    g.append(box(-W + inn + t * .6, .01, -D + inn + t * .6, W - inn - t * .6, h - .02, D - inn - t * .6, 0, 'xXYzZ').mat('timber', 'timber', (.35, .3, .26), 0, 3))
    s = .11
    for sx in (-1, 1):
        for sz in (-1, 1):
            for y0 in (0, h - s): g.append(iron(box(min(sx * W + sx * .003, sx * (W - s)), y0, min(sz * D + sz * .003, sz * (D - s)), max(sx * W + sx * .003, sx * (W - s)), y0 + s + (.003 if y0 else 0), max(sz * D + sz * .003, sz * (D - s)), .003, faces=('X' if sx > 0 else 'x') + ('Z' if sz > 0 else 'z') + ('Y' if y0 else '')), r, 'grey', .8))
    return join(g)
def sack(l, w, h, r, mat='burlap', tint=(1, 1, 1), flat=.0):
    a = r.random(6) * 6.28; k = .55 + .25 * r.random()
    def fn(u, v):
        t = (u * 2 * np.pi); s = np.sin((np.clip(v, 0, 1) - .5) * np.pi) * 1.0; c = np.cos(t); q = np.sin(t); e = np.clip(1 - np.abs(s) ** 4, 0, 1) ** .42; e = np.where(np.abs(s) >= 1, 0, e); n = 1 + .05 * np.sin(3 * t + a[0] + 4 * s) + .05 * np.sin(5 * s + a[1] + t); r_ = (np.abs(c) ** (2 / k * .55) + np.abs(q) ** (2 / k * .55)) ** (-k * .5 / .55 * .9)
        x = s * l / 2 * (1 - .02 * np.cos(2 * t)); z = c * w / 2 * e * r_ * n * (1 + .0 * s); y = q * h / 2 * e * r_ * n; y = np.where(y < 0, y * (1 - flat), y); return np.stack([x, y + h / 2, z], -1)
    p = grid(fn, 11, 8, lambda u, v: np.stack([u * 2 * (w + h), v * l], -1)); p.n *= np.sign((p.n * (p.p - [0, h / 2, 0])).sum(1).mean()); fix(p); return p.mat(mat, 'dirt', np.array(tint) * (.88 + .2 * r.random()), .12).shift(*(r.random(2) * 4))
def sandbags(w, h, d, seed):
    """A laid sandbag wall filling w x h x d, long side along x"""
    r = R(seed); g = []; rows = max(3, round(h / .155)); hh = h / rows; L_ = .52; cols = max(1, round(d / .3)); dd = d / cols
    for j in range(rows):
        off = (j % 2) * L_ / 2
        for c in range(cols):
            n = int(np.ceil(w / L_)) + 1
            for i in range(n):
                x0 = max(-w / 2, -w / 2 + i * L_ - off); x1 = min(w / 2, -w / 2 + (i + 1) * L_ - off)
                if x1 - x0 < .14: continue
                g.append(sack(x1 - x0 + .035, dd * 1.10, hh * 1.32, r, 'burlap', (1.0, .97, .88), .2).rot(ry=(r.random() - .5) * .10, rz=(r.random() - .5) * .06).move((x0 + x1) / 2, j * hh - .015, -d / 2 + (c + .5) * dd + (r.random() - .5) * .015))
    g.append(box(-w / 2 + .05, 0, -d / 2 + .05, w / 2 - .05, h - .08, d / 2 - .05, .02).mat('burlap', 'dirt', (.82, .76, .68))); return join(g)
def pallet(w, h, d, seed):
    """Salt sacks stacked on a pallet, corded"""
    r = R(seed); g = []
    for x in (-w / 2, -.05, w / 2 - .1): g.append(wood(plank(x, 0, -d / 2, x + .1, .09, d / 2, r), r))
    for i in range(6): z = -d / 2 + i * (d - .12) / 5; g.append(wood(plank(-w / 2, .09, z, w / 2, .115, z + .12, r), r))
    rows = round((h - .115) / .165); hh = (h - .115) / rows
    for j in range(rows):
        a, b = (w, d) if j % 2 else (d, w); nl = max(1, round(a / .62)); nw = max(1, round(b / .4)); lay = []
        for i in range(nl):
            for k in range(nw): lay.append(sack(a / nl * 1.03, b / nw * 1.06, hh * 1.34, r, 'cloth', (1.0, .97, .90), .25).rot(ry=(r.random() - .5) * .08, rz=(r.random() - .5) * .05).move(-a / 2 + (i + .5) * a / nl, .10 + j * hh, -b / 2 + (k + .5) * b / nw))
        q = join(lay); g.append(q if j % 2 else q.rot(ry=np.pi / 2))
    g.append(box(-w / 2 + .08, .1, -d / 2 + .08, w / 2 - .08, h - .1, d / 2 - .08, .02).mat('cloth', 'dirt', (.78, .74, .67))); return join(g)
def leaf(w, h, t, seed, col=None, studs=True, both=True):
    """Heavy boarded door leaf, w x h, face at z = +-t/2, hinge side at -w/2"""
    r = R(seed); g = []; n = max(3, round(w / .2)); e = np.linspace(-w / 2, w / 2, n + 1); f = (lambda q: painted(q, r, col, .42)) if col else (lambda q: wood(q, r, tuple(np.array((.95, .82, .68)) * (.85 + .3 * r.random()))))
    for i in range(n): g.append(f(plank(e[i] + .002, .03, -t * .3, e[i + 1] - .002, h - .01, t * .3, r, faces='xXyYzZ' if both else 'xXYZ')))
    for s in (-1, 1) if both else (1,):
        for y in (.22, h * .5, h - .32): g.append(f(plank(-w / 2, y - .08, min(s * t * .3, s * t / 2), w / 2, y + .08, max(s * t * .3, s * t / 2), r, .006, 0, 'xXyY' + ('Z' if s > 0 else 'z'))))
        if studs: g.append(nails([(x, y + dy, s * t / 2) for y in (.22, h * .5, h - .32) for x in np.linspace(-w / 2 + .07, w / 2 - .07, max(3, int(w / .2))) for dy in (0,)], r, (0, 0, s)))
        for y in (.42, h - .52): g.append(iron(box(-w / 2, y - .035, min(s * t * .3, s * t * .42), w * .28, y + .035, max(s * t * .3, s * t * .42), 0, 'xXyY' + ('Z' if s > 0 else 'z')), r, 'black', .55))
    ring = tube([(w / 2 - .16 + .07 * np.sin(a), h * .46 + .07 * np.cos(a), t / 2 + .015) for a in np.linspace(0, 2 * np.pi, 9)], .008, 4).mat('steel', 'rust', PAINT['black'], .5); g.append(ring); return join(g)
def door(w, h, seed, col=None, arch=False):
    """Closed door standing against a wall (wall face at z = 0). Everything within 6 cm"""
    r = R(seed); g = [join([leaf(w / 2 - .003, h, .05, seed + k, col, True, False).move(s * w / 4, 0, 0) for k, s in enumerate((-1, 1))]).scale(1, 1, .5).move(0, 0, .0125) if w > 1.05 else leaf(w, h, .05, seed, col, True, False).scale(1, 1, .5).move(0, 0, .0125)]
    for x in (-w / 2 - .11, w / 2): g.append(wood(plank(x, 0, -.02, x + .11, h, .05, r, .008, 0), r))
    g.append(wood(plank(-w / 2 - .2, h, -.02, w / 2 + .2, h + .16, .058, r, .01, 0), r)); g.append(box(-w / 2 - .12, 0, 0, w / 2 + .12, .045, .06, .012).mat('ashlar', 'sand', (1, 1, 1), .3)); return join(g)
def shutters(w, h, seed, col, open_=None):
    """Pair of louvred shutters for a window w x h centred on x, sill at y = 0, wall at z = 0"""
    r = R(seed); g = []; op = (r.random(2) * 1.3 + .15) if open_ is None else open_
    for s, a in zip((-1, 1), op):
        W = w / 2; q = [painted(plank(0, 0, 0, .05, h, .03, r, 0, 0), r, col), painted(plank(W - .055, 0, 0, W - .005, h, .03, r, 0, 0), r, col)]
        for y in (0, h / 2 - .03, h - .06): q.append(painted(plank(.05, y, .002, W - .055, y + .06, .028, r, 0, 0, 'yYzZ'), r, col))
        n = int(h / .07)
        for i in range(n):
            y = .06 + i * (h - .12) / n
            if abs(y - h / 2) < .05: continue
            q.append(painted(box(.05, -.0035, -.022, W - .055, .0035, .022, 0, faces='zZ', long=0).rot(rx=.75).move(0, y + .02, .015), r, col, .3))
        q = join(q)
        if s > 0: q.p[:, 0] *= -1; q.n[:, 0] *= -1; fix(q)
        g.append(q.rot(ry=s * a if s < 0 else a).move(s * w / 2, 0, .01))
    return join(g)
def grille(w, h, seed):
    r = R(seed); g = [cyl(.009, h, 4, cap=False).move(x, 0, 0) for x in np.linspace(-w / 2 + .06, w / 2 - .06, max(3, int(w / .13)))] + [box(-w / 2, y - .008, -.006, w / 2, y + .008, .006, 0) for y in (.12, h / 2, h - .12)]; return iron(join(g), r, 'black', .6)
def barrel(seed, col=None):
    r = R(seed); c = col or ['blue', 'olive', 'red', 'grey'][r.integers(4)]; H, q = .88, .29; prof = [(q - .015, 0), (q, .012)]
    for y in (.29, .59): prof += [(q, y - .025), (q + .011, y - .008), (q + .011, y + .008), (q, y + .025)]
    prof += [(q, H - .012), (q + .006, H), (q - .012, H), (q - .018, H - .02)]; b = lathe(prof, 16); lid = disc(q - .018, 16).move(0, H - .02, 0); bung = cyl(.03, .015, 10).move(.14, H - .02, .08); return iron(join([b, lid, bung]), r, c, .42).rot(ry=r.random() * 6)
def pot(seed, s=1.0):
    r = R(seed); k = r.integers(3); H = (.62 + .3 * r.random()) * s; W = (.25 + .06 * r.random()) * s; prof = [(W * .45, 0), (W * .62, H * .06), (W * .93, H * .28), (W, H * .48), (W * .86, H * .68), (W * .5, H * .83), (W * .42, H * .90), (W * .56, H * .97), (W * .58, H), (W * .50, H), (W * .38, H * .92), (W * .3, H * .75)]
    if k == 1: prof = [(W * .5, 0), (W * .8, H * .15), (W, H * .55), (W * .98, H * .78), (W * 1.07, H * .82), (W * 1.07, H * .88), (W * .92, H * .88), (W * .85, H * .6)]
    p = lathe(prof, 14).mat('plaster', 'dirt', [(.78, .47, .30), (.70, .42, .28), (.86, .62, .42)][r.integers(3)], .25, 2)
    if r.random() < .25 and k != 1: p.rot(rz=np.pi / 2 - .12).move(0, W, 0)
    return p.rot(ry=r.random() * 6)
def awning(w, out, seed, drop=.55, stripe=None):
    """Cloth sheet fixed to the wall at y = 0, z = 0, on two poles sloping out and down, sagging between"""
    r = R(seed); cols = [('sand', 'white'), ('red', 'white'), ('blue', 'white'), ('ochre', 'sand'), ('green', 'white')][r.integers(5) if stripe is None else stripe]; a = r.random(4) * 6.28; n = 16
    def fn(u, v): x = (u - .5) * w; s = v; sag = -.13 * np.sin(np.pi * u) * np.sin(np.pi * np.clip(s, 0, 1)) - .02 * np.sin(u * 9 + a[0]) * s; val = np.where(s > .9, (s - .9) * 1.9, 0); return np.stack([x, -drop * np.minimum(s, .9) / .9 + sag - val + .012 * np.sin(u * 40 + a[1]) * (s > .9), out * np.minimum(s, .9 + (s - .9) * .1) / .9], -1)
    top = grid(fn, n, 5, lambda u, v: np.stack([u * w, v * out * 1.15], -1)); 
    if top.n[:, 1].mean() < 0: top.n *= -1
    fix(top); top.mat('cloth', 'cloth', (1, 1, 1), 0, 4); st = np.floor((top.p[:, 0] / w + .5) * 8 + 1e-4).astype(int).clip(0, 7); c0, c1 = np.array(PAINT[cols[0]]) * .95 + .1, np.array(PAINT[cols[1]])
    quads = []                                                       # one quad per cell so stripes stay sharp
    for t in range(0, 1): pass
    f = top.t; P = top.p[f].reshape(-1, 3); N = top.n[f].reshape(-1, 3); UV = top.uv[f].reshape(-1, 2); cen = np.repeat(top.p[f].mean(1)[:, 0], 3); st = np.floor((cen / w + .5) * 8).astype(int) % 2; q = Part(P, N, UV, np.arange(len(P)).reshape(-1, 3)); q.mat('cloth', 'cloth', (1, 1, 1), 0, 4); q.c[:, :3] = np.where(st[:, None] == 0, c0, c1); q = weld(q)
    und = q.copy(); und.p -= und.n * .004; und.n *= -1; und.t = und.t[:, ::-1]; g = [q, und]
    for x in (-w / 2 + .04, w / 2 - .04): g.append(iron(tube([(x, -.01, 0), (x, -drop - .02, out)], .014, 6), r, 'black', .5)); g.append(iron(tube([(x, -drop - .55, .01), (x, -drop - .02, out * .82)], .010, 5), r, 'black', .5))
    g.append(iron(tube([(-w / 2, -drop - .025, out), (w / 2, -drop - .025, out)], .013, 6), r, 'black', .5)); g.append(wood(plank(-w / 2 - .05, -.02, 0, w / 2 + .05, .05, .04, r), r)); return join(g)
def weld(p):
    k = np.round(np.concatenate([p.p * 1000, p.n * 50, p.c * 200, p.uv * 500], 1)).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); return Part(p.p[i], p.n[i], p.uv[i], inv.reshape(-1)[p.t], p.c[i], p.a[i])
def cable(dx, dy, dz, seed, sag=None, r_=.011):
    r = R(seed); L_ = np.hypot(dx, dz); s = sag or (.05 * L_ + .15); t = np.linspace(0, 1, max(6, int(L_ / .9))); return tube(np.stack([dx * t, dy * t - 4 * s * t * (1 - t), dz * t], 1), r_, 4).mat('steel', 'steel', (.10, .095, .09), 0, 3)
def dish(seed):
    r = R(seed); D = .42 + .12 * r.random(); prof = [(D * k, .16 * D * 2 * k * k) for k in np.linspace(0, 1, 7)]; a = lathe(prof, 22); a.n *= -1; fix(a); b = a.copy(); b.p += -b.n * .008; b.n *= -1; b.t = b.t[:, ::-1]; q = join([a, b]); q.mat('steel', 'rust', (.86, .84, .79), .22); arm = [iron(tube([(0, .03, 0), (0, D * .85, D * .18)], .008, 5), r, 'grey'), iron(tube([(D * .9, .3 * D, 0), (0, D * .85, D * .18)], .006, 4), r, 'grey'), iron(tube([(-D * .9, .3 * D, 0), (0, D * .85, D * .18)], .006, 4), r, 'grey'), iron(box(-.035, D * .82, D * .1, .035, D * .92, D * .26), r, 'white', .1)]
    return join([q] + arm).rot(rx=np.pi / 2 - .62).move(0, .62, .34) if False else join([join([q] + arm).rot(rx=.85).move(0, .55, .30), iron(tube([(0, 0, .03), (0, .1, .22), (0, .52, .27)], .02, 7), r, 'grey'), iron(box(-.09, -.09, 0, .09, .09, .025), r, 'grey')])
def ac(seed):
    r = R(seed); g = [box(-.42, 0, .06, .42, .58, .36, .014).mat('steel', 'rust', (.86, .83, .76), .16)]; ring = [tube([(-.1 + q * np.cos(a), .29 + q * np.sin(a), .368) for a in np.linspace(0, 2 * np.pi, 15)], .005, 3) for q in (.08, .16, .235)]; g.append(iron(join(ring), r, 'grey', .3)); f = disc(.24, 14).rot(rx=np.pi / 2).move(-.1, .29, .3615); g.append(f.mat('steel', 'steel', (.10, .10, .10), 0, 3))
    g += [iron(box(.2, y, .36, .38, y + .012, .368, 0, 'yYZ'), r, 'grey') for y in np.arange(.08, .52, .05)]; g += [iron(box(x, -.05, .02, x + .035, 0, .40, .004), r, 'grey', .6) for x in (-.35, .315)] + [iron(tube([(x + .017, -.30, .01), (x + .017, -.04, .36)], .01, 4), r, 'grey', .6) for x in (-.35, .315)]; g.append(tube([(.42, .1, .2), (.5, .05, .12), (.5, -.5, .03), (.5, -1.4, .03)], .012, 5).mat('cloth', 'cloth', (.8, .77, .7), 0, 3)); return join(g)
def lamp(seed):
    r = R(seed); g = [iron(tube([(0, 0, .01), (0, .16, .05), (0, .22, .2), (0, .16, .30)], .012, 6), r, 'black'), iron(box(-.05, -.08, 0, .05, .08, .015), r, 'black'), iron(lathe([(.02, .14), (.12, .02), (.125, 0), (.1, 0)], 6).move(0, 0, .3), r, 'black'), iron(lathe([(.03, -.33), (.075, -.32), (.08, -.30)], 6).move(0, 0, .3), r, 'black'), lathe([(.066, -.30), (.09, 0)], 6).move(0, 0, .3).mat('cloth', 'cloth', (.95, .85, .62), 0, 3)]
    g += [iron(tube([(.068 * np.sin(a), -.30, .3 + .068 * np.cos(a)), (.094 * np.sin(a), 0, .3 + .094 * np.cos(a))], .006, 4), r, 'black') for a in np.arange(6) * np.pi / 3]; return join(g)
def wheel(q, seed, w=.06):
    r = R(seed); a = np.linspace(0, 2 * np.pi, 25); rim = lathe([(q - .07, -w / 2), (q, -w / 2), (q, w / 2), (q - .07, w / 2), (q - .07, -w / 2)], 24); g = [wood(rim, r, (.9, .78, .64)), iron(lathe([(q + .008, -w / 2), (q + .008, w / 2)], 24), r, 'black', .8), wood(cyl(.085, w * 2.4, 12).move(0, -w * 1.2, 0), r)]
    for i in range(10): g.append(wood(plank(.05, -.018, -.022, q - .06, .018, .022, r, .005, 0), r, (.95, .82, .66)).rot(ry=i * np.pi / 5))
    return join(g).rot(rx=np.pi / 2)
def cart(w, h, d, seed, load=True):
    """Two-wheeled cart: long side along x, fills w x h x d"""
    r = R(seed); g = []; y0 = h * .48; n = 7
    for i in range(n): z = -d / 2 + .08 + i * (d - .16) / n; g.append(wood(plank(-w / 2 + .03, y0, z + .003, w / 2 - .03, y0 + .04, z + (d - .16) / n - .003, r), r))
    for z in (-d / 2 + .14, d / 2 - .20): g.append(wood(plank(-w / 2, y0 - .09, z, w / 2, y0, z + .07, r), r))
    H = h - y0 - .04
    for z in (-d / 2 + .10, d / 2 - .135):
        for j in range(3): g.append(wood(plank(-w / 2 + .03, y0 + .05 + j * H / 3, z, w / 2 - .03, y0 + .02 + (j + 1) * H / 3, z + .03, r), r))
        for x in np.linspace(-w / 2 + .06, w / 2 - .13, 5): g.append(wood(plank(x, y0 - .02, z - .03 if z < 0 else z + .03, x + .07, h - .01, z if z < 0 else z + .06, r), r))
    for x in (-w / 2, w / 2 - .035):
        for j in range(3): g.append(wood(plank(x, y0 + .05 + j * H / 3, -d / 2 + .13, x + .035, y0 + .02 + (j + 1) * H / 3, d / 2 - .13, r), r))
    q = min(h * .47, .62); g += [wheel(q, seed + s).move(0, q, s * (d / 2 - .035)) for s in (-1, 1)]; g.append(iron(tube([(0, q, -d / 2 + .05), (0, q, d / 2 - .05)], .03, 8), r, 'black', .8))
    for x in (-w / 2 + .12, w / 2 - .2): g.append(wood(plank(x, 0, -.05, x + .08, y0 - .08, .05, r), r))
    if load:
        nx = max(2, round((w - .3) / .55))
        for i in range(nx):
            for k in (-1, 1): g.append(sack((w - .2) / nx * 1.02, (d - .3) / 2 * 1.08, H * 1.05, r, 'burlap', (1, .96, .86), .3).rot(ry=(r.random() - .5) * .15).move(-w / 2 + .1 + (i + .5) * (w - .2) / nx, y0 + .04, k * (d - .3) / 4))
    return join(g)
def truckbed(w, h, d, seed):
    """An old flatbed truck's rear: chassis, wheels, slatted sides, tarp-covered load. Long side along z; cab end at -z"""
    r = R(seed); g = []; W, D = w / 2, d / 2; fl = 1.02; c = 'teal'
    g += [iron(box(-W + .28, .62, -D + .1, -W + .42, .80, D - .05), r, 'black', .7), iron(box(W - .42, .62, -D + .1, W - .28, .80, D - .05), r, 'black', .7)]
    n = 10; e = np.linspace(-W + .03, W - .03, n + 1); g += [wood(plank(e[i], .94, -D + 1.55, e[i + 1] - .005, .985, D - .03, r), r) for i in range(n)]; g += [iron(box(-W + .05, .80, z, W - .05, .94, z + .08), r, c, .5) for z in np.linspace(-D + 1.6, D - .1, 6)]
    for s in (-1, 1):
        x = s * (W - .03)
        for j in range(4): y = fl + .02 + j * .20; g.append(painted(plank(min(x, x - s * .03), y, -D + 1.6, max(x, x - s * .03), y + .17, D - .03, r), r, c, .45))
        for z in np.linspace(-D + 1.62, D - .1, 6): g.append(iron(box(min(x, x + s * .03), .85, z, max(x, x + s * .03), 1.86, z + .06), r, c, .6))
        for z in (D - .75, D - 1.62): tw = lathe([(.24, -.12), (.40, -.125), (.45, -.09), (.46, 0), (.45, .09), (.40, .125), (.24, .12)], 24).mat('steel', 'dirt', (.12, .115, .11), .35, 2); hub = join([cyl(.25, .16, 16).move(0, -.08, 0), cyl(.10, .24, 10).move(0, -.12, 0)]); q = join([tw, iron(hub, r, c, .7)]).rot(rz=-s * np.pi / 2).move(s * (W - .16), .46, z); g.append(q)
        z = -D + .62; tw = lathe([(.24, -.12), (.40, -.125), (.45, -.09), (.46, 0), (.45, .09), (.40, .125), (.24, .12)], 24).mat('steel', 'dirt', (.12, .115, .11), .35, 2); g.append(join([tw, iron(join([cyl(.25, .16, 16).move(0, -.08, 0), cyl(.10, .24, 10).move(0, -.12, 0)]), r, c, .6)]).rot(rz=-s * np.pi / 2).move(s * (W - .16), .46, z))
        g.append(iron(box(min(s * (W - .30), s * W), .93, -D + .10, max(s * (W - .30), s * W), 1.02, -D + 1.18, .02), r, c, .45))     # wing
    for j in range(4): y = fl + .02 + j * .20; g.append(painted(plank(-W + .03, y, D - .035, W - .03, y + .17, D, r), r, c, .45))
    # cab
    g.append(iron(box(-W + .03, .72, -D + .45, W - .03, 1.55, -D + 1.5, .06), r, c, .38)); g.append(iron(box(-W + .2, .75, -D, W - .2, 1.32, -D + .6, .09), r, c, .4)); g.append(iron(box(-W + .06, 2.22, -D + .52, W - .06, 2.36, -D + 1.5, .06), r, c, .4))
    for x in (-W + .07, W - .13):
        for z in (-D + .56, -D + 1.42): g.append(iron(box(x, 1.5, z, x + .06, 2.25, z + .07, .01), r, c, .4))
    g.append(box(-W + .10, 1.5, -D + .58, W - .10, 2.24, -D + 1.44, .02).mat('steel', 'dirt', (.10, .12, .13), .3, 2)); g.append(iron(box(-W + .3, .86, -D - .0, W - .3, 1.2, -D + .02, .004), r, 'black', .5)); g += [cyl(.09, .04, 14).rot(rx=-np.pi / 2).move(x, 1.05, -D + .03).mat('steel', 'dirt', (.85, .83, .74), .3) for x in (-W + .32, W - .32)]; g.append(iron(box(-W + .02, .5, -D, W - .02, .66, -D + .09, .015), r, 'black', .6))
    # load under a tarp to full height
    a = r.random(6) * 6.28; Z0, Z1 = -D + 1.62, D - .06; X = W - .07
    def fn(u, v):
        z = Z0 + (Z1 - Z0) * v; t = u * 2 - 1; k = np.clip(np.abs(t) * 1.7, 0, 1.7); top = h - .06 + .05 * np.sin(v * 9 + a[0]) * np.cos(t * 3) - .10 * np.abs(np.sin(v * 5.2 + a[1])) - .12 * (np.abs(v - .5) * 2) ** 6; x = np.sign(t) * np.minimum(k, 1) * X * (1 - .03 * np.sin(v * 17 + a[2])); y = np.where(k <= 1, top - .10 * k ** 3, top - .10 - (k - 1) / .7 * (top - 1.72)); return np.stack([x, y + .012 * np.sin(v * 31 + t * 9), z], -1)
    q = grid(fn, 20, 18, lambda u, v: np.stack([u * 3.2, v * (Z1 - Z0)], -1)); q.n *= 1 if q.n[:, 1].mean() > 0 else -1; fix(q); g.append(q.mat('cloth', 'dirt', (.50, .52, .38), .22))
    for v, nz in ((0., -1), (1., 1)):                                 # the tarp's two ends
        e = fn(np.linspace(0, 1, 21), np.full(21, v)); lo_ = e.copy(); lo_[:, 1] = 1.1; pp = np.concatenate([e, lo_]); g.append(fix(Part(pp, np.tile([0, 0, nz], (42, 1)), pp[:, :2], sum([[[k, k + 1, k + 22], [k, k + 22, k + 21]] for k in range(20)], []))).mat('cloth', 'dirt', (.48, .50, .37), .25))
    for z in (): g.append(box(-X + .02, 1.1, min(z, z + (.05 if z < 0 else -.05)), X - .02, h - .30, max(z, z + (.05 if z < 0 else -.05)), .01).mat('cloth', 'dirt', (.46, .48, .35), .25))
    for v in (.2, .5, .8): z = Z0 + (Z1 - Z0) * v; g.append(tube([fn(np.array(u), np.array(v)) + [0, .012, 0] for u in np.linspace(0, 1, 15)], .009, 4).mat('burlap', 'burlap', (1, .95, .8), 0, 3))
    return join(g)
def well(w, h, d, seed, roof=False):
    """Stone well: a ring of worn blocks filling w x h x d with a dark, wet throat"""
    r = R(seed); g = []; hw, hd = w / 2, d / 2; t = .3; rows = max(2, round(h / .3)); hh = (h - .1) / rows
    for j in range(rows):
        for sx, sz, L_ in ((0, 1, w), (0, -1, w), (1, 0, d - 2 * t), (-1, 0, d - 2 * t)):
            n = max(2, round(L_ / .45)); e = np.linspace(-L_ / 2, L_ / 2, n + 1); e[1:-1] += (r.random(n - 1) - .5) * .14
            for i in range(n):
                q = (e[i] + .004, j * hh + .004, -t, e[i + 1] - .004, (j + 1) * hh - .003, -r.random() * .012); b = box(*q, .022).mat('plaster', 'sand', np.array((.93, .81, .65)) * (.85 + .25 * r.random()), .1).shift(*(r.random(2) * 9)); g.append(b.move(0, 0, hd if sz else hw).rot(ry=(0 if sz > 0 else np.pi) if sz else (np.pi / 2 if sx > 0 else -np.pi / 2)))
    for sx, sz, L_ in ((0, 1, w), (0, -1, w), (1, 0, d), (-1, 0, d)):
        n = max(2, round(L_ / .7)); e = np.linspace(-L_ / 2, L_ / 2, n + 1)
        if not sz: e = np.linspace(-L_ / 2 + t + .04, L_ / 2 - t - .04, n + 1)
        for i in range(n): b = box(e[i] + .003, h - .1, -t - .04, e[i + 1] - .003, h, 0, .025).mat('plaster', 'sand', np.array((1.0, .89, .74)) * (.92 + .16 * r.random()), .12).shift(*(r.random(2) * 9)); g.append(b.move(0, 0, hd if sz else hw).rot(ry=(0 if sz > 0 else np.pi) if sz else (np.pi / 2 if sx > 0 else -np.pi / 2)))
    g.append(box(-hw + t * .8, 0, -hd + t * .8, hw - t * .8, h * .45, hd - t * .8, .01, faces='Y').mat('steel', 'dirt', (.05, .055, .05), .1, 3)); g.append(box(-hw + .025, .0, -hd + .025, hw - .025, h - .1, hd - .025, .01, faces='xXzZ').mat('sand', 'dirt', (.75, .7, .62))); 
    inn = box(-hw + t - .02, h * .3, -hd + t - .02, hw - t + .02, h - .02, hd - t + .02, .001, faces='xXzZ'); inn.n *= -1; inn.t = inn.t[:, ::-1]; g.append(inn.mat('ashlar', 'dirt', (.55, .52, .47), .3)); return join(g)
def trough(w, h, d, seed):
    r = R(seed); t = .13; g = [box(-w / 2, 0, d / 2 - t, w / 2, h, d / 2, .03), box(-w / 2, 0, -d / 2, w / 2, h, -d / 2 + t, .03), box(-w / 2, 0, -d / 2 + t - .02, -w / 2 + t, h, d / 2 - t + .02, .03), box(w / 2 - t, 0, -d / 2 + t - .02, w / 2, h, d / 2 - t + .02, .03), box(-w / 2 + .02, 0, -d / 2 + .02, w / 2 - .02, h * .7, d / 2 - .02, .005, faces='Y')]
    q = join(g).mat('plaster', 'sand', (.95, .84, .68), .3); q.uv *= .6; return q
def stall(w, h, d, seed, col='blue'):
    """Low market counter with sacks and baskets, long side along x"""
    r = R(seed); g = []; n = max(6, round(w / .16)); e = np.linspace(-w / 2, w / 2, n + 1)
    for z in (d / 2 - .03, -d / 2): g += [painted(plank(e[i] + .003, .06, z, e[i + 1] - .003, h - .05, z + .03, r), r, col, .4) for i in range(n)]
    for x in (-w / 2, w / 2 - .03): g += [painted(plank(x, .06, -d / 2 + .03 + k * (d - .06) / 6, x + .03, h - .05, -d / 2 + .03 + (k + 1) * (d - .06) / 6 - .004, r), r, col, .4) for k in range(6)]
    m = max(3, round(d / .2)); f = np.linspace(-d / 2, d / 2, m + 1); g += [wood(plank(-w / 2, h - .05, f[i] + .002, w / 2, h, f[i + 1] - .002, r), r) for i in range(m)]; return join(g)
def screen(w, h, t, seed):
    r = R(seed); g = [wood(plank(x, 0, -t / 2, x + .07, h, t / 2, r, .005, 0), r) for x in (-w / 2, w / 2 - .07)] + [wood(plank(-w / 2 + .07, y, -t / 2 + .01, w / 2 - .07, y + .08, t / 2 - .01, r), r) for y in (.08, h * .5, h - .1)]; n = int((w - .14) / .055); return join(g + [wood(plank(-w / 2 + .075 + i * .055, .1, -.016, -w / 2 + .12 + i * .055, h - .05, .016, r, 0), r) for i in range(n)])
def railpanel(w, h, t, seed):
    r = R(seed); q = box(-w / 2, .06, -.012, w / 2, h - .05, .012, .002).mat('sheet', 'rust', (.55, .68, .56), .35); g = [q] + [iron(box(x, 0, -.03, x + .05, h, .03, .004), r, 'green', .5) for x in (-w / 2, -.025, w / 2 - .05)] + [iron(box(-w / 2, h - .05, -.03, w / 2, h, .03, .004), r, 'green', .5)]; return join(g)
def shed(w, h, d, seed):
    """Checkpoint hut of corrugated sheet on a timber frame"""
    r = R(seed); W, D = w / 2, d / 2; g = []; n = 5
    for k, (L_, o) in enumerate(((w, D), (d, W), (w, D), (d, W))):
        m = max(2, round(L_ / .8)); e = np.linspace(-L_ / 2, L_ / 2, m + 1)
        for i in range(m): z = -.022 + .010 * (i % 2); q = box(e[i] - (.03 if i else 0), .02, z - .008, e[i + 1], h - .10, z + .004, .001, faces='zZxX').mat('sheet', 'rust', np.array((.62, .74, .66) if (i + k) % 3 else (1, .98, .94)) * (.85 + .25 * r.random()), .38 + .2 * r.random()).shift(r.random() * 5, r.random() * .5); g.append(q.move(0, 0, o).rot(ry=k * np.pi / 2))
        for y in (.0, h * .5, h - .16): g.append(wood(plank(-L_ / 2 + .06, y, -.004, L_ / 2 - .06, y + .08, .022, r), r).move(0, 0, o - .0).rot(ry=k * np.pi / 2) if False else None)
    for sx in (-1, 1):
        for sz in (-1, 1): g.append(wood(plank(sx * W - (.07 if sx > 0 else 0), 0, sz * D - (.07 if sz > 0 else 0), sx * W + (0 if sx > 0 else .07), h - .05, sz * D + (0 if sz > 0 else .07), r, .006, 0), r))
    g.append(box(-W - .05, h - .10, -D - .05, W + .05, h - .06, D + .05, .003).mat('timber', 'timber', (.8, .7, .6))); rf = box(-W - .05, h - .06, -D - .05, W + .05, h, D + .05, .003).mat('sheet', 'rust', (.9, .9, .86), .55); g.append(rf); g += [sack(.5, .3, .18, r).rot(ry=r.random()).move((r.random() - .5) * w * .6, h, (r.random() - .5) * d * .6) for _ in range(3)]; return join(g)
def rug(seed):
    r = R(seed); w, h = 1.3 + .4 * r.random(), 1.9; c = [('red', 'ochre', 'black'), ('blue', 'sand', 'red'), ('ochre', 'red', 'white')][r.integers(3)]; P, N, U, T, C = [], [], [], [], []; nx, ny = 13, 19
    f = lambda i, j: 2 if min(i, nx - 1 - i, j, ny - 1 - j) == 0 else 1 if min(i, nx - 1 - i, j, ny - 1 - j) == 2 else (2 if (abs(i - nx // 2) + abs((j % 8) - 4)) in (1,) else 1 if (abs(i - nx // 2) + abs((j % 8) - 4)) in (3, 4) else 0)
    for i in range(nx):
        for j in range(ny):
            k = len(P); q = [(-w / 2 + (i + a) * w / nx, -h + (j + b) * h / ny, .018 + .012 * np.sin((i + a) * 1.1 + seed) * (1 - (j + b) / ny)) for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))]; P += q; N += [(0, 0, 1)] * 4; U += [p[:2] for p in q]; T += [[k, k + 1, k + 2], [k, k + 2, k + 3]]; C += [np.array(PAINT[c[f(i, j)]]) * 1.1] * 4
    p = Part(P, N, U, T).mat('cloth', 'burlap', (1, 1, 1), .1, 3); p.c[:, :3] = C; return join([p, wood(tube([(-w / 2 - .08, .01, .03), (w / 2 + .08, .01, .03)], .018, 6), r)])
def cloth_line(dx, dz, seed):
    r = R(seed); L_ = np.hypot(dx, dz); g = [cable(L_, 0, 0, seed, .12 + .02 * L_, .004)]; x = .5; s = .12 + .02 * L_; ang = np.arctan2(-dz, dx)
    while x < L_ - 1.2:
        w = .5 + .6 * r.random(); h = .6 + .6 * r.random(); a = r.random(3) * 6; y = lambda q: -4 * s * (q / L_) * (1 - q / L_); c = [(.95, .93, .88), PAINT['blue'], PAINT['sand'], (.75, .35, .26), (.93, .88, .78)][r.integers(5)]
        def fn(u, v, x=x): q = x + u * w; return np.stack([q, y(q) - v * h, .05 * np.sin(u * 7 + a[0]) * v + .06 * v * np.sin(v * 2 + a[1])], -1)
        q = grid(fn, 8, 6, lambda u, v: np.stack([u * w, v * h], -1)); q.mat('cloth', 'cloth', c, 0, 4); fix(q); b = q.copy(); b.p -= b.n * .003; b.n *= -1; b.t = b.t[:, ::-1]; g += [q, b]; x += w + .1 + .5 * r.random()
    return join(g).rot(ry=ang)
def rock(s, r):
    p = lathe([(0.001, -1), (.6, -.8), (.98, -.25), (.95, .3), (.6, .8), (.001, 1)], 6); d = p.p / (np.linalg.norm(p.p, axis=1, keepdims=True)); q = r.random((5, 3)) - .5; k = 1 + .5 * sum(np.sin(d @ (v * 5) + i) for i, v in enumerate(q)) / 3; p.p = d * k[:, None] * s * np.array([1, .7, 1]) * (.8 + .4 * r.random(3)); f = p.t; P = p.p[f].reshape(-1, 3); n = np.cross(P[1::3] - P[::3], P[2::3] - P[::3]); n = np.repeat(n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12), 3, 0); o = Part(P, n, P[:, [0, 2]] + P[:, [1, 1]], np.arange(len(P)).reshape(-1, 3)); m = (o.n * o.p).sum(1) < 0; o.n[m] *= -1; fix(o); return o
def rubble(seed, s=1.):
    r = R(seed); g = []
    for i in range(11): a, q = r.random() * 6.28, r.random() ** .7 * .75 * s; k = (.05 + .11 * r.random() ** 2) * s; g.append((rock(k, r) if r.random() < .6 else box(-k * 1.3, -k * .5, -k * .7, k * 1.3, k * .5, k * .7, 0).rot(ry=r.random() * 6, rx=r.random() * .5, rz=r.random() * .4)).mat(['ashlar', 'mudbrick', 'plaster'][r.integers(3)], 'sand', (1, .95, .88), .25).move(q * np.cos(a), k * .35, q * np.sin(a)))
    return join(g)
def ladder(seed, h=2.9):
    r = R(seed); return join([wood(tube([(x, 0, 0), (x * .85, h, 0)], .028, 6), r) for x in (-.24, .24)] + [wood(tube([(-.25, y, 0), (.25, y, 0)], .017, 5), r) for y in np.arange(.3, h - .1, .31)]).rot(rx=-.20 + .0).move(0, 0, .55)
def basket(seed):
    r = R(seed); W = .22 + .08 * r.random(); H = .26 + .1 * r.random(); p = lathe([(W * .75, 0), (W * .95, H * .5), (W, H), (W * 1.04, H + .015), (W * .95, H + .01), (W * .88, H * .6)], 18).mat('reed', 'dirt', (.95, .86, .7), .1); p.uv = p.uv[:, ::-1]; q = lathe([(W * .9, H * .75), (W * .5, H * .95), (.001, H * 1.05)], 14); return join([p, q.mat(['sand', 'sand', 'dirt'][r.integers(3)], 'sand', [(1.15, 1.2, 1.28), (.85, .45, .22), (.9, .75, .35)][r.integers(3)], 0, 2)])
def weeds(seed):
    r = R(seed); P, N, U, T = [], [], [], []
    for i in range(26):
        a = r.random() * 6.28; q = r.random() * .10; l = .10 + .22 * r.random(); w = .006 + .004 * r.random(); d = np.array([np.cos(a), 0, np.sin(a)]); s = np.array([-d[2], 0, d[0]]) * w; b = d * q; m = b + d * l * .35 + [0, l * .7, 0]; e = b + d * l * .9 + [0, l * .8, 0]; k = len(P)
        P += [b - s, b + s, m + s, m - s, e]; n = np.array([d[0] * -.4, 1, d[2] * -.4]); n /= np.linalg.norm(n); N += [n] * 5; U += [(0, 0), (.01, 0), (.01, l * .6), (0, l * .6), (.005, l)]; T += [[k, k + 1, k + 2], [k, k + 2, k + 3], [k + 3, k + 2, k + 4], [k + 2, k + 1, k], [k + 3, k + 2, k], [k + 4, k + 2, k + 3]]
    return Part(P, N, U, T).mat('cloth', 'cloth', (.62, .60, .34), 0, 3)
def palm(seed, h=9.):
    """Date palm: ringed trunk, forty feathered fronds, dead skirt"""
    r = R(seed); lean = (r.random(2) - .5) * 1.2; t = np.linspace(0, 1, 13); path = np.stack([lean[0] * t ** 2, h * t, lean[1] * t ** 2], 1); g = [tube(path, .19 + .05 * (1 - t) ** 3 + .02 * (np.arange(13) % 2), 9).mat('timber', 'dirt', (.85, .75, .62), .2)]; top = path[-1]
    for i in range(28):
        el = 1.35 - 1.75 * (i / 28) ** .8 + .1 * r.random(); az = i * 2.39996 + r.random() * .3; L_ = 3.0 + .9 * r.random(); dead = i > 24; n = 9; s = np.linspace(0, 1, n); droop = (1.1 + .5 * r.random()) * (1.6 if dead else 1); e = el - droop * s ** 1.4; st = L_ / (n - 1); x = np.concatenate([[0], np.cumsum(np.cos(e[:-1]) * st)]); y = np.concatenate([[0], np.cumsum(np.sin(e[:-1]) * st)]); dirv = np.array([np.cos(az), 0, np.sin(az)]); side = np.array([-dirv[2], 0, dirv[0]]); rib = top + x[:, None] * dirv + y[:, None] * np.array([0, 1, 0]); P, N, T = [], [], []; c = (.55, .46, .28) if dead else tuple(np.array((.36, .43, .20)) * (.8 + .4 * r.random()))
        m = 14
        for j in range(m):
            f = .12 + .86 * j / m; q = np.array([np.interp(f, s, rib[:, k]) for k in range(3)]); d = np.array([np.interp(min(f + .05, 1), s, rib[:, k]) for k in range(3)]) - np.array([np.interp(max(f - .05, 0), s, rib[:, k]) for k in range(3)]); d /= np.linalg.norm(d) + 1e-9; l = .62 * np.sin(np.pi * (.12 + .8 * f)) ** .6
            for sd in (-1, 1): v = side * sd * .75 + d * .75 + np.array([0, .22 - .5 * r.random() * .6, 0]); v /= np.linalg.norm(v); w = d * .036; k = len(P); nn = np.cross(d, side * sd); nn = nn if nn[1] > 0 else -nn; P += [q - w, q + w, q + v * l + [0, -.08, 0]]; N += [nn] * 3; T += [[k, k + 1, k + 2], [k + 2, k + 1, k]]
        k = len(P); P += list(rib - side * .02) + list(rib + side * .02); N += [(0, 1, 0)] * (2 * n); T += sum([[[k + a, k + a + 1, k + n + a], [k + n + a, k + a + 1, k + n + a + 1], [k + n + a, k + a + 1, k + a], [k + n + a + 1, k + a + 1, k + n + a]] for a in range(n - 1)], [])
        g.append(Part(P, N, np.array(P)[:, [0, 1]], T).mat('cloth', 'cloth', c, 0, 4))
    return join(g)
def vigas(n_dir, r, out=.32, q=.065): return wood(join([lathe([(q, 0), (q, out + .1)], 7), disc(q, 7).move(0, out + .1, 0)]) if False else join([cyl(q, out + .1, 7).rot(rx=np.pi / 2).move(0, 0, -.1)]), r, tuple(np.array((.9, .76, .62)) * (.8 + .3 * r.random())))
