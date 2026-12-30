# Bones, their rest positions, and how the skin follows them.
import numpy as np
from sculpt import HX,EYE,J,squash,slim,lip,LIPZ,GAZE
def fin(p): p=np.array(p,float); return np.array([p[0]*slim(p[2]),p[1],squash(p[2])])
ss=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
B=[] # name, parent, joint, segment end, radius
def add(n,p,a,b,r): B.append((n,p,fin(a),fin(b),r))
add('pelvis','',(0,.60,-.47),(0,.57,-.60),.13); add('sp1','pelvis',(0,.60,-.30),(0,.60,-.42),.15); add('sp2','sp1',(0,.60,-.12),(0,.60,-.28),.16); add('sp3','sp2',(0,.60,.06),(0,.60,-.10),.165); add('chest','sp3',(0,.60,.22),(0,.60,.10),.17)
add('neck1','chest',(0,.60,.40),(0,.58,.27),.13); add('neck2','neck1',(0,.650,.500),(0,.61,.42),.115); hd=HX.out((0,.0,.02)); add('head','neck2',hd,HX.out((0,0,.2)),.09)
add('jaw','head',HX.out((0,-.028,.070)),HX.out((0,-.07,.2)),.04)
for s,n in ((1,'L'),(-1,'R')): e=HX.out((.068*s,.050,.026)); add('ear'+n,'head',e,HX.out((.085*s,.09,.02)),.03)
for s,n in ((1,'L'),(-1,'R')): e=HX.out(EYE*[s,1,1]); add('eye'+n,'head',e,e,.01)
for s,n in ((1,'L'),(-1,'R')): e=HX.out(EYE*[s,1,1]); add('lid'+n,'head',e,e,.01)
add('belly','sp2',(0,.40,-.13),(0,.40,-.25),.05)
T=[(0,.612,-.590),(0,.580,-.695),(0,.505,-.783),(0,.405,-.845),(0,.305,-.892),(0,.222,-.960),(0,.180,-1.08)]
for i in range(6): add(f'tail{i+1}',f'tail{i}' if i else 'pelvis',T[i],T[i+1],.036)
for s,n in ((1,'L'),(-1,'R')):
    m=lambda k: np.array(J[k])*[s,1,1]
    add('scap'+n,'chest',m('scap'),m('shoulder'),.075); add('hum'+n,'scap'+n,m('shoulder'),m('elbow'),.068); add('rad'+n,'hum'+n,m('elbow'),m('wrist'),.05); add('mcp'+n,'rad'+n,m('wrist'),m('fball'),.04); add('toeF'+n,'mcp'+n,m('fball'),(.108*s,.022,.415),.042)
    add('fem'+n,'pelvis',m('hip'),m('knee'),.105); add('tib'+n,'fem'+n,m('knee'),m('hock'),.052); add('mtt'+n,'tib'+n,m('hock'),m('hball'),.036); add('toeH'+n,'mtt'+n,m('hball'),(.107*s,.022,-.362),.042)
NAMES=[b[0] for b in B]; IX={n:i for i,n in enumerate(NAMES)}
def seg(p,a,b):
    t=b-a; L=t@t; h=np.clip(((p-a)@t)/(L+1e-12),0,1); return np.linalg.norm(p-a-h[:,None]*t,axis=1),h
def headlocal(p): return np.stack(HX.inn(p[:,0],p[:,1],p[:,2]),1)
def weights(v,f,A):
    n=len(v); W=np.zeros((n,len(B)),np.float32); hl=headlocal(v); hx=np.abs(hl[:,0])
    face=ss(-.055,.045,hl[:,2]+.25*(hl[:,1]))                                    # 1 = skull
    face*=ss(.40,.47,v[:,2])
    for i,(nm,_,a,b,r) in enumerate(B):
        if nm in ('jaw','head') or nm[:3] in ('ear','eye','lid'): continue
        d,h=seg(v,a,b); d=d/r
        if nm in ('sp1','sp2','sp3','chest','pelvis','neck1','neck2'):           # the trunk is sliced along its length, not by distance
            q=v.copy(); q[:,:2]*=0; aa,bb=a.copy(),b.copy(); aa[:2]=0; bb[:2]=0
            if nm[:4]=='neck': q[:,1]=v[:,1]*.9; aa[1],bb[1]=a[1]*.9,b[1]*.9
            d=seg(q,aa,bb)[0]/.075; d=np.sqrt(d*d+.45)
            low=ss(.38,.20,v[:,1]); d=d+low*6
            if nm=='pelvis': d+=ss(-.52,-.60,v[:,2])*.0
        if nm=='belly': d=np.sqrt(d*d+.8)*1.35
        w=1/(d**5+.02)
        if nm[-1] in 'LR':
            s=1 if nm[-1]=='L' else -1; w*=ss(-.012,.03,v[:,0]*s)
            if nm[:4]=='scap': w*=ss(.40,.52,v[:,1])*ss(.10,.17,v[:,2])*ss(.47,.40,v[:,2]) *1.0
            if nm[:3]=='hum': w*=ss(.13,.20,v[:,2])*ss(.60,.48,v[:,1])
            if nm[:3]=='fem': w*=ss(.68,.54,v[:,1])*ss(-.05,-.17,v[:,2])*(1-.8*ss(.10,.05,np.abs(v[:,0]))*ss(.46,.40,v[:,1]))
        if nm[:4]=='tail': w*=ss(-.40,-.50,v[:,2])*(1 if nm!='tail1' else ss(-.44,-.53,v[:,2]))
        W[:,i]=w
    W/=W.sum(1,keepdims=True); W=np.where(W<.02,0,W); W/=W.sum(1,keepdims=True)
    hi=(.12+.88*ss(.26,.40,v[:,1]))[:,None]*.62   # loose skin on the body, crisp joints below
    for _ in range(17): W=(1-hi)*W+hi*(A@W)
    for _ in range(4): W=.5*W+.5*(A@W)
    # the skull is rigid; the jaw opens like a fan behind the corner of the mouth
    W*=(1-face)[:,None]; W[:,IX['head']]+=face
    L=lip(hl[:,0],hl[:,2]); back=np.clip(LIPZ-hl[:,2],0,1); wd=.0004+back*.95
    jw=ss(-.5,.5,(L+back*.10-hl[:,1])/wd)*ss(.030,.105,hl[:,2]); jw=np.where(hl[:,2]>LIPZ,(hl[:,1]<L)*1.,jw)*ss(-.02,.03,hl[:,2])*(v[:,2]>.5)
    W[:,IX['jaw']]=W[:,IX['head']]*jw; W[:,IX['head']]*=1-jw
    for s,nm in ((1,'earL'),(-1,'earR')):
        c=np.array([.068*s,.061,.026]); up=np.array([.50*s,.85,-.14]); up/=np.linalg.norm(up); q=hl-c; t=q@up; rr=np.linalg.norm(q-t[:,None]*up,axis=1)
        e=ss(-.020,.006,t)*ss(.050,.038,rr)*(hl[:,0]*s>.028); W[:,IX[nm]]=W[:,IX['head']]*e; W[:,IX['head']]*=1-e
    o=np.argsort(-W,1)[:,:4]; w=np.take_along_axis(W,o,1); w/=w.sum(1,keepdims=True); return o.astype(np.uint8),w
