"""Black caiman, 4 m, sculpted as a distance field. x is mirrored; +Z is forward; ground is y = 0; the jaw is modelled open by OPEN about the hinge."""
from nb import *
from scipy.interpolate import PchipInterpolator as P
Z0, Z1, N = -2.62, 1.5, 4096
OPEN = math.radians(17.); CO, SO = math.cos(OPEN), math.sin(OPEN)
HY, HZ = .236, .912                  # jaw hinge
def T(pairs): a = np.array(pairs, float); a = a[np.argsort(a[:, 0])]; return P(a[:, 0], a[:, 1])(np.clip(np.linspace(Z0, Z1, N), a[0, 0], a[-1, 0]))
z_ = [1.00, .92, .82, .72, .62, .50, .35, .15, -.05, -.25, -.40, -.55, -.70, -.95, -1.2, -1.5, -1.8, -2.1, -2.35, -2.5, -2.56]
W = T(list(zip(z_, [.105, .142, .152, .158, .176, .205, .247, .276, .272, .236, .198, .170, .150, .124, .100, .075, .053, .034, .021, .012, .004])))
TOP = T(list(zip(z_, [.300, .325, .342, .358, .380, .404, .426, .438, .436, .420, .400, .380, .358, .324, .290, .249, .209, .166, .128, .104, .092])))
BOT = T(list(zip(z_, [.205, .160, .140, .126, .110, .092, .076, .066, .070, .086, .102, .112, .114, .108, .098, .082, .068, .055, .050, .056, .066])))
MID = T([(1., .5), (.6, .45), (.2, .40), (-.2, .42), (-.6, .5), (-1.4, .52), (-2.6, .5)])          # where the widest point sits
NT = T([(1., 2.2), (.6, 2.5), (.2, 2.7), (-.3, 2.7), (-.8, 2.5), (-1.5, 2.15), (-2.6, 2.)])
NB = T([(1., 2.2), (.6, 2.4), (.2, 2.7), (-.3, 2.6), (-.8, 2.4), (-1.5, 2.3), (-2.6, 2.)])
hz = [.84, .90, .96, 1.02, 1.08, 1.14, 1.20, 1.26, 1.31, 1.345, 1.38, 1.41, 1.5]
WU = T(list(zip(hz, [.140, .153, .154, .144, .130, .1165, .1075, .1065, .100, .088, .0845, .078, .070])))
YT = T(list(zip(hz, [.300, .308, .314, .320, .320, .311, .299, .290, .283, .279, .278, .274, .266])))
YM = T([(.84, .13), (.90, .13), (.935, .165), (.955, .232), (.98, .243), (1.04, .240), (1.10, .229), (1.16, .227), (1.205, .222), (1.262, .2085), (1.31, .219), (1.347, .2295), (1.385, .219), (1.41, .2155), (1.5, .222)])
YL = T([(.84, .36), (.90, .36), (.935, .31), (.955, .246), (.98, .243), (1.04, .240), (1.10, .229), (1.16, .227), (1.205, .222), (1.262, .2085), (1.31, .219), (1.347, .2295), (1.385, .219), (1.41, .2155), (1.5, .222)])
YB = T(list(zip(hz, [.158, .150, .150, .155, .161, .166, .170, .173, .176, .179, .183, .188, .196])))
WLOW = WU - T([(.9, .002), (1., .008), (1.1, .013), (1.5, .015)])
# arc length from the spine, tabulated over z and angle
NA = 181
def _arc():
    zz = np.linspace(Z0, Z1, 512); th = np.linspace(0, np.pi, NA); A = np.zeros((512, NA))
    for i, z in enumerate(zz):
        g = lambda t: np.interp(z, np.linspace(Z0, Z1, N), t); w, t, b, m, nt, nb = map(g, (W, TOP, BOT, MID, NT, NB)); yc = b + (t - b) * m
        c, s = np.cos(th), np.sin(th); h = np.where(c > 0, t - yc, yc - b); n = np.where(c > 0, nt, nb); r = (np.abs(s / w) ** n + np.abs(c / h) ** n) ** (-1 / n); x, y = r * s, r * c
        A[i, 1:] = np.cumsum(np.hypot(np.diff(x), np.diff(y)))
    return A
ARC = _arc()
@njit(**J)
def sect(x, y, w, hu, hl, nu, nl):
    h, n = (hu, nu) if y > 0 else (hl, nl); g = (abs(x / w) ** n + abs(y / h) ** n) ** (1. / n); r = math.sqrt(x * x + y * y)
    if g < .25: return -min(w, h) * .75
    return r * (1 - 1 / g)
@njit(**J)
def body(x, y, z):
    w = tab(W, z, Z0, Z1); t = tab(TOP, z, Z0, Z1); b = tab(BOT, z, Z0, Z1); m = tab(MID, z, Z0, Z1); yc = b + (t - b) * m
    f = sect(x, y - yc, w, t - yc, yc - b, tab(NT, z, Z0, Z1), tab(NB, z, Z0, Z1))
    if z > .97: f = max(f, z - .97)
    if z < -2.555: f = max(f, -2.555 - z)
    return f, yc
@njit(**J)
def arc(x, y, z):
    b = tab(BOT, z, Z0, Z1); yc = b + (tab(TOP, z, Z0, Z1) - b) * tab(MID, z, Z0, Z1); a = math.atan2(abs(x), y - yc) / math.pi * (NA - 1)
    u = clamp((z - Z0) / (Z1 - Z0) * 511, 0., 510.99); i = int(u); f = u - i; a = clamp(a, 0., NA - 1.001); j = int(a); g = a - j
    return mix(mix(ARC[i, j], ARC[i, j + 1], g), mix(ARC[i + 1, j], ARC[i + 1, j + 1], g), f), mix(ARC[i, NA - 1], ARC[i + 1, NA - 1], f)
EX, EY, EZ, ER = .0555, .3355, 1.083, .0215     # eyeball
@njit(**J)
def tojaw(y, z):   # bind (open) -> closed jaw space
    a = y - HY; b = z - HZ; return HY + a * CO + b * SO, HZ - a * SO + b * CO
@njit(**J)
def upper(x, y, z):
    zz = min(z, 1.402); w = tab(WU, z, Z0, Z1); t = tab(YT, z, Z0, Z1); m = tab(YM, z, Z0, Z1); yc = .222; hu = t - yc
    f = sect(x, y - yc, w, hu, .05, mix(2.0, 2.6, ss(1.1, 1.3, z)), 2.6)
    if z > 1.395: e = (z - 1.395) / .058; g = (abs(x / w) ** 2.3 + abs((y - yc) / (hu if y > yc else .05)) ** 2.4 + e ** 2.3) ** (1 / 2.3); r = math.sqrt(x * x + (y - yc) ** 2 + (z - 1.395) ** 2); f = r * (1 - 1 / g) if g > .3 else -.03
    # flat cranial table with a hard edge, sloping cheeks
    q0 = max(abs(x) - .050 - .010 * ss(1.06, .93, z), 0.); q1 = max(abs(y - .322 + .10 * max(.965 - z, 0.)) - .010, 0.); q2 = max(abs(z - .985) - .062, 0.); f = smin(f, math.sqrt(q0 * q0 + q1 * q1 + q2 * q2) - .0115, .050)
    # snout: two low canthal ridges running forward from the eyes, a dished centre line
    f = smin(f, cone(x, y, z, .050, .317, 1.12, .014, .060, .280, 1.27, .008), .050)
    f = smin(f, cone(x, y, z, 0., .306, 1.148, .010, .046, .314, 1.128, .010), .034)
    f = smin(f, ell(x, y, z, .050, .324, 1.080, .042, .040, .062), .032)                  # eye turret
    f = smin(f, cone(x, y, z, .034, .355, 1.045, .008, .056, .3585, 1.116, .0085), .020)     # bony brow
    f = smin(f, ell(x, y, z, 0., .270, 1.402, .034, .020, .029), .022)                    # nostril pad
    f = smin(f, ell(x, y, z, .013, .284, 1.408, .010, .008, .014), .010)
    f = smin(f, ell(x, y, z, .075, .236, 1.263, .036, .034, .040), .03)                   # swelling over the big tooth
    f = smax(f, -cone(x, y, z, .012, .296, 1.402, .0035, .019, .287, 1.416, .0045), .005)      # nostril
    f = smax(f, -cone(x, y, z, .081, .338, 1.045, .0035, .086, .336, .960, .0045), .006)       # ear slit
    # eye opening: almond, and the ball's socket
    ex = x - EX; ey = y - EY; ez = z - EZ; f = smax(f, -(math.sqrt(ex * ex + ey * ey + ez * ez) - ER - .0006), .002)
    u = ex * .88 + ey * .47; v = -ex * .47 + ey * .88 + .0035 * (ez / .02) ** 2; f = smax(f, -max(math.sqrt((ez / .0195) ** 2 + (v / .0118) ** 2) * .0118 - .0118, -u), .004)
    return f
@njit(**J)
def lower(x, y, z):   # closed space
    w = tab(WLOW, z, Z0, Z1); b = tab(YB, z, Z0, Z1); yc = .218
    f = sect(x, y - yc, w, .05, yc - b, 2.6, 2.5)
    if z > 1.385: e = (z - 1.385) / .056; g = (abs(x / w) ** 2.3 + abs((y - yc) / (.05 if y > yc else yc - b)) ** 2.3 + e ** 2.3) ** (1 / 2.3); r = math.sqrt(x * x + (y - yc) ** 2 + (z - 1.385) ** 2); f = r * (1 - 1 / g) if g > .3 else -.03
    f = smin(f, ell(x, y, z, 0., .172, .99, .085, .030, .17), .04)                         # gular pouch
    f = smin(f, ell(x, y, z, .105, .196, .945, .050, .050, .085), .04)                       # rear of the mandible
    return f
@njit(**J)
def head(x, y, z):
    """-> distance, weight of the lower jaw 0..1, inside of mouth 0..1"""
    qy, qz = tojaw(y, z); w = tab(WU, z, Z0, Z1); m = tab(YM, z, Z0, Z1); inner = ss(w - .012, w - .034, x) * ss(.96, 1.0, z) * ss(1.435, 1.395, z)
    up = upper(x, y, z); lo = lower(x, qy, qz)
    jowl = smin(ell(x, y, z, .108, .222, .900, .062, .078, .085), ell(x, y, z, .088, .178, .880, .06, .055, .10), .03)
    wl = tab(WLOW, qz, Z0, Z1); m2 = tab(YL, qz, Z0, Z1); in2 = ss(wl - .010, wl - .030, x) * ss(.96, 1.0, qz) * ss(1.425, 1.385, qz)
    cu = m + .020 * inner - y; tongue = .013 * gauss(x, .05) * ss(1.34, 1.24, qz)
    cl = qy - (m2 - (.018 - tongue) * in2)
    rough = .0016 * math.sin(z * 240) * (1 - inner) * ss(.98, 1.02, z)
    U = smax(up, cu + rough, .009); L = smax(lo, cl - rough, .009); f = smin(U, smax(jowl, min(cu, cl), .010), .035); f = smin(f, L, .012 if z > .97 else .035)
    jw = ss(-.006, .006, U - L); mx = ss(-.012, -.004, min(cu, cl)) * ss(w - .014, w - .034, x) * ss(.922, .938, z) * ss(1.43, 1.39, z)
    return f, jw, max(mx, inner * ss(-.008, -.003, cu) * (1 - jw), in2 * ss(-.008, -.003, cl) * jw)
# limbs ------------------------------------------------------------
FS = np.array([.150, .235, .54]); FE = np.array([.330, .212, .425]); FW = np.array([.372, .060, .500]); 
HH = np.array([.120, .245, -.36]); HK = np.array([.325, .262, -.205]); HA = np.array([.352, .068, -.375]); HM = np.array([.418, .030, -.235])
def digits(base, dirs, lens, spread, y0): 
    out = []
    for (a, l, (ox, oz)) in zip(dirs, lens, spread): out.append([base[0] + ox, y0, base[2] + oz, math.sin(a), math.cos(a), l])
    return np.array(out)
FP = np.array([.392, .030, .538])      # palm
D = math.radians
FD = digits(FP, [D(-22), D(8), D(34), D(60), D(92)], [.082, .104, .108, .096, .074], [(-.028, .020), (-.008, .030), (.013, .025), (.025, .008), (.025, -.015)], .024)
HD = digits(HM, [D(-4), D(16), D(36), D(60)], [.120, .158, .168, .150], [(-.032, .016), (-.008, .028), (.018, .020), (.033, -.007)], .022)
@njit(**J)
def digit(x, y, z, d, r):
    ax, ay, az, sx, cz, l = d[0], d[1], d[2], d[3], d[4], d[5]; mx = ax + sx * l * .45; mz = az + cz * l * .45; bx = ax + sx * l; bz = az + cz * l
    f = smin(cone(x, y, z, ax, ay, az, r * 1.1, mx, ay + .008, mz, r * 1.02), cone(x, y, z, mx, ay + .008, mz, r * .98, bx, .0105, bz, r * .66), .006)
    f = smin(f, math.sqrt((x - mx) ** 2 + (y - ay - .010) ** 2 + (z - mz) ** 2) - r * 1.12, .008); return f
@njit(**J)
def limbs(x, y, z):
    """-> distance, which (0 front, 1 hind), position down the limb 0..3"""
    f = 9.; g = 9.
    if z > .2 and z < .86:
        f = cone(x, y, z, FS[0], FS[1], FS[2], .094, FE[0], FE[1], FE[2], .058); f = smin(f, ell(x, y, z, .235, .238, .475, .085, .062, .070), .03)
        f = smin(f, cone(x, y, z, FE[0], FE[1], FE[2], .057, FW[0], FW[1], FW[2], .037), .03); f = smin(f, ell(x, y, z, .350, .165, .447, .054, .068, .056), .025)
        p = ell(x, y, z, FP[0], FP[1] - .002, FP[2], .050, .026, .052); f = smin(f, p, .03); h = 9.
        for i in range(5): h = smin(h, digit(x, y, z, FD[i], .0160), .006)
        for i in range(4): a = FD[i]; b = FD[i + 1]; k = .30; h = smin(h, tri(x, y - .0, z, FP[0], .022, FP[2], a[0] + a[3] * a[5] * k, .016, a[2] + a[4] * a[5] * k, b[0] + b[3] * b[5] * k, .016, b[2] + b[4] * b[5] * k) - .0055, .008)
        f = smin(f, h, .016)
    if z < .12 and z > -.75:
        g = cone(x, y, z, HH[0], HH[1], HH[2], .114, HK[0], HK[1], HK[2], .068); g = smin(g, ell(x, y, z, .225, .235, -.315, .105, .083, .085), .04)
        g = smin(g, cone(x, y, z, HK[0], HK[1], HK[2], .064, HA[0], HA[1], HA[2], .041), .03); g = smin(g, ell(x, y, z, .336, .195, -.292, .058, .080, .062), .03)
        g = smin(g, cone(x, y * 1.25, z, HA[0], HA[1] * 1.1, HA[2], .036, HM[0], HM[1] * 1.25, HM[2], .030), .03); g = smin(g, ell(x, y, z, HM[0] - .004, .028, HM[2] - .012, .056, .026, .062), .03); h = 9.
        for i in range(4): h = smin(h, digit(x, y, z, HD[i], .0185), .006)
        for i in range(3): a = HD[i]; b = HD[i + 1]; k = .74; h = smin(h, tri(x, y, z, HM[0], .021, HM[2], a[0] + a[3] * a[5] * k, .014, a[2] + a[4] * a[5] * k, b[0] + b[3] * b[5] * k, .014, b[2] + b[4] * b[5] * k) - .005, .010)
        g = smin(g, h, .018)
    return (f, 0) if f < g else (g, 1)
@njit(**J)
def macro(x, y, z):
    """-> F, limb weight, limb id, head weight, jaw weight, mouth"""
    x = abs(x); b, yc = body(x, y, z); f = b; lw = 0.; li = 0; hw = 0.; jw = 0.; mo = 0.
    # skin folds where neck and flanks gather
    if z > .55 and z < .97: b -= .0036 * ss(.55, .62, z) * ss(.97, .90, z) * ss(.36, .28, y) * math.sin(z * 118 + 1.8 * n3(x * 6, y * 9, z * 6) + 3)
    b -= .006 * ss(.62, .4, z) * ss(-.45, -.2, z) * ss(.40, .30, y) * ss(.09, .14, y) * fbm(x * 9, y * 17, z * 13, 2)
    b -= .010 * ss(.6, .3, z) * ss(-.4, -.1, z) * gauss(y - .13, .035) * (1 + .5 * n3(3.1, y * 5, z * 9))       # flank roll above the belly plates
    f = b
    if z > .72: h, jw, mo = head(x, y, z); hw = ss(.015, -.015, h - b); f = smin(b, h, .05 if z < .93 else .012)
    if z < .86 and z > -.75 and x > .04: l, li = limbs(x, y, z); lw = ss(.012, -.012, l - b); f = smin(f, l, .055)
    return f, lw, li, hw, jw, mo
CREST = np.array([[0., 0., 0.]])
# relief -------------------------------------------------------------
ROW, COL = .0555, .0500
@njit(**J)
def plate(u, v, id_, keel):
    """one osteoderm: u across, v along (-.5 tail side .. .5 head side) -> height 0..1"""
    sz = .80 + .24 * id_; u = u + (id_ - .5) * .10; qx = max(abs(u) / sz - .16, 0.) / .34; qy = max(abs(v) / sz - .22, 0.) / .28; d = (qx ** 2.3 + qy ** 2.3) ** (1 / 2.3); p = ss(1.02, .60, d)
    k = math.exp(-abs(u) / .115) * ss(.50, .30, abs(v)) * (.45 + .55 * ss(.4, -.30, v)); return p * .34 * (.8 + .4 * id_) + p * k * keel * 1.15 * (.65 + .7 * id_)
@njit(**J)
def tailrow(z): return 14.0 + (-.40 - z) / .052 + max(0., -1.2 - z) ** 2 * 3.2     # whorls tighten towards the tip
@njit(**J)
def relief(x, y, z, lw, li, hw, jw, mo, fine):
    """height in metres above the macro form; second value is 0 in the grooves; third a per-scale random; fourth the kind of skin"""
    x = abs(x); a, G = arc(x, y, z); wx = fbm(x * 11 + 9, y * 11, z * 11, 2); wz = fbm(x * 11, y * 11 + 31, z * 11, 2); az = a + wx * .010; zz = z + wz * .006
    hb = 0.; gr = 1.; idd = .5; kind = 0.
    if lw < .999 and hw < .999:
        back = 1.
        if z < -.40 or True:
            row = tailrow(z + wz * .007) if z < -.40 else (z + wz * .007 - .40 + .80) / -ROW + 14.0
        # columns: 4 a side over the trunk, fewer on the neck and tail, following the girth
        gw = COL * mix(1., G / .52, ss(-.45, -1.1, z)); gw = max(gw, .018)
        cu = az / gw; ncol = mix(4.3, 3.2, ss(.45, .62, z)) if z > -.4 else mix(4.3, 3.0, ss(-.4, -.8, z)); ci = math.floor(cu); ri = math.floor(row)
        side = ss(ncol + .15, ncol - .45, cu); idp = h3(int(ci), int(ri), 5)
        gate = 1.
        if z > .60: # nape: a cluster of large shields, bare granular skin around it
            nr = (z - .60) / .062; gate = ss(.0, .06, z - .625) * 0. + 1.; k = int(math.floor(row)); wide = 2.15 if (k & 1) else 3.1; gate = ss(wide + .1, wide - .35, cu) * ss(.862, .845, z) * (0. if (z > .655 and z < .690) else 1.)
        keel = mix(1., .62, clamp(cu / 4.5, 0., 1.)); amp = mix(.0125, .0095, ss(-.4, -1.2, z)) * min(1., gw / .034)
        pl = plate(cu - ci - .5, row - ri - .5, idp, keel) * side * gate
        # flank and neck skin: round scales of two sizes, bigger ones in loose rows
        s1 = 64.; e, idv, _ = vor2(az * s1 * .92 + 3, zz * s1 * .86, .75, 11); big = 1. if idv > .55 else .55; fl = (1 - (1 - ss(0., .40, e)) ** 2) * big
        e2, id2, _ = vor2(az * 150, zz * 150, .85, 21); fl = max(fl, .42 * ss(0., .35, e2)); hfl = fl * .0034; gfl = ss(.02, .16, e)
        # belly and tail sides: rectangular plates in rings
        bw = .031; rb = (z + .5) / .0345 + (0. if z > -.40 else 0.); bcol = (G - a) / bw
        if z < -.45: rb = row; bcol = (G - a) / max(bw * 1.12, .02)
        bi = math.floor(bcol); bj = math.floor(rb); u = bcol - bi - .5; v = rb - bj - .5; bd = min(.5 - abs(u), .5 - abs(v)); hbel = ss(0., .10, bd) * .0022 + .0012 * ss(0., .5, .5 - v) ; gbel = ss(.01, .07, bd); idb = h3(int(bi), int(bj), 77)
        bel = ss(G * .60 + .015, G * .60 + .045, a + wx * .01) if z > -.45 else mix(ss(G * .60 + .015, G * .60 + .045, a), side * 0. + 1., ss(-.45, -.62, z))
        bel *= ss(.90, .84, z)
        s = pl > .02
        soft = max(side * gate, 0.); hb = mix(mix(hfl, hbel, bel), .0008 + pl * amp + (.0012 * ss(0., .35, e2) * (1 - ss(.02, .2, pl))), soft)
        gr = mix(mix(gfl, gbel, bel), ss(.02, .22, pl), soft); idd = mix(mix(idv, idb, (1. if bel > .5 else 0.)), idp, (1. if soft > .5 else 0.)); kind = mix(bel * 2, 1., soft)
        if z < -.42 and soft < .99: hb += (1 - soft) * .003 * ss(-.42, -.7, z) * ss(0., .16, bd)
    if lw > 0.:
        s = 78.; e, i1, _ = vor3(x * s, y * s, z * s, .8, 31); up = ss(.03, .10, y); h = (1 - (1 - ss(0., .34, e)) ** 2) * (.0015 + .0018 * up * i1); g = ss(.01, .12, e)
        if li == 1 and y > .05: pass
        hb = mix(hb, h, lw); gr = mix(gr, g, lw); idd = mix(idd, i1, lw); kind = mix(kind, 3., lw)
    if hw > 0.:
        # skin welded to bone: pits, ridges and irregular cracks; soft small scales on jowls and throat
        qy, qz = (y, z); 
        if jw > .5: qy, qz = tojaw(y, z)
        w3 = .006; e, i1, _ = vor3((x + w3 * n3(x * 60, y * 60, z * 60)) * 62, qy * 62, qz * 46, .95, 41); e2, i2, _ = vor3(x * 125, qy * 125, qz * 125, .85, 51)
        soft = ss(.99, .93, z) * ss(.30, .27, y); soft = max(soft, jw * ss(.195, .175, qy)); soft = clamp(soft, 0., 1.)
        rug = fbm(x * 42, qy * 42, qz * 36, 4); bone = .0032 * rug + .0020 * abs(fbm(x * 95, qy * 95, qz * 80, 3)) - .0008 * (1 - ss(0., .08, e)) * ss(-.1, .4, n3(x * 21, qy * 21, qz * 21)) - .0007 * (1 - ss(0., .12, e2)) * ss(-.2, .3, n3(x * 15 + 7, qy * 15, qz * 15))
        skin = .0026 * (1 - (1 - ss(0., .4, e2)) ** 2) + .001 * ss(0, .3, e); h = mix(bone, skin, soft); g = mix(.62 + .38 * ss(0., .07, e), ss(.0, .16, e2), soft)
        ex = math.sqrt((x - EX) ** 2 + (y - EY) ** 2 + (z - EZ) ** 2); lid = ss(.040, .026, ex); h = mix(h, .0010 * ss(0., .4, e2) + .0006 * math.sin(ex * 2600), lid)
        if mo > 0.: h = mix(h, .0007 * fbm(x * 130, y * 130, z * 60, 3), mo); g = mix(g, 1., mo)
        hb = mix(hb, h, hw); gr = mix(gr, g, hw); idd = mix(idd, i1, hw); kind = mix(kind, 4., hw)
    if fine: hb += .00035 * fbm(x * 260, y * 260, z * 260, 3) * (1 - mo) + .00025 * abs(fbm(x * 700, y * 700, z * 420, 2)) * (1 - mo)
    return hb, gr, idd, kind
@njit(**J)
def field(x, y, z):
    f, lw, li, hw, jw, mo = macro(x, y, z)
    if abs(f) > .035: return f
    return f - relief(x, y, z, lw, li, hw, jw, mo, False)[0]
@njit(parallel=True, fastmath=True, cache=True)
def grid(X, Y, Z):
    out = np.empty((len(X), len(Y), len(Z)), np.float32)
    for k in prange(len(Z)):
        for i in range(len(X)):
            for j in range(len(Y)): out[i, j, k] = field(X[i], Y[j], Z[k])
    return out
@njit(parallel=True, fastmath=True, cache=True)
def project(V, it, smooth):
    """Newton steps onto the surface; smooth uses the macro form only. returns points, normals"""
    n = len(V); O = np.empty((n, 3)); M = np.empty((n, 3)); e = .0006 if not smooth else .002
    def F(x, y, z): return macro(x, y, z)[0] if smooth else field(x, y, z)
    for i in prange(n):
        x, y, z = V[i]; gx = gy = gz = 0.
        for k in range(it + 1):
            f = F(x, y, z); gx = (F(x + e, y, z) - F(x - e, y, z)) / (2 * e); gy = (F(x, y + e, z) - F(x, y - e, z)) / (2 * e); gz = (F(x, y, z + e) - F(x, y, z - e)) / (2 * e); g2 = gx * gx + gy * gy + gz * gz + 1e-9
            if k < it: s = clamp(f / g2, -.004, .004); x -= gx * s; y -= gy * s; z -= gz * s
        l = math.sqrt(gx * gx + gy * gy + gz * gz) + 1e-9; O[i, 0] = x; O[i, 1] = y; O[i, 2] = z; M[i, 0] = gx / l; M[i, 1] = gy / l; M[i, 2] = gz / l
    return O, M
