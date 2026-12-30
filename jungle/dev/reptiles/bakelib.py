"""Decimate, unwrap, rasterise, tangent frames, packed output. Shared by the caiman and the snake's head."""
import sys; sys.path[:0] = ['/opt/jungle/rept/py']
from nb import *
import json
def decimate(V, F, tris, scale=None):
    import bpy
    S = V * 1. if scale is None else scale(V)
    bpy.ops.wm.read_factory_settings(use_empty=True); me = bpy.data.meshes.new('m'); me.from_pydata(S.tolist(), [], F.tolist()); o = bpy.data.objects.new('m', me); bpy.context.collection.objects.link(o)
    # carry the unscaled positions through the collapse as an attribute-free lookup: nearest source vertex
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = tris / len(F); m.use_collapse_triangulate = True; dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg).to_mesh()
    v = np.empty(len(e.vertices) * 3); e.vertices.foreach_get('co', v); v = v.reshape(-1, 3); e.calc_loop_triangles(); f = np.empty(len(e.loop_triangles) * 3, np.int32); e.loop_triangles.foreach_get('vertices', f); f = f.reshape(-1, 3)
    if scale is not None:
        from scipy.spatial import cKDTree
        T = cKDTree(S); d, i = T.query(v, k=4); w = 1 / (d + 1e-7); w /= w.sum(1, keepdims=True); v = (V[i] * w[..., None]).sum(1)
    return v, f
def unwrap(P, F, size, pad, texels=0, iters=2, **kw):
    import xatlas
    from scipy.spatial import cKDTree
    c = xatlas.ChartOptions(); c.max_iterations = iters
    for k, v in kw.items(): setattr(c, k, v)
    area = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1).sum() / 2; hi = size / area ** .5 * .92; best = None
    for i in range(14):
        a = xatlas.Atlas(); a.add_mesh(P.astype(np.float32), F.astype(np.uint32)); p = xatlas.PackOptions(); p.resolution = size; p.padding = pad; p.bilinear = True; p.bruteForce = size <= 1024; p.create_image = False; p.texels_per_unit = hi; a.generate(c, p)
        if a.atlas_count == 1 and max(a.width, a.height) <= size: break
        hi *= .955
    vm, idx, uv = a[0]; print('atlas', a.width, a.height, 'charts', a.chart_count, 'use', round(a.utilization, 3), 'texels/unit', round(hi), flush=True)
    uv = uv * [a.width, a.height] / size; return vm, idx.astype(np.int32), uv
def normals(V, F, weld=None):
    a, b, c = V[F[:, 0]], V[F[:, 1]], V[F[:, 2]]; n = np.cross(b - a, c - a); N = np.zeros_like(V)
    ln = np.linalg.norm(n, axis=1, keepdims=True) + 1e-20; nu = n / ln
    for i in range(3):
        p, q, r = V[F[:, i]], V[F[:, (i + 1) % 3]], V[F[:, (i + 2) % 3]]; u = q - p; w = r - p; ang = np.arccos(np.clip((u * w).sum(1) / (np.linalg.norm(u, axis=1) * np.linalg.norm(w, axis=1) + 1e-20), -1, 1)); np.add.at(N, F[:, i], nu * ang[:, None])
    if weld is not None: W = np.zeros((weld.max() + 1, 3)); np.add.at(W, weld, N); N = W[weld]
    return N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-20)
def tangents(V, F, UV, N, weld=None):
    e1 = V[F[:, 1]] - V[F[:, 0]]; e2 = V[F[:, 2]] - V[F[:, 0]]; d1 = UV[F[:, 1]] - UV[F[:, 0]]; d2 = UV[F[:, 2]] - UV[F[:, 0]]; det = d1[:, 0] * d2[:, 1] - d2[:, 0] * d1[:, 1]; det = np.where(abs(det) < 1e-14, 1e-14, det)
    t = (e1 * d2[:, 1:2] - e2 * d1[:, 1:2]) / det[:, None]; b = (e2 * d1[:, 0:1] - e1 * d2[:, 0:1]) / det[:, None]; ar = abs(det)[:, None]; T = np.zeros_like(V); B = np.zeros_like(V)
    for i in range(3): np.add.at(T, F[:, i], t * ar); np.add.at(B, F[:, i], b * ar)
    T = T - N * (T * N).sum(1, keepdims=True); l = np.linalg.norm(T, axis=1, keepdims=True); alt = np.cross(N, [0, 1, .01]); T = np.where(l > 1e-12, T / (l + 1e-20), alt / (np.linalg.norm(alt, axis=1, keepdims=True) + 1e-9)); w = np.where((np.cross(N, T) * B).sum(1) < 0, -1., 1.)
    return np.c_[T, w]
@njit(cache=True)
def raster(UV, F, S):
    """face index and barycentrics per texel; uv v runs down the image (flipY = false)"""
    I = np.full((S, S), -1, np.int32); B = np.zeros((S, S, 2), np.float32)
    for f in range(len(F)):
        a = UV[F[f, 0]] * S; b = UV[F[f, 1]] * S; c = UV[F[f, 2]] * S; d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
        if abs(d) < 1e-12: continue
        x0 = max(int(min(a[0], b[0], c[0]) - 1), 0); x1 = min(int(max(a[0], b[0], c[0]) + 2), S - 1); y0 = max(int(min(a[1], b[1], c[1]) - 1), 0); y1 = min(int(max(a[1], b[1], c[1]) + 2), S - 1)
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                px = x + .5 - a[0]; py = y + .5 - a[1]; u = (px * (c[1] - a[1]) - (c[0] - a[0]) * py) / d; v = ((b[0] - a[0]) * py - px * (b[1] - a[1])) / d
                if u >= -1e-4 and v >= -1e-4 and u + v <= 1.0001: I[y, x] = f; B[y, x, 0] = u; B[y, x, 1] = v
    return I, B
def dilate(img, mask, n):
    img = img.copy(); m = mask.copy()
    from scipy.ndimage import distance_transform_edt
    d, ix = distance_transform_edt(~m, return_indices=True); return img[ix[0], ix[1]]
def interp(A, F, I, B): f = F[I]; u, v = B[..., 0:1], B[..., 1:2]; return A[f[..., 0]] * (1 - u - v) + A[f[..., 1]] * u + A[f[..., 2]] * v
def encode_normal(No, F, I, B, N, T):
    n = interp(N, F, I, B); n /= np.linalg.norm(n, axis=-1, keepdims=True) + 1e-20; t = interp(T[:, :3], F, I, B); t /= np.linalg.norm(t, axis=-1, keepdims=True) + 1e-20
    bv = np.cross(N, T[:, :3]) * T[:, 3:4]; b = interp(bv, F, I, B); b /= np.linalg.norm(b, axis=-1, keepdims=True) + 1e-20
    M = np.stack([t, b, n], -1); c = np.linalg.solve(M + 1e-6 * np.eye(3), No[..., None])[..., 0]; c /= np.linalg.norm(c, axis=-1, keepdims=True) + 1e-20; c[..., 2] = np.maximum(c[..., 2], .08); c /= np.linalg.norm(c, axis=-1, keepdims=True); return c
def srgb(c): c = np.clip(c, 0, 1); return np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
def save(path, a, q):
    from PIL import Image; import os
    im = Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)); im.save(path, quality=q, method=6, **({'exact': True} if a.shape[-1] == 4 else {})); print(path.split('/')[-1], im.size, round(os.path.getsize(path) / 1024), 'KB', flush=True)
def pack(path, meshes, extra):
    """meshes: name -> dict of arrays. position i16 in a box, normal/tangent i8, uv u16, skin u8, index u16/u32"""
    head = dict(extra=extra, meshes={}); blob = bytearray()
    def put(a, n): 
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(a.tobytes()); return dict(o=o, n=int(a.size), t=a.dtype.name, s=n)
    for k, m in meshes.items():
        lo, hi = m['position'].min(0), m['position'].max(0); h = dict(lo=lo.tolist(), hi=hi.tolist(), a={}); head['meshes'][k] = h
        h['a']['position'] = put(np.round((m['position'] - lo) / (hi - lo) * 65535).astype(np.uint16), 3)
        for a, n in (('normal', 3), ('tangent', 4)): 
            if a in m: h['a'][a] = put(np.round(np.clip(m[a], -1, 1) * 32767).astype(np.int16), n)
        if 'uv' in m: h['a']['uv'] = put(np.round(np.clip(m['uv'], 0, 1) * 65535).astype(np.uint16), 2)
        if 'color' in m: h['a']['color'] = put(np.round(np.clip(m['color'], 0, 1) * 255).astype(np.uint8), 4)
        if 'joints' in m: h['a']['skinIndex'] = put(m['joints'].astype(np.uint8), 4); w = np.round(m['weights'] * 255).astype(int); w[:, 0] += 255 - w.sum(1); h['a']['skinWeight'] = put(w.astype(np.uint8), 4)
        h['index'] = put(m['index'].ravel().astype(np.uint16 if len(m['position']) < 65536 else np.uint32), 1)
    while len(blob) % 4: blob.append(0)
    j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(path, 'wb').write(np.array([len(j)], np.uint32).tobytes() + j + blob); print(path.split('/')[-1], round((len(j) + len(blob)) / 1024), 'KB')
