# Shared by all stages: load a generated body, unify the eye height, split by material, find garment pieces.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
W='/opt/jungle/work/soldiers/'; EYE=1.63
def load(n):
    m,a=[None]*2; b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=W+'src/'+n+'.glb',merge_vertices=True); new=[o for o in bpy.data.objects if o not in b]
    a=[o for o in new if o.type=='ARMATURE'][0]; ms=[o for o in new if o.type=='MESH' and not o.name.startswith('Icosphere')]
    for o in new:
        if o not in ms+[a]: bpy.data.objects.remove(o)
    ims={}; D={}
    for m in ms:
        for mt in m.data.materials:
            if mt and mt.use_nodes:
                for nd in mt.node_tree.nodes:
                    if nd.type=='BSDF_PRINCIPLED' and nd.inputs['Base Color'].links:
                        q=nd.inputs['Base Color'].links[0].from_node
                        while q.type!='TEX_IMAGE' and any(i.links for i in q.inputs): q=[i for i in q.inputs if i.links][0].links[0].from_node
                        if q.type=='TEX_IMAGE': ims[mt.name.split('.')[0]]=q.image
        if len(m.data.materials)>1: D.update(split(m))
        else: D[m.data.materials[0].name.split('.')[0] if len(m.data.materials) else m.name]=m
    if 'Eyes' in D: e=cos(D['Eyes']); k=EYE/((e[:,2].max()+e[:,2].min())/2)
    else: k=None
    return a,D,ims,k
def rescale(a,D,k):
    a.name='Armature'; a.animation_data_clear()
    for o in D.values():
        mw=np.array(o.matrix_world); c=cos(o); setcos(o,(c@mw[:3,:3].T+mw[:3,3])*k); o.parent=None; o.matrix_world.identity(); o.data.validate()
    aw=a.matrix_world.copy(); only(a); a.parent=None; bpy.ops.object.mode_set(mode='EDIT')
    for b in a.data.edit_bones: b.use_connect=False
    R={b.name:((aw@b.head)*k,(aw@b.tail)*k) for b in a.data.edit_bones}
    for b in a.data.edit_bones: b.head,b.tail=R[b.name]
    bpy.ops.object.mode_set(mode='OBJECT'); a.matrix_world.identity(); return a
def comps(o):
    """connected components -> label per vertex"""
    n=len(o.data.vertices); e=np.empty(len(o.data.edges)*2,int); o.data.edges.foreach_get('vertices',e); e=e.reshape(-1,2)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    return connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),(n,n)))[1]
def nrm(o): n=np.empty(len(o.data.vertices)*3); o.data.vertices.foreach_get('normal',n); return n.reshape(-1,3)
def new_scene(): bpy.ops.wm.read_factory_settings(use_empty=True); s=bpy.context.scene; s.render.threads_mode='FIXED'; s.render.threads=2; return s
