# Puts baked prop light (work/map/vlight.npy, if any) into the mesh file, splits it into byte planes and deflates it -> assets/map/map.bin (then run dev/pack.mjs).
import json, os, sys, zlib, numpy as np
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); W = '/opt/jungle/work/map/'; OUT = ROOT + '/assets/map/'
man = json.load(open(W + 'man.json')); raw = bytearray(open(W + 'map.raw', 'rb').read()); vl = np.load(W + 'vlight.npy') if os.path.exists(W + 'vlight.npy') else None; nv = sum(c['n'] for c in man['chunks']); out = bytearray()
if vl is not None and len(vl) != nv: print('stale vertex light, ignored'); vl = None
for c in man['chunks']:
    v = np.frombuffer(raw, np.uint8, c['n'] * 28, c['v']).reshape(-1, 28).copy()
    if c['kind'] != 'shell': v[:, 16:20] = vl[c['bake']:c['bake'] + c['n']] if vl is not None else (150, 150, 150, 255)
    d = v.copy(); d[1:] = v[1:] - v[:-1]; i = np.frombuffer(raw, np.uint32 if c['big'] else np.uint16, c['m'], c['i']); w = 4 if c['big'] else 2; e = np.concatenate([i[:1], i[1:] - i[:-1]]).astype(np.uint32 if c['big'] else np.uint16); c['v'] = len(out); out += d.T.tobytes() + np.frombuffer(e.tobytes(), np.uint8).reshape(-1, w).T.tobytes(); c.pop('i', None)
z = zlib.compressobj(9, zlib.DEFLATED, -15); b = z.compress(bytes(out)) + z.flush(); open(OUT + 'map.bin', 'wb').write(b); man['size'] = len(out); man['mask'] = json.load(open(W + 'mask.json')); json.dump(man, open(OUT + 'map.json', 'w'), separators=(',', ':')); print('mesh', len(out) // 1024, 'kB ->', len(b) // 1024, 'kB')
