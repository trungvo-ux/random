# Stage 3: one atlas for all ten. MakeHuman surfaces are re-packed and baked into the upper 2048x2048, the trim sheet for modelled gear fills the lower 2048x512 (trim.py).
# Writes atlas_{col,nor,orm}.png (upper part) and uvmap.npz: for every item the source UV -> atlas UV of each loop.
from base import *
T='/opt/jungle/src/ara3d-data/package/assets/textures/'
HEADS=[('atk0',.95),('atk1',.62),('atk2',.95),('atk3',1.05),('atk4',1.05),('def0',.95),('def1',1.05),('def3',1.05),('def4',.75)]
BR={}; SZ=2048; sc=new_scene(); I={}; img={}
def keep(o,name,den,extra=None):
    for x in list(o.modifiers): o.modifiers.remove(x)
    o.vertex_groups.clear(); o.parent=None; l=o.data.uv_layers; l[0].name='src'; 
    while len(l)>1: l.remove(l[1])
    o.data.uv_layers.new(name='UVMap'); o.name='I_'+name; I[name]=(o,den); return o
def attr_from(o,src,name,r):
    t=KDTree(len(src)); [t.insert(p,i) for i,p in enumerate(src)]; t.balance(); a=o.data.attributes.new(name,'FLOAT','POINT'); d=np.array([t.find(p)[2] for p in cos(o)]); a.data.foreach_set('value',np.clip(1.15-d/r,0,1).astype(np.float32))
def purge(D,a,keepers):
    for o in list(bpy.data.objects):
        if not (o.name.startswith('I_') or o.name.startswith('hi_')): bpy.data.objects.remove(o)
a,D,ims,k=load('ref'); rescale(a,D,k); z=np.load(W+'cloth.npz'); fit=D['Outfit']; c0=cos(fit); hi=fit.copy(); hi.data=fit.data.copy(); sc.collection.objects.link(hi); setcos(hi,c0+z['hi']); hi.name='hi_cloth'; [hi.modifiers.remove(m) for m in list(hi.modifiers)]; hi.parent=None; subdiv(hi,1)
setcos(fit,c0+z['lo']); keep(fit,'cloth',.80); keep(D['Gloves'],'gloves',.62); img['gloves']=ims['Gloves']; keep(D['Shoes'],'shoes',.85); img['shoes']=ims['Shoes']; keep(D['Boot shafts'],'shaft',.7); img['shaft']=ims['Boot shafts']; keep(D['Eyes'],'eyes',1.1); img['eyes']=ims['Eyes']; purge(D,a,[I[x][0] for x in I]+[hi])
a,D,ims,k=load('ref5'); rescale(a,D,k); j=D['Outfit']; l=comps(j); bm=bmesh.new(); bm.from_mesh(j.data); bm.verts.ensure_lookup_table(); cz=cos(j); lab=[l==i for i in range(l.max()+1)]; tr=[i for i in range(len(lab)) if cz[lab[i]][:,2].min()<.5][0]; bmesh.ops.delete(bm,geom=[v for v in bm.verts if l[v.index]==tr],context='VERTS'); bm.to_mesh(j.data); bm.free(); keep(j,'jacket',.72); purge(D,a,[j])
for n,den in HEADS:
    a,D,ims,k=load(n+'n' if n=='atk2' else n); rescale(a,D,k); s=D['Skin']; z0=1.36 if n=='atk2' else 1.44 # an open collar shows more

    if n in('atk2',): # a pair of bare hands for everybody, tinted by vertex colour
        h=s.copy(); h.data=s.data.copy(); sc.collection.objects.link(h); cut(h,lambda c:abs(c[:,0])>.3); keep(h,'hands',.8); img['hands']=ims['Skin']
    cut(s,lambda c:(abs(c[:,0])<.2)&(c[:,2]>z0)); o=s # 'Skin details' is a second shell a third of a millimetre above the first: it only flickers
    hair=[D[q] for q in('Buzz cut','Braids','Hair','Taper crop') if q in D]; oth=[q for q in D if 'cut' in q.lower() or 'crop' in q.lower() or 'hair' in q.lower()]; print(n,list(D)); hair=hair or [D[q] for q in oth]
    attr_from(o,np.vstack([cos(q) for q in hair]) if hair else np.zeros((1,3)),'hair',.0065); attr_from(o,cos(D['Beard']) if 'Beard' in D else np.zeros((1,3)),'beard',.008); br=D['Eyebrows']; bl=len(br.data.vertices)
    # brows: sampled where the alpha is, as a dense cloud
    im=ims.get('Eyebrows'); px=np.array(im.pixels[:]).reshape(im.size[1],im.size[0],4); P=[]
    uvl=br.data.uv_layers[0].data; cb=cos(br)
    br.data.calc_loop_triangles(); rs=np.random.RandomState(1)
    for t in br.data.loop_triangles:
        v=cb[list(t.vertices)]; u=np.array([uvl[i].uv for i in t.loops]); w=rs.dirichlet((1,1,1),120); q=w@u; al=px[(q[:,1]%1*(im.size[1]-1)).astype(int),(q[:,0]%1*(im.size[0]-1)).astype(int),3]; P.append((w@v)[al>.55])
    P=np.vstack(P); print('  brow pts',len(P)); subd=o; 
    keep(o,'head_'+n,den); img['head_'+n]=ims['Skin']; BR[n]=P; purge(D,a,0)
os_=[o for o,_ in I.values()]
# drop faces whose source UV lies outside the head/hands (dead weight)
bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in os_]; bpy.context.view_layer.objects.active=os_[0]
for o in os_:
    s,u=o.data.uv_layers['src'],o.data.uv_layers['UVMap']; b=np.empty(len(s.data)*2); s.data.foreach_get('uv',b); u.data.foreach_set('uv',b); o.data.uv_layers.active=u; u.active_render=True
def areas(o,ln):
    u=np.empty(len(o.data.loops)*2); o.data.uv_layers[ln].data.foreach_get('uv',u); return u.reshape(-1,2)
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
for o,den in I.values(): u=areas(o,'UVMap'); o.data.uv_layers['UVMap'].data.foreach_set('uv',(u*den).ravel())
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(rotate=True,margin=.0022,margin_method='FRACTION',scale=True,shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
np.savez(W+'uvmap.npz',**{n+'_'+k_:areas(o,l_) for n,(o,_) in I.items() for k_,l_ in(('src','src'),('dst','UVMap'))},cloth_lv=np.array([l.vertex_index for l in I['cloth'][0].data.loops]),**{n+'_ls':np.array([p.loop_total for p in o.data.polygons]) for n,(o,_) in I.items()}); print('packed')
exec(open(os.path.dirname(os.path.abspath(__file__))+'/bakeatlas.py').read())
