import sys; sys.path[:0] = ['/opt/jungle/rept/py']
import time; t0 = time.time()
from caiman_sdf import *
from skimage.measure import marching_cubes
fast = '--fast' in sys.argv; k = 1.8 if fast else 1.
def axis(segs):
    out = [segs[0][0]]
    for a, b, h in segs: n = max(1, round((b - a) / (h * k))); out += list(np.linspace(a, b, n + 1)[1:])
    return np.array(out)
X = axis([(-.0045 * k, .0, .0045), (0, .17, .0034), (.17, .56, .0042)]); Y = axis([(-.022, .06, .0032), (.06, .46, .0038)]); Z = axis([(-2.57, -.75, .0058), (-.75, .70, .0045), (.70, .93, .0036), (.93, 1.47, .0026)])
print(len(X), len(Y), len(Z), len(X) * len(Y) * len(Z) / 1e6, 'M'); F = grid(X, Y, Z); print('grid', time.time() - t0)
F[0, :, :] = np.maximum(F[0, :, :], 0) + 0
G = F.copy(); G[0] = .01     # close the cut plane, dropped below
v, f, _, _ = marching_cubes(G, 0.); I = [np.interp(v[:, i], np.arange(len(a)), a) for i, a in enumerate((X, Y, Z))]; V = np.stack(I, 1)
c = V[f]; keep = ~(c[:, :, 0] < 1e-6).all(1) & (c[:, :, 0].max(1) > 1e-6); f = f[keep]
# snap to the mid plane and drop floaters
V[:, 0] = np.maximum(V[:, 0], 0)
import scipy.sparse as sp; from scipy.sparse.csgraph import connected_components
A = sp.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(len(V),) * 2); _, lab = connected_components(A, False); big = np.bincount(lab[f[:, 0]]).argmax(); f = f[lab[f[:, 0]] == big]
u, inv = np.unique(f, return_inverse=True); V = V[u]; f = inv.reshape(-1, 3); print('mc', len(V), len(f), time.time() - t0)
mid = V[:, 0] < 1e-6; P2, Nn = project(V, 2, False); P2[mid, 0] = 0; Nn[mid, 0] = 0
np.savez('/opt/jungle/rept/out/caiman_hi%s.npz' % ('_fast' if fast else ''), v=P2.astype(np.float32), f=f.astype(np.int32), n=Nn.astype(np.float32)); print('done', time.time() - t0)
