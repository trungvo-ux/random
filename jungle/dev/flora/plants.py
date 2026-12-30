# The understory, modelled leaf by leaf. Each builder takes a detail level 0..2 and a seed. Metres, origin on the ground.
from meshlib import *
OUT = os.path.join(HERE, '../../assets/flora/')
side = lambda az: V(np.cos(az), 0, -np.sin(az))
def fern(q, seed, name='fern', nf=17, ln=.85, y=.05, trunk=0., bend=1.75, el=1.22, hmul=1.):
    r = np.random.default_rng(seed); M = Mesh()
    if trunk: k = [11, 6, 3][q]; s = np.linspace(0, 1, k + 1); P = np.stack([.10 * np.sin(s * 2.2 + seed), s * trunk - .15, .08 * np.sin(s * 3 + 1)], 1); tube(M, P, .075 - .018 * s, [10, 6, 4][q], rect='twig', vlen=.55, ao=(.95, .8), sway=(0, .16), hue=.25, bump=lambda t, th: 1 + .10 * np.sin(t * trunk * 38 + th * 3)); top = P[-1]
    else: top = V(0, y, 0)
    n = [nf, nf, max(7, int(nf * .5))][q]; seg = [9, 5, 3][q]; cols = [4, 2, 2][q]
    for i in range(n):
        u = i / n; az = i * 2.39996 + r.normal() * .22; age = (i * .618) % 1; L = ln * (.72 + .5 * r.random()) * (1 if q < 2 else 1.12); e = el + .22 * age - .1 * r.random() - .35 * (1 - age); b = top + V(np.sin(az), 0, np.cos(az)) * (.02 + .05 * bool(trunk)); P = arc(b, az, e, L, bend * (.75 + .5 * r.random()) * (1.1 - .45 * age), seg, 1.15, r.normal() * .25)
        leaf(M, name, P, side(az), wmul=1.0 if q < 2 else 1.25, cols=cols, fold=.30, sag=.10, roll=r.normal() * .16, ao=(.34, 1), sway=(.16 * bool(trunk) , .85), flut=(.05, .8), hue=np.clip(.45 + .4 * (age - .5) + r.normal() * .1, 0, 1), wave=.018 if q == 0 else 0, seed=seed * 99 + i)
        if trunk and q < 2 and i % 3 == 0:   # dead skirt
            P = arc(top - V(0, .10, 0), az + 1, -.4, L * .6, 1.2, 3); leaf(M, 'dry2', P, side(az + 1), width=.10, cols=1, ao=(.3, .6), sway=(.1, .3), hue=.3)
    if q == 0:
        for i in range(2 + seed % 2):        # crosiers: young fronds still rolled up
            az = r.random() * 6.28; H = ln * (.32 + .2 * r.random()); s = np.linspace(0, 1, 9); st = top + np.stack([np.sin(az) * .05 * s, H * s, np.cos(az) * .05 * s], 1); th = np.linspace(0, 8.5, 20); rr = .030 * (1 - th / 11) * (ln / .85); cx = rr[0]; d = V(np.sin(az), 0, np.cos(az)); cur = st[-1] + (cx - np.cos(th) * rr)[:, None] * d + (np.sin(th) * rr)[:, None] * V(0, 1, 0); tube(M, np.vstack([st, cur[1:]]), np.r_[np.linspace(.006, .0045, 9), np.linspace(.0045, .002, 19)] * (ln / .85), 5, rect='stem', vlen=.3, ao=(.4, 1), sway=(0, .5), hue=.75)
    return M
def bigleaf(M, r, q, name, base, az, petiole, el, length, width, droop, hue, fold=.18, wave=.02, sway0=0., seed=0, attach=.0, ao=.4, prad=.011, lift=.55):
    """a stalk that arches out and carries one large blade"""
    ps = [7, 4, 2][q]; P = arc(base, az, el, petiole, lift, ps, 1.6, r.normal() * .2); sw = .15 + .45 * min(1, petiole)
    tube(M, P, np.linspace(prad * 1.5, prad * .75, ps + 1), [6, 4, 3][q], rect='stem', vlen=.6, ao=(ao * .8, .8), sway=(sway0, sw), hue=hue)
    d = P[-1] - P[-2]; e = np.arcsin(np.clip(d[1] / np.linalg.norm(d), -1, 1)); seg = [12, 6, 3][q]; cols = [6, 4, 2][q]; ex = e - droop * .55; Q = arc(P[-1], az, ex, length, droop, seg, 1.0, r.normal() * .22)
    if attach: Q = Q - (np.array([np.interp(attach * seg, np.arange(seg + 1), Q[:, k]) for k in range(3)]) - P[-1])
    leaf(M, name, Q, side(az), width=width, cols=cols, fold=fold, sag=.10, roll=r.normal() * .28, ao=(.72, 1), sway=(sw, min(1, sw + .4)), flut=(.1, .7), hue=hue, wave=wave if q < 2 else 0, seed=seed)
def heliconia(q, seed, n=8, H=1.0):
    r = np.random.default_rng(seed); M = Mesh(); 
    for i in range(n if q < 2 else max(4, int(n * .7))):
        az = i * 2.4 + r.normal() * .3; o = V(np.sin(az * 1.7), 0, np.cos(az * 1.7)) * .16 * r.random() ** .5 * H; st = H * (.45 + .75 * r.random()); L = H * (.85 + .45 * r.random()); bigleaf(M, r, q, 'banana1' if r.random() < .55 else 'banana2', o, az, st, 1.42 - .12 * r.random(), L, L * .27, 1.25 + r.random() * .9, np.clip(.5 + r.normal() * .22, 0, 1), fold=.26, wave=.022, seed=seed + i, prad=.013 * H ** .5)
    return M
def alocasia(q, seed, n=8, H=1., name='alocasia', wide=.72):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range(n if q < 2 else max(4, int(n * .75))):
        az = i * 2.4 + r.normal() * .3; k = .55 + .55 * ((i * .618 + .3) % 1); L = H * .62 * (.65 + .5 * k); bigleaf(M, r, q, name, V(np.sin(az), 0, np.cos(az)) * .04, az, H * .95 * k, 1.38 - .25 * r.random(), L, L * wide, .75 + r.random() * .5, np.clip(.45 + r.normal() * .2, 0, 1), fold=.22, wave=.03, seed=seed + i, attach=.27, prad=.012 * H ** .5, lift=.7 + .3 * r.random())
    return M
def palm_frond(M, r, q, base, az, el, L, bend, hue, pairs=24, sway0=0., top=.9, w=.034, ll=.36, roll=0., twist=0., rows=4):
    seg = [10, 6, 3][q]; P = arc(base, az, el, L, bend, seg, 1.15, r.normal() * .3); sd = side(az)
    if q: return leaf(M, 'palmfrond', P, sd, width=L * ll * 1.25, cols=2, fold=.38, sag=.08, ao=(.4, 1), sway=(sway0, top), flut=(.05, .8), hue=hue, roll=roll)
    tube(M, P, np.linspace(.010, .003, seg + 1) * (L / 1.2) ** .5, 5, rect='stem', vlen=.5, ao=(.45, 1), sway=(sway0, top), hue=hue); s = np.linspace(0, 1, seg + 1)
    for k in range(pairs):
        t = .16 + .84 * (k + .5) / pairs; b = np.array([np.interp(t, s, P[:, c]) for c in range(3)]); T = unit(np.array([np.interp(min(1, t + .03), s, P[:, c]) for c in range(3)]) - np.array([np.interp(t - .03, s, P[:, c]) for c in range(3)])); S = unit(sd - np.dot(sd, T) * T); N = np.cross(T, S); N = N if N[1] > 0 else -N
        for sg in (-1, 1):
            l = L * ll * np.sin(PI * (.20 + .74 * t)) ** .7 * (1 + r.normal() * .08); 
            if r.random() < .03: continue
            fwd = .35 + .75 * t + r.normal() * .06; d = unit(S * sg * np.cos(fwd) + T * np.sin(fwd) + N * (.34 + r.normal() * .08)); g = V(0, -1, 0); u = np.linspace(0, 1, rows)[:, None]; dr = .30 + .3 * r.random(); Q = b + d * l * u + g * l * dr * u ** 2.2; sw = sway0 + (top - sway0) * t
            leaf(M, 'leaflet', Q, unit(np.cross(N, d)) + N * .0, width=w * (L / 1.1) ** .6 * (.8 + .4 * r.random()), cols=2, fold=.42, ao=(.55 + .3 * t, 1), sway=(sw, min(1, sw + .1)), flut=(.1, .9), hue=np.clip(hue + r.normal() * .08, 0, 1))
    return M
def palmlet(q, seed, n=9, L=1.15, y=.0):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range(n if q < 2 else 6): az = i * 2.4 + r.normal() * .25; age = (i * .618) % 1; palm_frond(M, r, q, V(np.sin(az) * .03, y, np.cos(az) * .03), az, 1.35 - .55 * (1 - age), L * (.75 + .4 * r.random()), 1.3 * (1.15 - .5 * age), np.clip(.45 + .3 * (age - .5) + r.normal() * .1, 0, 1), pairs=20, roll=r.normal() * .2)
    return M
def leafy(M, r, q, P, names, ll, gap, sway, hue=.5, rad=.004, ao=(.5, 1), droop=.5, spread=.95, step=None, whorl=2.4, keep=1., wmul=1., lcols=2, lsegs=(3, 2, 1), start=.15, stem='twig'):
    """a twig with alternate leaves"""
    ln = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); s = np.linspace(0, 1, len(P)); tube(M, P, np.linspace(rad, rad * .45, len(P)), [5, 3, 3][q], rect=stem, vlen=.5, ao=ao, sway=sway, hue=.5) if rad and q < 2 else 0; n = max(2, int(ln / gap)); ph = r.random() * 6.28
    for k in range(n):
        if r.random() > keep: continue
        t = start + (1 - start) * (k + 1) / n; at = lambda t: np.array([np.interp(t, s, P[:, c]) for c in range(3)]); b = at(t); T = unit(at(min(1, t + .02)) - at(max(0, t - .05))); A = unit(np.cross(T, V(0, 1, .01))); B = np.cross(A, T); an = ph + k * whorl; o = A * np.cos(an) + B * np.sin(an); o = o * V(1, .55, 1) + V(0, .12, 0); d = unit(T * (.55 if t < .97 else 1.6) + o * spread); L = ll * (.72 + .5 * r.random()) * (1.0 if t > .3 else .8); sg = lsegs[q]; u = np.linspace(0, 1, sg + 1)[:, None]; Q = b + d * L * u + V(0, -1, 0) * L * droop * (.6 + .8 * r.random()) * u ** 1.8
        S = np.cross(d, V(0, 1, 0)); S = unit(S if np.linalg.norm(S) > .15 else A); w = sway[0] + (sway[1] - sway[0]) * t; young = t > .9 and r.random() < .35
        leaf(M, 'young' if young and 'young' in RECT and names[0] != 'dry1' else names[r.integers(len(names))], Q, S, cols=lcols if q < 2 else 1, fold=.24 if q < 2 else 0, sag=.05, roll=r.normal() * .35, ao=(ao[0] + (ao[1] - ao[0]) * t * .9, ao[0] + (ao[1] - ao[0]) * min(1, t + .25)), sway=(w, min(1, w + .08)), flut=(.1, 1), hue=np.clip(hue + r.normal() * .16, 0, 1), wmul=wmul * (1 if q < 2 else 1.2))
def shrub(q, seed, n=9, H=1.15, names=('glossy1', 'glossy2'), ll=.19, gap=.062, wide=.55):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range(n):
        az = i * 2.4 + r.normal() * .4; h = H * (.65 + .4 * r.random()); P = arc(V(np.sin(az), 0, np.cos(az)) * .05, az, 1.5 - wide * r.random(), h, .55 * r.random() + .1, [6, 4, 2][q], 1.3, r.normal() * .6); kw = dict(ll=ll * [1, 1.2, 1.8][q], gap=gap * [1, 1.75, 3.7][q]); leafy(M, r, q, P, names, sway=(0, .8), rad=.007, start=.22, ao=(.36, 1), **kw)
        for j in range(2 if q < 2 else 1): t = .4 + .25 * j + .1 * r.random(); s = np.linspace(0, 1, len(P)); b = np.array([np.interp(t, s, P[:, c]) for c in range(3)]); leafy(M, r, q, arc(b, az + r.normal() * 1.3, .9, h * .42, .6, [4, 3, 1][q]), names, sway=(.8 * t, .85), rad=.004, start=.1, ao=(.5, 1), **kw)
    return M
def seedling(q, seed, name='glossy2', H=.42, n=9, ll=.2):
    r = np.random.default_rng(seed); M = Mesh()
    for j in range(1 + seed % 3): az = r.random() * 6.28; P = arc(V(r.normal() * .10, 0, r.normal() * .10), az, 1.45, H * (.7 + .5 * r.random()), .3, [4, 3, 1][q]); leafy(M, r, q, P, (name,), ll=ll, gap=H / n * [1, 1.2, 2.2][q], sway=(0, .7), rad=.004, start=.35, ao=(.45, 1), spread=1.4, stem='stem')
    return M
def grass(q, seed, n=46, H=.55, name='grass', w=.011, spread=.55):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range([n, int(n * .55), int(n * .25)][q]): az = r.random() * 6.28; b = V(r.normal() * .06, 0, r.normal() * .06); P = arc(b, az, 1.5 - spread * r.random(), H * (.5 + .7 * r.random()), .5 + 1.5 * r.random(), [5, 3, 2][q], 1.5); leaf(M, name, P, side(az + r.normal() * .8), width=w * [1, 1.6, 3][q], cols=1 if q else 2, fold=.5 if q == 0 else 0, ao=(.35, 1), sway=(0, 1), flut=(0, .5), hue=np.clip(.5 + r.normal() * .25, 0, 1), full=True)
    return M
def bromeliad(q, seed, n=20, L=.5, tilt=0.):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range([n, int(n * .7), int(n * .4)][q]): az = i * 2.4; age = i / n; P = arc(V(np.sin(az), 0, np.cos(az)) * .02, az, .55 + .85 * age, L * (.75 + .35 * r.random()) * (1 - .2 * age), 1.1 + .4 * r.random(), [8, 4, 2][q], 1.4); leaf(M, 'strap', P, side(az), width=.042 * [1, 1.3, 2][q] * L / .5, cols=2 if q < 2 else 1, fold=.55 if q < 2 else 0, ao=(.3, 1), sway=(.05, .5), flut=(0, .3), hue=np.clip(.4 + .5 * age + r.normal() * .08, 0, 1))
    if tilt: M2 = Mesh(); M2.xf(M, rx(tilt)); return M2
    return M
def creeper(q, seed, R=.75, n=90, names=('serrate', 'glossy2'), ll=.075):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range([n, int(n * .7), int(n * .3)][q]):
        a = r.random() * 6.28; d = R * r.random() ** .55; b = V(np.sin(a) * d, 0, np.cos(a) * d); az = r.random() * 6.28; h = .03 + .09 * r.random() * (1.2 - d / R); L = ll * (.7 + .7 * r.random()) * [1, 1.15, 2][q]; t = b + V(0, h, 0)
        if q == 0: tube(M, np.stack([b, b + V(.004, h * .6, 0), t]), .0014, 3, rect='stem', vlen=.2, ao=(.3, .7), sway=(0, .1))
        leaf(M, names[r.integers(len(names))], arc(t, az, .35, L, .9, [3, 2, 1][q]), side(az), cols=2 if q < 2 else 1, fold=.2 if q < 2 else 0, ao=(.75, 1), sway=(.08, .2), flut=(.1, .6), hue=np.clip(.55 + r.normal() * .2, 0, 1), roll=r.normal() * .3)
    return M
def litter(q, seed, R=.85, n=40):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range([n, int(n * .7), int(n * .35)][q]):
        a = r.random() * 6.28; d = R * r.random() ** .6; az = r.random() * 6.28; L = (.09 + .13 * r.random()) * [1, 1.05, 1.5][q]; b = V(np.sin(a) * d, .008 + .03 * r.random(), np.cos(a) * d); c = r.normal() * .9; leaf(M, ['dry1', 'dry2', 'dry3', 'dry2'][r.integers(4)], arc(b, az, .15 + c * .3, L, c, [4, 2, 1][q], 1.), side(az), cols=2 if q < 2 else 1, fold=r.normal() * .5 if q < 2 else 0, sag=.0, roll=r.normal() * .3, ao=(.62, .95), sway=(0, 0), flut=(0, 0), hue=r.random(), wmul=.9)
    if q < 2:
        for i in range(5): a = r.random() * 6.28; b = V(r.normal() * R * .5, .012, r.normal() * R * .5); k = 5; P = arc(b, a, .02, .2 + .5 * r.random(), .05, k) + np.c_[r.normal(size=k + 1) * .008, np.abs(r.normal(size=k + 1)) * .006, r.normal(size=k + 1) * .008]; tube(M, P, np.linspace(.007, .003, k + 1), [5, 3][q], rect='twig', vlen=.4, ao=(.7, .7))
    return M
def sapling(q, seed, H=4.2, nb=16, names=('glossy1', 'glossy3'), ll=.24, crown=.34, reach=1.35):
    r = np.random.default_rng(seed); M = Mesh(); k = [12, 7, 3][q]; s = np.linspace(0, 1, k + 1); w = r.random(4) * 6.28; P = np.stack([.10 * H * .3 * np.sin(s * 3 + w[0]) * s, s * H * 1.02 - .1, .10 * H * .3 * np.sin(s * 2.4 + w[1]) * s], 1); tube(M, P, np.linspace(.026, .006, k + 1) * (H / 4) ** .8, [8, 5, 3][q], rect='twig', vlen=.6, ao=(.9, 1), sway=(0, .5), hue=.45)
    for i in range(nb):
        t = crown + (1 - crown) * (i + .5) / nb; b = np.array([np.interp(t, s, P[:, c]) for c in range(3)]); az = i * 2.4 + r.normal() * .3; L = reach * H / 4 * (1.15 - .75 * (t - crown) / (1 - crown)) * (.75 + .4 * r.random()); Q = arc(b, az, .75 - .2 * r.random(), L, .9, [6, 4, 2][q], 1.2, r.normal() * .5); kw = dict(ll=ll * [1, 1.28, 2.0][q], gap=ll * [.38, .78, 1.6][q]); leafy(M, r, q, Q, names, sway=(.5 * t, .75), rad=.006, start=.2, ao=(.55, 1), **kw)
        if q < 2 and L > .55: m = .45 + .2 * r.random(); u = np.linspace(0, 1, len(Q)); b2 = np.array([np.interp(m, u, Q[:, c]) for c in range(3)]); leafy(M, r, q, arc(b2, az + r.choice([-1, 1]) * .8, .4, L * .5, .7, 3), names, sway=(.6 * t, .75), rad=.004, start=.15, ao=(.55, 1), **kw)
    return M
def climber(q, seed, name='monstera', H=1.5, n=11, R=.34):   # hugs a trunk standing at z<0, surface at the origin; faces +Z
    r = np.random.default_rng(seed); M = Mesh(); k = [9, 5, 2][q]; s = np.linspace(0, 1, k + 1); P = np.stack([.10 * np.sin(s * 5 + seed), s * H, .015 + 0 * s], 1); tube(M, P, .013, [6, 4, 3][q], rect='stem', vlen=.5, ao=(.4, .5), sway=(0, 0), hue=.35)
    for i in range(n if q < 2 else int(n * .65)):
        t = (i + .6) / n; b = np.array([np.interp(t, s, P[:, c]) for c in range(3)]); az = (-1) ** i * (.35 + 1.0 * r.random()); L = .40 * (.6 + .6 * r.random()) if name in ('monstera', 'alocasia') else .26 * (.7 + .5 * r.random()); bigleaf(M, r, q if q else 0, name, b, az, L * .75, .55 + .3 * r.random(), L, L * (RECT[name]['asp']), 1.5, np.clip(.45 + r.normal() * .2, 0, 1), sway0=.05, attach=.27 if name in ('monstera', 'alocasia') else 0, prad=.005, wave=.02, seed=seed + i, lift=.8)
    return M
def curtain(q, seed, H=5., n=6, names=('glossy2', 'photo1'), ll=.12, W=1.1):   # hangs from y=0 down
    r = np.random.default_rng(seed); M = Mesh()
    for i in range([n, n, max(3, n // 2)][q]):
        k = [12, 7, 3][q]; h = H * (.45 + .6 * r.random()); s = np.linspace(0, 1, k + 1); o = V(r.normal() * W * .5, .2, r.normal() * W * .3); P = np.stack([o[0] + .10 * np.sin(s * 6 + i), o[1] - h * s, o[2] + .10 * np.cos(s * 5 + i * 2)], 1); lf = r.random() < .7; leafy(M, r, q, P, names, ll=ll * [1, 1.2, 2.2][q], gap=(.11 if lf else .5) * [1, 1.35, 3.4][q], sway=(.05, 1), rad=.006, start=.05, ao=(.7, 1), droop=.9, spread=1.2)
    return M
def snag(q, seed, H=1.1):   # a sapling snapped by the crash: splintered stump, top hanging to the ground, leaves gone brown
    r = np.random.default_rng(seed); M = Mesh(); k = [7, 4, 2][q]; P = arc(V(0, -.08, 0), .4, 1.42, H, .12, k); tube(M, P, np.linspace(.050, .038, k + 1), [9, 6, 4][q], rect='twig', vlen=.6, ao=(.8, 1)); top = P[-1]
    for i in range([9, 6, 3][q]): a = i * 2.4; leaf(M, 'twig', arc(top + V(np.sin(a), 0, np.cos(a)) * .025, a, 1.35, .10 + .16 * r.random(), .3, 2), side(a), width=.022, cols=1, full=True, ao=(.9, 1), flut=(0, 0), hue=1.)
    Q = arc(top, 1.2, -.12, 2.5, .62, [8, 5, 3][q], .6); Q[:, 1] = np.maximum(Q[:, 1], .05); tube(M, Q, np.linspace(.036, .010, len(Q)), [7, 5, 3][q], rect='twig', vlen=.6, ao=(.9, .9))
    for i in range(8): t = .3 + .09 * i; s = np.linspace(0, 1, len(Q)); b = np.array([np.interp(t, s, Q[:, c]) for c in range(3)]); leafy(M, r, q, arc(b, 1.2 + r.normal() * 1.1, .3 + r.normal() * .2, .7, .9, [4, 3, 1][q]), ('dry2', 'glossy3', 'dry3', 'dry1'), ll=.2 * [1, 1.2, 2][q], gap=.09 * [1, 1.6, 3][q], sway=(0, .3), rad=.006, droop=.9)
    return M
def lods(f, *a, **k): return [f(q, *a, **k) for q in range(3)]
def library():
    L = {}; 
    for i in range(3): L[f'fern{i}'] = lods(fern, 3 + i, ln=(.72, .95, .58)[i], nf=(17, 19, 14)[i], el=(1.2, 1.3, 1.0)[i])
    for i in range(2): L[f'treefern{i}'] = lods(fern, 13 + i, name='treefern', nf=17, ln=(1.75, 1.5)[i], trunk=(1.7, 1.0)[i], bend=1.9, el=1.1)
    for i in range(3): L[f'heliconia{i}'] = lods(heliconia, 21 + i, n=(9, 7, 11)[i], H=(1.15, .8, 1.35)[i])
    for i in range(2): L[f'alocasia{i}'] = lods(alocasia, 31 + i, n=(8, 7)[i], H=(1.05, .7)[i])
    L['philo0'] = lods(alocasia, 37, n=10, H=.8, name='monstera', wide=.82)
    for i in range(2): L[f'palmlet{i}'] = lods(palmlet, 41 + i, n=(9, 7)[i], L=(1.35, .9)[i])
    L['snag0'] = lods(snag, 131)
    L['shrub0'] = lods(shrub, 51); L['shrub1'] = lods(shrub, 52, names=('glossy3', 'lance'), ll=.22, gap=.066, H=1.4); L['shrub2'] = lods(shrub, 53, names=('photo1', 'photo2'), ll=.12, gap=.045, H=.9, n=10)
    L['thick0'] = lods(shrub, 55, n=13, H=1.75, names=('glossy1', 'glossy2', 'glossy3'), ll=.26, gap=.105, wide=.75)
    L['seedling0'] = lods(seedling, 61); L['seedling1'] = lods(seedling, 62, name='glossy1', H=.3, ll=.17); L['seedling2'] = lods(seedling, 64, name='lance', H=.5, ll=.24, n=12)
    L['grass0'] = lods(grass, 71); L['grass1'] = lods(grass, 72, n=26, H=.8, name='strap', w=.024, spread=.8)
    L['bromel0'] = lods(bromeliad, 81); L['epi0'] = lods(bromeliad, 82, tilt=.9, L=.42); L['epifern'] = [Mesh().xf(m, rx(.95)) for m in lods(fern, 9, ln=.55, nf=11, el=.95)]
    L['creeper0'] = lods(creeper, 91); L['creeper1'] = lods(creeper, 92, names=('photo1', 'young'), ll=.055, n=110)
    L['litter0'] = lods(litter, 95); L['litter1'] = lods(litter, 96, n=30, R=.7)
    for i in (0, 2): L[f'sapling{i}'] = lods(sapling, 101 + i, H=(4.4, 3.0, 6.2)[i], nb=(18, 15, 18)[i], names=(('glossy1', 'glossy3'), ('glossy2',), ('photo1', 'photo2', 'glossy3'))[i], ll=(.25, .23, .22)[i])
    L['climb0'] = lods(climber, 111); L['climb1'] = lods(climber, 112, name='glossy2', n=16, H=1.4); L['climb2'] = lods(climber, 113, name='alocasia', n=9)
    L['curtain0'] = lods(curtain, 121); L['curtain1'] = lods(curtain, 122, H=3.2, n=8, names=('photo2', 'young'), ll=.09)
    for n in L:                              # further away these become leafy branch cards (trees.py)
        if n[:-1] in ('sapling', 'shrub', 'thick', 'curtain'): L[n] = L[n][:1]
    return L
if __name__ == '__main__': pack(library(), OUT + 'plants')
