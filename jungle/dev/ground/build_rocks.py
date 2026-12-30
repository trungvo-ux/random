"""Three weathered boulders, two levels each. Radius ~1, top at y~1, extends below ground."""
import bpy, numpy as np
from mathutils import noise, Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
OUT='/home/user/random/jungle/assets/props/rocks.glb'; objs=[]
for v in range(3):
    r=np.random.default_rng(50+v*7); bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=7,radius=1); o=bpy.context.object; me=o.data; n=len(me.vertices); a=np.empty(n*3); me.vertices.foreach_get('co',a); p=a.reshape(-1,3); d=p.copy()
    off=Vector(r.random(3)*50); R=np.ones(n)
    # split faces: soft minimum of many planes gives broken-off sides, corners stay worn round
    pl=r.normal(size=(30,3)); pl/=np.linalg.norm(pl,axis=1)[:,None]; h=r.uniform(.72,1.0,30); pl[0]=(.25*np.sin(v*2),.2,.95); pl[0]/=np.linalg.norm(pl[0]); h[0]=.5+.06*v; pl[1]=(-.5,.3*np.cos(v),.75); pl[1]/=np.linalg.norm(pl[1]); h[1]=.6; k=13+v*3; dots=np.maximum(d@pl.T,1e-3); t=h/dots; R=-np.log(np.exp(-k*np.minimum(t,3)).sum(1))/k
    for i in range(n):
        q=Vector(d[i])*R[i]; s=noise.fractal(q*1.3+off,1,2,5)*.10+noise.fractal(q*4.5+off,.9,2.1,4)*.035; c=noise.noise(q*2.2+off*1.7); s-=max(0,.09-abs(c))*.75*(.5+.5*noise.noise(q*1.1-off)); s+=noise.fractal(q*14+off,.8,2,3)*.012; R[i]+=s
    p=d*R[:,None]; p[:,2]=np.where(p[:,2]>0,p[:,2],p[:,2]*.6); ext=np.quantile(np.hypot(p[:,0],p[:,1]),.97); p[:,:2]/=ext; p[:,2]/=p[:,2].max(); p[:,2]=p[:,2]*1.1-.1
    p[:,0]*=1+.12*np.sin(v); me.vertices.foreach_set('co',p.ravel()); me.update(); [setattr(f,'use_smooth',True) for f in me.polygons]
    for lod,tr in((0,5200),(1,1100)):
        c=o.copy(); c.data=o.data.copy(); bpy.context.collection.objects.link(c); m=c.modifiers.new('d','DECIMATE'); m.ratio=tr/len(me.polygons); bpy.context.view_layer.objects.active=c; bpy.ops.object.select_all(action='DESELECT'); c.select_set(True); bpy.ops.object.modifier_apply(modifier='d')
        c.name=c.data.name=f'rock{v}_{lod}'; objs.append(c); print(c.name,len(c.data.polygons))
    bpy.data.objects.remove(o)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in objs]
bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',use_selection=True,export_materials='NONE',export_texcoords=False,export_yup=True)
