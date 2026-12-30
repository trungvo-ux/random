import sys; sys.path[:0] = ['/opt/jungle/rept/py']
import time; t0 = time.time()
from bakelib import *; import anaconda_sdf as A
from anaconda_sdf import *
from skimage.measure import marching_cubes
_s = A._s; OUT = '/home/user/random/jungle/assets/animals/'
# body tables and tiles
W_, H_, REP = 2048, 256, 8; h, g = tile(W_, H_, REP); px = COLS / (1 - BELLY) / W_; py = 1.2 * REP / H_; k = 1.0
dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * px); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * py); n = np.stack([-dx, -dy, np.ones_like(h)], -1); m = np.hypot(dx, dy)[..., None]; n[..., :2] /= (1 + .5 * m); n /= np.linalg.norm(n, axis=-1, keepdims=True)
save(OUT + 'anaconda_scales.webp', np.dstack([n[..., 0] * .5 + .5, n[..., 1] * .5 + .5, g]), 86)
PH = 2048; v = (np.arange(PH) + .5) / PH * ROWS; sm = np.interp(v, VT, _s); rm = np.interp(sm, _s, R); save(OUT + 'anaconda_c.webp', srgb(paint(256, PH, sm, rm)), 90)
# head
X = np.r_[-.0008, np.linspace(0, .062, 78)]; Y = np.linspace(-.092, .046, 170); Z = np.r_[np.linspace(-.0285, .03, 60)[:-1], np.linspace(.03, .176, 190)]; F = grid(X, Y, Z); F[0] = .001; cap = Z < -.0272; F[:, :, cap] = .001
v3, f, _, _ = marching_cubes(F, 0.); V = np.stack([np.interp(v3[:, i], np.arange(len(a)), a) for i, a in enumerate((X, Y, Z))], 1); c = V[f]; f = f[~(c[:, :, 0] < 1e-6).all(1) & (c[:, :, 0].max(1) > 1e-6) & ~(c[:, :, 2] < -.0262).all(1)]; V[:, 0] = np.maximum(V[:, 0], 0)
import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
q = sp.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(V),) * 2); _, lab = connected_components(q, False); f = f[lab[f[:, 0]] == np.bincount(lab[f[:, 0]]).argmax()]; u, inv = np.unique(f, return_inverse=True); V = V[u]; f = inv.reshape(-1, 3); print('mc', len(f), time.time() - t0)
v, f = decimate(V * 10, f, 4600); v /= 10; e = np.sort(np.r_[f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]], 1); u, c = np.unique(e, axis=0, return_counts=True); bd = np.unique(u[c == 1]); v[bd[v[bd, 0] < .0015], 0] = 0; v[:, 0] = np.maximum(v[:, 0], 0)
vm, idx, uvs = unwrap(v * 10, f, 1024, 5, max_cost=5., normal_deviation_weight=1., roundness_weight=.02); N = normals(v, f); N[v[:, 0] < 1e-8, 0] = 0; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-20; Vs, Ns = v[vm], N[vm]; T_ = tangents(Vs, idx, uvs, Ns)
S = 1024; I, Bc = raster(uvs, idx, S); m = I >= 0; P_ = interp(Vs, idx, I[m], Bc[m]); Ng = interp(Ns, idx, I[m], Bc[m]); Ng /= np.linalg.norm(Ng, axis=1, keepdims=True); out = np.zeros((len(P_), 9)); surface(P_, Ng, out); nm = encode_normal(out[:, 3:6], idx, I[m], Bc[m], Ns, T_)
def img(a): q = np.zeros((S, S, a.shape[-1]), np.float32); q[m] = a; return dilate(q, m, 8)
save(OUT + 'anaconda_head_c.webp', srgb(img(out[:, :3])), 88); save(OUT + 'anaconda_head_n.webp', img(nm) * .5 + .5, 88); from PIL import Image; save(OUT + 'anaconda_head_r.webp', np.asarray(Image.fromarray((img(out[:, 6:9]).clip(0, 1) * 255).astype(np.uint8)).resize((512, 512), Image.BOX)) / 255., 84)
# joint 0 head, 1 jaw, 2.. body; the page works out body weights from s, so the collar carries only head/jaw here
M = np.array([macro(*p) for p in Vs]); jw = np.array([(M[i, 1] if p[2] > .04 else mix(ss(-.004, -.026, p[1]) * ss(-.012, .03, p[2]) * .8, M[i, 1], ss(.026, .04, p[2]))) for i, p in enumerate(Vs)]); J = np.zeros((len(Vs), 4), int); J[:, 1] = 1; Wg = np.zeros((len(Vs), 4)); Wg[:, 0] = 1 - jw; Wg[:, 1] = jw
# needle teeth, raked back
P2, F2, C2, O2 = [], [], [], []
def tooth(p, d, L, r, back, b):
    d = np.array(d, float); d /= np.linalg.norm(d); base = len(P2); s = np.cross(d, [0, 0, 1.]); s /= np.linalg.norm(s); q = np.cross(d, s); nr, nl = 6, 4
    for i in range(nl + 1):
        t = i / nl; c = np.array(p) + d * L * t + np.array(back) * L * t * t; rr = r * (1 - t ** 1.5)
        for k in range(nr): a = k / nr * 6.2832; P2.append(c + (s * np.cos(a) + q * np.sin(a)) * rr); C2.append([.62, .56, .44, 0] if t > .25 else [.5, .34, .28, 0]); O2.append(b)
    for i in range(nl):
        for k in range(nr): a = base + i * nr + k; b_ = base + i * nr + (k + 1) % nr; F2.extend([[a, b_, a + nr], [b_, b_ + nr, a + nr]])
ro = lambda y, z: (HY + (y - HY) * CO - (z - HZ) * SO, HZ + (y - HY) * SO + (z - HZ) * CO); tw = lambda z: float(tab(HW, z, Za, Zb))
for i, z in enumerate(np.linspace(.160, .062, 13)):
    e = max(z - .146, 0) / .0245; L = mix(.0105, .0055, i / 12) * (1 if i else .8); x = tw(z) * (1 - e ** 2.2) ** (1 / 2.2) - .0068; tooth([x, float(tab(MU, z, Za, Zb)) + .0032, z - .002], [.02, -1, -.12], L, .00095, [0, 0, -.42], 0); y, zz = ro(float(tab(ML, z, Za, Zb)) - .0032, z - .003); tooth([x - .0012, y, zz], [.02, CO, SO - .12], L * .92, .0009, [0, .10, -.42], 1)
P2, F2, C2 = map(np.array, (P2, F2, C2)); J2 = np.zeros((len(P2), 4), int); J2[:, 0] = O2; W2 = np.zeros((len(P2), 4)); W2[:, 0] = 1
sec = lambda n: section(n).round(5).tolist(); kk = np.linspace(0, LEN, 600)
pack(OUT + 'anaconda.bin', dict(head=dict(position=Vs, normal=Ns, tangent=T_, uv=uvs, joints=J, weights=Wg, index=idx), teeth=dict(position=P2, normal=normals(P2, F2), color=C2, joints=J2, weights=W2, index=F2)),
     dict(open=OPEN, hinge=[HY, HZ], eye=[EX, EY, EZ, ER], len=LEN, radius=np.interp(kk, _s, R).round(5).tolist(), rows=np.interp(kk, _s, VT).round(3).tolist(), total=float(ROWS), rep=REP, cols=COLS, belly=BELLY, section=sec(32), sectionLod=sec(16)))
print('rows', ROWS, 'head tris', 2 * len(idx), 'teeth', 2 * len(F2), 'total', time.time() - t0)
np.savez('/opt/jungle/rept/out/snake.npz', v=V, f=np.asarray(inv.reshape(-1, 3)))
