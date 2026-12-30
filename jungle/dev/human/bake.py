# Stage 3: procedural materials in object space, baked part by part into the atlases.  bake.py <atlas> <pass,pass> [size]
import sys,time,glob; sys.path.insert(0,'/home/user/random/jungle/dev/human')
from lib import *
AT=sys.argv[1]; PASS=sys.argv[2].split(','); SZ=int(sys.argv[3]) if len(sys.argv)>3 else 2048; ONLY=sys.argv[4].split(',') if len(sys.argv)>4 else None
bpy.ops.wm.open_mainfile(filepath=W+'low.blend'); O=bpy.data.objects; sc=bpy.context.scene
TX=glob.glob('/root/.cache/ara3d/*/textures')[0]+'/'
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.cycles.use_denoising=False
class N:
    """tiny node-graph builder"""
    def __init__(s,name): s.m=bpy.data.materials.new(name); s.t=s.m.node_tree; s.t.nodes.clear(); s.g=s.n('ShaderNodeNewGeometry'); s.P=s.g.outputs['Position']; s.out=s.n('ShaderNodeOutputMaterial'); s.xyz=s.n('ShaderNodeSeparateXYZ',Vector=s.P).outputs
    def n(s,k,_o=0,**kw):
        x=s.t.nodes.new(k)
        for a,b in kw.items():
            if a.startswith('_'): setattr(x,a[1:],b); continue
            i=x.inputs[int(a[1:])] if a[0]=='i' and a[1:].isdigit() else x.inputs[a.replace('_',' ')]
            if hasattr(b,'is_output') : s.t.links.new(b,i)
            elif isinstance(b,(tuple,list)) and len(b)==3 and i.type=='RGBA': i.default_value=(*b,1)
            else: i.default_value=b
        return x
    def ma(s,op,a,b=0.,c=0.,cl=False): return s.n('ShaderNodeMath',_operation=op,_use_clamp=cl,i0=a,i1=b,i2=c).outputs[0]
    def add(s,a,b): return s.ma('ADD',a,b)
    def mul(s,a,b): return s.ma('MULTIPLY',a,b)
    def sub(s,a,b): return s.ma('SUBTRACT',a,b)
    def inv(s,a): return s.ma('SUBTRACT',1.,a)
    def clamp(s,a): return s.ma('ADD',a,0.,cl=True)
    def ss(s,a,b,x):
        r=s.n('ShaderNodeMapRange',_interpolation_type='SMOOTHSTEP'); s.link(x,r.inputs[0]) if hasattr(x,'is_output') else setattr(r.inputs[0],'default_value',x)
        if a<b: r.inputs[1].default_value=a; r.inputs[2].default_value=b
        else: r.inputs[1].default_value=b; r.inputs[2].default_value=a; r.inputs[3].default_value=1; r.inputs[4].default_value=0
        return r.outputs[0]
    def link(s,a,b): s.t.links.new(a,b)
    def noise(s,sc_,d=4,r=.55,v=None,dist=0.,stretch=None,seed=0): 
        v=v or s.P
        if stretch or seed: v=s.n('ShaderNodeMapping',Vector=v); v.inputs['Scale'].default_value=stretch or (1,1,1); v.inputs['Location'].default_value=(seed*3.1,seed*1.7,seed*2.3); v=v.outputs[0]
        return s.n('ShaderNodeTexNoise',Vector=v,Scale=float(sc_),Detail=float(d),Roughness=r,Distortion=float(dist)).outputs[0]
    def vor(s,sc_,f='F1',v=None): return s.n('ShaderNodeTexVoronoi',_feature=f,Vector=v or s.P,Scale=float(sc_)).outputs[0]
    def mix(s,f,a,b,mode='MIX'): 
        x=s.n('ShaderNodeMix',_data_type='RGBA',_blend_type=mode); I=x.inputs
        for k,v in((0,f),(6,a),(7,b)):
            if hasattr(v,'is_output'): s.link(v,I[k])
            else: I[k].default_value=(*v,1) if isinstance(v,(tuple,list)) else (v if k==0 else (v,v,v,1))
        return x.outputs[2]
    def scale(s,c,f): 
        g=s.n('ShaderNodeCombineColor'); [s.link(f,g.inputs[i]) if hasattr(f,'is_output') else setattr(g.inputs[i],'default_value',f) for i in range(3)]; return s.mix(1.,c,g.outputs[0],'MULTIPLY')
    def img(s,f,srgb=True,uv=None):
        im=bpy.data.images.load(TX+f,check_existing=True); im.colorspace_settings.name='sRGB' if srgb else 'Non-Color'; x=s.n('ShaderNodeTexImage',_image=im); 
        if uv: s.link(uv,x.inputs[0])
        return x.outputs[0]
    def bw(s,c): return s.n('ShaderNodeRGBToBW',Color=c).outputs[0]
    def edge(s,r=.004): # 1 on worn convex edges
        p=s.g.outputs['Pointiness']; return s.ss(.52,.60,p)
    def cav(s): return s.ss(.49,.42,s.g.outputs['Pointiness'])
    def dot(s,v): return s.n('ShaderNodeVectorMath',_operation='DOT_PRODUCT',i0=s.g.outputs['Normal'],i1=v).outputs['Value']
    def done(s,col,rough,metal=0.,height=None,dist=.002,nimg=None):
        s.col,s.rough,s.metal=col,rough,metal; p=s.n('ShaderNodeBsdfPrincipled'); nn=None
        if nimg: nn=s.n('ShaderNodeNormalMap',Color=nimg,_uv_map='UVMap',Strength=s.nstr if hasattr(s,'nstr') else 1.0).outputs[0]
        if height is not None: 
            b=s.n('ShaderNodeBump',Height=height,Distance=dist,Strength=1.); 
            if nn: s.link(nn,b.inputs['Normal'])
            nn=b.outputs[0]
        if nn: s.link(nn,p.inputs['Normal'])
        s.p=p; return s
    def use(s,mode):
        if mode=='nor': s.link(s.p.outputs[0],s.out.inputs[0]); return
        e=s.n('ShaderNodeEmission')
        if mode=='col': s.link(s.col,e.inputs[0]) if hasattr(s.col,'is_output') else setattr(e.inputs[0],'default_value',(*s.col,1))
        else:
            c=s.n('ShaderNodeCombineColor'); c.inputs[0].default_value=1
            for i,v in((1,s.rough),(2,s.metal)):
                if hasattr(v,'is_output'): s.link(v,c.inputs[i])
                else: c.inputs[i].default_value=v
            s.link(c.outputs[0],e.inputs[0])
        s.link(e.outputs[0],s.out.inputs[0])
MUD=(.082,.050,.028); MUDW=(.040,.024,.013)
def mud(m,col,rough,amt):
    """splashed earth: colour and roughness. amt 0..1 socket"""
    n=m.noise(26,6,.62,seed=3); k=m.ss(.0,.42,m.sub(amt,m.mul(n,.95))); c=m.mix(m.noise(9,3,seed=5),MUDW,MUD); return m.mix(k,col,c),m.add(m.mul(rough,m.inv(k)),m.mul(k,m.add(.55,m.mul(m.noise(14,2),.3)))),k
def stitches(m,off=.022,asp=1.,double=True):
    """dashed seam near the border of a panel, from its own 0..1 UV. returns mask"""
    u=m.n('ShaderNodeUVMap',_uv_map='UVMap').outputs[0]; s=m.n('ShaderNodeSeparateXYZ',Vector=u).outputs; du=m.mul(m.ma('MINIMUM',s[0],m.inv(s[0])),asp); dv=m.ma('MINIMUM',s[1],m.inv(s[1])); d=m.ma('MINIMUM',du,dv)
    l=m.ma('MULTIPLY',m.ss(off*.28,0.,m.ma('ABSOLUTE',m.sub(d,off))),1.); 
    if double: l=m.ma('MAXIMUM',l,m.ss(off*.28,0.,m.ma('ABSOLUTE',m.sub(d,off*2.2))))
    return m.mul(l,m.ss(-.3,.2,m.ma('SINE',m.mul(m.add(s[0],s[1]),260.)))),l
def cloth(name,which):
    m=N(name); x,y,z=m.xyz[0],m.xyz[1],m.xyz[2]; h=None; ni=None
    SH=(.245,.176,.092); TR=(.105,.077,.044); big=m.noise(5,4,.6,seed=1); mid=m.noise(28,5,.6,seed=2); fine=m.noise(900,2,.6)
    if which=='fit':
        dye=m.bw(m.img('outfit_male_casualsuit01_dye.jpg',False)); shirt=m.ss(1.030,1.034,z); d1=m.ma('POWER',m.ma('DIVIDE',dye,.80),1.5); d2=m.ma('POWER',m.ma('DIVIDE',dye,.78),.9); base=m.mix(shirt,m.scale(TR,d2),m.scale(SH,d1)); ni=m.img('outfit_male_casualsuit01_normal.jpg',False); cavd=m.ss(.86,.62,dye); 
    else:
        shirt=m.ss(1.030,1.034,z) if which=='pocket' else 1.; base=m.mix(shirt,TR,SH) if which=='pocket' else SH; cavd=m.cav()
        if which=='cuff': base=m.scale(SH,.9)
    # sun and washing fade the high places, seams stay dark
    up=m.dot((0,0,1)); base=m.scale(base,m.add(.80,m.add(m.mul(big,.28),m.mul(mid,.14)))); base=m.mix(m.mul(m.ss(.3,.95,up),.22),base,(.30,.25,.17)); base=m.mix(m.mul(cavd,.35),base,m.scale(base,.45))
    base=m.mix(m.mul(m.edge(),.25),base,(.27,.225,.15)); rough=m.add(.80,m.mul(mid,.12)); hh=m.mul(fine,.12)
    # sweat: spine, under the pack straps, armpits, collar. Damp cloth is darker and a little shinier
    if which in('fit','cuff','pocket'):
        n=m.noise(11,4,.6,seed=7); ax=m.ma('ABSOLUTE',x)
        spine=m.mul(m.ss(.16,.02,m.add(ax,m.mul(n,.10))),m.mul(m.ss(-.01,.06,y),m.ss(1.06,1.2,z))); pit=m.ss(.115,.045,m.add(m.n('ShaderNodeVectorMath',_operation='LENGTH',i0=m.n('ShaderNodeCombineXYZ',X=m.sub(ax,.185),Y=m.add(y,.01),Z=m.mul(m.sub(z,1.33),.8)).outputs[0]).outputs['Value'],m.mul(n,.05))); coll=m.mul(m.ss(1.50,1.57,m.add(z,m.mul(n,.05))),m.ss(.14,.10,ax)); chest=m.mul(m.ss(.085,.02,m.add(ax,m.mul(n,.07))),m.mul(m.ss(-.05,-.1,y),m.ss(1.22,1.38,z)))
        sweat=m.mul(m.clamp(m.add(m.add(m.mul(spine,.85),pit),m.add(m.mul(coll,.7),m.mul(chest,.6)))),shirt if hasattr(shirt,'is_output') else 1.); base=m.mix(m.mul(sweat,.62),base,m.scale(base,.42)); rough=m.sub(rough,m.mul(sweat,.18))
        # dew and wet leaves soak the trousers from below
        wet=m.mul(m.ss(.80,.36,m.add(z,m.mul(n,.35))),m.inv(shirt) if hasattr(shirt,'is_output') else 0.); base=m.mix(m.mul(wet,.6),base,m.scale(base,.5)); rough=m.sub(rough,m.mul(wet,.2))
        kn=m.ss(.13,.03,m.add(m.n('ShaderNodeVectorMath',_operation='LENGTH',i0=m.n('ShaderNodeCombineXYZ',X=m.sub(ax,.150),Y=m.add(y,.11),Z=m.sub(z,.52)).outputs[0]).outputs['Value'],m.mul(n,.09)))
        seat=m.mul(m.ss(.13,.02,m.add(m.n('ShaderNodeVectorMath',_operation='LENGTH',i0=m.n('ShaderNodeCombineXYZ',X=m.sub(ax,.09),Y=m.sub(y,.13),Z=m.sub(z,.90)).outputs[0]).outputs['Value'],m.mul(n,.1))),.45)
        spl=m.add(m.add(m.mul(m.ss(.56,.24,z),.75),m.add(m.mul(kn,.85),seat)),m.mul(m.ss(.62,.72,m.noise(17,3,.5,seed=9)),.30)); base,rough,k=mud(m,base,rough,m.clamp(spl)); hh=m.add(hh,m.mul(k,.5))
    if which=='pocket': 
        st,l=stitches(m,.035,1.); base=m.mix(m.mul(st,.6),base,m.scale(base,1.7)); base=m.mix(m.mul(m.sub(l,m.mul(st,.7)),.25),base,m.scale(base,.55)); hh=m.sub(hh,m.mul(l,.45)); hh=m.add(hh,m.mul(m.noise(38,3,.5,dist=1.2),.9))
    if which=='cuff': hh=m.add(hh,m.mul(m.noise(55,3,.55,dist=1.,stretch=(1,1,1)),1.2))
    if which=='fit': m.nstr=1.25; hh=m.add(hh,m.mul(m.noise(30,3,.5,dist=.8),.55))
    return m.done(base,rough,0.,hh,.0022,ni)
def scarf(name):
    m=N(name); n=m.noise(9,4); c=m.scale((.150,.062,.045),m.add(.65,m.mul(n,.6))); c=m.mix(m.mul(m.ss(.55,.75,m.noise(40,4)),.4),c,(.22,.15,.11)); c=m.mix(m.mul(m.cav(),.6),c,m.scale(c,.4)); return m.done(c,.86,0.,m.add(m.mul(m.noise(60,3,dist=1.),.9),m.mul(m.noise(900,1),.15)),.0025)
def canvas(name,col=(.092,.082,.045),panel=False,wool=False):
    m=N(name); x,y,z=m.xyz[0],m.xyz[1],m.xyz[2]; big=m.noise(7,5,.6,seed=4); mid=m.noise(45,5,.6); c=m.scale(col,m.add(.62,m.add(m.mul(big,.50),m.mul(mid,.25)))); up=m.dot((0,0,1)); c=m.mix(m.mul(m.ss(.2,.9,up),.25),c,m.scale(col,1.9)); c=m.mix(m.mul(m.edge(),.55),c,m.scale(col,2.5)); c=m.mix(m.mul(m.cav(),.65),c,m.scale(col,.32)); h=m.add(m.mul(m.noise(32,4,.55,dist=1.),1.0),m.mul(m.noise(700,2),.16)); r=m.add(.78,m.mul(mid,.14))
    if wool:
        ax=m.ma('ABSOLUTE',x); st=m.ma('MAXIMUM',m.mul(m.ss(.128,.131,ax),m.ss(.146,.143,ax)),m.mul(m.ss(.151,.153,ax),m.ss(.158,.156,ax))); c=m.mix(m.mul(st,.8),c,(.060,.020,.014)); c=m.scale(c,m.add(.75,m.mul(m.noise(420,3,.7),.5))); h=m.add(m.mul(m.noise(240,4,.7),.7),m.mul(m.noise(40,3),.6)); r=.93
    wet=m.ss(.52,.70,m.add(m.noise(8,4,.6,seed=8),m.mul(m.ss(1.25,1.08,z),.18))); c=m.mix(m.mul(wet,.5),c,m.scale(c,.45)); r=m.sub(r,m.mul(wet,.17))
    if panel: st,l=stitches(m,.028,1.); c=m.mix(m.mul(st,.55),c,(.22,.19,.11)); h=m.sub(h,m.mul(l,.7)); c=m.mix(m.mul(m.sub(l,m.mul(st,.8)),.3),c,m.scale(c,.5))
    a=m.add(m.mul(m.ss(1.24,1.06,z),.42),m.mul(m.ss(.6,.72,m.noise(21,3,.5,seed=6)),.32)); c,r,k=mud(m,c,r,m.clamp(a)); return m.done(c,r,0.,h,.0022)
def leather(name,col=(.052,.026,.014),mudz=None,rough=.46,worn=(.17,.095,.05),bump=1.):
    m=N(name); z=m.xyz[2]; big=m.noise(16,5,.6); fine=m.noise(130,5,.65); c=m.scale(col,m.add(.6,m.mul(big,.75))); wear=m.ma('MULTIPLY',m.clamp(m.add(m.edge(),m.ss(.60,.72,m.noise(60,6,.7,seed=2)))),.55); c=m.mix(wear,c,worn); c=m.mix(m.mul(m.cav(),.7),c,m.scale(col,.3)); r=m.add(rough,m.add(m.mul(fine,.20),m.mul(wear,.25))); h=m.add(m.mul(m.vor(520),.22*bump),m.add(m.mul(m.noise(34,5,.6,dist=1.5),.28*bump),m.mul(fine,.16*bump)))
    if mudz: c,r,k=mud(m,c,r,m.clamp(m.ss(mudz[1],mudz[0],z))); h=m.add(h,m.mul(k,.8))
    return m.done(c,r,0.,h,.0013)
def shoe(name):
    m=N(name); z=m.xyz[2]; t=m.img('outfit_shoes01.jpg'); l=m.bw(t); c=m.mix(.72,t,m.scale((.115,.060,.032),m.mul(l,7.5))); c=m.scale(c,.42); r=m.add(.42,m.mul(m.noise(120,5,.65),.25)); w=m.mul(m.ss(.58,.7,m.noise(70,6,.7)),.4); c=m.mix(w,c,(.16,.095,.055)); c=m.mix(m.ss(.030,.018,z),c,(.02,.018,.016)); c,r,k=mud(m,c,r,m.clamp(m.add(m.ss(.33,-.16,z),m.mul(m.ss(.045,.0,z),.5)))); m.nstr=1.2; return m.done(c,r,0.,m.add(m.mul(m.vor(480),.16),m.mul(k,.9)),.0014,m.img('outfit_shoes01_normal.jpg',False))
def metal(name,col=(.40,.27,.12)):
    m=N(name); n=m.noise(110,5,.65); t=m.ss(.45,.68,n); c=m.mix(t,col,(.075,.05,.028)); c=m.mix(m.mul(m.cav(),.7),c,(.03,.022,.015)); return m.done(c,m.add(.32,m.mul(t,.35)),m.sub(1.,m.mul(t,.75)),m.mul(n,.4),.0005)
def felt(name):
    m=N(name); x,y,z=m.xyz[0],m.xyz[1],m.xyz[2]; big=m.noise(13,5,.62); mid=m.noise(70,5,.65); col=(.120,.080,.048); c=m.scale(col,m.add(.55,m.add(m.mul(big,.65),m.mul(mid,.25)))); up=m.dot((0,0,1)); c=m.mix(m.mul(m.ss(.4,1.,up),.20),c,(.20,.15,.10)); c=m.mix(m.mul(m.edge(),.55),c,(.24,.175,.115)); c=m.mix(m.mul(m.cav(),.6),c,(.03,.02,.013))
    # sweat rising from the band, tide line at its edge
    zz=m.add(m.add(z,m.mul(big,.030)),m.mul(y,-.087)); sw=m.mul(m.ss(1.832,1.810,zz),m.ss(1.75,1.77,z)); c=m.mix(m.mul(sw,.55),c,m.scale(c,.42)); tide=m.ss(.005,0.,m.ma('ABSOLUTE',m.sub(zz,1.833))); c=m.mix(m.mul(tide,.35),c,(.23,.18,.125)); r=m.sub(.93,m.mul(sw,.14)); sp=m.ss(.60,.70,m.noise(30,3,.5,seed=5)); c=m.mix(m.mul(sp,.35),c,m.scale(c,.55)); h=m.add(m.mul(m.noise(420,4,.7),.45),m.add(m.mul(mid,.5),m.mul(big,.7))); return m.done(c,r,0.,h,.0018)
def plain(name,col,r,mt=0.): 
    m=N(name); n=m.noise(90,4); return m.done(m.mix(m.ss(.45,.7,n),col,tuple(x*.6 for x in col)),m.add(r,m.mul(n,.15)),mt,n,.0004)
def skin(name):
    m=N(name); x,y,z=m.xyz[0],m.xyz[1],m.xyz[2]; ax=m.ma('ABSOLUTE',x); t=m.img('skin_middleage_caucasian_male.jpg'); head=m.ss(.30,.29,ax)
    c=m.mix(1.,t,(.74,.63,.545),'MULTIPLY') # tan
    n=m.noise(22,5,.6); f=m.noise(150,4,.6); c=m.scale(c,m.add(.80,m.add(m.mul(n,.26),m.mul(f,.14))))
    inn=m.mul(m.mul(m.ss(-.1585,-.1565,y),m.ss(.046,.044,ax)),m.mul(m.ss(1.585,1.60,z),m.mul(m.ss(1.68,1.665,z),m.ss(-.045,-.05,y)))); inn=m.mul(inn,m.ss(-.2,.35,m.dot((0,1,0))))
    # sun: nose, cheekbones, ears, back of the neck; knuckles
    def blob(cx,cy,cz,r0,r1): return m.ss(r0,r1,m.n('ShaderNodeVectorMath',_operation='LENGTH',i0=m.n('ShaderNodeCombineXYZ',X=m.sub(ax,cx),Y=m.sub(y,cy),Z=m.sub(z,cz)).outputs[0]).outputs['Value'])
    red=m.clamp(m.add(m.add(blob(0,-.175,1.665,.04,.008),blob(.045,-.135,1.67,.035,.008)),m.add(blob(.078,-.04,1.69,.04,.01),m.mul(m.ss(-.01,.03,y),m.ss(1.68,1.60,z))))); c=m.mix(m.mul(m.mul(red,head),.42),c,m.mix(1.,c,(1.05,.66,.56),'MULTIPLY'))
    kn=m.mul(m.inv(head),m.ss(.51,.6,m.g.outputs['Pointiness'])); c=m.mix(m.mul(kn,.25),c,m.mix(1.,c,(1.,.72,.62),'MULTIPLY'))
    # stubble: hair-sized dots over a shadow, thinning up the cheek
    jaw=m.mul(m.ss(1.672,1.640,m.add(z,m.mul(m.sub(ax,.03),-.42))),m.mul(m.ss(1.545,1.585,m.add(z,m.mul(n,.02))),m.ss(-.035,-.055,m.add(y,m.mul(n,.012))))); lips=blob(0,-.158,1.630,.0255,.019); lips=m.mul(m.ss(.030,.022,ax),m.mul(m.ss(1.617,1.622,z),m.ss(1.643,1.638,z))); jaw=m.mul(m.mul(jaw,m.inv(lips)),head)
    st=m.vor(640.); dots=m.ss(.34,.14,st); st2=m.ss(.30,.1,m.vor(480.)); hair=m.mul(m.clamp(m.add(dots,st2)),m.ss(.25,.6,m.add(jaw,m.mul(f,.25)))); c=m.mix(m.mul(jaw,.38),c,m.mix(1.,c,(.50,.47,.47),'MULTIPLY')); c=m.mix(m.mul(m.mul(hair,jaw),.72),c,(.030,.021,.016))
    # scalp shows through short hair at the nape and temples
    # dirt: smears on cheek, forearms, under the nails and in the creases of the hand
    d=m.mul(m.ss(.52,.72,m.noise(24,6,.68,seed=6)),m.add(m.mul(head,.30),m.mul(m.inv(head),.62))); d=m.ma('MAXIMUM',d,m.mul(m.mul(m.cav(),m.inv(head)),.55)); c=m.mix(d,c,(.085,.050,.030))
    c=m.mix(m.mul(inn,.93),c,(.018,.007,.005)); pores=m.vor(900.); por=m.ss(.0,.30,pores); wr=m.vor(260.,'DISTANCE_TO_EDGE'); wrk=m.ss(0.,.10,wr); h=m.add(m.mul(por,.22),m.add(m.mul(wrk,m.add(.08,m.mul(m.inv(head),.30))),m.mul(f,.22))); h=m.add(h,m.mul(m.mul(hair,jaw),.8))
    sweat=m.ss(.50,.66,m.noise(10,4,seed=2)); r=m.add(m.sub(.50,m.mul(sweat,.14)),m.add(m.mul(f,.12),m.mul(d,.22))); r=m.sub(r,m.mul(m.mul(lips,head),.10)); return m.done(c,r,0.,h,.0009)
MAT=dict(Head=skin,Arms=skin,Outfit=lambda n:cloth(n,'fit'),Cuffs=lambda n:cloth(n,'cuff'),PocketsC=lambda n:cloth(n,'pocket'),Scarf=scarf,Shoes=shoe,BootShaft=lambda n:leather(n,(.060,.032,.018),(-.16,.33),.44),Laces=lambda n:plain(n,(.045,.032,.02),.8),Eyelets=metal,Facing=lambda n:leather(n,(.050,.026,.015),(-.16,.33)),Hat=felt,HatBand=lambda n:leather(n,(.035,.020,.013),None,.5),Belt=leather,BeltBuckle=metal,Canteen=lambda n:canvas(n,(.075,.072,.045)),CanteenCap=lambda n:plain(n,(.03,.03,.028),.45),CanteenStrap=lambda n:canvas(n,(.11,.095,.055)),Sheath=leather,KnifeGrip=lambda n:plain(n,(.05,.028,.016),.4),ShoulderStraps=lambda n:canvas(n,(.105,.090,.050)),StrapMetal=metal,P_bag=canvas,P_lid=lambda n:canvas(n,(.098,.086,.047),True),P_pockets=canvas,P_flaps=lambda n:canvas(n,(.098,.086,.047),True),P_roll=lambda n:canvas(n,(.135,.115,.085),False,True),P_straps=lambda n:leather(n,(.066,.034,.018)),P_metal=metal)
parts=[o.name[4:] for o in O if o.name.startswith('low_') and o['atlas']==AT]
for o in O: o.hide_render=True
for o in O:
    if o.type=="MESH":
        for x in o.modifiers:
            if x.type=="ARMATURE": x.show_render=x.show_viewport=False
mats={p:MAT[p]('m_'+p) for p in parts}
for p in parts: h=O['hi_'+p]; h.data.materials.clear(); h.data.materials.append(mats[p].m); h.data.polygons.foreach_set('material_index',[0]*len(h.data.polygons))
for P_ in PASS:
    fn=f'{W}{AT}_{P_}.png'; im=bpy.data.images.new(P_,SZ,SZ,alpha=True,float_buffer=False); im.colorspace_settings.name='sRGB' if P_=='col' else 'Non-Color'; im.generated_color=(0,0,0,0); T0=time.time()
    tgt=bpy.data.materials.new('tgt'); tn=tgt.node_tree.nodes; ti=tn.new('ShaderNodeTexImage'); ti.image=im; tn.active=ti
    if P_=='ao':
        ao=tn.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value=.10; ao.samples=8; e=tn.new('ShaderNodeEmission'); tgt.node_tree.links.new(ao.outputs['AO'],e.inputs[0]); tgt.node_tree.links.new(e.outputs[0],[x for x in tn if x.type=='OUTPUT_MATERIAL'][0].inputs[0])
        for o in O:
            if o.name.startswith('low_'): o.hide_render=False
    for p in parts:
        l,h=O['low_'+p],O['hi_'+p]; l.data.materials.clear(); l.data.materials.append(tgt); l.data.polygons.foreach_set('material_index',[0]*len(l.data.polygons)); bpy.ops.object.select_all(action='DESELECT'); l.hide_render=False; l.hide_set(False); t=time.time()
        if ONLY and p not in ONLY: continue
        b=sc.render.bake; b.use_clear=False; b.margin=0 if P_=='ao' else 0; b.target='IMAGE_TEXTURES'
        if P_=='ao': sc.cycles.samples=6; l.select_set(True); bpy.context.view_layer.objects.active=l; bpy.ops.object.bake(type='EMIT',use_clear=False,margin=0)
        else:
            mats[p].use(P_); h.hide_render=False; h.hide_set(False); h.select_set(True); l.select_set(True); bpy.context.view_layer.objects.active=l; sc.cycles.samples=6 if P_=='nor' else 3
            bpy.ops.object.bake(type='NORMAL' if P_=='nor' else 'EMIT',use_selected_to_active=True,cage_extrusion=.006,max_ray_distance=.016,use_clear=False,margin=0,normal_space='TANGENT'); h.hide_render=True; l.hide_render=True
    im.filepath_raw=fn; im.file_format='PNG'; im.save(); print(AT,P_,'%.0fs'%(time.time()-T0),flush=True)
