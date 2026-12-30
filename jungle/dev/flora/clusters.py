# Renders branch sprays (built from the same painted leaves) into a 3x3 cluster atlas with Cycles: colour, normal, cut-out.
import bpy, sys
from meshlib import *
import plants
from PIL import Image
from scipy import ndimage as ndi
OUT = os.path.join(HERE, '../../assets/flora/'); N = 3; S = 2048; T = S // N - 2; TMP = '/tmp/flora/cl/'; os.makedirs(TMP, exist_ok=True)
def spray(seed, names, ll, gap, nb=9, L=1.0, sub=.55, spread=.95, droop=.12, keep=.96, wmul=1.05, second=True):
    r = np.random.default_rng(seed); M = Mesh(); s = np.linspace(0, 1, 9); P = np.stack([.05 * np.sin(s * 5 + seed), .02 * np.sin(s * 3), -s * L * .92], 1); plants.leafy(M, r, 0, P, names, ll, gap, (0, 1), rad=.010, start=.3, ao=(.6, 1), droop=droop, keep=keep, wmul=wmul)
    for i in range(nb):
        t = .10 + .82 * (i + .5) / nb; b = np.array([np.interp(t, s, P[:, c]) for c in range(3)]); sg = 1 if i % 2 else -1; l = L * sub * (1.05 - .62 * t) * (.85 + .3 * r.random()); az = PI - sg * (spread - .35 * t + r.normal() * .1); Q = arc(b + V(0, r.normal() * .05, 0), az, r.normal() * .22, l, .25, 6, 1.2, sg * .35); plants.leafy(M, r, 0, Q, names, ll, gap, (0, 1), rad=.006, start=.12, ao=(.5, 1), droop=droop, keep=keep, wmul=wmul)
        if second and l > .28:
            for sj in (-1, 1): u = np.linspace(0, 1, 7); m = .4 + .2 * r.random(); b2 = np.array([np.interp(m, u, Q[:, c]) for c in range(3)]); plants.leafy(M, r, 0, arc(b2 + V(0, r.normal() * .06, 0), az + sj * .8, r.normal() * .3, l * .5, .3, 4), names, ll, gap, (0, 1), rad=.004, start=.1, ao=(.5, 1), droop=droop, keep=keep, wmul=wmul)
    return M
def mimosa(seed):
    r = np.random.default_rng(seed); M = Mesh(); s = np.linspace(0, 1, 9); P = np.stack([.05 * np.sin(s * 5), 0 * s, -s * .95], 1); tube(M, P, np.linspace(.010, .004, 9), 5, rect='twig')
    for i in range(15): t = .12 + .86 * (i + .5) / 15; b = np.array([np.interp(t, s, P[:, c]) for c in range(3)]); sg = 1 if i % 2 else -1; l = .50 * (1.1 - .5 * t) * (.85 + .3 * r.random()); leaf(M, 'treefern', arc(b + V(0, r.normal() * .06, 0), PI - sg * (1.0 - .5 * t + r.normal() * .15), r.normal() * .2, l, .3, 5), V(1, 0, .2), width=l * .52, cols=2, fold=.12, hue=np.clip(.6 + r.normal() * .2, 0, 1), ao=(.6, 1))
    return M
def fan(seed, name, n, L, w, sp=2.6):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range(n): a = (i / (n - 1) - .5) * sp; leaf(M, name, arc(V(0, r.normal() * .05, -.02), PI + a + r.normal() * .06, .1 + r.normal() * .2, L * (1 - .25 * abs(a) / sp * 2), .5, 7, 1.2, -a * .25), V(np.cos(a), 0, np.sin(a)), width=w, cols=2, fold=.2, hue=np.clip(.5 + r.normal() * .2, 0, 1), ao=(.4, 1))
    return M
def hanging(seed, moss=False):
    r = np.random.default_rng(seed); M = Mesh()
    for i in range(26 if moss else 9):
        x = r.normal() * .17 if moss else (i / 8 - .5) * .78; h = (.35 + .6 * r.random()); k = 12; s = np.linspace(0, 1, k + 1); P = np.stack([x + .02 * np.sin(s * 7 + i), r.normal() * .05 + 0 * s, -.98 + h * s], 1)
        if moss:
            tube(M, P, .004, 4, rect='moss', vlen=.2, ao=(.6, 1))
            for j in range(70): t = r.random(); b = np.array([np.interp(t, s, P[:, c]) for c in range(3)]); leaf(M, 'moss', arc(b, r.normal() * .9, r.normal() * .4, .05 + .05 * r.random(), .3, 2), V(1, 0, .3), width=.005, cols=1, hue=r.random(), full=True, ao=(.6, 1))
        else: plants.leafy(M, r, 0, P, ('photo1', 'glossy2', 'photo2'), .10, .045, (0, 1), rad=.004, start=.03, ao=(.6, 1), droop=.1)
    return M
TILES = {
 'broadA': lambda: spray(1, ('photo1', 'photo2', 'glossy1'), .088, .021, nb=15, sub=.60), 'broadB': lambda: spray(2, ('glossy2', 'glossy1', 'young'), .115, .030, nb=13, sub=.60), 'broadC': lambda: spray(3, ('photo2', 'glossy3'), .080, .025, nb=14, keep=.8, sub=.6),
 'mimosa': lambda: mimosa(4), 'big': lambda: spray(5, ('glossy1', 'glossy3', 'glossy2'), .19, .058, nb=9), 'lance': lambda: spray(6, ('lance', 'lance', 'photo1'), .125, .028, nb=13),
 'vines': lambda: hanging(7), 'beard': lambda: hanging(8, True), 'palm': lambda: fan(9, 'palmfrond', 7, .95, .36) }
def scene():
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 20; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 12; sc.cycles.transparent_max_bounces = 40; sc.render.threads_mode = 'FIXED'; sc.render.threads = 2
    sc.render.resolution_x = sc.render.resolution_y = T; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'; sc.display_settings.display_device = 'sRGB'
    try: sc.sequencer_colorspace_settings.name = 'Raw'
    except Exception: pass
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.0; cam.location = (0, .5, 5); sc.collection.objects.link(cam); sc.camera = cam; return sc
def material(kind):
    m = bpy.data.materials.new(kind); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); A = lambda t, **k: [setattr(n := nt.nodes.new(t), a, b) for a, b in k.items()] and n or nt.nodes.new(t); ln = nt.links.new
    tc = A('ShaderNodeTexImage'); tc.image = bpy.data.images.load(OUT + 'leaf-c.webp', check_existing=True); tc.image.colorspace_settings.name = 'Non-Color'; tn = A('ShaderNodeTexImage'); tn.image = bpy.data.images.load(OUT + 'leaf-n.jpg', check_existing=True); tn.image.colorspace_settings.name = 'Non-Color'
    sp = A('ShaderNodeSeparateColor'); ln(tn.outputs[0], sp.inputs[0]); em = A('ShaderNodeEmission'); vc = A('ShaderNodeVertexColor'); vc.layer_name = 'col'
    if kind == 'c': mx = A('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; ln(tc.outputs[0], mx.inputs[6]); ln(vc.outputs[0], mx.inputs[7]); ln(mx.outputs[2], em.inputs[0])
    else: ln(vc.outputs[0], em.inputs[0])
    tr = A('ShaderNodeBsdfTransparent'); mix = A('ShaderNodeMixShader'); gt = A('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = .5; ln(sp.outputs[2], gt.inputs[0]); ln(gt.outputs[0], mix.inputs[0]); ln(tr.outputs[0], mix.inputs[1]); ln(em.outputs[0], mix.inputs[2]); o = A('ShaderNodeOutputMaterial'); ln(mix.outputs[0], o.inputs[0]); return m
def render(sc, M, name):
    p, n, u, c, i = M.cat(); bp = np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1); bn = np.stack([n[:, 0], -n[:, 2], n[:, 1]], 1); bn[bn[:, 2] < 0] *= -1; bn = unit(bn * [1, 1, 1.0]); lo, hi = p[:, 1].min(), p[:, 1].max()
    lit = (.62 + .38 * (p[:, 1] - lo) / (hi - lo)) * (.55 + .45 * c[:, 0]); h = (c[:, 3:4] - .5); tint = 1 + h * np.array([[.55, .22, -.1]])
    k = 1. if name in ('vines', 'beard') else 1.13; sc.camera.data.ortho_scale = k; sc.camera.location = (0, k / 2 - (.01 if k > 1 else 0), 5)
    for kind in 'cn':
        me = bpy.data.meshes.new(name); me.from_pydata(bp.tolist(), [], i.tolist()); uv = me.uv_layers.new(name='uv'); L = i.reshape(-1); uv.data.foreach_set('uv', np.stack([u[L, 0], 1 - u[L, 1]], 1).ravel()); v = np.ones((len(p), 4)); v[:, :3] = (np.clip(lit[:, None] * tint, 0, 1.3) if kind == 'c' else bn * .5 + .5)
        at = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT'); at.data.foreach_set('color', v.ravel()); ob = bpy.data.objects.new(name, me); me.materials.append(material(kind)); sc.collection.objects.link(ob); sc.render.filepath = TMP + f'{name}-{kind}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(ob)
if __name__ == '__main__':
    only = sys.argv[1:]; sc = None
    for n, f in TILES.items():
        if (only and n in only) or not os.path.exists(TMP + n + '-n.png'): sc = sc or scene(); render(sc, f(), n)
    C = np.zeros((S, S, 3)); NN = np.zeros((S, S, 3)); NN[..., 2] = 1; A = np.zeros((S, S)); rects = {}
    for k, n in enumerate(TILES):
        x, y = (k % N) * S // N + 1, (k // N) * S // N + 1; c = np.asarray(Image.open(TMP + n + '-c.png').convert('RGBA'), float) / 255; nn = np.asarray(Image.open(TMP + n + '-n.png').convert('RGBA'), float) / 255; a = c[..., 3]; a[:3] = a[-3:] = 0; a[:, :3] = a[:, -3:] = 0
        ix = ndi.distance_transform_edt(a < .9, return_distances=False, return_indices=True); s = np.s_[y:y + T, x:x + T]; d = ndi.distance_transform_edt(a < .5); C[s] = c[ix[0], ix[1], :3]; q = nn[ix[0], ix[1], :3] * 2 - 1; w = np.clip(d / 6, 0, 1)[..., None]; q = q * (1 - w) + ndi.gaussian_filter(q, (14, 14, 0)) * w + [0, 0, .25]; NN[s] = q / np.linalg.norm(q, axis=-1, keepdims=True); A[s] = a; ys, xs = np.where(a > .5)
        rows = [float(np.abs((np.where(row > .5)[0] + .5) / T * 2 - 1).max()) if (row > .5).any() else 0. for row in a[::-1]]; k2 = 12; prof = [round(max(rows[max(0, int((j - .6) / k2 * T)):int((j + .6) / k2 * T) + 1] or [0]), 3) for j in range(k2 + 1)]; rects[n] = {'r': [x / S, y / S, T / S, T / S], 'asp': 1., 'p': prof, 'cover': round(float((a > .5).mean()), 3)}
    im = Image.fromarray((np.clip(C, 0, 1) * 255 + .5).astype(np.uint8)); nm = Image.fromarray((np.clip(np.stack([NN[..., 0] * .5 + .5, NN[..., 1] * .5 + .5, A], -1), 0, 1) * 255 + .5).astype(np.uint8))
    for sfx, sz, q in (('', S, 84), ('-1k', S // 2, 82)): im.resize((sz, sz), Image.LANCZOS).save(OUT + f'cluster-c{sfx}.webp', quality=q, method=6); nm.resize((sz, sz), Image.LANCZOS).save(OUT + f'cluster-n{sfx}.jpg', quality=74, subsampling=0, optimize=True)
    json.dump(rects, open(HERE + '/cluster-rects.json', 'w')); print({k: v['cover'] for k, v in rects.items()}); pv = np.hstack([np.where(A[..., None] > .5, C, V(.62, .7, .75)), np.asarray(nm, float) / 255]); Image.fromarray((np.clip(pv, 0, 1) * 255).astype(np.uint8)).resize((2000, 1000), Image.LANCZOS).save('/tmp/flora/cluster.png')
