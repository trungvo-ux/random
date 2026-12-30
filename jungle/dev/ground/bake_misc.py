"""Canopy light mask (gobo), rock set, sky/IBL conversion."""
import sys, os, base64, numpy as np
sys.argv=['x','none'] if len(sys.argv)<2 else sys.argv
which=sys.argv[1]; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'bake_ground.py')).read().replace("globals()[sys.argv[1]]()",""))
def gobo():
    # 14 m of canopy seen from the sun: branches of leaves with a real hierarchy of holes, blurred by the solar disc
    S=1024; tile=14.; px=tile/S; r=np.random.default_rng(3); T=np.ones((S,S),np.float32); isl=sprites('island_tree_01-leaves.webp'); jac=sprites('jacaranda_tree-leaves.webp',300); s2=sprites('shrub_02-leaves.webp')
    dens=tnoise(S,5,8,4); b=Bed(S,tile,3)
    lo,hi=np.quantile(dens,.05),np.quantile(dens,.95)
    for i in range(15000):
        x,y=r.random(2)*S; d=(dens[int(y),int(x)]-lo)/(hi-lo)
        if r.random()>np.clip(d*1.5-.12,0.26,1): continue
        sp=(isl*2+s2+jac)[r.integers(len(isl)*2+len(s2)+len(jac))]; h,w=sp['a'].shape; L=r.uniform(.16,.5)/px; sc=L/h; ix,X,Y=b.window(x,y,L*.75); th=r.random()*6.28; c,sn=np.cos(th),np.sin(th); sq=r.uniform(.4,1); u=(X*c+Y*sn)/sc/sq+w/2; v=(-X*sn+Y*c)/sc+h/2
        a=nd.map_coordinates(sp['a'],[v.ravel(),u.ravel()],order=1,cval=0).reshape(X.shape); T[ix]=T[ix]*(1-.93*(a>.5))
    print('raw open',T.mean()); R=int(.10/px); y,x=np.mgrid[-R:R+1,-R:R+1]; k=(x*x+y*y<=R*R+.5).astype(np.float32); k/=k.sum(); B=nd.convolve(T,k,mode='wrap'); R2=R*2; y,x=np.mgrid[-R2:R2+1,-R2:R2+1]; k=(x*x+y*y<=R2*R2).astype(np.float32); k/=k.sum(); B2=nd.convolve(T,k,mode='wrap'); B=.6*B+.4*B2
    print('quantiles',np.quantile(B,[.1,.3,.5,.7,.9,.98])); I=Image.fromarray((np.clip(B,0,1)*255).astype(np.uint8)).resize((512,512),Image.LANCZOS); I.save(OUT+'gobo.webp',quality=88,method=6); print(os.path.getsize(OUT+'gobo.webp'))
def rock():
    im=lambda n:Image.open(PACK+'mossy_rock_2k_jpg/mossy_rock_'+n+'_2k.jpg').convert('RGB').resize((1024,1024),Image.LANCZOS)
    c=np.asarray(im('diff')).astype(np.float32)/255; ao=np.asarray(im('ao')).astype(np.float32)[...,:1]/255; c=lin(c); L=c.mean(-1,keepdims=True); c=(L+(c-L)*.62)*np.array([.80,.86,.80])*.62*(.35+.65*ao); n=np.asarray(im('nor')).astype(np.float32)/255; d=np.asarray(im('disp')).astype(np.float32)/255
    print('rock alb',c.mean((0,1))); n=np.stack([n[...,0],n[...,1],d[...,0]],-1)
    for a,s,q in((srgb(c),'_c',78),(n,'_n',80)): Image.fromarray((a*255+.5).astype(np.uint8)).save(OUT+'rock'+s+'.webp',quality=q,method=6); print(s,os.path.getsize(OUT+'rock'+s+'.webp')//1024)
def env():
    t=open('/opt/jungle/src/hdri/package/hdri/forest.exr.js').read(); raw=base64.b64decode(t.split('base64,')[1].split("'")[0]); open('/tmp/g/forest.exr','wb').write(raw)
    import bpy; I=bpy.data.images.load('/tmp/g/forest.exr'); w,h=I.size; a=np.empty(w*h*4,np.float32); I.pixels.foreach_get(a); a=a.reshape(h,w,4)[::-1,:,:3]; print(w,h,a.min(),a.mean((0,1)),np.quantile(a.mean(-1),[.1,.5,.9,.99,1]))
    Image.fromarray((srgb(a/(1+a)*1.4)*255).astype(np.uint8)).save('/tmp/g/forest.png')
    a=a.reshape(h//2,2,w//2,2,3).mean((1,3)); a=np.maximum(a,0); L=a.mean(-1,keepdims=True); a=L+(a-L)*.8; m=np.minimum(a.mean(-1,keepdims=True),1e9); a=a*np.where(m>1.2,(1.2+(1-np.exp(-(m-1.2)/3.2))*3.2)/np.maximum(m,1e-6),1)
    v=(np.arange(h//2)+.5)/(h//2); up=np.clip((.42-v)/.42,0,1)[:,None,None]; a=a*(np.array([.86,1.0,.72])*(1-up)+np.array([.86,1.0,.90])*up); print('env',a.shape,a.max(),a.mean((0,1)))
    b=np.ones((h//2,w//2,4),np.float16); b[...,:3]=a; b.tofile(OUT+'env.bin'); print(os.path.getsize(OUT+'env.bin'))
if which!='none': globals()[which]()
