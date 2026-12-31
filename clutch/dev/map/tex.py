# Bakes the tileable material library for Saltgate: assets/map/t/<name>_c.webp (albedo, sRGB) and <name>_n.webp (R,G = normal xy, B = height/roughness key).
# Photo grain comes from CC0 packs (see CREDITS.md); masonry, planks, sand and weave are procedural. Run: /opt/jungle/bl/bin/python clutch/dev/map/tex.py [names]
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
S = 1024; ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); OUT = ROOT + '/assets/map/t/'; os.makedirs(OUT, exist_ok=True)
A = '/opt/jungle/src/aframe-enviropacks/package/asset/'; B = '/opt/jungle/src/threenative-procedural-environment/package/scans/'
P = {'sandstone': A+'sandstone_cracks_2k_jpg/sandstone_cracks_diff_2k.jpg', 'sandstoneN': A+'sandstone_cracks_2k_jpg/sandstone_cracks_nor_2k.jpg', 'ground': A+'forrest_ground_03_2k_jpg/forrest_ground_03_diff_2k.jpg', 'groundN': A+'forrest_ground_03_2k_jpg/forrest_ground_03_nor_2k.jpg',
     'rock': A+'rock_05_2k_jpg/rock_05_diff_2k.jpg', 'rockN': A+'rock_05_2k_jpg/rock_05_nor_2k.jpg', 'planks': A+'brown_planks_04_2k_jpg/brown_planks_04_diff_2k.jpg', 'wood': A+'Wood027_2K-JPG/Wood027_2K_Color.jpg', 'floorw': A+'WoodFloor041_2K-JPG/WoodFloor041_2K_Color.jpg', 'fabric': A+'Fabric026_2K-JPG/Fabric026_2K_Color.jpg', 'fabricN': A+'Fabric026_2K-JPG/Fabric026_2K_Normal.jpg',
     'soil': B+'toybox_soil-detail.webp', 'slab': B+'toybox_slab-detail.webp', 'flag': B+'toybox_flagstone-detail.webp', 'rough': B+'rough_wood-color.webp', 'boulder': B+'rock_boulder_dry-detail.webp'}
def img(k, s=S): return np.asarray(Image.open(P[k]).convert('RGB').resize((s, s), Image.LANCZOS), np.float32) / 255
def lum(a): return a @ np.array([.3, .59, .11], np.float32)
def blur(a, r): return nd.gaussian_filter(a, r, mode='wrap')
def hp(k, r=60, s=S): l = lum(img(k, s)); d = l / (blur(l, r) + 1e-4); d = d - d.mean(); return np.clip(d, -2.6 * d.std(), 3 * d.std())            # photo detail with its large shapes removed
_fx = np.fft.fftfreq(S)[:, None] * S; _fy = np.fft.rfftfreq(S)[None] * S
def fbm(seed, lo=2, hi=400, beta=1.8, ax=1, ay=1):                                                       # periodic noise, mean 0, sd 1; ax < 1 stretches along x, ay < 1 along y
    n = np.fft.rfft2(np.random.default_rng(seed).standard_normal((S, S))); k = np.sqrt((_fy / ax) ** 2 + (_fx / ay) ** 2) + 1e-6
    f = np.where((k >= lo) & (k <= hi), k ** (-beta / 2 - .5), 0); r = np.fft.irfft2(n * f, (S, S)); return ((r - r.mean()) / r.std()).astype(np.float32)
def sm(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): t = t[..., None] if np.ndim(a) == 3 or np.ndim(b) == 1 or np.ndim(b) == 3 else t; return a * (1 - t) + b * t
def col(*c): return np.array(c, np.float32)
Y, X = np.mgrid[0:S, 0:S].astype(np.float32) / S
def warp(x, amt, seed, lo=3, hi=60): return (x + amt * fbm(seed, lo, hi, 2)) 
def worley(n, seed, jitter=None, wx=None, wy=None):
    r = np.random.default_rng(seed); p = r.random((n, 2)) if jitter is None else jitter; t = np.concatenate([p + [i, j] for i in (-1, 0, 1) for j in (-1, 0, 1)]); q = np.stack([(X if wx is None else wx).ravel(), (Y if wy is None else wy).ravel()], 1)
    d, i = cKDTree(t).query(q, 2, workers=2); return d[:, 0].reshape(S, S), d[:, 1].reshape(S, S), (i[:, 0] % len(p)).reshape(S, S)
def bricks(rows, cols, seed, gap, wob=.0025, vary=.25, round_=.35):
    """Running bond with uneven widths. -> profile 0 (joint) .. 1 (face), id, distance to the edge in tile units"""
    r = np.random.default_rng(seed); wx = X + wob * fbm(seed + 1, 3, 90, 2); wy = Y + wob * fbm(seed + 2, 3, 90, 2); ry = (wy * rows) % rows; row = np.floor(ry).astype(int) % rows; fy = ry - np.floor(ry)
    ident = np.zeros((S, S), int); ex = np.zeros((S, S), np.float32)
    for k in range(rows):
        w = 1 + vary * (r.random(cols) - .5) * 2; e = np.cumsum(w) / w.sum(); off = (k % 2) * .5 / cols + r.random() * .2 / cols; m = row == k; x = (wx[m] - off) % 1; i = np.searchsorted(e, x).clip(0, cols - 1); lo = np.concatenate([[0], e])[i]; hi = e[i]
        ident[m] = k * cols + i; ex[m] = np.minimum(x - lo, hi - x)
    d = np.minimum(ex, np.minimum(fy, 1 - fy) / rows); return sm(gap * .5, gap * .5 + gap * round_ * 3, d + gap * .25 * fbm(seed + 3, 8, 200, 1.6)), ident, d
def rid(ident, seed, n=4096): return np.random.default_rng(seed).random(n).astype(np.float32)[ident % n]
def save(name, c, h, metres, key=None, depth=1.0, extraN=None, q=(80, 80)):
    """h in metres of relief"""
    px = metres / S; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px) * depth; gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * px) * depth
    nx, ny = -gx, gy                                                                                      # +y is up in the picture (OpenGL)
    if extraN is not None: e = extraN; nx = nx + e[..., 0]; ny = ny + e[..., 1]
    z = 1 / np.sqrt(1 + nx * nx + ny * ny); n = np.stack([nx * z, ny * z], -1); k = key if key is not None else (h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1) + 1e-9)
    im = np.concatenate([n * .5 + .5, np.clip(k, 0, 1)[..., None]], -1)
    Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + name + '_c.webp', quality=q[0], method=6); Image.fromarray((im * 255 + .5).astype(np.uint8)).save(OUT + name + '_n.webp', quality=q[1], method=6)
    print(name, os.path.getsize(OUT + name + '_c.webp') // 1024, os.path.getsize(OUT + name + '_n.webp') // 1024, 'kB  mean', (c.mean((0, 1)) * 255).astype(int), flush=True)
def pn(k, s=1.0): a = img(k) * 2 - 1; g = a[..., :2] * s; return g - g.mean((0, 1))
def cloud(c, f, amt): return c * (1 + amt * f)[..., None]

def plaster():   # lime render, trowelled, hairline cracks. Near white so vertex colour tints it.
    s = img('sandstone'); d = hp('sandstone', 40); tr = fbm(11, 3, 30, 2.2, 1, 2.2); f = fbm(12, 30, 500, 1.2); a, b, _ = worley(26, 5, wx=X + .02 * fbm(1, 3, 60, 2), wy=Y + .02 * fbm(2, 3, 60, 2)); cr = 1 - sm(0, .0035, b - a); cr = cr * sm(.2, 1.2, fbm(13, 2, 8))
    c = np.ones((S, S, 3), np.float32) * col(.86, .835, .79); c = cloud(c, tr, .025); c = cloud(c, d, .55); c = mix(c, col(.80, .74, .65), .35 * sm(.3, 1.8, fbm(14, 3, 40))); c = c * (1 - .45 * cr)[..., None]; pits = sm(1.9, 2.6, fbm(15, 60, 300, .6)); c = c * (1 - .22 * pits)[..., None]
    h = .0010 * tr + .0006 * f + .006 * blur(d, 1) - .002 * cr - .0012 * pits; save('plaster', c, h, 2.5, .5 + .2 * tr / 2 + d, extraN=pn('sandstoneN', .35))
def mudbrick():
    m, i, dd = bricks(16, 5, 21, .0055, .0028, .22, .7); r = rid(i, 1); s = img('sandstone'); d = hp('sandstone', 30); g = hp('ground', 20); straw = sm(1.6, 2.3, fbm(22, 40, 300, .8, .35, 2.4)) + sm(1.7, 2.4, fbm(23, 40, 300, .8, 2.4, .35))
    c = mix(np.ones((S, S, 3), np.float32) * col(.60, .455, .315), col(.70, .56, .41), r); c = cloud(c, d, .8); c = cloud(c, g, .35); c = mix(c, col(.80, .69, .5), .4 * np.clip(straw, 0, 1)); jt = col(.565, .45, .325) * (1 + .5 * g)[..., None]; c = mix(jt, c, m); c = c * (.74 + .26 * sm(0, .5, m))[..., None]
    h = .020 * m * (.72 + .5 * r) + .003 * fbm(24, 6, 200, 1.6) * m + .008 * blur(d, 1); save('mudbrick', c, h, 2.0, .15 + .75 * m * (.7 + .3 * r), extraN=pn('sandstoneN', .5))
def ashlar():    # dressed sandstone blocks
    m, i, dd = bricks(8, 4, 31, .0028, .0010, .3, .7); r = rid(i, 2); r2 = rid(i, 3); d = hp('sandstone', 60); k = hp('rock', 40); bed = fbm(32, 6, 300, 1.7, .2, 1)
    c = mix(np.ones((S, S, 3), np.float32) * col(.735, .60, .43), col(.82, .71, .54), r); c = mix(c, col(.70, .53, .37), .35 * (r2 > .75)); c = cloud(c, bed, .014); c = cloud(c, d, .6); c = cloud(c, k, .18); c = mix(col(.67, .55, .405) * (1 + .4 * d)[..., None], c, m); c = c * (.86 + .14 * sm(0, .6, m))[..., None]
    pit = sm(1.7, 2.4, fbm(33, 30, 200, .8)); c = c * (1 - .3 * pit * m)[..., None]; h = .009 * m * (.8 + .3 * r) + .0004 * bed + .007 * blur(d, 1) - .003 * pit; save('ashlar', c, h, 2.6, .1 + .7 * m + .1 * r, extraN=pn('rockN', .25))
def dirt():      # packed sandy earth, pebbles, a little straw
    g = img('ground'); d = hp('ground', 40); sd = hp('sandstone', 40); n = fbm(41, 2, 40, 2); c = np.ones((S, S, 3), np.float32) * col(.70, .565, .405); c = mix(c, col(.78, .65, .485), sm(-1, 1.5, n)); c = cloud(c, d, .75); c = cloud(c, sd, .45)
    h = .006 * n + .007 * blur(d, .8) + .01 * blur(sd, 1.5); rr = np.random.default_rng(4)
    for cnt, rad, seed in ((420, .0062, 42), (1800, .0032, 43)):
        a, b, i = worley(cnt, seed, wx=X + .0012 * fbm(seed, 30, 200, 1.5), wy=Y + .0012 * fbm(seed + 9, 30, 200, 1.5)); on = rid(i, seed) > .45; R = rad * (.45 + .75 * rid(i, seed + 1)); t = np.clip(1 - (a / R) ** 2, 0, 1) * on; w = sm(0, .25, t); shade = .78 + .45 * rid(i, seed + 2)
        c = mix(c, (col(.74, .63, .5) * shade[..., None] * (1 + .4 * d)[..., None]), w * .9); h = h + np.sqrt(t) * R * 3.2 * .55; c = c * (1 - .3 * sm(1.35, 1., a / R) * (1 - w) * on)[..., None]
    save('dirt', c, h, 3.2, .45 + .12 * n + 25 * (h - blur(h, 12)), extraN=pn('groundN', .45))
def sand():      # wind-blown, faint ripples
    w = Y * 22 + .32 * fbm(51, 2, 14, 2.2) + .05 * fbm(52, 10, 60); rp = np.sin(w * 2 * np.pi); rp = np.where(rp > 0, rp ** 1.4 * 1, rp * .8) if False else rp; env = sm(-1.2, 1.2, fbm(53, 2, 7)); g = np.random.default_rng(5).standard_normal((S, S)).astype(np.float32); g = blur(g, .7); g /= g.std(); n = fbm(54, 2, 30, 2)
    c = np.ones((S, S, 3), np.float32) * col(.835, .70, .525); c = cloud(c, g, .035); c = cloud(c, n, .02); c = cloud(c, rp * env, .02); c = mix(c, col(.55, .43, .32), .5 * sm(2.2, 3.2, fbm(55, 100, 500, .3))); h = .0032 * rp * env + .003 * n + .00035 * g; save('sand', c, h, 1.8, .5 + .25 * rp * env + .1 * n)
def flag():      # worn paving slabs
    m, i, dd = bricks(6, 4, 61, .0042, .0022, .45, .8); r = rid(i, 5); r2 = rid(i, 6); d = hp('slab', 50); k = hp('rock', 50); s = hp('sandstone', 30); n = fbm(62, 3, 60, 2)
    c = mix(np.ones((S, S, 3), np.float32) * col(.665, .575, .455), col(.76, .68, .555), r); c = mix(c, col(.62, .52, .42), .5 * (r2 > .7)); c = cloud(c, d, .3); c = cloud(c, k, .25); c = cloud(c, s, .4); c = mix(col(.66, .535, .385) * (1 + .5 * s)[..., None], c, m); c = c * (.80 + .20 * sm(0, .5, m))[..., None]
    chip = sm(1.5, 2.2, fbm(63, 10, 120, 1.2)) * m; h = .011 * m * (.75 + .4 * r) + .0018 * n * m + .002 * d + .006 * blur(s, 1) - .003 * chip; save('flag', c, h, 3.0, .05 + .75 * m * (.75 + .3 * r) + .3 * d, extraN=pn('rockN', .22))
def boards(n, seed):
    r = np.random.default_rng(seed); w = 1 + .35 * (r.random(n) - .5); e = np.concatenate([[0], np.cumsum(w) / w.sum()]); wx = (X + .0006 * fbm(seed, 2, 20, 2, 1, .1)) % 1; i = np.searchsorted(e[1:], wx).clip(0, n - 1); lo = e[i]; hi = e[i + 1]; return i, (wx - lo) / (hi - lo), np.minimum(wx - lo, hi - wx)
def grain(i, u, seed):
    o = np.random.default_rng(seed).random((64, 2)); g = lum(img('rough')).T; g = g / blur(g, 25) - 1; g2 = lum(img('planks')); g2 = nd.zoom(g2[int(.22 * S):int(.36 * S)].T, (1, S / (int(.36 * S) - int(.22 * S))), order=1)[:, :S]; g2 = g2 / blur(g2, 25) - 1
    y = ((Y + o[i, 0]) * S).astype(int) % S; x = ((u * .16 + o[i, 1]) * S).astype(int) % S; return g[y, x], g2[y, ((u * .9 + .05) * (S - 1)).astype(int).clip(0, S - 1)]
def timber():    # grey-brown weathered boards running up the picture
    i, u, e = boards(9, 71); r = rid(i, 7); g, g2 = grain(i, u, 72); st = fbm(73, 4, 400, 1.3, 1, .04); gap = sm(.0008, .0035, e); c = mix(np.ones((S, S, 3), np.float32) * col(.50, .395, .285), col(.64, .535, .42), r); c = mix(c, col(.66, .60, .53), .45 * sm(-.6, 1.6, fbm(74, 2, 20, 2, 1, .3)))
    c = cloud(c, st, .10); c = cloud(c, g, .9); c = cloud(c, g2, .5); ck = sm(1.7, 2.3, fbm(75, 8, 300, 1, 1, .035)); c = c * (1 - .55 * ck)[..., None] * (.22 + .78 * gap)[..., None]
    nail = np.zeros((S, S), np.float32)
    for y0 in (.08, .58):
        for q in (.22, .78): nail = np.maximum(nail, sm(.0042, .003, np.hypot((u - q) / 9, Y - y0)))
    c = mix(c, col(.2, .13, .09), nail * .9); h = .006 * gap * (.75 + .4 * r) + .0007 * st + .004 * blur(g, .7) - .003 * ck + .0015 * nail; save('timber', c, h, 1.6, .55 + .8 * g + .1 * st)
def paintwood(): # chalky old paint on the same boards, white so it can be tinted
    i, u, e = boards(9, 71); r = rid(i, 7); g, g2 = grain(i, u, 72); st = fbm(73, 4, 400, 1.3, 1, .04); gap = sm(.0008, .0035, e); c = np.ones((S, S, 3), np.float32) * col(.82, .82, .80); c = cloud(c, st, .035); c = cloud(c, g, .28); c = c * (.92 + .12 * r)[..., None]; ck = sm(1.7, 2.3, fbm(75, 8, 300, 1, 1, .035)); c = c * (1 - .35 * ck)[..., None] * (.3 + .7 * gap)[..., None]
    h = .006 * gap * (.75 + .4 * r) + .0004 * st + .0015 * blur(g, .7) - .003 * ck; save('paintwood', c, h, 1.6, .45 + .5 * g)
def corr(): return np.cos(X * 26 * 2 * np.pi)
def sheet():     # galvanised corrugated iron, chalky zinc, white so it can be tinted
    k = corr(); n = fbm(81, 2, 200, 1.6); st = fbm(82, 3, 300, 1.4, 1, .08); c = np.ones((S, S, 3), np.float32) * col(.66, .665, .66); c = cloud(c, n, .05); c = cloud(c, st, .05); c = c * (.9 + .1 * k)[..., None]; dent = fbm(83, 2, 9, 2); sc = np.abs(Y - .5) < .0025; c = c * (1 - .35 * sc)[..., None]
    sx = np.abs(((X * 26 / 4) % 1) - .5) * 4 / 26; b = sm(.006, .0045, np.hypot(sx, Y - .47)); c = mix(c, col(.42, .33, .26), b); h = .0088 * k + .0025 * dent + .0025 * b; save('sheet', c, h, 2.0, .5 + .13 * n + .1 * st)
def rust():      # rusted iron. Flat; the sheet layer keeps its own corrugation when rust lies over it
    n = fbm(91, 3, 300, 1.5); f = fbm(92, 40, 500, .9); st = fbm(93, 3, 200, 1.4, 1, .12); c = mix(np.ones((S, S, 3), np.float32) * col(.36, .195, .115), col(.56, .32, .175), sm(-1, 1.4, n)); c = mix(c, col(.24, .15, .11), .7 * sm(.4, 1.8, st)); c = cloud(c, f, .10); c = cloud(c, hp('rock', 30), .6); save('rust', c, .0012 * n + .0006 * f, 1.5, .6 + .15 * f)
def steel():     # painted metal, white
    n = fbm(101, 2, 60, 2); f = fbm(102, 100, 500, .4); sc = sm(2.1, 2.8, fbm(103, 20, 400, .8, 2.5, .2)); c = np.ones((S, S, 3), np.float32) * col(.80, .80, .79); c = cloud(c, n, .035); c = cloud(c, f, .012); c = c * (1 - .18 * sc)[..., None]; save('steel', c, .0009 * n + .00012 * f - .0002 * sc, 1.5, .5 + .15 * n)
def weave(n, seed, wob): 
    wx = X + wob * fbm(seed, 3, 60, 1.8); wy = Y + wob * fbm(seed + 1, 3, 60, 1.8); a = wx * n; b = wy * n; odd = (np.floor(a) + np.floor(b)) % 2; pa = np.sin((a % 1) * np.pi); pb = np.sin((b % 1) * np.pi); return np.where(odd > 0, pa * (.55 + .45 * pb), pb * (.55 + .45 * pa)), np.where(odd > 0, np.floor(a), np.floor(b) + 5000).astype(int)
def cloth():     # sun-faded canvas, white
    w, t = weave(170, 111, .0006); n = fbm(113, 2, 20, 2.2); st = fbm(114, 2, 60, 1.8, 1, .15); c = np.ones((S, S, 3), np.float32) * col(.84, .82, .78); c = cloud(c, n, .045); c = cloud(c, st, .035); c = c * (.80 + .22 * w)[..., None] * (.95 + .08 * rid(t, 1, 8192))[..., None]; stain = sm(1.2, 2.2, fbm(115, 2, 50, 1.8)); c = mix(c, col(.62, .5, .36), .35 * stain); save('cloth', c, .0004 * w + .006 * n, 1.2, .5 + .3 * w)
def burlap():
    w, t = weave(84, 121, .0016); n = fbm(123, 2, 30, 2); c = mix(np.ones((S, S, 3), np.float32) * col(.62, .505, .355), col(.75, .64, .475), rid(t, 2, 8192)); c = c * (.5 + .55 * w)[..., None]; c = cloud(c, n, .06); c = cloud(c, fbm(124, 100, 500, .5), .06); save('burlap', c, .0014 * w + .004 * n, .8, .2 + .7 * w)
def tile():      # small glazed star-and-cross tiles, crazed and worn
    n = 8; fx = (X * n) % 1 - .5; fy = (Y * n) % 1 - .5; ix = np.floor(X * n).astype(int); iy = np.floor(Y * n).astype(int); star = np.maximum(np.maximum(abs(fx), abs(fy)) - .36, (abs(fx) + abs(fy)) / np.sqrt(2) - .36); star = np.minimum(np.maximum(abs(fx), abs(fy)) - .345, (abs(fx) + abs(fy)) / np.sqrt(2) - .345); g = .016
    prof = sm(0, .03, abs(star) - g * .5); edge = np.minimum(.5 - abs(fx), .5 - abs(fy)); prof2 = np.where(star > 0, np.minimum(prof, sm(0, .03, edge - .004)), prof); r = rid(ix * 37 + iy * 91 + (star > 0) * 7, 3); inner = sm(.0, .02, -(np.maximum(abs(fx), abs(fy)) - .19)) * (star < 0)
    c = np.where((star < 0)[..., None], mix(np.ones((S, S, 3), np.float32) * col(.13, .32, .42), col(.17, .43, .49), r), mix(np.ones((S, S, 3), np.float32) * col(.80, .74, .62), col(.74, .66, .52), r)); c = mix(c, col(.77, .60, .33), inner.astype(np.float32) * .85); c = cloud(c, fbm(131, 3, 100, 1.6), .07); wear = sm(.75, 1.5, fbm(132, 5, 200, 1.4)); c = mix(c, col(.66, .52, .39), wear * .9); c = mix(col(.6, .52, .42), c, prof2)
    save('tile', c, .0022 * prof2 + .0004 * fbm(133, 3, 40) * prof2 - .0012 * wear, 1.6, np.where(wear > .5, .9, .25 + .1 * r))
def reed():      # split-cane matting
    n = 72; wx = X + .0012 * fbm(141, 3, 30, 2, 1, .2); a = wx * n; i = np.floor(a).astype(int) % n; p = np.sin((a % 1) * np.pi) ** .6; r = rid(i, 4); r2 = rid(i + 100, 4); st = fbm(142, 4, 300, 1.2, 1, .05); c = mix(np.ones((S, S, 3), np.float32) * col(.58, .45, .285), col(.77, .65, .455), r); node = sm(.008, .002, abs(((Y * 3 + r2) % 1) - .5)); c = cloud(c, st, .10); c = c * (.28 + .75 * p)[..., None] * (1 - .35 * node)[..., None]
    tie = sm(.010, .006, abs(((Y * 4) % 1) - .5) / 4); c = mix(c, col(.42, .33, .22) * (.6 + .5 * np.sin((X * n + Y * 90) * np.pi) ** 2)[..., None], tie); save('reed', c, .009 * p * (.7 + .4 * r) + .003 * tie, 1.4, .2 + .6 * p)
def noise():     # R: broad clouds, G: fine speckle, B: rain streaks (stretched along v)
    f = lambda a, k: np.clip(.5 + a * k, 0, 1); n = np.stack([f(fbm(201, 2, 200, 1.75), .19), f(fbm(202, 10, 400, 1.3), .17), f(fbm(203, 4, 300, 1.5, 1, .06), .19)], -1); Image.fromarray((n * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(OUT + 'noise.webp', quality=90, method=6); print('noise', os.path.getsize(OUT + 'noise.webp') // 1024)
ALL = [plaster, mudbrick, ashlar, dirt, sand, flag, timber, paintwood, sheet, rust, steel, cloth, burlap, tile, reed, noise]
if __name__ == '__main__':
    want = sys.argv[1:]
    for f in ALL:
        if not want or f.__name__ in want: f()
    names = [f.__name__ for f in ALL[:-1]]; W = Image.new('RGB', (5 * 384, 3 * 384 * 1))
    for k, n in enumerate(names): W.paste(Image.open(OUT + n + '_c.webp').resize((384, 384)), (k % 5 * 384, k // 5 * 384))
    W.save('/tmp/mats.png'); W = Image.new('RGB', (5 * 384, 3 * 384))
    for k, n in enumerate(names): W.paste(Image.open(OUT + n + '_n.webp').resize((384, 384)), (k % 5 * 384, k // 5 * 384))
    W.save('/tmp/matsn.png')
    M = ROOT + '/assets/m/map/t/'; os.makedirs(M, exist_ok=True)                                          # half-size copies for phones
    for n in names:
        for k in 'cn': Image.open(OUT + n + f'_{k}.webp').convert('RGB').resize((512, 512), Image.BOX).save(M + n + f'_{k}.webp', quality=82, method=6)
