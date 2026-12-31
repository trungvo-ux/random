# First-person arms. One right arm is modelled, dressed twice and textured; the page mirrors it for the left.
#   A=/opt/jungle/work/hands ; ara3d export --params src/bare.json (see jungle/dev/human/build.sh) ; bpy build.py [jackal,warden] [size] ; node clutch/dev/pack.mjs
# Everything the camera sees at 40 cm is evaluated per texel in numpy: position, normal and joint coordinates are rasterised into the atlas,
# then skin creases, veins, weave, seams and wear are functions of those.
import bpy, bmesh, numpy as np, math, sys, json, struct, time, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.spatial import cKDTree
from scipy import ndimage as nd
from PIL import Image
W='/opt/jungle/work/hands/'; OUT='/home/user/random/clutch/assets/hands/'; TEX='/opt/jungle/src/ara3d-data/package/assets/textures/'
WHICH=(sys.argv[1] if len(sys.argv)>1 else 'jackal,warden').split(','); SZ=int(sys.argv[2]) if len(sys.argv)>2 else 2048
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); norm=lambda v:v/(np.linalg.norm(v,axis=-1,keepdims=True)+1e-12)
def T3(c): c=np.asarray(c); return np.stack([c[...,0],c[...,2],-c[...,1]],-1)   # blender -> three
# ---- smooth value noise, tileless, any dims
def vnoise(P,scale,seed=0,octv=4,gain=.5):
    out=0;amp=1;tot=0; rs=np.random.RandomState(seed); 
    for o in range(octv):
        q=P*scale*(2.03**o)+rs.rand(3)*50+100; i=np.floor(q).astype(np.int64); f=q-i; f=f*f*(3-2*f); r=0
        for dx in(0,1):
            for dy in(0,1):
                for dz in(0,1):
                    h=((i[...,0]+dx)*73856093 ^ (i[...,1]+dy)*19349663 ^ (i[...,2]+dz)*83492791 ^ (seed*7919+o*104729))&0x7fffffff; h=((h*1103515245+12345)>>8)&0xffff
                    r=r+h/65535.*(f[...,0] if dx else 1-f[...,0])*(f[...,1] if dy else 1-f[...,1])*(f[...,2] if dz else 1-f[...,2])
        out=out+r*amp; tot+=amp; amp*=gain
    return out/tot
# ---- source arm
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=W+'src/bare.glb',merge_vertices=True)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; body=bpy.data.objects['bare']; J={b.name[5:]:T3(np.array(b.head_local)) for b in arm.data.bones if b.name.startswith('Right')}
bm=bmesh.new(); bm.from_mesh(body.data); mi={m.name:i for i,m in enumerate(body.data.materials)}; bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.material_index!=mi['Skin'] or f.calc_center_median().x>-.27],context='FACES'); bm.to_mesh(body.data); bm.free()
body.modifiers.clear(); body.parent=None
def only(o): bpy.ops.object.select_all(action='DESELECT'); o.hide_set(False); o.select_set(True); bpy.context.view_layer.objects.active=o
only(body); s=body.modifiers.new('s','SUBSURF'); s.levels=1; bpy.ops.object.modifier_apply(modifier='s')
FN=['Thumb','Index','Middle','Ring','Pinky']; BN=['Arm','Fore0','Fore1','Fore2','Hand']+[f'{f}{i}' for f in FN for i in(1,2,3)]
el,wr=J['ForeArm'],J['Hand']; fax=norm(wr-el); flen=np.linalg.norm(wr-el)
hf=norm(J['HandMiddle1']-wr); pn=norm(np.cross(J['HandIndex1']-wr,J['HandPinky1']-wr)); 
if pn@(J['HandIndex4']-J['HandIndex1'])<0: pn=-pn   # fingers curl towards the palm
pn=norm(pn-hf*(pn@hf)); side=np.cross(hf,pn)          # towards thumb or little finger
if side@(J['HandIndex1']-J['HandPinky1'])<0: side=-side
print('hand frame',hf.round(3),pn.round(3),side.round(3),'fore',flen.round(3),'palm',np.linalg.norm(J['HandMiddle1']-wr).round(3))
gname={g.index:g.name[5:] for g in body.vertex_groups if g.name.startswith('Right')}
def weights(P,raw):
    """raw: list of {name:w} -> n x 20, forearm split into three twisting parts"""
    w=np.zeros((len(P),20)); t=np.clip((P-el)@fax/flen,0,1)
    for i,d in enumerate(raw):
        for n,x in d.items():
            if n=='Hand': w[i,4]+=x
            elif n in('Arm','Shoulder'): w[i,0]+=x
            elif n=='ForeArm':
                k=t[i]*2; a=min(1,int(k)); f=k-a; w[i,1+a]+=x*(1-f); w[i,2+a]+=x*f
            elif n.startswith('Hand'): m=n[4:]; j=min(3,int(m[-1])); w[i,5+FN.index(m[:-1])*3+j-1]+=x
    s=w.sum(1,keepdims=True); w=np.where(s>0,w/np.maximum(s,1e-9),0); return w
class Part: pass
def frm(o,name):
    m=o.data; p=Part(); p.name=name; n=len(m.vertices); c=np.empty(n*3); m.vertices.foreach_get('co',c); p.P=T3(c.reshape(-1,3)); p.F=[list(f.vertices) for f in m.polygons]; uv=m.uv_layers[0].data; p.uv0=[[tuple(uv[l].uv) for l in f.loop_indices] for f in m.polygons]; return p
skin=frm(body,'skin'); raw=[{gname[g.group]:g.weight for g in v.groups if g.group in gname} for v in body.data.vertices]; skin.w=weights(skin.P,raw)
# neighbours, for smoothing
def nbr(p):
    E=set()
    for f in p.F:
        for a,b in zip(f,f[1:]+f[:1]): E.add((min(a,b),max(a,b)))
    E=np.array(list(E)); return E
def lap(p,X,it=1,k=.5,mask=None):
    E=p.E if hasattr(p,'E') else nbr(p); p.E=E; n=len(p.P); d=np.bincount(E.ravel(),minlength=n)[:,None]
    for _ in range(it):
        s=np.zeros_like(X); np.add.at(s,E[:,0],X[E[:,1]]); np.add.at(s,E[:,1],X[E[:,0]]); Y=X+(s/np.maximum(d,1)-X)*k; X=Y if mask is None else X*(1-mask)+Y*mask
    return X
skin.w=lap(skin,skin.w,2); skin.w/=skin.w.sum(1,keepdims=True)
def vnorm(P,F):
    N=np.zeros_like(P)
    for f in F:
        a,b,c=P[f[0]],P[f[1]],P[f[2]]; d=P[f[3]] if len(f)>3 else a; n=np.cross(c-a,d-b) if len(f)>3 else np.cross(b-a,c-a)
        for i in f: N[i]+=n
    return norm(N)
skin.N=vnorm(skin.P,skin.F)
bvhS=BVHTree.FromPolygons([tuple(x) for x in skin.P],skin.F)
def hdl(P): d=P-wr; return d@hf,d@side,d@pn      # along the hand, towards the thumb, out of the palm
def sub(p,keep,name):
    """faces of p whose vertices all pass keep"""
    q=Part(); q.name=name; ok=[i for i,f in enumerate(p.F) if all(keep[v] for v in f)]; vs=sorted({v for i in ok for v in p.F[i]}); m={v:i for i,v in enumerate(vs)}; vs=np.array(vs); q.P=p.P[vs].copy(); q.N=p.N[vs].copy(); q.w=p.w[vs].copy(); q.F=[[m[v] for v in p.F[i]] for i in ok]; q.uv0=[p.uv0[i] for i in ok]; q.src=vs; return q
def rim(p,depth,into=None):
    """close open edges with a strip that dives under"""
    E={}
    for fi,f in enumerate(p.F):
        for k in range(len(f)): a,b=f[k],f[(k+1)%len(f)]; E[(a,b)]=(fi,k)
    be=[(a,b,*v) for (a,b),v in E.items() if (b,a) not in E]; vs=sorted({a for a,b,_,_ in be}|{b for a,b,_,_ in be}); m={v:len(p.P)+i for i,v in enumerate(vs)}; vs=np.array(vs)
    if into is not None: be=[e for e in be if into[e[0]] and into[e[1]]]
    p.P=np.vstack([p.P,p.P[vs]-p.N[vs]*depth]); p.N=np.vstack([p.N,p.N[vs]]); p.w=np.vstack([p.w,p.w[vs]])
    for a,b,fi,k in be: u=p.uv0[fi]; n=len(u); p.F.append([b,a,m[a],m[b]]); p.uv0.append([u[(k+1)%n],u[k],u[k],u[(k+1)%n]])
    if hasattr(p,'E'): del p.E
    return p
def radial(c,d,far=.11):
    h=bvhS.ray_cast(Vector(c+d*far),Vector(-d),far); return (np.array(h[0])-c)@d if h[0] else np.nan
def tube(name,path,axes,rfun,nu,uvasp=1):
    """rings along path; rfun(i,theta,skinradius)->radius ; weights copied from nearest skin"""
    P=[];n=len(path); th=np.linspace(0,2*np.pi,nu,endpoint=False)
    R=np.array([[radial(path[i],axes[i][0]*math.cos(a)+axes[i][1]*math.sin(a)) for a in th] for i in range(n)]); R=np.where(np.isnan(R),np.nanmedian(R),R)
    for _ in range(3): R=(np.roll(R,1,1)+2*R+np.roll(R,-1,1))/4
    rr=rfun(R,th); P=np.array([[path[i]+(axes[i][0]*math.cos(a)+axes[i][1]*math.sin(a))*rr[i,k] for k,a in enumerate(th)] for i in range(n)]).reshape(-1,3); p=Part(); p.name=name; p.P=P; p.F=[];p.uv0=[]
    L=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P.reshape(n,nu,3).mean(1),axis=0),axis=1)+np.abs(np.diff(rr.mean(1)))*.7)]; cir=2*np.pi*rr.mean()
    for i in range(n-1):
        for k in range(nu): 
            a,b,c,d=i*nu+k,i*nu+(k+1)%nu,(i+1)*nu+(k+1)%nu,(i+1)*nu+k; p.F.append([a,b,c,d]); u=lambda kk,ii:(kk/nu*cir,L[ii]); p.uv0.append([u(k,i),u(k+1,i),u(k+1,i+1),u(k,i+1)])
    N=vnorm(p.P,p.F); c=np.repeat(np.array(path),nu,0)
    if np.mean(np.sum(N*(P-c),1))<0: p.F=[f[::-1] for f in p.F]; p.uv0=[u[::-1] for u in p.uv0]; N=-N
    p.N=N; kd=cKDTree(skin.P); _,i=kd.query(P,k=6); p.w=skin.w[i].mean(1); p.gu=np.tile(th,n); p.gv=np.repeat(np.arange(n),nu); p.grid=(n,nu); return p
def armpath(t0,t1,n):
    """t: metres from the wrist back towards the shoulder; passes the elbow in a soft bend"""
    sh=J['Arm']; up=norm(sh-el); P=[];A=[]
    f=lambda t: wr-fax*t if t<flen else el+up*(t-flen)
    for t in np.linspace(t0,t1,n): P.append((f(t-.03)+2*f(t)+f(t+.03))/4)
    P=np.array(P); T=norm(np.gradient(P,axis=0)); u=np.tile(-pn,(n,1)); u=norm(u-T*np.sum(u*T,1)[:,None]); v=np.cross(T,u); return P,list(zip(u,v)),np.linspace(t0,t1,n)
BOTH,L_,R_=0,1,2
# ---- dress
def jackal():
    a,b,c=hdl(skin.P); keep=(skin.P-wr)@fax>-.215; sk=sub(skin,keep,'skin'); sk.side=BOTH; sk.kind='skin'; sk.dens=1.0; parts=[sk]
    # cloth wound round the palm and wrist (right hand)
    t=(skin.P-wr)@fax; thumb=skin.w[:,5:8].sum(1); fing=skin.w[:,8:].sum(1); k=(a>-.062)&(a<.082)&(thumb<.45)&(fing<.42)|(t>-.06)&(a<.03)&(thumb<.3); wp=sub(skin,k,'wrap'); wp.P=lap(wp,wp.P,3,.4); wp.N=vnorm(wp.P,wp.F); q=wrapco(wp.P); wp.P=wp.P+wp.N*(.0016+.0012*q[1]+.0008*(vnoise(wp.P,70,4,2)-.5))[:,None]; wp.N=vnorm(wp.P,wp.F); rim(wp,.0032); wp.N=vnorm(wp.P,wp.F); wp.side=R_; wp.kind='wrap'; wp.dens=.8; parts.append(wp)
    # rolled sleeve: three turns of the cuff, then loose folds up past the elbow
    prof=[(.122,.000),(.1195,.0030),(.1185,.0065),(.120,.0092),(.126,.0108),(.134,.0112),(.1405,.0104),(.1420,.0088),(.1428,.0108),(.149,.0128),(.157,.0130),(.1625,.0118),(.1640,.0098),(.1650,.0115),(.170,.0128),(.176,.0122),(.180,.0090)]
    ts=np.r_[[x[0] for x in prof],np.linspace(.188,.40,24)]; P,A,_=armpath(.10,.42,240); g=np.linspace(.10,.42,240); idx=[int(np.argmin(abs(g-t))) for t in ts]; path=[P[i] for i in idx]; ax=[A[i] for i in idx]
    # exact stations along the axis, not snapped ones
    path=[wr-fax*t if t<.2 else P[i] for t,i in zip(ts,idx)]; np_=len(prof); off=np.r_[[x[1] for x in prof],np.full(24,.0085)]
    def rf(R,th):
        R=R.copy(); m=R[:np_].mean(0); R[:np_]=R[:np_]*.4+np.maximum(m,R[:np_])*.6; X=np.stack([np.cos(th)[None]*1.0+0*ts[:,None],np.sin(th)[None]+0*ts[:,None],ts[:,None]*0+0*th[None]],-1); n1=vnoise(X*1.5,1,11,2)-.5; n2=vnoise(np.stack([np.cos(th)[None]*.05+0*ts[:,None],np.sin(th)[None]*.05+0*ts[:,None],ts[:,None]+0*th[None]],-1),32,13,3)-.5
        b=ss(.176,.24,ts)[:,None]; r=R+off[:,None]*(1+.30*n1)+.0025*n1; fold=np.sin(ts[:,None]*150+3*np.sin(th*2)[None]+6*n2)*.0045*b*(.45+.55*np.cos(th-2.2))[...]; return r+b*(.004+.012*n2)+fold
    sl=tube('sleeve',path,ax,rf,56); sl.P[:np_*56]+= (fax[None]*((vnoise(sl.P[:np_*56],28,5,2)-.5)*.010)[:,None]); sl.N=vnorm(sl.P,sl.F); sl.side=BOTH; sl.kind='sleeve'; sl.dens=.42; sl.ts=np.repeat(ts,56); parts.append(sl)
    parts+=watch(); return parts
def wrapco(P):
    """turns of a hand wrap. returns strip index, 0..1 across the strip, distance along"""
    a,b,c=hdl(P); r=np.hypot(b,c+.004); th=np.arctan2(b,-(c+.004)); 
    w1=(a+.012*np.sin(th+.6)+th*.0036)/.0235; w2=(a*.80+b*.62*np.sign(-(c+.004)+1e-9)*.9)/.026+.4; m=ss(.012,.03,a)*0; w=np.where(a<.028,w1,w2); return np.floor(w),w-np.floor(w),th*.03
def ringgrid(name,C,ax,u,v,prof,nu,R):
    pass
def watch():
    """a plain field watch on a canvas strap, face on the back of the wrist"""
    c=wr-fax*.040; T=-fax; u=norm(-pn-T*(-pn@T)); v=np.cross(T,u); ps=[]
    def bandpt(th): return radial(c,u*math.cos(th)+v*math.sin(th))
    n=64; th=np.linspace(0,2*np.pi,n,endpoint=False); R=np.array([bandpt(x) for x in th]); 
    for _ in range(6): R=(np.roll(R,1)+2*R+np.roll(R,-1))/4
    # strap
    wd=[(-.0095,.0004),(-.0092,.0018),(-.0060,.0024),(0,.0025),(.0060,.0024),(.0092,.0018),(.0095,.0004)]; P=[];
    for (o,h) in wd:
        for k in range(n): d=u*math.cos(th[k])+v*math.sin(th[k]); P.append(c+T*o+d*(R[k]+h+.0006))
    F=[];U=[]
    for i in range(len(wd)-1):
        for k in range(n): F.append([i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k]); U.append([(k/n*.19,i*.0033),((k+1)/n*.19,i*.0033),((k+1)/n*.19,(i+1)*.0033),(k/n*.19,(i+1)*.0033)])
    ps.append(('strap',np.array(P),F,U,.8))
    # case, bezel, crystal: turned profile. (radius, height, material by ring)
    top=c+u*(R[0]+.0005); pf=[(.0150,-.0010),(.0182,.0005),(.0190,.0030),(.0190,.0064),(.0180,.0076),(.0166,.0079),(.0160,.0072),(.0156,.0066),(.0100,.0066),(.0001,.0066)]; m=36; P=[top+(T*math.cos(a)+v*math.sin(a))*r+u*h for r,h in pf for a in np.linspace(0,2*np.pi,m,endpoint=False)]; F=[];U=[]
    for i in range(len(pf)-1):
        for k in range(m):
            F.append([i*m+k,i*m+(k+1)%m,(i+1)*m+(k+1)%m,(i+1)*m+k]); f=lambda ii,kk:(lambda r,a:(r*math.cos(a),r*math.sin(a)))((pf[ii][0]+(.0075-pf[ii][1])*(1.0 if ii<5 else 0)),kk/m*2*np.pi); U.append([f(i,k),f(i,k+1),f(i+1,k+1),f(i+1,k)])
    ps.append(('case',np.array(P),F,U,1.6))
    # lugs and crown
    def box(cc,ex,ey,ez,sx,sy,sz):
        V=[cc+ex*sx*a+ey*sy*b+ez*sz*d for a in(-1,1) for b in(-1,1) for d in(-1,1)]; Q=[[0,1,3,2],[4,6,7,5],[0,4,5,1],[2,3,7,6],[0,2,6,4],[1,5,7,3]]; return V,Q
    V=[];F=[];U=[]
    for sx in(-1,1):
        for sy in(-1,1): vv,q=box(top+T*sx*.0105+v*sy*.0185+u*.0018,T,norm(v*sy-u*.35),norm(u+v*sy*.35),.0014,.0038,.0018); o=len(V); V+=vv; F+=[[i+o for i in f] for f in q]
    vv,q=box(top-T*.0205+u*.0042,T,v,u,.0017,.0020,.0020); o=len(V); V+=vv; F+=[[i+o for i in f] for f in q]
    U=[[(0,0),(.003,0),(.003,.003),(0,.003)] for _ in F]; ps.append(('lugs',np.array(V),F,U,.7)); out=[]
    for nm,P,F,U,de in ps:
        p=Part(); p.name=nm; p.P=P; p.F=F; p.uv0=U; p.N=vnorm(P,F); cc=top if nm!='strap' else c; 
        for k,f in enumerate(F):   # face outwards
            pass
        d=np.sum(p.N*(P-(c if nm!='lugs' else np.repeat(P.reshape(-1,8,3).mean(1),8,0))),1).mean()
        if d<0: p.F=[f[::-1] for f in F]; p.uv0=[x[::-1] for x in U]; p.N=-p.N
        p.w=np.zeros((len(P),20)); p.w[:,3]=1; p.side=L_; p.kind=nm; p.dens=de; p.top=top; p.ax=(T,v,u); out.append(p)
    return out
def warden():
    a,b,c=hdl(skin.P); t=(skin.P-wr)@fax; gl=sub(skin,(t>-.062),'glove'); m=np.ones((len(gl.P),1)); P=lap(gl,gl.P,4,.5); N=vnorm(P,gl.F); a,b,c=hdl(P); t=(P-wr)@fax; dors=ss(-.1,.5,-(N@pn)); back=dors*ss(.005,.03,a)*ss(.10,.085,a)
    d=np.full(len(P),.0019)+.0008*back
    # moulded guard over the four knuckles, small ones on the middle joints
    ks=np.array([J['Hand'+f+'1']-hf*.003 for f in FN[1:]]); ks=np.vstack([ks[0]+side*.004,ks,ks[-1]-side*.003]); from scipy.interpolate import splprep,splev
    kt,_=splprep(ks.T,s=0); kk=np.stack(splev(np.linspace(0,1,200),kt),1); e=P[:,None,:]-kk[None]; along=e@hf; pr=np.hypot(e@side,0*along); i_=pr.argmin(1); r_=np.arange(len(P)); g=(1-ss(.0095,.0145,np.abs(along[r_,i_])))*(1-ss(.003,.0085,pr[r_,i_]))*ss(.05,.45,-(N@pn))
    kn=np.max([np.exp(-(((P-(J['Hand'+f+'1']))@side)/.0075)**2) for f in FN[1:]],0)
    d+=g*(.0016+.0024*kn); gl.guard=g
    # wrist strap
    s=ss(-.040,-.036,t)*ss(-.010,-.014,t); d+=s*.0021+ss(-.055,-.062,t)*.0012; gl.P=P+N*d[:,None]; gl.N=vnorm(gl.P,gl.F); n0=len(gl.P); rim(gl,.004); gl.guard=np.r_[g,np.zeros(len(gl.P)-n0)]; gl.N=vnorm(gl.P,gl.F); gl.side=BOTH; gl.kind='glove'; gl.dens=1.
    ts=np.r_[[.046,.0445,.0442,.046,.050,.060,.070,.0745,.0757,.078],np.linspace(.084,.40,34)]; off=np.r_[[.0045,.0068,.0088,.0102,.0108,.0110,.0108,.0100,.0088,.0098],np.linspace(.0105,.0100,34)]; P,A,_=armpath(.03,.42,300); g=np.linspace(.03,.42,300); idx=[int(np.argmin(abs(g-t))) for t in ts]; path=[wr-fax*t if t<.2 else P[i] for t,i in zip(ts,idx)]; ax=[A[i] for i in idx]
    def rf(R,th):
        R=R.copy(); m=R[:9].mean(0); R[:9]=R[:9]*.3+m*.7; X=np.stack([np.cos(th)[None]*.05+0*ts[:,None],np.sin(th)[None]*.05+0*ts[:,None],ts[:,None]+0*th[None]],-1); n2=vnoise(X,26,23,3)-.5; n1=vnoise(X*np.array([1,1,.0]),30,3,2)-.5; b=ss(.076,.13,ts)[:,None]; fold=np.sin(ts[:,None]*105+2.6*np.sin(th*1+.8)[None]+1.5*np.sin(2*th)[None]+7*n2)*.0052*b*(.55+.45*np.cos(th-1.4)); return R+off[:,None]+n1*.004+b*(.003+.012*n2)+fold
    sl=tube('sleeve',path,ax,rf,60); sl.side=BOTH; sl.kind='uniform'; sl.dens=.42; sl.ts=np.repeat(ts,60); return [gl,sl]
# ---- atlas
def pack(parts,margin):
    os_=[]
    for p in parts:
        m=bpy.data.meshes.new(p.name); m.from_pydata([tuple(x) for x in p.P],[],p.F); l=m.uv_layers.new(name='UVMap'); l.data.foreach_set('uv',np.array([c for u in p.uv0 for c in u],float).ravel()); o=bpy.data.objects.new('a_'+p.name,m); bpy.context.scene.collection.objects.link(o); os_.append(o)
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=os_[0]; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for o,p in zip(os_,parts):
        u=o.data.uv_layers[0].data; a=np.empty(len(u)*2); u.foreach_get('uv',a); a=a.reshape(-1,2)*p.dens
        if p.kind in('skin',): # the forearm needs less than the hand
            c=np.array([p.P[f].mean(0) for f in p.F]); far=((c-wr)@fax<-.075)
        u.foreach_set('uv',a.ravel())
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,margin=margin,scale=True,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    for o,p in zip(os_,parts): u=o.data.uv_layers[0].data; a=np.empty(len(u)*2); u.foreach_get('uv',a); p.uv=a.reshape(-1,2); bpy.data.objects.remove(o)
def tri(p):
    """triangles as loop triples"""
    T=[];l=0
    for f in p.F:
        for k in range(1,len(f)-1): T.append((l,l+k,l+k+1))
        l+=len(f)
    return np.array(T)
def raster(parts,sz):
    A={k:np.zeros((sz,sz,n),np.float32) for k,n in(('P',3),('N',3),('uv0',2),('ao',1),('id',1),('ex',3))}; cov=np.zeros((sz,sz),bool); L2V=[]
    for pi,p in enumerate(parts):
        lv=np.array([v for f in p.F for v in f]); T=tri(p); X=p.uv*sz-.5; at=np.concatenate([p.P[lv],p.N[lv],np.array([c for u in p.uv0 for c in u]),p.ao[lv][:,None],p.ex[lv]],1).astype(np.float32); p.lv=lv; p.T=T
        for a,b,c in T:
            x=X[[a,b,c]]; x0,y0=np.floor(x.min(0)-1).astype(int).clip(0,sz-1); x1,y1=np.ceil(x.max(0)+1).astype(int).clip(0,sz-1); d=(x[1,0]-x[0,0])*(x[2,1]-x[0,1])-(x[2,0]-x[0,0])*(x[1,1]-x[0,1])
            if abs(d)<1e-9: continue
            gx,gy=np.meshgrid(np.arange(x0,x1+1),np.arange(y0,y1+1)); w1=((gx-x[0,0])*(x[2,1]-x[0,1])-(gy-x[0,1])*(x[2,0]-x[0,0]))/d; w2=((x[1,0]-x[0,0])*(gy-x[0,1])-(x[1,1]-x[0,1])*(gx-x[0,0]))/d; e=.02; m=(w1>-e)&(w2>-e)&(w1+w2<1+e)
            if not m.any(): continue
            w1,w2=w1[m][:,None],w2[m][:,None]; v=at[a]*(1-w1-w2)+at[b]*w1+at[c]*w2; yy,xx=gy[m],gx[m]; A['P'][yy,xx]=v[:,:3]; A['N'][yy,xx]=v[:,3:6]; A['uv0'][yy,xx]=v[:,6:8]; A['ao'][yy,xx]=v[:,8:9]; A['ex'][yy,xx]=v[:,9:12]; A['id'][yy,xx]=pi; cov[yy,xx]=1
    return A,cov
def occl(parts):
    V=[];F=[]
    for p in parts:
        if p.side!=BOTH: continue
        o=len(V); V+=[tuple(x) for x in p.P]; F+=[[i+o for i in f] for f in p.F]
    b=BVHTree.FromPolygons(V,F); rs=np.random.RandomState(3); D=norm(rs.randn(28,3))
    for p in parts:
        p.ao=np.empty(len(p.P))
        for i in range(len(p.P)):
            n=p.N[i]; o=Vector(p.P[i]+n*.0012); h=0;t=0
            for d in D:
                k=d@n; dd=d if k>0 else -d; k=abs(k); t+=k; r=b.ray_cast(o,Vector(dd),.05)
                if r[0]: h+=k*(1-r[3]/.05)
            p.ao[i]=1-h/t
        if p.side!=BOTH: p.ao[:]=np.maximum(p.ao,.7)
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c): c=np.clip(c,0,1); return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def crackle(P,seed,cell):
    """cells on a surface: distance to the nearest edge, 0 in the crease"""
    n=len(P); rs=np.random.RandomState(seed); k=cKDTree(P[rs.randint(0,n,min(n,9000))]).query(P[rs.randint(0,n,3000)],k=2)[0][:,1].mean(); 
    S=P[rs.permutation(n)]; vox=np.unique(np.floor((S+rs.normal(0,cell*.25,S.shape))/cell).astype(np.int64),axis=0,return_index=True)[1]; S=S[vox]; d,_=cKDTree(S).query(P,k=2,workers=2); return (d[:,1]-d[:,0])/cell
def polyd(q,pts):
    from scipy.interpolate import splprep,splev
    pts=np.array(pts,float); t,_=splprep(pts.T,s=0,k=min(3,len(pts)-1)); s=np.stack(splev(np.linspace(0,1,300),t),1); d,i=cKDTree(s).query(q); return d,i/299
def paint(parts,A,cov):
    n=int(cov.sum()); P=A['P'][cov].astype(float); N=norm(A['N'][cov].astype(float)); ID=A['id'][cov][:,0]; AO=A['ao'][cov][:,0]; EX=A['ex'][cov]; UV0=A['uv0'][cov]; C=np.zeros((n,3)); H=np.zeros(n); R=np.full(n,.7); M=np.zeros(n)
    for pi,p in enumerate(parts):
        s=ID==pi
        if s.any(): C[s],H[s],R[s],M[s]=PAINT[p.kind](p,P[s],N[s],UV0[s],EX[s],AO[s])
    return C,H,R,M,AO
def joints():
    for f in FN:
        for i in(1,2,3): j=J[f'Hand{f}{i}']; d=norm(J[f'Hand{f}{i+1}']-j); d0=norm(j-(J[f'Hand{f}{i-1}'] if i>1 else wr)); yield f,i,j,norm(d+d0),np.linalg.norm(J[f'Hand{f}{i+1}']-j)
MH=np.asarray(Image.open(TEX+'skin_middleage_caucasian_male.jpg').convert('RGB')).astype(np.float32)/255
def sample(im,uv): h,w=im.shape[:2]; return np.stack([nd.map_coordinates(im[...,k],[(1-uv[:,1])*h-.5,uv[:,0]*w-.5],order=1,mode='nearest') for k in range(im.shape[2])],1)
def fingerpart(p,ex): return ex[:,0],ex[:,1]
def p_skin(p,P,N,uv,ex,ao):
    a,b,c=hdl(P); hand=ss(-.03,.0,a); back=ss(-.15,.45,-(N@pn)); t=(P-wr)@fax
    ph=lin(sample(MH,uv)); lum=ph@[.3,.59,.11]; ref=np.median(ph,0); var=ph/np.maximum(ref,1e-3)
    big=vnoise(P,14,1,4); mid=vnoise(P,60,2,4); fin=vnoise(P,420,3,3); base=np.array([.365,.205,.130]); C=base*np.clip(var,.45,1.5)**.8*(.80+.40*big)[:,None]*(.90+.2*mid)[:,None]
    blot=ss(.52,.72,vnoise(P,34,8,3))[:,None]; C=C*(1-blot*.32*np.array([.1,.55,.6])); h=np.zeros(len(P))
    # palm side paler and pinker, back tanned
    palm=ss(.05,.6,N@pn)*hand; C=C*(1-palm[:,None])+C*np.array([1.22,1.08,1.08])*palm[:,None]; crease=np.zeros(len(P)); red=np.zeros(len(P)); wr_=np.zeros(len(P))
    f_id=ex[:,0]   # owning finger, -1 none
    for f,i,j,d,L in joints():
        k=FN.index(f); own=np.exp(-np.maximum(0,np.abs(f_id-k)-.02)**2/.02) if i>1 else np.ones(len(P)); e=P-j; s=e@d; r=np.linalg.norm(e-s[:,None]*d,axis=1); dn=norm(-pn-d*(-pn@d)) if f!='Thumb' else norm(side*.75-pn*.65-d*((side*.75-pn*.65)@d)); q=N@dn; lat=e@np.cross(d,dn); near=(r<(.022 if i==1 else .0155))*own
        if i>1:
            wn=(vnoise(P,300,20+k*3+i,3)-.5); do=ss(.15,.7,q)*near; wd=.0075 if i==2 else .0045
            lines=np.zeros(len(P))
            for z in(np.linspace(-1,1,8) if i==2 else np.linspace(-1,1,5)): x=s-z*wd*.95-(lat**2)*(z*22)+wn*.0016; lines=np.maximum(lines,np.exp(-(x/.00034)**2)*(1-.45*abs(z)))
            lines*=do*np.exp(-(lat/.0075)**4); wr_+=lines; bump=do*np.exp(-(s/(wd*1.1))**2); red+=bump; h+=bump*.00018
            pl=ss(.1,.6,-q)*near
            for z,am in((-.0016,.9),(.0016,.7)): crease+=np.exp(-((s-z+wn*.0012)/.00045)**2)*pl*am
        else:
            if f!='Thumb': bump=np.exp(-(s/.010)**2-(lat/.009)**2)*ss(.1,.6,q)*near; red+=bump*.8; crease+=np.exp(-((s-.018+.002*(vnoise(P,200,9,2)-.5))/.0006)**2)*ss(.2,.6,-q)*near
    # lines of the palm
    pq=np.stack([a,b],1); kp=ss(.25,.7,N@pn)
    for pts,wd,am in(([(.092,.036),(.070,.022),(.040,.016),(.012,.012)],.0009,1.),([(.088,.034),(.074,.006),(.058,-.022),(.046,-.040)],.0009,.9),([(.092,.012),(.086,-.010),(.084,-.030),(.080,-.042)],.0008,.8)):
        d,u=polyd(pq+(vnoise(P,120,31,2)-.5)[:,None]*.003,pts); crease+=np.exp(-(d/wd)**2)*kp*am*np.minimum(1,np.minimum(u,1-u)*6+.2)
    # wrist creases
    for z in(-.004,.004): crease+=np.exp(-((t-z+(vnoise(P,80,33,2)-.5)*.004)/.0006)**2)*ss(.3,.7,N@pn)*.7
    # veins and tendons under the skin of the back
    vein=np.zeros(len(P)); pb=np.stack([a,b],1)+(np.stack([vnoise(P,55,41,2),vnoise(P,55,42,2)],1)-.5)*.010
    for pts in([(-.01,-.012),(.02,-.018),(.045,-.012),(.072,-.018),(.088,-.014)],[(.045,-.012),(.062,-.002),(.085,.003)],[(-.02,.012),(.012,.020),(.038,.014),(.062,.022),(.085,.025)],[(.038,.014),(.045,-.012)],[(.02,-.018),(.05,-.034),(.072,-.036)]): d,u=polyd(pb,pts); vein=np.maximum(vein,np.exp(-(d/.0016)**2)*np.minimum(1,np.minimum(u,1-u)*6))
    vein*=ss(.3,.75,-(N@pn))*ss(-.03,.0,a)
    x=norm(np.cross(fax,pn)); fa=np.stack([-t,P@x-wr@x],1)+(np.stack([vnoise(P,22,43,2),vnoise(P,22,44,2)],1)-.5)*.022; fv=np.zeros(len(P))
    for pts in([(.02,-.012),(.06,-.018),(.10,-.006),(.15,-.012),(.21,.002)],[(.06,-.018),(.10,-.030),(.16,-.030)],[(.02,.014),(.07,.018),(.12,.010),(.18,.022)],[(.10,-.006),(.12,.010)]): d,u=polyd(fa,pts); fv=np.maximum(fv,np.exp(-(d/.0020)**2)*np.minimum(1,np.minimum(u,1-u)*6))
    vein=np.maximum(vein,fv*.75*ss(.0,.02,-t)); tend=np.zeros(len(P))
    for f in FN[1:]:
        j=J['Hand'+f+'1']; A_=wr+hf*.012+side*((j-wr)@side)*.35; d,u=polyd(np.stack([a,b],1),[((A_-wr)@hf,(A_-wr)@side),((j-wr)@hf,(j-wr)@side)]); tend=np.maximum(tend,np.exp(-(d/.0022)**2)*ss(0,.3,u))
    tend*=ss(.3,.8,-(N@pn))*hand
    cr=np.minimum(crackle(P,5,.00125)/.35,1); cr2=np.minimum(crackle(P,6,.0030)/.18,1); h+=.00045*vein+.00045*tend-.00042*np.minimum(wr_,1)-.00055*np.minimum(crease,1.2)+(cr-1)*.00005*(1+.6*back)*(1-.5*palm)+(cr2-1)*.00008*back+(fin-.5)*.00006
    C=C*(1-.22*vein[:,None]*np.array([1.,.55,.35])); red=np.clip(red,0,1)[:,None]; C=C*(1-red*.30*np.array([-.1,.75,.85])); cav=np.clip(np.minimum(wr_,1)*.55+np.minimum(crease,1)*.5+(1-cr)*.10+(1-cr2)*.08*back,0,.8)[:,None]; C=C*(1-cav)+np.array([.075,.036,.022])*cav
    # dust and grime of the job; nails keep a dark line where they meet the skin (photo gives the nail)
    d=ss(.50,.74,vnoise(P,26,6,5,.6)+.10*(1-cr)+.10*np.clip(wr_+crease,0,1))*(.30+.35*hand); d=np.maximum(d,ss(.8,.45,ao)*.35); C=C*(1-d[:,None])+np.array([.120,.078,.046])*d[:,None]; R=.52+.10*(mid-.5)+.16*d+.05*(1-cr)-.08*ss(.5,.7,big)*(1-d)
    # nails: smoother, paler, pinker
    for f in FN:
        j=J[f'Hand{f}3']; e_=J[f'Hand{f}4']; dd=norm(e_-j); L=np.linalg.norm(e_-j); dn=norm(-pn-dd*(-pn@dd)) if f!='Thumb' else norm(side*.75-pn*.65-dd*((side*.75-pn*.65)@dd)); e=P-j
        la=e@np.cross(dd,dn); s=e@dd; k=FN.index(f); own=np.abs(f_id-k)<.3; W_=(.0074 if f=='Thumb' else .0058 if f!='Pinky' else .0048); c0=L*.86; hl=L*.50; rr=(np.abs((s-c0)/hl)**3+np.abs(la/W_)**3)**(1/3); on=own*ss(.25,.5,N@dn); nl=on*(1-ss(.90,.98,rr)); ed=on*np.exp(-((rr-1.0)/.075)**2); lun=nl*np.exp(-((s-(c0-hl*.95))/.0022)**2); free=nl*ss(c0+hl*.62,c0+hl*.72,s)
        nc=np.array([.40,.235,.165])*(.9+.2*mid)[:,None]; nc=nc*(1-lun[:,None]*.5)+np.array([.55,.38,.31])*lun[:,None]*.5; nc=nc*(1-free[:,None]*.45)+np.array([.46,.40,.31])*free[:,None]*.45; C=C*(1-nl[:,None])+nc*nl[:,None]; C=C*(1-.6*ed[:,None])+np.array([.09,.045,.03])*.6*ed[:,None]; h=h*(1-nl)+nl*.00022-ed*.00022; R=R*(1-nl)+.36*nl
    return C,h,np.clip(R,.3,.95),np.zeros(len(P))
def cloth(P,col,wear,seed,dust=(.40,.31,.20),dk=.5):
    big=vnoise(P,9,seed,4); mid=vnoise(P,55,seed+1,4); fin=vnoise(P,700,seed+2,2); C=np.array(col)*(.70+.45*big)[:,None]*(.86+.28*mid)[:,None]*(.88+.24*fin)[:,None]; st=ss(.56,.72,vnoise(P,18,seed+5,4))[:,None]; C=C*(1-st*.30); return C,big,mid,fin
def p_wrap(p,P,N,uv,ex,ao):
    i,f,al=wrapco(P); C,big,mid,fin=cloth(P,(.40,.325,.225),.3,50); tone=np.array([.86,1.06,.94,1.0,.80,1.1])[(i.astype(int))%6]; C*=tone[:,None]; a,b,c=hdl(P)
    fray=(vnoise(P,900,57,2)-.5)*.10+(vnoise(P,130,58,2)-.5)*.10; q=np.clip(f+fray,0,1); e=np.exp(-(q/.05)**2)+np.exp(-((1-q)/.05)**2); h=.0011*ss(.0,.10,q)*(1-.35*q)+.00035*(vnoise(P,240,59,3)-.5)+.00022*np.sin(f*40)*ss(.2,.8,mid); th=np.sin(P@norm(hf+side*.4)*2*np.pi/.0011)*np.sin(P@norm(side-hf*.4)*2*np.pi/.0011); h+=th*.00007
    C=C*(1-.55*np.exp(-(q/.06)**2))[:,None]; g=ss(.46,.70,vnoise(P,30,60,5,.6)+.12*ss(0,.5,N@pn))*.7; C=C*(1-g[:,None])+np.array([.13,.085,.05])*g[:,None]; C*=(1+.10*th)[:,None]; bl=ss(.62,.70,vnoise(P,38,66,3))[:,None]*.35; C=C*(1-bl)+np.array([.09,.05,.035])*bl; return C,h,np.full(len(P),.93),np.zeros(len(P))
def p_sleeve(p,P,N,uv,ex,ao):
    t=ex[:,0]; C,big,mid,fin=cloth(P,(.235,.185,.120),.3,70); roll=ss(.185,.176,t); edge=np.zeros(len(P))
    for z in(.1425,.1642,.1805): edge=np.maximum(edge,np.exp(-((t-z)/.0014)**2))
    for z in(.1265,.1295): x=np.abs(t-z); C*=(1-.25*np.exp(-(x/.0007)**2))[:,None]
    crum=1-2*np.abs(vnoise(P,46,75,3)-.5)*2; crum=ss(.55,1.,crum); h=crum*.0013+.0005*(vnoise(P,170,76,3)-.5)-edge*.0009; fade=np.clip(crum*.40+.25*ss(.4,.8,mid),0,1)[:,None]; C=C*(1-fade*.45)+np.array([.42,.345,.235])*fade*.45; C*=(1-.5*edge)[:,None]; C*=(.62+.38*ss(.35,.95,ao))[:,None]
    d=ss(.52,.75,vnoise(P,15,78,5,.6))[:,None]*.45; C=C*(1-d)+np.array([.16,.115,.07])*d; sw=ss(.60,.72,vnoise(P,8,79,3))[:,None]*.35; C*=1-sw; return C,h,np.full(len(P),.92),np.zeros(len(P))
def p_uniform(p,P,N,uv,ex,ao):
    t=ex[:,0]; th=ex[:,1]; C,big,mid,fin=cloth(P,(.052,.068,.098),.3,90); cuff=ss(.0775,.0745,t); st=np.zeros(len(P)); 
    for z in(.0495,.0715,.0735): x=np.abs(t-z); st=np.maximum(st,np.exp(-(x/.0005)**2)*(np.sin(th*230)>-.2))
    crum=1-2*np.abs(vnoise(P,40,95,3)-.5)*2; crum=ss(.55,1.,crum); rs=np.sin(P@norm(np.cross(fax,pn))*2*np.pi/.0052)*.0; edge=np.exp(-((t-.0768)/.0012)**2); h=crum*.0013*(1-.6*cuff)+.0004*(vnoise(P,170,96,3)-.5)-edge*.0010-st*.0002
    fade=np.clip(crum*.5+.3*ss(.4,.8,mid),0,1)[:,None]; C=C*(1-fade*.45)+np.array([.115,.135,.170])*fade*.45; C*=(1-.5*edge)[:,None]; C=C*(1-st[:,None]*.6)+np.array([.10,.115,.14])*st[:,None]*.6; d=ss(.50,.76,vnoise(P,13,98,5,.6))[:,None]*.30; C=C*(1-d)+np.array([.23,.175,.115])*d; C*=(.62+.38*ss(.35,.95,ao))[:,None]
    # one dark button on the cuff
    R=np.full(len(P),.90); return C,h,R,np.zeros(len(P))
def p_glove(p,P,N,uv,ex,ao):
    a,b,c=hdl(P); t=(P-wr)@fax; g=ex[:,1]; f_id=ex[:,0]; n=len(P); big=vnoise(P,12,100,4); mid=vnoise(P,60,101,4); fin=vnoise(P,500,102,3)
    # which cloth: stretch weave on the back, synthetic suede in the palm and round the fingertips, rubber on the knuckles
    q=N@pn; sz=np.zeros(n); tipw=np.zeros(n); seam=np.full(n,1.); rib=np.zeros(n)
    for f in FN:
        k=FN.index(f); own=np.abs(f_id-k)<.3; j3=J[f'Hand{f}3']; j2=J[f'Hand{f}2']; dd=norm(J[f'Hand{f}4']-j3); s=(P-j3)@dd; dn=norm(-pn-dd*(-pn@dd)) if f!='Thumb' else norm(side*.75-pn*.65-dd*((side*.75-pn*.65)@dd)); qq=-(N@dn); L=np.linalg.norm(J[f'Hand{f}4']-j3); tip=own*ss(L*.52-.0006,L*.52+.0006,s); tipw=np.maximum(tipw,tip); sz=np.where(own,qq,sz); seam=np.where(own,np.minimum(seam,np.abs(s-L*.52)/.001),seam)
        d2=norm(J[f'Hand{f}3']-j2); x=(P-j2)@d2; rib=np.maximum(rib,own*(np.abs(x)<.0065)*ss(.3,.6,N@norm(dn))*(k>0))
    of=(f_id>-.5); wf=ss(.45,.95,ex[:,2]); q2=q*(1-wf)+np.where(of,sz,q)*wf; pal=ss(-.02,.02,q2-.05); pal=np.maximum(pal,tipw)*ss(-.012,-.008,t); g_=ss(.10,.22,g); strap=ss(-.0405,-.0395,t)*ss(-.0095,-.0105,t)
    sw=np.sin(P@norm(hf+side)*2*np.pi/.0016)*np.sin(P@norm(hf-side)*2*np.pi/.0016); weave=np.array([.034,.039,.047])*(.75+.5*big)[:,None]*(1+.22*sw)[:,None]; sue=np.array([.040,.040,.040])*(.65+.7*mid)[:,None]*(.85+.3*fin)[:,None]; rub=np.array([.016,.017,.019])*(.8+.4*mid)[:,None]; web=np.array([.028,.031,.036])*(.9+.2*np.sin(t*2*np.pi/.0014))[:,None]
    C=weave*(1-pal[:,None])+sue*pal[:,None]; cr=np.minimum(crackle(P,8,.0011)/.35,1); h=(1-pal)*sw*.00009+pal*((cr-1)*.00010+(fin-.5)*.00012); R=.86*(1-pal)+.80*pal
    # seam where back meets palm, with a row of stitches beside it
    ed=np.abs(q2-.05); gu=np.exp(-(ed/.055)**2)*(1-tipw)*ss(-.008,-.004,t); h-=gu*.00055; sl=np.exp(-((q2-.20)/.035)**2)*(1-tipw)*(np.sin((a+b*.4)*2*np.pi/.0026)>-.25)*ss(-.006,-.002,t); C=C*(1-.45*gu[:,None]); C=C*(1-sl[:,None]*.55)+np.array([.13,.13,.125])*sl[:,None]*.55; h+=sl*.00022; ts=np.exp(-seam**2)*of; h-=ts*.0004; C*=(1-.4*ts)[:,None]
    # flex grooves over the finger joints
    x=np.zeros(n); gro=rib*(1-g_)*(1-pal)
    for f in FN[1:]: k=FN.index(f); own=np.abs(f_id-k)<.3; j2=J[f'Hand{f}2']; d2=norm(J[f'Hand{f}3']-j2+norm(j2-J[f'Hand{f}1'])*.02); x=np.where(own,(P-j2)@d2,x)
    h-=gro*(.5+.5*np.cos(x*2*np.pi/.0032))*.0007; C*=(1-.35*gro*(.5+.5*np.cos(x*2*np.pi/.0032)))[:,None]
    # rubber guard with raised ribs
    C=C*(1-g_[:,None])+rub*g_[:,None]; ri=np.cos((a+.018*(b/.03)**2)*2*np.pi/.0062); h=h*(1-g_)+g_*(.0007*ss(-.2,.4,ri)*ss(.5,.8,g)+(fin-.5)*.00004); R=R*(1-g_)+(.50+.15*mid)*g_; ge=np.exp(-((g-.16)/.05)**2); C*=(1-.4*ge)[:,None]; h-=ge*.0004
    # strap: webbing, a hook-and-loop tab with a stitched end
    C=C*(1-strap[:,None])+web*strap[:,None]; an=np.arctan2(b,-(c)); tab=strap*ss(.35,.40,an)*ss(1.75,1.70,an); lab=np.array([.045,.050,.058])*(.8+.4*fin)[:,None]; C=C*(1-tab[:,None])+lab*tab[:,None]; h=h*(1-strap)+strap*(.00016*np.sin(t*2*np.pi/.0014)); h+=tab*.0008; te=np.exp(-((an-.375)/.03)**2)*strap; C*=(1-.5*te)[:,None]; bx=tab*np.maximum(np.exp(-((an-.52)/.018)**2),np.exp(-((an-1.58)/.018)**2)); C=C*(1-bx[:,None]*.5)+np.array([.12,.12,.12])*bx[:,None]*.5; R=np.where(strap>.5,.88,R)
    for z in(-.0400,-.0100): eg=np.exp(-((t-z)/.0009)**2); C*=(1-.5*eg)[:,None]; h-=eg*.0006
    # dust in the weave and on the palm, rubbed edges
    d=ss(.48,.74,vnoise(P,24,110,5,.6)+.10*pal)*(.12+.10*pal)*(1-.5*g_); C=C*(1-d[:,None])+np.array([.215,.165,.108])*d[:,None]; R=np.clip(R+.10*d,0,1); C*=(.55+.45*ss(.3,.9,ao))[:,None]; return C,h,R,np.zeros(n)
def p_strap(p,P,N,uv,ex,ao):
    f=vnoise(P,600,120,2); m=vnoise(P,60,121,3); c0=wr-fax*.040; o=(P-c0)@-fax; w=np.sin(o*2*np.pi/.0012); C=np.array([.085,.080,.050])*(.75+.5*m)[:,None]*(1+.15*w)[:,None]*(.85+.3*f)[:,None]; e=np.exp(-((np.abs(o)-.0078)/.0005)**2); C*=(1-.3*e)[:,None]; return C,w*.00010-e*.0002,np.full(len(P),.9),np.zeros(len(P))
def p_case(p,P,N,uv,ex,ao):
    T,v,u=p.ax; e=P-p.top; r=np.hypot(e@T,e@v); z=e@u; an=np.arctan2(e@v,-(e@T)); n=len(P); m=vnoise(P,220,130,3); C=np.array([.30,.29,.27])*(.7+.6*m)[:,None]; R=.38+.2*m; M=np.ones(n); h=(m-.5)*.00005; face=(r<.0157)&(z>.0060)
    dial=np.tile(np.array([.010,.011,.012]),(n,1)); mk=np.zeros(n); q=(an/(2*np.pi)*12)%1; q=np.minimum(q,1-q)/12*2*np.pi*r; mk=np.maximum(mk,(q<.00050)*(r>.0118)*(r<.0142)); q=(an/(2*np.pi)*60)%1; q=np.minimum(q,1-q)/60*2*np.pi*r; mk=np.maximum(mk,.6*(q<.00020)*(r>.0133)*(r<.0144))
    for ang,L,w in((4.05,.0078,.00065),(.62,.0115,.00045),(2.9,.0120,.00015)): dx=r*np.cos(an-ang); dy=np.abs(r*np.sin(an-ang)); mk=np.maximum(mk,(dy<w)*(dx>-.0015)*(dx<L))
    C=np.where(face[:,None],dial*(1-mk[:,None])+np.array([.55,.56,.42])*mk[:,None],C); R=np.where(face,.12,R); M=np.where(face,0,M); g=(r>.0160)&(r<.0182)&(z>.0070); C=np.where(g[:,None],np.array([.05,.05,.052])*(.8+.5*m)[:,None],C); return C,h,R,M
def p_lugs(p,P,N,uv,ex,ao): n=len(P); return np.tile(np.array([.27,.26,.245]),(n,1)),np.zeros(n),np.full(n,.42),np.ones(n)
PAINT=dict(skin=p_skin,wrap=p_wrap,sleeve=p_sleeve,uniform=p_uniform,glove=p_glove,strap=p_strap,case=p_case,lugs=p_lugs); DET=dict(skin=(0,1),wrap=(1,0),sleeve=(1,0),uniform=(1,0),glove=(.0,0),strap=(.6,0),case=(0,0),lugs=(0,0))
def dilate(a,m): d,i=nd.distance_transform_edt(~m,return_indices=True); r=a[i[0],i[1]].copy(); r[d>24]=np.median(a[m],0); return r
meta={'joints':{n:J[k].round(5).tolist() for n,k in [('Arm','Arm'),('Fore','ForeArm'),('Hand','Hand')]+[(f'{f}{i}',f'Hand{f}{i}') for f in FN for i in(1,2,3,4)]},'f':hf.round(5).tolist(),'n':pn.round(5).tolist(),'s':side.round(5).tolist(),'bones':BN,'looks':{}}; blob=bytearray()
def put(a,ty):
    a=np.ascontiguousarray(np.asarray(a,ty)); 
    while len(blob)%4: blob.append(0)
    o=len(blob); blob.extend(a.tobytes()); return [o,a.size]
for look in WHICH if len(WHICH)>1 or True else []:
    t0=time.time(); parts=dict(jackal=jackal,warden=warden)[look]()
    for p in parts:
        fw=np.stack([p.w[:,5+k*3:8+k*3].sum(1) for k in range(5)],1); p.ex=np.stack([np.where(fw.max(1)>.5,fw.argmax(1),-1).astype(float),np.zeros(len(p.P)),fw.sum(1)],1)
        if hasattr(p,'ts'): p.ex=np.stack([p.ts,p.gu,p.ts*0],1)
        if hasattr(p,'guard'): p.ex[:,1]=p.guard
    occl(parts); pack(parts,.0035); A,cov=raster(parts,SZ); print(look,'raster %.0fs'%(time.time()-t0),'fill %.2f'%cov.mean(),{p.name:len(p.T) for p in parts},flush=True)
    C,h,R,M,AO=paint(parts,A,cov); print('paint %.0fs'%(time.time()-t0),flush=True)
    H=np.zeros((SZ,SZ)); H[cov]=h; H=dilate(H[...,None],cov)[...,0]; PP=dilate(A['P'],cov); du=np.linalg.norm((np.roll(PP,-1,1)-np.roll(PP,1,1)),axis=2)/2; dv=np.linalg.norm((np.roll(PP,-1,0)-np.roll(PP,1,0)),axis=2)/2; med=np.median(du[nd.binary_erosion(cov,iterations=3)]); du=np.clip(du,med*.4,med*4); dv=np.clip(dv,med*.4,med*4); idm=A['id'][...,0].copy(); idm[~cov]=-1
    H=nd.gaussian_filter(H,.6); gx=(np.roll(H,-1,1)-np.roll(H,1,1))/2/du; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/2/dv; er=nd.binary_erosion(cov,iterations=2); gx[~er]=0; gy[~er]=0; Nn=norm(np.stack([-gx,-gy,np.ones_like(gx)],-1)); Nn[~er]=[0,0,1]; Nn=dilate(Nn.astype(np.float32),cov)
    def full(v): a=np.zeros((SZ,SZ,v.shape[1]),np.float32); a[cov]=v; return dilate(a,cov)
    def save(n,a,q,sz=None):
        im=Image.fromarray(np.clip(a*255,0,255).round().astype(np.uint8)); im=im.resize((sz,sz),Image.LANCZOS) if sz and sz!=im.width else im; f=OUT+n+'.webp'; im.save(f,quality=q,method=6); print(n,im.size,os.path.getsize(f)//1024,'KB')
    save(f'{look}_col',full(srgb(C)),86); save(f'{look}_nor',Nn*.5+.5,80); save(f'{look}_orm',full(np.stack([AO,R,M],1)),80,SZ//2); print('mm/texel',med*1000)
    # vertices split at seams
    L=dict(parts=[]); VV={k:[] for k in('p','n','uv','ji','jw','d')}; base=0
    for p in parts:
        key={};order=[];rm=np.empty(len(p.lv),int)
        for i,(v,u) in enumerate(zip(p.lv,np.round(p.uv,5))):
            k=(int(v),float(u[0]),float(u[1])); 
            if k not in key: key[k]=len(order); order.append(i)
            rm[i]=key[k]
        o=np.array(order); v=p.lv[o]; VV['p'].append(p.P[v]); VV['n'].append(p.N[v]); VV['uv'].append(p.uv[o]); w=p.w[v]; ji=np.argsort(-w,1)[:,:4]; jw=np.take_along_axis(w,ji,1); jw/=jw.sum(1,keepdims=True); q=np.round(jw*255).astype(int); q[:,0]+=255-q.sum(1); VV['ji'].append(ji); VV['jw'].append(q); VV['d'].append(np.tile(np.array(DET[p.kind])*255,(len(v),1))); T=rm[p.T]+base; base+=len(v); L['parts'].append([p.name,p.side,*put(T.ravel(),'<u2')])
    Vp=np.vstack(VV['p']); lo=Vp.min(0); sc=(Vp.max(0)-lo).max(); L.update(count=base,lo=lo.round(6).tolist(),scale=float(sc),p=put((Vp-lo)/sc*65535+.5,'<u2'),n=put(np.vstack(VV['n'])*127,'i1'),uv=put(np.vstack(VV['uv'])*65535,'<u2'),ji=put(np.vstack(VV['ji']),'u1'),jw=put(np.vstack(VV['jw']),'u1'),d=put(np.vstack(VV['d']),'u1')); meta['looks'][look]=L; print(look,'verts',base,'tris',sum(len(p.T) for p in parts),'%.0fs'%(time.time()-t0),flush=True)
if len(WHICH)==2:
    j=json.dumps(meta,separators=(',',':')).encode(); j+=b' '*(-len(j)%4); import base64; open(OUT+'arms.bin.json','w').write(json.dumps(dict(base64=base64.b64encode(struct.pack('<I',len(j))+j+bytes(blob)).decode()))); print('arms.bin',(len(j)+len(blob))//1024,'KB')
