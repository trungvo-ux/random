# view.py file.blend out.png "yaw,pitch;..." cx cy cz size [clay] : quick Cycles contact sheet of a build stage
import bpy,sys,math,mathutils,numpy as np
from PIL import Image
a=sys.argv; bpy.ops.wm.open_mainfile(filepath=a[1]); s=bpy.context.scene; C=mathutils.Vector(tuple(map(float,a[4:7]))); size=float(a[7]); clay=len(a)>8 and a[8]=='clay'; hide=a[9].split(',') if len(a)>9 else []
s.render.engine='CYCLES'; s.cycles.samples=16; s.cycles.use_denoising=True; s.render.threads_mode='FIXED'; s.render.threads=2; s.render.resolution_x=700; s.render.resolution_y=800; s.view_settings.view_transform='AgX'; s.view_settings.look='AgX - Medium High Contrast'
w=bpy.data.worlds.new('w'); s.world=w; w.node_tree.nodes['Background'].inputs[0].default_value=(.42,.52,.55,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); s.collection.objects.link(co); s.camera=co; c.lens=75; l=bpy.data.lights.new('s','SUN'); l.energy=5; l.color=(1,.88,.72); l.angle=.03; lo=bpy.data.objects.new('s',l); s.collection.objects.link(lo)
for o in s.objects:
  if o.name.split('.')[0] in hide: o.hide_render=True
if clay:
  m=bpy.data.materials.new('clay'); m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.42,.4,.36,1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.7
  for o in s.objects:
    if o.type=='MESH': o.data.materials.clear(); o.data.materials.append(m)
ims=[]
for v in a[3].split(';'):
  y,p=map(lambda q:math.radians(float(q)),v.split(',')); d=size*75/36*(1.0); D=mathutils.Vector((math.sin(y)*math.cos(p),-math.cos(y)*math.cos(p),math.sin(p))); co.location=C+D*d; co.rotation_euler=(-D).to_track_quat('-Z','Y').to_euler()
  L=mathutils.Vector((math.sin(y+.9),-math.cos(y+.9),.9)); lo.rotation_euler=(-L).to_track_quat('-Z','Y').to_euler(); s.render.filepath='/opt/jungle/work/human/_v.png'; bpy.ops.render.render(write_still=True); ims.append(np.array(Image.open('/opt/jungle/work/human/_v.png').convert('RGB')))
Image.fromarray(np.concatenate(ims,1)).save(a[2])
