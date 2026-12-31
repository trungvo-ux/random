# The trim sheet for modelled gear, painted in numpy (heights -> normals) and joined under the baked surfaces: assets/soldiers/{col,nor,orm}.webp (2048x2560, orm at half size).
import numpy as np, os
from PIL import Image
from scipy import ndimage as nd
W='/opt/jungle/work/soldiers/'; D='/home/user/random/clutch/assets/soldiers/'; H_,W_=512,2048; R=np.random.RandomState(5)
col=np.zeros((H_,W_,3)); hei=np.zeros((H_,W_)); rou=np.full((H_,W_),.85); met=np.zeros((H_,W_)); ns=np.ones((H_,W_))
def g(h,w,s): a=nd.gaussian_filter(R.randn(h,w),s,mode='wrap'); return a/a.std()
def put(x,y,w,h,c,z,r=.85,m=0.,k=1.):
    c=np.asarray(c,float); c=np.repeat(c[...,None],3,-1) if c.ndim==2 else c; col[y:y+h,x:x+w]=c; hei[y:y+h,x:x+w]=z; rou[y:y+h,x:x+w]=r; met[y:y+h,x:x+w]=m; ns[y:y+h,x:x+w]=k
def grid(h,w): return np.mgrid[0:h,0:w].astype(float)
def wear(h,w,a=.06): return 1+a*(g(h,w,18)*.7+g(h,w,5)*.5)
def cordura(h,w):
    y,x=grid(h,w); t=np.sin(x*np.pi/1.5)*np.sin(y*np.pi/1.5); return t*.25+g(h,w,.8)*.16
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def stitch(h,w,d,step=9): # dashed seam d px from the border
    y,x=grid(h,w); e=np.minimum(np.minimum(x,w-1-x),np.minimum(y,h-1-y)); l=np.exp(-((e-d)/1.1)**2); al=np.where(np.minimum(x,w-1-x)<np.minimum(y,h-1-y),y,x); return l*(np.sin(al*2*np.pi/step)>-.3),np.exp(-((e-d)/2.2)**2),e
# 0 molle: rows of webbing sewn down every 38 mm
h,w=256,512; y,x=grid(h,w); P=51.2; yy=(y+8)%P; web=ss(6,9,yy)*(1-ss(37,40,yy)); bar=np.exp(-(((x+26)%64-32)/2.2)**2); lift=web*(.9+2.2*(1-bar)*web); z=cordura(h,w)*(1-web*.4)+lift+web*np.sin(y*np.pi/2.)*.35-web*bar*1.2; c=.50*wear(h,w)*(1-.30*(1-web))*(1+.10*web)*(1-.35*np.exp(-((yy-41)/3.5)**2))*(1+.18*bar*web*(np.sin(y*1.6)>0)); put(0,0,w,h,c+cordura(h,w)*.02,z)
# 1 scarf: open weave with a small two-tone check
c0=(((x//8)%2)+((y//8)%2)==1)*1.; dia=((np.abs((x%64)-32)+np.abs((y%64)-32))<13)*1.; ln=((x%64)<4)|((y%64)<4); pat=np.clip(c0*.55+dia*.6+ln*.5,0,1); th=np.sin(x*np.pi/2)*np.sin(y*np.pi/2); c=(.62-.40*pat)*wear(h,w,.07)*(1+.06*th); put(512,0,w,h,c,th*.35+g(h,w,1.2)*.25+g(h,w,7)*1.4,.93)
# 2 knit
u=(x%8)/8; v=((y+np.abs((x%8)-4)*1.1)%7)/7; kn=np.sin(u*np.pi)**.7*(.45+.55*np.sin(v*np.pi)); c=.50*(.55+.55*kn)*wear(h,w,.07); put(1024,0,w,h,c,kn*2.1,.95)
# 3 painted shell: fine sand texture, chips on it
f=g(h,w,.9); ch=(g(h,w,3.2)+.5*g(h,w,1.2)>2.7)*1.; ch=nd.gaussian_filter(ch,.6); c=.50*wear(h,w,.08)*(1+.05*f)*(1-ch)+ch*.72; put(1536,0,w,h,c,f*.32-ch*1.,.72)
# 4 cordura with nothing on it
y0=256; c=.50*wear(h,w,.09)+cordura(h,w)*.03; put(0,y0,w,h,c,cordura(h,w)+g(h,w,9)*1.6)
# 5a straps, two of them, u along the length
for k in range(2):
    hh=48; yy,xx=grid(hh,w); e=np.minimum(yy,hh-1-yy); rib=np.sin(yy*np.pi/2.4); st=np.exp(-((e-7)/1.)**2)*(np.sin(xx*.75)>-.2); c=.5*wear(hh,w,.06)*(1+.08*rib+.05*np.sin(xx*np.pi/1.5))*(1-.35*(1-ss(0,3,e)))+st*.14; put(512,y0+hh*k,w,hh,c,rib*.5+st*.9+ss(0,4,e)*2.,.84)
# 5b pouch face: panel with double seam and a lip of webbing
hh,ww=160,256; st,l,e=stitch(hh,ww,9); st2,l2,_=stitch(hh,ww,16); c=.5*wear(hh,ww,.1)+cordura(hh,ww)*.03; c=c*(1-.28*np.maximum(l,l2)*.8)+(st+st2)*.15; c*=1-.35*(1-ss(0,5,e)); put(512,y0+96,ww,hh,c,cordura(hh,ww)-(l+l2)*1.3+(st+st2)*1.+g(hh,ww,8)*1.8+ss(0,6,e)*2)
# 5c hair/beard strands
yy,xx=grid(hh,ww); s=nd.gaussian_filter(R.randn(hh,ww),(9,.8),mode='wrap'); s/=s.std(); put(768,y0+96,ww,hh,np.clip(.5+.17*s,.1,.95),s*1.2,.8)
# 6 leather / rubber
v=nd.gaussian_filter(R.rand(h,w),1.6,mode='wrap'); v=(v-v.mean())/v.std(); c=.50*wear(h,w,.12)*(1+.07*v); put(1024,y0,w,h,c,v*.6+g(h,w,8)*1.2,.55)
# 7a metal, 7b lens, 7c plastic, 7d jersey
q=128; a=g(q,q,1.); put(1536,y0,q,q,.5*(1+.10*g(q,q,9)+.06*a),a*.15,.38,.9); yy,xx=grid(q,q); gl=np.stack([.030+.05*(1-yy/q),.034+.05*(1-yy/q)*.9,.040+.045*(1-yy/q)],-1)*3; put(1664,y0,q,q,gl,0,.08,.0); put(1792,y0,256,q,.5*wear(q,256,.06)*(1+.03*g(q,256,1.)),g(q,256,.9)*.28,.60)
j=np.sin(xx[:,:]*1.) if 0 else 0; yy,xx=grid(q,512); jr=np.sin(xx*np.pi/1.5)*(.6+.4*np.sin(yy*np.pi/2)); put(1536,y0+q,512,q,.5*wear(q,512,.09)*(1+.04*jr),jr*.4+g(q,512,6)*1.5,.92)
dx=(np.roll(hei,-1,1)-np.roll(hei,1,1))*.28; dy=(np.roll(hei,1,0)-np.roll(hei,-1,0))*.28; zz=1/np.sqrt(dx*dx+dy*dy+1); N=np.stack([-dx*zz,-dy*zz,zz],-1)*.5+.5
srgb=lambda l:np.where(l<.0031308,l*12.92,1.055*np.clip(l,1e-6,1)**(1/2.4)-.055)
L=lambda n:np.asarray(Image.open(W+'atlas_'+n+'.png').convert('RGB')).astype(float)/255
C=np.vstack([L('col'),srgb(col.clip(0,1))]); N=np.vstack([L('nor'),N]); O=np.vstack([L('orm'),np.stack([col[...,0]*0,rou,met],-1)])
# no flipped or missing normals
bad=N[...,2]<.55; N[bad]=(.5,.5,1.)
def save(a,n,q,s=1):
    im=Image.fromarray((a.clip(0,1)*255).round().astype(np.uint8)); 
    for d,k in((D,s),(D+'half/',s*2)): os.makedirs(d,exist_ok=True); i=im.resize((im.width//k,im.height//k),Image.LANCZOS) if k>1 else im; i.save(d+n+'.webp',quality=q,method=6); print(n,k,os.path.getsize(d+n+'.webp')//1024,'KB')
if __name__=='__main__': save(C,'col',82); save(N,'nor',74); save(O,'orm',80,2)
