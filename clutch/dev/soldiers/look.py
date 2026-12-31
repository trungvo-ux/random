# Quick contact sheet of GLBs: look.py out.png a.glb b.glb ...   [env YAW=deg, Z=centre height, H=frame height, W=tile px]
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
out,fs=sys.argv[1],sys.argv[2:]; E=lambda k,d:float(os.environ.get(k,d)); yaw=math.radians(E('YAW',25)); H=E('H',2.0); Z=E('Z',.93); PX=int(E('W',300)); SP=E('SP',.95)
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
for i,f in enumerate(fs):
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); 
    e=bpy.data.objects.new('e',None); sc.collection.objects.link(e)
    for o in bpy.data.objects:
        if o not in b and o!=e and o.parent is None: o.parent=e
        if o not in b and o.type=='MESH' and o.name.startswith('Icosphere'): o.hide_render=True
    e.location=((i-(len(fs)-1)/2)*SP,0,0); e.rotation_euler=(0,0,yaw)
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.type='ORTHO'; w=SP*len(fs); cam.ortho_scale=max(w,H); co.location=(0,-6,Z); co.rotation_euler=(math.pi/2,0,0)
wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(.55,.65,.8,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.9
s=bpy.data.lights.new('s','SUN'); s.energy=4; s.angle=.02; s.color=(1,.88,.7); so=bpy.data.objects.new('s',s); so.rotation_euler=(math.radians(50),0,math.radians(-40)); sc.collection.objects.link(so)
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.cycles.samples=int(E('S',12)); sc.cycles.use_denoising=True; sc.cycles.max_bounces=3; sc.view_settings.view_transform='AgX'
sc.render.resolution_x=int(PX*w/H*1.0); sc.render.resolution_y=PX; sc.render.filepath=os.path.abspath(out); bpy.ops.render.render(write_still=True)
