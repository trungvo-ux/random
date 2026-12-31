# bpy: models one item, unwraps, bakes geometry maps, writes work/<id>.npz + <id>.bin (meshes). Then paint.py makes the pictures.
#   nice -n 10 /opt/jungle/bl/bin/python build.py marten [--fast]
import sys, os, json, math, time, struct; D=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,D)
import bpy, bmesh, numpy as np; from mathutils import Vector; from mathutils.bvhtree import BVHTree
import kit, spec, models; from kit import *
W='/opt/jungle/work/guns'; id=sys.argv[1]; fast='--fast' in sys.argv; T0=time.time(); say=lambda *a: print(f'[{id} {time.time()-T0:5.1f}]',*a,flush=True)
RES={'marten':2048,'heron':2048,'longcase':2048,'wren':1024,'magpie':1024,'knife':1024,'bellows':1536,'swift':1536,'hornet':1536,'anvil':1024,'bomb':1024,'kit':512}.get(id,512); WORLD={'knife':500,'he':700,'flash':700,'smoke':700,'fire':800,'bomb':1600,'kit':700,'wren':1300,'magpie':1500,'anvil':1500}.get(id,2600)
MATS=json.load(open(D+'/mats.json')); S=spec.S[id]
kit.reset(); getattr(models,id)(); say('modelled',len(kit.parts),'parts')
# finish each part: bevel, smooth, sharp by angle; tag material and node per face
nodes=[]
for o in kit.parts:
    if o['bv']>0:
        m=o.modifiers.new('bv','BEVEL'); m.width=o['bv']; m.segments=o['sg']; m.limit_method='ANGLE'; m.angle_limit=math.radians(o['ang']); m.use_clamp_overlap=True; m.miter_outer='MITER_ARC' if o['sg']>1 else 'MITER_SHARP'; apply(o,m)
    me=o.data; n=len(me.polygons); me.polygons.foreach_set('use_smooth',[True]*n); me.set_sharp_from_angle(angle=math.radians(40))
    if o['node'] not in nodes: nodes.append(o['node'])
    if o['mat'] not in MATS: raise SystemExit('material? '+o['mat'])
    for nm,v in (('mid',MATS.index(o['mat'])),('nid',nodes.index(o['node']))): me.attributes.new(nm,'FLOAT','FACE').data.foreach_set('value',[float(v)]*n)
def join(os_):
    bm=bmesh.new()
    for o in os_: bm.from_mesh(o.data)
    me=bpy.data.meshes.new('j'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('j',me); bpy.context.scene.collection.objects.link(o); return o
J=join(kit.parts); [bpy.data.objects.remove(o) for o in list(kit.parts)]
# triangulate, then drop faces nobody can ever see (inside other parts of the same node)
n0=sum(len(p.vertices)-2 for p in J.data.polygons); CAP=spec.CAP.get(id,20000)*1.22
if n0>CAP: m=J.modifiers.new('d','DECIMATE'); m.ratio=CAP/n0; m.use_collapse_triangulate=True; apply(J,m); say('trimmed',n0,'to',len(J.data.polygons))
m=J.modifiers.new('wn','WEIGHTED_NORMAL'); m.keep_sharp=True; m.weight=80; apply(J,m); m=J.modifiers.new('t','TRIANGULATE'); m.keep_custom_normals=True; m.min_vertices=4; apply(J,m)
def cull(o):
    me=o.data; V=np.array([v.co for v in me.vertices]); F=np.array([p.vertices[:] for p in me.polygons]); N=np.array([p.normal[:] for p in me.polygons]); nid=np.zeros(len(F),'f'); me.attributes['nid'].data.foreach_get('value',nid)
    g=np.random.default_rng(1).normal(size=(40,3)); g/=np.linalg.norm(g,axis=1)[:,None]; dead=[]
    sight=np.zeros(len(F),'f')
    for k in range(len(nodes)):
        ix=np.where(nid==k)[0]; bvh=BVHTree.FromPolygons([Vector(v) for v in V],[tuple(F[i]) for i in ix])
        for i in ix:
            a,b,c=V[F[i]]; nn=N[i]; pts=[(a+b+c)/3]+[x*.985+y*.0075+z*.0075 for x,y,z in ((a,b,c),(b,c,a),(c,a,b))]+[(x+y)*.4925+z*.015 for x,y,z in ((a,b,c),(b,c,a),(c,a,b))]+[x*.7+y*.15+z*.15 for x,y,z in ((a,b,c),(b,c,a),(c,a,b))]
            seen=[]
            for j,p in enumerate(pts):
                p=Vector(p+nn*2e-5); seen.append(sum(1 for d in (g if j==0 else g[j%4::4]) if d@nn>=.05 and bvh.ray_cast(p,Vector(d),2)[0] is None)/(20 if j==0 else 5))
            vis=max(seen)>0; sight[i]=float(np.mean(sorted(seen)[-5:]))
            if not vis: dead.append(i)
    me.attributes.new('sight','FLOAT','FACE').data.foreach_set('value',sight); bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.faces[i] for i in dead],context='FACES'); bm.to_mesh(me); bm.free(); say('culled',len(dead),'of',len(F))
cull(J)
# unwrap
bpy.context.view_layer.objects.active=J; J.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(58),island_margin=0,area_weight=0,correct_aspect=True,scale_to_bounds=False)
bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
# spend texels where the player looks: islands shrink on the butt, the underside and far front
def weigh():
    me=J.data; n=len(me.polygons); uv=np.empty(len(me.loops)*2,'f'); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2); vi=np.empty(len(me.loops),'i'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    key=np.column_stack([vi,np.rint(uv*2**20).astype('i8')]); _,k=np.unique(key,axis=0,return_inverse=True); k=k.ravel().reshape(-1,3); m=k.max()+1; g=coo_matrix((np.ones(len(k)*2),(np.r_[k[:,0],k[:,1]],np.r_[k[:,1],k[:,2]])),shape=(m,m)); _,lab=cc(g,directed=False); il=lab[k[:,0]]
    T=co[vi].reshape(-1,3,3); ce=T.mean(1); nr=np.cross(T[:,1]-T[:,0],T[:,2]-T[:,0]); ar=np.linalg.norm(nr,axis=1)+1e-12; ny=nr[:,1]/ar; w=np.array([spec.weight(id,*c) for c in ce])*np.where(ny<-.7,.7,1); si=np.empty(n,'f'); me.attributes['sight'].data.foreach_get('value',si); w=w*np.clip(.3+si*2.2,.3,1)
    A=np.bincount(il,ar); W_=np.bincount(il,ar*w)/A; lp=np.repeat(il,3); cx=np.bincount(lp,uv[:,0])/np.bincount(lp); cy=np.bincount(lp,uv[:,1])/np.bincount(lp); ctr=np.column_stack([cx,cy])[lp]; me.uv_layers.active.data.foreach_set('uv',((uv-ctr)*W_[lp][:,None]+ctr).astype('f').ravel()); say(len(A),'islands')
weigh(); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,margin_method='FRACTION',margin=2.2/RES,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT'); say('unwrapped, tris',len(J.data.polygons))
# baked geometry maps
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.render.bake.margin=0; sc.render.bake.use_clear=True
mt=bpy.data.materials.new('B'); mt.use_nodes=True; nt=mt.node_tree; nt.nodes.clear(); img=bpy.data.images.new('b',RES,RES,float_buffer=True,alpha=True); img.colorspace_settings.name='Non-Color'
tx=nt.nodes.new('ShaderNodeTexImage'); tx.image=img; nt.nodes.active=tx; em=nt.nodes.new('ShaderNodeEmission'); out=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(em.outputs[0],out.inputs[0]); J.data.materials.clear(); J.data.materials.append(mt)
def bake(kind,samples,**k):
    sc.cycles.samples=samples; sc.cycles.use_denoising=False; bpy.ops.object.bake(type=kind,**k); a=np.empty(RES*RES*4,'f'); img.pixels.foreach_get(a); return a.reshape(RES,RES,4).copy()
at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='mid'; add=nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(at.outputs['Fac'],add.inputs[0]); add.inputs[1].default_value=1; nt.links.new(add.outputs[0],em.inputs[0]); mid=bake('EMIT',1)
pos=bake('POSITION',1); nor=bake('NORMAL',1,normal_space='OBJECT',normal_r='POS_X',normal_g='POS_Y',normal_b='POS_Z')
def ao(dist,inside,n): a=nt.nodes.new('ShaderNodeAmbientOcclusion'); a.samples=n; a.inside=inside; a.inputs['Distance'].default_value=dist; return a
for i,a in enumerate((ao(.05,False,4),ao(.0019,True,4),ao(.006,False,4))): nt.links.new(a.outputs['AO'],add.inputs[i])
occ=bake('EMIT',6 if fast else 24); say('baked',RES); np.savez(W+f'/{id}.npz',mask=mid[...,1]>.5,mid=np.rint(mid[...,0]).astype('u1'),pos=pos[...,:3].astype('f4'),nor=(nor[...,:3]*2-1).astype('f4'),occ=occ[...,:3].astype('f2'))
# mesh export: own little binary. JSON head, then per mesh: int16 pos, int8 nor, uint16 uv, uint16 index
def pack(o,keep):
    me=o.data; n=len(me.loops); vi=np.empty(n,'i'); me.loops.foreach_get('vertex_index',vi); co=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3)[vi]; no=np.empty(n*3,'f'); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); uv=np.empty(n*2,'f'); me.uv_layers.active.data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
    nid=np.empty(len(me.polygons),'f'); me.attributes['nid'].data.foreach_get('value',nid); nid=np.rint(np.repeat(nid,3)).astype(int); res=[]
    for k,nm in enumerate(nodes):
        g=nm if nm in keep else 'body'
        r=next((r for r in res if r[0]==g),None)
        if not r: r=[g,[]]; res.append(r)
        r[1].append(np.where(nid==k)[0])
    out=[]
    for g,ix in res:
        ix=np.concatenate(ix)
        if not len(ix): continue
        at=np.array(S.get(g,(0,0,0)),'f'); P=co[ix]-at; sc_=float(np.abs(P).max()); q=np.column_stack([np.rint(P/sc_*32767),np.rint(no[ix]*127),np.rint(np.clip(uv[ix],0,1)*65535)]).astype('i4'); u,inv=np.unique(q,axis=0,return_inverse=True); inv=inv.ravel()
        first=np.full(len(u),1<<30); np.minimum.at(first,inv,np.arange(len(inv))); order=np.argsort(first); rank=np.empty(len(u),int); rank[order]=np.arange(len(u)); u=u[order]; idx=rank[inv].reshape(-1,3); idx=idx[(idx[:,0]!=idx[:,1])&(idx[:,1]!=idx[:,2])&(idx[:,0]!=idx[:,2])]
        out.append((g,sc_,u,idx))
    return out
view=pack(J,nodes); tri=len(J.data.polygons)
# world LOD: collapse towards the target, flat parts first; the mag (and pump) stay separate
L=J.copy(); L.data=J.data.copy(); sc.collection.objects.link(L); bm=bmesh.new(); bm.from_mesh(L.data); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-5); bm.to_mesh(L.data); bm.free()
if tri>WORLD: m=L.modifiers.new('d','DECIMATE'); m.ratio=WORLD/tri; m.use_collapse_triangulate=True; apply(L,m)
L.data.polygons.foreach_set('use_smooth',[True]*len(L.data.polygons)); L.data.set_sharp_from_angle(angle=math.radians(50)); m=L.modifiers.new('wn','WEIGHTED_NORMAL'); m.keep_sharp=True; apply(L,m)
world=pack(L,('mag','pump')) if id not in('knife','bomb') else pack(L,())
head={'view':[],'world':[]}; blob=b''
for lod,ms in (('view',view),('world',world)):
    for g,s_,u,idx in ms:
        big=len(u)>65535; head[lod].append([g,s_,len(u),len(idx)*3,len(blob),int(big)])
        for a in (u[:,:3].astype('<i2'),np.column_stack([u[:,3:6],np.zeros(len(u),int)]).astype('i1'),u[:,6:].astype('<u2'),idx.ravel().astype('<u4' if big else '<u2')): blob+=a.tobytes(); blob+=b'\0'*(-len(blob)%4)
h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*(-(len(h)+4)%4); open(D+f'/../../assets/guns/{id}.bin','wb').write(struct.pack('<I',len(h))+h+blob)
say('DONE view',tri,'tris',sum(len(v[2]) for v in view),'verts; world',sum(len(v[3]) for v in world),'tris;',len(blob)//1024,'KB', 'fill %.0f%%'%(100*(mid[...,1]>.5).mean()))
