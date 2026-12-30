# lods.npz + smooth.npz -> skin weights, comb, fur length, AO, and three pictures: colour, normal, mask.
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); import numpy as np, time
from scipy.spatial import cKDTree; from scipy.sparse import coo_matrix, diags; from rig import *; from sculpt import ER
W='/opt/jungle/work_cats/'; t0=time.time(); RES=int(sys.argv[1]) if len(sys.argv)>1 else 1024
L=np.load(W+'lods.npz'); H=np.load(W+'smooth.npz'); V=L['v0'].astype(float); F=L['f0']; UV=L['u0'].astype(float); lab=L['lab']; n=len(V)
say=lambda *a: print(*a,round(time.time()-t0,1),flush=True)
tree=cKDTree(H['v'])
def hn(p,k=3):
    d,i=tree.query(p,k=k,workers=2); w=1/(d+1e-5); q=(H['n'][i]*w[...,None]).sum(1); return q/(np.linalg.norm(q,axis=1,keepdims=True)+1e-9)
def vn(V,F):
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); q=np.zeros_like(V); [np.add.at(q,F[:,i],fn) for i in range(3)]; return q/(np.linalg.norm(q,axis=1,keepdims=True)+1e-12)
N=vn(V,F)
e=np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; A=diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
si,sw=weights(V,F,A); say('weights')
hl=headlocal(V); X=np.abs(V[:,0]); onhead=np.zeros(n)
for i,nm in enumerate(NAMES):
    if nm in('head','jaw') or nm[:3]=='ear': onhead+=((si==i)*sw).sum(1)
onlimb=np.zeros(n); ontail=np.zeros(n)
for i,nm in enumerate(NAMES):
    q=((si==i)*sw).sum(1)
    if nm[:3] in('rad','mcp','toe','tib','mtt'): onlimb+=q
    if nm[:3] in('hum','fem'): onlimb+=q*.6
    if nm[:4]=='tail': ontail+=q
# comb
C=np.zeros((n,3))
for i,(nm,_,a,b,r) in enumerate(B):
    q=((si==i)*sw).sum(1)[:,None]; d=b-a
    if nm in('pelvis','sp1','sp2','sp3','chest','belly','neck1','neck2') : d=np.array([0,-.18,-1.])
    if nm in('head','jaw') or nm[:3]=='ear': continue
    if nm[:4]=='scap': d=np.array([0,-.75,-.6])
    if nm[:3]=='fem': d=np.array([0,-.85,-.45])
    if nm[:3]=='hum': d=np.array([0,-.9,-.35])
    if np.linalg.norm(d)<1e-6: continue
    C+=q*d/np.linalg.norm(d)
nose=HX.out((0,.004,.262)); r=V-nose; r/=np.linalg.norm(r,axis=1,keepdims=True)+1e-9; r[:,1]-=.10; C=C*(1-onhead)[:,None]+r*onhead[:,None]
eu=np.array([.50,.85,-.14]); eu/=np.linalg.norm(eu); q=hl*[1,1,1]; q[:,0]=np.abs(q[:,0]); eq=q-[.068,.061,.026]; et=eq@eu; er=np.linalg.norm(eq-et[:,None]*eu,axis=1); ear=ss(-.004,.012,et)*ss(.045,.036,er)*(q[:,0]>.03)
upw=np.stack([eu[0]*np.sign(V[:,0]),np.full(n,eu[1]*HX.c-eu[2]*HX.s),np.full(n,eu[1]*HX.s+eu[2]*HX.c)],1); C=C*(1-ear)[:,None]+upw*ear[:,None]
for _ in range(14): C=C-(C*N).sum(1)[:,None]*N; C/=np.linalg.norm(C,axis=1,keepdims=True)+1e-9; C=.4*C+.6*(A@C)
C=C-(C*N).sum(1)[:,None]*N; C/=np.linalg.norm(C,axis=1,keepdims=True)+1e-9
Nl=np.stack([N[:,0]*np.sign(V[:,0]),N[:,1]*HX.c+N[:,2]*HX.s,-N[:,1]*HX.s+N[:,2]*HX.c],1)     # normals in the head frame, right half folded
earin=ear*ss(.0,.35,Nl@np.array([.40,.06,.90]))*ss(.0315,.026,er)
# bare skin: nose leather, lips, lids, pads, the inside of the mouth
def bare(p,nl,pw):
    x=np.abs(p[:,0]); y,z=p[:,1],p[:,2]
    ns=ss(.0262,.0238,x+.25*np.maximum(-y,0)+.25*np.maximum(y-.006,0))*ss(.2275,.2305,z-.25*np.maximum(y-.010,0)+.12*np.maximum(.012-x,0))*ss(-.0125,-.0100,y+.10*x)*ss(.0190,.0165,y)
    ns=np.maximum(ns,ss(.0026,.0013,x)*ss(.225,.23,z)*(y<0)*(y>-.034))
    L_=lip(x,z); dl=np.abs(y-L_); lp=ss(.0052,.0026,dl)*(z>LIPZ-.006)*ss(.012,.03,z-.05)
    cav=((x/.036)**2+((y+.047)/.0190)**2+((z-.166)/.0545)**2<1.0)|((x<.030)&(np.abs(y+.045)<.018)&(z>.075)&(z<.17))
    de=np.linalg.norm(np.stack([x,y,z],1)-EYE,axis=1); g=(np.stack([x,y,z],1)-EYE)@GAZE; lid=ss(ER+.0022,ER+.0010,de)*(g>-.02)
    return ns,lp,cav*1.,lid
def pads(p,nr):  # soles
    return ss(.0115,.0070,p[:,1])*ss(-.60,-.88,nr[:,1])
ns,lp,cav,lid=bare(hl,Nl,V); pd=pads(V,N); hd=(onhead>.5)
bald=np.clip(np.maximum.reduce([ns*hd,lp*hd,cav*hd,lid*hd,pd]),0,1)
y,z=V[:,1],V[:,2]; nd=-N[:,1]
ln=.0125+.012*ss(.3,.9,nd)*ss(.42,.34,y)*ss(-.42,-.3,z)*ss(.45,.3,z)*(1-onlimb)+.004*ss(.30,.42,z)*(1-onlimb)
ln=ln*(1-onlimb)+onlimb*(.0085+.004*ss(.2,.8,-N[:,2])); ln=ln*(1-ontail)+.0135*ontail
paw=ss(.085,.05,y); ln=ln*(1-paw)+.0062*paw
zz=hl[:,2]; face=.0038+.0085*ss(.20,.05,zz)+.010*ss(.075,.095,np.abs(hl[:,0]))*ss(.15,.09,zz)*ss(.05,.0,hl[:,1])+.004*ss(-.04,-.075,hl[:,1])*ss(.24,.18,zz)
ln=ln*(1-onhead)+face*onhead; ln=ln*(1-ear)+.0050*ear; ln=ln+earin*.0085
de=np.linalg.norm(np.stack([np.abs(hl[:,0]),hl[:,1],hl[:,2]],1)-EYE,axis=1); ln*=1-.75*hd*ss(ER+.012,ER+.003,de)
for _ in range(3): ln=.5*ln+.5*(A@ln)
ln*=ss(.65,.15,bald)
say('comb')
# ambient occlusion per vertex
import bpy; from mathutils.bvhtree import BVHTree; from mathutils import Vector
bv=BVHTree.FromPolygons([Vector(p) for p in V],[tuple(int(i) for i in f) for f in F]); rng=np.random.RandomState(1); dirs=rng.normal(size=(40,3)); dirs/=np.linalg.norm(dirs,axis=1,keepdims=True); ao=np.zeros(n)
for i in range(n):
    m=N[i]; o=Vector(V[i]+m*.002); h=0.
    for d_ in dirs:
        w=d_+m*1.02; w/=np.linalg.norm(w); r_=bv.ray_cast(o,Vector(w),.35)
        if r_[0] is not None: h+=1-min(r_[3]/.35,1)**.5
    ao[i]=1-h/len(dirs)
ao=.4*ao+.6*(A@ao); say('ao',ao.min(),ao.mean())
np.savez(W+'verts.npz',v=V,n=N,si=si,sw=sw,comb=C,ln=ln,ao=ao,bald=bald,A=0)
# --- raster the charts
TI=np.full((RES,RES),-1,np.int32); BC=np.zeros((RES,RES,3),np.float32); P2=UV*RES
for t in range(len(F)):
    a,b,c=P2[t]; x0,x1=int(max(min(a[0],b[0],c[0])-1.5,0)),int(min(max(a[0],b[0],c[0])+2.5,RES)); y0,y1=int(max(min(a[1],b[1],c[1])-1.5,0)),int(min(max(a[1],b[1],c[1])+2.5,RES))
    den=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1])
    if abs(den)<1e-9: continue
    gx=np.arange(x0,x1)+.5; gy=np.arange(y0,y1)[:,None]+.5
    w1=((gx-a[0])*(c[1]-a[1])-(c[0]-a[0])*(gy-a[1]))/den; w2=((b[0]-a[0])*(gy-a[1])-(gx-a[0])*(b[1]-a[1]))/den; w0=1-w1-w2
    tol=.02; m=(w0>=-tol)&(w1>=-tol)&(w2>=-tol)
    if m.any(): TI[y0:y1,x0:x1][m]=t; BC[y0:y1,x0:x1][m]=np.stack([w0,w1,w2],-1)[m]
ok=TI>=0; ti=TI[ok]; bc=np.clip(BC[ok],0,1).astype(float); bc/=bc.sum(1,keepdims=True); say('raster',ok.mean())
I=lambda a: (a[F[ti]]*(bc[...,None] if a.ndim>1 else bc)).sum(1)
P=I(V); NL=I(N); NL/=np.linalg.norm(NL,axis=1,keepdims=True); CB=I(C); CB/=np.linalg.norm(CB,axis=1,keepdims=True)+1e-9
NH=hn(P); say('normals')
# value noise
def h3(i,j,k,s): 
    q=(i*374761393+j*668265263+k*1274126177+s*987654321).astype(np.int64)&0xffffffff; q=((q^(q>>13))*1274126177)&0xffffffff; return ((q^(q>>16))&0xffffff)/16777215.
def noise(p,f,s=0):
    q=p*f; i=np.floor(q).astype(np.int64); u=q-i; u=u*u*(3-2*u); r=0
    for a in (0,1):
        for b in (0,1):
            for c in (0,1): r=r+h3(i[:,0]+a,i[:,1]+b,i[:,2]+c,s)*(u[:,0] if a else 1-u[:,0])*(u[:,1] if b else 1-u[:,1])*(u[:,2] if c else 1-u[:,2])
    return r
fbm=lambda p,f,s=0,o=3: sum(noise(p,f*2**k,s+k)*.5**k for k in range(o))/sum(.5**k for k in range(o))
def lic(p,d,f,ln_,s,k=9): return sum(noise(p+d*ln_*(j/(k-1)-.5),f,s) for j in range(k))/k
st1=lic(P,CB,900,.016,5); st2=lic(P,CB,380,.030,9); st1=np.clip((st1-.5)*3.2+.5,0,1); st2=np.clip((st2-.5)*3+.5,0,1); say('streaks')
import paint_coat as pc
col,dark=pc.coat(dict(P=P,N=NL,C=CB,hl=headlocal(P),st1=st1,st2=st2,noise=noise,fbm=fbm,onhead=I(onhead),onlimb=I(onlimb),ontail=I(ontail),ear=I(ear),earin=I(earin),bare=bare,pads=pads,V=V,Vn=N,Vc=C,F=F,Von=onhead,Vlimb=onlimb,Vtail=ontail,Vear=ear,say=say)); say('coat')
hlp=headlocal(P); ns,lp,cv_,lid=bare(hlp,None,None); hh=I(onhead)>.5; b_=np.clip(np.maximum.reduce([ns*hh,lp*hh,cv_*hh,lid*hh,pads(P,NL)]),0,1)
# tiny relief on the bare parts: pebbled leather, creased pads
def grad(fn,e=.0004): g=np.stack([fn(P+np.eye(3)[i]*e)-fn(P-np.eye(3)[i]*e) for i in range(3)],1)/(2*e); return g-(g*NH).sum(1)[:,None]*NH
g=grad(lambda p: noise(p,1300,31)*.00022+noise(p,520,32)*.0002)*b_[:,None]; NH=NH-g; NH/=np.linalg.norm(NH,axis=1,keepdims=True)
g=grad(lambda p: lic(p,CB,700,.012,41,5)*.0005)*(1-b_)[:,None]; NH=NH-g; NH/=np.linalg.norm(NH,axis=1,keepdims=True)
# tangent space exactly as three.js derives it from screen-space derivatives
d1=V[F[:,1]]-V[F[:,0]]; d2=V[F[:,2]]-V[F[:,0]]; u1=UV[:,1]-UV[:,0]; u2=UV[:,2]-UV[:,0]
fnm=np.cross(d1,d2); a2=np.linalg.norm(fnm,axis=1,keepdims=True)+1e-15; fnm/=a2
gu=(np.cross(fnm,d2)*-u1[:,:1]+np.cross(fnm,d1)*u2[:,:1])/a2*-1; gv=(np.cross(fnm,d2)*-u1[:,1:]+np.cross(fnm,d1)*u2[:,1:])/a2*-1
# gradient of u over the triangle: check sign against the definition du = gu . d1
sg=np.sign(((gu*d1).sum(1)*u1[:,0]).sum()); gu*=sg; gv*=sg
T=gu[ti]; Bt=gv[ti]; T=T-(T*NL).sum(1)[:,None]*NL; Bt=Bt-(Bt*NL).sum(1)[:,None]*NL; sc=1/np.sqrt(np.maximum((T*T).sum(1),(Bt*Bt).sum(1))+1e-20); T*=sc[:,None]; Bt*=sc[:,None]
M=np.stack([T,Bt,NL],2); det=np.linalg.det(M); bad=np.abs(det)<.05; M[bad]=np.eye(3); s=np.linalg.solve(M,NH[...,None])[...,0]; s[bad]=[0,0,1]; s[:,2]=np.maximum(s[:,2],.05); s/=np.linalg.norm(s,axis=1,keepdims=True); say('tangent')
def full(a,fill):
    from scipy.ndimage import distance_transform_edt
    o=np.zeros((RES,RES,a.shape[1]),np.float32); o[ok]=a; i=distance_transform_edt(~ok,return_distances=False,return_indices=True); return o[i[0],i[1]]
from PIL import Image
sv=lambda a,f,q,r: Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).resize((r,r),Image.LANCZOS).save(f,quality=q,method=6)
OUT='/home/user/random/jungle/assets/animals/' if RES>=2048 else W
srgb=lambda c: np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055)
AO=I(ao); lnT=I(ln)
sv(full(srgb(col),0),OUT+'cat_color.webp',90,RES); sv(full(s*.5+.5,0),OUT+'cat_normal.webp',88,RES//2); sv(full(np.stack([AO,1-b_,dark],1),0),OUT+'cat_mask.webp',86,RES//2); say('saved')
