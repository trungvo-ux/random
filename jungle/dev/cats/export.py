# verts.npz + lods.npz -> assets/animals/cat.bin : [u32 length][json header][buffers]. Three skins that share one picture, plus eyes, teeth, claws, tongue, whiskers.
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); import numpy as np, json; from scipy.spatial import cKDTree; from rig import *; from sculpt import ER,EYE,GAZE
W='/opt/jungle/work_cats/'; L=np.load(W+'lods.npz'); D=np.load(W+'verts.npz'); H=np.load(W+'smooth.npz'); V0=D['v']; n0=len(V0); full=np.zeros((n0,len(B)),np.float32); np.put_along_axis(full,D['si'].astype(int),D['sw'],1)
ht=cKDTree(H['v']); t0=cKDTree(V0); bufs=[]; off=0
def push(a):
    global off; b=a.tobytes(); b+=b'\0'*(-len(b)%4); o=off; bufs.append(b); off+=len(b); return o
def quantw(W4): # integer weights that add up to 255
    q=np.floor(W4*255).astype(int); q[:,0]+=255-q.sum(1); return q.astype(np.uint8)
LO=np.array([-.45,-.05,-1.15]); SP=np.array([.90,.95,2.15])
def pos(v): return np.round((v-LO)/SP*65535).astype(np.uint16)
def geo(v,f,uv,nr,si,sw,extra):
    g=dict(n=len(v),tris=len(f)); g['pos']=push(np.c_[pos(v),np.zeros(len(v),np.uint16)].astype(np.uint16)); g['nrm']=push(np.c_[np.round(nr*127),np.zeros(len(v))].astype(np.int8)); g['uv']=push(np.round(np.clip(uv,0,1)*65535).astype(np.uint16)); g['si']=push(si.astype(np.uint8)); g['sw']=push(quantw(sw)); g['ex']=push(extra); g['idx']=push(f.astype(np.uint16)); return g
skins=[]
for i in range(3):
    v,f,u=L[f'v{i}'].astype(float),L[f'f{i}'],L[f'u{i}']
    d,j=t0.query(v,k=4); w=1/(d+1e-4)**2; w/=w.sum(1,keepdims=True); Wt=(full[j]*w[...,None]).sum(1); o=np.argsort(-Wt,1)[:,:4]; sw=np.take_along_axis(Wt,o,1); sw/=sw.sum(1,keepdims=True)
    C=(D['comb'][j]*w[...,None]).sum(1); C/=np.linalg.norm(C,axis=1,keepdims=True)+1e-9; ln=(D['ln'][j]*w).sum(1); 
    if i==0: N=D['n']
    else: # lighter skins borrow the sculpt's own normals
        d2,k=ht.query(v,k=12); N=H['n'][k].sum(1); N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    key=np.c_[f.reshape(-1),np.round(u.reshape(-1,2)*65535).astype(int)]; uq,inv=np.unique(key,axis=0,return_inverse=True); a=uq[:,0]; F=inv.reshape(-1,3)
    ex=np.c_[np.round(C[a]*127),np.clip(np.round(ln[a]/.032*127),0,127)].astype(np.int8)
    skins.append(geo(v[a],F,uq[:,1:]/65535,N[a],o[a],sw[a],ex)); print('lod',i,len(a),len(F))
# --- the hard parts. colour + roughness travel per vertex
PV,PF,PN,PC,PB=[],[],[],[],[]; cnt=0
def part(v,f,col,rough,bone):
    global cnt; v=np.array(v,float); f=np.array(f,int); nn=np.zeros_like(v); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); [np.add.at(nn,f[:,i],fn) for i in range(3)]; nn/=np.linalg.norm(nn,axis=1,keepdims=True)+1e-12
    col=np.broadcast_to(np.array(col,float),(len(v),3)); PV.append(v); PF.append(f+cnt); PN.append(nn); PC.append(np.c_[col,np.full(len(v),rough)]); PB.append(np.full(len(v),IX[bone])); cnt+=len(v)
def horn(path,rad,flat=1.,sides=10,lat=(1,0,0)): # tapered tube along a path
    P=np.array(path,float); v=[];f=[]; m=len(P)
    for i in range(m):
        t=P[min(i+1,m-1)]-P[max(i-1,0)]; t/=np.linalg.norm(t); u=np.array(lat,float); u-=t*(u@t); u/=np.linalg.norm(u); w=np.cross(t,u)
        for k in range(sides): a=2*np.pi*k/sides; v.append(P[i]+(u*np.cos(a)*flat+w*np.sin(a))*rad[i])
    for i in range(m-1):
        for k in range(sides): a,b=i*sides+k,i*sides+(k+1)%sides; f+=[(a,b,b+sides),(a,b+sides,a+sides)]
    return np.array(v),f
def curve(a,d,l,bend,n=6): a,d,bend=map(lambda q:np.array(q,float),(a,d,bend)); d/=np.linalg.norm(d); return [a+d*l*t+bend*l*t*t for t in np.linspace(0,1,n)]
hx=lambda v: np.array([HX.out(p) for p in v]); iv=np.array([.78,.70,.52]); 
def tooth(c,d,l,r,bend,bone,flat=1.):
    p=curve(c,d,l,bend,7); t=np.linspace(0,1,7); v,f=horn(p,r*np.sqrt(np.clip(1-t**1.7,0,1))+.0003,flat,10); part(hx(v),f,iv*(np.repeat(.62+.38*np.minimum(t*2.5,1),10)[:,None]),.22,bone)
for s in (1,-1):
    tooth((.0240*s,-.0290,.2050),(0,-1,.10),.0370,.0058,(0,0,-.16),'head'); tooth((.0190*s,-.0635,.2110),(.05*s,1,.12),.0300,.0052,(0,0,-.16),'jaw')
    for x,l in ((.0035,.0072),(.0095,.0078),(.0152,.0092)): tooth((x*s,-.0335,.2165-x*.25),(0,-1,.05),l,.0030,(0,0,-.1),'head',1.1); tooth((x*.9*s,-.0590,.2150-x*.25),(0,1,.05),l*.85,.0026,(0,0,-.1),'jaw',1.1)
    for z,l,r in ((.176,.012,.0058),(.158,.016,.0078),(.139,.012,.0070)): tooth((.0285*s,-.0320,z),(-.05*s,-1,0),l,r,(0,0,-.1),'head',.55); tooth((.0245*s,-.0600,z-.005),(.05*s,1,0),l*.95,r,(0,0,-.1),'jaw',.55)
# tongue
z=np.linspace(.085,.208,12); r=np.interp(z,[.085,.11,.17,.195,.208],[.016,.021,.020,.015,.002]); path=[(0,-.0545+.004*np.sin((q-.085)*30),q) for q in z]; v,f=horn(path,r,1.,16); v=np.array(v); cy=np.repeat([p[1] for p in path],16); v[:,1]=cy+(v[:,1]-cy)*.42-.0035*np.exp(-(v[:,0]/.004)**2)*(v[:,1]>cy); part(hx(v),f,np.array([.27,.085,.08]),.38,'jaw')
# claws: hooked, in their sheaths until wanted
def claws(c,zb,s,front,side,bone):
    dx=[-.0360,-.0125,.0125,.0360]; dz=[-.012,.004,.006,-.008]
    for i in range(4):
        x=c+dx[i]*s*1.10; zz=zb+dz[i]+.054; p=curve((x,.0245,zz),(dx[i]*2,.05,1),.026 if front else .020,(0,-.62,-.10),6); t=np.linspace(0,1,6); v,f=horn(p,.0042*(1-t)**.8+.0002,.62,8); v=np.array(v)
        v[:,0]*=side; v=np.array([fin(q) for q in v]); f=[t_ if side>0 else t_[::-1] for t_ in f]; part(v,f,np.array([.30,.24,.18])*np.repeat(.55+.6*t,8)[:,None],.3,bone)
for side,n in ((1,'L'),(-1,'R')): claws(.108,.340,1.12,1,side,'toeF'+n); claws(.107,-.437,1.04,0,side,'toeH'+n)
# upper lids: caps that sit inside the brow and roll down over the eye
for s,n in ((1,'L'),(-1,'R')):
    g=GAZE*[s,1,1]; u=np.array([0,1,0])-g*g[1]; u/=np.linalg.norm(u); r=np.cross(u,g); slant=.16*s; r,u=r*np.cos(slant)-u*np.sin(slant)*0+u*.0,u; v=[];f=[]; na,nb=9,15
    for i in range(na):
        el=np.radians(30+i*13.)
        for k in range(nb): az=np.radians(-88+176*k/(nb-1)); d=(g*np.cos(el)+u*np.sin(el))*np.cos(az)+r*np.sin(az); v.append(HX.out(EYE*[s,1,1]+d*ER*1.118))
    for i in range(na-1):
        for k in range(nb-1): a,b=i*nb+k,i*nb+k+1; f+=[(a,b,b+nb),(a,b+nb,a+nb)]
    v=np.array(v); f=np.array(f); c=HX.out(EYE*[s,1,1]); q=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); 
    if ((v[f[:,0]]-c)*q).sum()<0: f=f[:,::-1]
    col=np.repeat(np.array([[.012,.009,.008],[.018,.013,.010]]+[[.040,.027,.018]]*(na-2)),nb,0); part(v,f,col,.7,'lid'+n)
# whiskers
hard=sum(len(q) for q in PF)*3
rng=np.random.RandomState(4)
for s in (1,-1):
    for row in range(4):
        for k in range(5 if row in(1,2) else 4):
            zz=.226-k*.0105-row*.002; y=-.0135-row*.0085; x=.0285+.0235*min(1,k*.35+.35)*(1 if row<3 else .9); l=(.055+.021*k)*rng.uniform(.85,1.1); d=(1.*s,.10-.16*row+rng.uniform(-.06,.06),.25-.22*k); p=curve((x*s,y,zz),d,l,(0,-.10-.08*rng.rand(),-.32),8); t=np.linspace(0,1,8); v,f=horn(p,.00042*(1-t)**.7+.00006,1.,3); part(hx(v),f,(.40,.38,.34),.5,'head')
    for k in range(3): p=curve(((.030+.006*k)*s,.0545,.150-.004*k),((.25+.2*k)*s,1,.25),.055-.008*k,(.1*s,-.05,-.45),6); t=np.linspace(0,1,6); v,f=horn(p,.0003*(1-t)**.7+.00005,1.,3); part(hx(v),f,(.36,.34,.30),.5,'head')
v,f,nr,c,b=np.concatenate(PV),np.concatenate(PF),np.concatenate(PN),np.concatenate(PC),np.concatenate(PB); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])
one=lambda b:(np.c_[b,np.zeros((len(b),3))].astype(int),np.tile([1.,0,0,0],(len(b),1)))
si,sw=one(b); parts=geo(v,f,np.zeros((len(v),2)),nr,si,sw,np.round(np.sqrt(c)*127).astype(np.int8)); parts['hard']=hard; print('parts',len(v),len(f))
# eyes: a ball with a cornea. uv is the position on the front of the eye, .5 at the pupil's centre, 1 = one radius
EV,EF,EN,EU,EB=[],[],[],[],[]; m=0
for s,n in ((1,'L'),(-1,'R')):
    g=GAZE*[s,1,1]; u=np.array([0,1,0])-g*g[1]; u/=np.linalg.norm(u); r=np.cross(u,g); th=np.concatenate([np.linspace(0,.75,10),np.linspace(.9,2.6,8)]); ns=24
    for t in th:
        bul=.115*np.clip(1-(t/.72)**2,0,1); R=ER*(.985+bul)
        for k in range(ns): a=2*np.pi*k/ns; d=g*np.cos(t)+(r*np.cos(a)+u*np.sin(a))*np.sin(t); EV.append(HX.out(EYE*[s,1,1]+d*R)); EU.append((.5+.5*np.sin(min(t,1.57))*np.cos(a),.5+.5*np.sin(min(t,1.57))*np.sin(a))); nd=HX.out(d)-HX.out((0,0,0)); EN.append(nd/np.linalg.norm(nd)); EB.append(IX['eye'+n])
    for i in range(len(th)-1):
        for k in range(ns): a,b=m+i*ns+k,m+i*ns+(k+1)%ns; q=[(a,b+ns,b),(a,a+ns,b+ns)]; EF+=q
    m+=len(th)*ns
EV,EF=np.array(EV),np.array(EF); a=EV[EF]; fn=np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]); wrong=(fn*np.array(EN)[EF[:,0]]).sum(1)<0; EF[wrong]=EF[wrong][:,::-1]
si,sw=one(np.array(EB)); eyes=geo(EV,EF,np.array(EU),np.array(EN),si,sw,np.zeros((len(EV),4),np.int8))
hdr=dict(lo=LO.tolist(),sp=SP.tolist(),fur=.032,bones=[dict(n=b[0],p=IX.get(b[1],-1),a=np.round(b[2],5).tolist(),b=np.round(b[3],5).tolist()) for b in B],skins=skins,parts=parts,eyes=eyes,eye=HX.out(EYE).round(5).tolist(),gaze=(HX.out(GAZE)-HX.out((0,0,0))).round(4).tolist(),er=round(ER*HX.sc,5))
j=json.dumps(hdr,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); open('/home/user/random/jungle/assets/animals/cat.bin','wb').write(np.uint32(len(j)).tobytes()+j+b''.join(bufs)); print('bytes',len(j)+off+4)
