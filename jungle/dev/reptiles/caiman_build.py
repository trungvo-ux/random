import sys; sys.path[:0] = ['/opt/jungle/rept/py']
import time; t0 = time.time()
from bakelib import *; from caiman_sdf import *
OUT = '/home/user/random/jungle/assets/animals/'; Q = '--quick' in sys.argv
d = np.load('/opt/jungle/rept/out/caiman_hi.npz'); HV, HF = d['v'].astype(float), d['f']
# ---- the head and the feet are looked at closely: they get a bigger share of triangles and texels
_zz = np.linspace(-2.7, 1.6, 2000); _s = 1 + .95 * np.vectorize(lambda z: ss(.80, .98, z))(_zz) - .12 * np.vectorize(lambda z: ss(-1.2, -2.2, z))(_zz); _c = np.r_[0, np.cumsum((_s[1:] + _s[:-1]) / 2 * np.diff(_zz))]
def warp(V): s = np.interp(V[:, 2], _zz, _s); ft = 1 + .25 * np.clip((.09 - V[:, 1]) / .05, 0, 1) * (V[:, 0] > .28); return np.stack([V[:, 0] * s * ft, V[:, 1] * s, np.interp(V[:, 2], _zz, _c)], 1)
# ---- skeleton
B = []; 
def bone(n, p, x, y, z): B.append((n, p, [x, y, z])); return n
ymid = lambda z: float(tab(BOT, z, Z0, Z1) + (tab(TOP, z, Z0, Z1) - tab(BOT, z, Z0, Z1)) * .5)
CH = [('pelvis', None, -.36), ('s1', 'pelvis', -.13), ('s2', 's1', .10), ('s3', 's2', .33), ('chest', 's3', .54), ('n1', 'chest', .70), ('n2', 'n1', .82), ('head', 'n2', .93)]
for n, p, z in CH: bone(n, p, 0, ymid(z) if z < .9 else .245, z)
bone('jaw', 'head', 0, HY, HZ); TAIL = [-.36 - .1] + [-.65 - .2 * i for i in range(10)]
for i, z in enumerate(TAIL): bone(f't{i}', 'pelvis' if i == 0 else f't{i-1}', 0, ymid(z), z)
fp = FP + [0, 0, 0]; f2 = np.array([FP[0] + .015, .022, FP[2] + .045]); h2 = np.array([HM[0] + .01, .020, HM[2] + .045])
for s, k in ((1, 'L'), (-1, 'R')):
    for n, p, q in (('fa', 'chest', FS), ('fb', 'fa', FE), ('fc', 'fb', FW), ('fd', 'fc', f2), ('ha', 'pelvis', HH), ('hb', 'ha', HK), ('hc', 'hb', HA), ('hd', 'hc', h2)): bone(n + k, p + k if len(p) == 2 and p[0] in 'fh' else p, s * q[0], q[1], q[2])
BI = {b[0]: i for i, b in enumerate(B)}
order = [f't{i}' for i in range(9, -1, -1)] + ['pelvis', 's1', 's2', 's3', 'chest', 'n1', 'n2', 'head']; js = [B[BI[n]][2][2] for n in order]; ends = [-2.56] + js[:9 + 1][1:] if 0 else None
starts = {n: B[BI[n]][2][2] for n in order}
mids = []
for i, n in enumerate(order):
    if n[0] == 't' and n[1:].isdigit(): k = int(n[1:]); a = starts[n]; b = starts.get(f't{k+1}', -2.56)
    elif n == 'head': a = .93; b = 1.05
    else: j = CH.index(next(c for c in CH if c[0] == n)); a = CH[j][2]; b = CH[j + 1][2]
    mids.append((a + b) / 2)
mids = np.array(mids)
def skin(V, force=None):
    n = len(V); Wt = np.zeros((n, len(B))); z = V[:, 2]; u = np.interp(z, mids, np.arange(len(mids))); i = np.minimum(u.astype(int), len(mids) - 2); f = u - i; f = f * f * (3 - 2 * f); oi = np.array([BI[o] for o in order]); Wt[np.arange(n), oi[i]] += 1 - f; Wt[np.arange(n), oi[i + 1]] += f
    if force is None: M = np.array([macro(*v) for v in V]); lw, li, hw, jw = M[:, 1], M[:, 2], M[:, 3], M[:, 4]
    # jaw: hard split in front of the corner of the mouth, soft behind it
    H = np.zeros(len(B)); H[BI['head']] = 1; JW = np.zeros(len(B)); JW[BI['jaw']] = 1
    if force is None:
        for k in range(n):
            x, y, zz = V[k]; hb = ss(.80, .97, zz); w = Wt[k]
            if hb > 0: w[:] = w * (1 - hb) + H * hb
            low = ss(.265, .185, y); j = jw[k] * ss(.90, .985, zz) + (1 - ss(.90, .985, zz)) * low * ss(.80, .94, zz) * .75
            if zz > .985: j = jw[k]
            if zz > .80: w[:] = w * (1 - j) + JW * j
            # limbs
            if x > .03 and -.78 < zz < .9:
                fr = zz > .1; P = ((FS, FE, FW, f2) if fr else (HH, HK, HA, h2)); ns = ('faL', 'fbL', 'fcL', 'fdL') if fr else ('haL', 'hbL', 'hcL', 'hdL')
                l = seg(x, y, zz, *P[0], *P[1]); m = seg(x, y, zz, *P[1], *P[2]); c = seg(x, y, zz, *P[2], *P[3]); dd = np.array([l[0], m[0], c[0]]); 
                root = ss(.10, .55, l[1]) if dd.argmin() == 0 else 1.; root = max(root, lw[k] * ss(-.05, .45, l[1]) ) if dd.argmin() == 0 else root
                bodyd = body(x, y, zz)[0]; root *= ss(-.05, .035, bodyd) if dd.argmin() == 0 else ss(-.02, .02, bodyd)
                root *= ss(.075, .005, limbs(x, y, zz)[0]); e = np.exp(-(dd - dd.min()) / .016); e /= e.sum(); q = np.zeros(len(B)); q[BI[ns[0]]] = e[0]; q[BI[ns[1]]] = e[1]; toe = ss(-.028, .028, (np.array([x, zz]) - P[3][[0, 2]]) @ ((P[3] - P[2])[[0, 2]] / np.linalg.norm((P[3] - P[2])[[0, 2]]))) ; q[BI[ns[2]]] = e[2] * (1 - toe); q[BI[ns[3]]] = e[2] * toe
                w[:] = w * (1 - root) + q * root
    else:
        for k in range(n): Wt[k] = 0; Wt[k, BI[force[k]]] = 1
    top = np.argsort(-Wt, 1)[:, :4]; w = np.take_along_axis(Wt, top, 1); w[w < .01] = 0; return top, w / w.sum(1, keepdims=True)
# ---- crest blades
def surf_at(z, a):   # point on the macro body at arc a
    th = np.linspace(0, np.pi / 2, 200); w, t, b, m, n = (float(tab(q, z, Z0, Z1)) for q in (W, TOP, BOT, MID, NT)); yc = b + (t - b) * m; r = (np.abs(np.sin(th) / w) ** n + np.abs(np.cos(th) / (t - yc)) ** n) ** (-1 / n); x, y = r * np.sin(th), r * np.cos(th) + yc; L = np.r_[0, np.cumsum(np.hypot(np.diff(x), np.diff(y)))]; return np.interp(a, L, x), np.interp(a, L, y)
def crest(nl, nu):
    P, F, uvw = [], [], []; zs = np.linspace(-.30, -2.545, 6000); R = np.array([tailrow(z) if z < -.4 else 14 - (z + .4) / .052 for z in zs]); rng = np.random.default_rng(4)
    for r in range(int(np.ceil(R[0])) + 1, int(R[-1])):
        z0, z1 = np.interp([r + .02, r + .98], R, zs); zm = (z0 + z1) / 2; L = z0 - z1; conv = float(ss(-.55, -1.36, zm)); a = .098 * (1 - conv); single = zm < -1.33
        h = (.010 + .036 * ss(-.36, -1.15, zm)) if not single else .060 * ss(-2.62, -1.75, zm) + .006; h *= rng.uniform(.88, 1.1); lean = rng.uniform(-.03, .03)
        if not single and a < .012: a = .012
        base = len(P); sides = (1,) if single else (1, -1)
        for s in sides:
            for i in range(nl + 1):
                t = i / nl; z = z0 - t * L * 1.06; x0, y0 = surf_at(z, 0 if single else a); nx = 0. if single else .30 * (1 - conv * .6); prof = (t ** .85 if t < .74 else .774 * (1 - ((t - .74) / .26) ** 1.9 * .93)) / .774
                for j in range(nu + 1):
                    q = j / nu; hh = q * h * prof; th = .0044 * (1 - q ** 1.6) * (np.sin(np.pi * min(max(t, .04), .96)) ** .5) + .0009 * (0 if (j == nu) else 1); th = th if j < nu else (0. if single else .0002)
                    back = -.34 * h * prof * q ** 1.4; P.append([x0 + nx * hh + s * th + lean * hh * (0 if single else 1), y0 - .005 + hh * (1. if single else .955), z + back])
            for i in range(nl):
                for j in range(nu):
                    q0 = base + (0 if s == 1 else (nl + 1) * (nu + 1)) + i * (nu + 1) + j; q1 = q0 + nu + 1; F += [[q0, q0 + 1, q1], [q1, q0 + 1, q1 + 1]] if s == -1 else [[q0, q1, q0 + 1], [q1, q1 + 1, q0 + 1]]
    return np.array(P), np.array(F, int)
def cones(nr, nl):
    """teeth and claws; vertex colour rgb + a = 1 for claw"""
    P, F, C, O = [], [], [], []; rng = np.random.default_rng(9)
    def horn(p, d, side, L, r, bend, bone_, claw, flat=1.):
        base = len(P); d = np.array(d, float); d /= np.linalg.norm(d); side = np.array(side, float); side -= d * (side @ d); side /= np.linalg.norm(side); up = np.cross(d, side)
        for i in range(nl + 1):
            t = i / nl; c = np.array(p) + d * L * t + side * bend * L * t * t; rr = r * (1 - t ** 1.7) ** .75 if i < nl else 0
            if claw: rr *= 1.0 + .12 * np.sin(t * 3)
            for k in range(nr):
                a = k / nr * 2 * np.pi; P.append(c + (side * np.cos(a) + up * np.sin(a) * flat) * rr); 
                if claw: g = mix(.030, .13, t) * (1 + .3 * np.sin(k * 2.1 + t * 5)); C.append([g * 1.05, g * .92, g * .74, 1])
                else: 
                    v = ss(0., .45, t); st = rng.uniform(.85, 1.); C.append([*(np.array([.26, .17, .085]) * (1 - v) + np.array([.52, .44, .29]) * v) * st, 0])
                O.append(bone_)
        for i in range(nl):
            for k in range(nr): a = base + i * nr + k; b = base + i * nr + (k + 1) % nr; F.extend([[a, b, a + nr], [b, b + nr, a + nr]])
    # upper row: sits outside the lower jaw; sizes swell at the fourth maxillary tooth
    zs = [1.449, 1.436, 1.418, 1.397, 1.374, 1.330, 1.311, 1.289, 1.265, 1.241, 1.219, 1.199, 1.179, 1.159, 1.139, 1.119, 1.099, 1.079, 1.058, 1.037, 1.018]; ln = [.014, .017, .024, .026, .017, .015, .019, .027, .036, .029, .021, .017, .019, .020, .018, .017, .018, .016, .014, .012, .010]
    for z, l in zip(zs, ln):
        z += rng.uniform(-.002, .002); l *= rng.uniform(.88, 1.1); w = float(tab(WU, z, Z0, Z1)); e = max(z - 1.395, 0) / .058; x = w * (1 - min(e, .999) ** 2.3) ** (1 / 2.3) - .0085; zz = z - (.006 if e > .7 else 0); y = float(tab(YM, z, Z0, Z1)) + .005; out = np.array([1, 0, 0]) if e < .3 else np.array([1 - e, 0, e]); horn([max(x, .006), y, zz], [.10 * out[0], -1, .10 * out[2]], -out + [0, 0, -.6], l * .92 + .005, .0064 * (.55 + l / .036 * .62), .16, 'head', False)
    ro = lambda y, z: (HY + (y - HY) * CO - (z - HZ) * SO, HZ + (y - HY) * SO + (z - HZ) * CO)
    zl = [1.432, 1.420, 1.405, 1.386, 1.352, 1.322, 1.300, 1.277, 1.253, 1.230, 1.209, 1.189, 1.169, 1.149, 1.129, 1.109, 1.089, 1.068, 1.047, 1.028]; ll = [.018, .017, .019, .021, .031, .018, .014, .015, .016, .018, .022, .020, .018, .017, .016, .015, .015, .013, .011, .010]
    for z, l in zip(zl, ll):
        l *= rng.uniform(.88, 1.08); w = float(tab(WLOW, z, Z0, Z1)); e = max(z - 1.385, 0) / .056; x = w * (1 - min(e, .999) ** 2.3) ** (1 / 2.3) - .0100; y, zz = ro(float(tab(YL, z, Z0, Z1)) - .004, z - (.007 if e > .7 else 0)); out = np.array([1, 0, 0]) if e < .3 else np.array([1 - e, 0, e]); horn([max(x, .005), y, zz], [.10 * out[0], CO, SO + .12 * out[2]], -out, l * .92 + .004, .0062 * (.55 + l / .036 * .62), .14, 'jaw', False)
    for D_, b_, c_, r_ in ((FD, 'fdL', 3, .0088), (HD, 'hdL', 3, .0105)):
        for q in D_[:c_]: horn([q[0] + q[3] * (q[5] - .006), .0145, q[2] + q[4] * (q[5] - .006)], [q[3], .10, q[4]], [0, -1, 0], .034 if b_ == 'fdL' else .042, r_, .42, b_, True, .72)
    return np.array(P), np.array(F, int), np.array(C), O
# ---- colour and surface
@njit(parallel=True, fastmath=True, cache=True)
def surface(P, Ng, skin_, out):
    n = len(P); e = .00045
    for i in prange(n):
        x, y, z = P[i, 0], P[i, 1], P[i, 2]; f, lw, li, hw, jw, mo = macro(x, y, z); isk = skin_[i]
        h, g, idd, kind = relief(x, y, z, lw, li, hw, jw, mo, True); nx, ny, nz = Ng[i, 0], Ng[i, 1], Ng[i, 2]
        if isk > .5:
            a = .0016; mx = (macro(x + a, y, z)[0] - macro(x - a, y, z)[0]); my = (macro(x, y + a, z)[0] - macro(x, y - a, z)[0]); mz = (macro(x, y, z + a)[0] - macro(x, y, z - a)[0]); l = math.sqrt(mx * mx + my * my + mz * mz) + 1e-12; nx = mx / l; ny = my / l; nz = mz / l
            hx = (relief(x + e, y, z, lw, li, hw, jw, mo, True)[0] - relief(x - e, y, z, lw, li, hw, jw, mo, True)[0]) / (2 * e); hy = (relief(x, y + e, z, lw, li, hw, jw, mo, True)[0] - relief(x, y - e, z, lw, li, hw, jw, mo, True)[0]) / (2 * e); hz = (relief(x, y, z + e, lw, li, hw, jw, mo, True)[0] - relief(x, y, z - e, lw, li, hw, jw, mo, True)[0]) / (2 * e)
            dn = hx * nx + hy * ny + hz * nz; hx -= dn * nx; hy -= dn * ny; hz -= dn * nz; m = math.sqrt(hx * hx + hy * hy + hz * hz); k = 1. / (1 + m * .22); nx -= hx * k; ny -= hy * k; nz -= hz * k
            l = math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-12; nx /= l; ny /= l; nz /= l
        else:   # crest flap: vertical streaks
            s = .22 * n3(z * 420, y * 60, 3.) + .16 * n3(z * 160, y * 160, 9.); nz += s; nx += s * .3; l = math.sqrt(nx * nx + ny * ny + nz * nz); nx /= l; ny /= l; nz /= l; g = 1.; idd = h3(int(z * 40), 3, 3); kind = 1.; h = .006
        # occlusion: walk out along the normal through the finished form
        ao = 1.; w = .5
        for d in (.006, .015, .035, .08, .16):
            q = field(x + Ng[i, 0] * d, y + Ng[i, 1] * d, z + Ng[i, 2] * d); ao -= w * max(0., d * .9 - q) / d * .55; w *= .92
        ao = clamp(ao, .06, 1.) * mix(.55, 1., g)
        # pigment, linear: near-black olive armour, cream on the jaw and underside, broken pale bars on the flank
        a, G = arc(x, y, z); v = a / G; N1 = fbm(x * 9 + 5, y * 9, z * 9, 4); N2 = fbm(x * 34, y * 34 + 9, z * 34, 3); tone = 1 + .55 * (idd - .5) + .35 * N2
        r_, g_, b_ = .0190 * tone, .0185 * tone, .0145 * tone
        under = ss(.66, .86, v + .05 * N1) * (1 - lw) * (1 - hw)
        cr, cg, cb = .34 * (1 + .18 * N2), .265 * (1 + .18 * N2), .165 * (1 + .18 * N2)
        bar = ss(.18, .52, math.sin(z * 25.5 + 2.6 * N1 + .9 * math.sin(a * 11)) + .55 * N2 - .15) * ss(.24, .42, v) * (1 - hw) * (1 - lw) * (.35 + .65 * (1. if idd > .38 else 0.))
        bar *= mix(1., ss(.12, .3, v), ss(-.5, -.7, z)); r_ = mix(r_, cr * .62, bar * .62); g_ = mix(g_, cg * .60, bar * .62); b_ = mix(b_, cb * .55, bar * .62)
        blot = ss(-.1, .35, fbm(x * 15, y * 15, z * 11 + 4, 3)); uu = under * (1 - .55 * blot); r_ = mix(r_, cr, uu); g_ = mix(g_, cg, uu); b_ = mix(b_, cb, uu)
        if lw > 0: u2 = lw * ss(.5, -.6, ny) * .5; r_ = mix(r_, cr * .7, u2); g_ = mix(g_, cg * .7, u2); b_ = mix(b_, cb * .7, u2)
        if hw > 0:
            qy, qz = (y, z) 
            if jw > .5: qy, qz = tojaw(y, z)
            bn = math.sin(qz * 62 + 1.5 * N1 + .6) + .55 * N2; jb = hw * jw * (1 - mo) * ss(-.45, .10, bn) * ss(.226, .213, qy) * ss(.89, .99, qz); th = hw * jw * ss(.182, .170, qy) * .55 * (1 - blot * .6); jb = max(jb, th)
            ub = hw * (1 - jw) * (1 - mo) * ss(.15, .55, bn) * ss(.250, .232, qy) * ss(.98, 1.03, qz) * .55; jb = max(jb, ub)
            r_ = mix(r_, cr * 1.05, jb); g_ = mix(g_, cg * 1.05, jb); b_ = mix(b_, cb * 1.02, jb)
            if mo > 0: rt = 1 + .25 * N2; bk = ss(1.10, .99, z); r_ = mix(r_, mix(.44, .20, bk) * rt, mo); g_ = mix(g_, mix(.255, .075, bk) * rt, mo); b_ = mix(b_, mix(.175, .060, bk) * rt, mo)
            lid = ss(.034, .026, math.sqrt((x - EX) ** 2 + (y - EY) ** 2 + (z - EZ) ** 2)) * hw; r_ = mix(r_, .012, lid); g_ = mix(g_, .012, lid); b_ = mix(b_, .010, lid)
        # worn, dusty keels; algae in the lee of the plates; clay in every groove and up the lower body
        wear = ss(.0075, .0145, h) * (1 if kind == 1. else .0) * (1 - hw) * (1 - lw) * (.5 + .5 * ss(-.2, .4, N2)); r_ += .030 * wear; g_ += .028 * wear; b_ += .021 * wear
        up = ss(-.1, .7, Ng[i, 1]); alg = (1 - .55 * hw) * up * ss(.0, .45, fbm(x * 7 + 3, y * 7, z * 5.5, 4) + .15) * (1 - ss(.004, .012, h) * .6) * (1 - mo) * .62; r_ = mix(r_, .0200, alg); g_ = mix(g_, .0330, alg); b_ = mix(b_, .0085, alg)
        if isk < .5: tp = clamp((y - tab(TOP, z, Z0, Z1)) / .055, 0., 1.); sk = .020 + .030 * tp + .012 * n3(z * 300, y * 40, 5.) + .012 * N2; r_ = sk; g_ = sk * .93; b_ = sk * .72
        clay = ss(.19, .02, y + .06 * N1 + .025 * N2) * .75 * (1 - mo) * (1 - hw * .7); clay = max(clay, (1 - g) * .40 * (1 - mo) * (1 - .6 * hw)); r_ = mix(r_, .072 * (1 + .3 * N2), clay); g_ = mix(g_, .052 * (1 + .3 * N2), clay); b_ = mix(b_, .032 * (1 + .3 * N2), clay)
        c = mix(.42, 1., g) if mo < .5 else 1.; ro = mix(.56, .36, g) + .10 * N2 + .10 * clay - .05 * wear; ro = mix(ro, .24 + .06 * N2, mo)
        out[i, 0] = r_ * c; out[i, 1] = g_ * c; out[i, 2] = b_ * c; out[i, 3] = nx; out[i, 4] = ny; out[i, 5] = nz; out[i, 6] = ao; out[i, 7] = clamp(ro, .18, .9); out[i, 8] = clay
def build(tris, size, cr, tag, q):
    v, f = decimate(HV, HF, tris, warp); e = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); u, c = np.unique(e, axis=0, return_counts=True); bd = np.unique(u[c == 1]); v[bd[v[bd, 0] < .01], 0] = 0; v[:, 0] = np.maximum(v[:, 0], 0)
    print(tag, 'skin', len(v), len(f), time.time() - t0, flush=True)
    cv, cf = crest(*cr); ns = len(v); V = np.r_[v, cv]; F = np.r_[f, cf + ns]; part = np.r_[np.ones(ns), np.zeros(len(cv))]
    sm, _ = project(v, 3, True); wrap = np.r_[warp(sm), warp(cv) * [1, 1, 1]]
    vm, idx, uv = unwrap(wrap, F, size, 6 if size > 1024 else 4, max_cost=4., normal_deviation_weight=1.2, roundness_weight=.02, straightness_weight=3., normal_seam_weight=1.)
    N = normals(V, F); mid = V[:, 0] < 1e-7; sk = part > .5; N[mid & sk, 0] = 0; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-20; Vs, Ns, ps = V[vm], N[vm], part[vm]; T_ = tangents(Vs, idx, uv, Ns)
    if tag != 'lod' or True:
        I, Bc = raster(uv, idx, size); m = I >= 0; P = interp(Vs, idx, I[m], Bc[m]); Ng = interp(Ns, idx, I[m], Bc[m]); Ng /= np.linalg.norm(Ng, axis=1, keepdims=True); pt = interp(ps[:, None], idx, I[m], Bc[m])[:, 0]; out = np.zeros((len(P), 9)); surface(P, Ng, pt, out); print('surface', len(P), time.time() - t0, flush=True)
        n = encode_normal(out[:, 3:6], idx, I[m], Bc[m], Ns, T_)
        def img(a): A = np.zeros((size, size, a.shape[-1]), np.float32); A[m] = a; return dilate(A, m, 8)
        save(OUT + f'caiman_{tag}_c.webp', srgb(img(out[:, :3])), q[0]); save(OUT + f'caiman_{tag}_n.webp', img(n) * .5 + .5, q[1])
        orm = img(out[:, 6:9]); from PIL import Image; s2 = size // 2; O = np.asarray(Image.fromarray((np.clip(orm, 0, 1) * 255).astype(np.uint8)).resize((s2, s2), Image.BOX)) / 255.; save(OUT + f'caiman_{tag}_r.webp', O, q[2])
    J, Wg = skin(Vs * 1.); print('skin weights', time.time() - t0, flush=True)
    # only the left half is stored; the page mirrors it
    full = dict(position=Vs, normal=Ns, tangent=T_, uv=uv, joints=J, weights=Wg, index=idx)
    hv, hf, hc, hb = cones(*((8, 5) if tag == 'hero' else (4, 2))); hn = normals(hv, hf); J, Wg = skin(hv, hb); hard = dict(position=hv, normal=hn, color=hc, joints=J, weights=Wg, index=hf)
    print(tag, 'tris', 2 * len(full['index']), '+ hard', 2 * len(hard['index'])); return full, hard
if __name__ == '__main__':
    a, ah = build(17500, 2048 if not Q else 1024, (7, 4), 'hero', (84, 86, 82)); M = dict(hero=a, heroHard=ah)
    if not Q: b, bh = build(2400, 512, (3, 1), 'lod', (82, 84, 78)); M.update(lod=b, lodHard=bh)
    pack(OUT + 'caiman.bin', M, dict(bones=B, open=OPEN, eye=[EX, EY, EZ, ER])); print('total', time.time() - t0)
