# Stage 4: dilate the bakes, pack ORM, write webp. Also the small alpha atlas (hair, brows, lashes) and the eye.
import numpy as np, glob, sys, os
from PIL import Image
from scipy import ndimage as nd
W='/opt/jungle/work/human/'; D='/home/user/random/jungle/assets/human/'; TX=glob.glob('/root/.cache/ara3d/*/textures')[0]+'/'
def load(n): return np.asarray(Image.open(W+n+'.png').convert('RGBA')).astype(np.float32)
def dilate(a,mask):
    d,i=nd.distance_transform_edt(~mask,return_indices=True); r=a[i[0],i[1]]; r[d>14]=np.median(a[mask],0); return r
K=1.06; VEINS=[(w,a,[(x*K,y*K) for x,y in p]) for w,a,p in [
 (5,.75,[(1450,300),(1475,370),(1455,440),(1475,520)]),(4.5,.7,[(1475,370),(1530,430),(1545,520)]),(4.5,.65,[(1500,290),(1560,350),(1600,430),(1620,500)]),(4,.5,[(1530,430),(1590,425)]),
 (5,.75,[(1590,1400),(1510,1410),(1440,1390),(1350,1400)]),(4.5,.7,[(1510,1410),(1440,1455),(1340,1470)]),(4.5,.65,[(1580,1340),(1500,1320),(1420,1330),(1340,1330)]),(4,.5,[(1440,1390),(1420,1330)]),
 (7,.5,[(640,60),(660,180),(630,300),(670,420),(660,500)]),(6,.45,[(660,180),(740,280),(760,400),(750,490)]),(6,.4,[(840,60),(820,200),(850,330)]),
 (7,.5,[(60,420),(180,440),(300,410),(430,450),(510,440)]),(6,.45,[(180,440),(280,520),(400,540),(500,530)]),(6,.4,[(120,620),(260,640),(400,610)])]]
Q=dict(col=86,nor=78,orm=80)
for at in (sys.argv[1].split(',') if len(sys.argv)>1 else ['skin','cloth','gear']):
    c,n,o,ao=[load(f'{at}_{p}') for p in('col','nor','orm','ao')]
    for a in(c,n,o,ao):  # rays that missed leave a hole: fill it from its neighbours
        m=a[...,3]>200
        if a is c: m&=a[...,:3].sum(-1)>0
        if a is n: m&=a[...,2]>40
        a[...,:3]=dilate(a[...,:3],m)
    A=nd.gaussian_filter(ao[...,0],1.2); O=np.stack([A,o[...,1],o[...,2]],-1)
    if at=='skin': # veins on the backs of the hands and down the forearms, laid straight into the unwrap (2048 px coordinates)
        from scipy.interpolate import splprep,splev
        H=np.zeros(n.shape[:2],np.float32); C=np.zeros_like(H)
        for w,a,pts in VEINS:
            t,_=splprep(np.array(pts,float).T,s=0,k=min(3,len(pts)-1)); u=np.linspace(0,1,1600); X,Y=splev(u,t); X=X+3*np.sin(u*17+len(pts)+pts[0][0]); e=np.minimum(1,np.minimum(u,1-u)*7); L=np.zeros_like(H); np.maximum.at(L,(Y.astype(int).clip(0,2047),X.astype(int).clip(0,2047)),e.astype(np.float32)); q=nd.gaussian_filter(L,w); H=np.maximum(H,q/q.max()*a*w); C=np.maximum(C,q/q.max()*a)
        gx=(np.roll(H,-1,1)-np.roll(H,1,1))*.5; gy=(np.roll(H,1,0)-np.roll(H,-1,0))*.5; n[...,0]-=gx*127; n[...,1]-=gy*127; c[...,:3]*=1-C[...,None]*np.array([.20,.10,.05],np.float32)
    for k,v in(('col',c[...,:3]),('nor',n[...,:3]),('orm',O)):
        f=D+f'{at}_{k}.webp'; im=Image.fromarray(np.clip(v,0,255).round().astype(np.uint8)); 
        if k=='orm': im=im.resize((im.width//2,)*2,Image.LANCZOS)
        im.save(f,quality=Q[k] if at+k!='skinnor' else 66,method=6); print(f,os.path.getsize(f)//1024,'KB')
