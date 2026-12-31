# Small mesh toolkit for the map build. A Part is a bag of triangles with metre UVs; everything is Y up, metres.
import numpy as np
LAYERS = ['plaster', 'mudbrick', 'ashlar', 'dirt', 'sand', 'flag', 'timber', 'paintwood', 'sheet', 'rust', 'steel', 'cloth', 'burlap', 'tile', 'reed']; L = {n: i for i, n in enumerate(LAYERS)}
class Part:
    __slots__ = ('p', 'n', 'uv', 't', 'c', 'a')                       # position, normal, uv (metres), triangles, colour rgba (tint, second-layer amount), aux (layerA + 16 layerB, mode, foot, top)
    def __init__(s, p, n, uv, t, c=None, a=None):
        s.p = np.asarray(p, float).reshape(-1, 3); s.n = np.asarray(n, float).reshape(-1, 3); s.uv = np.asarray(uv, float).reshape(-1, 2); s.t = np.asarray(t, int).reshape(-1, 3); k = len(s.p); s.c = np.ones((k, 4)) if c is None else np.broadcast_to(np.asarray(c, float), (k, 4)).copy(); s.a = np.zeros((k, 4)) if a is None else np.broadcast_to(np.asarray(a, float), (k, 4)).copy()
    def mat(s, A, B=None, tint=(1, 1, 1), amt=0., mode=2): s.a[:, 0] = L[A] + 16 * L[B or A]; s.a[:, 1] = mode; s.c[:, :3] = tint; s.c[:, 3] = amt; return s
    def move(s, x=0, y=0, z=0): s.p += [x, y, z]; return s
    def rot(s, ry=0, rx=0, rz=0):
        for ang, (i, j) in ((rx, (1, 2)), (rz, (0, 1)), (ry, (2, 0))):
            if ang:
                c, q = np.cos(ang), np.sin(ang)
                for v in (s.p, s.n): a, b = v[:, i].copy(), v[:, j].copy(); v[:, i] = a * c - b * q; v[:, j] = a * q + b * c
        return s
    def scale(s, x, y=None, z=None): k = np.array([x, x if y is None else y, x if z is None else z], float); s.p *= k; s.n /= k; s.n /= np.linalg.norm(s.n, axis=1, keepdims=True) + 1e-12; return s
    def copy(s): return Part(s.p.copy(), s.n.copy(), s.uv.copy(), s.t.copy(), s.c.copy(), s.a.copy())
    def shift(s, du, dv): s.uv += [du, dv]; return s
def join(parts):
    parts = [q for q in parts if q is not None and len(q.p)]
    if not parts: return None
    o = np.cumsum([0] + [len(q.p) for q in parts[:-1]]); return Part(np.concatenate([q.p for q in parts]), np.concatenate([q.n for q in parts]), np.concatenate([q.uv for q in parts]), np.concatenate([q.t + k for q, k in zip(parts, o)]), np.concatenate([q.c for q in parts]), np.concatenate([q.a for q in parts]))
AX = [(2, 1), (0, 2), (0, 1)]                                         # face normal axis -> (u axis, v axis)
def faceuv(p, axis, sgn): u, v = AX[axis]; f = (-sgn if axis == 0 else sgn if axis == 2 else 1); return np.stack([p[..., u] * f, p[..., v] * (1 if axis != 1 else -1)], -1)   # u runs to the viewer's right, v up
def box(x0, y0, z0, x1, y1, z1, b=.008, faces='xXyYzZ', long=None, seg=1, jitter=0, rng=None):
    """Chamfered box, 24 vertices. long: axis whose direction the picture's v (grain) follows"""
    lo = np.array([x0, y0, z0], float); hi = np.array([x1, y1, z1], float); b = min(b, (hi - lo).min() * .3); P, N, UV, T = [], [], [], []; idx = {}
    for ax in range(3):
        for s in (0, 1):
            u, v = [a for a in range(3) if a != ax]; base = len(P); co = []
            for i, j in ((0, 0), (1, 0), (1, 1), (0, 1)):
                p = np.zeros(3); p[ax] = (lo, hi)[s][ax]; p[u] = hi[u] - b if i else lo[u] + b; p[v] = hi[v] - b if j else lo[v] + b; key = [0, 0, 0]; key[ax] = s; key[u] = i; key[v] = j; idx[(ax, *key)] = len(P); n = np.zeros(3); n[ax] = 1 if s else -1; P.append(p); N.append(n); co.append(p)
                if long is None: UV.append(faceuv(p, ax, 1 if s else -1))
                else:
                    o = [a for a in range(3) if a not in (ax, long)]; UV.append([p[o[0]], p[long]] if ax != long else [p[u], p[v]])
            if 'xXyYzZ'[ax * 2 + s] in faces: T += tri(P, N, [base, base + 1, base + 2, base + 3])
    for ax in range(3) if b > 0 else ():                              # chamfers along axis ax
        u, v = [a for a in range(3) if a != ax]
        for i in (0, 1):
            for j in (0, 1):
                if 'xXyYzZ'[u * 2 + i] not in faces or 'xXyYzZ'[v * 2 + j] not in faces: continue
                q = []
                for k, f in ((0, u), (1, u), (1, v), (0, v)): key = [0, 0, 0]; key[ax] = k; key[u] = i; key[v] = j; q.append(idx[(f, *key)])
                T += tri(P, N, q)
    for i in (0, 1) if b > 0 else ():
        for j in (0, 1):
            for k in (0, 1):
                if all('xXyYzZ'[a * 2 + s] in faces for a, s in ((0, i), (1, j), (2, k))): T += tri(P, N, [idx[(a, i, j, k)] for a in range(3)])
    r = prune(Part(P, N, UV, T)) if len(faces) < 6 or b == 0 else Part(P, N, UV, T)
    if jitter: g = rng or np.random.default_rng(0); r.p += (g.random((1, 3)) - .5) * jitter
    return r
def prune(p): u, i = np.unique(p.t, return_inverse=True); return Part(p.p[u], p.n[u], p.uv[u], i.reshape(-1, 3), p.c[u], p.a[u])
def tri(P, N, q):
    P = [P[i] for i in q]; n = sum(N[i] for i in q); c = np.cross(P[1] - P[0], P[2] - P[0]); q = list(q) if c @ n > 0 else list(q)[::-1]; return [[q[0], q[1], q[2]]] + ([[q[0], q[2], q[3]]] if len(q) == 4 else [])
def grid(fn, nu, nv, uv=None, closed=False):
    """Surface from fn(u, v) -> (...,3) over the unit square, smooth normals"""
    u, v = np.meshgrid(np.linspace(0, 1, nu + 1), np.linspace(0, 1, nv + 1)); p = fn(u, v); e = 1e-3; du = fn(u + e, v) - fn(u - e, v); dv = fn(u, v + e) - fn(u, v - e); n = np.cross(du, dv); m = np.linalg.norm(n, axis=-1, keepdims=True)
    bad = m[..., 0] < 1e-12
    if bad.any(): n2 = np.cross(fn(u + e, np.clip(v, .02, .98)) - fn(u - e, np.clip(v, .02, .98)), fn(u, np.clip(v, .02, .98) + e) - fn(u, np.clip(v, .02, .98) - e)); n[bad] = n2[bad]; m = np.linalg.norm(n, axis=-1, keepdims=True)
    n = n / (m + 1e-15); w = nu + 1; i = (np.arange(nv)[:, None] * w + np.arange(nu)[None]).ravel(); t = np.concatenate([np.stack([i, i + 1, i + w + 1], 1), np.stack([i, i + w + 1, i + w], 1)])
    return Part(p, n, (np.stack([u, v], -1) if uv is None else uv(u, v)), t)
def lathe(prof, seg=16, uvr=None, flip=False):
    """prof: [(radius, y)...] from bottom to top, outside facing out"""
    prof = np.array(prof, float); a = np.linspace(0, 2 * np.pi, seg + 1); r, y = prof[:, 0], prof[:, 1]; s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(r), np.diff(y)))]); P = np.stack([np.sin(a)[None] * r[:, None], np.repeat(y[:, None], seg + 1, 1), np.cos(a)[None] * r[:, None]], -1)
    dr = np.gradient(r, s + np.arange(len(s)) * 1e-9); dy = np.gradient(y, s + np.arange(len(s)) * 1e-9); nn = np.stack([np.sin(a)[None] * dy[:, None], np.repeat(-dr[:, None], seg + 1, 1), np.cos(a)[None] * dy[:, None]], -1); nn /= np.linalg.norm(nn, axis=-1, keepdims=True) + 1e-12
    R = uvr or r.max(); uv = np.stack([np.repeat((a * R)[None], len(r), 0), np.repeat(s[:, None], seg + 1, 1)], -1); w = seg + 1; i = (np.arange(len(r) - 1)[:, None] * w + np.arange(seg)[None]).ravel(); t = np.concatenate([np.stack([i, i + 1, i + w + 1], 1), np.stack([i, i + w + 1, i + w], 1)]); return Part(P, nn, uv, t)
def cyl(r, h, seg=12, b=.006, cap=True, r2=None):
    r2 = r if r2 is None else r2; q = [lathe([(r, 0), (r2, h)], seg)]
    if cap: q += [disc(r2, seg).move(0, h, 0), disc(r, seg).rot(rx=np.pi)]
    return join(q)
def disc(r, seg=12): a = np.linspace(0, 2 * np.pi, seg, endpoint=False); p = np.concatenate([[[0, 0, 0]], np.stack([np.sin(a) * r, 0 * a, np.cos(a) * r], 1)]); i = np.arange(seg); return Part(p, np.tile([0, 1., 0], (seg + 1, 1)), p[:, [0, 2]], np.stack([0 * i, 1 + i, 1 + (i + 1) % seg], 1))
def tube(pts, r, seg=6, cap=False):
    pts = np.array(pts, float); r = np.broadcast_to(np.asarray(r, float), (len(pts),)); d = np.gradient(pts, axis=0); d /= np.linalg.norm(d, axis=1, keepdims=True) + 1e-12; up = np.array([0, 1, 0]) if abs(d[:, 1]).mean() < .8 else np.array([1., 0, 0]); s1 = np.cross(up, d); s1 /= np.linalg.norm(s1, axis=1, keepdims=True) + 1e-12; s2 = np.cross(d, s1); a = np.linspace(0, 2 * np.pi, seg + 1); n = np.cos(a)[None, :, None] * s1[:, None] + np.sin(a)[None, :, None] * s2[:, None]; p = pts[:, None] + n * r[:, None, None]
    l = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]); uv = np.stack([np.repeat((a * r.mean())[None], len(pts), 0), np.repeat(l[:, None], seg + 1, 1)], -1); w = seg + 1; i = (np.arange(len(pts) - 1)[:, None] * w + np.arange(seg)[None]).ravel(); t = np.concatenate([np.stack([i, i + 1, i + w + 1], 1), np.stack([i, i + w + 1, i + w], 1)]); return Part(p, n, uv, t)
def fix(part):
    """Make winding agree with the normals"""
    a, b, c = (part.p[part.t[:, k]] for k in range(3)); f = np.cross(b - a, c - a); m = (part.n[part.t].sum(1) * f).sum(1) < 0; part.t[m] = part.t[m][:, ::-1]; return part
def h01(*k): return np.random.default_rng(abs(hash(tuple(round(float(x) * 100) if not isinstance(x, str) else sum(ord(c) * (i + 7) ** 2 for i, c in enumerate(x)) for x in k))) % (2 ** 32)).random()
