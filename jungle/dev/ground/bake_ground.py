"""Bakes tileable ground layers by dropping thousands of photo leaves, twigs, moss sprigs and pebbles into a height
buffer: every piece settles on what is already there, so overlaps, contact shade and normals are real.
Out: <layer>_c.webp (albedo with soft cavity shade) and <layer>_n.webp (RG normal xy OpenGL, B height).
Run: /opt/jungle/bl/bin/python bake_ground.py litter|moss|dirt"""
import sys, os, numpy as np
from PIL import Image
from scipy import ndimage as nd
SRC='/opt/jungle/src/scans/scans/'; PACK='/opt/jungle/src/enviropack/package/asset/'; OUT='/home/user/random/jungle/assets/tex/'
def lin(c): return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def srgb(c): c=np.clip(c,0,1); return np.where(c<=.0031308,c*12.92,1.055*c**(1/2.4)-.055)
def sprites(name, minpx=600):
    a=np.asarray(Image.open(SRC+name).convert('RGBA')).astype(np.float32)/255; lab,n=nd.label(a[...,3]>.35); out=[]
    for i,s in enumerate(nd.find_objects(lab)):
        m=lab[s]==i+1
        if m.sum()<minpx: continue
        c=a[s].copy(); c[...,3]*=nd.binary_dilation(m); idx=nd.distance_transform_edt(c[...,3]<.6,return_distances=False,return_indices=True); c[...,:3]=c[...,:3][tuple(idx)]; c[...,:3]=lin(c[...,:3])
        L=c[...,:3].mean(-1); w=c[...,3]>.5; L=L/L[w].mean(); L=L/np.maximum(nd.gaussian_filter(L,14)/1,.2); out.append(dict(rgb=c[...,:3],a=c[...,3],L=np.clip(L,.3,2.2)))
    return out
def tnoise(S,cells,seed,octs=4):
    r=np.random.default_rng(seed); o=np.zeros((S,S),np.float32); amp=1; t=0
    for k in range(octs):
        g=r.random((cells,cells)).astype(np.float32); z=nd.zoom(np.pad(g,3,mode='wrap'),S/cells,order=3); p=int(round(3*S/cells)); o+=amp*z[p:p+S,p:p+S]; t+=amp; amp*=.5; cells=min(cells*2,S//2)
    return o/t
class Bed:
    def __init__(s,S,tile,seed): s.S=S; s.px=tile/S; s.r=np.random.default_rng(seed); s.H=np.zeros((S,S),np.float32); s.C=np.zeros((S,S,3),np.float32); s.R=np.ones((S,S),np.float32)
    def window(s,cx,cy,rad):
        x=np.arange(int(cx-rad),int(cx+rad)+1); y=np.arange(int(cy-rad),int(cy+rad)+1); X,Y=np.meshgrid(x-cx,y-cy); return np.ix_(y%s.S,x%s.S),X.astype(np.float32),Y.astype(np.float32)
    def leaf(s,sp,length,color,curl=.0,bend=.0,tilt=.0,fold=.0,sink=0,detail=.8,aspect=1,q=.55,var=None,x=None,y=None):
        r=s.r; h,w=sp['a'].shape; L=length/s.px; sc=L/h; W=w*sc*aspect; th=r.random()*6.283; cx,cy=(r.random()*s.S,r.random()*s.S) if x is None else (x,y); rad=np.hypot(L,W)/2+1; ix,X,Y=s.window(cx,cy,rad)
        c,sn=np.cos(th),np.sin(th); kink=r.normal()*.12; u=(X*c+Y*sn); v=(-X*sn+Y*c); v=v+kink*(u*u)/L
        iu=u/sc/aspect+w/2; iv=v/sc+h/2; ok=(iu>=0)&(iu<w-1)&(iv>=0)&(iv<h-1)
        if not ok.any(): return
        co=[iv.ravel(),iu.ravel()]; al=nd.map_coordinates(sp['a'],co,order=1,cval=0).reshape(X.shape); m=ok&(al>.5)
        if m.sum()<4: return
        un=u/(W/2+1e-3); vn=v/(L/2); ta=r.random()*6.283
        z=length*(curl*un*un*.5+bend*vn*vn*.5+fold*np.abs(un)*.35)+tilt*length*.5*(np.cos(ta)*un*.4+np.sin(ta)*vn)+r.random()*0+.0006
        old=s.H[ix]; under=old[m]; base=np.quantile(under-z[m],q)-sink; z=z+base+.0008; wins=m&(z>old)
        if not wins.any(): return
        D=nd.map_coordinates(sp['L'],co,order=1,mode='nearest').reshape(X.shape); col=np.asarray(color,np.float32)[None,None]*(1-detail+detail*D)[...,None]
        if var is not None: col=col*(1+(var[ix]-.5)[...,None]*1.3)
        old[wins]=(z+ (D-1)*.0008)[wins]; s.H[ix]=old; oc=s.C[ix]; oc[wins]=col[wins]; s.C[ix]=oc; return
    def twig(s,length,rad,color,x=None,y=None):
        r=s.r; L=length/s.px; R=rad/s.px; cx,cy=r.random(2)*s.S if x is None else (x,y); th=r.random()*6.283; ix,X,Y=s.window(cx,cy,L/2+R*2+3); c,sn=np.cos(th),np.sin(th); u=X*c+Y*sn; v=-X*sn+Y*c
        a1,a2,p1,p2=r.normal()*.05*L,r.normal()*.018*L,r.random()*6,r.random()*6; v=v-a1*np.sin(u/L*3+p1)-a2*np.sin(u/L*11+p2); taper=R*(1-.55*(u/L+.5))*(1+.12*np.sin(u/R*.35+p1)); m=(np.abs(v)<taper)&(np.abs(u)<L/2)
        if not m.any(): return
        z=np.sqrt(np.maximum(taper*taper-v*v,0))*s.px; old=s.H[ix]; base=np.quantile(old[m],.8)-rad*.25; z=z+base; w=m&(z>old); g=.75+.5*np.random.default_rng(int(cx)).random(X.shape); g=nd.gaussian_filter(g,(.7,.7)); old[w]=z[w]; s.H[ix]=old; oc=s.C[ix]; oc[w]=(np.asarray(color)[None,None]*g[...,None])[w]; s.C[ix]=oc
    def pebble(s,rad,color,flat=.5,bury=.45):
        r=s.r; R=rad/s.px; cx,cy=r.random(2)*s.S; ix,X,Y=s.window(cx,cy,R*1.5+2); th=r.random()*6.28; c,sn=np.cos(th),np.sin(th); u=X*c+Y*sn; v=(-X*sn+Y*c)*(1.1+r.random()*.5); an=np.arctan2(v,u); q=np.hypot(u,v)/(R*(1+.1*np.sin(an*3+th)+.06*np.sin(an*5+cx)))
        m=q<1; 
        if not m.any(): return
        z=np.sqrt(np.maximum(1-q**2.6,0))*rad*flat; old=s.H[ix]; z=z+np.median(old[m])-rad*flat*bury; w=m&(z>old); old[w]=z[w]; s.H[ix]=old; oc=s.C[ix]; g=1+r.normal(size=X.shape)*.12; g=nd.gaussian_filter(g,.6); oc[w]=(np.asarray(color)[None,None]*g[...,None])[w]; s.C[ix]=oc
    def save(s,name,size,qc=80,qn=82,ao_k=1.0,shade=.75,nscale=1.0):
        H=s.H; ao=np.ones_like(H)
        for rad,k in((2.2,.5),(6,.75),(18,.8),(50,.5)): ao*=np.clip(1-k*ao_k*np.maximum(nd.gaussian_filter(H,rad,mode='wrap')-H,0)/(rad*s.px),.18,1)
        Hs=nd.gaussian_filter(H,.7,mode='wrap'); gx=(np.roll(Hs,-1,1)-np.roll(Hs,1,1))/(2*s.px); gy=(np.roll(Hs,-1,0)-np.roll(Hs,1,0))/(2*s.px); g=np.hypot(gx,gy); k=nscale*np.where(g>1.6,1.6/np.maximum(g,1e-6),1); nx,ny=-gx*k,gy*k; l=np.sqrt(nx*nx+ny*ny+1)
        lo,hi=np.quantile(H,.002),np.quantile(H,.998); h=np.clip((H-lo)/(hi-lo),0,1); print(name,'height range m',round(float(hi-lo),4),'mean lin albedo',s.C.mean((0,1)).round(3),'h mean',round(float(h.mean()),3))
        c=srgb(s.C*(1-shade+shade*ao)[...,None]); n=np.stack([nx/l*.5+.5,ny/l*.5+.5,h],-1)
        for im,suf,q in((c,'_c',qc),(n,'_n',qn)):
            I=Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)); I=I.resize((size,size),Image.LANCZOS) if size!=s.S else I; I.save(OUT+name+suf+'.webp',quality=q,method=6); print(suf,os.path.getsize(OUT+name+suf+'.webp')//1024,'KB')
def soil(b,scale=1.0,dark=(.045,.03,.02)):
    im=lambda n:np.asarray(Image.open(PACK+'rock_05_2k_jpg/rock_05_'+n+'_2k.jpg').resize((b.S,b.S),Image.LANCZOS)).astype(np.float32)/255
    c=lin(im('diff')[...,:3]); L=c.mean(-1); L/=nd.gaussian_filter(L,b.S/12,mode='wrap'); d=im('disp'); d=d if d.ndim==2 else d[...,0]; d=d-nd.gaussian_filter(d,b.S/10,mode='wrap')
    b.H+=d*.02*scale+(tnoise(b.S,6,3)-.5)*.03+(tnoise(b.S,90,4,3)-.5)*.006; b.C[:]=np.asarray(dark,np.float32)*np.clip(L,.3,2.2)[...,None]*(1+(tnoise(b.S,9,5)-.5)[...,None]*.8)
def pick(r,pal,wts): c=np.array(pal[r.choice(len(pal),p=np.array(wts,float)/np.sum(np.array(wts,float)))]); return c*np.exp(r.normal()*.22)*(1+r.normal(size=3)*.05)
BROWN=[(.050,.030,.018),(.085,.050,.027),(.135,.082,.043),(.20,.125,.066),(.25,.12,.035),(.17,.145,.115),(.30,.21,.07),(.075,.085,.028)]; BW=[30,30,20,9,4,6,1.6,1.6]
def litter():
    S=2048; b=Bed(S,2.6,11); r=b.r; soil(b); var=tnoise(S,40,8,5)
    isl=sprites('island_tree_01-leaves.webp'); s1=sprites('shrub_01-leaves.webp'); s2=sprites('shrub_02-leaves.webp'); oak=sprites('LeafSet012-leaves.webp'); fern=sprites('fern_02-frond.webp'); jac=sprites('jacaranda_tree-leaves.webp',300)
    # oak scans only lend their blotches: cut to elliptical tropical outlines
    for o in oak:
        h,w=o['a'].shape; v,u=np.mgrid[0:h,0:w]; t=v/h; prof=.40*np.sin(np.pi*np.clip(t,0,1)**.85)**.75; o['a']=(((np.abs(u/w-.5)<prof)&(nd.binary_dilation(o['a']>.4,iterations=9)))*1.0).astype(np.float32); o['a']=nd.gaussian_filter(o['a'],.8)
    big=isl*4+oak*2+s2*2; print(len(isl),len(s1),len(s2),len(oak),len(fern),len(jac))
    for i in range(1500): b.leaf(big[r.integers(len(big))],r.uniform(.02,.05),pick(r,BROWN[:4],[5,4,2,1]),curl=r.uniform(-.2,.3),detail=.7)
    N=7600
    for i in range(N):
        late=i/N; k=r.random(); sp=isl[r.integers(len(isl))] if k<.5 else oak[r.integers(len(oak))] if k<.68 else s2[r.integers(len(s2))] if k<.88 else s1[r.integers(len(s1))]
        ln=r.uniform(.075,.17) if k<.68 else r.uniform(.09,.18) if k<.88 else r.uniform(.05,.09); col=pick(r,BROWN,BW)*(.62+.5*late); dry=r.random()
        b.leaf(sp,ln,col,curl=r.normal(.1,.22)*(1+dry),bend=r.normal(.05,.16),fold=max(0,r.normal(0,.25)),tilt=r.normal(0,.07),aspect=r.uniform(.8,1.15),q=.62,var=var)
        if i%26==0: b.twig(r.uniform(.05,.34),r.uniform(.0012,.0045),pick(r,[(.07,.05,.035),(.12,.09,.065),(.16,.14,.115)],[4,3,1]))
        if i%90==0: b.leaf(fern[r.integers(len(fern))],r.uniform(.2,.34),pick(r,[(.12,.07,.035),(.06,.04,.02)],[1,1]),q=.7)
        if i%170==0: b.leaf(jac[r.integers(len(jac))],r.uniform(.12,.2),pick(r,[(.12,.07,.035),(.09,.07,.03)],[1,1]),q=.8)
    b.save('litter',2048,qc=72,qn=74)
def moss():
    S=2048; b=Bed(S,1.5,21); r=b.r; soil(b,.6); b.H+=tnoise(S,7,31,3)**2*.10+tnoise(S,26,32,2)*.03; var=tnoise(S,14,33,4); jac=sprites('jacaranda_tree-leaves.webp',300); fern=sprites('fern_02-frond.webp'); isl=sprites('island_tree_01-leaves.webp'); hue=tnoise(S,5,35,3)
    G=[(.045,.085,.014),(.07,.12,.018),(.11,.16,.025),(.035,.06,.016),(.10,.10,.03)]
    N=30000
    for i in range(N):
        late=i/N; x,y=r.random(2)*S; hv=hue[int(y),int(x)]; col=pick(r,G,[5,4,1.5+2*late,4*(1-late)+.2,.4+3*max(0,hv-.55)])*(.35+.85*late); sp=(jac+fern[:1])[r.integers(len(jac)+1)]; b.leaf(sp,r.uniform(.018,.05),col,bend=-r.uniform(.1,.7),tilt=r.normal(0,.3),detail=.6,q=.75,var=var,x=x,y=y)
    for i in range(45): b.leaf(isl[r.integers(len(isl))],r.uniform(.05,.11),pick(r,BROWN[:5],[2,3,3,2,1]),curl=.2,bend=.1,q=.8,var=var)
    for i in range(30): b.twig(r.uniform(.05,.2),r.uniform(.001,.003),(.07,.05,.035))
    b.save('moss',1024,qc=80,qn=80)
def dirt():
    S=2048; b=Bed(S,2.0,41); r=b.r; soil(b,1.6,dark=(.075,.047,.029)); var=tnoise(S,40,8,5); isl=sprites('island_tree_01-leaves.webp'); s2=sprites('shrub_02-leaves.webp'); b.H+=(tnoise(S,18,44,5)-.5)*.045
    for i in range(2600): b.pebble(np.exp(r.normal(-5.7,.5)),pick(r,[(.07,.05,.035),(.13,.11,.09),(.05,.045,.04),(.18,.12,.08)],[6,2,2,1]),flat=r.uniform(.4,.8),bury=.6)
    for i in range(1100): b.leaf((isl+s2)[r.integers(len(isl)+len(s2))],r.uniform(.012,.04),pick(r,BROWN[:4],[4,4,2,1]),sink=.0006,q=.5,var=var)
    for i in range(130): b.leaf((isl+s2)[r.integers(len(isl)+len(s2))],r.uniform(.07,.14),pick(r,BROWN,BW)*.8,curl=r.normal(0,.05),bend=.02,sink=.002,q=.4,var=var)
    for i in range(110): b.twig(r.uniform(.04,.22),r.uniform(.0012,.004),(.08,.055,.035))
    b.save('dirt',1024,qc=80,qn=80)
globals()[sys.argv[1]]()
