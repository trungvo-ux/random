# Small numpy mesh kit: curved leaf strips cut close to the painted outline, tubes, arcs. Colour channels: leaves r=AO g=sway b=flutter a=hue; bark r=AO g=moss b=kind a=sway
import json, os, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); RECT = json.load(open(HERE + '/leaf-rects.json')); V = lambda *a: np.array(a, float); PI = np.pi
unit = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
class Mesh:
    def __init__(s): s.p = []; s.n = []; s.u = []; s.c = []; s.i = []; s.nv = 0
    def add(s, p, n, u, c, i): s.p.append(p); s.n.append(n); s.u.append(u); s.c.append(np.clip(c, 0, 1)); s.i.append(np.asarray(i, int).reshape(-1, 3) + s.nv); s.nv += len(p); return s
    def cat(s): return [np.concatenate(a) for a in (s.p, s.n, s.u, s.c, s.i)]
    def tris(s): return sum(len(i) for i in s.i)
    def xf(s, m, R=None, t=(0, 0, 0), k=1, hue=0, sway=None):
        p, n, u, c, i = m.cat(); R = np.eye(3) if R is None else R; c = c.copy(); c[:, 3] = np.clip(c[:, 3] + hue, 0, 1)
        if sway is not None: c[:, 1] = np.clip(c[:, 1] * sway[0] + sway[1], 0, 1)
        return s.add(p @ R.T * k + np.array(t), n @ R.T, u, c, i)
def grid_idx(r, c, flip=False):
    a = np.arange(r * c).reshape(r, c); q = np.stack([a[:-1, :-1], a[:-1, 1:], a[1:, 1:], a[:-1, :-1], a[1:, 1:], a[1:, :-1]], -1).reshape(-1, 3); return q[:, ::-1] if flip else q
def grid_normals(P):
    du = np.gradient(P, axis=1); dv = np.gradient(P, axis=0); return unit(np.cross(du, dv))
def ry(a): c, s = np.cos(a), np.sin(a); return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
def rx(a): c, s = np.cos(a), np.sin(a); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
def rz(a): c, s = np.cos(a), np.sin(a); return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])
def arc(b, az, el, ln, bend, n, pw=1.2, yaw=0.):
    """points from b heading az (0 = +Z), elevation el, drooping by bend radians along the way"""
    s = np.linspace(0, 1, n + 1); m = (s[1:] + s[:-1]) / 2; e = el - bend * m ** pw; a = az + yaw * m; d = np.stack([np.sin(a) * np.cos(e), np.sin(e), np.cos(a) * np.cos(e)], 1) * ln / n; return np.vstack([b, b + np.cumsum(d, 0)])
def leaf(M, name, P, side, width=None, cols=2, fold=.25, sag=0., roll=0., ao=(1, 1), sway=(0, 1), flut=(0, 1), hue=.5, wave=0., t0=0., t1=1., seed=0, wmul=1., full=False, twist=0.):
    """drape atlas leaf `name` along the points P. side: rough sideways vector. width: full leaf width in metres (default from the painting)"""
    R = RECT[name]; P = np.asarray(P, float); n = len(P); ln = np.linalg.norm(np.diff(P, axis=0), axis=1).sum(); W = (width if width else ln * R['asp']) * wmul
    T = unit(np.gradient(P, axis=0)); s = np.broadcast_to(side, P.shape); s = unit(s - (s * T).sum(1, keepdims=True) * T); N = unit(np.cross(T, s)); t = np.linspace(0, 1, n); an = roll + twist * t; s, N = s * np.cos(an)[:, None] + N * np.sin(an)[:, None], N * np.cos(an)[:, None] - s * np.sin(an)[:, None]
    tt = t0 + (t1 - t0) * t; k = np.interp(tt, np.linspace(0, 1, len(R['p'])), R['p'])
    if n > 2: kk = np.array([max(k[max(0, i - 1):i + 2].max() if 0 < i < n - 1 else k[i], .04) for i in range(n)]); k = np.minimum(kk * 1.02, 1)
    if n == 2 or full: k = np.ones(n) if full else np.full(n, max(R['p']))
    x = np.linspace(-1, 1, cols + 1)[None, :] * k[:, None]; h = np.abs(x) * W / 2 * np.sin(fold) - sag * W * x * x; w = x * W / 2 * np.cos(fold)
    if wave: r = np.random.default_rng(seed); ph = r.random(2) * 6.28; h = h + wave * W * np.abs(x) * (np.sin(t[:, None] * 17 + ph[0] + (x > 0) * 2.) * .6 + .4 * np.sin(t[:, None] * 31 + ph[1] - (x > 0) * 1.3))
    G = P[:, None] + s[:, None] * w[..., None] + N[:, None] * h[..., None]; nn = grid_normals(G) if n > 1 else None
    if (nn * N[:, None]).sum() < 0: nn = -nn
    r = R['r']; u = np.stack([r[0] + r[2] * (x * .5 + .5), r[1] + r[3] * (1 - np.broadcast_to(tt[:, None], x.shape))], -1); L = lambda q: (q[0] + (q[1] - q[0]) * t)[:, None] * np.ones_like(x)
    c = np.stack([L(ao) * (1 - .12 * (1 - np.abs(x) / np.maximum(k[:, None], .05))), L(sway), L(flut) * (.6 + .4 * np.abs(x)), np.full_like(x, hue)], -1); ids = grid_idx(n, cols + 1); a, b_, c_ = G.reshape(-1, 3)[ids[0]]; fl = np.dot(np.cross(b_ - a, c_ - a), nn.reshape(-1, 3)[ids[0, 0]]) < 0
    return M.add(G.reshape(-1, 3), nn.reshape(-1, 3), u.reshape(-1, 2), c.reshape(-1, 4), ids[:, ::-1] if fl else ids)
def tube(M, P, rad, sides=6, rect=None, reps=1, vlen=1., ao=(1, 1), sway=(0, 0), moss=0., kind=0., hue=.5, bump=None, v0=0., cap=False):
    P = np.asarray(P, float); n = len(P); rad = np.broadcast_to(rad, n) if np.ndim(rad) else np.full(n, rad); T = unit(np.gradient(P, axis=0)); a = V(1, 0, 0) if abs(T[0][0]) < .8 else V(0, 0, 1); S = []; 
    for q in T: a = a - np.dot(a, q) * q; a /= np.linalg.norm(a); S.append(a)
    S = np.array(S); B = np.cross(T, S); th = np.linspace(0, 2 * PI, sides + 1); R = rad[:, None] * np.ones(sides + 1)
    if bump is not None: R = R * bump(np.linspace(0, 1, n)[:, None], th[None, :])
    G = P[:, None] + (S[:, None] * np.cos(th)[None, :, None] + B[:, None] * np.sin(th)[None, :, None]) * R[..., None]; du = np.stack([(np.roll(G[:, :-1], -1, 1) - np.roll(G[:, :-1], 1, 1))], 0)[0]; du = np.concatenate([du, du[:, :1]], 1); dv = np.gradient(G, axis=0); nn = unit(np.cross(du, dv)); 
    if (nn * (G - P[:, None])).sum() < 0: nn = -nn
    ln = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]; t = np.linspace(0, 1, n)[:, None] * np.ones(sides + 1)
    if rect: r = RECT[rect]['r']; u = np.stack([r[0] + r[2] * (.04 + .92 * np.abs(th / PI - 1))[None, :] * np.ones_like(t), r[1] + r[3] * (.02 + .96 * np.abs(((ln / max(vlen, 1e-6)) % 2) - 1))[:, None] * np.ones_like(t)], -1); c = np.stack([ao[0] + (ao[1] - ao[0]) * t, sway[0] + (sway[1] - sway[0]) * t, 0 * t, 0 * t + hue], -1)
    else: u = np.stack([th[None, :] / (2 * PI) * reps * np.ones_like(t), (v0 + ln / vlen)[:, None] * np.ones_like(t)], -1); up = np.clip(nn[..., 1] * .7 + .4, 0, 1); c = np.stack([ao[0] + (ao[1] - ao[0]) * t, np.clip(moss * (.35 + up), 0, 1), 0 * t + kind, sway[0] + (sway[1] - sway[0]) * t], -1)
    i = grid_idx(n, sides + 1); q = G.reshape(-1, 3)[i[len(i) // 2]]; m = np.cross(q[1] - q[0], q[2] - q[0]); i = i[:, ::-1] if np.dot(m, nn.reshape(-1, 3)[i[len(i) // 2, 0]]) < 0 else i
    return M.add(G.reshape(-1, 3), nn.reshape(-1, 3), u.reshape(-1, 2), c.reshape(-1, 4), i)
def pack(lib, path):
    """lib: name -> list of LOD Mesh. 16-bit positions and uvs in a box, 8-bit normals and colours"""
    blob = bytearray(); idx = {}
    for n, lods in lib.items():
        L = []
        for m in lods:
            p, nn, u, c, i = m.cat(); lo, hi = p.min(0), p.max(0); ex = np.maximum(hi - lo, 1e-6); ul, uh = u.min(0), u.max(0); ue = np.maximum(uh - ul, 1e-6); e = dict(o=len(blob), n=len(p), t=len(i), lo=[round(float(q), 5) for q in lo], ex=[round(float(q), 5) for q in ex], ul=[round(float(q), 6) for q in ul], ue=[round(float(q), 6) for q in ue])
            q = np.zeros((len(p), 8), np.uint16); q[:, :3] = np.round((p - lo) / ex * 65535); q[:, 4:6] = np.round((u - ul) / ue * 65535); b = np.zeros((len(p), 8), np.uint8); b[:, :3] = np.round(unit(nn) * 127 + 128).astype(np.uint8); b[:, 4:8] = np.round(c * 255)
            blob += np.concatenate([q[:, :3].tobytes() and np.frombuffer(q[:, [0, 1, 2]].tobytes(), np.uint8).reshape(-1, 6), np.frombuffer(q[:, [4, 5]].tobytes(), np.uint8).reshape(-1, 4), b[:, [0, 1, 2]], b[:, 4:8]], 1).tobytes()
            blob += b'\0' * (-len(blob) % 4); e['i'] = len(blob); blob += i.astype(np.uint16 if len(p) < 65536 else np.uint32).tobytes(); e['w'] = 2 if len(p) < 65536 else 4; blob += b'\0' * (-len(blob) % 4); L.append(e)
        idx[n] = L
    open(path + '.bin', 'wb').write(blob); json.dump(idx, open(path + '.json', 'w'), separators=(',', ':')); print(path, round(len(blob) / 1e6, 2), 'MB'); [print(f'  {n:14s}', [e['t'] for e in L], 'h', round(L[0]['lo'][1] + L[0]['ex'][1], 2)) for n, L in idx.items()]
