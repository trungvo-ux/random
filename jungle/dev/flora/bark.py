# Bark sets (colour .webp, normal RG + height B .jpg), a ringed palm trunk and a hand-grown moss carpet. All tile.
import numpy as np, os
from PIL import Image
from scipy import ndimage as ndi
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/flora/'); SC = '/opt/jungle/src/scans/scans/'; E = '/opt/jungle/src/enviropack/package/asset/bark_brown_02_2k_jpg/bark_brown_02_'
ld = lambda p, s=None: np.asarray(Image.open(p).convert('RGB').resize(s, Image.LANCZOS) if s else Image.open(p).convert('RGB'), float) / 255
g = lambda a, s: ndi.gaussian_filter(a, s, mode='wrap')
def norm01(h): lo, hi = np.percentile(h, [2, 98]); return np.clip((h - lo) / (hi - lo), 0, 1)
def save(n, c, nr, h, q=84):
    Image.fromarray((np.clip(c, 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + n + '-c.webp', quality=q, method=6)
    Image.fromarray((np.clip(np.dstack([nr[..., 0], nr[..., 1], h]), 0, 1) * 255 + .5).astype(np.uint8)).save(OUT + n + '-n.jpg', quality=76, subsampling=0, optimize=True)
def from_h(h, k): gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2; gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2; n = np.dstack([-gx * k, gy * k, np.ones_like(h)]); return n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
def tnoise(h, w, cy, cx, seed, oct=4):
    r = np.random.default_rng(seed); o = np.zeros((h, w)); a = 1
    for i in range(oct): ny, nx = max(2, int(h / cy * 2 ** i)), max(2, int(w / cx * 2 ** i)); q = r.random((ny, nx)) * 2 - 1; yy, xx = np.mgrid[0:h, 0:w]; o += a * ndi.map_coordinates(q, [yy * ny / h, xx * nx / w], order=3, mode='grid-wrap'); a *= .5
    return o / 1.8
def flat(c, s, k): lum = c.mean(-1); lo = g(lum, s); return c * (1 - k + k * lo.mean() / np.maximum(lo, .03))[..., None]     # even out broad light and dark bands
# giant: furrowed
c = ld(E + 'diff_2k.jpg', (1024, 1024)); n = ld(E + 'nor_2k.jpg', (1024, 1024)); d = ld(E + 'disp_2k.jpg', (1024, 1024))[..., 0]; ao = ld(E + 'ao_2k.jpg', (1024, 1024))[..., 0]
h = norm01(d - .6 * g(d, 90)); save('bark-giant', flat(c, 110, .75) * (.45 + .55 * ao)[..., None] * [.98, .96, .92], n, h)
for name, src, tint, k in (('bark-mossy', 'jolcham_oak_bark_01', (1, 1, .95), .5), ('bark-pale', 'tree_bark_03', (.86, .86, .84), .5)):
    c = ld(SC + src + '-color.webp'); n = ld(SC + src + '-normal.webp'); L = c.mean(-1); h = norm01(L - g(L, 40)); save(name, flat(c, 70, k) * np.array(tint), n, g(h, .8))
# palm: leaf-scar rings
H, W = 1024, 512; yy, xx = np.mgrid[0:H, 0:W]; w1 = tnoise(H, W, 300, 260, 3) * 10; ph = ((yy + w1) / (H / 10)) % 1; ring = np.where(ph < .13, ph / .13, 1 - .75 * ((ph - .13) / .87) ** .6); fib = tnoise(H, W, 60, 5, 4, 3); pit = tnoise(H, W, 14, 9, 5, 3); crack = np.clip(tnoise(H, W, 120, 14, 6, 3) - .25, 0, 1)
h = norm01(ring * 1.2 + .25 * fib + .18 * pit - 1.6 * crack); c0 = ld(SC + 'palm_bark-color.webp'); c = flat(c0, 40, .8) * 1.35 * (.5 + .62 * h)[..., None] * (1 + .25 * tnoise(H, W, 200, 160, 8))[..., None]; lich = np.clip(tnoise(H, W, 50, 40, 9, 4) * 3 - .9, 0, 1) * .55; c = c * (1 - lich[..., None]) + np.array([.47, .50, .43]) * (.7 + .4 * h)[..., None] * lich[..., None]; save('bark-palm', c, from_h(g(h, .8), 9), h)
# moss: thousands of little feathery shoots
S = 1024; r = np.random.default_rng(4); z = np.full((S, S), -1.); C = np.zeros((S, S, 3)); base = tnoise(S, S, 200, 200, 11, 3); N = 15000
for i in range(N):
    x, y = r.random(2) * S; a = r.random() * 6.283; ln = 20 + r.random() * 34; hz = base[int(y), int(x)] * .9 + r.random() * .8 + i / N * .7; bend = r.normal() * .9; tone = r.random(); cc = np.array([.20, .26, .055]) * (1 - tone) + np.array([.42, .47, .13]) * tone; n = int(ln * 1.6)
    for s in np.linspace(0, 1, n):
        aa = a + bend * s; px = x + np.cos(aa) * ln * s; py = y + np.sin(aa) * ln * s; w = (1 - s) ** .6 * 5.5 * (1 if int(s * 13) % 2 else .35); m = max(1, int(w * 2))
        for q in np.linspace(-1, 1, m + 1):
            ix = int(px - np.sin(aa) * q * w) % S; iy = int(py + np.cos(aa) * q * w) % S; zz = hz + s * .75 - abs(q) * .25
            if zz > z[iy, ix]: z[iy, ix] = zz; C[iy, ix] = cc * (.45 + .65 * s) * (1.1 - .3 * abs(q))
bad = z < -.9; idx = ndi.distance_transform_edt(bad, return_distances=False, return_indices=True); z = z[idx[0], idx[1]]; C = C[idx[0], idx[1]]; h = norm01(g(z, .7)); C = C * (.35 + .75 * h)[..., None] * (1 + .25 * base)[..., None]
im = lambda a: np.asarray(Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS), float) / 255
h5 = im(h); save('moss', im(C), from_h(h5, 3.2), h5)
W = Image.new('RGB', (2100, 520)); 
for i, f in enumerate(['bark-giant', 'bark-mossy', 'bark-pale', 'bark-palm', 'moss']): W.paste(Image.open(OUT + f + '-c.webp').crop((0, 0, 512, 512)).resize((210, 210) if 0 else (400, 512)), (i * 420, 0))
W.save('/tmp/flora/bark.png'); os.system('ls -la ' + OUT)
