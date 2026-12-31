# (part of build.py) Everything that is not a flat wall: solid props that fill their collision box, loose dressing, arches, beams, copings, drifts, skyline, decals.
def seed_of(i): return int(h01(i, 'seed') * 1e6)
for b in things:
    st = b.get('style', ''); i = b['id']; lo, hi = np.array(b['min'], float), np.array(b['max'], float); w, h, d = hi - lo; x, z = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2; y = lo[1]; sd = seed_of(i); g = None
    if b['tag'] == 'prop': continue                                   # barrels and pots arrive through the props list
    if st in ('crate', 'saltcrate') or b['tag'] == 'crate': g = crate(w, h, d, sd, 'crate' if st == 'crate' else 'salt')
    elif st == 'sandbags': g = sandbags(w, h, d, sd) if w >= d else sandbags(d, h, w, sd).rot(ry=np.pi / 2)
    elif st == 'pallet': g = pallet(w, h, d, sd)
    elif st == 'leaf': g = leaf(w, h, d, sd, None) if w >= d else leaf(d, h, w, sd, None).rot(ry=np.pi / 2)
    elif st == 'well': g = well(w, h, d, sd)
    elif st == 'trough': g = trough(w, h, d, sd) if w >= d else trough(d, h, w, sd).rot(ry=np.pi / 2)
    elif st == 'stall': g = shed(w, h, d, sd) if b['mat'] == 'sheet' else stall(w, h, d, sd) if w >= d else stall(d, h, w, sd).rot(ry=np.pi / 2)
    elif st == 'cart': g = cart(w, h, d, sd) if w >= d else cart(d, h, w, sd).rot(ry=np.pi / 2)
    elif st == 'truckbed': g = truckbed(w, h, d, sd) if d >= w else truckbed(d, h, w, sd).rot(ry=np.pi / 2)
    elif st == 'screen': g = screen(w, h, d, sd) if w >= d else screen(d, h, w, sd).rot(ry=np.pi / 2)
    elif st == 'railpanel': g = railpanel(w, h, d, sd) if w >= d else railpanel(d, h, w, sd).rot(ry=np.pi / 2)
    else: g = crate(w, h, d, sd); say('no maker for', i, st)
    place(g, x, y, z, 0, 'solid')
# ---------- decals: a quad a hair off its surface. cell = place in the 4 x 4 atlas ----------
CELL = {'A': (0, 0), 'B': (1, 0), 'left': (2, 0), 'right': (3, 0), 'up': (0, 1), 'salt': (1, 1), 'poster0': (2, 1), 'poster1': (3, 1), 'crack': (0, 2), 'drip': (1, 2), 'soot': (2, 2), 'oil': (3, 2), 'text0': (0, 3), 'text1': (1, 3), 'text2': (2, 3), 'tracks': (3, 3)}
def decal(cell, p, ax, sg, w, h, rot=0., tint=(1, 1, 1), a=1., off=.004):
    cx, cy = CELL[cell]; m = .004; q = np.array([(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]); c, s = np.cos(rot), np.sin(rot); q = q @ np.array([[c, s], [-s, c]]); uv = [((cx + u * (1 - 2 * m * 4) + m * 4) / 4, 1 - (cy + 1 - (v * (1 - 8 * m) + 4 * m)) / 4) for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))]
    ex = np.array([[0, 0, -1.], [1, 0, 0], [1, 0, 0]])[ax] * (1 if ax == 1 else sg); ey = np.array([[0, 1., 0], [0, 0, -1], [0, 1, 0]])[ax]; n = np.zeros(3); n[ax] = sg; P = np.array(p) + q[:, :1] * ex + q[:, 1:] * ey + n * off; r = fix(Part(P, np.tile(n, (4, 1)), uv, [[0, 1, 2], [0, 2, 3]])); r.c[:] = [*tint, a]; DEC.append(r)
def yaw_axis(a): ax = 0 if abs(np.sin(a)) > .7 else 2; return ax, (1 if (np.sin(a) if ax == 0 else np.cos(a)) > 0 else -1)
INK = {'A': (.62, .13, .09), 'B': (.10, .24, .42)}
PALMS = []
for p in Ly['props']:
    k = p['kind']; x, y, z, rot, sc, sd = p['x'], p['y'], p['z'], p.get('rot', 0), p.get('scale', 1), int(p.get('seed', 1)); r = R(sd + 100); ax, sg = yaw_axis(rot)
    if k == 'barrel': place(barrel(sd), x, y, z, rot)
    elif k == 'pot': g = pot(sd); m = g.p[:, 1].max(); place(g.scale(min(1.05, .78 / m) if m > .5 else 1.2), x, y, z, rot)
    elif k == 'sacks':
        g = []
        for j in range(5): g.append(sack(.62, .36, .24, r, 'burlap' if j % 2 else 'cloth', (1, .96, .88), .2).rot(ry=.2 * (r.random() - .5)).move((-.36, .36, -.05, -.3, .3)[j], (0, 0, .19, 0, 0)[j], (.22, .22, .24, .58, .60)[j]))
        place(join(g), x, y, z, rot)
    elif k == 'awning': place(awning(2.4, 1.6, sd), x, y, z, rot)
    elif k == 'cable': place(cable(p['dx'], p.get('dy', 0), p['dz'], sd), x, y, z); 
    elif k == 'dish':
        place(dish(sd), x, y + .0, z, rot)
    elif k == 'ac': place(ac(sd), x, y, z, rot); q = np.array([x, y - .75, z]); decal('drip', q, ax, sg, .5, 1.5, 0, (.35, .28, .2), .55)
    elif k == 'rug': place(rug(sd), x, y, z, rot)
    elif k == 'lamp': place(lamp(sd), x, y, z, rot)
    elif k == 'cart': place(cart(1.7, 1.0, .95, sd, sd % 2 == 0), x, y, z, rot)
    elif k == 'palm': PALMS.append((x, y, z, rot, sc))
    elif k == 'shutter':
        if S.clear(ax, sg, x if ax == 0 else z, (z if ax == 0 else x) - .5, (z if ax == 0 else x) + .5, y - .55, y + .6): W, H = .86, 1.1; place(join([shutters(W, H, sd, ['blue', 'green', 'teal', 'brown'][sd % 4], (.02, .02)).move(0, 0, -.005), wood(plank(-W / 2 - .1, H, 0, W / 2 + .1, H + .09, .05, r), r), box(-W / 2 - .06, -.07, 0, W / 2 + .06, 0, .07, .01).mat('ashlar', 'sand', (1, .96, .9), .15)]), x, y - H / 2, z, rot)
    elif k == 'laundry': L_ = np.hypot(p['dx'], p['dz']); place(cloth_line(p['dx'], p['dz'], sd), x, y, z)
    elif k == 'rubble': place(rubble(sd, 1.0), x, y, z, rot); 
    elif k == 'weeds': place(weeds(sd), x, y, z, rot)
    elif k == 'ladder': place(ladder(sd).rot(ry=np.pi), x + .55 * 0, y, z, rot + np.pi)
    elif k == 'basket': place(basket(sd), x, y, z, rot)
    elif k == 'salt': decal('salt', (x, y, z), 1, 1, 2.2 * sc, 2.2 * sc, rot, (1.0, .98, .95), .95)
    elif k == 'poster': decal('poster' + str(sd % 2), (x, y, z), ax, sg, .62, .84, (r.random() - .5) * .08, (.95, .9, .82), 1)
    elif k == 'crane':
        g = [wood(plank(-.09, -.09, -.1, .09, .09, 1.7, r, .012), r), wood(tube([(0, -.9, .03), (0, -.05, 1.0)], .05, 7), r), iron(cyl(.11, .06, 14).rot(rz=np.pi / 2).move(.03, -.16, 1.5), r, 'black', .6), tube([(0, -.16, 1.6), (0, -1.7, 1.6)], .013, 5).mat('burlap', 'burlap', (1, .9, .75), 0, 3), iron(tube([(0, -1.7, 1.6), (.05, -1.78, 1.6), (.03, -1.88, 1.6), (-.05, -1.84, 1.6)], .013, 5), r, 'black', .5)]; place(join(g), x, y, z, rot)
    elif k == 'sign':
        W, H = .92, .52; g = [painted(plank(-W / 2, -H / 2 + j * H / 3, .012, W / 2, -H / 2 + (j + 1) * H / 3 - .004, .036, r, .004), r, 'white', .20) for j in range(3)] + [wood(plank(q, -H / 2 - .02, 0, q + .05, H / 2 + .02, .014, r), r) for q in (-.32, .27)]; place(join(g), x, y, z, rot)
        ux = np.array([0, 0, -1.]) * sg if ax == 0 else np.array([1., 0, 0]) * sg; n = np.zeros(3); n[ax] = sg; t = p['text']; ar = p['arrow']; at = -.2 if ar != 'left' else .2; c = np.array([x, y, z]) + n * .037; decal(t, c + ux * at, ax, sg, .46, .46, 0, INK[t], .93); decal(ar, c - ux * at * 1.05, ax, sg, .40, .40, 0, INK[t], .93)
# ---------- arches in the stone openings, beams under roofs ----------
def soffit(b): return b['min'][1]
for b in BX:
    st = b.get('style', ''); i = b['id']; lo, hi = b['min'], b['max']
    if st == 'lintel' or (st in ('gatehouse', 'mass') and b['tag'] == 'roof'):
        w, d = hi[0] - lo[0], hi[2] - lo[2]; mid = [(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2]
        # which way does one walk through: the way that is open on both sides
        ox = S.at(lo[0] - .1, lo[1] - .3, mid[2]) < 0 and S.at(hi[0] + .1, lo[1] - .3, mid[2]) < 0; fl = S.floor_below(mid[0], lo[1] - .2, mid[2]); H = lo[1] - fl; span, dep = (d, w) if ox else (w, d); lk = look(b, 0 if ox else 2, 1); r = R(seed_of(i))
        if b['mat'] in ('stone', 'plaster') and st != 'mass' or i in ('market_arch', 'conn_arch'):
            rise = min(.95 if span > 3 else .62, H - 2.15); rise = max(rise, .3)
            for q in ([0.] if dep < 1.5 else list(np.arange(0, dep - .5, 1.75)) + [dep - .5]) if (dep >= 1.5) else [0.]:
                D = dep if dep < 1.5 else .5; g = spandrel(span, H, rise, D, 0, both=True).mat('ashlar' if b['mat'] == 'stone' else lk[2], lk[3], lk[4], lk[5], 2)
                if ox: place(g, lo[0] + q + D, fl, mid[2], np.pi / 2, 'arch')
                else: place(g, mid[0], fl, lo[2] + q + D, 0, 'arch')
        elif b['mat'] in ('brick', 'plaster'):
            q = [wood(plank(-span / 2 - .0, H - .16, -dep - .02, span / 2 + .0, H, .02, r, .012, 0), r)]
            place(join(q), hi[0] if ox else mid[0], fl, mid[2] if ox else hi[2], np.pi / 2 if ox else 0, 'arch')
        if st == 'mass' and i not in ('market_arch', 'conn_arch') and b['mat'] == 'stone':
            H = lo[1] - fl; along = 2 if d > w else 0; span = w if along == 2 else d; n = max(2, round((d if along == 2 else w) / 3.4)); D = .55
            if i.startswith('cistern'): continue
            for k in range(n + 1):
                q = (lo[along] if True else 0) + k * ((hi[along] - lo[along]) - D) / n; g = spandrel(span, H, .85, D, 0, both=True).mat('ashlar', 'dirt', (1, .95, .88), .15, 2); g2 = [box(s * (span / 2) - (.055 if s > 0 else 0), 0, -D, s * (span / 2) + (0 if s > 0 else .055), H - .85, 0, .012).mat('ashlar', 'dirt', (1, .95, .88), .15) for s in (-1, 1)]
                place(join([g] + g2), *((mid[0], fl, q + D) if along == 2 else (q + D, fl, mid[2])), 0 if along == 2 else np.pi / 2, 'arch')
    if b['tag'] == 'roof' and (b['mat'] == 'wood' or i == 'A_arcade_roof'):
        w, d = hi[0] - lo[0], hi[2] - lo[2]; al = w <= d; L_ = d if al else w; sp = w if al else d; r = R(seed_of(i)); g = []
        for q in np.arange(.35, L_ - .1, .82): g.append(wood(tube([(-sp / 2, 0, q - L_ / 2 + .02 * r.random()), (0, -.02 * r.random(), q - L_ / 2), (sp / 2, 0, q - L_ / 2 + .03 * r.random())], .075 + .015 * r.random(), 8), r, (.75, .62, .5)))
        place(join(g), (lo[0] + hi[0]) / 2, lo[1] - .05, (lo[2] + hi[2]) / 2, 0 if al else np.pi / 2, 'beam')
wr = [b for b in BX if b['id'].startswith('wh_roof')]
if wr:
    x0, x1, z0, z1 = min(b['min'][0] for b in wr), max(b['max'][0] for b in wr), min(b['min'][2] for b in wr), max(b['max'][2] for b in wr); y = min(b['min'][1] for b in wr); r = R(77)
    for z in np.linspace(z0 + 1.4, z1 - 1.4, 5):
        W = x1 - x0; g = [wood(plank(-W / 2, -.62, -.09, W / 2, -.38, .09, r, .015, 0), r, (.7, .56, .44)), wood(plank(-W / 2, -.17, -.07, W / 2, 0, .07, r, .012, 0), r, (.7, .56, .44))]
        for j in range(12): u = -W / 2 + (j + .5) * W / 12; g.append(wood(tube([(u - W / 24, -.40, 0), (u, -.14, 0), (u + W / 24, -.40, 0)], .045, 6), r, (.75, .6, .47)))
        place(join(g), (x0 + x1) / 2, y, z, 0, 'beam')
    for x in np.linspace(x0 + .6, x1 - .6, 9):
        if not any(a - .1 < x < c + .1 for a, c in ((-29.4, -28), (-21.6, -20.2))): place(wood(plank(-.05, -.1, -(z1 - z0) / 2, .05, 0, (z1 - z0) / 2, r, .01, 0), r, (.75, .6, .47)), x, y, (z0 + z1) / 2, 0, 'beam')
c = byid.get('B_catwalk')
if c:
    lo, hi = c['min'], c['max']; r = R(5)
    for x in np.linspace(lo[0] + .1, hi[0] - .1, 5): place(join([wood(plank(-.08, 0, -.08, .08, lo[1] - .16, .08, r, .012, 0), r), wood(plank(-.07, lo[1] - .18, lo[2] - hi[2] + .1, .07, lo[1], .02, r, .012, 0), r)]), x, 0, hi[2] - .1, 0, 'beam')
for b in BX:                                                          # columns get a base, a capital and a rounded shaft line
    if b.get('style') in ('column', 'pillar'):
        lo, hi = b['min'], b['max']; w, h, d = (hi[k] - lo[k] for k in range(3)); m = 'ashlar' if b['mat'] == 'stone' else 'timber'; g = []
        for y0, y1, e in ((0, .16, .055), (.16, .22, .03), (h - .30, h - .20, .03), (h - .20, h, .055 if h < 4 else .10)): g.append(box(-w / 2 - e, y0, -d / 2 - e, w / 2 + e, y1, d / 2 + e, .015).mat(m, 'sand' if m == 'ashlar' else 'timber', (1.04, 1, .92), .15))
        place(join(g), (lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2, 0, 'solid')
for b in solids:                                                      # the well house on the court: a domed stone box with a barred arch on each side
    if not TALL(b): continue
    lo, hi = b['min'], b['max']; w, h, d = (hi[k] - lo[k] for k in range(3)); g = [box(-w / 2 - .055, 0, -d / 2 - .055, w / 2 + .055, .22, d / 2 + .055, .03), box(-w / 2 - .055, h - .16, -d / 2 - .055, w / 2 + .055, h, d / 2 + .055, .03)]; g = [q.mat('ashlar', 'sand', (1.06, 1, .92), .2) for q in g]; dm = min(w, d) / 2 - .06; g.append(lathe([(dm * np.cos(a), h + dm * .62 * np.sin(a)) for a in np.linspace(0, np.pi / 2 - .01, 8)], 24).mat('plaster', 'mudbrick', (1.05, 1.0, .92), .2))
    for k in range(4):
        L_, o = ((w, d / 2), (d, w / 2))[k % 2]; aw, ah = L_ * .56, h * .66; q = [spandrel(aw, ah, .5, .05, .05).mat('ashlar', 'sand', (1.06, 1, .92), .1), box(-aw / 2, 0, -.01, aw / 2, ah, .006, 0, 'Z').mat('tile', 'dirt', (.95, .95, .95), .2, 2)] + [box(s * aw / 2 - .05, 0, 0, s * aw / 2 + .05, ah, .055, .01).mat('ashlar', 'sand', (1.06, 1, .92), .1) for s in (-1, 1)] + [box(-aw / 2 - .05, ah, 0, aw / 2 + .05, ah + .12, .055, .01).mat('ashlar', 'sand', (1.06, 1, .92), .1)]; g.append(join(q).move(0, .22, o).rot(ry=k * np.pi / 2))
    place(join(g), (lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2, 0, 'solid')
# khan arcade arches between the columns
co = sorted([b for b in BX if b.get('style') == 'column'], key=lambda b: b['min'][0])
for a, b in zip(co[:-1], co[1:]):
    w = b['min'][0] - a['max'][0]; H = a['max'][1] - a['min'][1]; place(spandrel(w, H, 1.05, .34, 0, both=True).mat('ashlar', 'sand', (1.06, 1, .92), .1, 2), (a['max'][0] + b['min'][0]) / 2, a['min'][1], (a['min'][2] + a['max'][2]) / 2 + .17, 0, 'arch')
# ---------- string course round the khan court, copings, battlements ----------
used = {}
for b in solids + attic:
    st = b.get('style', ''); i = b['id']; top = b['max'][1]
    if b['tag'] not in ('wall', 'attic') or top < 5 or st in ('column', 'pillar'): continue
    for ax, sg in ((0, 1), (0, -1), (2, 1), (2, -1)):
        U = AX[ax][0]; plane = b['max'][ax] if sg > 0 else b['min'][ax]; a0, a1 = b['min'][U], b['max'][U]; r = R(int(h01(i, ax, sg, 'c') * 1e7)); lk = look(b, ax, sg) if st != 'attic' else style(b, ax, sg)
        if (plane < (X0, 0, Z0)[ax] + .5 or plane > (X1, 0, Z1)[ax] - .5): continue
        seg = .9 if st == 'perimeter' else 2.4; n = max(1, round((a1 - a0) / seg)); e = np.linspace(a0, a1, n + 1)
        for k in range(n):
            if not S.clear(ax, sg, plane, e[k] + .05, e[k + 1] - .05, top - .25, top - .05): continue
            q, ry = face_frame(ax, sg, plane, (e[k] + e[k + 1]) / 2, top); W = e[k + 1] - e[k]; dd = .30 if st != 'attic' else .2; m = (lk[2], lk[3], lk[4]); hh = .10 + .03 * r.random(); stats['coping'] += 1
            c = box(-W / 2 - .002, 0, -dd, W / 2 + .002, hh, .05, .028, 'yYZ').mat(*m, .45 if st != 'khan' else .1, 2)
            if st == 'perimeter' and k % 2 == 0: c = join([c, box(-W / 2 + .03, hh - .02, -.45, W / 2 - .03, .72 + .10 * r.random(), .0, .06, 'xXYZz').mat(*m, .5, 2)])
            if st in ('khan', 'gatehouse'): c = join([c, box(-W / 2 - .002, -.34, -.02, W / 2 + .002, -.24, .045, .015, 'yYZ').mat(*m, .12, 2)] + [box(u - .05, -.24, -.02, u + .05, -.02, .055, 0, 'xXyZ').mat(*m, .12, 2) for u in np.arange(-W / 2 + .16, W / 2, .34)])
            place(c.shift(*(r.random(2) * 7)), *q, ry, 'coping')
            if (st == 'khan' or i.startswith(('h_guard',))) and a1 - a0 > 1.5:
                fl = S.floor_below(*(q + np.array([sg * .1 if ax == 0 else 0, -.1, sg * .1 if ax == 2 else 0]))); y = fl + 1.62
                if S.clear(ax, sg, plane, e[k] + .03, e[k + 1] - .03, y - .05, y + .2): place(box(-W / 2 - .001, 0, -.02, W / 2 + .001, .12, .045, .014, 'yYZ' + ('x' if k == 0 else '') + ('X' if k == n - 1 else '')).mat('ashlar', 'sand', (1.1, 1.05, .97), .12, 2).shift(*(r.random(2) * 7)), q[0], y, q[2], ry, 'coping')
# ---------- sand lying along the feet of walls ----------
for ax, sg, plane, a, b, lk in S.feet:
    U = AX[ax][0]; u0, u1 = sorted((a[0], b[0])); y = a[1]
    if u1 - u0 < .3: continue
    q = np.zeros(3); q[ax] = plane + sg * .05; q[U] = (u0 + u1) / 2; q[1] = y - .1; o = S.at(*q); fb = S.boxes[o] if o >= 0 else None
    if fb is None or fb['tag'] != 'floor' or fb.get('style') == 'step' or fb['mat'] == 'wood': continue
    ind = 0.
    for yy in np.arange(y + 1.5, 8, .4):
        q[1] = yy; q2 = q.copy(); q2[ax] += sg * .6
        if S.at(*q2) >= 0: ind = 1.; break
    n = max(2, int((u1 - u0) / .32)); us = np.linspace(u0, u1, n + 1); ns = np.array([noise1((u * .55, plane * .3, ax + sg)) for u in us]); e_ = np.minimum(us - u0, u1 - us); ns = ns - .9 * np.exp(-e_ / .25); H = np.clip(.022 + .022 * ns, .003, .042) * (1 - .55 * ind); W = np.clip(.22 + .16 * ns + .05 * np.sin(us * 5.1), .08, .42) * (1 - .45 * ind); P, N, T = [], [], []
    for u, hh, ww in zip(us, H, W):
        for o_, yy, nn in ((-.004, hh, .5), (ww * .38, hh * .42, .85), (ww, -.004, 1.)): p = np.zeros(3); p[ax] = plane + sg * o_; p[U] = u; p[1] = y + yy; m = np.zeros(3); m[1] = nn; m[ax] = sg * np.sqrt(1 - nn * nn); P.append(p); N.append(m)
    for k in range(n):
        for j in range(2): c = k * 3 + j; T += [[c, c + 1, c + 4], [c, c + 4, c + 3]]
    p = fix(Part(P, N, np.array(P)[:, [0, 2]], T)).mat('sand' if fb['mat'] == 'dirt' or not ind else 'dirt', 'dirt', (1, .97, .93), .3, 2); P_.append((p, 'drift'))
# ---------- small life on the walls and along their feet: drain pipes, meter boxes, slack wires, loose stones ----------
def pebble(s, r):
    a = np.arange(5) * 1.2566 + r.random() * 6; k = .75 + .5 * r.random(5); lo_ = np.stack([np.cos(a) * k, -.35 + 0 * a, np.sin(a) * k * .8], 1) * s; up = np.stack([np.cos(a) * k * .6, .42 + .3 * r.random(5), np.sin(a) * k * .5], 1) * s; P = np.concatenate([lo_, up, [[0, .62 * s, 0]]]); n = P / np.linalg.norm(P, axis=1, keepdims=True); T = sum([[[i, (i + 1) % 5, 5 + (i + 1) % 5], [i, 5 + (i + 1) % 5, 5 + i], [5 + i, 5 + (i + 1) % 5, 10]] for i in range(5)], []); return fix(Part(P, n, P[:, [0, 2]] * 2, T)).mat(['ashlar', 'dirt', 'plaster'][r.integers(3)], 'sand', np.array((.95, .86, .74)) * (.75 + .3 * r.random()), .2).shift(*(r.random(2) * 5))
for ax, sg, plane, a, b, lk in S.feet:
    U = AX[ax][0]; u0, u1 = sorted((a[0], b[0])); y = a[1]; r = R(int(h01(ax, plane, u0, 'peb') * 1e6)); q = np.zeros(3); q[ax] = plane + sg * .3; q[U] = (u0 + u1) / 2; q[1] = y - .1; o = S.at(*q)
    if o < 0 or S.boxes[o]['mat'] != 'dirt': continue
    for _ in range(int((u1 - u0) * 1.1)): p = np.zeros(3); p[U] = u0 + r.random() * (u1 - u0); p[ax] = plane + sg * (.08 + .7 * r.random() ** 1.6); p[1] = y; place(pebble(.012 + .035 * r.random() ** 2, r), *p, 0, 'pebble')
for b in solids:
    st = b.get('style', ''); i = b['id']; top = b['max'][1]
    if st not in ('house', 'shop', 'warehouse') or b['tag'] != 'wall' or top < 5: continue
    for ax, sg in ((0, 1), (0, -1), (2, 1), (2, -1)):
        U = AX[ax][0]; pl = b['max'][ax] if sg > 0 else b['min'][ax]; a0, a1 = b['min'][U], b['max'][U]; r = R(int(h01(i, ax, sg, 'pipe') * 1e7))
        if a1 - a0 < 3.5 or (pl < (X0, 0, Z0)[ax] + .5 or pl > (X1, 0, Z1)[ax] - .5): continue
        for k in range(1 + int((a1 - a0) / 9)):
            for _ in range(8):
                u = a0 + .3 + r.random() * (a1 - a0 - .6)
                if S.clear(ax, sg, pl, u - .08, u + .08, .06, top - .4) and free(ax, sg, pl, u - .14, u + .14, .1, top - 1.1):
                    q, ry = face_frame(ax, sg, pl, u, 0); H = top - .35; g = [tube([(0, H, -.05), (0, H, .035), (0, H - .10, .042), (0, .22, .042), (0, .14, .058)], .036, 8)] + [box(-.055, yy, 0, .055, yy + .03, .055, 0, 'xXyYZ') for yy in np.arange(.6, H - .3, 1.7)]; place(join([iron(q_, r, ['sand', 'grey', 'white'][r.integers(3)], .34) for q_ in g]), *q, ry, 'pipe'); keep.append((ax, sg, pl, u - .1, u + .1, 0, top)); break
            u = a0 + .5 + r.random() * (a1 - a0 - 1.); y = 1.75 + .5 * r.random()
            if S.clear(ax, sg, pl, u - .3, u + .3, y - .3, y + .4) and free(ax, sg, pl, u - .3, u + .3, y - .3, y + .4):
                q, ry = face_frame(ax, sg, pl, u, y); g = [iron(box(-.16, -.2, 0, .16, .22, .055, .006, 'xXyYZ'), r, 'grey', .3), iron(box(-.17, .22, 0, .17, .235, .06, 0, 'xXyYZ'), r, 'grey', .5), iron(cyl(.012, 1.2 + r.random(), 5, cap=False).move(.06, .23, .02), r, 'grey', .4)]; place(join(g), *q, ry, 'pipe'); keep.append((ax, sg, pl, u - .3, u + .3, y - .3, y + 1.5))
        n = int((a1 - a0) / 2.6); us = np.linspace(a0 + .1, a1 - .1, n + 1); y = 2.95 + .25 * r.random()
        if all(S.clear(ax, sg, pl, p, q, y - .3, y + .1) for p, q in zip(us[:-1], us[1:])):
            pts = []
            for p, q in zip(us[:-1], us[1:]):
                for t in (0, .25, .5, .75): v = np.zeros(3); v[ax] = pl + sg * .02; v[U] = p + (q - p) * t; v[1] = y - .55 * t * (1 - t) * (.6 + .5 * r.random()); pts.append(v)
            place(tube(pts, .009, 4).mat('steel', 'steel', (.2, .19, .18), 0, 3), 0, 0, 0, 0, 'pipe')
# ---------- wall paint: site letters, trade marks, cracks, soot, water stains ----------
def wall_decal(cell, x, y, z, yaw, w, h, **k):
    ax, sg = yaw_axis(yaw); pl = x if ax == 0 else z; u = z if ax == 0 else x
    if S.clear(ax, sg, pl, u - w / 2, u + w / 2, y - h / 2, y + h / 2) and free(ax, sg, pl, u - w * .4, u + w * .4, y - h * .4, y + h * .4): decal(cell, (x, y, z), ax, sg, w, h, **k); return True
for b in solids:
    st = b.get('style', ''); i = b['id']; top = b['max'][1]
    if st not in ('house', 'shop', 'warehouse', 'khan', 'gatehouse', 'perimeter') or b['tag'] != 'wall': continue
    for ax, sg in ((0, 1), (0, -1), (2, 1), (2, -1)):
        U = AX[ax][0]; pl = b['max'][ax] if sg > 0 else b['min'][ax]; a0, a1 = b['min'][U], b['max'][U]; r = R(int(h01(i, ax, sg, 'dec') * 1e7)); an = {(0, 1): np.pi / 2, (0, -1): -np.pi / 2, (2, 1): 0., (2, -1): np.pi}[(ax, sg)]
        for k in range(int((a1 - a0) / 3.2)):
            u = a0 + r.random() * (a1 - a0); c = ['crack', 'drip', 'crack', 'drip', 'soot'][r.integers(5)]; s = .9 + .9 * r.random(); y = (top - s * .8) if c == 'drip' else 1 + 3 * r.random(); p = [0, y, 0]; p[ax] = pl; p[U] = u
            wall_decal(c, *p, an, s * (.8 if c == 'drip' else 1), s * (1.6 if c == 'drip' else 1), tint=(.30, .23, .16) if c != 'crack' else (.22, .16, .11), a=.35 + .2 * r.random())
# ---------- beyond the walls ----------
r = R(99); far = []
for k in range(46):
    a = k / 46 * 2 * np.pi + r.random() * .1; q = 56 + 34 * r.random(); x, z = np.sin(a) * q * 1.05, np.cos(a) * q; w, d = 5 + 7 * r.random(), 5 + 7 * r.random(); h = 7 + 6.5 * r.random() * (q / 80); t = [CREAM, OCHRE, WHITE, SAND_, ROSE, EARTH][r.integers(6)]; g = [box(-w / 2, 0, -d / 2, w / 2, h, d / 2, .08, faces='xXYzZ').mat('plaster', 'mudbrick', t, .4)]
    if r.random() < .6: s = .35 + .3 * r.random(); g.append(box(-w / 2 * s, h, -d / 2 * s, w / 2 * s, h + 1.5 + 1.8 * r.random(), d / 2 * s, .08, faces='xXYzZ').mat('plaster', 'mudbrick', t, .35))
    for s in range(4):
        L_ = w if s % 2 == 0 else d; o = (d if s % 2 == 0 else w) / 2
        for j in range(int(L_ / 2)): g.append(box(-L_ / 2 + 1 + j * 2 - .35, h - 2.2, o + .01, -L_ / 2 + 1 + j * 2 + .35, h - 1.1, o + .03, 0, faces='Z').rot(ry=s * np.pi / 2).mat('steel', 'dirt', (.10, .085, .07), .2, 3))
    if r.random() < .16: g.append(lathe([(2.0 * np.cos(q_), h + 2.0 * np.sin(q_) * 1.05) for q_ in np.linspace(0, np.pi / 2 - .01, 7)], 16).mat('plaster', 'mudbrick', WHITE, .1))
    place(join(g), x, 0, z, a + (r.random() - .5) * .5, 'far')
for p in Ly['props']:
    if p['kind'] == 'minaret':
        s = p.get('scale', 1) * 1.0; H = 27; g = [box(-2, 0, -2, 2, H * .62, 2, .1, faces='xXYzZ'), box(-2.35, H * .62, -2.35, 2.35, H * .645, 2.35, .06), box(-2.35, H * .645, -2.35, 2.35, H * .69, 2.35, .06), box(-1.35, H * .69, -1.35, 1.35, H * .86, 1.35, .08), box(-1.55, H * .86, -1.55, 1.55, H * .88, 1.55, .05), lathe([(1.2 * np.cos(q_), H * .88 + 1.6 * np.sin(q_)) for q_ in np.linspace(0, np.pi / 2 - .01, 7)], 14), cyl(.05, 2.2, 5).move(0, H * .94, 0)]; g = join(g).mat('plaster', 'mudbrick', CREAM, .3)
        w = join([box(-.3, y, 2.01, .3, y + 1.4, 2.03, 0, faces='Z').rot(ry=q * np.pi / 2) for q in range(4) for y in (5, 9.5, 13.4)]).mat('steel', 'dirt', (.1, .085, .07), 0, 3); place(join([g, w]).scale(s), p['x'], 0, p['z'], .3, 'far')
say('props', len(P_), 'parts', sum(len(q.p) for q, _ in P_), 'verts', sum(len(q.t) for q, _ in P_), 'tris; decals', len(DEC), stats)
from collections import Counter
cnt = Counter()
for q, t in P_: cnt[t] += len(q.t)
say(dict(cnt))
