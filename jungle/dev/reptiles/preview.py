"""quick clay render of a (half) mesh: preview.py in.npz out.png view [mirror]"""
import sys, math, bpy, numpy as np, mathutils
src, out, views = sys.argv[1], sys.argv[2], sys.argv[3].split(','); d = np.load(src); V, F = d['v'], d['f']; W, H = 900, 500
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = 12; S.cycles.use_denoising = False; S.render.threads_mode = 'FIXED'; S.render.threads = 3; S.render.resolution_x = W; S.render.resolution_y = H
def add(v, f): 
    me = bpy.data.meshes.new('m'); me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], f.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(f)); o = bpy.data.objects.new('m', me); S.collection.objects.link(o); m = bpy.data.materials.new('c'); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.22, .21, .19, 1); b.inputs['Roughness'].default_value = .42; me.materials.append(m)
add(V, F)
if len(sys.argv) > 4: add(V * [-1, 1, 1], F[:, ::-1])
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.35, .4, .45, 1)
l = bpy.data.lights.new('s', 'SUN'); l.energy = 4; l.angle = .05; o = bpy.data.objects.new('s', l); o.rotation_euler = (.75, .5, .4); S.collection.objects.link(o)
VIEW = dict(side=((5.6, .55, -.55), (0, .24, -.55), 42), top=((0.01, 5.6, -.55), (0, 0, -.55), 42), q=((2.2, 1.1, 2.6), (.0, .2, .3), 42), head=((.75, .55, 1.85), (.05, .23, 1.12), 34), headside=((1.3, .30, 1.15), (0, .22, 1.12), 32), headtop=((0.001, 1.4, 1.12), (0, .2, 1.12), 32), headfront=((.12, .36, 2.3), (0, .23, 1.2), 25), back=((.9, 1.1, -.1), (.05, .35, .15), 42), tail=((1.2, .8, -1.7), (0, .2, -1.1), 42), foot=((.95, .45, -.05), (.35, .06, -.25), 32), hand=((.85, .4, 1.0), (.36, .06, .5), 32), rear=((1.6, .8, -1.6), (0.1, .2, -.3), 42), eye=((.32, .42, 1.25), (.05, .33, 1.09), 32), mouth=((.35, .22, 1.8), (0, .18, 1.15), 32))
from PIL import Image; ims = []
for n in views:
    e, t, fov = VIEW[n]; c = bpy.data.cameras.new('c'); c.angle = math.radians(fov); c.clip_start = .01; o = bpy.data.objects.new('c', c); a = mathutils.Vector((e[0], -e[2], e[1])); b = mathutils.Vector((t[0], -t[2], t[1])); o.location = a; o.rotation_euler = (b - a).to_track_quat('-Z', 'Y' if n not in ('top', 'headtop') else 'X').to_euler(); S.collection.objects.link(o); S.camera = o; S.render.filepath = '/opt/jungle/rept/out/_p.png'; bpy.ops.render.render(write_still=True); ims.append(Image.open('/opt/jungle/rept/out/_p.png').convert('RGB'))
cols = 1 if len(ims) == 1 else 2; r = -(-len(ims) // cols); I = Image.new('RGB', (W * cols, H * r)); [I.paste(im, ((i % cols) * W, (i // cols) * H)) for i, im in enumerate(ims)]; I.save(out)
