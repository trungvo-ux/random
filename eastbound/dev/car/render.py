"""Preview: render exported part dict with Cycles. render(parts,mats,out,views)"""
import bpy, numpy as np, math
MAT={'paint':((.02,.11,.30),.9,.32,1.),'black':((.012,.012,.013),0,.35,0),'gap':((.002,.002,.002),0,.9,0),'glass':((.01,.012,.014),0,.03,1.),'clear':((.05,.05,.055),0,.02,1.),'carbon':((.02,.02,.022),.2,.35,.7),'chrome':((.75,.76,.78),1,.14,0),'dark':((.01,.01,.01),0,.8,0),'tail':((.35,.005,.003),0,.2,1.),'drl':((1,1,1),0,.3,0),'rubber':((.015,.015,.016),0,.75,0),'rim':((.11,.115,.12),1,.28,.5),'disc':((.35,.35,.36),1,.35,0),'caliper':((.6,.35,.01),0,.3,1.),'leather':((.03,.028,.027),0,.6,0),'tan':((.28,.12,.05),0,.55,0),'screen':((.01,.01,.02),0,.1,0),'plate':((.7,.7,.72),0,.4,0),'grille':((.01,.01,.01),.3,.5,0),'amber':((.6,.2,.0),0,.3,0),'white':((.7,.7,.7),0,.5,0)}
def render(parts,out,views,hdr=None,size=(960,540),spp=24,paint=None):
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.samples=spp; S.cycles.use_denoising=False; S.render.resolution_x,S.render.resolution_y=size; S.view_settings.view_transform='AgX'
    try: S.cycles.use_denoising=True
    except Exception: pass
    for nm,g in parts.items():
        if not len(g.F): continue
        me=bpy.data.meshes.new(nm); me.from_pydata(g.X.tolist(),[],g.F.tolist()); me.normals_split_custom_set_from_vertices(g.N.tolist()); o=bpy.data.objects.new(nm,me); S.collection.objects.link(o); mk=nm.split('.')[0]; c,mt,ro,cc=MAT.get(mk,MAT['black'])
        if mk=='paint' and paint: c=paint
        m=bpy.data.materials.new(nm); m.use_nodes=True; b=m.node_tree.nodes.get('Principled BSDF'); b.inputs['Base Color'].default_value=(*c,1); b.inputs['Metallic'].default_value=mt; b.inputs['Roughness'].default_value=ro; b.inputs['Coat Weight'].default_value=cc; b.inputs['Coat Roughness'].default_value=.02
        if mk in('drl','tail','amber','screen'): b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value={'drl':4,'tail':3}.get(mk,.5)
        if mk in('clear','glass'): b.inputs['Alpha'].default_value=.25 if mk=='clear' else .72
        me.materials.append(m)
    bpy.ops.mesh.primitive_plane_add(size=60); pl=bpy.context.object; m=bpy.data.materials.new('g'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.09,.09,.095,1); b.inputs['Roughness'].default_value=.55; pl.data.materials.append(m)
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree
    if hdr: t=nt.nodes.new('ShaderNodeTexEnvironment'); t.image=bpy.data.images.load(hdr); nt.links.new(t.outputs[0],nt.nodes['Background'].inputs[0]); nt.nodes['Background'].inputs[1].default_value=1.
    l=bpy.data.lights.new('s','SUN'); l.energy=2.5; l.angle=.03; lo=bpy.data.objects.new('s',l); lo.rotation_euler=(math.radians(50),math.radians(15),math.radians(-60)); S.collection.objects.link(lo)
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); S.collection.objects.link(co); S.camera=co; from mathutils import Vector
    for nm,(p,t,f) in views.items():
        co.location=p; d=Vector(t)-Vector(p); co.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); c.lens=f; S.render.filepath=f'{out}-{nm}.png'; bpy.ops.render.render(write_still=True)
