# Decal atlas (4 x 4 cells of 256, alpha) and the ground mask. Colour comes from the vertices; the picture is a stencil: white with alpha, posters excepted.
import sys, os, json; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy import ndimage as nd
from tex import fbm, sm, OUT, S
C = 512; W = np.ones((4 * C, 4 * C, 4), np.float32); W[..., 3] = 0; n1 = fbm(301, 3, 200, 1.6)[:C, :C]; n2 = fbm(302, 20, 400, 1.0)[:C, :C]; n3 = fbm(303, 2, 60, 2)[:C, :C]; Y, X = np.mgrid[0:C, 0:C] / C - .5; Rr = np.hypot(X, Y); font = lambda z: ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', z)
def put(cx, cy, a, rgb=None):
    a = np.clip(a, 0, 1); a[:6] = a[-6:] = 0; a[:, :6] = a[:, -6:] = 0; W[cy * C:(cy + 1) * C, cx * C:(cx + 1) * C, 3] = a
    if rgb is not None: W[cy * C:(cy + 1) * C, cx * C:(cx + 1) * C, :3] = rgb
def stencil(draw): i = Image.new('L', (C, C), 0); draw(ImageDraw.Draw(i)); a = np.asarray(i.filter(ImageFilter.GaussianBlur(1.2)), np.float32) / 255; return a * (1 - .85 * sm(.9, 1.6, n1 + .35 * n2)) * (.88 + .1 * np.clip(n2, -1, 1))
def poly(p): return lambda d: d.polygon([(x * C, y * C) for x, y in p], fill=255)
def letterA(d): d.polygon([(.40 * C, .10 * C), (.60 * C, .10 * C), (.90 * C, .90 * C), (.70 * C, .90 * C), (.50 * C, .33 * C), (.30 * C, .90 * C), (.10 * C, .90 * C)], fill=255); d.rectangle((.30 * C, .58 * C, .70 * C, .71 * C), fill=255); [d.line(((x + .0) * C, .54 * C, (x + s) * C, .76 * C), fill=0, width=13) for x, s in ((.295, -.08), (.705, .08))]; d.rectangle((.488 * C, .05 * C, .512 * C, .36 * C), fill=0)
def letterB(d): d.rounded_rectangle((.16 * C, .10 * C, .82 * C, .52 * C), 100, fill=255); d.rounded_rectangle((.16 * C, .47 * C, .88 * C, .90 * C), 105, fill=255); d.rectangle((.16 * C, .10 * C, .42 * C, .90 * C), fill=255); d.rounded_rectangle((.38 * C, .235 * C, .64 * C, .39 * C), 36, fill=0); d.rounded_rectangle((.38 * C, .60 * C, .69 * C, .765 * C), 40, fill=0); d.rectangle((.365 * C, .05 * C, .39 * C, .95 * C), fill=0)
AR = [(.08, .5), (.46, .14), (.46, .37), (.92, .37), (.92, .63), (.46, .63), (.46, .86)]
put(0, 0, stencil(letterA)); put(1, 0, stencil(letterB)); put(2, 0, stencil(poly(AR))); put(3, 0, stencil(poly([(1 - x, y) for x, y in AR]))); put(0, 1, stencil(poly([(y, x) for x, y in AR])))
ang = np.arctan2(Y, X); edge = .36 + .05 * n3; put(1, 1, sm(.09, -.06, Rr - edge + .045 * n1 + .03 * n2) * (.8 + .2 * np.clip(n2 * .5 + .5, 0, 1)), np.clip(.93 + .05 * n2 + .03 * n1, 0, 1)[..., None] * np.array([1, .985, .96]))
def poster(seed, bg, ink, words):
    i = Image.new('RGB', (C, C), bg); d = ImageDraw.Draw(i); d.rectangle((20, 20, C - 20, C - 20), outline=ink, width=7); r = np.random.default_rng(seed)
    if seed == 1: d.pieslice((C * .2, C * .14, C * .8, C * .74), 180, 360, fill=ink); [d.polygon([(C / 2, C * .44), (C / 2 + 260 * np.cos(a), C * .44 - 260 * np.sin(a)), (C / 2 + 260 * np.cos(a + .09), C * .44 - 260 * np.sin(a + .09))], fill=bg) for a in np.linspace(.2, 2.85, 8)]; d.rectangle((40, C * .47, C - 40, C * .5), fill=ink)
    else: [d.polygon([(60 + k * 90, C * .56), (150 + k * 90, C * .56), (105 + k * 90, C * (.22 + .1 * (k % 2)))], fill=ink) for k in range(4)]; d.ellipse((330, 60, 410, 140), fill=ink); d.rectangle((40, C * .57, C - 40, C * .6), fill=ink)
    for k, t in enumerate(words): f = font([74, 38, 30][k]); w = d.textlength(t, font=f); d.text((C / 2 - w / 2, C * (.62 + [0, .17, .26][k])), t, fill=ink, font=f)
    a = np.asarray(i, np.float32) / 255 * (1 + .05 * n1 + .04 * n2)[..., None]; crease = (np.abs((X * 4) % 1 - .5) < .012) | (np.abs((Y * 3) % 1 - .5) < .01); a = a * (1 - .16 * crease)[..., None]; tear = sm(.05, .0, np.maximum(np.abs(X), np.abs(Y)) - .455 + .05 * np.clip(n3 + .4 * n1, -.5, 2)) * (1 - sm(1.25, 1.35, n3 + .3 * n1)); return tear, np.clip(a, 0, 1)
put(2, 1, *poster(1, (214, 190, 140), (150, 52, 34), ['SALT', 'FROM THE HIGH PANS', 'finest white  -  by the sack'])); put(3, 1, *poster(2, (196, 200, 184), (38, 74, 92), ['CARAVAN', 'EVERY SEVENTH DAY', 'from the south yard'])) 
r = np.random.default_rng(5); i = Image.new('L', (C, C), 0); d = ImageDraw.Draw(i)
def crack(x, y, a, l, w):
    while l > 0 and w > .6:
        nx, ny = x + 9 * np.cos(a), y + 9 * np.sin(a); d.line((x, y, nx, ny), fill=255, width=int(round(w))); x, y = nx, ny; a += r.normal() * .42; l -= 9; w *= .985
        if r.random() < .07: crack(x, y, a + r.choice([-1, 1]) * (.6 + .5 * r.random()), l * .5, w * .7)
crack(60, 470, -1.0, 560, 4.2); crack(250, 250, .2, 200, 2.6); put(0, 2, np.asarray(i.filter(ImageFilter.GaussianBlur(.9)), np.float32) / 255 * 1.0)
st = nd.gaussian_filter1d(np.random.default_rng(8).standard_normal(C), 9); st = st / st.std(); st2 = nd.gaussian_filter1d(np.random.default_rng(9).standard_normal(C), 2.5); st2 /= st2.std(); le = .35 + .28 * st[None]; put(1, 2, sm(.5, .2, np.abs(X)) * sm(le, le - .55, Y) * np.clip(.45 + .3 * st[None] + .16 * st2[None] + .12 * n1, 0, 1) * sm(-.5, -.47, Y))
put(2, 2, sm(.46, .05, np.hypot(X * 1.1, Y * .8 + .06) + .06 * n3) * (.6 + .16 * n1)); put(3, 2, sm(.38, .22, Rr + .06 * n3 + .02 * n1) * (.75 + .12 * n1))
for k, (t, z) in enumerate((('SALT 50', 104), ('KEEP DRY', 88), ('No 7', 190))): 
    def f(d, t=t, z=z): w = d.textlength(t, font=font(z)); d.text((C / 2 - w / 2, C / 2 - z * .6), t, fill=255, font=font(z)); [d.rectangle((q, 0, q + 5, C), fill=0) for q in range(37, C, 74)]
    put(k, 3, stencil(f))
put(3, 3, sm(.06, .02, np.abs(np.abs(X) - .3) - .05) * .5)
Image.fromarray((np.clip(W, 0, 1) * 255).astype(np.uint8), 'RGBA').resize((1024, 1024), Image.LANCZOS).save(OUT + 'decal.webp', quality=82, alpha_quality=80, method=6, exact=True); print('decal', os.path.getsize(OUT + 'decal.webp') // 1024, 'kB')
# ---------- ground mask over the plan: R sand, G wheel and foot tracks, B dark (oil, damp) ----------
L = json.load(open('/opt/jungle/work/map/layout.json')); b = L['bounds']; x0, x1, z0, z1 = b['min'][0], b['max'][0], b['min'][2], b['max'][2]; PX = 14; w, h = int((x1 - x0) * PX), int((z1 - z0) * PX); solid = np.zeros((h, w), bool); roof = np.zeros((h, w), bool)
R_ = lambda q: (slice(max(0, int((q['min'][2] - z0) * PX)), int((q['max'][2] - z0) * PX)), slice(max(0, int((q['min'][0] - x0) * PX)), int((q['max'][0] - x0) * PX)))
for q in L['boxes']:
    if q['tag'] in ('wall', 'crate', 'cover', 'prop') and q['max'][1] - q['min'][1] > .6 and q['min'][1] < 2: solid[R_(q)] = True
    if q['tag'] == 'roof': roof[R_(q)] = True
f = lambda s, *a: nd.zoom(fbm(s, *a), (h / S, w / S), order=1)[:h, :w]; dist = nd.distance_transform_edt(~solid) / PX; a, c, e = f(311, 3, 120, 1.7), f(312, 2, 24, 2), f(313, 20, 400, 1.2)
sand = .62 * np.exp(-dist / .42) + .34 * np.exp(-dist / 1.3) + .17 * a + .12 * c + .22; path = np.zeros((h, w), np.float32); im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im); Z = {}
for z in L['zones']: Z.setdefault(z['name'], ((z['min'][0] + z['max'][0]) / 2, (z['min'][2] + z['max'][2]) / 2))
for side in L['routes'].values():
    for g in side.values():
        for rt in g:
            p = [Z[n] for n in rt if n in Z]; d.line([((x - x0) * PX, (z - z0) * PX) for x, z in p], fill=255, width=int(1.7 * PX), joint='curve')
path = nd.gaussian_filter(np.asarray(im, np.float32) / 255, 9); sand -= .30 * path; sand -= .20 * nd.gaussian_filter(roof.astype(np.float32), 5)
def track(pts, wob=.12):
    t = np.linspace(0, 1, 400); pts = np.array(pts, float); k = np.linspace(0, 1, len(pts)); x, z = np.interp(t, k, pts[:, 0]), np.interp(t, k, pts[:, 1]); x, z = nd.gaussian_filter1d(x, 26, mode='nearest'), nd.gaussian_filter1d(z, 26, mode='nearest'); dx, dz = np.gradient(x), np.gradient(z); l = np.hypot(dx, dz) + 1e-9; return [(x + s * .78 * dz / l + wob * np.sin(t * 17) * .5, z - s * .78 * dx / l) for s in (-1, 1)]
im = Image.new('L', (w, h), 0); d = ImageDraw.Draw(im)
for tr in ([(0, 25), (6, 30), (9.5, 27.5), (14, 25.4), (19, 26.2)], [(0, 25), (-6, 26), (-9.5, 25), (-16, 26.4), (-24, 24), (-29, 28)], [(30.6, 20), (30.4, 8), (30.2, -4), (31.4, -14)], [(-12.4, -15), (-12.8, -9), (-12.4, -5)], [(-13, -29), (-13.4, -22), (-12, -18.6)]):
    for x, z in track(tr): d.line([((p - x0) * PX, (q - z0) * PX) for p, q in zip(x, z)], fill=255, width=3)
tr = nd.gaussian_filter(np.asarray(im, np.float32) / 255, 1.3) * np.clip(.75 + .35 * a, 0, 1); dark = .5 * sm(1.3, 2.2, c + .3 * a) + .25 * np.exp(-dist / .25)
Image.fromarray((np.clip(np.stack([sand, tr, dark], -1), 0, 1) * 255).astype(np.uint8)).save(OUT + 'mask.webp', quality=80, method=6); print('mask', w, h, os.path.getsize(OUT + 'mask.webp') // 1024, 'kB'); json.dump([x0, z0, x1 - x0, z1 - z0], open('/opt/jungle/work/map/mask.json', 'w'))
