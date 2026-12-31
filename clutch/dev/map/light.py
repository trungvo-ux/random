# lm<i>.npz -> denoised, gutters filled, sqrt-encoded webp. Needs pyoidn (pip install --no-deps --target /opt/jungle/work/map/py pyoidn).
import sys, os, json, numpy as np; sys.path.insert(0, '/opt/jungle/work/map/py')
import pyoidn; from PIL import Image; from scipy import ndimage as nd
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); W = '/opt/jungle/work/map/'; OUT = ROOT + '/assets/map/'; man = json.load(open(OUT + 'map.json')); RANGE = 2.5; names = []
for i in range(man['pages']):
    z = np.load(W + f'lm{i}.npz'); L, c = z['L'], z['c']; fill = lambda a: a[tuple(nd.distance_transform_edt(~c, return_distances=False, return_indices=True))]; L = fill(L); q = pyoidn.denoise(np.ascontiguousarray(L), hdr=True, filter_type='RTLightmap'); q = fill(q); f = f'lm{i}.webp'
    Image.fromarray((np.sqrt(np.clip(q / RANGE, 0, 1)) * 255 + .5).astype(np.uint8)).save(OUT + f, quality=90, method=6); names.append(f); print(f, os.path.getsize(OUT + f) // 1024, 'kB cover', c.mean().round(2), 'mean', q[c].mean(0).round(3), 'max', np.percentile(q[c], 99.9).round(2))
man['lightmaps'] = names; man['range'] = RANGE; json.dump(man, open(OUT + 'map.json', 'w'), separators=(',', ':'))
