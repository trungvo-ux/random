# hero.npz -> charts, unwrap, pack; then two lighter meshes that keep the same UVs. -> lods.npz
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); import bpy, bmesh, numpy as np, time
from sculpt import HX,LIPZ,lip; from rig import *; from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
W='/opt/jungle/work_cats/'; t0=time.time(); d=np.load(W+'hero.npz'); V,F=d['v'].astype(float),d['f']
fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); ar=np.linalg.norm(fn,axis=1)/2; fn/=ar[:,None]*2+1e-15; c=V[F].mean(1); hl=headlocal(c)
# face adjacency
def adj(F):
    e=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); k=e[:,0].astype(np.int64)*10**7+e[:,1]; o=np.argsort(k,kind='stable'); fi=np.tile(np.arange(len(F)),3)[o]; k=k[o]; s=np.nonzero(k[1:]==k[:-1])[0]; return fi[s],fi[s+1]
a,b=adj(F); n=len(F)
S=coo_matrix((np.ones(len(a)*2),(np.r_[a,b],np.r_[b,a])),shape=(n,n)).tocsr()
sn=fn.copy()
for _ in range(6): sn=sn+S@sn; sn/=np.linalg.norm(sn,axis=1,keepdims=True)+1e-12     # smoothed face normals choose the chart
side=(c[:,0]>0).astype(int); lab=np.zeros(n,int)
ishead=(c[:,2]>.50)&(c[:,1]>.50)
lab=2+side                                               # trunk halves
D=[]; keys=['tail','fore','hind']
tailz=fin((0,.60,-.60))[2]; tail=(c[:,2]<tailz)&(np.abs(c[:,0])<.05); lab[tail]=4+(sn[tail,1]-sn[tail,2]*.6>0)
fz=fin(J['elbow'])[2]
for i,(cond,jn,key) in enumerate((((c[:,2]>.05)&(c[:,1]<.40)&(np.abs(c[:,0])>.045)&(c[:,2]<.46),('elbow','wrist','fball'),0),((c[:,2]<.02)&(c[:,1]<.42)&(np.abs(c[:,0])>.045),('knee','hock','hball'),1))):
    P=[fin(J[q]) for q in jn]; ys=[p[1] for p in P][::-1]; ax=np.interp(c[:,1],ys,[p[0] for p in P][::-1]); limb=cond&~tail
    # leave the thigh and upper arm with the trunk, cut the lower leg in outer and inner halves
    lim=limb&(c[:,1]<(.345 if key==0 else .36)); out=(np.abs(c[:,0])-ax)*8+sn[:,0]*np.sign(c[:,0])*.25>0
    base=10+i*20+side*10; lab=np.where(lim,base+out,lab)
    paw=lim&(c[:,1]<.075); up=sn[:,1]; fr=sn[:,2]; pl=np.where(up<-.45,3,np.where((up*.8+fr*.6)>.35,2,4+out)); lab=np.where(paw,base+pl,lab)
# belly strip keeps the undersides in one piece
bel=(sn[:,1]<-.72)&(c[:,1]<.42)&(np.abs(c[:,0])<.12)&(c[:,2]>-.42)&(c[:,2]<.40)&(lab<4); lab[bel]=6
h=ishead&(c[:,2]>.52); lab[h]=60+side[h]
top=h&(hl[:,1]-np.abs(hl[:,0])*.35>.012)&(hl[:,2]>-.01); lab[top]=62                         # forehead and bridge as one, no seam between the eyes
under=h&(sn[:,1]<-.55)&(hl[:,1]<-.055); lab[under]=63
q=np.abs(hl)-0; eu=np.array([.50,.85,-.14]); eu/=np.linalg.norm(eu); eq=np.stack([np.abs(hl[:,0])-.068,hl[:,1]-.061,hl[:,2]-.026],1); ear=h&((eq@eu)>.000)&(np.linalg.norm(eq-(eq@eu)[:,None]*eu,axis=1)<.045)
ef=np.array([.40,.06,.90]); m=sn.copy(); m[:,0]*=np.sign(c[:,0]); lab=np.where(ear,64+side*2+((m@ef)>0.05),lab)
inside=h&(np.abs(hl[:,0])<.047)&(hl[:,2]<.215)&(hl[:,2]>.07)&(hl[:,1]<-.02)&(hl[:,1]>-.075)   # mouth cavity: rays towards the cavity centre see no skin
cv=np.array([0,-.046,.170])-hl; inside&=((np.einsum('ij,ij->i',np.stack([fn[:,0],fn[:,1]*HX.c+fn[:,2]*HX.s,-fn[:,1]*HX.s+fn[:,2]*HX.c],1),cv))>.0)
lab=np.where(inside,70+(hl[:,1]>lip(hl[:,0],hl[:,2])),lab)
# majority smoothing, then swallow crumbs
for _ in range(5):
    L=lab.max()+1; M=S@coo_matrix((np.ones(n),(np.arange(n),lab)),shape=(n,L)).tocsr()+coo_matrix((np.ones(n)*1.01,(np.arange(n),lab)),shape=(n,L)).tocsr(); lab=np.asarray(M.argmax(1)).ravel()
for _ in range(12):
    s=lab[a]==lab[b]; k,cc=connected_components(coo_matrix((np.ones(s.sum()),(a[s],b[s])),shape=(n,n)),directed=False); cnt=np.bincount(cc); small=cnt[cc]<90
    if not small.any(): break
    x=~s; aa=np.r_[a[x],b[x]]; bb=np.r_[b[x],a[x]]; g=small[aa]&(cnt[cc[bb]]>cnt[cc[aa]])
    if not g.any(): break
    pick={}
    for u,w in zip(cc[aa[g]],lab[bb[g]]): pick.setdefault(u,[]).append(w)
    for u,ws in pick.items(): lab[cc==u]=max(set(ws),key=ws.count)
print('charts',k,time.time()-t0)
bpy.ops.wm.read_factory_settings(use_empty=True); me=bpy.data.meshes.new('cat'); me.from_pydata(V.tolist(),[],F.tolist()); me.update(); o=bpy.data.objects.new('cat',me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); fl=bm.faces.layers.int.new('chart')
for i,p in enumerate(bm.faces): p[fl]=int(lab[i])
for e in bm.edges: e.seam=len(e.link_faces)!=2 or e.link_faces[0][fl]!=e.link_faces[1][fl]
for p in bm.faces: p.smooth=True
bm.to_mesh(me); bm.free(); me.uv_layers.new(name='uv')
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.unwrap(method='ANGLE_BASED',margin=.001); print('unwrapped',time.time()-t0); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
uv=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',uv); uv=uv.reshape(-1,3,2)
scale=np.where(np.isin(lab,[60,61,62,63]),1.75,np.where(lab>=70,.6,np.where(np.isin(lab,[64,65,66,67]),1.3,np.where((lab>=10)&(lab<60)&(lab%10>=2),1.35,1.))))
isl=cc
for i in range(k): m=isl==i; ce=uv[m].reshape(-1,2).mean(0); uv[m]=(uv[m]-ce)*np.median(scale[m])+ce
me.uv_layers[0].data.foreach_set('uv',uv.ravel()); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,margin=.004,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); print('packed',time.time()-t0)
def dump(me):
    v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); f=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',f); u=np.empty(len(me.loops)*2,np.float32); me.uv_layers[0].data.foreach_get('uv',u); return v.reshape(-1,3),f.reshape(-1,3),u.reshape(-1,3,2)
out={}; out['v0'],out['f0'],out['u0']=dump(me); out['lab']=lab; uv=out['u0']
d1=uv[:,1]-uv[:,0]; d2=uv[:,2]-uv[:,0]; ua=np.abs(d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0])/2; print('coverage',ua.sum(),'stretch p5/50/95',np.percentile(np.sqrt(ua/ar)/np.sqrt(ua.sum()/ar.sum()),[5,50,95]),'flipped',((d1[:,0]*d2[:,1]-d1[:,1]*d2[:,0])<0).mean())
for i,t in ((1,12000),(2,4200)):
    m=o.modifiers.new('d','DECIMATE'); m.ratio=t/len(F); m2=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); out[f'v{i}'],out[f'f{i}'],out[f'u{i}']=dump(m2); print(i,len(out[f'f{i}']))
np.savez(W+'lods.npz',**out)
from PIL import Image,ImageDraw
im=Image.new('RGB',(900,900),(20,20,20)); dr=ImageDraw.Draw(im); rng=np.random.RandomState(3); col=rng.randint(60,255,(100,3))
for t,l in zip(uv,lab): dr.polygon([(x*900,(1-y)*900) for x,y in t],fill=tuple(int(q) for q in col[l]),outline=(0,0,0) if False else None)
im.save(W+'uv.png')
