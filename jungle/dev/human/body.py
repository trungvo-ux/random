# Stage 1: MakeHuman body + shirt/trousers from ara3d, re-cut and dressed for the field. Output: work/body.blend with one object per material zone.
import sys; sys.path.insert(0,'/home/user/random/jungle/dev/human')
from lib import *
bpy.ops.wm.read_factory_settings(use_empty=True); rs=np.random.RandomState(2)
m,arm=imp('dressed'); D=split(m); m2,a2=imp('bare'); B=split(m2); arm.name='Armature'
for n,o in B.items():
    c=cos(o); c[:,2]+=.003; setcos(o,c); o.parent=arm; [setattr(x,'object',arm) for x in o.modifiers if x.type=='ARMATURE']
bpy.data.objects.remove(a2)
skinD=D['Skin']; skin=B['Skin']; fit=D['Outfit']
for n in ('Hair',): bpy.data.objects.remove(B[n])
hair=D['Hair']; 
BJ={b.name:(np.array(b.head_local),np.array(b.tail_local)) for b in arm.data.bones}
def weights_from(src,o,only_=None,smooth_=0):
    """nearest-surface weight transfer"""
    if o.parent!=arm: o.parent=arm; 
    if not any(x.type=='ARMATURE' for x in o.modifiers): o.modifiers.new('Armature','ARMATURE').object=arm
    o.vertex_groups.clear(); sv=src.vertex_groups; sc_=cos(src); b=bvh(src); polys=src.data.polygons; vw=[{g.group:g.weight for g in v.groups} for v in src.data.vertices]
    gs={}
    for i,p in enumerate(cos(o)):
        h=b.find_nearest(Vector(p)); f=polys[h[2]]; q=np.array(h[0]); vs=list(f.vertices); d=np.array([np.linalg.norm(sc_[v]-q)+1e-5 for v in vs]); w=1/d**2; w/=w.sum(); acc={}
        for v,ww in zip(vs,w):
            for g,gw in vw[v].items(): acc[g]=acc.get(g,0)+gw*ww
        best=sorted(acc.items(),key=lambda x:-x[1])[:4]; s=sum(x[1] for x in best)
        for g,ww in best: gs.setdefault(sv[g].name,[]).append((i,ww/s))
    for n,L in gs.items():
        vg=o.vertex_groups.new(name=n); [vg.add([i],w,'REPLACE') for i,w in L]
def rigid(o,bone):
    o.parent=arm
    if not any(x.type=='ARMATURE' for x in o.modifiers): o.modifiers.new('Armature','ARMATURE').object=arm
    o.vertex_groups.clear(); o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))),1,'REPLACE')
# ---------- arms: sleeve cut below the elbow, rolled cuff
CUTS={}
for s,S in ((1,'Left'),(-1,'Right')):
    el,wr=BJ[S+'ForeArm'][0],BJ[S+'Hand'][0]; ax=(wr-el); L=np.linalg.norm(ax); ax/=L; p=el+ax*.085; CUTS[S]=(p,ax,el,wr)
    # only the sleeve: planes are infinite, so work on faces near the arm
    bm=bmesh.new(); bm.from_mesh(fit.data); near=[f for f in bm.faces if f.calc_center_median().x*s>.30]; geom=list({v for f in near for v in f.verts})+list({e for f in near for e in f.edges})+near
    bmesh.ops.bisect_plane(bm,geom=geom,dist=1e-5,plane_co=p,plane_no=ax); kill=[f for f in bm.faces if f.calc_center_median().x*s>.30 and (np.array(f.calc_center_median())-p)@ax>0]; bmesh.ops.delete(bm,geom=kill,context='FACES'); bm.to_mesh(fit.data); bm.free()
fb=bvh(fit); skb=bvh(skin); cuffs=[]
for S,(p,ax,el,wr) in CUTS.items():
    s=1 if S=='Left' else -1; u=np.cross(ax,[0,1,0]); u/=np.linalg.norm(u); v=np.cross(ax,u); nu=56; ang=np.linspace(0,2*np.pi,nu,endpoint=False)
    def rad(b,o_,d,far=.12):
        h=b.ray_cast(Vector(o_+d*far),Vector(-d),far); return np.dot(np.array(h[0])-o_,d) if h[0] else None
    c0=p-ax*.004; R=np.array([rad(fb,c0,u*math.cos(a)+v*math.sin(a)) or .05 for a in ang]); Rs=np.array([rad(skb,c0,u*math.cos(a)+v*math.sin(a)) or .045 for a in ang]); R=np.maximum(R,Rs+.004)
    for _ in range(4): R=(np.roll(R,1)+2*R+np.roll(R,-1))/4
    # profile along the arm (t metres past the cut) and thickness: three soft folds of cloth, inner edge returning up the arm
    prof=[(-.030,.001),(-.028,.0055),(-.020,.0068),(-.0105,.0062),(-.0095,.0050),(-.008,.0082),(.002,.0092),(.0115,.0086),(.0125,.0070),(.014,.0095),(.022,.0098),(.029,.0085),(.0315,.0055),(.030,.0025),(.020,.0010),(.0,.0005)]
    V=[]; n1=noise3(np.stack([np.cos(ang)*2,np.sin(ang)*2,ang*0+s*3],1),5,1,3); n2=noise3(np.stack([np.cos(ang)*4,np.sin(ang)*4,ang*0+s*9],1),7,1,3)
    for i,a in enumerate(ang):
        d=u*math.cos(a)+v*math.sin(a)
        for k,(t,r) in enumerate(prof): V.append(p+ax*(t*1.0-.004+n1[i]*.006*(1 if k>4 else .5)+n2[i]*.003*(k>8))+d*(R[i]*(1-.0*t)+r*(1+.35*n2[i])+.002*n1[i]))
    c=mesh('cuff',V,grid_faces(nu,len(prof),True,False)); recalc(c); cuffs.append(c)
cuff=join('Cuffs',cuffs); weights_from(fit,cuff)
# ---------- legs: trousers tucked into calf boots
TOP=.300 # boot top along the shin (z)
def legR(b,c0,d): h=b.ray_cast(Vector(c0+d*.2),Vector(-d),.2); return np.dot(np.array(h[0])-c0,d) if h[0] else None
bm=bmesh.new(); bm.from_mesh(fit.data); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().z<.262 and abs(f.calc_center_median().x)<.35],context='FACES'); bm.to_mesh(fit.data); bm.free()
_bm=bmesh.new(); _bm.from_mesh(fit.data); bmesh.ops.subdivide_edges(_bm,edges=[e for e in _bm.edges if all(v.co.z<.47 for v in e.verts)],cuts=1,use_grid_fill=True,smooth=.0); bmesh.ops.triangulate(_bm,faces=[f for f in _bm.faces if len(f.verts)>4]); _bm.to_mesh(fit.data); _bm.free()
c=cos(fit); trous=c[:,2]<1.0; boots=[]
shoe=D['Shoes']; bare=skin
def drop_loose(o,bad):
    bm=bmesh.new(); bm.from_mesh(o.data); seen=set(); kill=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v]; seen.add(v); comp=[]
        while st:
            q=st.pop(); comp.append(q)
            for e in q.link_edges:
                w=e.other_vert(q)
                if w not in seen: seen.add(w); st.append(w)
        if bad(np.array([x.co for x in comp])): kill+=comp
    bmesh.ops.delete(bm,geom=kill,context='VERTS'); bm.to_mesh(o.data); bm.free()
drop_loose(shoe,lambda c:c[:,2].max()>.2) # the sock
for S in('Left','Right'):
    s=1 if S=='Left' else -1; k,a=BJ[S+'Leg']; ax=(a-k)/np.linalg.norm(a-k); ctr=lambda z:k+(a-k)*((z-k[2])/(a[2]-k[2])); idx=np.where((c[:,0]*s>0)&(c[:,2]<.52)&(abs(c[:,0])<.35))[0]
    z=c[idx,2]; C=np.array([ctr(q) for q in z]); d=c[idx]-C; r=np.linalg.norm(d[:,:2],axis=1); dd=d[:,:2]/r[:,None]; th=np.arctan2(dd[:,1],dd[:,0])
    # bag out just above the boot, then dive inside it
    n=noise3(np.stack([np.cos(th)*2.2,np.sin(th)*2.2,z*14],1),3+s,1,3); bl=.019*np.exp(-((z-.350)/.044)**2)*(1+.8*n)+.004*np.sin((z*150+3*np.sin(th*2+s)))*np.exp(-((z-.36)/.05)**2); inn=1-smooth(TOP-.015,TOP+.02,z)
    shaftr=.052; r2=(r+bl)*(1-inn)+np.minimum(r,shaftr)*inn; c[idx,:2]=C[:,:2]+dd*r2[:,None]; c[idx,2]-=.012*np.exp(-((z-.35)/.035)**2)*(1-inn)
setcos(fit,c)
sb=bvh(shoe); bb=bvh(skin); fitb=bvh(fit); lace=[]; shafts=[]; tongue=[]
for S in('Left','Right'):
    s=1 if S=='Left' else -1; k,a=BJ[S+'Leg']; ctr=lambda z:k+(a-k)*((z-k[2])/(a[2]-k[2])); nu,zs=64,np.r_[np.linspace(.074,.29,28),.298,.302,.303,.300,.292]; ang=np.linspace(0,2*np.pi,nu,endpoint=False); V=[]
    RR=np.zeros((len(zs),nu))
    for j,z in enumerate(zs):
        o=ctr(z); o=o+np.array([0,-.006,0])*(z<.14)
        for i,q in enumerate(ang): d=np.array([math.cos(q),math.sin(q),0]); r=legR(bb,o,d) or .05; RR[j,i]=min(r,.085)
    for _ in range(3): RR=(np.roll(RR,1,1)+2*RR+np.roll(RR,-1,1))/4
    RR[1:-1]=(RR[:-2]+2*RR[1:-1]+RR[2:])/4
    SH_=np.zeros((len(zs),nu))
    for j,z in enumerate(zs):
        o=ctr(z)+np.array([0,-.006,0])*(z<.14)
        for i,q in enumerate(ang): d=np.array([math.cos(q),math.sin(q),0]); h=legR(sb,o,d) if z<.112 else None; SH_[j,i]=min(h if h else RR[j,i]+.006,.098)
    for _ in range(3): SH_=(np.roll(SH_,1,1)+2*SH_+np.roll(SH_,-1,1))/4
    for _ in range(2): SH_[1:-1]=(SH_[:-2]+2*SH_[1:-1]+SH_[2:])/4
    for j,z in enumerate(zs):
        o=ctr(z)+np.array([0,-.006,0])*(z<.14)
        for i,q in enumerate(ang):
            d=np.array([math.cos(q),math.sin(q),0]); off=.0075+.006*smooth(.2,.30,z); 
            crease=.0035*math.exp(-((z-.135)/.03)**2)*math.sin(z*330+2.0*math.cos(q))*(.6+.4*math.sin(q)); roll=.004*math.exp(-((z-.292)/.010)**2)
            if j>=len(zs)-3: off-= [.002,.006,.009][j-len(zs)+3]
            if z<.128: # the quarters lap over the shoe like the upper of a real boot
                h=SH_[j,i]; f=1-smooth(.098,.128,z); R=(RR[j,i]+off)*(1-f)+(h+.0062)*f; crease*=.3
            else: R=RR[j,i]+off
            V.append(o+d*(R+crease+roll))
    V=np.array(V).reshape(len(zs),nu,3); sh=mesh('shaft',V.transpose(1,0,2).reshape(-1,3),grid_faces(nu,len(zs),True,False)); recalc(sh); shafts.append(sh); shb=bvh(sh,shoe)
    # facing strips, laces and a pull loop. Front is -Y
    def front(x,z,lift): 
        o=ctr(z); h=shb.ray_cast(Vector((o[0]+x,o[1]-.3,z)),Vector((0,1,0))); return np.array(h[0])+np.array([0,-lift,0]) if h[0] else o+np.array([x,-.07,0])
    zz=np.linspace(.118,.285,8)
    for e in(-1,1): P=[front(e*(.0215),z,.0005) for z in np.linspace(.112,.297,20)]; lace.append(('face',ribbon('facing',smoothp(P,3),[[e*.35,-1,0]]*20,.018,.0035)))
    for r_,z in enumerate(zz):
        for e in(-1,1):
            p=front(e*.0215,z,.004); P=[p+np.array([math.cos(t)*.0035,-.0005,math.sin(t)*.0035]) for t in np.linspace(0,2*np.pi,10,endpoint=False)]; lace.append(('eye',tube('eye',P,.0011,5,None,(0,-1,0),True)))
            if r_<7:
                P=[front(e*.0215*(1-2*t),z+(zz[1]-zz[0])*t,.0035+.0045*math.sin(math.pi*t)+(.0022 if e>0 else 0)*math.sin(math.pi*t)) for t in np.linspace(0,1,7)]; lace.append(('lace',tube('lace',P,.0017,5,None,(0,-1,0))))
    for e in(-1,1): # bow
        q=front(e*.004,.288,.009); P=[q+np.array([e*(.028*math.sin(t)),-.004*math.sin(t),-.020*(1-math.cos(t))*.9]) for t in np.linspace(0,2.5,10)]; lace.append(('lace',tube('lace',P,.0017,5,None,(0,-1,0)))); P=[q+np.array([e*(.004+.012*t),-.003,-.055*t]) for t in np.linspace(0,1,6)]; lace.append(('lace',tube('lace',P,.0017,5,None,(0,-1,0))))
    P=[ctr(.30)+np.array([0,.075+.004+.007*math.sin(t),.012-.030*(1-t/math.pi)+ .0*t]) for t in np.linspace(0,math.pi,9)]
shaft=join('BootShaft',shafts); laces=join('Laces',[o for n,o in lace if n!='face' and n!='eye']); eyelets=join('Eyelets',[o for n,o in lace if n=='eye']); facing=join('Facing',[o for n,o in lace if n=='face'])
bodyref=skin.copy(); bodyref.data=skin.data.copy(); bodyref.name='bodyref'; bpy.context.scene.collection.objects.link(bodyref)
for o in(shaft,laces,eyelets,facing): weights_from(bodyref,o)
# the crotch follows both thighs evenly, or it hangs in a point when he squats
_g={n:fit.vertex_groups[n] for n in('Hips','LeftUpLeg','RightUpLeg')}
for i,q in enumerate(cos(fit)):
    k=math.exp(-(q[0]/.034)**2)*(1-smooth(.915,.96,q[2]))*(q[2]>.7)
    if k>.03:
        v=fit.data.vertices[i]; W0={fit.vertex_groups[g.group].name:g.weight for g in v.groups}; T0={'Hips':.42,'LeftUpLeg':.29,'RightUpLeg':.29}
        for n in set(W0)|set(T0): fit.vertex_groups[n].add([i],W0.get(n,0)*(1-k)+T0.get(n,0)*k,'REPLACE')
# ---------- cargo and chest pockets: patches lifted off the garment
fitb=bvh(fit)
def patch(name,c0,nrm,up,w,h,t,nu,nv,flap_h=0,b=fitb,puff=.5,seed=0,rnd=.012,cyl=None):
    nrm=np.array(nrm,float); nrm/=np.linalg.norm(nrm); up=np.array(up,float); up-=nrm*(up@nrm); up/=np.linalg.norm(up); sd=np.cross(up,nrm); c0=np.array(c0,float); 
    # planar, or wrapped round an axis (cyl = radius) for the thigh
    def base_(i,j):
        a_=(i/(nu-1)-.5)*w; y_=up*((j/(nv-1)-.5)*h)
        if cyl: t_=a_/cyl; n_=nrm*math.cos(t_)+sd*math.sin(t_); return c0-nrm*cyl+y_,n_
        return c0+sd*a_+y_,nrm
    Q=[[base_(i,j) for j in range(nv)] for i in range(nu)]; g=np.zeros((nu,nv))
    for i in range(nu):
        for j in range(nv): q,n_=Q[i][j]; H=b.ray_cast(Vector(q+n_*.25),Vector(-n_),.4); g[i,j]=(np.array(H[0])-q)@n_ if H[0] else np.nan
    med=np.nanmedian(g); g=np.where(np.isnan(g),med,g); base=g.copy()
    for _ in range(12): g[1:-1,1:-1]=np.maximum(g[1:-1,1:-1],(g[:-2,1:-1]+g[2:,1:-1]+g[1:-1,:-2]+g[1:-1,2:])/4)
    V=[]; Nn=[]
    for i in range(nu):
        for j in range(nv):
            a=abs(i/(nu-1)*2-1); e=abs(j/(nv-1)*2-1); edge=min(1,min((1-a)*w/2,(1-e)*h/2)/.006); body=(1-a**4)*(1-e**4); q,n_=Q[i][j]; Nn.append(n_)
            V.append(q+n_*((g[i,j]+t*(1-puff+puff*body)*edge) if edge>0 else base[i,j]-.002))
    V=np.array(V); inner=np.array([min(i,nu-1-i,j,nv-1-j)>1 for i in range(nu) for j in range(nv)]); V[inner]+=np.array(Nn)[inner]*(noise3(V[inner],40+seed,22,3)*t*.35)[:,None]
    o=mesh(name,V,grid_faces(nu,nv),[(i/(nu-1),j/(nv-1)) for i in range(nu) for j in range(nv)]); recalc(o); 
    # face outwards
    n0=np.mean([p.normal for p in o.data.polygons],0)
    if n0@nrm<0: o.data.flip_normals()
    return o
PK=[]
for s in(-1,1):
    hipx,knx=s*.114,s*.153
    PK.append(patch('cargo',(s*.225,.012,.70),(s,.22,.0),(-s*.05,0,1),.150,.175,.015,18,18,cyl=.088,seed=s)); b2=bvh(fit,PK[-1]); PK.append(patch('cargoflap',(s*.222,.012,.775),(s,.22,.0),(-s*.05,0,1),.157,.060,.004,18,8,b=b2,puff=.2,cyl=.088,seed=3*s))
    PK.append(patch('chest',(s*.088,-.15,1.335),(s*.28,-1,.12),(0,0,1),.112,.125,.006,14,14,seed=5*s)); b2=bvh(fit,PK[-1]); PK.append(patch('chestflap',(s*.088,-.15,1.385),(s*.28,-1,.12),(0,0,1),.117,.045,.004,14,7,b=b2,puff=.2,seed=7*s))
pk=join('PocketsC',PK); weights_from(fit,pk)
# ---------- belt with buckle
zb=1.032; ang=np.linspace(0,2*np.pi,72,endpoint=False); fb=bvh(fit); R=[]
for a in ang: d=np.array([math.cos(a),math.sin(a),0]); r=[]; [r.append(np.dot(np.array(h[0])-np.array([0,-.01,zb]),d)) for dz in(-.016,0,.016) for h in[fb.ray_cast(Vector(np.array([0,-.01,zb+dz])+d*.4),Vector(-d),.4)] if h[0]]; R.append(max(r))
R=np.array(R)
for _ in range(20): R=np.maximum(R,(np.roll(R,1)+np.roll(R,-1))/2)
bp=np.stack([np.cos(ang)*R,np.sin(ang)*R-.01,np.full(72,zb)-.006*np.sin(ang)*-1],1); bp=np.vstack([bp,bp[:1]]); upv=np.stack([np.cos(np.r_[ang,ang[0]]),np.sin(np.r_[ang,ang[0]]),0*np.r_[ang,0]],1)
k=54; order=np.r_[np.arange(k,73),np.arange(1,k+1)]; belt=ribbon('Belt',bp[order%72],upv[order%72],.040,.005)
p=bp[k]+np.array([0,-.004,0]); P=[]
for t in np.linspace(0,2*np.pi,28,endpoint=False): cx,cy=math.cos(t),math.sin(t); q=(abs(cx)**5+abs(cy)**5)**(-1/5); P.append(p+np.array([cx*q*.025,-.003+.004*(cx*q)**2,cy*q*.027]))
bk=tube('BeltBuckle',P,.0032,6,None,(0,-1,0),True); pr=tube('prong',[p+np.array([-.024,-.004,0]),p+np.array([0,-.0065,0]),p+np.array([.025,-.004,0])],.0024,6,None,(0,-1,0)); bk=join('BeltBuckle',[bk,pr])
for o in(belt,bk): weights_from(fit,o)
# ---------- canteen in a canvas carrier on the right hip, sheath knife on the left
V=[];nu,nv=30,20; nn=np.array([-.80,.60,0]); tt=np.array([.60,.80,0]); cc=nn*(max(np.array(h[0])@nn for z in np.linspace(.88,1.05,14) for h in[bvh(fit,belt).ray_cast(Vector(nn*.5+np.array([0,0,z])),Vector(-nn))] if h[0])+.009)+np.array([0,0,.945])
for i in range(nu):
    a=i/nu*2*np.pi
    for j in range(nv):
        f=j/(nv-1); u_=-math.cos(math.pi*f); rr=max(0,math.sin(math.pi*f))**.62 if 0<f<1 else 0; dd=math.copysign(abs(u_)**.8,u_)*.025; V.append(cc+tt*math.cos(a)*.058*rr+np.array([0,0,1])*math.sin(a)*.064*rr+nn*(dd+.017))
can=mesh('Canteen',V,grid_faces(nu,nv,True,False)); recalc(can); neck=tube('CanteenCap',[cc+nn*.017+[0,0,.060],cc+nn*.017+[0,0,.074],cc+nn*.017+[0,0,.075],cc+nn*.017+[0,0,.092],cc+nn*.017+[0,0,.094]],[.010,.010,.0145,.0145,.012],14,None,(1,0,0))
cs=ribbon('CanteenStrap',[cc+nn*(.017+.0270*math.copysign(abs(math.cos(a))**.8,math.cos(a)))+np.array([0,0,1])*(.0660*math.copysign(abs(math.sin(a))**.62,math.sin(a))) for a in np.linspace(-np.pi*.5,np.pi*1.5,40)],[nn*math.cos(a)+np.array([0,0,1])*math.sin(a) for a in np.linspace(-np.pi*.5,np.pi*1.5,40)],.022,.003)
_n=np.array([.924,.383,0]); _x=max((np.array(h[0])@_n) for z in np.linspace(.83,1.03,12) for h in[bvh(fit,belt).ray_cast(Vector(_n*.5+[0,0,z]),Vector(-_n))] if h[0]); kp=_n*(_x+.007)+[0,0,1.01]; kd=np.array([-.02,.03,-1.0]); kd/=np.linalg.norm(kd); kn=np.array([.92,.38,0]); P=[kp+kd*t for t in np.linspace(0,.165,14)]; sheath=ribbon('Sheath',P,[kn]*14,.036,.013,wfun=lambda t:1-.12*t-.75*max(0,t-.8)/.2); hd=tube('KnifeGrip',[kp-kd*t+kn*.004 for t in np.linspace(-.005,.105,10)],[.011,.0125,.0118,.0125,.0132,.0135,.013,.0128,.0145,.012],10,None,kn)
# ---------- hat: broad felt fedora, handled and rained on
hc=cos(skinD); hd_=hc[(hc[:,2]>1.735)&(hc[:,2]<1.765)]; cx,cy=0,(hd_[:,1].min()+hd_[:,1].max())/2; ra,rb=(hd_[:,1].max()-hd_[:,1].min())/2+.0085,(hd_[:,0].max()-hd_[:,0].min())/2+.0085; z0=1.752; print('head',ra,rb,cy)
nu=88; ang=np.linspace(0,2*np.pi,nu,endpoint=False); V=[]; prof=[]
def hatp(a,s): 
    """a: angle (0 = wearer's left, pi/2 = back), s: 0..1 crown top centre->base, 1..2 brim"""
    ca,sa=math.cos(a),math.sin(a); H=.112
    if s<=1:
        # crown: top disc to s=.42, then wall
        if s<.42: q=s/.42; rr=.80*q; h=H-.006*q**3; 
        else: q=(s-.42)/.58; e=math.sin(min(1,q*2.2)*math.pi/2); rr=.80+.20*(e*.55+q*.45); h=H-.006-(H-.006)*q**1.25
        x,y=ca*rb*rr,sa*ra*rr
        dent=.030*math.exp(-(x/.020)**2)*math.exp(-((y+.008)/.062)**4); h-=dent*(1 if s<.6 else max(0,1-(s-.6)/.2))
        pin=.011*math.exp(-((y+ra*.62)/.040)**2)*math.exp(-((h-.080)/.030)**2); x-=math.copysign(min(pin,abs(x)*.6),x) if s>.15 else 0
        h+=.006*(-sa)*(1-s) # higher at the front
        return x,y,h
    q=s-1; wd=.070+.006*abs(sa); r1=1; x,y=ca*(rb+wd*q),sa*(ra+wd*q); curl=.020*abs(ca)**2.2*q**2.2; droop=(-.017 if sa<0 else -.012)*abs(sa)**1.6*q**1.3
    return x,y,-.001+curl+droop-.004*q
ss=np.r_[np.linspace(.0,.42,9)[1:],np.linspace(.42,1,12)[1:],1+np.linspace(0,1,10)[1:]]
top=[]; 
for a in ang: top+=[hatp(a,s) for s in ss]
top=np.array(top); n=noise3(top,60,16,3); n2=noise3(top,61,38,2); q=np.tile(ss,nu); top[:,2]+=n*.0045*(.4+(q>1)*1.4*(q-1).clip(0)+.3); rad=top[:,:2]/np.linalg.norm(top[:,:2],axis=1)[:,None]; top[:,:2]+=rad*(n2*.0022+n*.002)[:,None]
ns=len(ss); V=list(top)+[(0,-.0,top[::ns,2].mean())]; F=grid_faces(nu,ns,True,False)+[(i*ns,((i+1)%nu)*ns,nu*ns)[::-1] for i in range(nu)]
hat=mesh('Hat',V,F); recalc(hat); only(hat); mo=hat.modifiers.new('t','SOLIDIFY'); mo.thickness=.0032; mo.offset=-1; bpy.ops.object.modifier_apply(modifier='t'); recalc(hat)
band=[]
for i in range(nu):
    for k_,(h,o_) in enumerate([(.0025,.0003),(.003,.0022),(.010,.0032),(.020,.0032),(.029,.0026),(.030,.0003)]):
        a=ang[i]; lo=[hatp(a,s) for s in np.linspace(.42,1,30)]; hs=np.array([l[2] for l in lo]); j=np.argmin(abs(hs-h)); x,y,_=lo[j]; d=np.array([x,y])/math.hypot(x,y); band.append((x+d[0]*(o_+.0012),y+d[1]*(o_+.0012),h+.0025*math.sin(a*3+1)))
band=mesh('HatBand',band,grid_faces(nu,6,True,False)); recalc(band)
tilt=math.radians(5)
for o in(hat,band): c=cos(o); y,z=c[:,1].copy(),c[:,2].copy(); c[:,1]=y*math.cos(tilt)-z*math.sin(tilt); c[:,2]=y*math.sin(tilt)*.0-y*math.sin(-tilt)*-1*-1+z*math.cos(tilt); c+=[cx,cy,z0]; setcos(o,c)
# ---------- skin: keep head, neck and chest V, forearms and hands
keepD=D['Skin']; 
cut(skin,lambda c:((c[:,2]>1.40)&(abs(c[:,0])<.12)&(c[:,1]<.03))|((c[:,2]>1.50)&(abs(c[:,0])<.11))|np.any([((c-CUTS[S][0])@CUTS[S][1]>-.05)&(c[:,0]*(1 if S=='Left' else -1)>.3) for S in CUTS],0))
# hands and forearms get one more level of subdivision: they are seen at 40 cm
arms=skin.copy(); arms.data=skin.data.copy(); bpy.context.scene.collection.objects.link(arms); arms.name='Arms'; cut(arms,lambda c:abs(c[:,0])>.3); cut(skin,lambda c:abs(c[:,0])<=.3); arms.modifiers.clear(); subdiv(arms,1); arms.modifiers.new('Armature','ARMATURE').object=arm; skin.name='Head'
mo_=B['Mouth']; vg_=mo_.data.attributes; skin=join('Head',[skin,mo_])
sk_=D['Neck scarf silk']; bpy.data.objects.remove(D['Neck scarf knot and ends']); sk_.modifiers.clear(); subdiv(sk_,1); c=cos(sk_); nr=np.array([v.normal[:] for v in sk_.data.vertices]); th=np.arctan2(c[:,1]+.03,c[:,0]); fold=np.sin(c[:,2]*300+3*np.sin(th*2)+2*np.sin(th*5)); fr=smooth(.0,-.05,c[:,1]) if False else 1-smooth(-.055,-.005,c[:,1]); c+=nr*((noise3(c,70,34,3)*.0035+.0013*fold+.0025)*fr-.004*(1-fr))[:,None]; c[:,2]+=-.006; setcos(sk_,c); sk_.modifiers.new('Armature','ARMATURE').object=arm; sk_.name='Scarf'
# ---------- hair: drop what the hat covers
c=cos(hair); hb=bvh(hat); print('hair',tris(hair),len(hair.data.vertices))
cut(hair,lambda c:c[:,2]<z0+.004+.0*c[:,1]); 
# ---------- rucksack
with bpy.data.libraries.load(W+'pack.blend') as (f,t): t.objects=['bag','lid','pockets','flaps','roll','straps','metal']
Zp=1.075; Yp=None; fb=bvh(fit)
ys=[h[0].y for x in(-.1,-.05,0,.05,.1) for z in np.linspace(1.12,1.42,8) for h in[fb.ray_cast(Vector((x,.5,z)),Vector((0,-1,0)))] if h[0]]; Yp=np.percentile(ys,80)-.006; print('pack y',Yp,max(ys)); pack=[]
lean=math.radians(3)
for o in t.objects:
    if o.name not in bpy.context.scene.collection.objects: bpy.context.scene.collection.objects.link(o)
    c=cos(o); c=np.stack([c[:,0],c[:,1]*math.cos(lean)+c[:,2]*0-.0*c[:,2],c[:,2]],1); c[:,1]-=(c[:,2]-.18)*math.tan(lean)*-0; c+=[0,Yp,Zp]; setcos(o,c); o.name='P_'+o.name; pack.append(o)
# shoulder straps: over the shoulder, down the chest, back under the arm to the pack
fb=bvh(fit,pk); SS=[]; T=[]
for s in(-1,1):
    way=[(.062,Yp+.004,1.425),(.078,.085,1.478),(.092,.035,1.512),(.100,-.02,1.515),(.104,-.065,1.485),(.108,-.105,1.43),(.116,-.13,1.36),(.130,-.12,1.29),(.150,-.075,1.225),(.160,-.01,1.17),(.150,.06,1.13),(.125,Yp+.004,1.105)]
    P=np.array(way)*[s,1,1]; 
    for _ in range(1): P=resample(P,60); P=smoothp(P,6)
    U=[]; ctrz=lambda p:np.array([p[0]*.35,-.01,min(p[2],1.40)])
    for it in range(6):
        U=[]
        for i,p in enumerate(P):
            h=fb.find_nearest(Vector(p)); q=np.array(h[0]); nn_=np.array(h[1]); o_=ctrz(q); nn_=nn_ if nn_@(q-o_)>0 else -nn_; U.append(nn_); 
            if 3<i<56: P[i]=q+nn_*.0045
        P=smoothp(P,2); P=resample(P,60)
    U=smoothp(np.array(U),6); d=P.copy()
    st=ribbon('st',P,U,.052,.0095,wfun=lambda t:1 if t<.62 else max(.42,1-(t-.62)*4)); T.append(st)
    i=39; t_,s_,u_=frame_path(P,U); 
    q=P[i]+u_[i]*.006; ring=[q+s_[i]*math.copysign(abs(math.cos(a))**.5,math.cos(a))*.019+t_[i]*math.copysign(abs(math.sin(a))**.5,math.sin(a))*.013 for a in np.linspace(0,2*np.pi,24,endpoint=False)]; SS.append(tube('sb',ring,.0024,6,None,u_[i],True))
straps=join('ShoulderStraps',T); smetal=join('StrapMetal',SS)
for o in(straps,smetal): weights_from(fit,o)
sc_=D.get('Neck scarf silk'); 
print({o.name:tris(o) for o in bpy.data.objects if o.type=='MESH'})
bpy.ops.wm.save_as_mainfile(filepath=W+'body.blend')
