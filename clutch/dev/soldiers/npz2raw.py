# npz -> flat json+bin that pack.mjs reads
import numpy as np,json,sys
W='/opt/jungle/work/soldiers/out/'
for n in sys.argv[1:]:
    d=np.load(W+n+'.npz'); t,ti=np.unique(np.round(d['tint'],4),axis=0,return_inverse=True); N=len(d['pos']); json.dump(dict(n=N,bones=[str(x) for x in d['bones']],parent=[int(x) for x in d['parent']],bpos=d['bpos'].round(5).tolist(),tints=t.tolist(),names=[str(x) for x in d['names']]),open(W+n+'.json','w'))
    np.concatenate([d['pos'].astype('<f4').ravel(),d['n'].astype('<f4').ravel(),d['uv'].astype('<f4').ravel(),d['ao'].astype('<f4'),ti.ravel().astype('<f4'),d['part'].astype('<f4'),d['ji'].astype('<f4').ravel(),d['jw'].astype('<f4').ravel()]).astype('<f4').tofile(W+n+'.raw')
