# Stage 2: real folds. The slim MakeHuman shirt and trousers are grown and dropped on the body with Blender's cloth solver; the per-vertex change is stored
# (same topology on every body, so all ten inherit it): cloth.npz {hi: full delta, lo: smoothed delta for the game mesh}
from base import *
sc=new_scene(); a,D,_,k=load('ref'); rescale(a,D,k); fit=D['Outfit']
a2,B,_,k2=load('bare'); rescale(a2,B,k); body=B['Skin']; c=cos(body); c[:,2]+=1.63-(cos(B['Eyes'])[:,2].max()+cos(B['Eyes'])[:,2].min())/2; setcos(body,c)
for o in bpy.data.objects:
    if o.type=='MESH': [o.modifiers.remove(m) for m in list(o.modifiers) if m.type=='ARMATURE']
BJ={b.name:np.array(b.head_local) for b in a.data.bones}
c0=cos(fit); c=c0.copy(); n=nrm(fit); z=c[:,2]; TOP=.285
# bagger to start with: legs mostly from mid-thigh down, sleeves and waist a little
leg=smooth(1.0,.86,z)*(abs(c[:,0])<.35); arm=smooth(.22,.30,abs(c[:,0]))*(z>.95)
c+=n*(leg*.012+arm*.007+(1-leg)*(1-arm)*.006*smooth(1.42,1.30,z)*smooth(1.0,1.08,z))[:,None]
# hems go into the boots
for s,S in((1,'Left'),(-1,'Right')):
    K,A=BJ[S+'Leg'],BJ[S+'Foot']; i=np.where((c[:,0]*s>0)&(z<TOP+.06)&(abs(c[:,0])<.4))[0]; t=(c[i,2]-K[2])/(A[2]-K[2]); C=K+(A-K)*t[:,None]; d=c[i]-C; d[:,2]=0; r=np.linalg.norm(d,axis=1); w=smooth(TOP+.05,TOP-.01,c[i,2]); r2=np.minimum(r,.053); c[i]=C+d*((r*(1-w)+r2*w)/r)[:,None]
setcos(fit,c); subdiv(fit,0) if False else None
pin=np.maximum.reduce([smooth(1.44,1.475,z)*(abs(c[:,0])<.13),(abs(z-1.0)<.022)*1.*(abs(c[:,0])<.3),smooth(TOP+.004,TOP-.012,z)*(abs(c[:,0])<.4)])
wr=[BJ[S+'Hand'] for S in('Left','Right')]; pin=np.maximum(pin,np.maximum(*[smooth(.075,.045,np.linalg.norm(c0-w_,axis=1)) for w_ in wr])*.95)
g=fit.vertex_groups.new(name='pin'); [g.add([int(i)],float(x),'REPLACE') for i,x in enumerate(pin) if x>.01]
# grow: legs and sleeves have more cloth than body
g2=fit.vertex_groups.new(name='grow'); [g2.add([int(i)],float(x),'REPLACE') for i,x in enumerate(np.clip(.35+.65*np.maximum(leg,arm),0,1))]
m=body.modifiers.new('col','COLLISION'); body.collision.thickness_outer=.006; body.collision.cloth_friction=12
sh=D['Shoes']; 
m=fit.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=7; s.mass=.25; s.tension_stiffness=14; s.compression_stiffness=9; s.shear_stiffness=5; s.bending_stiffness=.35; s.air_damping=2; s.tension_damping=8; s.compression_damping=8; s.bending_damping=.5
s.vertex_group_mass='pin'; s.vertex_group_shrink='grow'; s.shrink_min=-.02; s.shrink_max=-.115; s.effector_weights.gravity=.9
cs=m.collision_settings; cs.use_collision=True; cs.distance_min=.004; cs.use_self_collision=False; cs.collision_quality=3
m.point_cache.frame_start=1; m.point_cache.frame_end=45; sc.frame_start=1; sc.frame_end=45; pass
for f in range(1,46): sc.frame_set(f)
ev=fit.evaluated_get(bpy.context.evaluated_depsgraph_get()); r=cos(type('o',(),{'data':bpy.data.meshes.new_from_object(ev)})()); fit.modifiers.clear(); print('delta max',np.abs(r-c0).max(0))
d=r-c0; bad=np.linalg.norm(d,axis=1)>.12; d[bad]=0; print('bad',bad.sum())
# smoothed version for the game mesh
e=np.empty(len(fit.data.edges)*2,int); fit.data.edges.foreach_get('vertices',e); e=e.reshape(-1,2); from scipy.sparse import coo_matrix; N=len(d); M=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),(N,N)).tocsr(); deg=np.asarray(M.sum(1)).ravel()
lo=c0+d
keepz=lo.copy()
for _ in range(9): lo=.4*lo+.6*(M@lo)/deg[:,None]
hem=smooth(.20,.13,c0[:,2])*(abs(c0[:,0])<.4)
for _ in range(30): lo=lo*(1-hem[:,None]*.6)+hem[:,None]*.6*(M@lo)/deg[:,None]
lo+=n0_*.0035 if False else 0
np.savez(W+'cloth.npz',hi=d,lo=lo-c0,pin=pin)
for q,o in B.items(): bpy.data.objects.remove(o)
for q in('Shoes','Boot shafts'): pass
setcos(fit,r); 
for q in ('Buzz cut',): bpy.data.objects.remove(D[q])
o2=fit.copy(); o2.data=fit.data.copy(); sc.collection.objects.link(o2); setcos(o2,lo)
for q,o in list(D.items()):
    if q in('Buzz cut',): continue
    o.location.x=-.55
o2.location.x=.55
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co; cam.type='ORTHO'; cam.ortho_scale=2.3; co.location=(0,-6,.9); co.rotation_euler=(math.pi/2,0,0)
l=bpy.data.lights.new('s','SUN'); l.energy=4; so=bpy.data.objects.new('s',l); so.rotation_euler=(.9,0,-.9); sc.collection.objects.link(so); wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True
gm=bpy.data.materials.new('g'); 
for o in(fit,o2): o.data.materials.clear(); o.data.materials.append(gm)
sc.render.engine='CYCLES'; sc.cycles.samples=12; sc.cycles.use_denoising=True; sc.render.resolution_x=1000; sc.render.resolution_y=820; sc.render.filepath=W+'cloth.png'; bpy.ops.render.render(write_still=True)
