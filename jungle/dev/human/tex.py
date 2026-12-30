# Stage 4: dilate the bakes, pack ORM, write webp. Also the small alpha atlas (hair, brows, lashes) and the eye.
import numpy as np, glob, sys, os
from PIL import Image
from scipy import ndimage as nd
W='/opt/jungle/work/human/'; D='/home/user/random/jungle/assets/human/'; TX=glob.glob('/root/.cache/ara3d/*/textures')[0]+'/'
def load(n): return np.asarray(Image.open(W+n+'.png').convert('RGBA')).astype(np.float32)
def dilate(a,mask):
    d,i=nd.distance_transform_edt(~mask,return_indices=True); r=a[i[0],i[1]]; r[d>14]=np.median(a[mask],0); return r
Q=dict(col=86,nor=78,orm=80)
for at in (sys.argv[1].split(',') if len(sys.argv)>1 else ['skin','cloth','gear']):
    c,n,o,ao=[load(f'{at}_{p}') for p in('col','nor','orm','ao')]
    for a in(c,n,o,ao):  # rays that missed leave a hole: fill it from its neighbours
        m=a[...,3]>200
        if a is c: m&=a[...,:3].sum(-1)>0
        if a is n: m&=a[...,2]>40
        a[...,:3]=dilate(a[...,:3],m)
    A=nd.gaussian_filter(ao[...,0],1.2); O=np.stack([A,o[...,1],o[...,2]],-1)
    for k,v in(('col',c[...,:3]),('nor',n[...,:3]),('orm',O)):
        f=D+f'{at}_{k}.webp'; im=Image.fromarray(np.clip(v,0,255).round().astype(np.uint8)); 
        if k=='orm': im=im.resize((im.width//2,)*2,Image.LANCZOS)
        im.save(f,quality=Q[k] if at+k!='skinnor' else 66,method=6); print(f,os.path.getsize(f)//1024,'KB')
