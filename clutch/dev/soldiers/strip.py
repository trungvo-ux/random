import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
f,out=sys.argv[1:3]; names=sys.argv[3:]; n=7
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; bpy.ops.import_scene.gltf(filepath=f); arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
for o in bpy.data.objects:
    if o.name.startswith('Icosphere'): o.hide_render=True
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.type='ORTHO'; cam.ortho_scale=3; co.location=(-6,-3,2.0); co.rotation_euler=(math.radians(80),0,math.radians(-63))
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[1].default_value=1
s=bpy.data.lights.new('s','SUN'); s.energy=3; so=bpy.data.objects.new('s',s); so.rotation_euler=(.7,0,-.7); sc.collection.objects.link(so); bpy.ops.mesh.primitive_plane_add(size=20)
sc.render.engine='CYCLES'; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.cycles.samples=2; sc.cycles.use_denoising=False; sc.cycles.max_bounces=1; sc.render.resolution_x=200; sc.render.resolution_y=130; sc.render.use_persistent_data=True
from PIL import Image,ImageDraw
S=Image.new('RGB',(200*n,130*len(names)))
for r,nm in enumerate(names):
    a=bpy.data.actions.get(nm) or [x for x in bpy.data.actions if x.name.startswith(nm)][0]
    for t in arm.animation_data.nla_tracks: t.mute=True
    arm.animation_data.action=a
    try: arm.animation_data.action_slot=a.slots[0]
    except Exception as e: print(e)
    f0,f1=a.frame_range
    for c in range(n):
        sc.frame_set(int(f0+(f1-f0)*c/(n-1))); sc.render.filepath='/tmp/_s.png'; bpy.ops.render.render(write_still=True); im=Image.open('/tmp/_s.png').convert('RGB'); S.paste(im,(200*c,130*r))
    ImageDraw.Draw(S).text((4,130*r+4),nm+' %.1f'%(f1-f0),fill=(255,0,0))
S.save(out)
