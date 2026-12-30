# Paints the leaf atlas: every single leaf, frond and stem used by the plant meshes, with veins, quilting, blemishes and tears.
# Out: assets/flora/leaf-c.webp (albedo, colour bled under the cut-out), leaf-n.jpg (RG normal, B cut-out mask), atlas.json (rects + outline widths)
import sys, os, json, numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../../assets/flora/'); SC = '/opt/jungle/src/scans/scans/'
SS = 2; S = 2048
sm = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
lerp = lambda a, b, t: a + (b - a) * t
def col(*c): return np.array(c, float) / 255
def fbm(h, w, cell, seed, oct=4, gain=.5):
    r = np.random.default_rng(seed); out = np.zeros((h, w)); a = 1; tot = 0
    for o in range(oct):
        c = max(cell / 2 ** o, 1.5); gh, gw = int(h / c) + 4, int(w / c) + 4; g = r.random((gh, gw)) * 2 - 1
        yy, xx = np.mgrid[0:h, 0:w]; out += a * ndi.map_coordinates(g, [yy / c + 1, xx / c + 1], order=3, mode='nearest'); tot += a; a *= gain
    return out / tot
def cells(h, w, cell, seed, ax=1.0):   # distance to a cell border, 0 on the border: the fine net of tertiary veins
    r = np.random.default_rng(seed); n = int(h * w / (cell * cell)) + 8; p = r.random((n, 2)) * [h, w * ax]; yy, xx = np.mgrid[0:h, 0:w]
    d, _ = cKDTree(p).query(np.stack([yy.ravel(), xx.ravel() * ax], 1), k=2); return ((d[:, 1] - d[:, 0]) / cell).reshape(h, w)
def normal(hgt, k):
    gy, gx = np.gradient(hgt); n = np.stack([-gx * k, gy * k, np.ones_like(hgt)], -1); return n / np.linalg.norm(n, axis=-1, keepdims=True)
class Leaf:
    def __init__(s, w, h, seed): s.W, s.H = w * SS, h * SS; s.seed = seed; y, x = np.mgrid[0:s.H, 0:s.W]; s.t = 1 - (y + .5) / s.H; s.x = ((x + .5) / s.W * 2 - 1); s.asp = w / h / 2; s.px = 1 / s.H
def finish(L, rgb, a, hgt, k): 
    n = normal(ndi.gaussian_filter(hgt, .7), k); a = np.clip(a, 0, 1)
    f = lambda im: np.asarray([im[i::SS, j::SS] for i in range(SS) for j in range(SS)]).mean(0)
    A = f(a); c = f(rgb * a[..., None]) / np.maximum(A, 1e-3)[..., None]; N = f(n); N /= np.linalg.norm(N, axis=-1, keepdims=True); return c, N, A

def blade(w, h, seed, prof, nv=11, ang=.9, curve=.6, base=(46, 78, 30), light=(96, 128, 52), vein=(122, 148, 78), rib=.0115, vw=.085, quilt=1., net=11, spots=.5, brown=.35, wav=.01, rough=0, dry=False, slits=0, tears=0, ymid=0., stalk=0, k=26):
    """prof(t) half width in leaf lengths; veins leave the midrib at a slope and bend towards the tip"""
    L = Leaf(w, h, seed); r = np.random.default_rng(seed); H, W = L.H, L.W; asp = L.asp; x = L.x * asp; t = L.t
    warp = fbm(H, W, H / 6, seed, 3); bend = .012 * np.sin(t * 5 + seed) * sm(0, .3, t); xm = x - bend; ax = np.abs(xm)
    edge = prof(np.clip(t, 0, 1)) * (1 + wav * 6 * fbm(H, W, H / 14, seed + 1, 2) + wav * np.sin(t * 90 + 3 * warp)); d = edge - ax          # signed distance-ish to the margin
    side = np.where(xm > 0, .5, 0.); rel = ax / np.maximum(edge, 1e-4)
    s = t - ax * ang * (1 + 0 * t) - curve * ax * ax / max(asp, .05); ph = (s + .006 * warp) * nv + side + .25 * np.sin(s * 23 + side * 9); f = ph - np.floor(ph); vd = np.minimum(f, 1 - f)   # 0 on a vein
    if ymid:                                                                   # heart leaves: lobes behind the stalk get veins that fan out from it
        an = np.arctan2(ax, t - ymid); ph2 = an / np.pi * 11 + side; f2 = ph2 - np.floor(ph2); v2 = np.minimum(f2, 1 - f2) * (.35 + 2.4 * np.hypot(ax, t - ymid)); m = sm(.02, .10, s - ymid); vd = lerp(v2, vd, m); f = lerp(f2, f, m)
    a = sm(-.6 * L.px, .9 * L.px, d)
    if slits:                                                                  # monstera: gaps between the veins run to the margin
        reach = .38 + .25 * ((np.floor(ph) * .618) % 1); a *= 1 - sm(.0, .03, sm(reach, reach + .10, rel) * (vd - lerp(.40, .29, sm(.5, 1, rel)))) * sm(.10, .2, t) * (1 - sm(.88, .95, t))
        a *= 1 - sm(.36, .40, vd) * sm(.12, .15, rel) * (1 - sm(.24, .28, rel)) * (((np.floor(ph) * .37) % 1) > .45) * sm(.25, .35, t) * (1 - sm(.7, .75, t))
    for q in range(tears):                                                     # wind splits along the veins
        sd = r.random() * .8 + .08; sg = r.choice([-1, 1]); dep = r.random() * .75 + .15; wd = r.random() ** 2 * .010 + .0012; on = (np.sign(xm) == sg); cut = np.abs(s - sd + .003 * warp) - wd * sm(1 - dep, 1.05, rel) * (1 + rel); a *= 1 - on * (rel > 1 - dep) * (1 - sm(-.4 * L.px, .8 * L.px, cut))
    ribw = rib * (1.05 - t * .8); ribm = 1 - sm(ribw * .5, ribw, ax); vt = vw * (1.15 - rel * .8); vm = (1 - sm(vt * .35, vt, vd)) * (1 - ribm); netd = cells(H, W, net * SS, seed + 3, 1.); nm = 1 - sm(.0, .30, netd)
    big = fbm(H, W, H / 5, seed + 5, 4); fine = fbm(H, W, 9 * SS, seed + 6, 3); gr = fbm(H, W, 2.2 * SS, seed + 7, 2)
    c = lerp(col(*base), col(*light), np.clip(.32 + .5 * big + .28 * (1 - sm(0, .5, vd)) * quilt * .6 + .18 * fine, 0, 1)[..., None])
    c = lerp(c, col(*vein), (vm * .5 * (1 - .35 * rel))[..., None]); c = lerp(c, col(*vein), (nm * .16 * (1 - vm))[..., None]); c = lerp(c, col(*vein) * 1.12, (ribm * .72)[..., None]); c *= (1 + .10 * gr + .05 * fine)[..., None]
    c = lerp(c, c * np.array([1.35, 1.15, .7]), (sm(.75, 1.05, rel) * .35)[..., None])
    sp = fbm(H, W, 16 * SS, seed + 8, 2); m = sm(.60 - .22 * spots, .74 - .22 * spots, sp) * spots; c = lerp(c, col(112, 88, 40) * (1 + .3 * gr)[..., None], (m * .75)[..., None])
    halo = sm(.44 - .22 * spots, .62 - .22 * spots, sp) * spots; c = lerp(c, col(134, 138, 44), (halo * (1 - m) * .32)[..., None])
    eb = sm(.0, 1, brown * (.8 + 1.5 * fbm(H, W, H / 7, seed + 9, 3)) * (1 - sm(0, .010 + .03 * brown, d))) + sm(.93, 1.0, t + .05 * big) * brown; c = lerp(c, col(104, 74, 36) * (1 + .35 * gr)[..., None], np.clip(eb, 0, .92)[..., None])
    if dry: c = c * (1 + .5 * big)[..., None]
    lich = sm(.62, .8, fbm(H, W, 7 * SS, seed + 12, 2)); c = lerp(c, col(120, 134, 104), (lich * .28 * (spots > .2))[..., None])
    hg = quilt * .010 * np.sin(np.pi * np.clip(vd * 2, 0, 1)) ** .7 * (1 - ribm) * (1 - .4 * rel) - .0016 * nm - .0035 * vm + .010 * ribm * np.sqrt(np.clip(1 - (ax / np.maximum(ribw, 1e-5)) ** 2, 0, 1)) + .0010 * fine + .0004 * gr
    if stalk: st = (ax < stalk * (1 + .3 * (1 - t))) & (t < ymid + .04) & (t < .16); a = np.maximum(a, st * 1.0); 
    return finish(L, np.clip(c, 0, 1), a, hg * H / SS / 12, k / 10)

def frond(w, h, seed, n, plen, droop=.25, bi=0, wid=.42, base=(50, 88, 30), light=(104, 146, 52), stem=(92, 82, 44), blunt=.55, gap=.93, k=2.2):
    """a fern or palm frond laid flat: pinnae along a rachis, each one shaded, ribbed and slightly different"""
    L = Leaf(w, h, seed); H, W = L.H, L.W; r = np.random.default_rng(seed); asp = L.asp; X = L.x * asp; T = L.t; rgb = np.zeros((H, W, 3)); A = np.zeros((H, W)); hg = np.zeros((H, W)); g = fbm(H, W, 5 * SS, seed, 3); b = fbm(H, W, H / 6, seed + 1, 3)
    ts = .05 + .945 * (np.linspace(0, 1, n) ** 1.02); sp = .945 / n
    for i, t0 in enumerate(ts):
        for sg in (-1, 1):
            t1 = t0 + (.5 * sp if sg > 0 else 0) + r.normal() * sp * .08; ln = plen(t0) * asp * (1 + r.normal() * .05);
            if ln < .003: continue
            if r.random() < .025: ln *= r.random() * .7 + .2
            an = lerp(.10, .75, t0 ** 2) + r.normal() * .035; ca, sa = np.cos(an), np.sin(an); y0 = max(0, int((1 - (t1 + ln * (abs(sa) + .35) + .02)) * H)); y1 = min(H, int((1 - (t1 - ln * .45 - .02)) * H)); 
            x0, x1 = (0, W // 2 + 4 * SS) if sg < 0 else (W // 2 - 4 * SS, W); xx = X[y0:y1, x0:x1] * sg; yy = T[y0:y1, x0:x1] - t1
            u = (xx * ca + yy * sa) / ln; v = -xx * sa + yy * ca; v = v + droop * ln * u * u; hw = sp * wid * (1 + .10 * r.normal())
            if bi:
                nl = max(5, int(ln / sp * bi)); sh = np.power(np.clip(1 - u, 0, 1), .75) * (.25 + .75 * sm(-.02, .14, u)); hw *= 1.35; q = u * nl + np.sign(v) * .25 - np.abs(v) / hw * .9; lob = np.abs(np.sin(np.pi * q)); e = hw * sh; d = e * (.22 + .78 * lob ** .6) - np.abs(v); vein = 1 - sm(.0, .16, np.abs(((q) % 1) - .5))
            else: e = hw * np.power(np.clip(1 - u ** 3, 0, 1), blunt) * (.55 + .45 * sm(0, .10, u)) * (1 + .10 * np.sin(u * ln / sp * 34)); d = e - np.abs(v); vein = 1 - sm(.0, .22, np.abs(((u * ln / sp * 5 - np.abs(v) / hw * .8) % 1) - .5))
            m = sm(-.5 * L.px, 1.0 * L.px, d) * (u > -.02) * (u < 1); mid = 1 - sm(.05, .16, np.abs(v) / hw); tone = np.clip(.38 + .5 * b[y0:y1, x0:x1] + .2 * g[y0:y1, x0:x1] + r.normal() * .13 + .22 * sm(.5, 1, u), 0, 1)
            c = lerp(col(*base), col(*light), tone[..., None]); c = c * (1 - .30 * (1 - sm(0, .55, np.abs(v) / hw)) * (1 - mid))[..., None]; c = lerp(c, col(*light) * 1.15, (mid * .5 + .13 * vein)[..., None]); tip = sm(.86, 1, u) * (r.random() < .35); c = lerp(c, col(120, 88, 42), (tip * .8)[..., None])
            M = m[..., None]; R = rgb[y0:y1, x0:x1]; R[:] = R * (1 - M) + c * M; hh = .55 * np.cos(np.clip(np.abs(v) / np.maximum(e, 1e-5), 0, 1) * 1.5) + .16 * vein - .25 * mid; Q = hg[y0:y1, x0:x1]; Q[:] = lerp(Q, hh + .5, m); A[y0:y1, x0:x1] = np.maximum(A[y0:y1, x0:x1], m)
    rw = .0052 * (1.15 - .95 * T); m = sm(-.5 * L.px, 1 * L.px, rw - np.abs(X)); c = col(*stem) * (1 + .3 * g)[..., None]; c = lerp(c, col(*base) * 1.35, sm(.35, .8, T)[..., None]); rgb = lerp(rgb, c, m[..., None]); hg = lerp(hg, 1.3 * np.sqrt(np.clip(1 - (X / rw) ** 2, 0, 1)) + .4, m); A = np.maximum(A, m)
    return finish(L, np.clip(rgb, 0, 1), A, ndi.gaussian_filter(hg, 1.0) * 2.2 * SS / 2, k / 2)

def strap(w, h, seed, base, light, lines=9, taper=.35, rib=0, brown=.3, full=False, bark=False):
    L = Leaf(w, h, seed); H, W = L.H, L.W; x = L.x; t = L.t; big = fbm(H, W, H / 8, seed, 3); g = fbm(H, W, 3 * SS, seed + 1, 2); fib = ndi.zoom(np.random.default_rng(seed).random((5, W // 3 + 2)), (H / 5, W / (W // 3 + 2)), order=1)[:H, :W] * 2 - 1
    e = np.ones_like(t) if full else .96 * np.power(np.clip(1 - t, 0, 1), taper) * (.75 + .25 * sm(0, .12, t)); a = np.ones_like(t) if full else sm(-.01, .05, (e - np.abs(x)))
    c = lerp(col(*base), col(*light), np.clip(.4 + .35 * big + .35 * fib + .12 * g, 0, 1)[..., None]); r = 1 - sm(.03, .10, np.abs(x))
    if rib: c = lerp(c, col(*light) * 1.2, (r * .6)[..., None])
    c = lerp(c, col(120, 90, 48) * (1 + .3 * g)[..., None], np.clip(sm(.84, 1., t + .1 * big) * brown * 1.6 + sm(.45, .8, big + .3 * fib) * brown, 0, .9)[..., None])
    hg = .5 * fib + .25 * g + (-1.2 * r if rib else 0) + (2.2 * fbm(H, W, 12 * SS, seed + 4, 3) if bark else 0) + (3 * np.sqrt(np.clip(1 - x * x, 0, 1)) if full else 0); return finish(L, np.clip(c, 0, 1), a, ndi.gaussian_filter(hg, 1), .5)

def photo(name, x0, x1, w, h, tint=(1, 1, 1), flip=True, y0=0, y1=1, rot=0, k=1.1, sat=1.):
    im = Image.open(SC + name).convert('RGBA'); iw, ih = im.size; im = im.crop((int(x0 * iw), int(y0 * ih), int(x1 * iw), int(y1 * ih)));
    if rot: im = im.rotate(rot, expand=True, resample=Image.BICUBIC)
    A = np.asarray(im.split()[3], float) / 255; lab, n = ndi.label(A > .4)
    if n > 1: sz = ndi.sum(A, lab, range(1, n + 1)); A = A * ndi.binary_dilation(lab == 1 + int(np.argmax(sz)), iterations=2)
    ys, xs = np.where(A > .3); bb = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1); rgb = np.asarray(im.convert('RGB'), float) / 255; idx = ndi.distance_transform_edt(A < .85, return_distances=False, return_indices=True); rgb = rgb[idx[0], idx[1]]
    rs = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).crop(bb).resize((w - 8, h - 8), Image.LANCZOS), float) / 255
    c = rs(rgb); a = rs(A); a = sm(.25, .75, a); lum = c.mean(-1); c = np.clip((lum[..., None] + (c - lum[..., None]) * sat) * np.array(tint), 0, 1); r = np.random.default_rng(1); c *= 1 + .05 * fbm(h - 8, w - 8, 3, 5, 2)[..., None]; hg = ndi.gaussian_filter(c.mean(-1), .8) * 9; pad = lambda q, m: np.pad(q, [(4, 4), (4, 4)] + [(0, 0)] * (q.ndim - 2), mode=m)
    n = normal(hg, -k); return pad(c, 'edge'), pad(n, 'edge'), pad(a, 'constant')

ov = lambda wd, p=.8, q=.9: (lambda t: wd * np.power(np.clip(t, 1e-4, 1), p) * np.power(np.clip(1 - t, 1e-4, 1), q) / (((p / (p + q)) ** p) * ((q / (p + q)) ** q)))
drip = lambda wd: (lambda t: np.maximum(ov(wd, .62, 1.0)(np.clip(t / .90, 0, 1)), .010 * (t < .995) * (t > .5) * (1 - t) * 9 * .6))      # rainforest leaves end in a drip tip
paddle = lambda wd: (lambda t: wd * np.power(np.clip((t - .0) / .22, 0, 1), .55) * np.where(t < .55, 1, np.sqrt(np.clip(1 - ((t - .55) / .45) ** 2.6, 0, 1))) * (.93 + .07 * np.sin(t * 3)))
def heart(t):   # arrow-heart: lobes behind the stalk point at t=.27
    return .325 * np.power(np.clip(t / .34, 0, 1), .5) * np.power(np.clip(1 - np.clip((t - .27) / .73, 0, 1) ** 1.9, 0, 1), 1.02) * (1 + .05 * np.sin(np.clip((t - .2) / .5, 0, 1) * np.pi))
def cleft(out, seedw=.055):   # cut the sinus between the lobes
    c, n, a = out; H, W = a.shape; y, x = np.mgrid[0:H, 0:W]; t = 1 - y / H; X = np.abs(x / W * 2 - 1) * W / H / 2; w = .105 * np.clip(1 - t / .25, 0, 1) ** .7 + .006; a = a * np.where(t < .25, sm(-.002, .003, X - w), 1); return c, n, a

JOBS = {
 'banana1': lambda: blade(260, 1084, 11, paddle(.108), nv=62, ang=.32, curve=.5, base=(58, 100, 30), light=(112, 152, 50), vein=(128, 158, 74), rib=.013, vw=.22, quilt=.30, net=5, spots=.25, brown=.5, wav=.004, tears=9),
 'banana2': lambda: blade(260, 1084, 23, paddle(.106), nv=58, ang=.30, curve=.5, base=(52, 90, 28), light=(118, 150, 48), vein=(130, 152, 74), rib=.013, vw=.22, quilt=.30, net=5, spots=.55, brown=.9, wav=.006, tears=34),
 'alocasia': lambda: cleft(blade(500, 700, 31, heart, nv=9, ang=.62, curve=.25, base=(34, 66, 26), light=(76, 112, 42), vein=(136, 164, 92), rib=.017, vw=.075, quilt=1.7, net=9, spots=.35, brown=.35, wav=.010, ymid=.27)),
 'monstera': lambda: cleft(blade(532, 656, 47, lambda t: heart(np.clip(t, 0, 1)) * 1.14, nv=11, ang=.42, curve=.42, base=(30, 62, 24), light=(70, 104, 40), vein=(118, 146, 74), rib=.018, vw=.075, quilt=1.5, net=9, spots=.3, brown=.25, wav=.006, ymid=.27, slits=1)),
 'fern': lambda: frond(280, 1120, 5, 52, lambda t: .96 * np.power(np.clip(1 - t, 0, 1), .62) * (.45 + .55 * sm(0, .28, t)), droop=-.10, wid=.44),
 'treefern': lambda: frond(396, 1032, 6, 34, lambda t: .97 * np.power(np.clip(1 - t, 0, 1), .70) * (.40 + .60 * sm(0, .30, t)), droop=-.08, bi=3.1, wid=.48, base=(44, 82, 30), light=(98, 140, 50), stem=(64, 44, 28)),
 'palmfrond': lambda: frond(396, 1032, 9, 40, lambda t: .97 * np.power(np.clip(1 - t * .995, 0, 1), .6) * (.55 + .45 * sm(0, .22, t)), droop=.22, wid=.30, base=(46, 80, 30), light=(104, 138, 54), stem=(104, 106, 58), blunt=.8),
 'glossy1': lambda: blade(212, 512, 61, drip(.185), nv=10, ang=.85, base=(30, 62, 24), light=(66, 104, 38), vein=(112, 142, 72), spots=.3, brown=.2),
 'glossy2': lambda: blade(234, 512, 62, drip(.205), nv=9, ang=.8, base=(38, 74, 26), light=(86, 126, 42), vein=(128, 156, 80), spots=.15, brown=.12, quilt=1.4),
 'glossy3': lambda: blade(184, 512, 63, ov(.150, .8, .95), nv=14, ang=.7, base=(34, 66, 26), light=(74, 108, 42), vein=(110, 138, 72), spots=.7, brown=.45),
 'young': lambda: blade(200, 480, 64, drip(.18), nv=9, ang=.9, base=(92, 116, 36), light=(142, 158, 60), vein=(176, 182, 104), spots=.0, brown=.05),
 'lance': lambda: blade(140, 640, 65, ov(.085, .7, 1.0), nv=18, ang=1.2, base=(44, 80, 30), light=(92, 126, 48), vein=(130, 154, 84), spots=.3, brown=.3, quilt=.7),
 'photo1': lambda: photo('island_tree_01-leaves.webp', 0, .335, 200, 440, (.80, .92, .8)),
 'photo2': lambda: photo('island_tree_01-leaves.webp', .333, .667, 200, 440, (.85, .95, .8)),
 'serrate': lambda: photo('shrub_01-leaves.webp', 0, .335, 260, 400, (.62, .78, .55)),
 'dry1': lambda: blade(194, 424, 71, ov(.185, .75, .85), nv=9, ang=.8, base=(92, 62, 38), light=(146, 106, 66), vein=(164, 128, 84), spots=.6, brown=.8, wav=.02, dry=True),
 'dry2': lambda: blade(176, 424, 72, drip(.17), nv=11, ang=.8, base=(64, 44, 30), light=(108, 78, 50), vein=(124, 94, 62), spots=.8, brown=.6, wav=.02, dry=True),
 'dry3': lambda: blade(194, 388, 73, ov(.20, .7, .75), nv=8, ang=.7, base=(134, 104, 48), light=(168, 140, 70), vein=(182, 156, 92), spots=1., brown=.9, wav=.02, dry=True),
 'grass': lambda: strap(56, 640, 81, (58, 92, 34), (116, 146, 62), rib=1),
 'strap': lambda: strap(88, 640, 82, (62, 92, 40), (124, 146, 66), taper=.42, rib=0, brown=.55),
 'leaflet': lambda: strap(72, 640, 83, (46, 80, 30), (98, 132, 52), taper=.5, rib=1, brown=.4),
 'stem': lambda: strap(48, 480, 84, (72, 88, 44), (116, 126, 66), full=True, brown=.15),
 'twig': lambda: strap(48, 480, 85, (62, 50, 38), (112, 96, 74), full=True, bark=True, brown=.1),
 'moss': lambda: strap(48, 320, 86, (58, 74, 22), (110, 124, 44), full=True, bark=True, brown=.0),
}
def pack(items):   # skyline packing, lowest fit, best of many orders
    r = np.random.default_rng(2); best = (9 ** 9, None)
    for k in range(400):
        sky = np.zeros(S // 4, int); out = {}
        for n, w, h in sorted(items, key=lambda q: -q[2] * (1 + (r.normal() * .12 if k else 0))):
            c = -(-w // 4); tops = np.lib.stride_tricks.sliding_window_view(sky, c).max(1); x = int(tops.argmin()); y = int(tops[x]); out[n] = (x * 4, y); sky[x:x + c] = y + h
        if sky.max() < best[0]: best = (sky.max(), out)
    print('atlas height used', best[0]); assert best[0] <= S; return best[1]
if __name__ == '__main__':
    cache = '/tmp/flora/leaf/'; os.makedirs(cache, exist_ok=True); only = sys.argv[1:]; tiles = {}
    for n, f in JOBS.items():
        p = cache + n + '.npz'
        if not os.path.exists(p) or n in only or 'all' in only: c, nn, a = f(); np.savez(p, c=c.astype(np.float32), n=nn.astype(np.float32), a=a.astype(np.float32)); print('painted', n)
        z = np.load(p); q = .955; tiles[n] = tuple(np.clip(ndi.zoom(z[k], (q, q) + (1,) * (z[k].ndim - 2), order=1), -1, 1) for k in 'cna')
    G = 6; pos = pack([(n, v[2].shape[1] + 2 * G, v[2].shape[0] + 2 * G) for n, v in tiles.items()]); C = np.zeros((S, S, 3)); N = np.zeros((S, S, 3)); N[..., 2] = 1; A = np.zeros((S, S)); rects = {}; own = np.zeros((S, S), int)
    for i, (n, (c, nn, a)) in enumerate(tiles.items()):
        x, y = pos[n]; h, w = a.shape; full = a.min() > .9; s = np.s_[y + G:y + G + h, x + G:x + G + w]; C[s] = c; N[s] = nn; A[s] = a; own[y:y + h + 2 * G, x:x + w + 2 * G] = i + 1
        ha = [float(np.abs((np.where(row > .4)[0] + .5) / w * 2 - 1).max()) if (row > .4).any() else 0. for row in a[::-1]]; k = 24; ha = np.array(ha); prof = [round(float(ha[int(j / k * (h - 1)) if j < k else h - 1:][:max(2, h // k)].max()) if j < k else float(ha[-3:].max()), 3) for j in range(k + 1)]
        rects[n] = {'r': [(x + G) / S, (y + G) / S, w / S, h / S], 'asp': w / h, 'p': prof}
    solid = A > .75; 
    for i in range(1, len(tiles) + 1):                                         # bleed inside each tile's own ground
        ys, xs = np.where(own == i); sl = np.s_[ys.min():ys.max() + 1, xs.min():xs.max() + 1]; ix = ndi.distance_transform_edt(~solid[sl], return_distances=False, return_indices=True); C[sl] = C[sl][ix[0], ix[1]]; N[sl] = N[sl][ix[0], ix[1]]
    C = np.where((own > 0)[..., None], C, col(56, 84, 34)); im = Image.fromarray((np.clip(C, 0, 1) * 255 + .5).astype(np.uint8)); os.makedirs(OUT, exist_ok=True)
    nm = Image.fromarray((np.clip(np.stack([N[..., 0] * .5 + .5, N[..., 1] * .5 + .5, A], -1), 0, 1) * 255 + .5).astype(np.uint8))
    for sfx, sz, q in (('', S, 84),):
        im.resize((sz, sz), Image.LANCZOS).save(OUT + f'leaf-c{sfx}.webp', quality=q, method=6); nm.resize((sz, sz), Image.LANCZOS).save(OUT + f'leaf-n{sfx}.jpg', quality=69, subsampling=0, optimize=True)
    json.dump(rects, open(OUT + '../../dev/flora/leaf-rects.json', 'w')); prev = np.where(A[..., None] > .5, C, col(150, 60, 150)); Image.fromarray((np.clip(prev, 0, 1) * 255).astype(np.uint8)).resize((1400, 1400), Image.LANCZOS).save('/tmp/flora/atlas.png'); nm.resize((1000, 1000)).save('/tmp/flora/atlasn.png'); os.system(f'ls -la {OUT}')
