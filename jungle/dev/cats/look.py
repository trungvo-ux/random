import sys,numpy as np; sys.path.insert(0,__file__.rsplit('/',1)[0]); from render import *
W='/opt/jungle/work_cats/'; which=sys.argv[1]; views=sys.argv[2].split(','); d=np.load(W+which+'.npz')
sys.path.insert(0,'.'); from sculpt import HX,EYE,ER
V=dict(side=((4,.42,0),(0,.40,-.12),2.05),front=((0,.55,5),(0,.42,.4),1.0),back=((0,.7,-5),(0,.42,-.4),1.0),q=((2.6,1.1,3.0),(0,.40,.02),1.75),top=((0,5,-.12),(0,0,-.121),2.05),
 hs=((3,.70,.72),(0,.69,.72),.50),hf=((0,.60,4),(0,.69,.72),.40),hq=((1.6,1.0,3.0),(0,.69,.72),.40),h3=((1.2,.75,2.6),(.0,.685,.74),.38),paw=((1.2,.5,1.4),(.1,.06,.36),.32),hl=((1.4,.05,1.8),(0,.66,.74),.36),m1=((.0,.62,4),(0,.64,.80),.20),m2=((2.2,.72,2.6),(.02,.65,.80),.22),rq=((2.4,1.0,-3.0),(0,.4,-.1),1.8))
sc=scene((900,560) if len(views)<3 else (700,470),10); mesh(d['v'],d['f'])
import bpy
for s in (1,-1):
    c=HX.out(EYE)*np.array([s,1,1]); th=np.linspace(0,np.pi,25); ph=np.linspace(0,2*np.pi,33); a,b=np.meshgrid(th,ph,indexing='ij'); r=ER*HX.sc; vv=np.stack([np.sin(a)*np.cos(b),np.cos(a),np.sin(a)*np.sin(b)],-1).reshape(-1,3)*r+c
    f=[]; 
    for i in range(24):
        for j in range(32): p=i*33+j; f+=[(p,p+1,p+34),(p,p+34,p+33)]
    mesh(vv,np.array(f),color=(.25,.17,.03),rough=.05,name='eye')
fs=[]
for v in views: e,a,o=V[v]; p=f'{W}v_{v}.png'; shoot(e,a,p,o); fs.append(p)
sheet(fs,W+'look.png',2 if len(fs)>1 else 1)
