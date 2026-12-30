import sys,numpy as np; sys.path.insert(0,__file__.rsplit('/',1)[0]); from render import *
W='/opt/jungle/work_cats/'; views=sys.argv[1].split(','); src=sys.argv[2] if len(sys.argv)>2 else W; lod=sys.argv[3] if len(sys.argv)>3 else '0'
from sculpt import HX,EYE,ER
import re; exec(re.search(r"V=dict\(.*?\n.*?\)\n",open(__file__.rsplit('/',1)[0]+'/look.py').read(),re.S).group(0))
V.update(bk=((0,3,-3),(0,.5,-.1),1.9),belly=((1.5,-2,.6),(0,.3,0),1.6),tail=((3,.4,-.9),(0,.35,-.75),.75),fl=((3,.6,0),(0,.52,-.05),.8))
sc=scene((900,560) if len(views)<3 else (700,470),14); d=np.load(W+'lods.npz'); o=mesh(d['v'+lod],d['f'+lod]); me=o.data; u=me.uv_layers.new(name='uv'); uu=d['u'+lod].copy(); uu[...,1]=1-uu[...,1]; u.data.foreach_set('uv',uu.ravel())
m=me.materials[0]; nt=m.node_tree; t=nt.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(src+'cat_color.webp'); nt.links.new(t.outputs[0],nt.nodes['Principled BSDF'].inputs[0]); nm=nt.nodes.new('ShaderNodeTexImage'); nm.image=bpy.data.images.load(src+'cat_normal.webp'); nm.image.colorspace_settings.name='Non-Color'; k=nt.nodes.new('ShaderNodeNormalMap'); nt.links.new(nm.outputs[0],k.inputs[1]); nt.links.new(k.outputs[0],nt.nodes['Principled BSDF'].inputs['Normal'])
for s in (1,-1):
    c=HX.out(EYE)*np.array([s,1,1]); th=np.linspace(0,np.pi,25); ph=np.linspace(0,2*np.pi,33); a,b=np.meshgrid(th,ph,indexing='ij'); vv=np.stack([np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)],-1).reshape(-1,3)*ER*HX.sc+c; f=[]
    for i in range(24):
        for j in range(32): p=i*33+j; f+=[(p,p+1,p+34),(p,p+34,p+33)]
    mesh(vv,np.array(f),color=(.25,.17,.03),rough=.05,name='eye')
fs=[]
for v in views: e,a,oo=V[v]; p=f'{W}t_{v}.png'; shoot(e,a,p,oo); fs.append(p)
sheet(fs,W+'tex.png',2 if len(fs)>1 else 1)
