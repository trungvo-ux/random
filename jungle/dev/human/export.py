# Stage 5: join by material zone, export hero and LOD glb (no materials, no images)
import sys; sys.path.insert(0,'/home/user/random/jungle/dev/human')
from lib import *
bpy.ops.wm.open_mainfile(filepath=W+'low.blend'); O=bpy.data.objects; arm=O['Armature']
def remap(o,x,y,s):
    u=o.data.uv_layers[0]; a=np.empty(len(u.data)*2); u.data.foreach_get('uv',a); a=a.reshape(-1,2); a[:,0]=x+a[:,0]*s; a[:,1]=1-(y+(1-a[:,1])*s); u.data.foreach_set('uv',a.ravel()); u.name='UVMap'
remap(O['Hair'],0,0,.75); remap(O['Eyebrows'],.75,0,.25); remap(O['Eyelashes'],.75,.25,.25); O['Eyes'].data.uv_layers[0].name='UVMap'
for n in('Hair','Eyebrows','Eyelashes','Eyes'): O[n].name='low_'+n
G={'head':['Head'],'arms':['Arms'],'cloth':['Outfit','Cuffs','PocketsC','Scarf'],'hat':['Hat','HatBand'],'cards':['Hair','Eyebrows','Eyelashes'],'eyes':['Eyes']}
used=sum(G.values(),[]); G['gear']=[o.name[4:] for o in O if o.name.startswith('low_') and o.name[4:] not in used]
for n,p in G.items():
    j=join(n,[O['low_'+x] for x in p]); j.data.materials.clear(); j.parent=arm; j.data.polygons.foreach_set('use_smooth',[True]*len(j.data.polygons))
    if 'custom_normal' in j.data.attributes: j.data.attributes.remove(j.data.attributes['custom_normal'])
    j.modifiers.clear(); j.modifiers.new('Armature','ARMATURE').object=arm; bpy.ops.object.vertex_group_limit_total(limit=4)
for o in list(O):
    if o.type=='MESH' and o.name not in G: O.remove(o)
arm.animation_data_clear()
def out(f,names):
    bpy.ops.object.select_all(action='DESELECT'); arm.select_set(True); [O[n].select_set(True) for n in names]
    bpy.ops.export_scene.gltf(filepath=W+f,export_format='GLB',use_selection=True,export_animations=False,export_image_format='NONE',export_materials='NONE',export_yup=True,export_apply=False,export_skins=True,export_def_bones=False)
out('hero_raw.glb',list(G)); print({n:tris(O[n]) for n in G},sum(tris(O[n]) for n in G))
R={'head':1300,'arms':1700,'cloth':3200,'gear':3600,'hat':500,'cards':500,'eyes':160}
for n,t in R.items():
    o=O[n]; only(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,t/tris(o)); m.use_collapse_triangulate=True; bpy.ops.object.modifier_move_up(modifier='d'); bpy.ops.object.modifier_apply(modifier='d')
out('lod_raw.glb',list(G)); print('lod',{n:tris(O[n]) for n in G},sum(tris(O[n]) for n in G))
