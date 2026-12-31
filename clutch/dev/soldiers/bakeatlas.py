class N:
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.g=s.n('ShaderNodeNewGeometry'); s.P=s.g.outputs['Position']; s.out=s.n('ShaderNodeOutputMaterial'); s.xyz=s.n('ShaderNodeSeparateXYZ',Vector=s.P).outputs; s.uv=s.n('ShaderNodeUVMap',_uv_map='src').outputs[0]
    def n(s,k,**kw):
        x=s.t.nodes.new(k)
        for a,b in kw.items():
            if a[0]=='_': setattr(x,a[1:],b); continue
            i=x.inputs[int(a[1:])] if a[0]=='i' and a[1:].isdigit() else x.inputs[a.replace('_',' ')]
            if hasattr(b,'is_output'): s.t.links.new(b,i)
            elif isinstance(b,(tuple,list)) and len(b)==3 and i.type=='RGBA': i.default_value=(*b,1)
            else: i.default_value=b
        return x
    def ma(s,op,a,b=0.,c=0.,cl=False): return s.n('ShaderNodeMath',_operation=op,_use_clamp=cl,i0=a,i1=b,i2=c).outputs[0]
    def add(s,a,b): return s.ma('ADD',a,b)
    def mul(s,a,b): return s.ma('MULTIPLY',a,b)
    def ss(s,a,b,x):
        r=s.n('ShaderNodeMapRange',_interpolation_type='SMOOTHSTEP',i0=x); f,t=((0,1) if a<b else (1,0)); r.inputs[1].default_value,r.inputs[2].default_value=min(a,b),max(a,b); r.inputs[3].default_value,r.inputs[4].default_value=f,t; return r.outputs[0]
    def noise(s,sc_,d=4,r=.55,stretch=None): 
        v=s.P
        if stretch: v=s.n('ShaderNodeMapping',Vector=v); v.inputs['Scale'].default_value=stretch; v=v.outputs[0]
        return s.n('ShaderNodeTexNoise',Vector=v,Scale=float(sc_),Detail=float(d),Roughness=r).outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',_data_type='RGBA',_blend_type=mode); I_=x.inputs
        for k_,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'): s.t.links.new(v,I_[k_])
            else: I_[k_].default_value=(*v,1) if isinstance(v,(tuple,list)) else (v if k_==0 else (v,v,v,1))
        return x.outputs[2]
    def grey(s,f): g=s.n('ShaderNodeCombineColor',i0=f,i1=f,i2=f); return g.outputs[0]
    def img(s,im,srgb=True):
        if isinstance(im,str): im=bpy.data.images.load(im,check_existing=True)
        im.colorspace_settings.name='sRGB' if srgb else 'Non-Color'; return s.n('ShaderNodeTexImage',_image=im,Vector=s.uv).outputs[0]
    def bw(s,c): return s.n('ShaderNodeRGBToBW',Color=c).outputs[0]
    def attr(s,n): return s.n('ShaderNodeAttribute',_attribute_name=n).outputs['Fac']
    def cav(s): return s.ss(.49,.40,s.g.outputs['Pointiness'])
    def edge(s): return s.ss(.53,.63,s.g.outputs['Pointiness'])
    def done(s,col,rough,mask=0.,metal=0.,height=None,dist=.002,nimg=None,ns=1.):
        s.v=(col,rough,mask,metal); p=s.n('ShaderNodeBsdfDiffuse'); nn=None
        if nimg: nn=s.n('ShaderNodeNormalMap',Color=nimg,_uv_map='src',Strength=ns).outputs[0]
        if height is not None:
            b=s.n('ShaderNodeBump',Height=height,Distance=dist,Strength=1.); 
            if nn: s.t.links.new(nn,b.inputs['Normal'])
            nn=b.outputs[0]
        if nn: s.t.links.new(nn,p.inputs['Normal'])
        s.p=p; return s
    def use(s,mode):
        if mode=='nor': s.t.links.new(s.p.outputs[0],s.out.inputs[0]); return
        e=s.n('ShaderNodeEmission'); c,r,k_,m=s.v
        if mode=='orm': c=s.n('ShaderNodeCombineColor',i0=k_,i1=r,i2=m).outputs[0]
        if hasattr(c,'is_output'): s.t.links.new(c,e.inputs[0])
        else: e.inputs[0].default_value=(*c,1)
        s.t.links.new(e.outputs[0],s.out.inputs[0])
# Neutral greys around .5 linear: the vertex colour (x2) gives every garment its own dye. Skin, eyes and boots keep their colour.
def cloth(name,dye,nor,hi_):
    m=N(name); d=m.bw(m.img(T+dye,False)); big=m.noise(5,4,.6); mid=m.noise(26,5,.6); f=m.ma('POWER',m.ma('DIVIDE',d,.80),1.25 if hi_ else 1.5); zz=m.xyz[2]
    legs=m.ss(1.03,1.0,zz); f=m.add(m.mul(f,m.add(1.,m.mul(legs,-.45))),m.mul(legs,.40)) # take most of the denim wash out
    v=m.mul(m.mul(f,.50),m.add(.74,m.add(m.mul(big,.32),m.mul(mid,.20)))); v=m.mul(v,m.add(1.,m.mul(m.cav(),-.42))); v=m.mul(v,m.add(1.,m.mul(m.edge(),.28))); c=m.grey(v)
    # dust rises from the ground and settles on knees and hems
    dust=m.mul(m.ss(.60,.10,m.add(zz,m.mul(m.noise(9,4),.25))),.55); c=m.mix(dust,c,(.56,.47,.36))
    st=m.ss(.60,.74,m.noise(13,5,.6)); c=m.mix(m.mul(st,.28),c,m.grey(m.mul(v,.62)))
    return m.done(c,m.add(.80,m.mul(mid,.14)),0.,0.,m.add(m.mul(m.noise(700,2),.10),m.mul(m.noise(48,3),.45)),.0018,m.img(T+nor,False),1.1)
def skin(name,im):
    m=N(name); c=m.img(im); h=m.attr('hair'); b=m.attr('beard'); n=m.noise(24,5); f=m.noise(420,3,.7); st=m.noise(900,3,.75,(1,1,.25))
    c=m.mix(1.,c,m.grey(m.add(.80,m.mul(n,.34))),'MULTIPLY'); d=m.mul(m.ss(.52,.75,m.noise(16,6,.65)),.30); c=m.mix(d,c,(.20,.135,.085))
    hk=m.ss(.25,.75,m.add(h,m.mul(m.add(f,-.5),.55))); bk=m.ss(.30,.80,m.add(b,m.mul(m.add(f,-.5),.7))); hc=m.mix(st,HAIR.get(name[5:],(.030,.020,.013)),(.052,.040,.030)); bk=m.ma('MAXIMUM',m.mul(hk,.93),m.mul(bk,.95)); c=m.mix(bk,c,hc)
    mask=m.ma('SUBTRACT',1.,bk); r=m.add(m.add(.46,m.mul(f,.10)),m.mul(bk,.30)); return m.done(c,r,mask,0.,m.add(m.mul(m.noise(520,3,.7),m.add(.25,m.mul(bk,1.6))),m.mul(m.noise(60,3),.3)),.0012)
HAIR={'atk3':(.022,.018,.016),'atk4':(.016,.012,.010),'def3':(.075,.045,.026),'def0':(.06,.038,.022),'atk0':(.028,.018,.012)}
def simple(name,im,r,mask=0.,gain=1.,bump=.4,sc_=300,grey=False,metal=0.):
    m=N(name); c=m.img(im); n=m.noise(30,5); 
    if grey: c=m.grey(m.mul(m.add(m.mul(m.ma('MINIMUM',m.mul(m.bw(c),gain),1.2),.55),.24),m.add(.75,m.mul(n,.5))))
    else: c=m.mix(1.,c,m.grey(m.mul(gain,m.add(.75,m.mul(n,.5)))),'MULTIPLY')
    c=m.mix(m.mul(m.cav(),.5),c,(.02,.018,.015)); return m.done(c,m.add(r,m.mul(n,.15)),mask,metal,m.add(m.mul(m.noise(sc_,4,.6),bump),m.mul(m.noise(70,3),.5)),.0014)
def shoes(name,im,shaft):
    m=N(name); z=m.xyz[2]; n=m.noise(40,5); l=m.bw(m.img(im)); v=m.mul(m.add(.30,m.mul(m.ma('MINIMUM',m.mul(l,9.),1.6),.16)),m.add(.6,m.mul(n,.8))); v=m.mul(v,m.add(1.,m.mul(m.cav(),-.5))); c=m.mix(m.mul(m.edge(),.5),m.grey(v),(.62,.54,.44)); c=m.mix(m.ss(.034,.024,z),c,(.10,.09,.08)); c=m.mix(m.mul(m.ss(.20,.0,m.add(z,m.mul(n,.12))),.8),c,(.60,.48,.36))
    h=m.add(m.mul(m.n('ShaderNodeTexVoronoi',Vector=m.P,Scale=430.).outputs[0],.25),m.mul(m.noise(60,4),.7)); return m.done(c,m.add(.52,m.mul(n,.25)),0.,0.,h,.0016)
MAT={}
for n,(o,_) in I.items():
    if n=='cloth': MAT[n]=cloth(n,'outfit_male_casualsuit01_dye.jpg','outfit_male_casualsuit01_normal.jpg',True)
    elif n=='jacket': MAT[n]=cloth(n,'outfit_male_casualsuit05_dye.jpg' if os.path.exists(T+'outfit_male_casualsuit05_dye.jpg') else 'outfit_male_casualsuit05_solid.jpg','outfit_male_casualsuit05_normal.jpg',False)
    elif n.startswith('head_'):
        MAT[n]=skin(n,img[n])
    elif n=='hands': [o.data.attributes.new(q,'FLOAT','POINT') for q in('hair','beard')]; MAT[n]=skin(n,img[n])
    elif n=='eyes': MAT[n]=N(n); m_=MAT[n]; c_=m_.img(img[n]); m_.done(m_.mix(1.,m_.mix(.45,c_,m_.grey(m_.bw(c_))),(.74,.68,.64),'MULTIPLY'),.08,0.)
    elif n=='gloves': MAT[n]=simple(n,img[n],.72,0.,3.,.5,500,True)
    else: MAT[n]=shoes(n,img[n],n=='shaft')
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.use_denoising=False
for o in bpy.data.objects: o.hide_render=True
hi.data.materials.clear(); hi.data.materials.append(MAT['cloth'].m); hi.data.polygons.foreach_set('material_index',[0]*len(hi.data.polygons)); hi.data.uv_layers[0].name='src'
from scipy import ndimage as nd; from PIL import Image
def dilate(a,m,far=10): d,i=nd.distance_transform_edt(~m,return_indices=True); r=a[i[0],i[1]]; return r
for P_ in ('col','nor','orm'):
    im=bpy.data.images.new(P_,SZ,SZ,alpha=True,float_buffer=False); im.colorspace_settings.name='sRGB' if P_=='col' else 'Non-Color'; im.generated_color=(0,0,0,0)
    tgt=bpy.data.materials.new('tgt'); tgt.use_nodes=True; ti=tgt.node_tree.nodes.new('ShaderNodeTexImage'); ti.image=im; tgt.node_tree.nodes.active=ti
    for n,(o,_) in I.items():
        MAT[n].use(P_); b=sc.render.bake; b.use_clear=False; b.margin=0; b.target='IMAGE_TEXTURES'; sc.cycles.samples=4; bpy.ops.object.select_all(action='DESELECT'); o.hide_render=False; o.data.materials.clear(); kw=dict(type='NORMAL' if P_=='nor' else 'EMIT',use_clear=False,margin=0); 
        if P_=='nor': kw['normal_space']='TANGENT'
        if n=='cloth':
            o.data.materials.append(tgt); o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons)); hi.hide_render=False; hi.select_set(True); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(use_selected_to_active=True,cage_extrusion=.02,max_ray_distance=.05,**kw); hi.hide_render=True
        else:
            mt=MAT[n]; q=mt.t.nodes.get('BK') or mt.t.nodes.new('ShaderNodeTexImage'); q.name='BK'; q.image=im; mt.t.nodes.active=q; o.data.materials.append(mt.m); o.data.polygons.foreach_set('material_index',[0]*len(o.data.polygons)); o.select_set(True); bpy.context.view_layer.objects.active=o; bpy.ops.object.bake(**kw)
        o.hide_render=True
    im.filepath_raw=W+'raw_'+P_+'.png'; im.file_format='PNG'; im.save(); A=np.asarray(Image.open(W+'raw_'+P_+'.png').convert('RGBA')); m=A[...,3]>200; print(P_,'fill %.2f'%m.mean(),flush=True); A=dilate(A[...,:3],m).astype(float)
    if P_!='nor': # brows: hair points dropped on to the skin
        if P_=='col':
            H=np.zeros((SZ,SZ))
            for n,P in BR.items():
                o=I['head_'+n][0]; t=bvh(o); u=areas(o,'UVMap'); cc=cos(o)
                for p in P:
                    q,_,f,_=t.find_nearest(Vector(p)); f=o.data.polygons[f]; vs=cc[list(f.vertices)]; w=1/(np.linalg.norm(vs-np.array(q),axis=1)+1e-5) if len(vs)!=3 else None
                    if w is None: e1,e2,e=vs[1]-vs[0],vs[2]-vs[0],np.array(q)-vs[0]; a_,b_,c_=e1@e1,e1@e2,e2@e2; d_,e_=e@e1,e@e2; dn=a_*c_-b_*b_+1e-12; y=(c_*d_-b_*e_)/dn; z_=(a_*e_-b_*d_)/dn; w=np.array([1-y-z_,y,z_])
                    w=w/w.sum(); x=w@u[list(f.loop_indices)]*SZ; H[min(SZ-1,int((1-x[1]/SZ)*SZ)),min(SZ-1,int(x[0]))]+=1
            BM=np.clip(nd.gaussian_filter(H,.8)*.30,0,.72)[...,None]
        A=A*(1-BM)+BM*(np.array([58,43,34]) if P_=='col' else np.array([0,200,0]))
    Image.fromarray(A.clip(0,255).astype(np.uint8)).save(W+'atlas_'+P_+'.png')
