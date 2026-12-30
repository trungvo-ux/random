# Rucksack: canvas bag, lid, pockets are cloth-simulated; straps, buckles and bedroll are modelled. Local frame: back panel at y=0, +Y away from the wearer, Z up, bottom at z=0.
import sys,time; sys.path.insert(0,'/home/user/random/jungle/dev/human')
from lib import *
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.threads_mode='FIXED'; sc.render.threads=2
def box(name,w,d,h,n,taper=.0,round_=.02):
    """closed box w(x) d(y) h(z) with about n verts per metre, rounded"""
    nx,ny,nz=[max(3,int(s*n)) for s in (w,d,h)]; bm=bmesh.new(); idx={}
    def v(i,j,k):
        if (i,j,k) not in idx: 
            p=np.array([(i/nx-.5)*w,j/ny*d,k/nz*h]); lo=np.array([-w/2,0,0])+round_; hi=np.array([w/2,d,h])-round_; q=np.clip(p,lo,hi); e=p-q; L=np.linalg.norm(e); p=q+e/L*min(L,round_) if L>1e-9 else p
            p[0]*=1-taper*(p[2]/h); idx[(i,j,k)]=bm.verts.new(p)
        return idx[(i,j,k)]
    for i in range(nx):
        for k in range(nz):
            bm.faces.new((v(i,0,k),v(i+1,0,k),v(i+1,0,k+1),v(i,0,k+1))); bm.faces.new((v(i,ny,k),v(i,ny,k+1),v(i+1,ny,k+1),v(i+1,ny,k)))
        for j in range(ny):
            bm.faces.new((v(i,j,0),v(i,j+1,0),v(i+1,j+1,0),v(i+1,j,0))); bm.faces.new((v(i,j,nz),v(i+1,j,nz),v(i+1,j+1,nz),v(i,j+1,nz)))
    for j in range(ny):
        for k in range(nz):
            bm.faces.new((v(0,j,k),v(0,j,k+1),v(0,j+1,k+1),v(0,j+1,k))); bm.faces.new((v(nx,j,k),v(nx,j+1,k),v(nx,j+1,k+1),v(nx,j,k+1)))
    m=bpy.data.meshes.new(name); bm.to_mesh(m); bm.free(); o=bpy.data.objects.new(name,m); sc.collection.objects.link(o); m.polygons.foreach_set('use_smooth',[True]*len(m.polygons)); return o
def sim(o,pin,frames=40,pressure=0,stiff=12,bend=.4,colliders=(),shrink=0,mass=.25,grav=1,ground=None):
    g=o.vertex_groups.new(name='pin'); c=cos(o)
    for i,x in enumerate(pin(c)): 
        if x>0: g.add([i],float(x),'REPLACE')
    for q in colliders:
        if 'col' not in q.modifiers: m=q.modifiers.new('col','COLLISION'); q.collision.thickness_outer=.003; q.collision.cloth_friction=15
    m=o.modifiers.new('cloth','CLOTH'); s=m.settings; s.quality=6; s.mass=mass; s.tension_stiffness=stiff; s.compression_stiffness=stiff*.6; s.shear_stiffness=stiff*.4; s.bending_stiffness=bend; s.air_damping=3; s.tension_damping=8; s.compression_damping=8; s.bending_damping=.5
    s.vertex_group_mass='pin'; s.shrink_min=shrink; s.effector_weights.gravity=grav
    if pressure: s.use_pressure=True; s.uniform_pressure_force=pressure
    cs=m.collision_settings; cs.use_collision=bool(colliders); cs.distance_min=.003; cs.use_self_collision=False; cs.collision_quality=3
    m.point_cache.frame_start=1; m.point_cache.frame_end=frames; sc.frame_start=1; sc.frame_end=frames; t=time.time()
    for f in range(1,frames+1): sc.frame_set(f)
    dg=bpy.context.evaluated_depsgraph_get(); ev=o.evaluated_get(dg); me=bpy.data.meshes.new_from_object(ev); 
    for q in colliders: q.modifiers['col'].show_viewport=True
    o.modifiers.clear(); o.data=me; o.vertex_groups.clear(); print(o.name,len(me.vertices),'sim %.1fs'%(time.time()-t),cos(o).min(0).round(3),cos(o).max(0).round(3)); sc.frame_set(1); return o
rs=np.random.RandomState(4)
# ---- main bag. Slack cloth (negative shrink) crumples at the seams; pressure is what is packed inside
bag=box('bag',.31,.145,.37,135,.08,.035); c=cos(bag); c+=np.stack([noise3(c,s,9,3) for s in (1,2,3)],1)*.006*(c[:,1:2]>.004); setcos(bag,c)
sim(bag,lambda c:(c[:,1]<.004)*1.,45,pressure=9,stiff=9,bend=.25,shrink=-.07,mass=.12,grav=.12)
# settle: weight of the contents pulls the bag down and out at the bottom
c=cos(bag); k=smooth(0,.12,c[:,1]); z=c[:,2]; c[:,1]+=k*(.028*np.exp(-((z-.1)/.11)**2)-.02*smooth(.22,.38,z)); c[:,2]-=k*.012*smooth(.0,.3,z); setcos(bag,c)
def pocket(name,w,d,h,at,rot,press=3,seed=0,n=150):
    o=box(name,w,d,h,n,.04,.018); c=cos(o); c+=np.stack([noise3(c,seed+s,14,3) for s in (1,2,3)],1)*.004*(c[:,1:2]>.004); setcos(o,c); sim(o,lambda c:(c[:,1]<.004)*1.,35,pressure=press*3.5,stiff=9,bend=.2,shrink=-.07,mass=.12,grav=.12)
    c=cos(o); a=math.radians(rot); R=np.array([[math.cos(a),-math.sin(a),0],[math.sin(a),math.cos(a),0],[0,0,1]]); setcos(o,c@R.T+np.array(at)); return o
B=bvh(bag)
def outy(x,z): h=B.ray_cast(Vector((x,1,z)),Vector((0,-1,0))); return h[0].y if h[0] else .12
fp=pocket('pocketF',.215,.042,.155,(0,outy(0,.11)-.012,.03),0,3,5)
def outx(s,y,z): h=B.ray_cast(Vector((s,y,z)),Vector((-s,0,0))); return h[0].x if h[0] else s*.15
sl=pocket('pocketL',.105,.038,.185,(outx(1,.07,.1)-.010,.07,.02),-90,3,11); sr=pocket('pocketR',.105,.038,.185,(outx(-1,.07,.1)+.010,.07,.02),90,3,17)
# ---- lid: a panel hinged on the back edge, falling over the top and the outer face
nu,nv=52,64; W_=.325; L=.36; V=[]
for i in range(nu):
    for j in range(nv):
        u=i/(nu-1)-.5; s=j/(nv-1)*L; x=u*W_
        # start pose: over the top with clearance then hanging away from the bag
        if s<.17: p=(x,s-.004,.380+.02*math.sin(s/.17*math.pi)-.1*max(0,abs(u)-.42))
        else: p=(x,.175+ (s-.17)*.35,.385-(s-.17)*.93)
        V.append(p)
V=np.array(V); V+=np.stack([noise3(V,30+s,8,3) for s in range(3)],1)*.004; lid=mesh('lid',V,grid_faces(nu,nv),[(i/(nu-1),j/(nv-1)) for i in range(nu) for j in range(nv)]); top=[bag,fp]
idx=np.arange(nu*nv).reshape(nu,nv); hinge=np.zeros(nu*nv); hinge[idx[:,:2].ravel()]=1
sim(lid,lambda c:hinge,45,stiff=12,bend=.5,colliders=top,shrink=-.03,mass=.3)
# thickness
def solid(o,t):
    only(o); m=o.modifiers.new('t','SOLIDIFY'); m.thickness=t; m.offset=1; bpy.ops.object.modifier_apply(modifier='t'); recalc(o)
solid(lid,.0035)
def flap(name,w,l,at,surf,dirv,seed):
    """small pocket flap laid over a pocket: project a grid along -dirv on to surf"""
    b=bvh(surf); dirv=np.array(dirv,float); side=np.cross(dirv,[0,0,1]); V=[]; nu,nv=26,16
    for i in range(nu):
        for j in range(nv):
            u=(i/(nu-1)-.5); v=j/(nv-1); q=np.array(at)+side*u*w+np.array([0,0,1])*(-v*l*(1-.18*(2*abs(u))**3)); h=b.ray_cast(Vector(q+dirv*.2),Vector(-dirv)); p=np.array(h[0]) if h[0] else None; V.append((p,q))
    ds=[np.dot(p,dirv) for p,q in V if p is not None]; dd=min(ds) if ds else 0; V=np.array([p if p is not None else q-dirv*np.dot(q,dirv)+dirv*(dd) for p,q in V]); D=V@dirv; D=D.reshape(nu,nv)
    for _ in range(6): # bridge over wrinkles like a stiff piece of canvas
        E=D.copy(); E[1:-1]=np.maximum(E[1:-1],(D[:-2]+D[2:])/2); E[:,1:-1]=np.maximum(E[:,1:-1],(E[:,:-2]+E[:,2:])/2); D=E
    V+= dirv*((D.ravel()-V@dirv)+.003)[:,None]; V+=dirv*(noise3(V,seed,25,2)*.0015)[:,None]; o=mesh(name,V,grid_faces(nu,nv),[(i/(nu-1),j/(nv-1)) for i in range(nu) for j in range(nv)]); solid(o,.003); return o
yF=.3; f1=flap('flapF',.205,.07,(0,0,.19),fp,(0,1,0),3); f2=flap('flapL',.1,.06,(0,.07,.21),sl,(1,0,0),4); f3=flap('flapR',.1,.06,(0,.07,.21),sr,(-1,0,0),5)
# ---- bedroll across the top, under the straps
br_c=np.array([0,.075,.432]); r0=.056; nu,nv=72,40; V=[]
for i in range(nu):
    x=(i/(nu-1)-.5)*.37; pinch=sum(math.exp(-((x-s)/.022)**2) for s in(-.085,.085)); 
    for j in range(nv):
        a=j/nv*2*math.pi; r=r0*(1-.13*pinch)*(1+.012*math.sin(7*x*20+a*2))+.0025*math.sin(x*160+3*math.sin(a))*(.3+.7*pinch); r*=1-.10*(abs(x)>.18); V.append(br_c+[x,math.cos(a)*r*1.05,math.sin(a)*r*.95])
V=np.array(V); V+=np.stack([noise3(V,50+s,18,3) for s in range(3)],1)*.004; F=grid_faces(nu,nv,False,True); n=len(V); 
# spiral ends
caps=[]
for e,i0 in ((-1,0),(1,nu-1)):
    ring=[i0*nv+j for j in range(nv)]; prev=ring
    for q in range(1,9):
        rr=1-q/8.5; dx=(.006*(q%2)-.004)*-e; new=[]
        for j in range(nv): p=V[ring[j]]; cc=np.array([p[0],br_c[1],br_c[2]]); caps.append(cc+(p-cc)*rr+[dx,0,0]); new.append(n+len(caps)-1)
        for j in range(nv): f=(prev[j],prev[(j+1)%nv],new[(j+1)%nv],new[j]); F.append(f if e>0 else f[::-1])
        prev=new
    F.append(tuple(prev) if e>0 else tuple(prev[::-1]))
roll=mesh('roll',np.vstack([V,np.array(caps)]),F); recalc(roll)
# ---- leather straps with buckles: over the bedroll, down the lid, to the bag
allb=bvh(bag,lid,fp,f1,roll); S=[]; BK=[]
def buckle(p,t,s,u,w,h):
    P=[]; k=.0035
    for a in np.linspace(0,2*math.pi,24,endpoint=False): cx,cy=math.cos(a),math.sin(a); q=(abs(cx)**6+abs(cy)**6)**(-1/6); P.append(p+s*cx*q*w/2+t*cy*q*h/2+u*.002)
    b=tube('buckle',P,k,6,None,u,True); pr=tube('prong',[p-t*h/2+u*.004,p+u*.0065,p+t*h/2+u*.004],.0017,6,None,s); return [b,pr]
for sx in(-.085,.085):
    P=[];U=[]
    for a in np.linspace(math.radians(215),math.radians(20),26): # wrap over the bedroll from behind the back
        d=np.array([0,math.cos(a),math.sin(a)]); h=allb.ray_cast(Vector(br_c+[sx,0,0]+d*.2),Vector(-d)); p=np.array(h[0]) if h[0] else br_c+[sx,0,0]+d*r0; P.append(p+d*.002); U.append(d)
    for z in np.linspace(.425,.16,34):
        h=allb.ray_cast(Vector((sx,.5,z)),Vector((0,-1,0))); P.append(np.array(h[0])+[0,.003,0]); U.append([0,1,0])
    P=np.array(P); 
    for _ in range(10): # pulled tight: never dips into hollows
        m=(P[:-2]+P[2:])/2; P[1:-1,1]=np.maximum(P[1:-1,1],m[:,1]) if True else P[1:-1,1]
    P=resample(smoothp(P,3),64); U=np.array(U); tt=np.linspace(0,1,64); U=np.stack([np.interp(tt,np.linspace(0,1,len(U)),U[:,k]) for k in range(3)],1); U/=np.linalg.norm(U,axis=1)[:,None]
    S.append(ribbon('strapB',P,U,.026,.0035)); i=46; T,Si,Uu=frame_path(P,U); BK+=buckle(P[i]+Uu[i]*.002,T[i],Si[i],Uu[i],.036,.028)
    # keeper and tip
    S.append(ribbon('keeper',np.array([P[i+4]+Si[i]*x+Uu[i]*(.0055 if abs(x)<.013 else 0) for x in np.linspace(-.017,.017,9)]),np.tile(Uu[i],(9,1)),.008,.002))
# grab handle and side compression straps
P=[np.array([x,.004+.0*x,.375+.045*math.cos(x/.05*math.pi/2)]) for x in np.linspace(-.05,.05,16)]; S.append(ribbon('handle',P,[[0,0,1]]*16,.022,.005))
for s in(-1,1):
    b=bvh(bag,sl,sr,lid); P=[]; U=[]
    for a in np.linspace(math.radians(2),math.radians(78),26):
        d=np.array([math.cos(a)*s,math.sin(a),0]); o_=np.array([0,.02,.285]); h=b.ray_cast(Vector(o_+d*.5),Vector(-d)); 
        if h[0]: P.append(np.array(h[0])+d*.003); U.append(d)
    P=resample(smoothp(P,4),30); U=np.stack([np.interp(np.linspace(0,1,30),np.linspace(0,1,len(U)),np.array(U)[:,k]) for k in range(3)],1); S.append(ribbon('side',P,U,.02,.003))
straps=join('straps',S); metal=join('metal',BK)
for o in (f1,f2,f3): pass
flaps=join('flaps',[f1,f2,f3]); pockets=join('pockets',[fp,sl,sr])
bpy.ops.wm.save_as_mainfile(filepath=W+'pack.blend'); print([(o.name,tris(o)) for o in bpy.data.objects])
