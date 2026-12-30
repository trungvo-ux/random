# high.npz -> a clean hero mesh with charts and UVs, and two lighter ones that share its UVs.
import sys; sys.path.insert(0,__file__.rsplit('/',1)[0]); import bpy, bmesh, numpy as np, time
from sculpt import HX,EYE,ER,squash,slim
W='/opt/jungle/work_cats/'; t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def mk(v,f,name):
    me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.astype(np.float32).ravel()); n=len(f); me.loops.add(n*3); me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*3,3)); me.update(calc_edges=True)
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); return o
def arr(me):
    v=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',v); f=np.empty(len(me.loops),np.int32); me.loops.foreach_get('vertex_index',f); return v.reshape(-1,3),f.reshape(-1,3)
def apply(o,**mods):
    for k,(ty,kw) in mods.items():
        m=o.modifiers.new(k,ty); [setattr(m,a,b) for a,b in kw.items()]
    me=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); old=o.data; o.data=me; bpy.data.meshes.remove(old); return o
d=np.load(W+'high.npz'); v,f=d['v'],d['f']; print(len(v),len(f))
from scipy.sparse import coo_matrix, diags
def lap(n,f):
    e=np.concatenate([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); A=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1; return diags(1/np.maximum(np.asarray(A.sum(1)).ravel(),1))@A
A=lap(len(v),f)
for l in (.5,-.52)*3: v=v+l*(A@v-v)            # takes the grid's stair steps off without shrinking
v=v.astype(np.float32); fn=np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]]); n=np.zeros_like(v); [np.add.at(n,f[:,i],fn) for i in range(3)]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12; np.savez(W+'smooth.npz',v=v,f=f,n=n)
o=mk(v,f,'cat'); g=o.vertex_groups.new(name='g')
apply(o,a=('DECIMATE',dict(ratio=160000/len(f)))); V,F=arr(o.data); print('160k',len(F),time.time()-t0)
# more triangles where the eye goes: face and paws resist the collapse
apply(o,a=('DECIMATE',dict(ratio=34000/len(F),use_symmetry=False))); V,F=arr(o.data); print('hero',len(V),len(F),time.time()-t0)
np.savez(W+'hero.npz',v=V,f=F)
h=(V[F].mean(1)[:,2]>.55)&(V[F].mean(1)[:,1]>.5); p=V[F].mean(1)[:,1]<.09; print('head tris',h.sum(),'paw tris',p.sum())
