# Stage 4: dress the ten.  build.py atk0 [atk1 ...]  -> /opt/jungle/work/soldiers/out/<name>.npz (+ .blend for looking at)
from kit import *
UVM=np.load(W+'uvmap.npz'); AH,AS=2560.,2048.
SAND=(.46,.34,.21); TAN=(.38,.27,.16); RUST=(.33,.125,.055); OLIVE=(.17,.165,.085); BROWN=(.115,.072,.042); DKOL=(.085,.085,.048); CREAM=(.60,.50,.36); NAVY=(.032,.058,.125); SLATE=(.080,.115,.172); GREY=(.20,.21,.225); BLACK=(.022,.024,.028); DKNAVY=(.020,.034,.070); STEEL=(.30,.33,.36)
SK=(.5,.5,.5)
CH={
 'atk0':dict(shirt=SAND,legs=OLIVE,boots=(.30,.21,.13),glove=BROWN,rig=BROWN,wrap=(.62,.50,.36),kind='shemagh'),
 'atk1':dict(jacket=RUST,shirt=(.22,.19,.15),legs=TAN,boots=(.16,.105,.065),glove=(.05,.045,.04),rig=DKOL,wrap=(.10,.092,.066),kind='balaclava'),
 'atk2':dict(shirt=(.37,.31,.21),legs=(.26,.20,.13),boots=(.32,.22,.13),rig=(.19,.135,.075),wrap=(.40,.12,.06),kind='bandana',sleeves=1),
 'atk3':dict(shirt=(.30,.27,.15),legs=SAND,boots=(.20,.135,.085),rig=OLIVE,wrap=CREAM,kind='beard',sleeves=1,hands=(.21,.17,.15)),
 'atk4':dict(jacket=(.40,.31,.19),shirt=(.35,.16,.085),legs=(.21,.185,.115),boots=(.26,.18,.11),glove=(.16,.12,.08),rig=BROWN,wrap=(.45,.19,.085),kind='headscarf'),
 'def0':dict(shirt=SLATE,legs=SLATE,boots=BLACK,glove=BLACK,rig=DKNAVY,helmet=(.075,.095,.125),kind='goggles'),
 'def1':dict(shirt=(.225,.24,.262),legs=(.075,.09,.118),boots=BLACK,glove=(.05,.055,.065),rig=NAVY,helmet=(.16,.175,.20),kind='helmet'),
 'def2':dict(shirt=(.050,.066,.095),legs=(.050,.066,.095),boots=BLACK,glove=BLACK,rig=(.030,.034,.042),helmet=(.040,.050,.068),kind='gasmask'),
 'def3':dict(shirt=(.12,.15,.195),legs=(.175,.185,.205),boots=(.05,.045,.042),glove=(.06,.06,.065),rig=(.05,.062,.085),helmet=NAVY,kind='cap'),
 'def4':dict(shirt=(.060,.085,.14),legs=(.12,.135,.16),boots=BLACK,glove=BLACK,rig=(.115,.125,.145),helmet=(.055,.075,.115),kind='balahelm'),
}
BUD=dict(cloth=4900,trous=2900,jacket=2700,head=2300,gloves=1500,hands=2300,shoes=1100,shaft=300,eyes=220)
def deci(o,n):
    t=tris(o)
    if t<=n: return
    only(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=n/t; m.use_collapse_triangulate=True
    while o.modifiers.find('d')>0: bpy.ops.object.modifier_move_up(modifier='d')
    bpy.ops.object.modifier_apply(modifier='d')
def mhuv(o,item,ref=None):
    """source UV -> atlas UV. Left and right often share one source patch, so each face first picks an island by its centre, then its corners look inside that island"""
    if item not in CACHE:
        src,dst,ls=UVM[item+'_src'],UVM[item+'_dst'],UVM[item+'_ls']; st=np.r_[0,np.cumsum(ls)]; key=np.unique(np.round(np.hstack([src,dst])*2e4).astype(int),axis=0,return_inverse=True)[1].ravel(); fi=np.repeat(np.arange(len(ls)),ls)
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components; nk=key.max()+1; g=coo_matrix((np.ones(len(key)),(fi,len(ls)+key)),(len(ls)+nk,)*2); lab=connected_components(g,directed=False)[1][:len(ls)]
        ce=np.add.reduceat(src,st[:-1])/ls[:,None]; from scipy.spatial import cKDTree; li=np.repeat(lab,ls); CACHE[item]=(cKDTree(ce),lab,{q:(cKDTree(src[li==q]),dst[li==q]) for q in np.unique(lab)})
    F,lab,IS=CACHE[item]; l=o.data.uv_layers[0]; l.name='UVMap'
    while len(o.data.uv_layers)>1: o.data.uv_layers.remove(o.data.uv_layers[1])
    u=np.empty(len(l.data)*2); l.data.foreach_get('uv',u); u=u.reshape(-1,2); r=np.zeros_like(u); mis=0
    for p in o.data.polygons:
        i=list(p.loop_indices); q=lab[F.query(u[i].mean(0))[1]]; t,d=IS[q]; e,k=t.query(u[i]); r[i]=d[k]; mis=max(mis,e.max())
    l.data.foreach_set('uv',r.astype(np.float32).ravel()); return mis
CACHE={}; HARD={'buckle','tab','magtop','patch','slide','shroud','eyer','eyeg','filt','valve','shell','whip','radio','radiop','grip','hol','cw'}
def weights_from(src,o,centre=False,arm=None):
    o.vertex_groups.clear(); sv=src.vertex_groups; sc_=cos(src); b=bvh(src); polys=src.data.polygons; vw=[{g.group:g.weight for g in v.groups} for v in src.data.vertices]; gs={}
    def at(p):
        h=b.find_nearest(Vector(p)); f=polys[h[2]]; q=np.array(h[0]); vs=list(f.vertices); d=np.array([np.linalg.norm(sc_[v]-q)+1e-5 for v in vs]); w=1/d**2; w/=w.sum(); acc={}
        for v,ww in zip(vs,w):
            for g,gw in vw[v].items(): acc[g]=acc.get(g,0)+gw*ww
        best=sorted(acc.items(),key=lambda x:-x[1])[:4]; s=sum(x[1] for x in best) or 1; return [(sv[g].name,ww/s) for g,ww in best]
    c=cos(o); 
    if centre: w=at(c.mean(0)); [o.vertex_groups.new(name=n).add(list(range(len(c))),x,'REPLACE') for n,x in w]; return
    for i,p in enumerate(c):
        for n,x in at(p): gs.setdefault(n,[]).append((i,x))
    for n,L in gs.items(): vg=o.vertex_groups.new(name=n); [vg.add([i],w,'REPLACE') for i,w in L]
def rigid(o,bone): o.vertex_groups.clear(); o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))),1,'REPLACE')
def strip(o): 
    for x in list(o.modifiers): o.modifiers.remove(x)
    o.parent=None
def mhpart(K,o,item,tint,n,cull=True): strip(o); K.add(o,'mh:'+item,tint,'keep',False,cull,n); return o

def same(o):
    """importers weld in different orders: match this garment's vertices to the reference's through their UVs"""
    src=UVM['cloth_src']; rv=UVM['cloth_lv']; t=KDTree(len(src)); [t.insert((a,b,0),i) for i,(a,b) in enumerate(src)]; t.balance(); u=np.empty(len(o.data.loops)*2); o.data.uv_layers[0].data.foreach_get('uv',u); u=u.reshape(-1,2); r=np.zeros(len(o.data.vertices),int)
    for l,v in enumerate(loopv(o)): r[v]=rv[t.find((u[l][0],u[l][1],0))[1]]
    return r
def build(name):
    sc=new_scene(); X=CH[name]; kd=X['kind']; K=Kit(); jk='jacket' in X
    if jk:
        a2,D2,_,k=load(name); rescale(a2,D2,k); J=D2['Outfit']; l=comps(J); cz=cos(J); tr=[i for i in range(l.max()+1) if cz[l==i][:,2].min()<.5][0]; bm=bmesh.new(); bm.from_mesh(J.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if l[v.index]==tr],context='VERTS'); bm.to_mesh(J.data); bm.free(); strip(J); J.name='jacket'; J=J
        for q,o in D2.items():
            if o!=J: bpy.data.objects.remove(o)
        bpy.data.objects.remove(a2)
    a,D,ims,k=load(name+('b' if jk else '')); rescale(a,D,k); BJ={b.name:np.array(b.head_local) for b in a.data.bones}; cl=np.load(W+'cloth.npz')
    for o in D.values(): strip(o)
    fit=D['Outfit']; setcos(fit,cos(fit)+cl['lo'][same(fit)]); head=D['Skin']; headc=cos(head)
    e=cos(D['Eyes']); ey=e[:,1].min(); print(name,'eye front',ey.round(3),'head',headc[headc[:,2]>1.55].min(0).round(3),headc.max(0).round(3))
    # ---- torso surface everything hangs on
    full=fit.copy(); full.data=fit.data.copy(); sc.collection.objects.link(full); full.name='wref'; full.hide_render=True
    hd=head; hd.name='head'; hands=None
    for q in('Mouth','Skin details'):
        if q in D: bpy.data.objects.remove(D.pop(q))
    if 'glove' not in X: # skin the generator hid under the clothes: same body undressed, laid over this one by its joints
        an,Dn,_,kn=load(name+'n'); rescale(an,Dn,kn); bn=[b for b in an.data.bones if b.name in BJ]; A_=np.array([b.head_local[:] for b in bn]); B_=np.array([BJ[b.name] for b in bn]); sN=Dn['Skin']; k_=np.linalg.norm(B_-B_.mean(0))/np.linalg.norm(A_-A_.mean(0)); setcos(sN,(cos(sN)-A_.mean(0))*k_+B_.mean(0)); strip(sN)
        for q,o in Dn.items():
            if o!=sN: bpy.data.objects.remove(o)
        bpy.data.objects.remove(an); hands=sN; hands.name='hands'
        if name=='atk2': hd2=sN.copy(); hd2.data=sN.data.copy(); sc.collection.objects.link(hd2); cut(hd2,lambda c:(abs(c[:,0])<.2)&(c[:,2]>1.36)&((c[:,2]>1.44)|(abs(c[:,0])<.075)&(c[:,1]<0))); c=cos(hd2); c[:,1]+=.004*smooth(1.46,1.42,c[:,2]); setcos(hd2,c); bpy.data.objects.remove(hd); hd=hd2; hd.name='head'
        cut(hands,lambda c:np.array([(p-(BJ[S+'ForeArm']))@unit(BJ[S+'Hand']-BJ[S+'ForeArm'])>.012 and abs(p[0])>.28 for p in c for S in(['Left'] if p[0]>0 else ['Right'])]))
    neck=hd.copy(); neck.data=hd.data.copy(); sc.collection.objects.link(neck); cut(neck,lambda c:abs(c[:,0])<.25); neck.name='nref'
    cut(hd,lambda c:(c[:,2]>(1.36 if name=='atk2' else 1.44))&(abs(c[:,0])<.2)); nob=bvh(neck,fit); H=bvh(neck); T0=bvh(fit) if not jk else bvh(fit,J)
    has=[q for q in D if any(s in q.lower() for s in('buzz','braid','hair','crop','cut','beard','taper'))]
    if 'Beard' in D: # beard as volume: push the skin out to the hair
        b=cos(D['Beard']); t=KDTree(len(b)); [t.insert(p,i) for i,p in enumerate(b)]; t.balance(); c=cos(hd); n=nrm(hd); d=np.array([t.find(p)[2] for p in c]); w=smooth(.010,.003,d)*smooth(-.03,-.05,c[:,1]); ln=noise3(c*[1,1,.35],3,95,2); mouth=np.exp(-((c[:,2]-1.553)/.007)**2)*np.exp(-(c[:,0]/.026)**2); c+=(n*[1,1,.4])*(w*(.0085+.004*ln)*(1-mouth))[:,None]; chin=w*smooth(1.545,1.50,c[:,2]); c[:,2]-=chin*.014; c[:,1]-=chin*.007; setcos(hd,c)
    sh=D['Boot shafts']; c=cos(sh); cut(sh,lambda c:c[:,2]<.135); c=cos(sh)
    for s_,S in((1,'Left'),(-1,'Right')): i=c[:,0]*s_>0; ax=BJ[S+'Foot'][:2]; c[i,:2]=ax+(c[i,:2]-ax)*.86
    setcos(sh,c)
    for q in has+['Eyebrows']:
        if q in D: bpy.data.objects.remove(D[q])
    # ---- rolled sleeves
    if X.get('sleeves'):
        cuffs=[]
        for s,S in((1,'Left'),(-1,'Right')):
            el,wr=BJ[S+'ForeArm'],BJ[S+'Hand']; ax=unit(wr-el); p=el+ax*.05; bm=bmesh.new(); bm.from_mesh(fit.data); near=[f for f in bm.faces if f.calc_center_median().x*s>.28 and f.calc_center_median().z>.9]; g=list({v for f in near for v in f.verts})+list({e_ for f in near for e_ in f.edges})+near
            bmesh.ops.bisect_plane(bm,geom=g,dist=1e-5,plane_co=p,plane_no=ax); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.calc_center_median().x*s>.28 and f.calc_center_median().z>.9 and (np.array(f.calc_center_median())-p)@ax>0],context='FACES'); bm.to_mesh(fit.data); bm.free()
            fb=bvh(fit); u=unit(np.cross(ax,[0,1,0])); v=np.cross(ax,u); nu=30; ang=np.linspace(0,2*pi,nu); c0=p-ax*.004; Rr=[]
            for q in ang: d=u*math.cos(q)+v*math.sin(q); h=fb.ray_cast(Vector(c0+d*.14),Vector(-d),.14); Rr.append((np.array(h[0])-c0)@d if h[0] else np.nan)
            Rr=np.array(Rr); Rr[np.isnan(Rr)]=np.nanmedian(Rr); Rr[-1]=Rr[0]
            for _ in range(3): Rr=(np.r_[Rr[-2],Rr[:-1]]+2*Rr+np.r_[Rr[1:],Rr[1]])/4
            pf=[(-.032,.0),(-.030,.007),(-.016,.0085),(-.013,.0055),(-.011,.0095),(.006,.0105),(.010,.0075),(.012,.0115),(.029,.0110),(.033,.006),(.028,.0),(.0,-.004)]
            n1=noise3(np.stack([np.cos(ang)*2,np.sin(ang)*2,ang*0+s*3],1),5,1,3); P=np.array([[c0+ax*(t+n1[i]*.006)+(u*math.cos(q)+v*math.sin(q))*(Rr[i]+r*(1+.3*n1[i])) for t,r in pf] for i,q in enumerate(ang)]); cf=gridobj('cuff',P); orient(cf,c0); K.add(cf,'jersey',np.array(X['shirt'])*.93,'fit',False)
    # ---- clothes
    if jk: cut(fit,lambda c:c[:,2]<1.05); mhpart(K,fit,'cloth',X['legs'],BUD['trous']); mhpart(K,J,'jacket',X['jacket'],BUD['jacket']); J['inner']=list(X['shirt'])
    else: mhpart(K,fit,'cloth',X['legs'],BUD['cloth']); fit['upper']=list(X['shirt'])
    src=name if name!='def2' else 'def0'; mhpart(K,hd,'head_'+src,SK,BUD['head'],False); mhpart(K,D['Eyes'],'eyes',SK,BUD['eyes'],False); mhpart(K,D['Shoes'],'shoes',X['boots'],BUD['shoes']); mhpart(K,D['Boot shafts'],'shaft',X['boots'],BUD['shaft'])
    if hands: mhpart(K,hands,'hands',X.get('hands',SK),BUD['hands'])
    if 'Gloves' in D:
        if 'glove' in X: mhpart(K,D['Gloves'],'gloves',X['glove'],BUD['gloves'])
        else: bpy.data.objects.remove(D['Gloves'])
    from gear import dress; TB=bvh(fit,J) if jk else bvh(fit); dress(name,X,K,dict(T=TB,H=H,N=nob,BJ=BJ,ey=ey,fit=fit,J=J if jk else None,hd=hd))
    finish(name,K,a,full,neck,BJ)

def finish(name,K,arm,wref,nref,BJ):
    sc=bpy.context.scene; P=K.parts
    for o in P:
        t=o['trim']
        if t.startswith('mh:'): m=mhuv(o,t[3:]); print('  ',o.name,t,tris(o),'uvmiss %.4f'%m) if m>.002 else None
        if o['w']=='fit': weights_from(wref,o)
        elif o['w']=='fitc': weights_from(wref,o,True)
        elif o['w']=='neck': weights_from(nref,o)
        elif o['w']!='keep': rigid(o,o['w'])
        if not t.startswith('mh:') and o.name.split('.')[0]!='cuff': # gear on the body ignores the arms, or raising them would drag wings out of it
            for S_ in('Left','Right'):
                for b_ in('Arm','ForeArm','Hand'):
                    g=o.vertex_groups.get(S_+b_)
                    if not g: continue
                    to=o.vertex_groups.get('Spine2') or o.vertex_groups.new(name='Spine2')
                    for v in o.data.vertices:
                        if v.co.z>1.34: continue # on the shoulder it must move with the cloth below it
                        for q in v.groups:
                            if q.group==g.index and q.weight>0: to.add([v.index],q.weight,'ADD'); g.remove([v.index]); break
        if o['n']: deci(o,o['n'])
    # skin and cloth nobody can see go away
    cov=bvh(*[o for o in P if o['cover'] and not o['trim'].startswith('mh:')]) if len([o for o in P if not o['trim'].startswith('mh:')]) else None
    if cov:
        for o in P:
            if not o['trim'].startswith('mh:') or o['trim']=='mh:eyes': continue
            c=cos(o); n=nrm(o); hv=np.array([bool(cov.ray_cast(Vector(p+q*.001),Vector(q),.018)[0]) for p,q in zip(c,n)]); pc=[(np.array(p.center),np.array(p.normal),p.vertices) for p in o.data.polygons]; k=np.array([not(all(hv[i] for i in v) and cov.ray_cast(Vector(x+q*.001),Vector(q),.018)[0]) for x,q,v in pc]); 
            if (~k).any(): cut(o,lambda _:k)
    A=[]
    for pi_,o in enumerate(P): # corners -> flat arrays
        me=o.data; me.calc_loop_triangles(); nt=len(me.loop_triangles); tl=np.empty(nt*3,int); me.loop_triangles.foreach_get('loops',tl); lv=loopv(o); c=cos(o); v=lv[tl]; pos=c[v]; uv=np.empty(len(me.loops)*2); me.uv_layers['UVMap'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)[tl]; t=o['trim']; tint=np.tile(np.array(o['tint'][:]),(nt*3,1)); 
        fc=np.repeat(pos.reshape(-1,3,3).mean(1),3,0)
        if t.startswith('mh:'):
            if 'upper' in o: tint[fc[:,2]>1.005]=o['upper'][:]
            if 'inner' in o: 
                l=comps(o); s=np.array([np.abs(c[l==i][:,0]).max()<.2 for i in range(l.max()+1)]); tint[s[l[v]]]=o['inner'][:]
            uv=np.stack([uv[:,0],(1-uv[:,1])*2048/AH],1)
        else: x,y,w,h=TR[t]; uv=np.stack([(x+3+uv[:,0]*(w-6))/AS,(y+3+(1-uv[:,1])*(h-6))/AH],1)
        # normals: weld by position, average faces within the crease angle
        key=np.unique(np.round(pos*2e4).astype(int),axis=0,return_inverse=True)[1].ravel(); e1,e2=pos[1::3]-pos[::3],pos[2::3]-pos[::3]; fn=np.cross(e1,e2); fl=np.linalg.norm(fn,axis=1); fu=fn/np.maximum(fl,1e-12)[:,None]; ordk=np.argsort(key); st=np.searchsorted(key[ordk],np.arange(key.max()+2)); cnt=np.diff(st); ci=np.repeat(np.arange(len(key)),cnt[key]); off_=np.arange(len(ci))-np.repeat(np.cumsum(cnt[key])-cnt[key],cnt[key]); fj=ordk[st[key[ci]]+off_]//3
        ok=(fu[ci//3]*fu[fj]).sum(1)>(math.cos(math.radians(62)) if o.name.split('.')[0] in HARD else (-.55 if not t.startswith('mh:') else -2)); N_=np.zeros_like(pos); np.add.at(N_,ci[ok],fn[fj[ok]]); N_/=np.maximum(np.linalg.norm(N_,axis=1),1e-12)[:,None]
        gn=[g.name for g in o.vertex_groups]; Wt=[sorted([(gn[g.group],g.weight) for g in q.groups if g.weight>.004],key=lambda x:-x[1])[:4] for q in me.vertices]
        A.append(dict(pos=pos,n=N_,uv=uv,tint=tint,w=[Wt[i] for i in v],part=np.full(nt*3,pi_)))
    pos=np.vstack([x['pos'] for x in A]); nt=len(pos)//3
    # ambient occlusion per corner, from Cycles
    j=mesh('all',pos,np.arange(len(pos)).reshape(-1,3),None,None,True); 
    for o in bpy.data.objects: o.hide_render=o!=j
    ca=j.data.color_attributes.new('AO','FLOAT_COLOR','CORNER'); j.data.color_attributes.active_color=ca; wd=bpy.data.worlds.new('w'); sc.world=wd; sc.world.light_settings.distance=.22; sc.render.engine='CYCLES'; sc.cycles.samples=48; sc.cycles.use_denoising=False; m=bpy.data.materials.new('m'); j.data.materials.append(m); only(j); j.hide_render=False
    # smooth welded copy for sampling normals would be nicer; corner bake with explicit normals is enough
    j.data.normals_split_custom_set([tuple(q) for q in np.vstack([x['n'] for x in A])]); sc.render.bake.target='VERTEX_COLORS'; bpy.ops.object.bake(type='AO'); ao=np.empty(len(pos)*4,np.float32); ca.data.foreach_get('color',ao); ao=ao.reshape(-1,4)[:,0]
    key=np.unique(np.round(np.hstack([pos*2e4,np.vstack([x['n'] for x in A])*3])).astype(int),axis=0,return_inverse=True)[1].ravel(); s=np.bincount(key,ao); n=np.bincount(key); ao=(s/n)[key]
    part=np.concatenate([x['part'] for x in A]); T={}
    for i,o in enumerate(P): T[o['trim']]=T.get(o['trim'],0)+(part==i).sum()//3
    print(name,'tris',nt,T); w=[y for x in A for y in x['w']]; bones=[b.name for b in arm.data.bones if not(b.name.endswith('_End') or b.name in('Jaw','LeftEye','RightEye','WeaponR'))]; bi={b:i for i,b in enumerate(bones)}
    up=lambda n:n if n in bi else ('Head' if n in('Jaw','LeftEye','RightEye','HeadTop_End') else 'LeftToeBase' if n=='LeftToe_End' else 'RightToeBase' if n=='RightToe_End' else 'RightHand')
    JI=np.zeros((len(w),4),int); JW=np.zeros((len(w),4))
    for i,q in enumerate(w):
        for k,(n,x) in enumerate(q): JI[i,k]=bi[up(n)]; JW[i,k]=x
    JW/=np.maximum(JW.sum(1),1e-9)[:,None]; fix=lambda v:np.stack([v[...,0],v[...,2],-v[...,1]],-1); par=[bi.get(arm.data.bones[b].parent.name,-1) if arm.data.bones[b].parent else -1 for b in bones]; os.makedirs(W+'out',exist_ok=True)
    np.savez(W+'out/'+name+'.npz',pos=fix(pos),n=fix(np.vstack([x['n'] for x in A])),uv=np.vstack([x['uv'] for x in A]),tint=np.vstack([x['tint'] for x in A]),ao=ao,ji=JI,jw=JW,part=part,bones=bones,parent=par,bpos=fix(np.array([BJ[b] for b in bones])),names=[o.name+'|'+o['trim'] for o in P])
if __name__=='__main__':
    for n in sys.argv[1:]: build(n)
