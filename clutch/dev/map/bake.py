# Bakes sky + bounced sun for the map in Cycles (no direct sun): walls and floors into lightmap pages, props into their vertices. Numbers for sun and sky follow dev/light/NOTES.md.
#   bake.py [samples] ; reads work/map/geo.npz, writes assets/map/lm<i>.webp (sqrt of L / RANGE) and work/map/vlight.npy
import sys, os, json, time, numpy as np, bpy
from PIL import Image
from scipy import ndimage as nd
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from prims import LAYERS
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); W = '/opt/jungle/work/map/'; OUT = ROOT + '/assets/map/'; SPP = int(sys.argv[1]) if len(sys.argv) > 1 else 48; RANGE = 2.5; T0 = time.time(); say = lambda *a: print(f'{time.time() - T0:6.1f}', *a, flush=True)
G = np.load(W + 'geo.npz'); man = json.load(open(OUT + 'map.json')); sun = np.array(json.load(open(W + 'layout.json'))['sun'], float); sun /= np.linalg.norm(sun); P, N, T, UV, PG, CO, KD = (G[k] for k in ('p', 'n', 't', 'uv1', 'page', 'col', 'kind'))
lin = lambda s: np.where(s <= .04045, s / 12.92, ((s + .055) / 1.055) ** 2.4)
MEAN = np.array([lin(np.asarray(Image.open(f'{OUT}t/{n}_c.webp').resize((64, 64), Image.BOX), float) / 255).mean((0, 1)) for n in LAYERS]); la = (CO[:, 4] % 16).astype(int).clip(0, 14); lb = (CO[:, 4] // 16).astype(int).clip(0, 14); amt = np.clip(CO[:, 3:4] - .08, 0, .7); alb = np.clip(MEAN[la] * CO[:, :3] * 1.25 * (1 - amt) + MEAN[lb] * amt, 0, .85)
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.render.threads_mode = 'FIXED'; sc.render.threads = int(os.environ.get('THREADS', 2)); sc.cycles.samples = SPP; sc.cycles.max_bounces = 4; sc.cycles.diffuse_bounces = 4; sc.cycles.sample_clamp_indirect = 6; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.render.bake.margin = 0
def mat(name, img=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); o = t.nodes.new('ShaderNodeOutputMaterial'); d = t.nodes.new('ShaderNodeBsdfDiffuse'); a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'alb'; t.links.new(a.outputs[0], d.inputs[0]); t.links.new(d.outputs[0], o.inputs[0])
    if img: i = t.nodes.new('ShaderNodeTexImage'); i.image = img; t.nodes.active = i
    return m
def mesh(name, sel, img=None):
    u = np.unique(T[sel]); re = -np.ones(len(P), np.int64); re[u] = np.arange(len(u)); t = re[T[sel]]; p = P[u][:, [0, 2, 1]] * [1, -1, 1]; me = bpy.data.meshes.new(name); me.vertices.add(len(u)); me.vertices.foreach_set('co', p.astype(np.float32).ravel()); k = len(t); me.loops.add(k * 3); me.loops.foreach_set('vertex_index', t.astype(np.int32).ravel()); me.polygons.add(k); me.polygons.foreach_set('loop_start', np.arange(0, k * 3, 3, dtype=np.int32)); me.polygons.foreach_set('loop_total', np.full(k, 3, np.int32)); me.update(calc_edges=True)
    c = me.color_attributes.new('alb', 'FLOAT_COLOR', 'POINT'); c.data.foreach_set('color', np.concatenate([alb[u], np.ones((len(u), 1))], 1).astype(np.float32).ravel()); n = N[u][:, [0, 2, 1]] * [1, -1, 1]; me.normals_split_custom_set_from_vertices(n.astype(np.float32)); l = me.uv_layers.new(name='lm'); l.data.foreach_set('uv', UV[u][t.ravel()].astype(np.float32).ravel()); me.materials.append(mat(name, img)); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o, u
kt, pt = KD[T[:, 0]], PG[T[:, 0]]; pages = man['pages']; SZ = int(os.environ.get('LM', 1024)); imgs = [bpy.data.images.new(f'lm{i}', SZ, SZ, float_buffer=True, alpha=True) for i in range(pages)]; sh = [mesh(f'shell{i}', (kt == 0) & (pt == i), imgs[i])[0] for i in range(pages)]; props, pu = mesh('props', (kt == 1) | (kt == 2)); palm, au = mesh('palm', kt == 4); deco, du = mesh('decal', kt == 3); deco.visible_diffuse = deco.visible_shadow = False
s = bpy.data.lights.new('sun', 'SUN'); s.energy = 15.5; s.color = (1, .832, .60); s.angle = np.radians(1.2); so = bpy.data.objects.new('sun', s); from mathutils import Vector; so.rotation_euler = Vector((sun[0], -sun[2], sun[1])).to_track_quat('Z', 'Y').to_euler(); sc.collection.objects.link(so)
w = bpy.data.worlds.new('sky'); sc.world = w; w.use_nodes = True; t = w.node_tree; bg = next(n for n in t.nodes if n.type == 'BACKGROUND'); ge = t.nodes.new('ShaderNodeNewGeometry'); se = t.nodes.new('ShaderNodeSeparateXYZ'); mp = t.nodes.new('ShaderNodeMath'); mp.operation = 'ARCSINE'; rm = t.nodes.new('ShaderNodeMapRange'); rm.inputs[1].default_value = -.05; rm.inputs[2].default_value = np.pi / 2; cr = t.nodes.new('ShaderNodeValToRGB'); ne = t.nodes.new('ShaderNodeMath'); ne.operation = 'MULTIPLY'; ne.inputs[1].default_value = -1
t.links.new(ge.outputs['Incoming'], se.inputs[0]); t.links.new(se.outputs[2], ne.inputs[0]); t.links.new(ne.outputs[0], mp.inputs[0]); t.links.new(mp.outputs[0], rm.inputs[0]); t.links.new(rm.outputs[0], cr.inputs[0]); t.links.new(cr.outputs[0], bg.inputs[0]); e = cr.color_ramp.elements; f = lambda d: (np.radians(d) + .05) / (np.pi / 2 + .05)
e[0].position = 0; e[0].color = (.35, .27, .18, 1); e[1].position = 1; e[1].color = (.28, .52, 1.08, 1)
for d, c in ((-1, (.35, .27, .18)), (0, (1.15, 1.15, 1.15)), (15, (.80, 1.0, 1.35)), (45, (.42, .68, 1.22))): q = e.new(f(d)); q.color = (*c, 1)
bpy.context.view_layer.update(); say('scene', len(P), 'verts')
def bake(o, sky, vert=False, spp=None):
    """sky True: light straight from the sky; False: everything that has bounced, sun included"""
    so.hide_render = sky; bg.inputs[1].default_value = 1.; sc.cycles.samples = spp or SPP; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    if vert:
        if 'bk' not in o.data.color_attributes: o.data.color_attributes.new('bk', 'FLOAT_COLOR', 'POINT')
        o.data.color_attributes.active_color = o.data.color_attributes['bk']
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT'} if sky else {'INDIRECT'}, target='VERTEX_COLORS' if vert else 'IMAGE_TEXTURES', use_clear=True, margin=0)
    if vert: a = np.empty(len(o.data.vertices) * 4, np.float32); o.data.color_attributes['bk'].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3]
    a = np.empty(SZ * SZ * 4, np.float32); im = o.data.materials[0].node_tree.nodes.active.image; im.pixels.foreach_get(a); return a.reshape(SZ, SZ, 4).copy()
vl = np.zeros((len(P), 4), np.uint8); vl[:, 3] = 255; enc = lambda L: np.sqrt(np.clip(L / RANGE, 0, 1))
if '--no-props' not in sys.argv:
    for o, u in ((props, pu), (deco, du), (palm, au)):
        if len(u): L = bake(o, True, True, SPP) + bake(o, False, True, SPP); vl[u, :3] = np.round(enc(L) * 255); say(o.name, 'vertices', L.mean(0).round(3))
    np.save(W + 'vlight.npy', vl)
if '--no-shell' not in sys.argv:
    for i, o in enumerate(sh): a = bake(o, True, spp=max(8, SPP // 2)); say(o.name, 'sky'); b = bake(o, False); say(o.name, 'bounce'); np.savez(W + f'lm{i}.npz', L=(a[..., :3] + b[..., :3]).astype(np.float32), c=a[..., 3] > .5)
