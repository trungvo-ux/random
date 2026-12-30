# Tiling close-up normals: woven cotton twill and skin pores
import numpy as np
from PIL import Image
from scipy import ndimage as nd
D='/home/user/random/jungle/assets/human/'; n=256; R=np.random.RandomState(3)
def out(h,k,f,q):
    dx=(np.roll(h,-1,1)-np.roll(h,1,1))*k; dy=(np.roll(h,1,0)-np.roll(h,-1,0))*k; z=1/np.sqrt(dx*dx+dy*dy+1); N=np.stack([-dx*z,-dy*z,z],-1); Image.fromarray(((N*.5+.5)*255).round().astype(np.uint8)).save(D+f,quality=q,method=6)
y,x=np.mgrid[0:n,0:n]; T=8; wob=nd.gaussian_filter(R.randn(n,n),9,mode='wrap'); wob*=1.2/abs(wob).max(); u=(x+wob*1.5)/T; v=(y+wob.T*1.5)/T
over=((np.floor(u)+np.floor(v)*1)%3)<1.5 # 2/1 twill: which thread is on top
warp=np.sqrt(np.clip(1-(2*(u%1)-1)**2,0,1))*(.6+.4*np.cos((v%1-.5)*np.pi)); weft=np.sqrt(np.clip(1-(2*(v%1)-1)**2,0,1))*(.6+.4*np.cos((u%1-.5)*np.pi)); h=np.where(over,warp,weft*.75); th=nd.gaussian_filter(R.randn(n,n),(6,1),mode='wrap'); h=nd.gaussian_filter(h+th*.35,.8,mode='wrap'); out(h,1.3,'weave.webp',72)
# pores: jittered cells with fine furrows between them
g=26; c=(np.stack(np.meshgrid(np.arange(g),np.arange(g)),-1)+.5+(R.rand(g,g,2)-.5)*.85)*n/g; c=c.reshape(-1,2); P=np.concatenate([c+[a*n,b*n] for a in(-1,0,1) for b in(-1,0,1)]); from scipy.spatial import cKDTree
d,_=cKDTree(P).query(np.stack([x,y],-1).reshape(-1,2),k=2); d1=d[:,0].reshape(n,n); d2=d[:,1].reshape(n,n); h=np.clip((d2-d1)/4,0,1)**.6*.7-np.exp(-(d1/1.6)**2)*.8+nd.gaussian_filter(R.randn(n,n),3,mode='wrap')*1.2; out(nd.gaussian_filter(h,.7,mode='wrap'),1.0,'pores.webp',72)

# crumple: small creases that cotton keeps from being worn, slubs in the yarn, worn and dirty patches. rg = normal, b = tone (shared by cloth and by the dirt on the arms)
n=512; R=np.random.RandomState(11); g=lambda s:(lambda a:a/a.std())(nd.gaussian_filter(R.randn(n,n),s,mode='wrap')); yy,xx=np.mgrid[0:n,0:n]
def warp(a,k): return nd.map_coordinates(a,[yy+g(22)*k,xx+g(22)*k],order=1,mode='grid-wrap')
rid=lambda a,w:np.exp(-(a/w)**2); h=warp(rid(g((9,26)),.22),14)*1.0+warp(rid(g((22,8)),.20),14)*.8+warp(rid(g(7),.25),6)*.45; h=nd.gaussian_filter(h,1.6,mode='wrap')*2.2+g(5)*.35+g(1.1)*.10
dx=(np.roll(h,-1,1)-np.roll(h,1,1))*.9; dy=(np.roll(h,1,0)-np.roll(h,-1,0))*.9; z=1/np.sqrt(dx*dx+dy*dy+1); slub=g((.7,9))*.5+g((9,.7))*.5; tone=np.clip(.5+.085*g(18)+.07*g(6)+.05*g(2.2)+.055*slub-.05*(h-h.mean()),0,1)
Image.fromarray((np.stack([-dx*z*.5+.5,-dy*z*.5+.5,tone],-1)*255).clip(0,255).round().astype(np.uint8)).save(D+'crumple.webp',quality=70,method=6)
