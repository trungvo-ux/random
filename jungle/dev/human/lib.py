import bpy, bmesh, numpy as np, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
W='/opt/jungle/work/human/'; OUT='/opt/jungle/work/human/src/'
def imp(n):
    before=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=OUT+n+'.glb',merge_vertices=True)
    new=[o for o in bpy.data.objects if o not in before]; m=[o for o in new if o.type=='MESH' and len(o.data.vertices)>100][0]; a=[o for o in new if o.type=='ARMATURE'][0]
    for o in new:
        if o not in (m,a): bpy.data.objects.remove(o)
    return m,a
def cos(o):
    c=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('co',c); return c.reshape(-1,3)
def setcos(o,c): o.data.vertices.foreach_set('co',np.asarray(c).ravel()); o.data.update()
def smooth(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def only(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def split(o):
    """separate by material -> dict name->object"""
    only(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.separate(type='MATERIAL'); bpy.ops.object.mode_set(mode='OBJECT')
    r={}
    for x in list(bpy.context.selected_objects):
        n=x.data.materials[0].name if len(x.data.materials) else x.name; n=n.split('.')[0]; x.name=n; r[n]=x
    return r
def cut(o,keep):
    """keep faces where keep(centre xyz array)->bool"""
    c=np.empty(len(o.data.polygons)*3); o.data.polygons.foreach_get('center',c); k=keep(c.reshape(-1,3)); bm=bmesh.new(); bm.from_mesh(o.data); bm.faces.ensure_lookup_table()
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if not k[f.index]],context='FACES'); bm.to_mesh(o.data); bm.free(); o.data.update()
def bisect(o,co,no,clear=True):
    """cut by plane, removing the side the normal points to"""
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],dist=1e-5,plane_co=co,plane_no=no,clear_outer=clear); bm.to_mesh(o.data); bm.free(); o.data.update()
def bvh(*os):
    v=[];f=[]
    for o in os:
        n=len(v); v+= [tuple(x) for x in cos(o)]; f+=[[i+n for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(v,f)
def mesh(name,v,f,uv=None,mat=None,smooth_=True):
    m=bpy.data.meshes.new(name); m.from_pydata([tuple(map(float,x)) for x in v],[],[tuple(int(i) for i in x) for x in f]); 
    if uv is not None:
        l=m.uv_layers.new(name='UVMap')
        for p in m.polygons:
            for li,vi in zip(p.loop_indices,p.vertices): l.data[li].uv=uv[li] if len(uv)==len(m.loops) else uv[vi]
    if smooth_: m.polygons.foreach_set('use_smooth',[True]*len(m.polygons))
    o=bpy.data.objects.new(name,m); bpy.context.scene.collection.objects.link(o)
    if mat: o.data.materials.append(mat)
    return o
def grid_faces(nu,nv,cu=False,cv=False):
    """vertex index = i*nv+j ; i along u"""
    F=[]
    for i in range(nu if cu else nu-1):
        for j in range(nv if cv else nv-1):
            a=i*nv+j; b=((i+1)%nu)*nv+j; c=((i+1)%nu)*nv+(j+1)%nv; d=i*nv+(j+1)%nv; F.append((a,b,c,d))
    return F
def recalc(o):
    bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(o.data); bm.free(); o.data.update()
def noise3(p,seed=0,scale=1.,oct=3):
    from mathutils import noise
    return np.array([noise.fractal(Vector((x[0]*scale+seed*13.7,x[1]*scale-seed*5.1,x[2]*scale+seed*2.3)),1.,2.,oct) for x in p])
def frame_path(P,up):
    """tangent, side and normal for a polyline; `up` (n,3) is the wanted outward normal"""
    P=np.asarray(P); T=np.gradient(P,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; U=np.asarray(up)-T*np.sum(np.asarray(up)*T,1)[:,None]; U/=np.linalg.norm(U,axis=1)[:,None]; return T,np.cross(T,U),U
def ribbon(name,P,up,w,t,mat=None,bevel=.25,wfun=None):
    """flat strap with rounded edges along P. up = outward normals"""
    T,S,U=frame_path(P,up); n=len(P); prof=[(-.5,-.5),(-.5-0,.1),(-.5+.09,.5),(-.2,.56),(.2,.56),(.5-.09,.5),(.5,.1),(.5,-.5)]; V=[]
    for i in range(n):
        ww=w*(wfun(i/(n-1)) if wfun else 1)
        for a,b in prof: V.append(P[i]+S[i]*a*ww+U[i]*b*t)
    k=len(prof); F=grid_faces(n,k,False,True); F+= [tuple(range(k))[::-1], tuple(range((n-1)*k,n*k))]; o=mesh(name,V,F,None,mat); recalc(o); return o
def tube(name,P,r,k=8,mat=None,up=(0,0,1),closed=False):
    P=np.asarray(P); T,S,U=frame_path(P,np.tile(np.array(up,float),(len(P),1))+np.random.RandomState(1).rand(len(P),3)*1e-3); V=[]
    for i in range(len(P)):
        for j in range(k): a=j/k*2*math.pi; rr=r[i] if hasattr(r,'__len__') else r; V.append(P[i]+(S[i]*math.cos(a)+U[i]*math.sin(a))*rr)
    F=grid_faces(len(P),k,closed,True); 
    if not closed: F+=[tuple(range(k))[::-1],tuple(range((len(P)-1)*k,len(P)*k))]
    o=mesh(name,V,F,None,mat); recalc(o); return o
def join(name,os):
    only(os[0]); [o.select_set(True) for o in os]; bpy.context.view_layer.objects.active=os[0]; bpy.ops.object.join(); os[0].name=name; return os[0]
def resample(P,n):
    P=np.asarray(P,float); d=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; s=np.linspace(0,d[-1],n); return np.stack([np.interp(s,d,P[:,k]) for k in range(3)],1)
def smoothp(P,it=2):
    P=np.array(P,float)
    for _ in range(it): P[1:-1]=(P[:-2]+2*P[1:-1]+P[2:])/4
    return P
def subdiv(o,l=1):
    only(o); m=o.modifiers.new('s','SUBSURF'); m.levels=l; m.render_levels=l; bpy.ops.object.modifier_apply(modifier='s')
def tris(o): return sum(len(p.vertices)-2 for p in o.data.polygons)
