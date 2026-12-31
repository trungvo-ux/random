"""Shared by build_places.py: modelling helpers borrowed from build_props.py, worn stone blocks, boulders, fast openness baking and a direct GLB writer."""
import sys, json, struct, numpy as np
HERE='/home/user/random/jungle/dev/ground/'; src=open(HERE+'build_props.py').read(); exec(src[:src.index('# ---------------------------------------------------------------- the aeroplane')],globals())
R_=np.random.default_rng(21)
def fr(p,s,o=0,oct=3): return noise.fractal(Vector((p[0]*s+o,p[1]*s-o*.6,p[2]*s+o*1.3)),1,2,oct)
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def block(w,h,d,pos,rot=None,r=.045,amp=.02,chip=.09,faces=('+y','-z','-x','+x'),seg=(5,3,3),tint=(1,1,1),flat=1.,mat='tstone',back=1):
    """A dressed stone gone soft with age: rounded edges, broken corners, a surface that is nowhere plane. -z is the face you see."""
    H=np.array([w,h,d])/2; r=min(r,H.min()*.8); v=[]; f=[]; ids={}; seed=R_.random()*90
    def lines(ax,n,cut=False):
        e=1-r/H[ax]; m=np.linspace(-e,e,max(2,n-1)); return np.concatenate([[-1],m,[1]])
    L=[lines(0,seg[0]),lines(1,seg[1]),lines(2,seg[2])]
    def vid(p):
        k=tuple(np.round(p,4)); 
        if k in ids: return ids[k]
        q=np.array(p)*H; c=np.clip(q,-(H-r),H-r); dv=q-c; n=np.linalg.norm(dv); g=dv/n if n>1e-9 else np.sign(p)*(np.abs(p)>.999); g=g/(np.linalg.norm(g)+1e-9); s=c+g*r; W=s+np.array([seed,seed*.3,-seed]); edge=min(1,(np.sum(np.abs(p)>.93)>1)*.6+(np.sum(np.abs(p)>.93)>2)*.6)
        a=fr(W,3.2,0,3)*amp; k2=max(0,fr(W,1.5,5,2)-.06)*2.2*edge*chip; o=g*a-(g*.7+np.sign(q)*.4)*min(k2,chip*1.6); o[1]=o[1]*flat if o[1]>0 else o[1]; ids[k]=len(v); v.append(s+o); return ids[k]
    for F in faces:
        ax='xyz'.index(F[1]); sg=1 if F[0]=='+' else -1; a,b=[i for i in range(3) if i!=ax]; A,B=L[a],L[b]
        if ax!=2 and back==0: 
            if b==2: B=B[:3]
            if a==2: A=A[:3]
        for i in range(len(A)-1):
            for j in range(len(B)-1):
                q=[]
                for x,y in((A[i],B[j]),(A[i+1],B[j]),(A[i+1],B[j+1]),(A[i],B[j+1])): p=[0,0,0]; p[ax]=sg; p[a]=x; p[b]=y; q.append(vid(p))
                fl=(sg>0)==(ax==1); f.append(q[::-1] if fl else q)
    add(v,f,mat,tint,pos,rot)
_ico={}
def ico(n):
    if n not in _ico:
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=n,radius=1); _ico[n]=(np.array([x.co[:] for x in bm.verts]),[[x.index for x in q.verts] for q in bm.faces]); bm.free()
    return _ico[n]
def boulder(pos,r,seed,sub=3,mat='cliff',tint=(1,1,1),sq=(1,.75,.9),rot=None,cuts=13):
    v,f=ico(sub); g=np.random.default_rng(seed); v=v.copy(); N=g.normal(size=(cuts,3)); N/=np.linalg.norm(N,axis=1)[:,None]; C=g.uniform(.58,.88,cuts)
    for n,c in zip(N,C): d=v@n-c; v-=np.outer(np.maximum(0,d)*.93,n)
    o=seed*1.7; v=np.array([p*(1+.11*fr(p,1.5,o,3)+.045*fr(p,5.,o+3,3)) for p in v])*np.array(sq)*r; add(v,f,mat,tint,pos,rotm(g.random()*.5,g.random()*6.28,g.random()*.5) if rot is None else rot)
def vor(P,cell,seed,tilt=.35):
    """Fractured rock: every cell is its own plane, set back and tipped by chance, with a crack between neighbours. P (n,2)."""
    g=np.random.default_rng(seed); K=128; J=g.random((K,K,2)); O=g.random((K,K)); T=g.normal(size=(K,K,2))*tilt; q=P/np.array(cell); q=q+np.stack([(np.floor(q[:,1])%2)*.5,0*q[:,1]],1); b=np.floor(q).astype(int); best=np.full(len(P),9.); sec=best.copy(); h=np.zeros(len(P)); h2=h.copy()
    for dj in(-1,0,1):
        for di in(-1,0,1):
            i,j=b[:,0]+di,b[:,1]+dj; s=np.stack([i+.15+.7*J[j%K,i%K,0],j+.15+.7*J[j%K,i%K,1]],1); d=q-s; e=np.hypot(d[:,0],d[:,1]); val=O[j%K,i%K]+(d*T[j%K,i%K]).sum(1); m=e<best; m2=(~m)&(e<sec); h2=np.where(m,h,np.where(m2,val,h2)); sec=np.where(m,best,np.where(m2,e,sec)); h=np.where(m,val,h); best=np.where(m,e,best)
    gap=sec-best; k=np.clip(gap/.16,0,1); k=k*k*(3-2*k); return h*(.5+.5*k)+h2*(.5-.5*k), np.exp(-(gap/.07)**2)
def finish(name,out,reach=1.0,nd=16,ground=None):
    """Bakes openness by rays (one tree per lod family), joins by surface, writes a plain GLB for quantize.py."""
    B=bytearray(); bv=[];ac=[];me=[];nodes=[]; z=(np.arange(nd)+.5)/nd; a=np.arange(nd)*2.39996; D=np.stack([np.sqrt(1-z*z)*np.cos(a),np.sqrt(1-z*z)*np.sin(a),z],1); tot=0
    def put(d,ct,ty,mm=False):
        while len(B)%4: B.append(0)
        o=len(B); B.extend(d.tobytes()); bv.append({'buffer':0,'byteOffset':o,'byteLength':d.nbytes}); q={'bufferView':len(bv)-1,'componentType':ct,'count':len(d) if ty!='SCALAR' else d.size,'type':ty}
        if mm: q['min'],q['max']=[float(x) for x in d.min(0)],[float(x) for x in d.max(0)]
        ac.append(q); return len(ac)-1
    for pn,parts in props.items():
        if not parts: continue
        allv=np.vstack([p['v'] for p in parts]); o=0; af=[]
        for p in parts: af+=[tuple(int(i)+o for i in f) for f in p['f']]; o+=len(p['v'])
        if ground is not None: k=len(allv); allv=np.vstack([allv,[(-40,ground,-40),(40,ground,-40),(40,ground,40),(-40,ground,40)]]); af.append((k,k+1,k+2,k+3))
        bvh=BVHTree.FromPolygons([Vector(v) for v in allv],af); t0=0
        for mat in sorted({p['mat'] for p in parts}):
          if 1:
            sets=[[]]; cnt=0
            for p in parts:
                if p['mat']!=mat: continue
                k=len(p['v'])*(1 if p['uv'] is not None or mat not in('wood','canvas','skin','alu','dirt','stone','rust') else 2.4)
                if cnt+k>62000: sets.append([]); cnt=0
                sets[-1].append(p); cnt+=k
            for some in sets:   # short indices need meshes under 65k corners
                V_=[];I=[];T_=[];UV=[];o=0
                for p in some:
                    v=p['v'].astype(float); tri=[]
                    uv=p['uv']
                    if uv is None and mat in('wood','canvas','skin','alu','dirt','stone','rust'): # box projection, faces split
                        nv=[];nuv=[];ids={}; ext=np.ptp(v,axis=0); lng=int(np.argmax(ext)); off=np.array([(o*.137)%.9,(o*.071)%.9]); nf=[]
                        for F in p['f']:
                            P=v[list(F)]; n=np.cross(P[1]-P[0],P[2]-P[0]); ax=int(np.argmax(abs(n)/(ext*0+1)))
                            def pr(q): 
                                if mat=='wood': oth=[a for a in range(3) if a!=lng and a!=ax]; return (q[lng],q[oth[0]] if ax!=lng else q[(lng+1)%3])
                                return (q[2],q[1]) if ax==0 else (q[0],q[2]) if ax==1 else (q[0],q[1])
                            G=[]
                            for i in F:
                                k=(i,ax)
                                if k not in ids: ids[k]=len(nv); nv.append(i); nuv.append(np.array(pr(v[i]))+off)
                                G.append(ids[k])
                            nf.append(G)
                        base=v; keep=np.array(nv); faces=nf; uv=np.array(nuv); srcf=p['f']
                    else: base=v; keep=None; faces=p['f']; srcf=p['f']; uv=np.array(uv,float) if uv is not None else np.zeros((len(v),2))
                    n=np.zeros_like(base); 
                    for F in srcf:
                        q=base[list(F)]; c=np.cross(q[2]-q[0],q[3]-q[1]) if len(F)==4 else np.cross(q[1]-q[0],q[2]-q[0]) if len(F)==3 else sum(np.cross(q[i]-q[0],q[i+1]-q[0]) for i in range(1,len(F)-1))
                        for i in F: n[i]+=c
                    n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; ao=np.ones(len(base))
                    for i in range(len(base)):
                        m=n[i]; b=np.cross(m,[0,1,0] if abs(m[1])<.9 else [1,0,0]); b/=np.linalg.norm(b)+1e-9; c=np.cross(m,b); W=D@np.stack([b,c,m]); org=Vector(base[i]+m*.012); s=0
                        for w in W: h=bvh.ray_cast(org,Vector(w),reach)[3]; s+=1 if h is None else h/reach*.7
                        ao[i]=s/nd
                    ti=np.clip(p['t'],0,1); 
                    if keep is not None: base,n,ao,ti=base[keep],n[keep],ao[keep],ti[keep]
                    for F in faces:
                        for i in range(1,len(F)-1): tri.append((F[0]+o,F[i]+o,F[i+1]+o))
                    V_.append(np.hstack([base,n])); T_.append(np.hstack([ti,ao[:,None]])); UV.append(uv); I.append(np.array(tri)); o+=len(base)
                V_=np.vstack(V_).astype(np.float32); T_=np.vstack(T_).astype(np.float32); UV=np.vstack(UV).astype(np.float32); I=np.vstack(I).astype(np.uint32); t0+=len(I)
                at={'POSITION':put(V_[:,:3],5126,'VEC3',True),'NORMAL':put(V_[:,3:],5126,'VEC3'),'COLOR_0':put(np.round(T_*255).astype(np.uint8),5121,'VEC4')}; ac[at['COLOR_0']]['normalized']=True
                if np.ptp(UV)>0: at['TEXCOORD_0']=put(UV,5126,'VEC2')
                me.append({'name':f'{pn}__{mat}','primitives':[{'attributes':at,'indices':put(I.reshape(-1,1),5125,'SCALAR')}]}); nodes.append({'name':f'{pn}__{mat}','mesh':len(me)-1})
        tot+=t0; print(pn,'tris',t0,flush=True)
    J={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':list(range(len(nodes)))}],'nodes':nodes,'meshes':me,'accessors':ac,'bufferViews':bv,'buffers':[{'byteLength':len(B)}]}; j=json.dumps(J).encode(); j+=b' '*(-len(j)%4); B+=b'\0'*(-len(B)%4)
    open(out,'wb').write(struct.pack('<4sII',b'glTF',2,28+len(j)+len(B))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(B),b'BIN\0')+bytes(B))
    sys.argv=['q']; ns={}; exec(open(HERE+'quantize.py').read(),ns); ns['run'](out)
