# Small hard-surface modelling kit on bpy. Everything is in gun space (+Z barrel, +Y up). Parts carry: node (which movable piece), mat (paint.py material), bv (bevel width).
import bpy, bmesh, math, numpy as np
from mathutils import Matrix, Vector
parts=[]; cur=dict(node='body',mat='steel')
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); parts.clear(); cur.update(node='body',mat='steel')
def use(node=None,mat=None):
    if node: cur['node']=node
    if mat: cur['mat']=mat
def obj(V,F,bv=.0006,sg=2,mat=None,node=None,tmp=False,ang=32):
    me=bpy.data.meshes.new('p'); me.from_pydata([tuple(map(float,v)) for v in V],[],F); bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-6); bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    if bm.calc_volume(signed=True)<0: bmesh.ops.reverse_faces(bm,faces=bm.faces)
    bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('p',me); bpy.context.scene.collection.objects.link(o)
    o['bv']=bv; o['sg']=sg; o['mat']=mat or cur['mat']; o['node']=node or cur['node']; o['ang']=ang
    if not tmp: parts.append(o)
    return o
def rnd(pts,n=None):
    'polygon with optional corner radius per point: (a,b) or (a,b,r)'
    out=[]; L=len(pts)
    for i,p in enumerate(pts):
        r=p[2] if len(p)>2 else 0; c=np.array(p[:2],float)
        if r<=0: out.append(c); continue
        a=np.array(pts[i-1][:2],float)-c; b=np.array(pts[(i+1)%L][:2],float)-c; la,lb=np.linalg.norm(a),np.linalg.norm(b); a/=la; b/=lb
        th=math.acos(np.clip(a@b,-1,1)); t=min(r/math.tan(th/2),la*.499,lb*.499); r=t*math.tan(th/2); m=a+b; m/=np.linalg.norm(m); q=c+m*(r/math.sin(th/2)); s0=c+a*t-q; s1=c+b*t-q
        sweep=math.pi-th; k=n or max(2,int(math.ceil(sweep/.21*min(1.6,max(.6,(r/.006)**.4)))))
        for j in range(k+1):
            f=j/k; w=s0*math.sin((1-f)*sweep)/math.sin(sweep)+s1*math.sin(f*sweep)/math.sin(sweep); out.append(q+w)
    o2=[out[0]]
    for p in out[1:]:
        if np.linalg.norm(p-o2[-1])>1e-5: o2.append(p)
    if np.linalg.norm(o2[0]-o2[-1])<1e-5: o2.pop()
    return o2
MAP={'x':lambda a,b,t:(t,b,a),'z':lambda a,b,t:(a,b,t),'y':lambda a,b,t:(a,t,b)}   # x: (z,y)  z: (x,y)  y: (x,z)
def prism(axis,poly,t0,t1,scale=None,**k):
    p=rnd(poly); f=MAP[axis]; n=len(p); q=p
    if scale: c=np.array(scale[1] if len(scale)>1 else np.mean(p,0)); q=[c+(x-c)*np.array(scale[0]) for x in p]
    V=[f(a,b,t0) for a,b in p]+[f(a,b,t1) for a,b in q]
    return obj(V,[list(range(n)),list(range(2*n-1,n-1,-1))]+[[i,(i+1)%n,n+(i+1)%n,n+i] for i in range(n)],**k)
def plate(poly,w,x=0,**k): return prism('x',poly,x-w/2,x+w/2,**k)          # side profile (z,y), width w
def box(x0,x1,y0,y1,z0,z1,r=0,**k): return prism('z',[(x0,y0,r),(x1,y0,r),(x1,y1,r),(x0,y1,r)],z0,z1,**k)
def cbox(cx,cy,cz,w,h,d,r=0,**k): return box(cx-w/2,cx+w/2,cy-h/2,cy+h/2,cz-d/2,cz+d/2,r,**k)
def frame(d):
    d=np.array(d,float); d/=np.linalg.norm(d); u=np.array([0,1,0]) if abs(d[1])<.9 else np.array([0,0,1.]); s=np.cross(u,d); s/=np.linalg.norm(s); return d,s,np.cross(d,s)
def lathe(prof,o=(0,0,0),d=(0,0,1),seg=32,closed=False,**k):
    'prof: (t,r) along d from o. Capped at both ends unless closed (then the profile is a loop: a tube)'
    d,s,u=frame(d); o=np.array(o,float); V=[]; F=[]; n=len(prof); ring=[]
    for t,r in prof:
        if r<1e-6 and not closed: ring.append([len(V)]); V.append(o+d*t); continue
        ring.append(list(range(len(V),len(V)+seg)))
        for i in range(seg): a=2*math.pi*(i+.5)/seg; V.append(o+d*t+(s*math.cos(a)+u*math.sin(a))*r)
    for j in range(n if closed else n-1):
        A,B=ring[j],ring[(j+1)%n]
        for i in range(seg):
            e=(i+1)%seg
            if len(A)==1 and len(B)==1: continue
            if len(A)==1: F.append([A[0],B[i],B[e]])
            elif len(B)==1: F.append([A[i],A[e],B[0]])
            else: F.append([A[i],A[e],B[e],B[i]])
    if not closed:
        if len(ring[0])>1: F.append(ring[0][::-1])
        if len(ring[-1])>1: F.append(ring[-1])
    return obj(V,F,**k)
def cyl(a,b,r,seg=24,r2=None,**k): a,b=np.array(a,float),np.array(b,float); L=np.linalg.norm(b-a); return lathe([(0,r),(L,r if r2 is None else r2)],a,b-a,seg,**k)
def tube(z0,z1,r,ri,x=0,y=0,seg=32,**k): return lathe([(0,ri),(0,r),(z1-z0,r),(z1-z0,ri)],(x,y,z0),(0,0,1),seg,closed=True,**k)
def interp(rows,m):
    from scipy.interpolate import PchipInterpolator as Pc
    R=np.array(sorted(rows),float); return np.column_stack([np.linspace(R[0,0],R[-1,0],m)]+[Pc(R[:,0],R[:,i])(np.linspace(R[0,0],R[-1,0],m)) for i in range(1,R.shape[1])]) if m else R
def loft(rows,axis='z',seg=28,m=0,**k):
    'rows (t, c, hh, hw, n[, cx]): superellipse sections. axis z: c,hh vertical. axis y: c,hh along z. hw always along x. n=2 round, 4+ boxy'
    R=interp(rows,m); V=[]; F=[]
    for r in R:
        t,c,hh,hw,n=r[:5]; cx=r[5] if len(r)>5 else 0
        for i in range(seg):
            a=2*math.pi*(i+.5)/seg; ca,sa=math.cos(a),math.sin(a); e=2/n; x=cx+hw*math.copysign(abs(ca)**e,ca); h=c+hh*math.copysign(abs(sa)**e,sa); V.append((x,h,t) if axis=='z' else (x,t,h))
    M=len(R)
    for j in range(M-1): F+=[[j*seg+i,j*seg+(i+1)%seg,(j+1)*seg+(i+1)%seg,(j+1)*seg+i] for i in range(seg)]
    F+=[list(range(seg))[::-1],list(range((M-1)*seg,M*seg))]; k.setdefault('ang',50); return obj(V,F,**k)
def sweep(path,sec,closed=False,**k):
    'path 3D points, sec polygon (side, up) in the moving frame; up stays near the path normal in the ZY plane'
    P=[np.array(p,float) for p in path]; V=[]; F=[]; n=len(sec); M=len(P)
    for j,p in enumerate(P):
        a=P[j-1] if j or closed else P[j]; b=P[(j+1)%M] if j<M-1 or closed else P[j]; t=b-a; t/=np.linalg.norm(t); s=np.array([1.,0,0]); s-=t*(s@t)
        if np.linalg.norm(s)<.2: s=np.array([0,1.,0])-t*t[1]
        s/=np.linalg.norm(s); u=np.cross(t,s); f=1
        if 0<j<M-1 or closed:
            d0=(p-P[j-1]); d1=(P[(j+1)%M]-p); c=np.dot(d0,d1)/np.linalg.norm(d0)/np.linalg.norm(d1); f=1/max(.5,math.sqrt((1+c)/2))
        V+=[p+s*x+u*y*f for x,y in sec]
    for j in range(M if closed else M-1): F+=[[j*n+i,j*n+(i+1)%n,((j+1)%M)*n+(i+1)%n,((j+1)%M)*n+i] for i in range(n)]
    if not closed: F+=[list(range(n))[::-1],list(range((M-1)*n,M*n))]
    return obj(V,F,**k)
def ribbon(pts,thick,width,x=0,closed=False,**k):
    p=rnd(pts+[] if closed else pts); w=width/2; t=thick/2
    if not closed: p=openrnd(pts)
    return sweep([(x,b,a) for a,b in p],[(-w,-t),(w,-t),(w,t),(-w,t)],closed,**k)
def openrnd(pts):
    a,b=pts[0],pts[-1]; q=rnd([(*a[:2],0)]+list(pts[1:-1])+[(*b[:2],0)]); return q
def wire(pts,r,seg=10,**k): return sweep(pts,[(r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg)) for i in range(seg)],bv=0,**k)
def path3(pts,n=8):
    from scipy.interpolate import CubicSpline
    P=np.array(pts,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; return CubicSpline(t,P)(np.linspace(0,t[-1],n))
def apply(o,mod):
    bpy.context.view_layer.objects.active=o
    with bpy.context.temp_override(object=o,active_object=o,selected_objects=[o]): bpy.ops.object.modifier_apply(modifier=mod.name)
def cut(o,*cs,op='DIFFERENCE'):
    for c in cs:
        old=o.data.copy(); ok=False
        for solver in ('MANIFOLD','EXACT'):
            m=o.modifiers.new('b','BOOLEAN'); m.operation=op; m.object=c; m.solver=solver; apply(o,m)
            if len(o.data.polygons)>3: ok=True; break
            o.data=old.copy()
        if not ok: print('CUT FAILED',o['node'],o['mat']); o.data=old
        if c in parts: parts.remove(c)
        bpy.data.objects.remove(c)
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=4e-5); bmesh.ops.dissolve_degenerate(bm,edges=bm.edges,dist=4e-5); bmesh.ops.dissolve_limit(bm,angle_limit=math.radians(.6),verts=bm.verts,edges=bm.edges); bm.to_mesh(o.data); bm.free(); return o
def xf(o,rot=(0,0,0),loc=(0,0,0),pivot=(0,0,0)):
    from mathutils import Euler
    p=Matrix.Translation(Vector(pivot)); o.data.transform(Matrix.Translation(Vector(loc))@p@Euler(rot).to_matrix().to_4x4()@p.inverted()); return o
def dup(o,loc=(0,0,0),mirror=False,rot=None,pivot=(0,0,0)):
    c=o.copy(); c.data=o.data.copy(); bpy.context.scene.collection.objects.link(c); parts.append(c)
    if mirror: c.data.transform(Matrix.Scale(-1,4,(1,0,0))); c.data.flip_normals()
    if rot: xf(c,rot,pivot=pivot)
    c.data.transform(Matrix.Translation(Vector(loc))); return c
def both(f):
    for s in (1,-1): f(s)
def screw(x,y,z,r=.0032,s=1,h=.0009,**k): return cyl((x-s*.0015,y,z),(x+s*h,y,z),r,16,bv=.0004,**k)
def rail(z0,z1,y,w=.0212,x=0,pitch=.010,axis=1,**k):
    'accessory rail: dovetail base and teeth. y is the top'
    h=w/2; b=[(x-h*.74,y-.0062),(x+h*.74,y-.0062),(x+h*.74,y-.0046),(x+h*.78,y-.0030),(x-h*.78,y-.0030),(x-h*.74,y-.0046)]
    prism('z',b,z0,z1,bv=0,**k); n=int((z1-z0+.0045)/pitch)
    for i in range(n):
        a=z0+i*pitch; prism('z',[(x-h*.74,y-.0046),(x+h*.74,y-.0046),(x+h,y-.0026),(x+h,y-.0021),(x+h*.78,y),(x-h*.78,y),(x-h,y-.0021),(x-h,y-.0026)],a,a+.0056,bv=.00035,sg=1,**k)
def knurl(o,d,r,L,n=24,dep=.0008,**k):
    'ribbed knob'
    d,s,u=frame(d); o=np.array(o,float); V=[]; F=[]
    for t in (0,L):
        for i in range(n*2): a=math.pi*i/n; q=r if i%2 else r-dep; V.append(o+d*t+(s*math.cos(a)+u*math.sin(a))*q)
    m=2*n; return obj(V,[list(range(m))[::-1],list(range(m,2*m))]+[[i,(i+1)%m,m+(i+1)%m,m+i] for i in range(m)],**{'bv':.0003,'sg':1,**k})
