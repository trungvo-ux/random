import urllib.request,ssl,os,io,numpy as np
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
ctx=ssl.create_default_context(cafile=os.path.expanduser('~/.ccr/ca-bundle.crt')); z=13; X=range(1306,1320); Y=range(3160,3171)
def g(t): x,y=t; return t,np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(f'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png',context=ctx,timeout=40).read())).convert('RGB')).astype(float)
o=np.zeros((len(Y)*256,len(X)*256),np.float32)
with ThreadPoolExecutor(16) as e:
    for (x,y),a in e.map(g,[(x,y) for x in X for y in Y]): o[(y-Y[0])*256:(y-Y[0]+1)*256,(x-X[0])*256:(x-X[0]+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
np.save('dem.npy',o); print(o.shape,o.min(),o.max())
