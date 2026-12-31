# High thin cloud, tileable. R: cirrus (wind-combed, warped), G: soft noise for haze and motes. Original, procedural.
import numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter, map_coordinates
N=512; r=np.random.default_rng(11)
def fbm(ax,ay,beta,seed):  # spectral noise: tileable by construction, stretched along x
    g=np.random.default_rng(seed); f=np.fft.fft2(g.normal(size=(N,N))); kx=np.fft.fftfreq(N)*N*ax; ky=np.fft.fftfreq(N)[:,None]*N*ay; k=np.sqrt(kx**2+ky**2); k[0,0]=1; a=k**(-beta/2)*np.exp(-(k/170)**2); a[0,0]=0; n=np.real(np.fft.ifft2(f*a)); return (n-n.mean())/n.std()
def warp(img,dx,dy): y,x=np.mgrid[0:N,0:N]; return map_coordinates(img,[y+dy,x+dx],order=1,mode='grid-wrap')
strand=fbm(5,1,3.0,1); big=fbm(1.5,1,3.6,2); w1,w2=fbm(1,1,4.4,3)*16,fbm(1,1,4.4,4)*13; fine=fbm(9,1,2.3,5)
s=warp(strand*.8+fine*.3,w1,w2); veil=1/(1+np.exp(-(big-.25)*2.6)); a=veil*np.clip(.42+.30*s,0,None)**1.5; a=1-np.exp(-a*2.1); a=gaussian_filter(a,.7,mode='wrap')
g=fbm(1.6,1,3.4,2); w1,w2=fbm(1,1,3.6,3)*20,fbm(1,1,3.6,4)*20; fine=fbm(6,1,2.0,5)
s=warp(strand*.75+fine*.35,w1,w2); c=np.clip(big*.55+.05,0,None)**.9; a=np.clip(c*(1+.55*s)+.12*np.clip(s,0,None)*(big>-.4),0,None); a=1-np.exp(-a*.95); a=gaussian_filter(a,.6,mode='wrap')
g=fbm(1,1,2.6,6); g=np.clip(g*.18+.5,0,1)
Image.fromarray(np.dstack([a*255,g*255,np.zeros_like(a)]).clip(0,255).astype('uint8')).save('/home/user/random/clutch/assets/light/cirrus.webp',quality=88,method=6)
Image.fromarray((a*255).astype('uint8')).save('/tmp/cirrus.png'); print(a.mean(),a.max())
