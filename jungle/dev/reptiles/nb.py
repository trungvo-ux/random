"""Shared numba helpers: signed distances, noise, cell patterns. Everything is per point so the mesher and the baker call the same code."""
import os; os.environ.setdefault('NUMBA_NUM_THREADS', '2'); os.environ.setdefault('NUMBA_CACHE_DIR', '/opt/jungle/rept/nbcache')
import numpy as np, math
from numba import njit, prange
J = dict(fastmath=True, cache=True, inline='never')
@njit(**J)
def clamp(v, a, b): return a if v < a else b if v > b else v
@njit(**J)
def ss(a, b, v):
    t = (v - a) / (b - a); t = 0. if t < 0 else 1. if t > 1 else t; return t * t * (3 - 2 * t)
@njit(**J)
def mix(a, b, t): return a + (b - a) * t
@njit(**J)
def smin(a, b, k):
    h = k - abs(a - b)
    if h <= 0: return min(a, b)
    h /= k; return min(a, b) - h * h * h * k / 6.
@njit(**J)
def smax(a, b, k): return -smin(-a, -b, k)
@njit(**J)
def gauss(x, s): return math.exp(-(x / s) ** 2)
@njit(**J)
def tab(T, z, z0, z1):
    u = (z - z0) / (z1 - z0) * (T.shape[0] - 1); u = clamp(u, 0., T.shape[0] - 1.001); i = int(u); f = u - i; return T[i] * (1 - f) + T[i + 1] * f
@njit(**J)
def seg(px, py, pz, ax, ay, az, bx, by, bz):
    """distance to segment, parameter"""
    dx = bx - ax; dy = by - ay; dz = bz - az; qx = px - ax; qy = py - ay; qz = pz - az
    t = clamp((qx * dx + qy * dy + qz * dz) / (dx * dx + dy * dy + dz * dz + 1e-12), 0., 1.)
    return math.sqrt((qx - dx * t) ** 2 + (qy - dy * t) ** 2 + (qz - dz * t) ** 2), t
@njit(**J)
def cone(px, py, pz, ax, ay, az, ra, bx, by, bz, rb):
    d, t = seg(px, py, pz, ax, ay, az, bx, by, bz); return d - (ra + (rb - ra) * t)
@njit(**J)
def ell(px, py, pz, cx, cy, cz, rx, ry, rz):
    x = px - cx; y = py - cy; z = pz - cz
    a = math.sqrt((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2); b = math.sqrt((x / rx / rx) ** 2 + (y / ry / ry) ** 2 + (z / rz / rz) ** 2)
    return a * (a - 1) / (b + 1e-9) if a > 1e-6 else -min(rx, ry, rz)
@njit(**J)
def tri(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz):
    """unsigned distance to a triangle"""
    bax = bx - ax; bay = by - ay; baz = bz - az; cbx = cx - bx; cby = cy - by; cbz = cz - bz; acx = ax - cx; acy = ay - cy; acz = az - cz
    nx = bay * acz - baz * acy; ny = baz * acx - bax * acz; nz = bax * acy - bay * acx
    def side(ex, ey, ez, qx, qy, qz): return (ey * nz - ez * ny) * qx + (ez * nx - ex * nz) * qy + (ex * ny - ey * nx) * qz
    s = np.sign(side(bax, bay, baz, px - ax, py - ay, pz - az)) + np.sign(side(cbx, cby, cbz, px - bx, py - by, pz - bz)) + np.sign(side(acx, acy, acz, px - cx, py - cy, pz - cz))
    if abs(s) < 2.5: return min(seg(px, py, pz, ax, ay, az, bx, by, bz)[0], seg(px, py, pz, bx, by, bz, cx, cy, cz)[0], seg(px, py, pz, cx, cy, cz, ax, ay, az)[0])
    return abs(nx * (px - ax) + ny * (py - ay) + nz * (pz - az)) / math.sqrt(nx * nx + ny * ny + nz * nz + 1e-18)
@njit(**J)
def h3(i, j, k):
    n = np.uint32(i * 374761393 + j * 668265263 + k * 1274126177); n = np.uint32((n ^ (n >> np.uint32(13))) * np.uint32(1274126177)); return np.float64(n ^ (n >> np.uint32(16))) / 4294967296.
@njit(**J)
def n3(x, y, z):
    i = math.floor(x); j = math.floor(y); k = math.floor(z); f = x - i; g = y - j; h = z - k; i = int(i); j = int(j); k = int(k)
    u = f * f * f * (f * (f * 6 - 15) + 10); v = g * g * g * (g * (g * 6 - 15) + 10); w = h * h * h * (h * (h * 6 - 15) + 10)
    a = mix(mix(h3(i, j, k), h3(i + 1, j, k), u), mix(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v)
    b = mix(mix(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), mix(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v)
    return mix(a, b, w) * 2 - 1
@njit(**J)
def fbm(x, y, z, o):
    s = 0.; a = 1.; t = 0.
    for i in range(o): s += n3(x, y, z) * a; t += a; a *= .5; x = x * 2.03 + 11.7; y = y * 2.03 - 5.3; z = z * 2.03 + 3.1
    return s / t
@njit(**J)
def vor2(x, y, jit, seed):
    """hex-ish jittered cells: distance to the nearest border, cell hash, distance to centre"""
    i0 = int(math.floor(x)); j0 = int(math.floor(y)); d1 = 1e9; cx = 0.; cy = 0.; ih = 0; jh = 0
    for j in range(j0 - 2, j0 + 3):
        for i in range(i0 - 2, i0 + 3):
            qx = i + .5 + (.5 if j & 1 else 0.) - .25 + (h3(i, j, seed) - .5) * jit; qy = j + .5 + (h3(i, j, seed + 7) - .5) * jit; d = (qx - x) ** 2 + (qy - y) ** 2
            if d < d1: d1 = d; cx = qx; cy = qy; ih = i; jh = j
    e = 1e9
    for j in range(jh - 2, jh + 3):
        for i in range(ih - 2, ih + 3):
            if i == ih and j == jh: continue
            qx = i + .5 + (.5 if j & 1 else 0.) - .25 + (h3(i, j, seed) - .5) * jit; qy = j + .5 + (h3(i, j, seed + 7) - .5) * jit
            nx = qx - cx; ny = qy - cy; l = math.sqrt(nx * nx + ny * ny) + 1e-9; v = ((qx + cx) * .5 - x) * nx / l + ((qy + cy) * .5 - y) * ny / l
            if v < e: e = v
    return e, h3(ih, jh, seed + 3), math.sqrt(d1)
@njit(**J)
def vor3(x, y, z, jit, seed):
    i0 = int(math.floor(x)); j0 = int(math.floor(y)); k0 = int(math.floor(z)); d1 = 1e9; cx = 0.; cy = 0.; cz = 0.; ih = 0; jh = 0; kh = 0
    for k in range(k0 - 1, k0 + 2):
        for j in range(j0 - 1, j0 + 2):
            for i in range(i0 - 1, i0 + 2):
                qx = i + .5 + (h3(i, j, k * 17 + seed) - .5) * jit; qy = j + .5 + (h3(i, j, k * 17 + seed + 5) - .5) * jit; qz = k + .5 + (h3(i, j, k * 17 + seed + 9) - .5) * jit
                d = (qx - x) ** 2 + (qy - y) ** 2 + (qz - z) ** 2
                if d < d1: d1 = d; cx = qx; cy = qy; cz = qz; ih = i; jh = j; kh = k
    e = 1e9
    for k in range(kh - 1, kh + 2):
        for j in range(jh - 1, jh + 2):
            for i in range(ih - 1, ih + 2):
                if i == ih and j == jh and k == kh: continue
                qx = i + .5 + (h3(i, j, k * 17 + seed) - .5) * jit; qy = j + .5 + (h3(i, j, k * 17 + seed + 5) - .5) * jit; qz = k + .5 + (h3(i, j, k * 17 + seed + 9) - .5) * jit
                nx = qx - cx; ny = qy - cy; nz = qz - cz; l = math.sqrt(nx * nx + ny * ny + nz * nz) + 1e-9
                v = ((qx + cx) * .5 - x) * nx / l + ((qy + cy) * .5 - y) * ny / l + ((qz + cz) * .5 - z) * nz / l
                if v < e: e = v
    return e, h3(ih, jh, kh * 17 + seed + 3), math.sqrt(d1)
