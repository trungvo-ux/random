# Gear modelling: everything is raycast on to the body it belongs to, so the same few functions dress ten different people. Blender axes: +X wearer's left, -Y front, Z up.
from base import *
V3=lambda *a: np.array(a,float)
pi=math.pi
TR=dict(molle=(0,2048,512,256),scarf=(512,2048,512,256),knit=(1024,2048,512,256),shell=(1536,2048,512,256),cordura=(0,2304,512,256),strap=(512,2304,512,48),strap2=(512,2352,512,48),pouch=(512,2400,256,160),hair=(768,2400,256,160),leather=(1024,2304,512,256),metal=(1536,2304,128,128),lens=(1664,2304,128,128),plastic=(1792,2304,256,128),jersey=(1536,2432,512,128))
def unit(v): v=np.asarray(v,float); return v/np.linalg.norm(v)
def setuv(o,uv):
    l=o.data.uv_layers.get('UVMap') or o.data.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.asarray(uv,np.float32).ravel())
def loopv(o): i=np.empty(len(o.data.loops),int); o.data.loops.foreach_get('vertex_index',i); return i
def boxuv(o,px,rect,full=False):
    """planar per dominant axis, at px pixels a metre, or stretched over the whole panel for front and back"""
    c=cos(o); mn,mx=c.min(0),c.max(0); ce=(mn+mx)/2; W_,H_=rect[2]-6,rect[3]-6; uv=np.zeros((len(o.data.loops),2)); ext=np.maximum(mx-mn,1e-4)
    for p in o.data.polygons:
        n=np.abs(np.array(p.normal)); k=int(np.argmax(n*[1,1.01,1])); ax=[(1,2),(0,2),(0,1)][k]
        for l in p.loop_indices:
            q=c[o.data.loops[l].vertex_index]
            if full and k==1: uv[l]=[(q[0]-mn[0])/ext[0],(q[2]-mn[2])/ext[2]]
            else: s=min(px,W_/ext[ax[0]],H_/ext[ax[1]]); uv[l]=[.5+(q[ax[0]]-ce[ax[0]])*s/W_,.5+(q[ax[1]]-ce[ax[1]])*s/H_]
    setuv(o,uv.clip(0,1))
class Kit:
    def __init__(s): s.parts=[]
    def add(s,o,trim,tint,w='fit',hard=True,cull=True,n=None): 
        o['trim']=trim; o['tint']=list(map(float,tint)); o['w']=w; o['hard']=1 if hard else 0; o['cover']=1 if cull else 0; o['n']=n or 0; s.parts.append(o); return o
def gridobj(name,P,uv=None,closed=False,cap=False):
    """P (nu,nv,3) with a doubled seam column when closed"""
    nu,nv=P.shape[:2]; F=grid_faces(nu,nv); uv=uv if uv is not None else [(i/(nu-1),j/(nv-1)) for i in range(nu) for j in range(nv)]; o=mesh(name,P.reshape(-1,3),F,np.asarray(uv).reshape(-1,2)); return o
def orient(o,c):
    """normals away from point c"""
    k=0
    for p in o.data.polygons: k+=np.dot(np.array(p.normal),np.array(p.center)-c)*p.area
    if k<0: o.data.flip_normals()
    return o
def ring(name,B,C,z0,z1,off,nu=48,nv=6,a0=0,a1=2*pi,conv=6,sm=1,th=.004,far=.6,fold=None,rmax=None):
    """band around an axis: C(z)->(x,y). z0 bottom, z1 top, off: functions of angle or numbers"""
    f=lambda q:(q if callable(q) else (lambda *a:q)); z0,z1,off=f(z0),f(z1),f(off); full=abs(a1-a0-2*pi)<1e-6; A=np.linspace(a0,a1,nu); R=np.full((nu,nv),np.nan); Z=np.zeros((nu,nv))
    for i,a in enumerate(A):
        d=V3(math.cos(a),math.sin(a),0)
        for j in range(nv):
            z=z0(a)+(z1(a)-z0(a))*j/(nv-1); Z[i,j]=z; c=V3(*C(z),z); h=B.ray_cast(Vector(c+d*far),Vector(-d),far)
            if h[0]: R[i,j]=(np.array(h[0])-c)@d
    m=np.nanmedian(R); R=np.where(np.isnan(R),np.nanmin(R),R); 
    if rmax: R=np.minimum(R,rmax)
    ro=(lambda X:(np.roll(X[:-1],1,0),np.roll(X[:-1],-1,0))) if full else None
    def nb(X):
        if full: Y=X[:-1]; l,r=np.roll(Y,1,0),np.roll(Y,-1,0); return np.vstack([l,l[:1]]),np.vstack([r,r[:1]])
        return np.vstack([X[:1],X[:-1]]),np.vstack([X[1:],X[-1:]])
    for _ in range(conv): l,r=nb(R); R=np.maximum(R,(l+r)/2)
    for _ in range(sm): l,r=nb(R); R=(l+2*R+r)/4; R[:,1:-1]=(R[:,:-2]+2*R[:,1:-1]+R[:,2:])/4 if nv>2 else R[:,1:-1]
    def P(i,j,e): 
        a=A[i]; z=Z[i,j]; c=C(z); t=j/(nv-1); r=R[i,j]+off(a)+e; 
        if fold: 
            q=fold(a,t); r+=q[0]; z+=q[1]
        return (c[0]+math.cos(a)*r,c[1]+math.sin(a)*r,z)
    rows=[[P(i,0,-th) for i in range(nu)]]+[[P(i,j,-(th*.35) if j in(0,nv-1) else 0) for i in range(nu)] for j in range(nv)]+[[P(i,nv-1,-th) for i in range(nu)]]
    G=np.array(rows).transpose(1,0,2); v=np.r_[0,np.linspace(.02,.98,nv),1]; uv=[(i/(nu-1),q) for i in range(nu) for q in v]; o=gridobj(name,G,uv); return orient(o,V3(*C(Z.mean()),Z.mean()))
def dome(name,B,C,rim,off,nu=48,nv=12,conv=4,sm=2,th=.006,lip=.0,fold=None,squash=None,rfix=None):
    f=lambda q:(q if callable(q) else (lambda *a:q)); rim,off=f(rim),f(off); A=np.linspace(0,2*pi,nu); C=np.array(C); T=np.linspace(0,1,nv)**.95; R=np.zeros((nu,nv)); D_=np.zeros((nu,nv,3))
    for i,a in enumerate(A):
        for j,t in enumerate(T):
            e=rim(a)+(math.radians(88)-rim(a))*t; d=V3(math.cos(e)*math.cos(a),math.cos(e)*math.sin(a),math.sin(e)); D_[i,j]=d; h=B.ray_cast(Vector(C+d*.4),Vector(-d),.4); R[i,j]=(np.array(h[0])-C)@d if h[0] else np.nan
    R=np.where(np.isnan(R),np.nanmedian(R),R); nb=lambda X:(np.vstack([X[-2:-1],X[:-1]]),np.vstack([X[1:],X[1:2]]))
    for _ in range(conv): l,r=nb(R); R=np.maximum(R,(l+r)/2)
    for _ in range(sm): l,r=nb(R); R=(l+2*R+r)/4; R[:,1:-1]=(R[:,:-2]+2*R[:,1:-1]+R[:,2:])/4
    if rfix is not None: R=R*(1-rfix)+rfix*np.median(R)
    G=np.zeros((nu,nv+2,3))
    for i,a in enumerate(A):
        for j,t in enumerate(T):
            r=R[i,j]+off(a) 
            if fold: r+=fold(a,t)
            if j==0: r-=th*.3
            G[i,j+2]=C+D_[i,j]*r
        G[i,1]=C+D_[i,0]*(R[i,0]+off(a)-th); G[i,0]=C+D_[i,2]*(R[i,2]+off(a)-th)
    top=G[:,-1].mean(0); G[:,-1]=top+(G[:,-1]-top)*.0
    v=np.r_[0,.01,np.linspace(.03,1,nv)]; o=gridobj(name,G,[(i/(nu-1),q) for i in range(nu) for q in v]); return orient(o,C)
def patch(name,B,c0,nrm_,up,w,h,t,nu,nv,cyl=None,bev=.007,puff=.35,prof=None,conv=14,seed=0,rnd=.0,sink=.004,fill=0):
    """slab lying on the surface with rounded, steep edges. prof(v 0..1)->width factor. cyl=radius wraps it round"""
    n0=unit(nrm_); up=np.array(up,float); up=unit(up-n0*(up@n0)); sd=np.cross(up,n0); c0=np.array(c0,float); g=np.zeros((nu,nv)); Q=np.zeros((nu,nv,3)); Nn=np.zeros((nu,nv,3))
    # rows at the border are doubled: foot and shoulder of the edge
    U=np.r_[0,.004/w*1.2,np.linspace(bev/w,1-bev/w,nu-4),1-.004/w*1.2,1]; VV=np.r_[0,.004/h*1.2,np.linspace(bev/h,1-bev/h,nv-4),1-.004/h*1.2,1]
    for i in range(nu):
        for j in range(nv):
            a=(U[i]-.5)*w*(prof(VV[j]) if prof else 1); y=up*((VV[j]-.5)*h)
            if cyl: th_=a/cyl; n=n0*math.cos(th_)+sd*math.sin(th_); q=c0-n0*cyl+y+n*cyl
            else: n=n0; q=c0+sd*a+y
            H=B.ray_cast(Vector(q+n*.25),Vector(-n),.45); g[i,j]=(np.array(H[0])-q)@n if H[0] else np.nan; Q[i,j]=q; Nn[i,j]=n
    md=np.nanmedian(g); g=np.where(np.isnan(g),md-.0,g); g=np.maximum(g,md-.05); base=g.copy()
    for _ in range(conv): g[1:-1]=np.maximum(g[1:-1],(g[:-2]+g[2:])/2); g[:,1:-1]=np.maximum(g[:,1:-1],(g[:,:-2]+g[:,2:])/2)
    for _ in range(2): g[1:-1,1:-1]=(g[:-2,1:-1]+g[2:,1:-1]+g[1:-1,:-2]+g[1:-1,2:]+4*g[1:-1,1:-1])/8
    e=lambda k,n:0 if k in(0,n-1) else (.72 if k in(1,n-2) else 1.)
    P=np.zeros((nu,nv,3)); rs=np.random.RandomState(seed)
    for i in range(nu):
        for j in range(nv):
            k=min(e(i,nu),e(j,nv)); a=abs(U[i]*2-1); b_=abs(VV[j]*2-1); body=(1-a**4)*(1-b_**4); hh=t*(1-puff+puff*body)
            P[i,j]=Q[i,j]+Nn[i,j]*((g[i,j]+hh*k) if k else min(base[i,j],g[i,j])-sink)
    if rnd: 
        nn=noise3(P.reshape(-1,3),seed,24,2).reshape(nu,nv); P[2:-2,2:-2]+=Nn[2:-2,2:-2]*(nn[2:-2,2:-2]*rnd)[...,None]
    o=gridobj(name,P,[(U[i],VV[j]) for i in range(nu) for j in range(nv)]); n1=np.mean([p.normal for p in o.data.polygons],0)
    if n1@n0<0: o.data.flip_normals()
    return o
def rbox(name,w,d,h,b=.006,seg=2,taper=0,curve=0,cuts=0):
    """rounded box, back at y=0, outwards +y, bottom at z=0"""
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); 
    for v in bm.verts: v.co=Vector((v.co.x*w,(v.co.y+.5)*d,(v.co.z+.5)*h))
    if cuts: bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,h*.33),plane_no=(0,0,1)); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,h*.66),plane_no=(0,0,1))
    ed=[e for e in bm.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>.5]; bmesh.ops.bevel(bm,geom=ed,offset=b,segments=seg,profile=.6,affect='EDGES')
    for v in bm.verts:
        q=v.co.z/h; v.co.x*=1-taper*(1-q); v.co.y+=curve*q*q
    m=bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o); recalc(o); return o
def cyl(name,r,h,n=20,b=.003,r2=None):
    pr=[(0,0),(r-b,0),(r,b),(r2 or r,h-b),((r2 or r)-b,h),(0,h)]; V=[]; 
    for i in range(n):
        a=i/n*2*pi
        for q,z in pr[1:-1]: V.append((math.cos(a)*q,z,math.sin(a)*q))
    k=len(pr)-2; F=grid_faces(n,k,True,False)+[tuple(i*k for i in range(n)),tuple(i*k+k-1 for i in range(n))]; o=mesh(name,V,F); recalc(o); return o
def place(o,c,n,up=(0,0,1)):
    n=unit(n); up=np.array(up,float); up=unit(up-n*(up@n)); x=np.cross(n,up); M=np.stack([x,n,up],1); q=cos(o)@M.T+np.array(c); setcos(o,q); 
    if np.linalg.det(M)<0: o.data.flip_normals()
    return o
def strapuv(o,k,n): # ribbon(): profile k, n stations
    c=len(o.data.vertices); u=np.arange(c)//k/(max(1,n-1)); prof=np.array([0,.03,.12,.32,.68,.88,.97,1.]) if k==8 else np.arange(k)/k; v=prof[np.arange(c)%k]; li=loopv(o); uv=np.stack([u[li],v[li]],1); setuv(o,uv)
def strap(name,P,U,w,t=.0035,wf=None): o=ribbon(name,np.asarray(P),np.asarray(U),w,t,wfun=wf); strapuv(o,8,len(P)); return o
def tubeo(name,P,r,k=8,up=(0,0,1),closed=False): o=tube(name,P,r,k,None,up,closed); li=loopv(o); setuv(o,np.stack([(li//k)/max(1,len(P)-1)*.9+.05,(li%k)/k*.8+.1],1)); return o
def drape(B,way,n,lift,ctr,it=6):
    """polyline pulled on to the surface; returns points and outward normals"""
    P=smoothp(resample(np.array(way,float),n),3)
    for _ in range(it):
        U=[]
        for i,p in enumerate(P):
            h=B.find_nearest(Vector(p)); q,nn=np.array(h[0]),np.array(h[1]); o_=ctr(q); nn=nn if nn@(q-o_)>0 else -nn; U.append(nn); 
            P[i]=q+nn*lift
        P=smoothp(P,2); P=resample(P,n)
    U=smoothp(np.array(U),6); U/=np.linalg.norm(U,axis=1)[:,None]; return P,U
