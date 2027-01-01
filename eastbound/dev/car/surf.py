"""Tiny surface kernel: a body is one bicubic B-spline patch (half a car). All cutting happens in its (u,v) domain,
so panel gaps, glass and lights are exact cuts and every normal stays as smooth as the original surface."""
import numpy as np
def _b(t): return np.stack([(1-t)**3, 3*t**3-6*t**2+4, -3*t**3+3*t**2+3*t+1, t**3], -1)/6
class Patch:
    def __init__(s, net, disp=None):   # net [R][C][3], rows nose->tail, cols top centre -> belly centre (y>=0)
        P=np.asarray(net,float); s.R,s.C=P.shape[:2]; m=np.array([1,-1,1.])
        P=np.concatenate([P[:,1:2]*m,P,P[:,-2:-1]*m],1); P=np.concatenate([2*P[:1]-P[1:2],P,2*P[-1:]-P[-2:-1]],0); s.P=P; s.disp=disp
    def base(s,u,v):
        iu=np.clip(np.floor(u).astype(int),0,s.R-2); iv=np.clip(np.floor(v).astype(int),0,s.C-2); bu=_b(u-iu); bv=_b(v-iv); r=np.zeros(u.shape+(3,))
        for a in range(4):
            for b in range(4): r+=(bu[...,a]*bv[...,b])[...,None]*s.P[iu+a,iv+b]
        return r
    def _n(s,f,u,v,e=.012):
        ua,ub=np.clip(u-e,0,s.R-1),np.clip(u+e,0,s.R-1); va,vb=np.clip(v-e,0,s.C-1),np.clip(v+e,0,s.C-1)
        n=np.cross(f(u,vb)-f(u,va),f(ub,v)-f(ua,v)); return n/np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-9)
    def pos(s,u,v):
        p=s.base(u,v)
        if s.disp is None: return p
        return p+s._n(s.base,u,v)*s.disp(p,u,v)[...,None]
    def nor(s,u,v):
        n=s._n(s.pos,u,v); c=(v<1e-6)|(v>s.C-1-1e-6); n[c,1]=0; return n/np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-9)
class Mesh:
    """faces in uv space; tag per face"""
    def __init__(s,patch,nu,nv):
        s.p=patch; U,V=np.meshgrid(np.linspace(0,patch.R-1,nu),np.linspace(0,patch.C-1,nv),indexing='ij'); s.uv=np.stack([U.ravel(),V.ravel()],1)
        i=np.arange(nu*nv).reshape(nu,nv); a,b,c,d=i[:-1,:-1].ravel(),i[1:,:-1].ravel(),i[1:,1:].ravel(),i[:-1,1:].ravel(); s.F=np.concatenate([np.stack([a,c,b],1),np.stack([a,d,c],1)]); s.tag=np.zeros(len(s.F),int); s.upd()
    def upd(s): s.X=s.p.pos(s.uv[:,0],s.uv[:,1])
    def cut(s,g,only=None):
        """split faces along g(X,uv)=0, returns bool mask of faces with g<0. only: face mask limiting the cut"""
        for it in range(1):
            d=g(s.X,s.uv); d=np.where(np.abs(d)<1e-6,1e-6,d); sg=d<0; f=s.F; k=sg[f].sum(1); mix=(k==1)|(k==2)
            if only is not None: mix&=only(s) if callable(only) else only
            if not mix.any(): break
            M=f[mix]; t=s.tag[mix]; lone=np.where(k[mix]==1,np.argmax(sg[M],1),np.argmin(sg[M],1)); r=np.arange(len(M)); A,B,C=M[r,lone],M[r,(lone+1)%3],M[r,(lone+2)%3]
            E=np.concatenate([np.stack([A,B],1),np.stack([A,C],1)]); E2=np.sort(E,1); q,inv=np.unique(E2,axis=0,return_inverse=True); inv=inv.ravel()
            lo,hi=np.zeros(len(q)),np.ones(len(q)); ua,ub=s.uv[q[:,0]],s.uv[q[:,1]]; da=d[q[:,0]]; w=da/(da-d[q[:,1]])
            for _ in range(5):   # regula falsi in uv so cuts land exactly on the curve
                m=ua+(ub-ua)*w[:,None]; dm=g(s.p.pos(m[:,0],m[:,1]),m); same=(dm<0)==(da<0); lo=np.where(same,w,lo); hi=np.where(same,hi,w); w=(lo+hi)/2
            m=ua+(ub-ua)*w[:,None]; n0=len(s.uv); s.uv=np.concatenate([s.uv,m]); s.X=np.concatenate([s.X,s.p.pos(m[:,0],m[:,1])]); AB,AC=n0+inv[:len(M)],n0+inv[len(M):]
            s.F=np.concatenate([f[~mix],np.stack([A,AB,AC],1),np.stack([AB,B,C],1),np.stack([AB,C,AC],1)]); s.tag=np.concatenate([s.tag[~mix],t,t,t])
        c=s.uv[s.F].mean(1); return g(s.p.pos(c[:,0],c[:,1]),c)<0
    def faces(s,mask): return s.F[mask]
    def patch_geo(s,mask,off=0.):
        """compact triangles for a face mask, optionally offset along the normal"""
        f=s.F[mask]; q,inv=np.unique(f,return_inverse=True); uv=s.uv[q]; n=s.p.nor(uv[:,0],uv[:,1]); x=s.X[q]; return Geo(x+n*off,n,inv.reshape(-1,3),uv)
    def walls(s,mask,fn,steps=1):
        """side walls from the border of a region to fn(X,N)->X'. Normals face into the opening."""
        f=s.F[mask]; e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); k=np.sort(e,1); q,i,c=np.unique(k,axis=0,return_index=True,return_counts=True); e=e[i[c==1]]
        y=s.X[e][:,:,1]; e=e[~((np.abs(y)<1e-5).all(1))]; uv=s.uv[e]; a=s.X[e]; na=s.p.nor(uv[...,0],uv[...,1]); b=fn(a,na)
        v=np.concatenate([a[:,0],a[:,1],b[:,1],b[:,0]]); n=len(e); i=np.arange(n); F=np.concatenate([np.stack([i,i+2*n,i+n],1),np.stack([i,i+3*n,i+2*n],1)]); g=np.cross(a[:,1]-a[:,0],b[:,0]-a[:,0]); g/=np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9); g=-g
        # smooth along the border
        keys=e; acc={}
        for j in range(n):
            for c2 in keys[j]: acc[c2]=acc.get(c2,0)+g[j]
        ga=np.array([acc[c2] for c2 in keys[:,0]]); gb=np.array([acc[c2] for c2 in keys[:,1]]); ga=np.where((ga*g).sum(1,keepdims=True)>.7*np.linalg.norm(ga,axis=1,keepdims=True),ga,g); gb=np.where((gb*g).sum(1,keepdims=True)>.7*np.linalg.norm(gb,axis=1,keepdims=True),gb,g)
        N=np.concatenate([ga,gb,gb,ga]); N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9); return Geo(v,N,F,np.zeros((len(v),2)))
class Geo:
    def __init__(s,X,N,F,uv=None): s.X,s.N,s.F=np.asarray(X,float),np.asarray(N,float),np.asarray(F,int); s.uv=np.zeros((len(s.X),2)) if uv is None else np.asarray(uv,float)
    def mir(s): m=np.array([1,-1,1.]); return Geo(s.X*m,s.N*m,s.F[:,::-1],s.uv)
    def both(s): return join([s,s.mir()])
    def move(s,d): return Geo(s.X+np.asarray(d),s.N,s.F,s.uv)
    def rot(s,ax,a):
        c,n=np.cos(a),np.sin(a); i,j=[(1,2),(2,0),(0,1)][ax]; M=np.eye(3); M[i,i]=c; M[i,j]=-n; M[j,i]=n; M[j,j]=c; return Geo(s.X@M.T,s.N@M.T,s.F,s.uv)
    def flip(s): return Geo(s.X,-s.N,s.F[:,::-1],s.uv)
    def scale(s,k): k=np.ones(3)*k; n=s.N/k; n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-9); return Geo(s.X*k,n,s.F,s.uv)
def join(L):
    L=[g for g in L if len(g.F)]; o=0; F=[]
    for g in L: F.append(g.F+o); o+=len(g.X)
    return Geo(np.concatenate([g.X for g in L]),np.concatenate([g.N for g in L]),np.concatenate(F),np.concatenate([g.uv for g in L]))
def flat(X,F,uv=None,ang=35):
    """normals from faces, smoothed under an angle"""
    X=np.asarray(X,float); F=np.asarray(F,int); fn=np.cross(X[F[:,1]]-X[F[:,0]],X[F[:,2]]-X[F[:,0]]); ar=np.linalg.norm(fn,axis=1,keepdims=True); u=fn/np.maximum(ar,1e-12); keys=np.unique(np.round(X,5),axis=0,return_inverse=True)[1].ravel(); by={}
    for i,f in enumerate(F):
        for c in f: by.setdefault(keys[c],[]).append(i)
    N=np.zeros((len(F)*3,3)); ca=np.cos(np.radians(ang))
    for i,f in enumerate(F):
        for j,c in enumerate(f):
            l=by[keys[c]]; w=u[l]@u[i]>ca; N[i*3+j]=(fn[l]*w[:,None]).sum(0)
    N/=np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-12); return weld(Geo(X[F].reshape(-1,3),N,np.arange(len(F)*3).reshape(-1,3),None if uv is None else np.asarray(uv)[F].reshape(-1,2)))
def weld(g):
    k=np.round(np.concatenate([g.X*1e5,g.N*200,g.uv*1e4],1)).astype(np.int64); q,i,inv=np.unique(k,axis=0,return_index=True,return_inverse=True); return Geo(g.X[i],g.N[i],inv.ravel()[g.F],g.uv[i])
def box(c,s,b=.0,seg=2):
    """rounded box, centre c, full size s"""
    c=np.asarray(c,float); h=np.asarray(s,float)/2; b=min(b,h.min()*.98); n=seg+1; X=[];N=[];F=[];o=0
    for ax in range(3):
        for sg in (1,-1):
            i,j=(ax+1)%3,(ax+2)%3; t=np.linspace(0,np.pi/4,n) if b>0 else np.array([0.]); k=np.tan(t)
            a=np.concatenate([-(h[i]-b)-b*k[::-1],(h[i]-b)+b*k]) if b>0 else np.array([-h[i],h[i]]); d=np.concatenate([-(h[j]-b)-b*k[::-1],(h[j]-b)+b*k]) if b>0 else np.array([-h[j],h[j]])
            A,D=np.meshgrid(a,d,indexing='ij'); P=np.zeros(A.shape+(3,)); P[...,i]=A; P[...,j]=D; P[...,ax]=sg*h[ax]
            if b>0: Q=np.clip(P,-(h-b),h-b); dr=P-Q; l=np.linalg.norm(dr,axis=-1,keepdims=True); nn=dr/np.maximum(l,1e-9); P=Q+nn*b
            else: nn=np.zeros_like(P); nn[...,ax]=sg
            m=np.arange(A.size).reshape(A.shape)+o; q=[m[:-1,:-1].ravel(),m[1:,:-1].ravel(),m[1:,1:].ravel(),m[:-1,1:].ravel()]; f=np.concatenate([np.stack([q[0],q[1],q[2]],1),np.stack([q[0],q[2],q[3]],1)]); F.append(f if sg>0 else f[:,::-1]); X.append(P.reshape(-1,3)+c); N.append(nn.reshape(-1,3)); o+=A.size
    return Geo(np.concatenate(X),np.concatenate(N),np.concatenate(F))
def lathe(prof,n=48,ang=30,ax=1,cap=False):
    """profile [(r,h)] spun around axis ax, h along it"""
    p=np.asarray(prof,float); t=np.linspace(0,2*np.pi,n+1); i,j=(ax+1)%3,(ax+2)%3; X=[];N=[];F=[];UV=[]; o=0; d=np.diff(p,axis=0); sn=np.stack([d[:,1],-d[:,0]],1); sn/=np.maximum(np.linalg.norm(sn,axis=1,keepdims=True),1e-9); ca=np.cos(np.radians(ang)); L=np.concatenate([[0],np.cumsum(np.hypot(*d.T))])
    for k in range(len(d)):
        na=sn[k]+(sn[k-1] if k>0 and sn[k-1]@sn[k]>ca else 0); nb=sn[k]+(sn[k+1] if k+1<len(d) and sn[k+1]@sn[k]>ca else 0); na=na/np.linalg.norm(na); nb=nb/np.linalg.norm(nb)
        for q,nn,l in((p[k],na,L[k]),(p[k+1],nb,L[k+1])):
            P=np.zeros((n+1,3)); P[:,i]=q[0]*np.cos(t); P[:,j]=q[0]*np.sin(t); P[:,ax]=q[1]; M=np.zeros((n+1,3)); M[:,i]=nn[0]*np.cos(t); M[:,j]=nn[0]*np.sin(t); M[:,ax]=nn[1]; X.append(P);N.append(M);UV.append(np.stack([t/(2*np.pi),np.full(n+1,l)],1))
        a=np.arange(n)+o; b=a+n+1; F+= [np.stack([a,a+1,b+1],1),np.stack([a,b+1,b],1)]; o+=2*(n+1)
    return Geo(np.concatenate(X),np.concatenate(N),np.concatenate(F),np.concatenate(UV))
def tube(path,r,n=10,closed=False):
    P=np.asarray(path,float); T=np.gradient(P,axis=0) if not closed else np.roll(P,-1,0)-np.roll(P,1,0); T/=np.linalg.norm(T,axis=1,keepdims=True); up=np.array([0,0,1.]); A=np.cross(T,up); bad=np.linalg.norm(A,axis=1)<1e-3; A[bad]=[0,1,0]; A/=np.linalg.norm(A,axis=1,keepdims=True); B=np.cross(T,A); t=np.linspace(0,2*np.pi,n,endpoint=False); r=np.broadcast_to(np.asarray(r,float),(len(P),)) if np.ndim(r)<2 else r
    O=np.cos(t)[None,:,None]*A[:,None]+np.sin(t)[None,:,None]*B[:,None]; X=P[:,None]+O*r[:,None,None]; m=len(P); idx=np.arange(m*n).reshape(m,n); R=range(m if closed else m-1); F=[]
    for i in R:
        a=idx[i]; b=idx[(i+1)%m]; F+=[np.stack([a,np.roll(a,-1),np.roll(b,-1)],1),np.stack([a,np.roll(b,-1),b],1)]
    return Geo(X.reshape(-1,3),O.reshape(-1,3),np.concatenate(F)[:,::-1] )
def poly_sd(px,py,poly,r=0.):
    """signed distance to a closed polygon, negative inside, corners rounded by r (polygon is the outer shape)"""
    P=np.asarray(poly,float); Q=np.roll(P,-1,0); d=np.full(px.shape,1e9); s=np.ones(px.shape)
    for a,b in zip(P,Q):
        e=b-a; wx,wy=px-a[0],py-a[1]; t=np.clip((wx*e[0]+wy*e[1])/(e@e),0,1); d=np.minimum(d,(wx-e[0]*t)**2+(wy-e[1]*t)**2); c1=py>=a[1]; c2=py<b[1]; c3=e[0]*wy>e[1]*wx; al=(c1&c2&c3)|(~c1&~c2&~c3); s=np.where(al,-s,s)
    return s*np.sqrt(d)-r
def smooth_closed(pts,n=12):
    P=np.asarray(pts,float); m=len(P); o=[]
    for i in range(m):
        a,b,c,d=P[i-1],P[i],P[(i+1)%m],P[(i+2)%m]
        for t in np.linspace(0,1,n,endpoint=False): o.append(.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(o)
