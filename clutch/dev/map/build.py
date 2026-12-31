# Builds the whole map from layout.json into work/map/geo.npz (for baking) and assets/map/map.bin + map.json. See build.sh.
import sys, os, json, time; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from shell import *; from props import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); WORK = '/opt/jungle/work/map/'; OUT = ROOT + '/assets/map/'
Ly = json.load(open(WORK + 'layout.json')); BX = Ly['boxes']; byid = {b['id']: b for b in BX}; rng = R(7); T0 = time.time()
def say(*a): print(f'{time.time() - T0:5.1f}', *a, flush=True)
# ---------- who is a wall and who is a thing ----------
TALL = lambda b: b.get('style') == 'well' and b['max'][1] - b['min'][1] > 1.6
THING = {'crate', 'saltcrate', 'pallet', 'stall', 'cart', 'truckbed', 'well', 'sandbags', 'trough', 'screen', 'railpanel', 'leaf'}
def is_thing(b): return b['tag'] != 'clip' and not TALL(b) and (b.get('style') in THING or b['tag'] in ('crate', 'door') or b['mat'] == 'sandbag' or b['tag'] == 'prop')
solids = [b for b in BX if b['tag'] != 'clip' and not is_thing(b)]; things = [b for b in BX if is_thing(b)]
BND = Ly['bounds']; X0, X1, Z0, Z1 = BND['min'][0], BND['max'][0], BND['min'][2], BND['max'][2]
# ---------- looks ----------
CREAM, OCHRE, ROSE, WHITE, SPICE, BLUE, SAND_, EARTH, MINT = (1.02, .93, .78), (1.0, .80, .56), (1.0, .82, .68), (1.06, 1.02, .95), (.98, .68, .46), (.60, .74, .80), (.98, .86, .68), (.90, .72, .53), (.72, .82, .72)
TINT = {'h_yard_n': OCHRE, 'h_saltroad_s': WHITE, 'h_market_s': ROSE, 'h_spice': SPICE, 'ld_w': CREAM, 'ld_e': CREAM, 'h_long_s': WHITE, 'h_long_w': SAND_, 'h_mid_e': CREAM, 'h_mid_w': ROSE, 'h_saltoffice': WHITE, 'h_dyer': BLUE, 'h_weavers': SAND_, 'h_dspawn_w': OCHRE}
DADO = {'h_yard_n': (.62, .36, .24), 'h_saltroad_s': (.42, .55, .60), 'h_market_s': (.62, .36, .26), 'h_mid_e': (.70, .45, .29), 'h_mid_w': (.40, .50, .46), 'h_saltoffice': (.36, .52, .60), 'h_long_s': (.72, .50, .32), 'h_weavers': (.66, .42, .28)}
DADO = {k: tuple(np.array(v) ** .68) for k, v in DADO.items()}
def tint_of(i):
    for k, v in TINT.items():
        if i == k or i.startswith(k + '_'): return v
    return [CREAM, OCHRE, SAND_, ROSE][int(h01(i) * 4)]
def base_of(i): return next((k for k in DADO if i == k or i.startswith(k + '_')), None)
# A look: (name, chip size, layer A, layer B, tint, second-layer amount, mode, density scale)
def look(b, ax, sg):
    st, m, i, tag = b.get('style', ''), b['mat'], b['id'], b['tag']; top = b['max'][1]
    if ax == 1 and sg > 0 and tag != 'floor' and b['min'][1] <= 5 and top >= 4: return ('rooftop', 0, 'plaster', 'sand', (.85, .75, .6), .5, 0, .2)
    if st == 'step' and m == 'wood': return ('wood', .012, 'timber', 'dirt', (1.0, .88, .74), .2, 0, 1)
    if m == 'wood': return ('wood', .012, 'timber', 'dirt', (.92, .80, .68), .1, 0, 1)
    if m == 'sheet': return ('sheet', .004, 'sheet', 'rust', (.60, .74, .62), .42, 0, .7) if ax == 1 else ('sheet', .004, 'sheet', 'rust', (.8, .82, .78), .5, 0, .6)
    if st == 'step' and m != 'wood': return ('step', .028, 'ashlar', 'sand', (1.08, 1.02, .94), .34 if ax == 1 else .22, 1 if ax == 1 else 0, 1.2)
    if tag == 'floor':
        if ax == 1 and sg > 0:
            if m == 'dirt': return ('dirt', 0, 'dirt', 'sand', (1, .98, .95), .5, 1, 1)
            if i == 'longdoors_floor': return ('tiles', 0, 'tile', 'dirt', (.92, .92, .92), .5, 1, 1)
            return ('flag', .02, 'flag', 'sand', (1.06, .98, .88) if m == 'tile' else (1, .97, .92), .38 if m == 'tile' else .34, 1, 1)
        return ('kerb', .03, 'ashlar', 'sand', (1.02, .96, .88), .25, 0, 1)
    if m == 'stone':
        if i == 'cistern_mass' or i.startswith('cistern_col'): return ('cistern', .05, 'ashlar', 'mudbrick', (.92, .88, .82), .22, 0, 1)
        if st == 'khan' or i.startswith(('khan', 'short_', 'A_')): return ('khan', .03, 'ashlar', 'sand', (1.06, 1.0, .92), .12, 0, 1)
        if st == 'house': return ('khan', .03, 'ashlar', 'plaster', (1.0, .95, .88), .3, 0, 1)
        return ('stone', .035, 'ashlar', 'dirt', (.98, .92, .84), .14, 0, 1)
    if m == 'brick':
        if st == 'perimeter': return ('town', .05, 'plaster', 'mudbrick', EARTH, .36, 0, .8)
        if st == 'house': return ('tannery', .05, 'plaster', 'mudbrick', (.95, .74, .52), .38, 0, 1)
        return ('ware', .03, 'plaster', 'mudbrick', (1.0, .95, .86), .50, 0, 1)
    if i.endswith('~d'): k = base_of(i[:-2]); return ('dado_' + k, .035, 'plaster', 'mudbrick', DADO[k], .24, 0, 1)
    return ('pl_' + str(tint_of(i)), .045, 'plaster', 'mudbrick', tint_of(i), .17 + .14 * h01(i, 'w'), 0, 1)
# painted dado: cut the plaster houses at shoulder height so the lower band has its own colour
sol2 = []
for b in solids:
    if b['mat'] == 'plaster' and b['min'][1] == 0 and b['max'][1] > 3 and base_of(b['id']):
        lo = dict(b, id=b['id'] + '~d', max=[b['max'][0], 1.32, b['max'][2]]); hi = dict(b, min=[b['min'][0], 1.32, b['min'][2]]); sol2 += [lo, hi]
    else: sol2.append(b)
# extra storeys set back on the roofs: only for the skyline, well above anything a bullet meets
attic = []
for b in solids:
    w, d = b['max'][0] - b['min'][0], b['max'][2] - b['min'][2]; i = b['id']
    if b.get('style') not in ('house', 'shop', 'khan', 'warehouse') or b['tag'] != 'wall' or min(w, d) < 3.4 or b['max'][1] < 6: continue
    r = R(int(h01(i, 'attic') * 1e6)); n = 1 + int(max(w, d) / 9)
    for k in range(n):
        L_ = w if w > d else d; a0 = (k + .12 + .2 * r.random()) * L_ / n; a1 = min(a0 + 2.6 + 2.6 * r.random(), (k + .95) * L_ / n); g = .7 + .5 * r.random(); hh = 1.9 + 1.6 * r.random()
        if a1 - a0 < 1.8: continue
        x0, x1, z0, z1 = (b['min'][0] + a0, b['min'][0] + a1, b['min'][2] + g, b['max'][2] - g) if w > d else (b['min'][0] + g, b['max'][0] - g, b['min'][2] + a0, b['min'][2] + a1)
        attic.append({'id': i + '^' + str(k), 'min': [round(x0, 1), b['max'][1], round(z0, 1)], 'max': [round(x1, 1), round(b['max'][1] + hh, 1), round(z1, 1)], 'mat': 'plaster', 'tag': 'attic', 'style': 'attic'})
def style(b, ax, sg):
    if b['tag'] == 'attic': return ('attic', 0, 'plaster', 'mudbrick', [CREAM, OCHRE, WHITE, SAND_, ROSE][int(h01(b['id']) * 5)], .26, 0, .5 if ax != 1 else .2)
    return look(b, ax, sg)
# stairs become real steps; the players' invisible slope runs through the middle of every riser
steps = []
for q in Ly['ramps']:
    a, bb, rise = q['min'], q['max'], q['max'][1] - q['min'][1]; n = max(2, round(rise / .2)); ax = 0 if q['dir'][1] == 'x' else 2; up = q['dir'][0] == '+'
    for k in range(n):
        lo, hi = list(a), list(bb); d = (bb[ax] - a[ax]) / n; hi[1] = round(a[1] + (k + .5) * rise / n, 4); lo[1] = round(a[1] + (k - .5) * rise / n, 4) if k else a[1]
        if up: lo[ax] = round(a[ax] + k * d, 4)
        else: hi[ax] = round(bb[ax] - k * d, 4)
        steps.append({'id': q['id'] + '_' + str(k), 'min': lo, 'max': hi, 'mat': q['mat'], 'tag': 'floor', 'style': 'step'})
S = Shell(sol2 + attic + steps, style)
def outside(b, ax, sg, m):
    if ax == 1 and sg < 0 and m[1] < 0: return True
    return m[0] < X0 + .01 and ax == 0 and sg < 0 or m[0] > X1 - .01 and ax == 0 and sg > 0 or m[2] < Z0 + .01 and ax == 2 and sg < 0 or m[2] > Z1 - .01 and ax == 2 and sg > 0
P_ = []                                                               # finished props, vertex lit: (Part, tag)
DEC = []                                                              # decals: (kind, centre, normal axis frame, w, h, tint)
def place(part, x, y, z, rot=0, tag='prop'):
    if part is not None: P_.append((part.rot(ry=rot).move(x, y, z), tag))
# ---------- facades: windows, doors, beams, copings ----------
def face_frame(ax, sg, plane, u, v):                                    # wall point and yaw so that local +z leaves the wall
    q = np.zeros(3); U, V = AX[ax]; q[ax] = plane; q[U] = u; q[V] = v; return q, {(0, 1): np.pi / 2, (0, -1): -np.pi / 2, (2, 1): 0., (2, -1): np.pi}[(ax, sg)]
keep = []                                                             # rectangles on walls already used, so nothing overlaps: (ax, sg, plane, u0, u1, v0, v1)
for p in Ly['props']:
    if p['kind'] in ('awning', 'dish', 'ac', 'rug', 'lamp', 'sign', 'shutter', 'poster', 'crane'):
        a = p.get('rot', 0); ax = 0 if abs(np.sin(a)) > .7 else 2; sg = 1 if (np.sin(a) if ax == 0 else np.cos(a)) > 0 else -1; u = p['z'] if ax == 0 else p['x']; w = {'awning': 1.3, 'rug': .8, 'dish': .6, 'ac': .6, 'sign': .8, 'crane': .5}.get(p['kind'], .4); keep.append((ax, sg, None, u - w, u + w, p['y'] - (2.2 if p['kind'] == 'rug' else .7), p['y'] + .9, p['x'], p['z']))
def free(ax, sg, plane, u0, u1, v0, v1):
    for k in keep:
        if k[0] == ax and k[1] == sg and (abs(k[2] - plane) < .3 if k[2] is not None else abs((k[7] if ax == 0 else k[8]) - plane) < .4) and u0 < k[4] and u1 > k[3] and v0 < k[6] and v1 > k[5]: return False
    return True
def tile_ok(ax, u0, u1): return np.floor((u0 - .05) / TILE) == np.floor((u1 + .05) / TILE)
def recess(ax, sg, plane, u0, u1, v0, v1, depth, lk, back, r, arch=0.):
    """Open box behind a hole in the wall, facing out. back: Part maker or colour"""
    w, h = u1 - u0, v1 - v0; q, ry = face_frame(ax, sg, plane, (u0 + u1) / 2, v0); b = box(-w / 2, 0, -depth, w / 2, h, 0, .0, faces='xXyY'); b.n *= -1; b.t = b.t[:, ::-1]; m = lambda p, t=lk[4], a=.22: p.mat(lk[2], lk[3], np.array(t) * .97, a, 2).shift(*(r.random(2) * 9)); g = [m(b)]
    if arch: g.append(m(spandrel(w, h, arch, depth, -.004)))
    g.append(back(w, h).move(0, 0, -depth)); place(join(g), *q, ry, 'win')
def spandrel(w, h, rise, depth, front=0., pointed=True, n=9, both=False):
    """Fills the upper corners of a w x h opening so that its head becomes an arch. Local: x across, y up from the sill, front face at z = front, going back"""
    y0 = h - rise; t = np.linspace(0, 1, n + 1); xs = -w / 2 * (1 - t)
    ys = y0 + rise * (np.sqrt(np.clip(1 - (1 - t) ** 2, 0, 1)) if not pointed else np.clip(np.sqrt(np.clip(1.5625 - (1.25 - t * 1.0 - .0) ** 2 * 1.0, 0, 9)) / np.sqrt(1.5625 - .0625), 0, 1) * 1.0 if False else (np.sin(t * np.pi / 2) ** .72) * (.86 + .14 * t))
    P, N, U, T = [], [], [], []
    for sx in (1, -1):
        for z, nz in ((front, 1),) + (((-depth - front, -1),) if both else ()):
            k = len(P)
            for x, y in zip(xs, ys): P += [(sx * x, y, z), (sx * x, h + .0, z)]; N += [(0, 0, nz)] * 2; U += [(sx * x, y), (sx * x, h)]
            for i in range(n): T += [[k + 2 * i, k + 2 * i + 2, k + 2 * i + 3], [k + 2 * i, k + 2 * i + 3, k + 2 * i + 1]]
        k = len(P); dx, dy = np.gradient(xs), np.gradient(ys); l = np.hypot(dx, dy); s = np.concatenate([[0], np.cumsum(np.hypot(np.diff(xs), np.diff(ys)))])
        for i, (x, y) in enumerate(zip(xs, ys)): nn = (sx * dy[i] / l[i], -dx[i] / l[i], 0); P += [(sx * x, y, front), (sx * x, y, -depth - (front if both else 0))]; N += [nn] * 2; U += [(0, s[i]), (depth, s[i])]
        for i in range(n): T += [[k + 2 * i, k + 2 * i + 2, k + 2 * i + 3], [k + 2 * i, k + 2 * i + 3, k + 2 * i + 1]]
    return fix(Part(P, N, U, T))
dark = lambda w, h: box(-w / 2, 0, -.02, w / 2, h, 0, .0, faces='Z').mat('steel', 'dirt', (.045, .04, .035), 0, 3)
SH = {'h_yard_n': 'green', 'h_saltroad_s': 'blue', 'h_market_s': 'teal', 'h_spice': 'blue', 'h_long_s': 'blue', 'h_long_w': 'brown', 'h_mid_e': 'green', 'h_mid_w': 'teal', 'h_saltoffice': 'blue', 'h_dyer': 'white', 'h_weavers': 'brown', 'h_dspawn_w': 'green', 'h_guard': 'brown', 'h_tannery': 'brown'}
stats = dict(win=0, door=0, viga=0, coping=0)
for b in solids:
    st = b.get('style', ''); i = b['id']; top = b['max'][1]
    if st not in ('house', 'shop', 'khan', 'warehouse', 'gatehouse', 'perimeter') or b['tag'] != 'wall' or top < 5: continue
    for ax, sg in ((0, 1), (0, -1), (2, 1), (2, -1)):
        U = AX[ax][0]; plane = b['max'][ax] if sg > 0 else b['min'][ax]; a0, a1 = b['min'][U], b['max'][U]; L_ = a1 - a0; r = R(int(h01(i, ax, sg) * 1e7)); lk = look(b, ax, sg)
        if (plane < (X0, 0, Z0)[ax] + .5 or plane > (X1, 0, Z1)[ax] - .5) or L_ < 1.6: continue
        col = SH.get(next((k for k in SH if i.startswith(k)), ''), ['brown', 'blue', 'green', 'teal'][r.integers(4)])
        # doors and shop fronts at street level
        if st in ('house', 'shop') and L_ > 3:
            n = max(1, int(L_ / (4.6 if st == 'shop' else 6.5)))
            for k in range(n):
                u = a0 + (k + .3 + .4 * r.random()) * L_ / n; w = 1.0 + (.5 * r.random() if st == 'house' else .9); h = 2.15 + .15 * r.random(); p, ry = face_frame(ax, sg, plane, u, 0); f = p.copy(); f[ax] += sg * .1; fl = S.floor_below(f[0], 2.0, f[2])
                if fl > 1.7 or not S.clear(ax, sg, plane, u - w / 2 - .3, u + w / 2 + .3, fl + .06, fl + h + .3) or not free(ax, sg, plane, u - w / 2 - .3, u + w / 2 + .3, fl, fl + h + .2): continue
                f[ax] += sg * .5
                if any(t['min'][0] - .1 < f[0] < t['max'][0] + .1 and t['min'][2] - .1 < f[2] < t['max'][2] + .1 for t in things if t['min'][1] < 1.9): continue
                keep.append((ax, sg, plane, u - w / 2 - .4, u + w / 2 + .4, fl, fl + h + .4)); place(door(w, h, int(r.integers(1e6)), None if r.random() < .45 else col), p[0], fl, p[2], ry, 'door'); stats['door'] += 1
        # windows
        rows = [(3.55, .78, 1.12)] if st in ('house', 'shop') else [(4.1, .95, 1.75)] if st == 'khan' else [(4.3, 1.25, .8)] if st == 'warehouse' else []
        if st in ('house',) and top > 7.1: rows.append((5.5, .6, .8))
        for sill, w, h in rows:
            n = int(L_ / (2.7 if st != 'khan' else 2.9))
            for k in range(n):
                if r.random() < (.22 if st != 'khan' else .06): continue
                j = .0 if st == 'khan' else (.24 * (r.random() - .5)); u = a0 + (k + .5 + j) * L_ / n; ww, hh = (w, h) if st == 'khan' else (w * (.85 + .35 * r.random()), h * (.85 + .3 * r.random())); y = sill + (0 if st == 'khan' else .25 * (r.random() - .5)); u0, u1, v0, v1 = u - ww / 2, u + ww / 2, y, y + hh
                if v1 > top - .75 or not tile_ok(ax, u0 - .1, u1 + .1) or not S.clear(ax, sg, plane, u0 - .3, u1 + .3, v0 - .35, v1 + .35) or not free(ax, sg, plane, u0 - .4, u1 + .4, v0 - .2, v1 + .3): continue
                keep.append((ax, sg, plane, u0 - .3, u1 + .3, v0 - .3, v1 + .3)); S.cut(ax, sg, plane, u0, u1, v0, v1); q, ry = face_frame(ax, sg, plane, u, y); stats['win'] += 1; sd = int(r.integers(1e6))
                if st == 'khan': recess(ax, sg, plane, u0, u1, v0, v1, .24, lk, lambda W, H: join([box(-W / 2, 0, -.02, W / 2, H, 0, 0, faces='Z').mat('plaster', 'mudbrick', (.80, .70, .56), .34, 2), grille(W * .5, H * .5, sd).move(0, H * .12, .03), box(-W * .27, H * .1, 0, W * .27, H * .64, .012, .001, faces='Z').mat('steel', 'dirt', (.05, .045, .04), 0, 3)]), r, .62)
                elif st == 'warehouse': recess(ax, sg, plane, u0, u1, v0, v1, .2, lk, lambda W, H: join([dark(W, H), grille(W, H, sd).move(0, 0, .06), wood(plank(-W / 2, H - .09, 0, W / 2, H, .1, r), r), wood(plank(-W / 2, 0, 0, W / 2, .07, .1, r), r)]), r)
                else:
                    recess(ax, sg, plane, u0, u1, v0, v1, .2, lk, lambda W, H: join([dark(W, H)] + [painted(plank(*a, r, 0, 0, 'xXyYZ'), r, col) for a in ((-W / 2, 0, 0, -W / 2 + .06, H, .05), (W / 2 - .06, 0, 0, W / 2, H, .05), (-W / 2, H - .06, 0, W / 2, H, .05), (-W / 2, 0, 0, W / 2, .06, .05), (-.02, .06, .005, .02, H - .06, .045))]), r, .16 if r.random() < .4 else 0)
                    g = [box(-ww / 2 - .09, -.09, -.05, ww / 2 + .09, 0, .075, .012).mat('ashlar', 'sand', (1, .96, .9), .15), wood(plank(-ww / 2 - .16, hh + .0, -.05, ww / 2 + .16, hh + .10, .03, r, .008, 0), r)]
                    if r.random() < .72: g.append(shutters(ww, hh, sd, col))
                    elif r.random() < .8: g.append(grille(ww, hh, sd).move(0, 0, .02))
                    place(join(g), *q, ry, 'win')
        # roof beams poking out, a coping, waterspouts
        if st in ('house', 'shop', 'perimeter', 'warehouse', 'khan', 'gatehouse'):
            y = top - .95; du = .62 if st in ('house', 'shop') else 9
            if du < 5 and h01(i, ax, sg, 'v') < .72:
                for u in np.arange(a0 + .45, a1 - .3, du):
                    if S.clear(ax, sg, plane, u - .1, u + .1, y - .1, y + .1) and free(ax, sg, plane, u - .1, u + .1, y - .1, y + .1): q, ry = face_frame(ax, sg, plane, u, y); place(vigas(0, r, .20 + .14 * r.random()), *q, ry, 'viga'); stats['viga'] += 1
say(stats, 'cuts', sum(len(v) for v in S.holes.values()))
panels = S.build(outside); say('shell', len(panels), 'panels', sum(len(p.part.p) for p in panels), 'verts', sum(len(p.part.t) for p in panels), 'tris')
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'dress.py')).read())
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'export.py')).read())
