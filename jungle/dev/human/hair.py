import numpy as np, glob
from PIL import Image
from scipy import ndimage as nd
D='/home/user/random/jungle/assets/human/'; TX=glob.glob('/root/.cache/ara3d/*/textures')[0]+'/'
def fill(a):
    m=a[...,3]>90; i=nd.distance_transform_edt(~m,return_distances=False,return_indices=True); b=a.copy(); b[...,:3]=a[...,:3][i[0],i[1]]; return b
A=np.zeros((1024,1024,4),np.float32); S=[('hair_short01.png',0,0,768,None),('eyebrows_eyebrow001.png',768,0,256,None),('eyelashes_eyelashes01.png',768,256,256,None)]
for f,x,y,s,_ in S:
    im=Image.open(TX+f).convert('RGBA'); print(f,im.size); a=fill(np.asarray(im.resize((s,s),Image.LANCZOS)).astype(np.float32)); a[...,3]=255*(a[...,3]/255)**(.8 if 'brow' in f else 1); l=a[...,:3].mean(-1)
    if 'hair' in f: l=(l-l.mean())/l.std(); g=np.clip(.60+.20*l,.12,1.2); a[...,:3]=np.stack([g*128,g*96,g*70],-1)
    elif 'brow' in f: a[...,:3]=np.array([112,84,62])*(.6+.8*(l/255))[...,None]
    else: a[...,:3]=(18,13,10)
    A[y:y+s,x:x+s]=a
Image.fromarray(A.clip(0,255).astype(np.uint8)).save(D+'hair.webp',quality=60,alpha_quality=70,method=6,exact=True)
from PIL import ImageEnhance; e=ImageEnhance.Color(Image.open(TX+'eyes_brown.png').convert('RGB')).enhance(.72); E_=np.asarray(e.resize((512,512),Image.LANCZOS)).astype(np.float32); E_*=np.array([.86,.94,.92]); Image.fromarray(E_.clip(0,255).astype(np.uint8)).save(D+'eye.webp',quality=85,method=6)
