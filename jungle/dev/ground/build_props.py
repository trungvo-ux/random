"""All man-made things, modelled in code: crashed bush plane, camp kit, pickups, river boat. Game axes (Y up, +Z forward, metres).
Each prop becomes one mesh per surface, named prop__surface. Vertex colour = tint (rgb) and baked openness (a)."""
import bpy, bmesh, sys, numpy as np
from mathutils import noise, Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.read_factory_settings(use_empty=True); OUT='/home/user/random/jungle/assets/props/props.glb'
rng=np.random.default_rng(8); props={}; cur=None
def begin(n): global cur; cur=props.setdefault(n,[])
def V(*a): return np.array(a,float)
def rotm(rx=0,ry=0,rz=0):
    c,s=np.cos,np.sin; X=np.array([[1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]]); Y=np.array([[c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]]); Z=np.array([[c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]]); return Y@X@Z
def add(v,f,mat,tint=(1,1,1),pos=(0,0,0),rot=None,uv=None,scale=1,smooth=True):
    v=np.asarray(v,float)*scale; v=v@rot.T if rot is not None else v; v=v+np.array(pos,float); t=np.asarray(tint,float); t=np.tile(t,(len(v),1)) if t.ndim==1 else t; cur.append(dict(v=v,f=[tuple(q) for q in f],mat=mat,t=t,uv=uv,smooth=smooth))
def box(w,h,d,mat,tint=(1,1,1),pos=(0,0,0),rot=None,bev=.01,seg=2,dent=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1); bmesh.ops.scale(bm,vec=(w,h,d),verts=bm.verts); bmesh.ops.bevel(bm,geom=bm.edges[:],offset=min(bev,min(w,h,d)*.45),segments=seg,profile=.6,affect='EDGES'); v=np.array([x.co[:] for x in bm.verts]); bm.verts.index_update(); f=[[x.index for x in q.verts] for q in bm.faces]; bm.free()
    if dent: v+=np.array([noise.noise_vector(Vector(p*3+rng.random()*0))[:] for p in v])*dent
    add(v,f,mat,tint,pos,rot)
def lathe(prof,mat,tint=(1,1,1),pos=(0,0,0),rot=None,n=28,cap=True):
    # profile: (radius, y) from bottom to top
    v=[];f=[]; m=len(prof)
    for r,y in prof: v+= [(r*np.cos(a),y,r*np.sin(a)) for a in np.arange(n)/n*2*np.pi]
    for i in range(m-1):
        for j in range(n): f.append((i*n+j,(i+1)*n+j,(i+1)*n+(j+1)%n,i*n+(j+1)%n))
    if cap:
        for i,rev in((0,0),(m-1,1)):
            if prof[i][0]>1e-4: c=len(v); v.append((0,prof[i][1],0)); f+=[((i*n+j,i*n+(j+1)%n,c) if not rev else (i*n+(j+1)%n,i*n+j,c)) for j in range(n)]
    add(v,f,mat,tint,pos,rot)
def cyl(r,h,mat,tint=(1,1,1),pos=(0,0,0),rot=None,n=24,bev=.004): b=min(bev,r*.4,h*.4); lathe([(r-b,0),(r,b),(r,h-b),(r-b,h)],mat,tint,pos,rot,n)
def tube(pts,r,mat,tint=(1,1,1),n=8,closed=False,rfun=None):
    p=np.asarray(pts,float); m=len(p); T=np.gradient(p,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]+1e-9; u=np.cross(T[0],[0,1,0]); u=u if np.linalg.norm(u)>.1 else np.cross(T[0],[1,0,0]); v=[];f=[]
    for i in range(m):
        u=u-T[i]*(u@T[i]); u/=np.linalg.norm(u); w=np.cross(T[i],u); R=r*(rfun(i/(m-1)) if rfun else 1); v+=[p[i]+R*(np.cos(a)*u+np.sin(a)*w) for a in np.arange(n)/n*2*np.pi]
    for i in range(m-1):
        for j in range(n): f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    f+=[tuple(range(n))[::-1],tuple((m-1)*n+j for j in range(n))]; add(v,f,mat,tint)
def curve(ctrl,k=8):
    c=np.asarray(ctrl,float); out=[]
    for i in range(len(c)-1):
        a,b,d,e=c[max(i-1,0)],c[i],c[i+1],c[min(i+2,len(c)-1)]
        for s in np.arange(k)/k: out.append(.5*(2*b+(d-a)*s+(2*a-5*b+4*d-e)*s*s+(3*b-a-3*d+e)*s**3))
    return np.array(out+[c[-1]])
def grid(fn,nu,nv,mat,tint=(1,1,1),uv=None,thick=0,drop=None,flip=False,tf=None):
    U,W=np.meshgrid(np.linspace(0,1,nu+1),np.linspace(0,1,nv+1)); v=np.array([fn(a,b) for a,b in zip(U.ravel(),W.ravel())],float); f=[]; m=nu+1; ti=np.array([tf(a,b,p) for a,b,p in zip(U.ravel(),W.ravel(),v)]) if tf else np.tile(np.array(tint,float),(len(v),1)); q=np.array([uv(a,b,p) for a,b,p in zip(U.ravel(),W.ravel(),v)]) if uv else None
    for j in range(nv):
        for i in range(nu):
            if drop and drop((i+.5)/nu,(j+.5)/nv): continue
            a=j*m+i; F=(a,a+1,a+m+1,a+m); f.append(F[::-1] if flip else F)
    if thick:
        N=np.zeros_like(v)
        for F in f: n_=np.cross(v[F[1]]-v[F[0]],v[F[3]]-v[F[0]]); 
        P=v.reshape(nv+1,m,3); du=np.gradient(P,axis=1); dv=np.gradient(P,axis=0); N=np.cross(du,dv); N/=np.linalg.norm(N,axis=2)[...,None]+1e-9; N=N.reshape(-1,3)*(-1 if flip else 1); k=len(v); v=np.vstack([v,v-N*thick]); ti=np.vstack([ti,ti*.8]); q=np.vstack([q,q]) if q is not None else None; g=[tuple(x+k for x in F[::-1]) for F in f]; ed={}
        for F in f:
            for a,b in zip(F,F[1:]+F[:1]): ed[(a,b)]=1
        for (a,b) in list(ed):
            if (b,a) not in ed: g.append((b,a,a+k,b+k))
        f=f+g
    add(v,f,mat,ti,uv=q)
nz=lambda p,s,o=0: noise.fractal(Vector((p[0]*s+o,p[1]*s-o,p[2]*s+o*.7)),1,2,3)

# ---------------------------------------------------------------- the aeroplane
begin('plane'); WHITE=(.50,.49,.43); RED=(.20,.045,.030); BLK=(.05,.05,.055); 
zs=[(3.15,.10,.12,.12,-.05),(3.0,.34,.30,.32,-.05),(2.6,.46,.40,.44,-.04),(2.0,.54,.44,.52,0),(1.55,.60,.50,.58,0),(1.15,.64,.86,.60,0),(.6,.66,.98,.62,0),(-.6,.66,.98,.62,0),(-1.5,.60,.84,.58,.02),(-2.5,.44,.60,.42,.08),(-3.6,.28,.42,.22,.16),(-4.8,.13,.28,.08,.24),(-5.3,.04,.14,.03,.30)]
Z=np.array(zs)[::-1]
def sec(z): return [np.interp(z,Z[:,0],Z[:,i]) for i in range(1,5)]
def fus(u,v):
    z=3.15-8.45*u; w,ht,hb,yc=[np.mean([sec(np.clip(z+d,-5.3,3.15))[i] for d in(-.22,-.1,0,.1,.22)]) for i in range(4)]; a=v*2*np.pi-np.pi/2; e=2/3.1 if -2<z<2.2 else 2/2.5; c,s=np.cos(a),np.sin(a); x=w*np.sign(c)*abs(c)**e; y=(ht if s>0 else hb)*np.sign(s)*abs(s)**e+yc; p=np.array([x,y+.62,z])
    k=np.clip((z-1.6)/1.4,0,1)*.055+np.clip(.35-p[1],0,1)*.16+np.clip((-z-3)/2,0,1)*.03+.018; q=nz(p,1.7,4); fold=abs(nz(p,2.6,9))-.2; return p+np.array([q*k,-abs(fold)*k*1.3+ (np.clip((z-1.8)/1.3,0,1)**2)*.34,q*k*.6])
NU,NV=168,90
def reg(u,v):
    z=3.15-8.45*u; a=v*360-90; a=a if a<=180 else a-360; side=1 if abs(a)<90 else -1; el=a if side>0 else 180-abs(a) if a>0 else -(180-abs(a)); y=fus(u,v)[1]
    if 1.18<z<1.95 and y>1.18: return 'glass' if abs(abs(a)-90 if a>0 else 9)>4 else 'post'
    if y>1.02 and y<1.42 and -1.75<z<1.05 and abs(el)<62 and not any(abs(z-q)<.06 for q in(1.05,.38,-.42,-1.1)):
        if side>0 and .38<z<1.05: return 'hole'
        return 'glass'
    if side>0 and .40<z<1.02 and .30<y<=1.02 and abs(el)<75: return 'hole'
    return 'skin'
R={}
def rg(u,v): k=(round(u,5),round(v,5)); R[k]=R.get(k) or reg(u,v); return R[k]
def ftint(u,v,p):
    j=int(round(v*NV)); j=j if j<=NV//2 else NV-j; return RED if j in(21,22,23) or j==26 or u*NU<=8 else WHITE
girth=lambda u,v,p:(p[2],v*3.4)
grid(fus,NU,NV,'skin',uv=girth,drop=lambda u,v:rg(u,v) in('glass','hole'),tf=ftint,flip=False)
# rubber and alloy round every opening hides the cut edge and makes the windows read crisp
def onskin(z,y,side):
    u=(3.15-z)/8.45; vs=np.linspace(.12,.5,46) if side>0 else np.linspace(.88,.5,46); P=np.array([fus(u,v) for v in vs]); k=int(np.argmax(P[:,1]>=y)); k=max(k,1); a,b=P[k-1],P[k]; t=np.clip((y-a[1])/(b[1]-a[1]+1e-9),0,1); q=a+(b-a)*t; return q
def frame(z0,z1,y0,y1,side,rad=.09,w=.020):
    cs=[(z1-rad,y1-rad,0),(z0+rad,y1-rad,1),(z0+rad,y0+rad,2),(z1-rad,y0+rad,3)]; path=[]
    for cz,cy,q in cs: path+=[(cz+rad*np.cos(q*1.5708+a),cy+rad*np.sin(q*1.5708+a)) for a in np.linspace(0,1.5708,6)]
    path.append(path[0]); out=[]
    for (a,b),(c,d) in zip(path,path[1:]): n=max(1,int(np.hypot(c-a,d-b)/.09)); out+=[(a+(c-a)*i/n,b+(d-b)*i/n) for i in range(n)]
    P=[onskin(z,y,side) for z,y in out]; P.append(P[0]); P=[p+np.array([side*.006,0,0]) for p in P]; tube(P,w,'dark',(.035,.034,.032),n=7); tube([p+np.array([side*.004,0,0]) for p in P],w*.62,'alu',(.42,.42,.40),n=6)
for side in(-1,1):
    for z0,z1 in((.36,1.06),(-.42,.38),(-1.10,-.42),(-1.76,-1.10)):
        if side>0 and z0>.3: frame(.37,1.06,.29,1.42,side,.07,.024)
        else: frame(z0,z1,1.015,1.43,side)
tube([onskin(z,1.18,1)+V(.006,0,0) for z in np.linspace(1.16,1.96,9)]+[onskin(1.96,1.18,-1)-V(.006,0,0)]+[onskin(z,1.18,-1)-V(.006,0,0) for z in np.linspace(1.96,1.16,9)],.022,'dark',(.035,.034,.032),n=7)
def inn(u,v): p=fus(u,v); c=np.array([0,.72,p[2]]); return c+(p-c)*np.array([.985,.985,1])
def broken(u,v): z=3.15-8.45*u; return rg(u,v)!='glass' or (1.18<z<1.95 and nz((u*40,v*30,0),.35,2)>-.05)
grid(inn,NU,NV,'glass',(.6,.7,.7),drop=broken)
# cabin: floor, panel, seats, roof trims
box(1.12,.05,3.2,'dark',(.12,.11,.10),(0,.22,-.35)); box(1.05,.42,.10,'dark',(.05,.05,.05),(0,.93,1.35),rotm(-.2),bev=.03)
for i in range(6): cyl(.045,.02,'gloss',(.02,.02,.02),(-.3+.12*i,.98,1.29),rotm(np.pi/2-.2))
for x in(-.3,.3): box(.46,.12,.46,'canvas',(.16,.10,.07),(x,.50,.45),rotm(0,.05),bev=.05,seg=4); box(.46,.62,.12,'canvas',(.15,.09,.06),(x,.80,.20),rotm(-.22),bev=.05,seg=4); box(.30,.28,.04,'alu',(.4,.4,.4),(x,.36,.45))
tube(curve([(-.3,.85,1.28),(-.3,.88,1.1),(-.42,.92,1.05),(-.42,1.02,1.05)],6),.014,'dark',BLK)
def wing(x0,x1,y0,ch0,ch1,z0,dih,mat,twist=0,crump=0):
    def fn(u,v):
        s=v; c=ch0+(ch1-ch0)*s; t=u*2-1; zc=(1-abs(t))**1.35 if False else .5*(1+np.cos(np.pi*(1-abs(t)))); xc=1-abs(t) ; X=(1-np.cos(np.pi*(1-abs(t))/1))/2; th=.13*c*(1.48*np.sqrt(max(X,0))-.63*X-1.76*X**2+1.42*X**3-.51*X**4)*2.6; y=th*(1 if t>0 else -.45); x=x0+(x1-x0)*s; tip=max(0,(s-.93)/.07); y*=1-tip**2*.9; p=np.array([x,y0+dih*abs(x-x0)+y,z0-X*c*1.0+(.05*tip)]); d=nz(p,1.0,3); d2=nz(p,4,6)*.6; return p+np.array([0,(d*.10+d2*.03)*crump*(s**1.5)-crump*.42*s**3,d*.08*crump*s])
    grid(fn,44,40,mat,uv=lambda u,v,p:(p[0],p[2]),tf=lambda u,v,p: RED if v>.80 else WHITE)
wing(.10,5.0,1.60,1.55,1.25,1.30,.03,'skin',crump=.75)       # near wing, still on, bent down at the tip
wing(-.10,-1.7,1.60,1.55,1.5,1.30,.02,'skin',crump=.9)      # the other tore off short
for k in range(16): a=rng.random(); tube(curve([(-1.62,1.62+rng.normal()*.03,1.2-a*1.4),(-1.78-rng.random()*.12,1.6+rng.normal()*.06,1.2-a*1.4+rng.normal()*.05),(-1.85-rng.random()*.22,1.55+rng.normal()*.12,1.2-a*1.4+rng.normal()*.09)],4),.007+rng.random()*.01,'alu',(.55,.55,.55),n=6)
tube([(.66,.42,.75),(1.5,1.02,.70),(2.35,1.60,.66)],.035,'skin',WHITE,n=10); tube([(-.66,.42,.75),(-1.0,.50,.9),(-1.35,.35,1.05)],.035,'skin',WHITE,n=10)
# tail
def fin(u,v): t=u*2-1; h=v; c=1.15-.55*h; X=1-abs(t); th=.05*np.sqrt(max(X*(1-X)*4,0))*(1 if t>0 else -1)*(1-.5*h); p=np.array([th,.98+h*1.35,-4.15-.62*h-X*c]); return p+np.array([nz(p,1.5,1)*.06*h,0,0])
grid(fin,24,22,'skin',flip=True,uv=lambda u,v,p:(p[2],p[1]),tf=lambda u,v,p:RED if .3<v<.72 else WHITE)
for s,cr in((1,.5),(-1,.0)):
    def stab(u,v,s=s,cr=cr): t=u*2-1; X=1-abs(t); c=.95-.3*v; th=.04*np.sqrt(max(X*(1-X)*4,0))*(1 if t>0 else -1); p=np.array([s*(.05+v*1.55),1.0+th,-4.35-.15*v-X*c]); return p+np.array([0,(nz(p,1.5,2)*.12-.28*v*v)*cr,0])
    grid(stab,24,18,'skin',uv=lambda u,v,p:(p[0],p[2]),flip=s<0,tf=lambda u,v,p:WHITE)
# nose: engine showing through a sprung cowl, spinner, bent prop
def cowl(u,v): a=-.1+u*3.34; r=.50+.05*np.sin(v*3); z=2.05+v*.95; p=np.array([np.cos(a)*r*1.05,.60+np.sin(a)*r*.92+.30*v*v,z]); return p+np.array([nz(p,1.4,5)*.07,.08+.12*np.sin(u*3)*v+nz(p,1.5,7)*.05,0])
grid(cowl,34,18,'skin',thick=.012,uv=lambda u,v,p:(p[2],u*1.6),tf=lambda u,v,p:RED if v>.55 else WHITE)
for s in(-1,1):
    for z in(2.25,2.62): 
        for k in range(7): cyl(.13-.012*(k%2),.018,'alu',(.32,.31,.30),(s*(.34+.026*k),.86,z),rotm(0,0,-s*np.pi/2),n=20,bev=.002)
        tube(curve([(s*.40,.80,z),(s*.44,.62,z+.05),(s*.36,.45,z-.1),(s*.30,.30,z-.3)],5),.028,'rust',(1,.8,.7),n=10)
cyl(.19,.7,'alu',(.22,.22,.22),(0,.86,2.1),rotm(np.pi/2)); lathe([(.001,.34),(.06,.33),(.12,.26),(.155,.14),(.165,0)][::-1],'skin',RED,(0,.93,3.0),rotm(np.pi/2+.0),n=28)
for k,b in((0,.9),(1,-.25)):
    def blade(u,v,k=k,b=b): r=.10+v*.92; c=.075+.055*np.sin(min(v*1.5,1)*np.pi*.62)-(max(0,v-.8)*.16); tw=.9-.62*v; t=u*2*np.pi; x=np.cos(t)*c; y=np.sin(t)*.016*(1-.5*v); X,Y=x*np.cos(tw)-y*np.sin(tw),x*np.sin(tw)+y*np.cos(tw); q=b*v**2.2; s=1 if k==0 else -1; an=.6; p=np.array([X,r*np.cos(q),Y-r*np.sin(q)*1.0]); Rz=rotm(0,0,an+(0 if k==0 else np.pi)); return Rz@p+np.array([0,.93,3.08])
    grid(blade,14,26,'alu',(.13,.13,.14),tf=lambda u,v,p:(.75,.55,.08) if v>.9 else (.10,.10,.11))
# cowl seam band, exhaust, louvres
tube([fus(.092,v)*np.array([1.01,1,1]) for v in np.linspace(0,1,50)],.012,'alu',(.4,.4,.38),n=6)
tube(curve([(.30,.22,2.1),(.36,.10,2.0),(.38,.02,1.75)],6),.036,'rust',(.8,.7,.6),n=12)
for sd in(-1,1):
    for k in range(6): q=onskin(1.95-.075*k,.86,sd); box(.02,.13,.035,'skin',np.array(WHITE)*.8,q+V(sd*.004,0,0),rotm(0,sd*.35),bev=.006)
# gear leg folded under, one wheel lying off
tube(curve([(.45,.05,1.0),(.95,-.12,1.1),(1.30,.10,1.15)],6),.045,'alu',(.5,.5,.5)); 
def tyre(pos,rot): lathe([(.10,-.05),(.20,-.075),(.255,-.06),(.28,-.02),(.28,.02),(.255,.06),(.20,.075),(.10,.05)],'dark',(.035,.034,.033),pos,rot,n=36,cap=False); lathe([(.02,-.045),(.11,-.05),(.115,0),(.11,.05),(.02,.045)],'alu',(.5,.5,.48),pos,rot,n=24)
tyre((1.35,.16,1.15),rotm(.3,0,np.pi/2-.4)); 
begin('wheel'); tyre((0,0,0),None)
begin('wingbit')
wing(0,3.3,0,1.5,1.25,.7,0,'skin',crump=.7)

# ---------------------------------------------------------------- it broke in two: everything behind the cabin lies half a mile away
def TORE(p): # where the skin gave: the belly held on longest, and the front half dragged it here
    t=np.clip((p[1]-.60)/.38,0,1); return -2.15-1.55*(1-t*t*(3-2*t))+.34*nz(p,1.9,11)+.16*nz(p,6.5,12)+.05*np.sin(p[1]*31+p[0]*17)
keep_,gone=[],[]; r9=np.random.default_rng(90)
for q in props['plane']:
    fs=[],[]; big=len(q['v'])>1200
    if big:
        for F in q['f']: c=np.mean(q['v'][list(F)],axis=0); fs[int(c[2]<TORE(c))].append(F)
    else: c=q['v'].mean(0); fs[int(c[2]<TORE(c))].extend(q['f'])
    for k,dst in((0,keep_),(1,gone)):
        if fs[k]:
            idx=sorted({i for F in fs[k] for i in F}); m={a:b for b,a in enumerate(idx)}; dst.append(dict(q,v=q['v'][idx].copy(),t=q['t'][idx],uv=None if q['uv'] is None else np.asarray(q['uv'])[idx],f=[tuple(m[i] for i in F) for F in fs[k]]))
for grp,sg in((keep_,-1),(gone,1)): # torn edges peel outwards and buckle
    for q in grp:
        if q['mat']!='skin' or len(q['v'])<800: continue
        for i,p in enumerate(q['v']):
            if abs(p[0])<.7 and -4.0<p[2]<-1.5: e=max(0,1-abs(p[2]-TORE(p))/.16); c=np.array([0,.75,p[2]]); d=p-c; d/=np.linalg.norm(d)+1e-9; q['v'][i]=p+d*e*e*(.10+.22*nz(p,3.1,21))
def ribs(zs):
    for z in zs:
        P=[fus((3.15-z)/8.45,v) for v in np.linspace(0,1,40)]; c=np.array([0,.72,z]); P=[c+(p-c)*.955 for p in P]; tube(P,.017,'alu',(.34,.35,.30),n=6); tube([c+(p-c)*.93 for p in P],.008,'alu',(.30,.31,.27),n=5)
    for v in(.06,.2,.34,.5,.66,.8,.94): P=[fus((3.15-z)/8.45,v) for z in np.linspace(zs[0]+.12,zs[-1],8)]; tube([np.array([0,.72,p[2]])+(p-np.array([0,.72,p[2]]))*.965 for p in P],.010,'alu',(.36,.37,.32),n=5)
def rags(z,sd,n): # strips of skin and control cables hanging from the break
    r9=np.random.default_rng(sd); s=1 if sd else -1
    for i in range(n):
        v0=r9.random(); w=r9.uniform(.04,.12); l=r9.uniform(.14,.42); b=[fus((3.15-z)/8.45,v0+dv) for dv in(-w/3.4,0,w/3.4)]; c=np.array([0,.72,z]); out=b[1]-c; out/=np.linalg.norm(out); cu=r9.uniform(.5,2.6)
        def st(u,v): a=b[0]*(1-u)+b[2]*u; t=v*l; k=cu*v; return a+out*(l*(1-np.cos(k))/max(cu,.1))+np.array([0,0,s*l*np.sin(k)/max(cu,.1)])+out*.02*np.sin(u*3.1)
        grid(st,3,7,'skin',WHITE,thick=.004,uv=lambda u,v,p:(v*.4,u*.2+v0*3))
    for i in range(6): a=r9.random()*6.28; p=np.array([np.cos(a)*.3,.72+np.sin(a)*.32,z]); q=[p-np.array([0,0,s*.6])]; [q.append(q[-1]+np.array([r9.normal()*.12,-.05*k-r9.random()*.08,s*r9.uniform(.12,.3)])) for k in range(5)]; tube(curve([p-np.array([0,0,s*.6]),p,*[x+np.array([0,0,s*.6]) for x in q[1:]]],5),r9.choice([.004,.006,.009]),'alu' if i%3 else 'dark',(.45,.45,.43) if i%3 else (.30,.05,.04),n=5)
props['plane']=cur=keep_; ribs([-1.9,-2.35,-2.8]); rags(-2.3,0,9)
grid(lambda u,v:(lambda a,r:np.array([np.cos(a)*r*.52,.16+.36*(1-r*r)+.12*nz((np.cos(a)*r,np.sin(a)*r,0),1.6,5),-3.0+np.sin(a)*r*1.05]))(u*6.2832,v),26,9,'dirt',(.55,.45,.33),flip=True,uv=lambda u,v,p:(p[0],p[2])) # soil washed in over the belly skin
props['tail']=cur=gone; ribs([-2.3,-2.85,-3.45,-4.05]); rags(-2.35,1,16)
for s in(-1,1): tube([(s*.40,.9,-2.0),(s*.37,.92,-2.9),(s*.2,.98,-4.3)],.0045,'alu',(.4,.4,.38),n=5)
begin('suitcase')
def shell(y0,h,c): box(.66,h,.44,'canvas',c,(0,y0+h/2,0),bev=.055,seg=4,dent=.012)
shell(0,.105,(.22,.115,.065)); shell(.108,.09,(.24,.125,.07)); 
for x in(-.19,.19): box(.035,.205,.452,'canvas',(.10,.05,.025),(x,.10,0),bev=.012); box(.05,.03,.012,'alu',(.55,.48,.30),(x,.12,-.228),bev=.003)
for x in(-.31,.31):
    for z in(-.20,.20): box(.075,.206,.075,'canvas',(.12,.06,.03),(x*.985,.10,z*.985),bev=.028,seg=3)
tube(curve([(-.09,.11,-.225),(-.08,.115,-.275),(.08,.115,-.275),(.09,.11,-.225)],6),.011,'dark',(.08,.045,.03),n=8)
begin('caseopen')
box(.66,.11,.44,'canvas',(.16,.19,.16),(0,.055,0),bev=.05,seg=4,dent=.012); q=rotm(1.95,0,0); box(.66,.09,.44,'canvas',(.17,.20,.17),(0,.30,.36),q,bev=.045,seg=4,dent=.012); box(.60,.012,.38,'canvas',(.55,.42,.30),(0,.285,.32),q)
def cloth(cx,cz,w,d,h,c,sd):
    grid(lambda u,v:np.array([cx+(u-.5)*w*(1+.25*nz((u*2,v*2,sd),1.2,1)),.09+h*.75*(1-(2*u-1)**4)*(1-(2*v-1)**4)*(.75+.5*nz((u*2,v*2,sd),1.1,2)+.10*np.sin(u*15+nz((u,v,sd),2.2,4)*9))-.12*max(0,abs(cz+(v-.5)*d)-.2),cz+(v-.5)*d*(1+.2*nz((u*2,v*2,sd+4),1.2,1))]),26,22,'canvas',c,thick=.004,uv=lambda u,v,p:(u*w,v*d),flip=True)
cloth(-.14,.0,.36,.40,.13,(.40,.37,.31),1); cloth(.17,.02,.32,.38,.11,(.10,.13,.18),2); cloth(.05,-.24,.42,.36,.08,(.26,.08,.06),3)
begin('seat')
box(.46,.11,.46,'canvas',(.20,.12,.08),(0,.24,0),bev=.05,seg=5,dent=.02); box(.46,.62,.11,'canvas',(.19,.11,.07),(0,.52,-.24),rotm(-.16),bev=.05,seg=5,dent=.02); box(.30,.16,.09,'canvas',(.19,.11,.07),(0,.90,-.30),rotm(-.16),bev=.04,seg=4)
for x in(-.2,.2): tube([(x,.20,.18),(x*1.1,.02,.20),(x*1.1,.0,-.22),(x,.20,-.20)],.014,'alu',(.45,.45,.43),n=8)
tube(curve([(-.2,.30,-.18),(-.05,.33,.02),(.16,.32,.10),(.32,.20,.16),(.36,.02,.30)],6),.015,'dark',(.05,.05,.055),n=6)
begin('shard')   # a panel ripped off and folded
grid(lambda u,v:(lambda x,z:np.array([x,.05+.22*np.exp(-((x-.12+z*.2)/.16)**2)+.09*nz((x,0,z),2.0,3)+.03*nz((x,0,z),6,3),z]))((u-.5)*1.25,(v-.5)*.85),40,30,'skin',WHITE,thick=.004,uv=lambda u,v,p:(p[0],p[2]),flip=True,drop=lambda u,v:nz((u*3,v*2.2,0),1.7,5)>.10+.55*min(min(u,1-u),min(v,1-v))*4,tf=lambda u,v,p:RED if .42<v<.6 else WHITE)

# ---------------------------------------------------------------- camp kit
begin('tarp')   # ridge-rope A-frame fly, 3.2 long (z), 2.9 wide (x)
def tarp(u,v): s=(u-.5)*2; t=(v-.5)*2; y=1.62-.95*abs(s)**1.12-.10*(1-t*t)*(1-abs(s))-.05*np.cos(s*3)*(1-t*t); hang=.16*(1-t*t)*abs(s)**2.5; p=np.array([s*1.34*(1-.09*(1-t*t)*abs(s)**3),y-hang,t*1.62*(1-.05*(1-s*s))]); w=.030*np.sin(t*21+s*5+nz(p,1,2)*4)*(1-abs(s))**.5*abs(t)**2+.022*np.sin((t*.7+abs(s))*17+nz(p,1.4,5)*5); return p+np.array([0,w+nz(p,1.8,3)*.05,0])
OL=(.30,.33,.17)
grid(tarp,64,64,'canvas',OL,uv=lambda u,v,p:(u*3.2,v*3.4),thick=.004,tf=lambda u,v,p:np.array(OL)*(.75+.5*(nz(p,1.1,8)+.5)))
tube(curve([(0,1.70,-2.7),(0,1.63,-1.6),(0,1.55,0),(0,1.63,1.6),(0,1.70,2.7)],8),.008,'canvas',(.55,.47,.33),n=6)
def pole(x,z,h,lean): tube(curve([(x,-.35,z),(x+lean*.3,h*.35,z+.02),(x+lean*.6,h*.7,z-.02),(x+lean,h,z)],8),.036,'wood',(.7,.6,.5),n=10,rfun=lambda t:1-.25*t+.06*np.sin(t*17))
pole(0,2.7,1.95,.03); pole(0,-2.7,1.92,-.05)
for s in(-1,1):
    for z in(-1.6,1.6): e=tarp((s+1)/2,(np.sign(z)+1)/2); g=np.array([s*2.15,.03,z*1.28]); tube(curve([e,(e+g)/2-np.array([0,.05,0]),g],6),.005,'canvas',(.55,.47,.33),n=5); tube([g+np.array([-s*.05,-.18,0]),g+np.array([s*.04,.14,0])],.016,'wood',(.6,.5,.4),n=7)
begin('tarpdown')   # the drowned camp's: collapsed over a crate
def td(u,v): s=(u-.5)*2;t=(v-.5)*2; d=np.hypot(s*1.35-.3,t*1.5+.2); y=.52*np.exp(-(d/.55)**4)+.06*np.exp(-(d/1.2)**2)+.025; p=np.array([s*1.35,y,t*1.55]); a=np.arctan2(t,s-.2); f=.05*np.sin(a*9+nz(p,1,1)*5)*np.clip(d-.35,0,.7)*1.6+abs(nz(p,2.3,4))*.09*np.clip(d,.1,1); return p+np.array([nz(p,1.2,3)*.14,f,nz(p,1.2,7)*.14])
grid(td,72,72,'canvas',uv=lambda u,v,p:(u*3.2,v*3.4),thick=.004,tf=lambda u,v,p:np.array((.27,.30,.16))*(.6+.6*(nz(p,1.1,8)+.5)))
begin('crate')
def crate(w,h,d,lid=True):
    n=4; ph=h/n; TW=(1,.9,.78)
    for k in range(n):
        for s in(-1,1): j=1+rng.normal()*.12; box(w,ph-.007,.018,'wood',np.array(TW)*j,(rng.normal()*.002,ph*(k+.5),s*(d/2-.009)),rotm(0,0,rng.normal()*.004),bev=.003); j=1+rng.normal()*.12; box(.018,ph-.007,d-.038,'wood',np.array(TW)*j,(s*(w/2-.009),ph*(k+.5),0),bev=.003)
    for sx in(-1,1):
        for sz in(-1,1): box(.05,h,.018,'wood',np.array(TW)*.85,(sx*(w/2-.03),h/2,sz*(d/2+.009)),bev=.003); box(.04,h*.98,.04,'wood',np.array(TW)*.7,(sx*(w/2-.04),h/2,sz*(d/2-.04)),bev=.004)
        tube(curve([(sx*(w/2+.004),h*.66,-.07),(sx*(w/2+.022),h*.58,-.04),(sx*(w/2+.022),h*.58,.04),(sx*(w/2+.004),h*.66,.07)],5),.008,'canvas',(.55,.47,.33),n=6)
    box(w-.04,.015,d-.04,'wood',np.array(TW)*.6,(0,.012,0))
    if lid:
        for k in range(4): dd=(d+.03)/4; box(w+.03,.020,dd-.006,'wood',np.array(TW)*(1+rng.normal()*.1),(0,h+.011,-d/2-.015+dd*(k+.5)),rotm(0,rng.normal()*.006),bev=.004)
        for sx in(-1,1): 
            for k in range(4): cyl(.005,.004,'rust',(.5,.4,.3),(sx*(w/2-.05),h+.020,-d/2-.015+(d+.03)/4*(k+.5)),n=8,bev=.001)
crate(.78,.42,.50)
begin('crateopen'); crate(.62,.36,.44,False)
for k in range(3): lathe([(.036,0),(.038,.004),(.036,.01),(.036,.10),(.038,.106),(.036,.11)],'alu',[(.7,.7,.7),(.75,.3,.2),(.5,.55,.35)][k],(-.18+.1*k,.022,.05*(k%2)),n=22)
box(.22,.11,.16,'canvas',(.4,.34,.22),(.16,.08,-.05),rotm(0,.3),bev=.03,seg=3)
begin('bedroll')
sp=[(np.cos(t)*(.035+.0105*t),np.sin(t)*(.035+.0105*t)) for t in np.linspace(0,15.5,110)]
grid(lambda u,v:np.array([sp[int(round(u*109))][0]*(1+.03*np.sin(v*9)),sp[int(round(u*109))][1]*.93+.19+nz((u*5,v*4,1),1,2)*.012,(v-.5)*.62+.012*np.sin(u*40)]),109,18,'canvas',(.36,.30,.20),uv=lambda u,v,p:(u*2.4,v*.6),thick=.006)
for z in(-.17,.17): rr=lambda a:.035+.0105*(a+2*np.pi*np.floor((15.5-a)/(2*np.pi)))+.012; tube([(np.cos(a)*rr(a%(2*np.pi)),np.sin(a)*rr(a%(2*np.pi))*.93+.19,z) for a in np.linspace(15.5-4*np.pi+.02,15.5-2*np.pi-.02,40)],.008,'dark',(.12,.07,.04),n=6)
begin('lantern')
lathe([(.075,0),(.078,.006),(.076,.05),(.06,.064),(.045,.075),(.045,.085)],'skin',(.22,.30,.20)); lathe([(.040,.086),(.052,.11),(.056,.14),(.050,.175),(.036,.195)],'glass',(.9,.9,.8),cap=False); lathe([(.045,.195),(.05,.20),(.048,.215),(.034,.228),(.034,.25),(.045,.258),(.03,.272),(.006,.278)],'skin',(.22,.30,.20)); cyl(.006,.03,'dark',(.8,.75,.6),(0,.085,0),n=8)
for s in(-1,1): tube(curve([(s*.055,.05,0),(s*.078,.08,0),(s*.078,.17,0),(s*.048,.21,0)],6),.005,'skin',(.22,.30,.20),n=7)
tube([(np.cos(a)*.075,.215+np.sin(a)*.115,0) for a in np.linspace(0,np.pi,22)],.0025,'alu',(.4,.4,.4),n=6)
begin('firering')
def stone(p,r,sd):
    bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1); v=np.array([x.co[:] for x in bm.verts]); f=[[x.index for x in q.verts] for q in bm.faces]; bm.free(); o=sd*3.7; v=np.array([q*(1+.32*noise.fractal(Vector(q*1.1)+Vector((o,o,o)),1,2,4)) for q in v])*np.array([1,.72,.85]); add(v,f,'stone',(1,1,1),p,rotm(0,sd*2.4),scale=r)
for k in range(11): a=k/11*2*np.pi+rng.normal()*.07; stone((np.cos(a)*.44,.04,np.sin(a)*.44),rng.uniform(.095,.14),k)
for k in range(5): a=k*1.3+.3; L=.30; q=rotm(0,a); p0=q@V(-L,.05,.03*k-.05); p1=q@V(L*.35,.12+.02*k,0); tube(curve([p0,(p0+p1)/2+V(0,.012,0),p1],5),.030+.006*(k%3),'wood',(.10,.09,.085),n=10,rfun=lambda t:1-.45*t**3)
def ash(u,v): r=v*.40; a=u*2*np.pi; return np.array([np.cos(a)*r,.035*(1-v**2)+.012+.012*noise.noise(Vector((np.cos(a)*r*9,np.sin(a)*r*9,2))),np.sin(a)*r])
grid(ash,36,12,'dirt',(.42,.40,.38),flip=True,uv=lambda u,v,p:(p[0],p[2]))
begin('pot'); lathe([(.085,0),(.10,.012),(.105,.03),(.105,.13),(.112,.135),(.108,.137),(.100,.13),(.100,.03),(.09,.014),(.001,.012)],'alu',(.18,.17,.16),cap=False); tube([(np.cos(a)*.107,.125+np.sin(a)*.12,0) for a in np.linspace(.0,np.pi,20)],.003,'alu',(.25,.25,.25),n=6)

# ---------------------------------------------------------------- pickups
begin('fuel')   # 20 l pressed-steel can
CR=(.46,.055,.03)
def can(u,v):
    a=u*2*np.pi; e=.24; c,s=np.cos(a),np.sin(a); y=v; prof=1-.9*max(0,abs(v-.5)*2-.90)**2*30*.1; X=.083*np.sign(c)*abs(c)**e; Zz=.172*np.sign(s)*abs(s)**e; k=min(1,(1-abs(v-.5)*2)/.09); k=np.sqrt(max(0,1-(1-k)**2)); X*=.55+.45*k; Zz*=.80+.20*k; yy=.02+v*.40; side=abs(c)>.55; z0=Zz/.172; y0=(v-.5)*2; rib=0
    if abs(X)>.07 and k>.98: d1=abs(y0-z0*.95); d2=abs(y0+z0*.95); m=min(d1,d2); ins=max(abs(y0),abs(z0)); rib=-.007*(1-np.clip((ins-.62)/.1,0,1))+.0075*np.exp(-(m/.075)**2)*(1-np.clip((ins-.66)/.12,0,1)); X+=np.sign(X)*rib
    if k>.6 and abs(abs(X))<.012: pass
    return np.array([X,yy,Zz])
grid(can,120,60,'skin',CR,uv=lambda u,v,p:(u*.5,v*.4)); 
for a in(.018,.422): grid(lambda u,v:np.array([np.cos(u*2*np.pi)*.046*v,a+(.002 if a>.2 else 0),np.sign(np.sin(u*2*np.pi))*abs(np.sin(u*2*np.pi))**.4*.138*v]),40,4,'skin',CR,flip=a>.2)
tube([(0,.03,-.173),(0,.40,-.173)],.004,'skin',CR,n=6)
for x in(-.045,0,.045): tube(curve([(x,.418,-.055),(x,.452,-.045),(x,.458,0),(x,.452,.05),(x,.418,.06)],6),.0085,'skin',CR,n=9)
box(.115,.006,.03,'skin',CR,(0,.424,-.055)); box(.115,.006,.03,'skin',CR,(0,.424,.058)); cyl(.026,.035,'skin',np.array(CR)*.8,(0,.405,.125),rotm(.55),n=24); cyl(.031,.016,'alu',(.42,.42,.40),(0,.436,.144),rotm(.55),n=24); box(.012,.05,.012,'alu',(.4,.4,.4),(0,.44,.112),rotm(.55),bev=.003)
begin('battery')
box(.17,.165,.29,'dark',(.030,.030,.032),(0,.0825,0),bev=.008,seg=3); box(.178,.045,.298,'dark',(.26,.27,.27),(0,.187,0),bev=.009,seg=3)
for k in range(6): cyl(.013,.006,'dark',(.04,.04,.04),(.0,.208,-.10+.04*k),n=16)
for x,c in((-.055,(.55,.05,.03)),(.055,(.06,.06,.06))): cyl(.017,.008,'dark',c,(x,.208,.115)); cyl(.0085,.026,'alu',(.75,.73,.68),(x,.212,.115),n=16); cyl(.012,.007,'rust',(.9,.8,.6),(x,.219,.115),n=6,bev=.001)
for s in(-1,1): 
    for k in range(9): box(.004,.13,.012,'dark',(.03,.03,.032),(s*.086,.082,-.12+.03*k),bev=.0015)
tube(curve([(0,.19,-.146),(0,.27,-.10),(0,.285,0),(0,.27,.10),(0,.19,.146)],8),.009,'canvas',(.12,.11,.10),n=8); box(.120,.0015,.17,'canvas',(.62,.50,.16),(-.0,.2105,-.01),bev=.0004)
def screw(R=.145,nb=3):
    lathe([(.030,-.055),(.036,-.05),(.040,-.01),(.038,.045),(.028,.06)],'alu',(.60,.60,.58),(0,0,0),rotm(np.pi/2),n=26,cap=False); lathe([(.014,-.056),(.014,.058)],'dark',(.03,.03,.03),(0,0,0),rotm(np.pi/2),n=18)
    for k in range(nb):
        def bl(u,v,k=k): r=.034+v*(R-.034); sw=(.95*np.sin(np.pi*min(1,v*.86+.12))**.62); an=(u-.42)*sw*1.75+.12*v; th=(.006*(1-v)+.0016); z=(u-.45)*sw*.115*(1.15-.35*v)+.010*v; return rotm(0,0,k*2*np.pi/nb)@np.array([np.sin(an)*r,np.cos(an)*r,z])
        grid(bl,20,18,'alu',(.62,.62,.60),thick=.0045,uv=lambda u,v,p:(p[0],p[1]))
begin('prop'); screw()

# ---------------------------------------------------------------- the boat, 4.7 m, bow +Z, waterline y=0
begin('boat')
def hull(u,v):
    z=-2.2+4.7*u; t=np.clip((z+.2)/2.7,0,1); hw=.74*(1-t**2.6*.80); hb=.56*(1-t**2.2*.86); bot=-.15+.42*t**2.6; top=.42+.20*t**1.8; s=v*2-1; a=abs(s); sg=np.sign(s)
    if a<.42: x=hb*(a/.42); y=bot+.025*(1-a/.42)*-1
    elif a<.50: k=(a-.42)/.08; x=hb+.03*np.sin(k*1.57); y=bot+.035*(1-np.cos(k*1.57))
    else: k=(a-.50)/.50; x=hb+.03+(hw-hb-.03)*k; y=bot+.035+(top-bot-.035)*k
    p=np.array([sg*x,y,z+.10*max(0,(y-bot))*t]); rib=.006*np.exp(-(((z+2.2)%.47-.235)/.02)**2) if a<.40 else 0; ch=.008*(np.exp(-((a-.72)/.018)**2)); return p+np.array([sg*ch+nz(p,1.4,2)*.018*(a>.5),-rib+nz(p,1.6,5)*.010,0])
AL=(.62,.66,.62); GR=(.20,.30,.22)
grid(hull,64,64,'alu',uv=lambda u,v,p:(p[2],v*2.4),thick=.012,flip=True,tf=lambda u,v,p:np.array(GR if (abs(v-.5)*2>.52) else AL)*(1 if nz(p,3,3)<.12 else 1.6))
for s in(-1,1): tube([hull(u,.5+s*.5)+V(0,.004,0) for u in np.linspace(0,1,40)],.018,'alu',(.75,.76,.74),n=10)
tr=[hull(0,v) for v in np.linspace(0,1,41)]; c0=[V(p[0],.42,p[2]) for p in tr]; grid(lambda u,v:tr[int(round(u*40))]*(1-v)+c0[int(round(u*40))]*v,40,8,'alu',GR,thick=.03,flip=False,uv=lambda u,v,p:(p[0],p[1]))
bw=[hull(1,v) for v in np.linspace(0,1,41)]; grid(lambda u,v:bw[int(round(u*40))]*(1-v)+V(0,.5,2.52)*v,40,6,'alu',GR,uv=lambda u,v,p:(p[0],p[1]))
box(.62,.20,.05,'wood',(.8,.7,.6),(0,.40,-2.17),bev=.008)
for z in(-1.45,-.15,1.05):
    w=np.interp(z,[-2.2,-.2,1.05],[1.36,1.36,1.24]); 
    for k in range(2): box(w,.028,.135,'wood',np.array((1.05,.92,.78))*(1+rng.normal()*.08),(0,.245,z-.071+.142*k),bev=.005)
    for s in(-1,1): box(.03,.20,.22,'alu',AL,(s*(w/2-.10),.135,z),bev=.004)
for k in range(9): zz=-2.0+.42*k; tt=np.clip((zz+.2)/2.7,0,1); hb=.53*(1-tt**2.2*.86); box(hb*2,.022,.03,'alu',AL,(0,-.125+.42*tt**2.6,zz),bev=.004)
for k in range(5): box(.105,.016,2.6,'wood',np.array((.9,.8,.68))*(1+rng.normal()*.1),(-.24+.12*k,-.10,-.72),rotm(0,rng.normal()*.004),bev=.003)
# outboard: clamp, midsection, gearcase, cowl
box(.20,.16,.09,'alu',(.16,.17,.18),(0,.45,-2.24),bev=.012); 
for s in(-.06,.06): tube([(s,.42,-2.10),(s,.42,-2.02)],.008,'alu',(.6,.6,.6),n=8); box(.05,.012,.012,'alu',(.6,.6,.6),(s,.42,-2.02),bev=.004)
def leg(u,v): a=u*2*np.pi; y=.50-v*.92; c=.075+.05*np.exp(-((v-.55)/.10)**2)*0+.02*(1-v); w=.034-.012*v; X=np.cos(a); return np.array([np.sin(a)*w*abs(np.sin(a))**.3,y,-2.40+X*c*(1 if X>0 else 1.35)])
grid(leg,28,24,'skin',(.10,.13,.17),uv=lambda u,v,p:(u*.3,v)); 
def plate(u,v): a=u*2*np.pi; return np.array([np.sin(a)*.085*v,-.17,-2.44+np.cos(a)*.17*v]); 
grid(plate,30,3,'skin',(.10,.13,.17),thick=.007)
lathe([(.001,-.17),(.018,-.16),(.040,-.09),(.046,0),(.043,.08),(.034,.125)],'skin',(.10,.13,.17),(0,-.33,-2.40),rotm(-np.pi/2),n=24); 
def skeg(u,v): a=u*2*np.pi; return np.array([np.sin(a)*.007,-.36-v*.12,-2.38-v*.05+np.cos(a)*(.075-.045*v)]); 
grid(skeg,14,6,'skin',(.10,.13,.17)); cyl(.013,.07,'alu',(.7,.7,.68),(0,-.33,-2.60),rotm(np.pi/2),n=14)
def hood(u,v): a=u*2*np.pi; c,s=np.cos(a),np.sin(a); k=np.sin(np.clip(v,0,1)*np.pi/2)**.55 if v<.5 else 1; t=v; r=(1-max(0,(t-.45)/.55)**2.6)**.5; X=np.sign(s)*abs(s)**.7*.125*r; Zz=np.sign(c)*abs(c)**.7*.205*r; lip=.012*np.exp(-((t-.06)/.03)**2)+.006*np.exp(-((t-.32)/.02)**2); return np.array([X*(1+lip*5),.50+.32*t-.02*(Zz>0)*t,-2.40+Zz*(1+lip*4)-.02])
grid(hood,56,34,'skin',uv=lambda u,v,p:(u*.9,v*.35),tf=lambda u,v,p:(.70,.70,.66) if .30<v<.46 else (.09,.14,.20)); 
tube(curve([(0,.52,-2.2),(0,.56,-2.0),(.02,.57,-1.78)],6),.017,'alu',(.2,.2,.2),n=10); tube([(.02,.57,-1.80),(.025,.572,-1.66)],.022,'dark',(.03,.03,.03),n=12); cyl(.03,.03,'dark',(.03,.03,.03),(0,.66,-2.17),rotm(np.pi/2),n=16)
grid(lambda u,v:(lambda h:np.array([h[0]*(v*2-1)*.965,.10,np.clip(h[2],-2.17,2.40)]))(hull(u*.985,.96)*np.array([1,1,1])*np.array([.93,1,1])),40,4,'mask')
# oar, painter, puddle of leaves is up to the shader
tube([(.42,.29,-1.5),(.36,.30,.9)],.021,'wood',(1.05,.9,.72),n=10); box(.14,.018,.52,'wood',(1.05,.9,.72),(.352,.30,1.14),rotm(0,-.025),bev=.007)
tube(curve([(0,.60,2.45),(.05,.50,2.30),(.12,.14,2.0),(.02,.13,1.75),(-.12,.13,1.85),(-.05,.14,2.02),(.08,.15,1.9),(0,.16,1.78)],9),.011,'canvas',(.55,.47,.33),n=7)

# ---------------------------------------------------------------- to blender: AO by rays, box uv where none given, join by surface
objs=[]; dirs=[]; 
for i in range(30): z=(i+.5)/30; a=i*2.39996; r=np.sqrt(1-z*z); dirs.append((r*np.cos(a),r*np.sin(a),z))
D=np.array(dirs); tris=0
for pn,parts in props.items():
    allv=np.vstack([p['v'] for p in parts]); o=0; af=[]
    for p in parts: af+=[tuple(i+o for i in f) for f in p['f']]; o+=len(p['v'])
    if pn in('crate','crateopen','tarpdown','firering','plane','suitcase','caseopen'): k=len(allv); L=9; gy=.12 if pn=='plane' else 0; allv=np.vstack([allv,[(-L,gy,-L),(L,gy,-L),(L,gy,L),(-L,gy,L)]]); af.append((k,k+1,k+2,k+3))
    bvh=BVHTree.FromPolygons([Vector(v) for v in allv],af); reach=.9 if pn in('plane','tail','boat','tarp') else .30
    for mat in sorted({p['mat'] for p in parts}):
        ps=[p for p in parts if p['mat']==mat]; v=[];f=[];t=[];uv=[];o=0
        for p in ps:
            v.append(p['v']); f+=[(tuple(i+o for i in q),p) for q in p['f']]; t.append(p['t']); o+=len(p['v'])
        v=np.vstack(v); t=np.vstack(t); me=bpy.data.meshes.new(f'{pn}__{mat}'); me.from_pydata([(a,-c,b) for a,b,c in v],[],[q for q,_ in f]); me.update(); [setattr(x,'use_smooth',True) for x in me.polygons]
        vn=np.empty(len(v)*3); me.vertices.foreach_get('normal',vn); vn=vn.reshape(-1,3); vn=np.stack([vn[:,0],vn[:,2],-vn[:,1]],1); ao=np.ones(len(v))
        for i in range(len(v)):
            n=vn[i]; b=np.cross(n,[0,1,0] if abs(n[1])<.9 else [1,0,0]); b/=np.linalg.norm(b)+1e-9; c=np.cross(n,b); org=Vector(v[i]+n*.004); s=0
            for d in D[::2] if len(v)>20000 else D:
                w=b*d[0]+c*d[1]+n*d[2]; h=bvh.ray_cast(org,Vector(w),reach); s+=1 if h[0] is None else (h[3]/reach)*.7
            ao[i]=s/len(D[::2] if len(v)>20000 else D)
        ly=me.uv_layers.new(name='UVMap'); ca=me.color_attributes.new('Color','BYTE_COLOR','POINT'); col=np.concatenate([np.clip(t,0,1.0),np.clip(ao,0,1)[:,None]],1).astype(np.float32); ca.data.foreach_set('color',col.ravel()); me.color_attributes.active_color=ca
        base=0; pofs={}; k=0
        for p in ps: pofs[id(p)]=k; k+=len(p['v'])
        for poly,(q,p) in zip(me.polygons,f):
            if p['uv'] is not None:
                for li,vi in zip(poly.loop_indices,poly.vertices): ly.data[li].uv=p['uv'][vi-pofs[id(p)]]
            else:
                nn=poly.normal; n=(abs(nn[0]),abs(nn[2]),abs(nn[1])); ax=int(np.argmax(n)); ext=np.ptp(p['v'],axis=0)
                for li,vi in zip(poly.loop_indices,poly.vertices):
                    P=v[vi]; q2=(P[2],P[1]) if ax==0 else (P[0],P[2]) if ax==1 else (P[0],P[1])
                    if mat=='wood': # grain runs along the long side
                        lng=int(np.argmax(ext)); oth=[a for a in range(3) if a!=lng and a!=ax]; q2=(P[lng],P[oth[0]] if ax!=lng else P[(lng+1)%3]); q2=(q2[0]+(pofs[id(p)]*.137)%.9,q2[1]+(pofs[id(p)]*.071)%.9)
                    ly.data[li].uv=q2
        ob=bpy.data.objects.new(me.name,me); bpy.context.collection.objects.link(ob); objs.append(ob); tris+=sum(len(x.vertices)-2 for x in me.polygons)
    print(pn,sum(len(p['f']) for p in parts),flush=True)
print('tris',tris); bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_materials='NONE',export_yup=True,export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True)
