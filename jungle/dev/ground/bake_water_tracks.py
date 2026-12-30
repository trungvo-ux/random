import numpy as np, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
OUT='/home/user/random/jungle/assets/tex/'
# small wind/current ripples: random-phase spectrum, tileable. RG normal, B crest height
S=512; r=np.random.default_rng(5); fx=np.fft.fftfreq(S)*S; X,Y=np.meshgrid(fx,fx); k=np.hypot(X,Y); a=np.arctan2(Y,X); A=np.where(k>0,1/np.maximum(k,1)**1.75,0)*np.exp(-(k/62)**2)*(1-np.exp(-(k/4)**2))*(.35+.65*np.cos(a)**2)
h=np.fft.ifft2(A*np.exp(1j*r.random((S,S))*6.283)).real; h/=h.std(); h=h-.16*np.abs(h)**1.4; gx=(np.roll(h,-1,1)-np.roll(h,1,1)); gy=(np.roll(h,-1,0)-np.roll(h,1,0)); s=.5/np.sqrt((gx**2+gy**2).mean()); nx,ny=-gx*s,gy*s; l=np.sqrt(nx*nx+ny*ny+1); im=np.stack([nx/l*.5+.5,ny/l*.5+.5,np.clip(h/5+.5,0,1)],-1)
Image.fromarray((im*255).astype(np.uint8)).save(OUT+'water_n.webp',quality=88,method=6)
# track depths: left a big cat's pug mark, right a lugged boot sole
W=256; im=Image.new('L',(W*2*2,W*2),0); d=ImageDraw.Draw(im); K=W*2
def el(cx,cy,rx,ry,ang,ox=0,v=255):
    t=Image.new('L',(K,K),0); ImageDraw.Draw(t).ellipse([K/2-rx*K,K/2-ry*K,K/2+rx*K,K/2+ry*K],fill=v); t=t.rotate(ang,translate=(0,0)); im.paste(Image.new('L',(K,K),v),(int(ox+cx*K-K/2),int(cy*K-K/2)),t)
for cx,cy,an in((.24,.40,14),(.40,.23,6),(.60,.23,-6),(.76,.40,-14)): el(cx,cy,.085,.115,an)
el(.5,.66,.22,.15,0); el(.36,.74,.10,.10,0); el(.64,.74,.10,.10,0); el(.5,.76,.09,.09,0)
b=Image.new('L',(K,K),0); q=ImageDraw.Draw(b); q.ellipse([.16*K,.02*K,.84*K,.62*K],fill=120); q.polygon([(.24*K,.4*K),(.76*K,.4*K),(.70*K,.74*K),(.30*K,.74*K)],fill=120); q.ellipse([.24*K,.64*K,.76*K,.98*K],fill=150)
m=np.asarray(b)>0
for i in range(18):
    y=(.05+i*.052)*K; q.line([(.1*K,y+.03*K),(.5*K,y-.01*K),(.9*K,y+.03*K)],fill=255,width=int(.020*K))
bb=np.asarray(b)*m; bb=bb.copy(); bb[int(.60*K):int(.66*K)]=bb[int(.60*K):int(.66*K)]//3; a=np.asarray(im).astype(np.float32); a=a.copy(); a[:,K:]=bb; a=nd.gaussian_filter(a,5); n=nd.gaussian_filter(r.random(a.shape),6); n=(n-n.min())/(n.max()-n.min()); a*=.65+.5*n; I=Image.fromarray(np.clip(a,0,255).astype(np.uint8)).resize((512,256),Image.LANCZOS); I.save(OUT+'tracks.webp',quality=85,method=6)
for f in('water_n','tracks'): print(f,os.path.getsize(OUT+f+'.webp')//1024,'KB')
