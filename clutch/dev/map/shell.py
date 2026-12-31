# Turns the layout's solid boxes into one skin: exposed faces only, merged across boxes, chipped and rounded on every outside corner, with real holes for windows.
import numpy as np
import bpy  # brings mathutils
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from prims import *
TILE = 12.0; STEP = .8
class Panel:
    """A flat piece with its own rectangle in the lightmap. lm: 2D metres inside that rectangle"""
    __slots__ = ('part', 'lm', 'w', 'h', 'dens', 'kind', 'src')
    def __init__(s, part, lm, dens, kind='wall', src=''): lm = np.asarray(lm, float); o = lm.min(0); s.part = part; s.lm = lm - o; s.w, s.h = s.lm.max(0); s.dens = dens; s.kind = kind; s.src = src
def noise1(p, k=1.0):                                                 # cheap smooth hash noise of a 3D point, -1..1
    x, y, z = p; return np.sin(x * 2.7 * k + 1.3 * np.sin(z * 1.9 * k + y)) * .5 + np.sin(z * 3.1 * k + 1.7 * np.sin(y * 2.3 * k + x * .7)) * .5 + .45 * np.sin((x + z) * 9.7 * k + y * 7.1) * np.sin(y * 8.3 * k + z)
class Shell:
    def __init__(s, boxes, style, ghosts=()):
        """boxes: solids that make the skin. ghosts: solids that only hide faces. style(box, axis, sign) -> hashable look key"""
        s.boxes = boxes; allb = list(boxes) + list(ghosts); s.style = style; s.nb = len(boxes); s.C = []
        for a in range(3):
            v = [b['min'][a] for b in allb] + [b['max'][a] for b in allb]; lo, hi = min(v), max(v)
            if a != 1: v += list(np.arange(np.ceil(lo / TILE) * TILE, hi, TILE))
            v = np.unique(np.round(v, 4)); s.C.append(v)
        s.own = -np.ones([len(c) - 1 for c in s.C], int)
        for i, b in enumerate(allb): r = [slice(np.searchsorted(s.C[a], round(b['min'][a], 4)), np.searchsorted(s.C[a], round(b['max'][a], 4))) for a in range(3)]; s.own[tuple(r)] = i
        s.solid = s.own >= 0; s.holes = {}
    def at(s, x, y, z):
        i = [np.searchsorted(s.C[a], q, side='right') - 1 for a, q in enumerate((x, y, z))]
        return -1 if any(k < 0 or k >= s.own.shape[a] for a, k in enumerate(i)) else s.own[tuple(i)]
    def floor_below(s, x, y, z):
        i, k = np.searchsorted(s.C[0], x, side='right') - 1, np.searchsorted(s.C[2], z, side='right') - 1; j = np.searchsorted(s.C[1], y, side='right') - 1
        if not (0 <= i < s.own.shape[0] and 0 <= k < s.own.shape[2]): return 0.
        while j >= 0 and s.own[i, min(j, s.own.shape[1] - 1), k] < 0: j -= 1
        return float(s.C[1][j + 1]) if j >= 0 else 0.
    def clear(s, axis, sgn, plane, u0, u1, v0, v1, owner=None):
        """Is this rectangle of a wall fully exposed (air in front, wall behind)?"""
        U, V = AX[axis]
        for u in np.linspace(u0, u1, max(3, int((u1 - u0) / .3))):
            for v in np.linspace(v0, v1, max(3, int((v1 - v0) / .3))):
                p = [0, 0, 0]; p[U] = u; p[V] = v; p[axis] = plane + sgn * .03
                if s.at(*p) >= 0: return False
                p[axis] = plane - sgn * .03; o = s.at(*p)
                if o < 0 or (owner is not None and o != owner): return False
        return True
    def cut(s, axis, sgn, plane, u0, u1, v0, v1): s.holes.setdefault((axis, sgn, round(plane, 4)), []).append((u0, u1, v0, v1))
    def build(s, skip=lambda *a: False, chip=.04):
        C, own, solid = s.C, s.own, s.solid; keys = {}; s.panels = []; s.feet = []; s.edges = []; polys = []
        for ax in range(3):
            U, V = AX[ax]
            for sg in (-1, 1):
                for i in range(own.shape[ax]):
                    a = np.take(own, i, ax); j = i + sg; b = np.take(own, j, ax) if 0 <= j < own.shape[ax] else -np.ones_like(a); m = (a >= 0) & (a < s.nb) & (b < 0)
                    if not m.any(): continue
                    if U > V: a = a.T; b = b.T; m = m.T                # -> [u, v]
                    plane = C[ax][i + (sg > 0)]; lab = np.zeros(m.shape, int)
                    for iu, iv in zip(*np.nonzero(m)):
                        bx = s.boxes[a[iu, iv]]; mid = [0, 0, 0]; mid[ax] = plane; mid[U] = (C[U][iu] + C[U][iu + 1]) / 2; mid[V] = (C[V][iv] + C[V][iv + 1]) / 2
                        if skip(bx, ax, sg, mid): continue
                        k = (s.style(bx, ax, sg), int(np.floor(mid[U] / TILE)) if U != 1 else 0, int(np.floor(mid[V] / TILE)) if V != 1 else 0); lab[iu, iv] = keys.setdefault(k, len(keys) + 1)
                    front = np.take(solid, j, ax) if 0 <= j < own.shape[ax] else np.zeros_like(np.take(solid, i, ax)); back = np.take(solid, i, ax)
                    if U > V: front = front.T; back = back.T
                    polys.append((ax, sg, plane, lab, front, back))
        names = {v: k for k, v in keys.items()}; info = []; s.dead = set(); corners = {}
        for P in polys:
            for l in np.unique(P[3]):
                if l: lp = s.loops(P, l); info.append((P, l, lp)); [corners.setdefault((q[0], q[1], None), 0) for q in ()]
        # where a straight outside corner turns into something else the rounding must die away
        for P, l, lp in info:
            ax, sg, plane, *_ = P; U, V = AX[ax]
            for loop in lp:
                n = len(loop)
                for i in range(n):
                    (p, k, d), (p0, k0, d0) = loop[i], loop[i - 1]     # edge i starts at p, runs along d, kind k; the edge before it ends at p
                    if d == d0 and (k == 'x') != (k0 == 'x'): s.dead.add(s.key(ax, plane, p))
        s.reg = {}; ready = [(P, names[l], s.points(P, names[l], lp, chip)) for P, l, lp in info]
        for P, nm, ex in ready: s.emit(P, nm, ex)
        return s.panels
    def key(s, ax, plane, p): U, V = AX[ax]; q = [0, 0, 0]; q[ax] = plane; q[U] = p[0]; q[V] = p[1]; return tuple(round(float(x), 3) for x in q)
    def loops(s, P, l):
        """Directed boundary (inside on the left) as [(start uv, kind, direction)], kind x: outside corner, c: inside corner, s: flat seam"""
        ax, sg, plane, lab, front, back = P; U, V = AX[ax]; m = lab == l; nu, nv = m.shape; E = {}
        g = lambda M, i, j: bool(M[i, j]) if 0 <= i < nu and 0 <= j < nv else None
        for i, j in zip(*np.nonzero(m)):
            for di, dj, a, b, d in ((0, -1, (i, j), (i + 1, j), (1, 0)), (1, 0, (i + 1, j), (i + 1, j + 1), (0, 1)), (0, 1, (i + 1, j + 1), (i, j + 1), (-1, 0)), (-1, 0, (i, j + 1), (i, j), (0, -1))):
                if g(m, i + di, j + dj): continue
                f, k = g(front, i + di, j + dj), g(back, i + di, j + dj); kind = 'c' if f else 's' if (k or f is None) else 'x'; E.setdefault(a, []).append((b, kind, d))
        out = []
        while E:
            a0 = next(iter(E)); a = a0; loop = []; pd = None
            while True:
                c = E[a]; e = c[0]
                if len(c) > 1 and pd: left = (-pd[1], pd[0]); e = next((q for q in c if q[2] == left), c[0]) 
                c.remove(e); 
                if not c: del E[a]
                loop.append(((float(s.C[U][a[0]]), float(s.C[V][a[1]])), e[1], e[2])); a = e[0]; pd = e[2]
                if a == a0: break
            out.append(loop)
        return out
    def chipd(s, q, chip): return 0. if q in s.dead else chip * (.62 + .38 * np.clip(noise1(q), -1, 1)) 
    def points(s, P, name, lp, chip0):
        ax, sg, plane, *_ = P; look = name[0]; chip = look[1]; extra = []
        for loop in lp:
            pts = []; n = len(loop)
            for i in range(n):
                (p, k, d), (_, k0, d0) = loop[i], loop[i - 1]; q = loop[(i + 1) % n][0]; inw = lambda d: np.array([-d[1], d[0]], float)
                a = p[0] if d[0] else p[1]; b = q[0] if d[0] else q[1]; lo, hi = min(a, b), max(a, b); ts = [t for t in np.arange(np.ceil(lo / STEP) * STEP, hi, STEP) if t - lo > .06 and hi - t > .06] if k == 'x' and chip >= .02 and s.vec(ax, plane, p)[1] < 4.5 and s.vec(ax, plane, q)[1] < 9.5 else []; ts = ts if b > a else ts[::-1]
                seq = [p] + [(t, p[1]) if d[0] else (p[0], t) for t in ts]
                for j, w in enumerate(seq):
                    ky = s.key(ax, plane, w); c = s.chipd(ky, chip); o = np.zeros(2)
                    if k == 'x': o += inw(d) * c
                    if j == 0 and k0 == 'x' and d0 != d: o += inw(d0) * c
                    x = np.array(w) + o; pts.append((x, k, d, w, c)); s.reg[(ax, sg, ky)] = s.vec(ax, plane, x)
            extra.append(pts)
        return extra
    def emit(s, P, name, extra):
        ax, sg, plane, *_ = P; U, V = AX[ax]; look = name[0]; to3 = lambda p, d=0.: s.vec(ax, plane + d * sg, p); verts = []; edges = []; nrm = np.zeros(3); nrm[ax] = sg
        for pts in extra: b = len(verts); m = len(pts); verts += [Vector(x[0]) for x in pts]; edges += [(b + i, b + (i + 1) % m) for i in range(m)]
        poly = [[x[0] for x in pts] for pts in extra]
        for (u0, u1, v0, v1) in s.holes.get((ax, sg, round(plane, 4)), []):
            c = np.array([(u0 + u1) / 2, (v0 + v1) / 2])
            if inside(poly, c[None])[0]: q = [np.array(x) for x in ((u0, v0), (u0, v1), (u1, v1), (u1, v0))]; poly.append(q); b = len(verts); verts += [Vector(x) for x in q]; edges += [(b + i, b + (i + 1) % 4) for i in range(4)]
        r = delaunay_2d_cdt(verts, edges, [], 0, 1e-5); vv = np.array([list(v) for v in r[0]]); T = np.array(r[2], int).reshape(-1, 3); T = T[inside(poly, vv[T].mean(1))]; used = np.unique(T); re = -np.ones(len(vv), int); re[used] = np.arange(len(used)); vv = vv[used]; T = re[T]
        P3 = np.zeros((len(vv), 3)); P3[:, ax] = plane; P3[:, U] = vv[:, 0]; P3[:, V] = vv[:, 1]; pp = [P3]; nn = [np.tile(nrm, (len(vv), 1))]; lm = [vv]; tt = [T]; base = len(vv)
        for pts in extra:                                             # rounded strips; each is drawn by the face that owns it (x before y before z, tops give way to walls)
            m = len(pts)
            for i in range(m):
                a, b = pts[i], pts[(i + 1) % m]
                if a[1] == 'c' and ax != 1 and a[2] == ((1, 0)): s.feet.append((ax, sg, plane, a[3], b[3], look))
                if a[1] != 'x': continue
                d = a[2]; out2 = np.array([d[1], -d[0]], float); n2 = np.zeros(3); n2[U], n2[V] = out2; oax = U if out2[0] else V
                s.edges.append((ax, sg, look, a[3], b[3], tuple(n2), plane))
                if (ax == 1) or (oax != 1 and ax > oax) or a[4] + b[4] == 0: continue
                A, B = to3(a[0]), to3(b[0]); os_ = 1 if out2.sum() > 0 else -1; g = lambda e, far: s.reg.get((oax, os_, s.key(ax, plane, e[3])), far); A2 = g(a, s.vec(ax, plane - a[4] * sg, e_(a, out2))); B2 = g(b, s.vec(ax, plane - b[4] * sg, e_(b, out2)))
                q3 = np.stack([A, B, B2, A2]); pp.append(q3); nn.append(np.stack([nrm, nrm, n2, n2])); l2 = np.array([a[0], b[0], b[0] + out2 * b[4], a[0] + out2 * a[4]]); lm.append(l2)
                f = np.cross(B - A, B2 - A) @ (nrm + n2); t = np.array([[0, 1, 2], [0, 2, 3]]); tt.append((t if f > 0 else t[:, ::-1]) + base); base += 4
            for i in range(m):                                        # corners
                a, z = pts[i], pts[i - 1]
                if z[2] == a[2]: 
                    continue
                kx = (a[1] == 'x') + (z[1] == 'x'); c = a[4]
                if not c or not kx or 's' in (a[1], z[1]): continue
                V0 = s.vec(ax, plane, a[3])
                if kx == 2 and ax == 1:                                # three outside corners meet: one small triangle, drawn by the top or bottom face
                    ia, iz = np.array([-a[2][1], a[2][0]]), np.array([-z[2][1], z[2][0]]); turn = z[2][0] * a[2][1] - z[2][1] * a[2][0]
                    if turn > 0:
                        p0 = to3(a[0]); p1 = V0.copy(); p1[1] -= sg * c; p1[U] += ia[0] * c; p1[V] += ia[1] * c; p2 = V0.copy(); p2[1] -= sg * c; p2[U] += iz[0] * c; p2[V] += iz[1] * c; s.tri3(pp, nn, lm, tt, base, (p0, p1, p2), nrm - s.vec2(ax, ia + iz), a[0]); base += 3
                elif kx == 1:                                         # the rounded corner ends against another surface: cap it, seen from the open side
                    e, inwd, run = (a, np.array([-a[2][1], a[2][0]], float), np.array(a[2], float)) if a[1] == 'x' else (z, np.array([-z[2][1], z[2][0]], float), -np.array(z[2], float))
                    o3 = s.vec2(ax, inwd); oax = U if inwd[0] else V
                    if ax == 1 or (oax != 1 and ax > oax): continue
                    p1 = V0 + o3 * c; p2 = V0 - nrm * c; s.tri3(pp, nn, lm, tt, base, (V0, p1, p2), s.vec2(ax, run), a[0]); base += 3
        pp = np.concatenate(pp); nn = np.concatenate(nn); lm = np.concatenate(lm); tt = np.concatenate(tt); nn /= np.linalg.norm(nn, axis=1, keepdims=True); k = np.round(np.concatenate([pp * 2000, nn * 100, lm * 2000], 1)).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); pp, nn, lm = pp[i], nn[i], lm[i]; tt = inv.reshape(-1)[tt]; part = Part(pp, nn, faceuv(pp, ax, sg), tt); fix(part); s.panels.append(Panel(part, lm, 1., 'floor' if ax == 1 and sg > 0 else 'ceil' if ax == 1 else 'wall', (look, ax, sg, plane)))
    def vec(s, ax, plane, p): U, V = AX[ax]; q = np.zeros(3); q[ax] = plane; q[U] = p[0]; q[V] = p[1]; return q
    def vec2(s, ax, d): U, V = AX[ax]; q = np.zeros(3); q[U] = d[0]; q[V] = d[1]; return q
    def tri3(s, pp, nn, lm, tt, base, q, n, l): n = n / np.linalg.norm(n); q = np.stack(q); f = np.cross(q[1] - q[0], q[2] - q[0]) @ n; pp.append(q); nn.append(np.tile(n, (3, 1))); lm.append(np.tile(np.asarray(l, float), (3, 1))); tt.append(np.array([[0, 1, 2] if f > 0 else [0, 2, 1]]) + base)
def e_(e, out): return e[0] + out * e[4]
def inside(poly, q):
    r = np.zeros(len(q), bool)
    for lp in poly:
        a = np.array(lp); b = np.roll(a, -1, 0)
        for (x0, y0), (x1, y1) in zip(a, b): 
            if y0 != y1: c = (y0 > q[:, 1]) != (y1 > q[:, 1]); r ^= c & (q[:, 0] < (x1 - x0) * (q[:, 1] - y0) / (y1 - y0) + x0)
    return r
