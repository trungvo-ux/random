# Recorded clips (CMU mocap via ara3d, MIT) -> assets/soldiers/clips.json, model-axis rotations relative to bind. From ../jungle.
import json,struct,numpy as np,base64
f='/opt/jungle/work/soldiers/clips/ref.glb'; b=open(f,'rb').read(); n=struct.unpack('<I',b[12:16])[0]; j=json.loads(b[20:20+n]); B=b[28+n:]
def acc(i):
    a=j['accessors'][i]; v=j['bufferViews'][a['bufferView']]; k={'SCALAR':1,'VEC3':3,'VEC4':4}[a['type']]; T={5126:'<f4',5122:'<i2',5120:'i1'}[a['componentType']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); x=np.frombuffer(B,T,a['count']*k,o).reshape(-1,k).astype(float)
    return x if T=='<f4' else np.maximum(x/(32767 if T=='<i2' else 127),-1)
def qm(a,b): ax,ay,az,aw=np.moveaxis(a,-1,0); bx,by,bz,bw=np.moveaxis(b,-1,0); return np.stack([aw*bx+ax*bw+ay*bz-az*by,aw*by-ax*bz+ay*bw+az*bx,aw*bz+ax*by-ay*bx+az*bw,aw*bw-ax*bx-ay*by-az*bz],-1)
def qc(a): return a*np.array([-1,-1,-1,1])
def rot(q,v): q=np.broadcast_to(q,v.shape[:-1]+(4,)); u=q[...,:3]; w=q[...,3:]; return v+2*np.cross(u,np.cross(u,v)+w*v)
N=j['nodes']; par={c:i for i,x in enumerate(N) for c in x.get('children',[])}; ix={x['name']:i for i,x in enumerate(N)}
BN=['Hips','Spine','Spine1','Spine2','Neck','Head']+[s+x for s in('Left','Right') for x in('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase')]
rl={i:np.array(x.get('rotation',[0,0,0,1]),float) for i,x in enumerate(N)}; rt={i:np.array(x.get('translation',[0,0,0]),float) for i,x in enumerate(N)}; Rw={}; Pw={}
def world(i):
    if i in Rw: return
    p=par.get(i)
    if p is None: Rw[i]=rl[i]; Pw[i]=rt[i]; return
    world(p); Rw[i]=qm(Rw[p],rl[i]); Pw[i]=Pw[p]+rot(Rw[p],rt[i])
[world(i) for i in range(len(N))]
OUT={}; want={'Idle':'idle','Walk':'walk','Walk backwards':'back','Run':'run','Rifle run':'rrun','Rifle walk (aiming)':'rwalk','Rifle walk back (aiming)':'rback','Death (fall forward)':'dieF','Death (fall backward)':'dieB','Rifle death (fall forward)':'rdieF','Rifle death (fall backward)':'rdieB','Shot in the head':'shotH','Shot in the chest':'shotC','Shot in the back':'shotB','Shot in the stomach':'shotS','Shot in the leg':'shotL','Knockdown':'knock'}
import sys; keep=sys.argv[1].split(',') if len(sys.argv)>1 else list(want.values())
for a in j['animations']:
    if a['name'] not in want or want[a['name']] not in keep: continue
    k=want[a['name']]; ch={(c['target']['node'],c['target']['path']):a['samplers'][c['sampler']] for c in a['channels']}; t=acc(next(iter(ch.values()))['input'])[:,0]; dur=t[-1]; nf=int(round(dur*30))+1; tt=np.linspace(0,dur,nf); L={}
    for bn in BN:
        i=ix[bn]; s=ch.get((i,'rotation')); 
        if s: 
            q=acc(s['output']); st=acc(s['input'])[:,0]
            for m in range(1,len(q)): q[m]*=np.sign(q[m]@q[m-1]) or 1
            q=np.stack([np.interp(tt,st,q[:,c]) for c in range(4)],1); q/=np.linalg.norm(q,axis=1)[:,None]
        else: q=np.tile(rl[i],(nf,1))
        L[bn]=qm(qm(np.tile(Rw[par[i]],(nf,1)),q),np.tile(qc(Rw[i]),(nf,1)))
    s=ch[(ix['Hips'],'translation')]; h=acc(s['output']); h=np.stack([np.interp(tt,acc(s['input'])[:,0],h[:,c]) for c in range(3)],1)-rt[ix['Hips']]
    # forward kinematics for the feet: find footfalls and stride
    def fk(bn):
        c=[]; i=ix[bn]
        while N[i]['name']!='Hips': c.append(N[i]['name']); i=par[i]
        W=L['Hips']; P=Pw[ix['Hips']]+h
        for x in reversed(c): P=P+rot(W,np.tile(Pw[ix[x]]-Pw[par[ix[x]]],(nf,1))); W=qm(W,L[x]) if x in L else W
        return P
    A={s:fk(s+'Foot') for s in('Left','Right')}; 
    Tn={s:fk(s+'ToeBase') for s in('Left','Right')}; info={}
    if k in('walk','back','run','rrun','rwalk','rback'):
        lo=lambda s:np.minimum(A[s][:,1]-.07,Tn[s][:,1]-.02); v=[]
        for s in A:
            d=np.gradient(Tn[s],tt,axis=0)[:, [0,2]]; g=lo(s)<np.percentile(lo(s),30); v.append(d[g].mean(0))
        v=-np.mean(v,0); info=dict(v=[round(float(x),3) for x in v]); sp=np.linalg.norm(v); info['stride']=round(float(sp*dur),3)
        f=A['Left']@np.r_[v[0]/sp,0,v[1]/sp]; ph=int(np.argmax(f[:-1])); info['phase']=ph/(nf-1) # left foot furthest along: just before it lands
    raw=np.stack([L[x] for x in BN],1); raw*=np.where(raw[...,3:]<0,-1,1)
    OUT[k]=dict(n=nf,dur=round(float(dur),4),q=base64.b64encode((raw*32767).round().astype('<i2').tobytes()).decode(),h=base64.b64encode((h*1e4).round().clip(-32767,32767).astype('<i2').tobytes()).decode(),**info); print(k,nf,info,'hip y',h[:,1].min().round(3),h[:,1].max().round(3),'z',h[:,2].min().round(2),h[:,2].max().round(2),'foot',A['Left'].min(0).round(2),A['Left'].max(0).round(2))
OUT={k:OUT[k] for k in 'idle walk back run dieF dieB shotS shotB knock'.split()} # the ones motion.js plays
json.dump(dict(bones=BN,clips=OUT),open('/home/user/random/clutch/assets/soldiers/clips.json','w'),separators=(',',':'))
