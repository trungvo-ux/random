"""Road, leaf and water textures, all computed here."""
import numpy as np, sys
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter
from PIL import Image
O=sys.argv[1]; N=1024; rng=np.random.default_rng(3)
def stones(n,sharp):
    p=rng.random((n,2)); q=np.concatenate([p+[i,j] for i in(-1,0,1) for j in(-1,0,1)]); g=(np.arange(N)+.5)/N; X,Y=np.meshgrid(g,g); d,i=cKDTree(q).query(np.stack([X.ravel(),Y.ravel()],1),k=2); r=1/np.sqrt(n); e=np.clip((d[:,1]-d[:,0])/r*1.6,0,1)**sharp; k=i[:,0]%n; return e.reshape(N,N),k.reshape(N,N)
e1,k1=stones(42000,.6); e2,k2=stones(150000,.7); r1=rng.random(42000)[k1]; r2=rng.random(150000)[k2]; big=r1>.35
h=np.where(big,e1*(.45+.55*r1),.35*e2*r2); h=gaussian_filter(h,.7,mode='wrap'); alb=np.where(big,.40+.5*(rng.random(42000)[k1]-.35)*e1,.30+.12*r2)*(.55+.45*np.clip(h*1.6,0,1)); alb=gaussian_filter(alb,.5,mode='wrap')
gx=(np.roll(h,-1,1)-np.roll(h,1,1))*2.2; gy=(np.roll(h,-1,0)-np.roll(h,1,0))*2.2; l=np.sqrt(gx*gx+gy*gy+1)
im=np.stack([.5-.5*gx/l,.5+.5*gy/l,np.clip(alb*1.5,0,1)],-1); Image.fromarray((im*255).astype('u1')).save(O+'/road.webp',quality=88,method=5)
# waves: many directions, tiling
n=512; fx=np.fft.fftfreq(n)*n; KX,KY=np.meshgrid(fx,fx); k=np.hypot(KX,KY); amp=np.where(k>0,k**-1.9,0)*np.exp(-(k/150)**2)*(k>2.5)*(.35+np.abs((KX*.86+KY*.5)/np.maximum(k,1))**2); H=np.fft.ifft2(amp*np.exp(1j*rng.random((n,n))*2*np.pi)).real; H/=H.std(); gx=(np.roll(H,-1,1)-np.roll(H,1,1)); gy=(np.roll(H,-1,0)-np.roll(H,1,0)); s=3.2*max(gx.std(),gy.std()); Image.fromarray((np.clip(np.stack([.5+.5*gx/s,.5+.5*gy/s,.5+H/6],-1),0,1)*255).astype('u1')).save(O+'/wave.webp',quality=90,method=5)
# a spray of leaves
m=256; A=np.zeros((m*2,m*2)); C=np.zeros((m*2,m*2)); Y,X=np.mgrid[0:m*2,0:m*2]/(m*2)-.5
for i in range(420):
    a=rng.random()*6.28; r=.40*np.sqrt(rng.random()); cx,cy=r*np.cos(a),r*np.sin(a); t=a+rng.normal()*.9; L=.045+.02*rng.random(); w=L*.36; u=(X-cx)*np.cos(t)+(Y-cy)*np.sin(t); v=-(X-cx)*np.sin(t)+(Y-cy)*np.cos(t); ins=(u/L)**2+(v/(w*(1-.5*(u/L)**2)+1e-6))**2<1; C[ins]=.55+.45*rng.random()-.25*np.exp(-(v[ins]/.0025)**2); A[ins]=1
im=np.dstack([C*255]*3+[A*255]).astype('u1'); Image.fromarray(im,'RGBA').resize((m,m),Image.LANCZOS).save(O+'/leaf.webp',quality=85)
