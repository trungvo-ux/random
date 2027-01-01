"""Writes every car as raw arrays to <out>/raw/*.npz-like json for pack.mjs"""
import sys,os,json,numpy as np; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import body; from surf import *
out=sys.argv[1]; os.makedirs(out,exist_ok=True); only=sys.argv[2:] 
def save(n,parts):
    man=[]; blob=b''
    for k,g in parts.items():
        if not len(g.F): continue
        X=np.stack([-g.X[:,1],g.X[:,2],-g.X[:,0]],1).astype('<f4'); N=np.stack([-g.N[:,1],g.N[:,2],-g.N[:,0]],1).astype('<f4'); U=g.uv.astype('<f4'); F=g.F.astype('<u4')
        man.append(dict(mat=k,nv=len(X),nt=len(F),uv=bool(k in('plate','cluster','nav')))); blob+=X.tobytes()+N.tobytes()+U.tobytes()+F.tobytes()
    json.dump(man,open(f'{out}/{n}.json','w')); open(f'{out}/{n}.bin','wb').write(blob); print(n,sum(m['nt'] for m in man))
J={'gt':lambda:body.gt(True,0),'wedge':lambda:body.gt(False,1),'sedan':lambda:body.street('sedan'),'suv':lambda:body.street('suv'),'box':lambda:body.truck('box')[0],'semi':lambda:body.truck('semi')[0],'steer':body.steering,'wing':body.spoiler,
 'wy':lambda:body.wheel(.345,.258,.25,'y'),'wfive':lambda:body.wheel(.345,.258,.25,'five'),'wmulti':lambda:body.wheel(.33,.235,.22,'multi'),'wsteel':lambda:body.wheel(.48,.29,.28,'steel'),'cal':lambda:{'caliper':body.caliper(.258,.25)}}
for k,f in J.items():
    if not only or k in only: save(k,f())
