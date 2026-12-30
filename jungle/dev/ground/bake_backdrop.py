"""Wrap-round forest silhouettes at three depths (R near, G middle, B far) for the sky dome. x = azimuth, y = height (top row = d.y .8, bottom = -.05)."""
import numpy as np, os
from PIL import Image, ImageDraw
from scipy import ndimage as nd
OUT='/home/user/random/jungle/assets/tex/backdrop.webp'; W,H=3072,768; chans=[]
for L,(n,tw,crown,blur,seed,hor,top) in enumerate([(15,15,150,2.6,5,.93,.16),(30,8,95,2.4,15,.90,.30),(56,4.5,60,2.6,27,.87,.44)]):
    r=np.random.default_rng(seed); im=Image.new('L',(W*2,H),0); d=ImageDraw.Draw(im); hy=hor*H
    def blob(x,y,R,dens,sq=.6):
        for _ in range(int(dens)):
            a=r.random()*6.283; q=np.sqrt(r.random())*R; px=x+np.cos(a)*q; py=y+np.sin(a)*q*sq; s=r.uniform(.035,.12)*R*(1.15-q/R*.6)+1.2; t=r.random()*3.14; c,sn=np.cos(t),np.sin(t); e=[(s*1.5*np.cos(k)*c-s*.7*np.sin(k)*sn,s*1.5*np.cos(k)*sn+s*.7*np.sin(k)*c) for k in np.arange(7)/7*6.283]; d.polygon([((px+u),py+v) for u,v in e],fill=255)
    def limb(x,y,a,l,w,g):
        x2,y2=x+np.cos(a)*l,y+np.sin(a)*l; mx,my=(x+x2)/2+r.normal()*l*.08,(y+y2)/2+r.normal()*l*.05; d.line([(x,y),(mx,my),(x2,y2)],fill=255,width=max(1,int(w)),joint='curve')
        if g>0:
            for _ in range(2+(r.random()<.4)): limb(x2,y2,a+r.normal()*.55,l*r.uniform(.5,.8),w*.62,g-1)
        if g<=1: blob(x2,y2,crown*r.uniform(.25,.62),60)
    # clumped, not evenly spaced: groups of trunks and real gaps
    xs=[]; x=0
    while x<W: x+=W/n*r.exponential(1.0); k=1+int(r.random()<.45)+int(r.random()<.2); xs+=[x+r.normal()*tw*4 for _ in range(k)]
    for x in xs:
        x=x%W+W*.5; w=tw*np.exp(r.normal()*.55); yt=(top+r.uniform(-.14,.26))*H; lean=r.normal()*.07*(hy-yt); b=r.normal()*w*1.6; pts=np.linspace(0,1,14); ctr=[x+lean*t+b*np.sin(t*3.1+x)*.9 for t in pts]; ys=hy+30+(yt-hy-30)*pts; hw=w*.5*(1-.5*pts)+w*.75*np.exp(-pts*16); d.polygon([(c-h,y) for c,h,y in zip(ctr,hw,ys)]+[(c+h,y) for c,h,y in zip(ctr,hw,ys)][::-1],fill=255)
        for _ in range(3): limb(ctr[-1],ys[-1],-1.57+r.normal()*.75,crown*r.uniform(.3,.7),w*.42,1)
        if r.random()<.5: j=r.integers(5,12); limb(ctr[j],ys[j],-1.57+(1 if r.random()<.5 else -1)*r.uniform(.5,1.2),crown*r.uniform(.3,.6),w*.3,1)
        if r.random()<.5: # liana
            q=x+r.normal()*crown*.5; y0=yt+20; d.line([(q+np.sin(t*4+x)*5,y0+t*(hy-y0)*r.uniform(.98,1)) for t in np.linspace(0,.8,12)],fill=255,width=max(1,int(tw*.16)))
    for _ in range(int(n*2.2)): blob(W*.5+r.random()*W,(top+r.uniform(-.38,.10))*H,crown*r.uniform(.5,1.2),110,.45)       # hanging canopy masses
    for _ in range(int(n*4.5)): R=crown*r.uniform(.25,.75); blob(W*.5+r.random()*W,hy-R*.25+10,R,90,.8)                                 # understorey
    a=np.asarray(im).astype(np.float32)/255; a=np.maximum(a[:,W//2:W//2+W],0)*1; full=np.asarray(im).astype(np.float32)/255; left=full[:,W+W//2:]; a[:,:W//2]=np.maximum(a[:,:W//2],left[:,:W//2]); right=full[:,:W//2]; a[:,W//2:]=np.maximum(a[:,W//2:],right)
    chans.append(nd.gaussian_filter(a,(blur,blur),mode=('nearest','wrap'))); print(L,a.mean())
I=Image.fromarray((np.stack(chans,-1)*255).astype(np.uint8)).resize((2048,512),Image.LANCZOS); I.save(OUT,quality=62,method=6); print(os.path.getsize(OUT)//1024,'KB'); I.resize((1600,400)).save('/tmp/g/bd.png')
