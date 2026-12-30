# Stage 2: game mesh. Decimate each part, lay out three atlases (skin, cloth, gear), save work/low.blend (low_* and hi_* objects)
import sys; sys.path.insert(0,'/home/user/random/jungle/dev/human')
from lib import *
bpy.ops.wm.open_mainfile(filepath=W+'body.blend'); O=bpy.data.objects; arm=O['Armature']
for n in ('Skin','Briefs','Mouth','Mouth.001','Skin details','Skin details.001','Eyebrows.001','Eyelashes.001','Eyes.001'): 
    if n in O: O.remove(O[n]) if not hasattr(O,'pop') else O.remove(O[n])
# part: (atlas, triangles, rigid bone or None, density, needs unwrap)
PARTS={'Head':('skin',9000,None,1.15,0),'Arms':('skin',7000,None,1,0),
 'Outfit':('cloth',13400,None,1,0),'Cuffs':('cloth',1500,None,1.2,1),'PocketsC':('cloth',1300,None,1.1,1),'Scarf':('cloth',1300,None,1.1,1),
 'Shoes':('gear',2700,None,.95,0),'BootShaft':('gear',1700,None,.95,1),'Laces':('gear',800,None,.6,1),'Eyelets':('gear',512,None,.5,1),'Facing':('gear',420,None,.8,1),
 'Hat':('gear',2500,'Hat',1.15,1),'HatBand':('gear',300,'Hat',1.1,1),'Belt':('gear',560,None,.9,1),'BeltBuckle':('gear',368,None,.7,1),'Canteen':('gear',560,'Canteen',.9,1),'CanteenCap':('gear',136,'Canteen',.6,1),'CanteenStrap':('gear',240,'Canteen',.7,1),
 'Sheath':('gear',220,'Hips',.9,1),'KnifeGrip':('gear',196,'Hips',.9,1),'ShoulderStraps':('gear',1500,None,.95,1),'StrapMetal':('gear',300,None,.6,1),
 'P_bag':('gear',2600,'Pack',.95,1),'P_lid':('gear',1500,'Pack',1.15,1),'P_pockets':('gear',1700,'Pack',1.1,1),'P_flaps':('gear',620,'Pack',1.05,1),'P_roll':('gear',1500,'Pack',1.05,1),'P_straps':('gear',1100,'Pack',1,1),'P_metal':('gear',640,'Pack',.6,1)}
# extra bones: hat, pack and canteen trail a little behind the body
only(arm); bpy.ops.object.mode_set(mode='EDIT'); eb=arm.data.edit_bones
for n,p,h in(('Pack','Spine2',(0,.13,1.46)),('Hat','Head',(0,-.05,1.757)),('Canteen','Hips',(-.195,.07,1.03))):
    b=eb.new(n); b.head=h; b.tail=(h[0],h[1],h[2]+.08); b.parent=eb[p]; b.use_connect=False
bpy.ops.object.mode_set(mode='OBJECT')
cut(O['Head'],lambda c:(c[:,2]<1.775)|(c[:,1]<-.1)&(c[:,2]<1.785))
def deci(o,n):
    t=tris(o)
    if t<=n: return
    only(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=n/t; m.use_collapse_triangulate=True
    while o.modifiers.find('d')>0: bpy.ops.object.modifier_move_up(modifier='d')
    bpy.ops.object.modifier_apply(modifier='d')
low={}
for n,(at,t,bone,den,un) in PARTS.items():
    o=O[n]; 
    if bone: 
        o.parent=arm; 
        if not any(x.type=='ARMATURE' for x in o.modifiers): o.modifiers.new('Armature','ARMATURE').object=arm
        o.vertex_groups.clear(); o.vertex_groups.new(name=bone).add(list(range(len(o.data.vertices))),1,'REPLACE')
    l=o.copy(); l.data=o.data.copy(); bpy.context.scene.collection.objects.link(l); l.name='low_'+n; o.name='hi_'+n; deci(l,t); low[n]=l
    if n in('Head','Outfit','Shoes'): o.modifiers.clear(); subdiv(o,1)
    l['atlas']=at
    only(l); 
    if un:
        while l.data.uv_layers: l.data.uv_layers.remove(l.data.uv_layers[0])
        l.data.uv_layers.new(name='UVMap'); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(80),island_margin=.0005,area_weight=.6); bpy.ops.object.mode_set(mode='OBJECT')
    else:
        l.data.uv_layers[0].name='UVMap'
for at in('skin','cloth','gear'):
    os=[l for l in low.values() if l['atlas']==at]; bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os]; bpy.context.view_layer.objects.active=os[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
    for n,l in low.items():
        if l['atlas']==at:
            u=l.data.uv_layers['UVMap'].data; a=np.empty(len(u)*2); u.foreach_get('uv',a); u.foreach_set('uv',a*PARTS[n][3])
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,margin=(.003 if at!='gear' else .0014),scale=True,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    ar=0
    for o in os:
        for p in o.data.polygons:
            q=np.array([o.data.uv_layers['UVMap'].data[i].uv for i in p.loop_indices]); ar+=.5*abs(sum(q[i][0]*q[(i+1)%len(q)][1]-q[(i+1)%len(q)][0]*q[i][1] for i in range(len(q))))
    print(at,'tris',sum(tris(o) for o in os),'uv fill %.2f'%ar)
print({n:tris(l) for n,l in low.items()}, sum(tris(l) for l in low.values()))
bpy.ops.wm.save_as_mainfile(filepath=W+'low.blend')
