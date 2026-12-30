# clay / textured previews through Cycles. usage: render(meshes, views, out)
import bpy, numpy as np, math
from mathutils import Vector
def scene(res=(620,420),spp=12):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=spp; sc.cycles.use_denoising=True; sc.render.threads_mode='FIXED'; sc.render.threads=2
    sc.render.resolution_x,sc.render.resolution_y=res; sc.view_settings.view_transform='AgX'
    w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.62,.68,1); w.node_tree.nodes['Background'].inputs[1].default_value=.7
    l=bpy.data.lights.new('s','SUN'); l.energy=3.2; l.angle=.05; o=bpy.data.objects.new('s',l); sc.collection.objects.link(o); o.rotation_euler=(math.radians(48),math.radians(0),math.radians(50)); return sc
# we keep game axes (y up): camera maths handles it
def mesh(v,f,smooth=True,color=(.42,.36,.30),rough=.6,name='m'):
    me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',np.stack([v[:,0],-v[:,2],v[:,1]],1).astype(np.float32).ravel())
    n=len(f); me.loops.add(n*3); me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel()); me.polygons.add(n); me.polygons.foreach_set('loop_start',np.arange(0,n*3,3)); 
    if smooth: me.polygons.foreach_set('use_smooth',np.ones(n,bool))
    me.update(calc_edges=True); o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    m=bpy.data.materials.new(name); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*color,1); b.inputs['Roughness'].default_value=rough; me.materials.append(m); return o
def shoot(eye,at,out,ortho=None,lens=85):
    sc=bpy.context.scene; c=sc.camera
    if not c: cd=bpy.data.cameras.new('c'); c=bpy.data.objects.new('c',cd); sc.collection.objects.link(c); sc.camera=c
    g=lambda p: Vector((p[0],-p[2],p[1])); e,a=g(eye),g(at); c.location=e; c.rotation_euler=(a-e).to_track_quat('-Z','Y').to_euler(); c.data.lens=lens
    if ortho: c.data.type='ORTHO'; c.data.ortho_scale=ortho
    else: c.data.type='PERSP'
    c.data.clip_start=.01; sc.render.filepath=out; bpy.ops.render.render(write_still=True)
def sheet(files,out,cols=2):
    from PIL import Image
    im=[Image.open(f).convert('RGB') for f in files]; w,h=im[0].size; r=(len(im)+cols-1)//cols; s=Image.new('RGB',(w*cols,h*r))
    for i,m in enumerate(im): s.paste(m,((i%cols)*w,(i//cols)*h))
    s.save(out)
