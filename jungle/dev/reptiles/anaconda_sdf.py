"""Green anaconda, 6 m. The head and a short collar of neck are a distance field; the body is a lofted tube the page builds from the tables here.
Snake space: +Z forward, s = -z runs down the body from the neck joint (z = 0), y = 0 is the body axis."""
from nb import *
from scipy.interpolate import PchipInterpolator as P
LEN = 5.85; COLS = 56; BELLY = .19      # scale rows across the back; share of the girth that is belly plate
NT = 2400; S0, S1 = -.22, LEN
_s = np.linspace(S0, S1, NT); R = P([-.25, 0, .1, .35, .8, 1.6, 2.6, 3.5, 4.3, 4.9, 5.2, 5.5, 5.75, 5.85], [.0405, .0405, .0415, .050, .070, .099, .116, .113, .094, .070, .053, .033, .014, .005])(_s)
# cross-section for unit radius: flat-bellied, a hint of a ridge along the spine
WX, HU, HL, NU, NL = 1.04, 1.02, .86, 1.94, 2.7
_a = np.linspace(0, np.pi, 4001); _n = np.where(np.cos(_a) > 0, NU, NL); _h = np.where(np.cos(_a) > 0, HU, HL); _r = (np.abs(np.sin(_a) / WX) ** _n + np.abs(np.cos(_a) / _h) ** _n) ** (-1 / _n); _x, _y = _r * np.sin(_a), _r * np.cos(_a); _L = np.r_[0, np.cumsum(np.hypot(np.diff(_x), np.diff(_y)))]; HALFG = _L[-1]    # half girth
NA = 721; ARCU = np.interp(np.linspace(0, np.pi, NA), _a, _L) / HALFG     # angle from the top -> 0 at the spine .. 1 at the belly mid-line
def section(n):   # points equally spaced along the girth, belly mid-line first, with normals
    u = np.linspace(-1, 1, n + 1); a = np.interp(np.abs(u), _L / HALFG, _a) * np.where(u < 0, -1, 1); x = np.interp(np.abs(a), _a, _x) * np.sign(a); y = np.interp(np.abs(a), _a, _y); return np.stack([x, y], 1)
ROW = 1.2 * 2 * HALFG * (1 - BELLY) / COLS             # length of one lattice repeat for unit radius
VT = np.cumsum(np.r_[0, (1 / (ROW * np.maximum(R, .012)))[1:] * np.diff(_s)]); VT -= np.interp(0, _s, VT)     # lattice coordinate along the body; continuous through the neck joint
ROWS = VT[-1]
@njit(**J)
def scale_h(p, q):
    """p in scale widths across, q in lattice repeats along (towards the tail). -> height 0..1, centre p, centre q, groove"""
    b = -1.; cp = 0.; cq = 0.; b2 = -1.
    for k in range(2):
        o = .5 * k; i0 = math.floor(p - o + .5); j0 = math.floor(q - o + .5)
        for dj in range(-1, 2):
            i = i0 + o; j = j0 + dj + o; x = (p - i) / .60; y = (q - j) / .66
            d = (abs(x) ** 1.55 + abs(y) ** 1.55) ** (1 / 1.55)
            if d < 1.:
                h = (.46 + .40 * y) * (1 - d ** 5) + .16 * (1 - d * d)
                if h > b: b2 = b; b = h; cp = i; cq = j
                elif h > b2: b2 = h
            for di in (-1, 1): 
                x2 = (p - i - di) / .60; d = (abs(x2) ** 1.55 + abs(y) ** 1.55) ** (1 / 1.55)
                if d < 1.:
                    h = (.46 + .40 * y) * (1 - d ** 5) + .16 * (1 - d * d)
                    if h > b: b2 = b; b = h; cp = i + di; cq = j
                    elif h > b2: b2 = h
    return max(b, 0.), cp, cq, ss(0., .10, b - max(b2, 0.))
@njit(**J)
def skin_h(u, v):
    """u: 0 spine .. 1 belly mid-line, on either side. -> relief in scale widths, centre u, centre v, groove, belly"""
    edge = 1 - BELLY; 
    if u < edge: h, p, q, g = scale_h(u / edge * COLS / 2, v); return h * .22, min(p * edge * 2 / COLS, edge), q, g, 0.
    q = v; j = math.floor(q); f = q - j; e = min((u - edge) / BELLY * COLS * BELLY * .5, 6.); h = (.10 + .30 * f) * ss(1., .86, f) * ss(0., .5, e) ; return h * .30, 1. - BELLY * .45, j + .5, ss(0., .10, 1 - f) * ss(0., .06, f) * ss(0., .5, e), 1.
# ---- pigment. One texel per scale is enough: the page paints whole scales, as on a real snake.
@njit(**J)
def blob(ds, da, rs, ra, k, sd): w = 1 + .055 * math.sin(3 * math.atan2(da / ra, ds / rs) + k * 40) + .045 * math.sin(5 * math.atan2(da / ra, ds / rs) + k * 91); return (abs(ds / rs) ** 2.3 + abs(da / ra) ** 2.3) ** (1 / 2.3) / w
@njit(**J)
def pigment(s, u, side, r):
    """s metres down the body, u as above, side -1/1 -> linear rgb"""
    a = u * r * HALFG; m = r * HALFG; g = clamp(r / .116, .30, 1.); n = fbm(s * 7., a * 9 * side, 3., 3); f = fbm(s * 60, a * 60 * side, 8., 2)
    # olive, darker on the back, going to straw yellow low on the flank and cream below
    t = ss(.42, .80, u + .03 * n); R_ = mix(.044, .115, t); G_ = mix(.045, .094, t); B_ = mix(.0155, .030, t); b = ss(.80, .86, u); R_ = mix(R_, .36, b); G_ = mix(G_, .30, b); B_ = mix(B_, .13, b)
    k = 1 + .22 * n + .22 * f; R_ *= k; G_ *= k; B_ *= k
    per = .165 * mix(.55, 1., g); q = s / .165; dark = 0.; halo = 0.; cen = 0.
    # back: big black ovals in two loose rows, some pairs merging across the spine
    for sd in (-1, 1):
        o = .25 * sd; i0 = math.floor(q - o + .5)
        for i in range(i0 - 1, i0 + 2):
            h = h3(i, 7 + sd, 1); c = (i + o + (h - .5) * .24) * .165; ac = (.21 + .05 * (h3(i, sd, 2) - .5)) * m; ac = ac if h3(i, 3 * sd, 8) > .14 else .05 * m
            d = blob(s - c, a * side - ac * sd, .058 * (.85 + .35 * h) * mix(.6, 1., g), .145 * m * (.85 + .3 * h3(i, sd, 4)), h, 1.); dark = max(dark, ss(1.08, .94, d)); halo = max(halo, ss(1.38, 1.08, d) * .5)
    # flanks: smaller black rings with ochre centres
    q2 = s / .118; i0 = math.floor(q2 + .5)
    for i in range(i0 - 1, i0 + 2):
        h = h3(i, 50 + int(side), 3); c = (i + (h - .5) * .35) * .118; ac = (.60 + .07 * (h3(i, 5 + int(side), 6) - .5)) * m; rs = .036 * (.7 + .55 * h) * mix(.6, 1., g); d = blob(s - c, a - ac, rs, .098 * m * (.8 + .4 * h), h, 1.)
        dark = max(dark, ss(1.10, .95, d)); cen = max(cen, ss(.66, .50, d) * ss(.15, .3, h + .1))
    R_ = mix(R_, .10 * k, halo * (1 - b)); G_ = mix(G_, .098 * k, halo * (1 - b)); B_ = mix(B_, .024 * k, halo * (1 - b)); dark *= 1 - b
    R_ = mix(R_, .0085, dark); G_ = mix(G_, .0085, dark); B_ = mix(B_, .0070, dark); R_ = mix(R_, .27 * k, cen); G_ = mix(G_, .165 * k, cen); B_ = mix(B_, .028 * k, cen)
    if u > .82: ch = ss(.05, .25, n3(s * 17, side * 3.1 + u * 2, 4.) - .06); R_ = mix(R_, .013, ch); G_ = mix(G_, .013, ch); B_ = mix(B_, .011, ch)
    return R_, G_, B_
# ---- head --------------------------------------------------------------------------------------------------
OPEN = math.radians(20.); CO, SO = math.cos(OPEN), math.sin(OPEN); HY, HZ = -.012, .016
ZT = np.linspace(-.12, .19, 1200)
def T(z, v): return P(z, v)(np.clip(ZT, z[0], z[-1]))
HW = T([-.12, -.03, 0, .022, .046, .072, .098, .122, .142, .158, .19], [.0421, .0422, .0445, .0510, .0535, .0490, .0405, .0325, .0265, .0222, .019])
HT = T([-.12, -.03, 0, .03, .06, .085, .11, .135, .158, .19], [.0413, .0410, .0385, .0365, .0350, .0322, .0275, .0212, .0150, .011])
HB = T([-.12, -.03, 0, .03, .06, .09, .12, .15, .19], [-.0348, -.0350, -.0365, -.0370, -.0350, -.0315, -.0275, -.0230, -.020])
MU = T([.0, .012, .026, .036, .05, .075, .10, .125, .15, .17, .19], [-.09, -.09, -.040, -.0165, -.0150, -.0128, -.0098, -.0086, -.0076, -.0060, -.0055])
ML = T([.0, .012, .026, .036, .05, .075, .10, .125, .15, .17, .19], [-.004, -.004, -.008, -.0145, -.0150, -.0128, -.0098, -.0086, -.0076, -.0060, -.0055])
EX, EY, EZ, ER = .0246, .0172, .1165, .0064
Za, Zb = -.12, .19
@njit(**J)
def sct(x, y, w, hu, hl, nu, nl):
    h, n = (hu, nu) if y > 0 else (hl, nl); g = (abs(x / w) ** n + abs(y / h) ** n) ** (1 / n); r = math.sqrt(x * x + y * y); return r * (1 - 1 / g) if g > .25 else -min(w, h) * .75
@njit(**J)
def tojaw(y, z): a = y - HY; b = z - HZ; return HY + a * CO + b * SO, HZ - a * SO + b * CO
@njit(**J)
def shell(x, y, z, k):
    w = tab(HW, z, Za, Zb) * k; t = tab(HT, z, Za, Zb); b = -tab(HB, z, Za, Zb); q = ss(.0, .05, z); f = sct(x, y, w, t, b, mix(NU, 2.25, q), mix(NL, 2.3, q))
    if z > .146: e = (z - .146) / .0245; hh = t if y > 0 else b; g = (abs(x / w) ** 2.2 + abs(y / hh) ** 2.2 + e ** 2.2) ** (1 / 2.2); r = math.sqrt(x * x + y * y + (z - .146) ** 2); f = r * (1 - 1 / g) if g > .3 else -.01
    return f
@njit(**J)
def macro(x, y, z):
    x = abs(x); f = shell(x, y, z, 1.); qy, qz = tojaw(y, z); m = tab(MU, z, Za, Zb); jw = 0.; mo = 0.
    if z < -.01: return f, 0., 0.
    u = f; u = smin(u, ell(x, y, z, .0245, .0165, .1155, .0100, .0098, .0150), .012); u = smin(u, cone(x, y, z, .0215, .0265, .104, .0032, .0232, .0232, .1275, .0030), .008)     # brow
    u = smin(u, ell(x, y, z, .034, .006, .050, .020, .022, .030), .014)                                       # temporal muscle
    u = smax(u, -ell(x, y, z, .0112, .0142, .1600, .0021, .0017, .0024), .0016); ex = x - EX; ey = y - EY; ez = z - EZ; u = smax(u, -(math.sqrt(ex * ex + ey * ey + ez * ez) - ER - .0002), .0008); uu = ex * .84 + ey * .50; v = -ex * .50 + ey * .84
    u = smax(u, -max(math.sqrt(ez * ez + v * v) - .0056, -uu), .0012)
    w = tab(HW, z, Za, Zb); inn = ss(w - .004, w - .012, x) * ss(.040, .056, z) * ss(.163, .150, z); cu = m + .009 * inn - y
    # the lower jaw is the same shell, a little narrower, swung open
    lo = shell(x, qy, qz, .965); w2 = tab(HW, qz, Za, Zb); in2 = ss(w2 - .0055, w2 - .0135, x) * ss(.040, .056, qz) * ss(.160, .147, qz); tong = .005 * gauss(x, .009) * ss(.13, .10, qz); cl = qy - (tab(ML, qz, Za, Zb) - (.0085 - tong) * in2)
    lip = .0
    U = smax(u, cu, .0030); L = smax(lo, cl, .0030); 
    if z < .012: U = u
    f = smin(U, L, .004 if z > .04 else .010); f = mix(shell(x, y, z, 1.), f, ss(-.008, .020, z)); jw = ss(-.002, .002, U - L); return f, jw, max(inn * ss(-.003, -.001, cu) * (1 - jw), in2 * ss(-.003, -.001, cl) * jw)
@njit(**J)
def uv(x, y, z): a = math.atan2(abs(x), y) / math.pi * (NA - 1); a = clamp(a, 0., NA - 1.001); i = int(a); f = a - i; return ARCU[i] * (1 - f) + ARCU[i + 1] * f, tab(VT, -z, S0, S1)
@njit(**J)
def relief(x, y, z, jw, mo, fine):
    """-> height (m), centre u, centre v, groove, labial, headness"""
    x = abs(x); qy, qz = (tojaw(y, z) if jw > .5 else (y, z)); u, v = uv(x, qy, qz); h, cu, cv, g, be = skin_h(u, v); w = .0405 * 2 * HALFG * (1 - BELLY) / COLS; h *= w; lab = 0.; hd = ss(.018, .045, qz)
    if hd > 0.:
        s = mix(265., 185., ss(.08, .14, qz)); e, i1, _ = vor3(x * s + 40, qy * s, qz * s * .9, .6, 61); ht = (1 - (1 - ss(0., .34, e)) ** 2) * .00055; gt = ss(0., .10, e)         # crown: small plates seen from above
        e2, i2, _ = vor2(qy * 230 + 9, qz * 200, .5, 71); hs = (1 - (1 - ss(0., .42, e2)) ** 2) * .00050; gs = ss(0., .13, e2); side = ss(.35, .62, u); ht = mix(ht, hs, side); gt = mix(gt, gs, side)
        ml = tab(MU if jw < .5 else ML, qz, Za, Zb) if qz > .036 else -.0155; dy = (qy - ml) if jw < .5 else (ml - qy); lh = .0088 if jw < .5 else .0072; lab = ss(lh + .0004, lh - .0004, dy) * ss(.030, .04, qz)       # lip plates
        lp = qz / .0088 + .25 * (1 if jw > .5 else 0); f = lp - math.floor(lp); ed = min(min(f, 1 - f) * .0088, abs(lh - dy)); ht = mix(ht, .0007 * ss(0., .0011, ed), lab); gt = mix(gt, ss(0., .0006, ed), lab)
        if jw > .5: 
            und = ss(.62, .80, u); lp = qz / .0062; r2 = x / .0056 + .5 * (math.floor(lp) % 2); f = lp - math.floor(lp); k = r2 - math.floor(r2); ed = min(min(f, 1 - f), min(k, 1 - k)); hu = .0005 * ss(0., .22, ed); und *= 1 - lab; ht = mix(ht, hu, und); gt = mix(gt, ss(0., .08, ed), und)
        h = mix(h, ht, hd); g = mix(g, gt, hd)
        d = math.sqrt((x - EX) ** 2 + (y - EY) ** 2 + (z - EZ) ** 2); rim = ss(.0125, .0088, d); h = mix(h, .0004 * ss(0., .3, abs(((math.atan2(y - EY, z - EZ) * 2.23) % 1.) - .5) * 2), rim)
    h *= 1 - mo; g = mix(g, 1., mo)
    if fine: h += .00005 * fbm(x * 1500, y * 1500, z * 1500, 2) + mo * .0002 * n3(x * 300, y * 300, z * 160)
    return h, cu, cv, g, lab, hd
@njit(**J)
def field(x, y, z):
    f, jw, mo = macro(x, y, z); return f if abs(f) > .006 else f - relief(x, y, z, jw, mo, False)[0]
@njit(parallel=True, fastmath=True, cache=True)
def grid(X, Y, Z):
    out = np.empty((len(X), len(Y), len(Z)), np.float32)
    for k in prange(len(Z)):
        for i in range(len(X)):
            for j in range(len(Y)): out[i, j, k] = field(X[i], Y[j], Z[k])
    return out
@njit(parallel=True, fastmath=True, cache=True)
def surface(P, Ng, out):
    e = .00012
    for i in prange(len(P)):
        x, y, z = P[i]; f, jw, mo = macro(x, y, z); h, cu, cv, g, lab, hd = relief(x, y, z, jw, mo, True); a = .0004
        nx = macro(x + a, y, z)[0] - macro(x - a, y, z)[0]; ny = macro(x, y + a, z)[0] - macro(x, y - a, z)[0]; nz = macro(x, y, z + a)[0] - macro(x, y, z - a)[0]; l = math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12; nx /= l; ny /= l; nz /= l
        hx = (relief(x + e, y, z, jw, mo, True)[0] - relief(x - e, y, z, jw, mo, True)[0]) / (2 * e); hy = (relief(x, y + e, z, jw, mo, True)[0] - relief(x, y - e, z, jw, mo, True)[0]) / (2 * e); hz = (relief(x, y, z + e, jw, mo, True)[0] - relief(x, y, z - e, jw, mo, True)[0]) / (2 * e)
        d = hx * nx + hy * ny + hz * nz; hx -= d * nx; hy -= d * ny; hz -= d * nz; m = math.sqrt(hx * hx + hy * hy + hz * hz); k = 1 / (1 + .5 * m); nx -= hx * k; ny -= hy * k; nz -= hz * k; l = math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12
        ao = 1.; w = .5
        for dd in (.0015, .004, .010, .022): q = field(x + Ng[i, 0] * dd, y + Ng[i, 1] * dd, z + Ng[i, 2] * dd); ao -= w * max(0., dd * .9 - q) / dd * .55; w *= .92
        qy, qz = (tojaw(y, z) if jw > .5 else (y, z)); u, v = uv(x, qy, qz); r_, g_, b_ = pigment(-qz if hd < .001 else -min(qz, .02), cu if hd < .5 else u, 1., .0405)
        if hd > 0.:
            n = fbm(x * 90, qy * 90, qz * 90, 3); f = fbm(x * 400, qy * 400, qz * 400, 2); k = 1 + .25 * n + .2 * f; hr, hg, hb = .038 * k, .040 * k, .0135 * k
            # dark band from the eye to the corner of the jaw, an ochre one under it, pale lips
            yb = mix(-.006, EY - .001, ss(.03, EZ, qz)); wd = mix(.0088, .0042, ss(.04, .11, qz)); st = ss(1.15, .85, abs(qy - yb) / wd) * ss(EZ + .004, EZ - .006, qz) * (1 - jw)
            oc = ss(1.2, .8, abs(qy - yb + wd * 1.9) / (wd * .95)) * ss(EZ + .004, EZ - .012, qz) * (1 - jw); hr = mix(hr, .20 * k, oc * .85); hg = mix(hg, .105 * k, oc * .85); hb = mix(hb, .020 * k, oc * .85)
            hr = mix(hr, .0080, st); hg = mix(hg, .0080, st); hb = mix(hb, .0066, st); lt = ss(.0, .0072, abs(qy + .012)) ; pl = lab * (.55 if jw < .5 else .75); hr = mix(hr, .135 * k, pl); hg = mix(hg, .115 * k, pl); hb = mix(hb, .040 * k, pl)
            if jw > .5: un = ss(.60, .78, u); hr = mix(hr, .33 * k, un); hg = mix(hg, .275 * k, un); hb = mix(hb, .125 * k, un)
            lb = lab * ss(.12, .0, abs((qz / .0088 + .25 * (1 if jw > .5 else 0)) % 1. - .5) - .38) * 0.; hr *= 1 - lb
            r_ = mix(r_, hr, hd); g_ = mix(g_, hg, hd); b_ = mix(b_, hb, hd)
        c = mix(.40, 1., g); r_ *= c; g_ *= c; b_ *= c
        if mo > 0: t = 1 + .2 * n3(x * 300, y * 300, z * 100); bk = ss(.10, .045, z); r_ = mix(r_, mix(.50, .24, bk) * t, mo); g_ = mix(g_, mix(.30, .09, bk) * t, mo); b_ = mix(b_, mix(.25, .08, bk) * t, mo)
        out[i, 0] = r_; out[i, 1] = g_; out[i, 2] = b_; out[i, 3] = nx / l; out[i, 4] = ny / l; out[i, 5] = nz / l; out[i, 6] = clamp(ao, .08, 1.) * mix(.6, 1., g); out[i, 7] = mix(mix(.50, .30, g), .22, mo); out[i, 8] = 0
@njit(parallel=True, fastmath=True, cache=True)
def tile(W, H, rep):
    """relief tile: u right round the body from the belly mid-line, rep lattice repeats down it. px pitch in scale widths"""
    h = np.empty((H, W)); g = np.empty((H, W))
    for y in prange(H):
        for x in range(W): U = abs((x + .5) / W * 2 - 1); a, _, _, b, _ = skin_h(U, (y + .5) / H * rep); h[y, x] = a; g[y, x] = b
    return h, g
@njit(parallel=True, fastmath=True, cache=True)
def paint(W, H, sm, rm):
    o = np.empty((H, W, 3))
    for y in prange(H):
        for x in range(W): U = (x + .5) / W * 2 - 1; o[y, x] = pigment(sm[y], abs(U), 1. if U > 0 else -1., rm[y])
    return o
