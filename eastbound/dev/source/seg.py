import pyarrow.parquet as pq, shapely.wkb as W, numpy as np, json
from pyproj import Transformer
T=Transformer.from_crs(4326,32610,always_xy=True)
r=pq.read_table('ov-segment.parquet').to_pylist(); print(r[0].keys())
import collections; c=collections.Counter()
sel=[]
for s in r:
    rt=[(x.get('ref'),x.get('name'),x.get('direction')) for x in (s['routes'] or [])]; nm=(s['names'] or {}).get('primary')
    if s['class']=='motorway' and any(x[0]=='80' for x in rt) :
        g=W.loads(s['geometry']); p=np.array(T.transform(*np.array(g.coords)[:,:2].T)).T; sel.append((s,rt,nm,p)); c[(nm,str(rt))]+=1
for k,v in c.most_common(20): print(k,v)
import matplotlib
