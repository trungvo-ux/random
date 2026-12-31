# Does the picture agree with the physics? Shoots rays through the built mesh and through the layout's boxes and compares where they land. Also counts rays that escape through holes.
import json, sys, os, numpy as np, bpy; from mathutils import Vector; from mathutils.bvhtree import BVHTree
W = '/opt/jungle/work/map/'; L = json.load(open(W + 'layout.json')); g = np.load(W + 'geo.npz'); k = g['kind'][g['t'][:, 0]]; P = [Vector(v) for v in g['p']]; tr = lambda m: BVHTree.FromPolygons(P, [tuple(map(int, t)) for t in g['t'][m]]); allm, shell = tr((k <= 1)), tr(k == 0); bx = [b for b in L['boxes'] if b['tag'] != 'clip']; lo = np.array([b['min'] for b in bx]); hi = np.array([b['max'] for b in bx]); r = np.random.default_rng(3)
for q in L['ramps']: lo = np.vstack([lo, q['min']]); hi = np.vstack([hi, q['max']]); bx.append(dict(id=q['id'], ramp=1))
def box(o, d):
    with np.errstate(divide='ignore', invalid='ignore'): a, b = (lo - o) / d, (hi - o) / d
    n, f = np.nanmax(np.minimum(a, b), 1), np.nanmin(np.maximum(a, b), 1); ok = (n <= f) & (f > 0) & (n > 0); i = np.where(ok, n, 1e9).argmin(); return (n[i], i, int(np.minimum(a, b)[i].argmax())) if ok[i] else (1e9, -1, 0)
Z = L['zones']; short = {}; deep = {}; esc = []; N = int(sys.argv[1]) if len(sys.argv) > 1 else 30000; c = 0
for _ in range(N):
    z = Z[r.integers(len(Z))]; o = np.array([r.uniform(z['min'][j], z['max'][j]) for j in (0, 1, 2)]); fl = max(z['min'][1], 0); o[1] = r.uniform(.15, 1.75) + (1.6 if z['name'] in ('A Site', 'Arcade') or z['name'] == 'Short' else 0)
    if ((o > lo - .06) & (o < hi + .06)).all(1).any(): continue
    d = r.standard_normal(3); d[1] *= .12; d /= np.linalg.norm(d); t, i, ax = box(o, d); h, n, f, tv = allm.ray_cast(Vector(o), Vector(d)); c += 1
    if h is None:
        if t < 1e8: esc.append((bx[i]['id'], (o + d * t).round(1).tolist()))
        continue
    if t > 1e8 or 'ramp' in bx[i]: continue
    e = (tv - t) * abs(d[ax]); id_ = bx[i]['id']; pt = o + d * (t if e > 0 else tv)
    if pt[1] > 2.4 + (1.6 if o[1] > 1.75 else 0): continue
    if e > .045: deep.setdefault(id_, []).append((round(float(e), 2), pt.round(1).tolist()))
    if e < -.075: hh = shell.ray_cast(Vector(o), Vector(d)); short.setdefault(('shell ' if hh[0] is not None and abs(hh[3] - tv) < .01 else 'prop ') + id_, []).append((round(float(e), 2), pt.round(1).tolist()))
print(c, 'rays; escaped', len(esc), esc[:6]); f = lambda D: [print('  ', k, len(v), v[0], v[-1]) for k, v in sorted(D.items(), key=lambda q: -len(q[1]))[:22]]
print('picture lies BEHIND the box by more than 4.5 cm:'); f(deep); print('picture stands in FRONT by more than 7.5 cm:'); f(short)
