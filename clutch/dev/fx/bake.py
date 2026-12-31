# FX textures. nice -n 10 /opt/jungle/bl/bin/python clutch/dev/fx/bake.py   -> clutch/assets/fx/*.webp , previews in /opt/jungle/work/fx
import numpy as np, os, sys
from scipy import ndimage as nd
from PIL import Image
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../assets/fx'); W='/opt/jungle/work/fx'; os.makedirs(OUT,exist_ok=True)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def vnoise(shape,f,rng):  # smooth value noise, f cells across the first axis
    n=[max(2,int(round(f*s/shape[0])))+3 for s in shape]; g=rng.random(n).astype(np.float32)*2-1
    c=np.meshgrid(*[np.linspace(1,k-2.001,s,dtype=np.float32) for k,s in zip(n,shape)],indexing='ij'); return nd.map_coordinates(g,c,order=3,mode='nearest').astype(np.float32)
def fbm(shape,f,rng,o=4,bill=False,g=.5):
    r=0;a=1;t=0
    for i in range(o):
        v=vnoise(shape,f*2**i,rng); r=r+a*((1-2*np.abs(v)) if bill else v); t+=a; a*=g
    return r/t
save=lambda n,a,q=90:Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8)).save(os.path.join(OUT,n),quality=q,method=6)

def puffs(C=160,V=4,S=4):
    A=np.zeros((C*S,C*V,3),np.float32);B=np.zeros_like(A)
    N=112; ax=np.linspace(-1,1,N,dtype=np.float32); y,x,z=np.meshgrid(-ax,ax,ax,indexing='ij')
    for v in range(V):
        rng=np.random.default_rng(11+v*7); wx,wy,wz=[fbm((N,)*3,3,rng,2)*.10 for _ in range(3)]
        big=fbm((N,)*3,2.6,rng,2,True); det=fbm((N,)*3,6,rng,3,True,.6)
        lob=np.full((N,)*3,9,np.float32); P_=rng.normal(size=(17,3)); P_/=np.linalg.norm(P_,axis=1,keepdims=True); P_*=rng.uniform(.12,.50,(17,1)); P_-=P_.mean(0)
        for k in range(17):
            p=P_[k]; r=rng.uniform(.24,.38); lob=np.minimum(lob,np.sqrt((x+wx-p[0])**2+(y+wy-p[1])**2+(z+wz-p[2])**2)/r)
        for s in range(S):
            e=s/(S-1); d=1-lob+big*(.22+.25*e)+det*(.26+.75*e)-e*.40; R=np.sqrt(x*x+y*y+z*z); d=np.clip(d*(2.0-1.1*e),0,1)*sm(1.,.62,R)*(1-.62*e)
            k=11./N*2; back=lambda a,axis,flip:(np.flip(np.cumsum(np.flip(a,axis),axis),axis) if flip else np.cumsum(a,axis))
            light=lambda axis,flip:(lambda od:.72*np.exp(-od*k*1.15)+.28*np.exp(-od*k*.28))(nd.uniform_filter(back(d,axis,flip),3))
            # view from +z looking to -z: T from +z side
            od=back(d,2,True)*k*1.5; T=np.exp(-od); Tn=np.concatenate([T[:,:,1:],np.ones((N,N,1),np.float32)],2); w=np.maximum(Tn-T,0); a=1-T[:,:,0]
            im=lambda L:(w*L).sum(2)/np.maximum(w.sum(2),1e-4)
            r,l=im(light(1,True)),im(light(1,False)); t,b=im(light(0,False)),im(light(0,True)); f,bk=im(light(2,True)),im(light(2,False))
            z_=lambda q:np.clip(nd.zoom(q,C/N,order=1),0,1); fill=lambda q:np.where(a>.02,q,.5)
            P=np.s_[s*C:(s+1)*C,v*C:(v+1)*C]; A[P]=np.stack([z_(fill(q)) for q in(r,l,t)],2); B[P]=np.stack([z_(fill(b)),z_(fill((f+bk*0)*1.)),z_(a)],2)
        print('puff',v,flush=True)
    save('puff_a.webp',A,88); save('puff_b.webp',B,90)
    al=B[...,2:]; Image.fromarray((np.clip((A[...,0:1]*.8+A[...,2:]*.5)*al+.12*(1-al),0,1).repeat(3,2)*255).astype(np.uint8)).save(W+'/puff.png')

def sprites(C=128):
    T=np.zeros((C*4,C*4,3),np.float32); g=np.linspace(-1,1,C,dtype=np.float32); x,y=np.meshgrid(g,-g); r=np.hypot(x,y); th=np.arctan2(y,x)
    put=lambda i,j,*c:T.__setitem__(np.s_[j*C:(j+1)*C,i*C:(i+1)*C],np.stack(np.broadcast_arrays(*c),2)); edge=sm(1,.8,np.maximum(abs(x),abs(y)))
    for i in range(4):
        rng=np.random.default_rng(40+i); n=fbm((C,C),5,rng,4); f=np.zeros_like(x); m=[3,5,4,5][i]; a0=rng.uniform(0,6.28)
        for k in range(m):
            a=a0+k*6.283/m+rng.normal()*.22; L=rng.uniform(.55,.95); u=x*np.cos(a)+y*np.sin(a); v=-x*np.sin(a)+y*np.cos(a); u2=u/L; wd=.24*np.sqrt(np.clip(u2,0,1))*np.clip(1.05-u2,0,1)**.7*(1+.7*n)+.004
            f+=np.where(u>0,np.exp(-(v/wd)**2)*sm(1.05,.35,u2+n*.35),0)*.75
        core=np.exp(-(r/(.17+.05*n))**2)*1.3+np.exp(-(r/.36)**2)*.32; q=np.clip((f*(.75+.6*n)+core),0,1.3)/1.3; put(i,0,q*edge,(f*.7)*edge,core*edge)
        # side plume along +x, muzzle at x=-.85
        u=(x+.85)/1.7; n2=fbm((C,C),6,rng,4); wd=(.05+.30*np.clip(u,0,1)**.55*np.clip(1-u,0,1)**.45)*(1+.55*n2); p=np.where(u>0,np.exp(-(y/wd)**2.),0)*sm(1.02,.35,u+n2*.4)*sm(-.02,.03,u)
        jets=0
        for s in(-1,1): a=s*(.9+.3*rng.random()); X=x+.80; uu=X*np.cos(a)+y*np.sin(a); vv=-X*np.sin(a)+y*np.cos(a); jets=jets+np.where(uu>0,np.exp(-(vv/(.05+.10*uu))**2)*sm(.62,.1,uu+n2*.2),0)*.6
        core=np.exp(-(((x+.62)/.3)**2+(y/.09)**2)); q=np.clip(p*(.7+.6*n2)+jets*(.6+.6*n2)+core*.8,0,1.3)/1.3; put(i,1,q*edge,p*edge,core*edge)
        # chips: 0 plaster flake,1 stone shard,2 splinter,3 paper scrap : alpha, shade
        if i==3: X=x+.12*n; Y=y+.10*nd.gaussian_filter(n2,4); al=sm(.02,-.02,np.maximum(abs(X)*1.25-.8,abs(Y)-.72)); sh=.82+.25*np.sin(X*5+Y*3+n*2)*.6-.25*(np.sin(Y*34)>.55)*(abs(X)<.5)*(np.sin(X*61+np.floor(Y*5.4)*9)>-.4)
        elif i==2: al=sm(.03,-.03,abs(y)-.13*np.clip(1-abs(x)**2.2,0,1)*(1+n*.35)); sh=.65+.35*np.sin(y*70+n*4)
        else:
            al=np.ones_like(x); M=6+i
            for k in range(M): a=k*6.283/M+rng.normal()*.25; al=np.minimum(al,sm(.02,-.03,x*np.cos(a)+y*np.sin(a)*(1.35 if i else 1)-rng.uniform(.42,.72)-.06*n))
            sh=.62+.3*np.sign(x*.8+y*.5+n*.8)*.5+n*.3
        put(i,2,al,np.clip(sh,0,1),0*x)
        # low sand wisps, soft ends
        nn=fbm((C//2,C),3,rng,5)[:C//2]; n3=nd.zoom(fbm((C,C),3,rng,4),(1,1)); st=nd.gaussian_filter1d(rng.random((C,C)).astype(np.float32),18,axis=1); st=nd.gaussian_filter1d(st,2.6,axis=0); st=(st-st.mean())/st.std()
        w=np.clip(.45+.28*st+.7*n3,0,1)*sm(1.,.05,np.hypot(x,y*1.05))**1.5; put(i,3,w,w,0*x)
    save('sprites.webp',T,92); Image.fromarray((np.clip(T[...,0],0,1)*255).astype(np.uint8)).save(W+'/sprites.png')

def decals(C=256):
    A=np.full((C*4,C*4,3),.5,np.float32); B=np.full((C*4,C*4,3),.5,np.float32); g=np.linspace(-1,1,C,dtype=np.float32); x,y=np.meshgrid(g,-g); r=np.hypot(x,y); th=np.arctan2(y,x)
    def ang(rng,n,am):  # radius that wanders with angle, a little angular like broken plaster
        a=np.sort(rng.uniform(0,6.283,n)); v=1+rng.uniform(-am,am,n); A_=np.concatenate([a-6.283,a,a+6.283]); V_=np.tile(v,3); return np.interp(th,A_,V_)
    def put(c,col,h,nk=1.):
        i,j=c%4,c//4; P=np.s_[j*C:(j+1)*C,i*C:(i+1)*C]; k=sm(.99,.80,np.maximum(abs(x),abs(y)))[...,None]; A[P]=.5+(np.clip(col,0,1)-.5)*k
        gy,gx=np.gradient(nd.gaussian_filter(h,.7)); s=C/16*nk; n=np.stack([-gx*s,gy*s,np.ones_like(h)],2); n/=np.linalg.norm(n,axis=2,keepdims=True); B[P]=np.stack([.5+n[...,0]*.5*k[...,0],.5+n[...,1]*.5*k[...,0],np.clip(.5+h*.5,0,1)],2)
    mix=lambda a,b,k:a*(1-k[...,None])+np.asarray(b,np.float32)*k[...,None]; N=np.full((C,C,3),.5,np.float32)
    def crater(c,seed,R,flake,hole,sub,rim,cracks=0,dust=0,holec=(.05,.045,.04),soft=.03):
        rng=np.random.default_rng(seed); n=fbm((C,C),7,rng,5); fi=fbm((C,C),30,rng,3); rr=r/ang(rng,int(9+R*10),.34)*(1+.10*n)
        fl=sm(R+soft,R-soft,rr*1.0+flake*n*.3); inn=sm(R*.62,R*.40,rr+n*.05); ho=sm(hole*1.25,hole*.75,r*(1+.25*n)); h=-.35*fl-.45*inn-.8*ho+fl*fi*.10+fl*n*.10
        col=N*1.; 
        if dust: col=mix(col,(.60,.59,.57),np.exp(-(r/.62)**2)*dust*(.6+.6*n)*(1-fl))
        ring=np.clip(sm(R+.09,R+.0,rr+flake*n*.3)-fl,0,1); col=mix(col,rim,ring*.7); s=np.array(sub,np.float32)[None,None]*(1+.35*fi[...,None]+.25*n[...,None]); col=col*(1-fl[...,None])+s*fl[...,None]; col=mix(col,np.array(sub)*.62,inn*.7); 
        for k in range(cracks):
            a=rng.uniform(0,6.28); p=np.array([np.cos(a),np.sin(a)])*R*.8; d=a; m=np.zeros((C,C),np.float32)
            for q in range(int(rng.uniform(26,60))):
                d+=rng.normal()*.13; p=p+np.array([np.cos(d),np.sin(d)])*.012; X=int((p[0]+1)/2*C);Y=int((1-p[1])/2*C)
                if 1<X<C-2 and 1<Y<C-2: m[Y,X]=1
            m=np.clip(nd.gaussian_filter(m,.8)*3.2,0,1); col=mix(col,(.17,.15,.13),m*.8*(1-fl)); h=h-m*.2*(1-fl)
        col=mix(col,holec,ho); put(c,col,h)
    P=dict(sub=(.33,.24,.17),rim=(.72,.70,.66),holec=(.05,.04,.03))
    crater(0,1,.46,.9,.115,cracks=3,dust=.5,**P); crater(1,5,.36,.8,.11,cracks=2,dust=.55,**P); crater(2,9,.60,1.1,.13,cracks=5,dust=.5,**P)
    crater(3,12,.36,.7,.11,(.60,.57,.52),(.62,.60,.56),1,.45,(.17,.15,.13)); crater(4,15,.30,.7,.12,(.58,.54,.49),(.62,.60,.56),0,.5,(.15,.13,.11))
    crater(5,18,.40,.8,.13,(.60,.44,.36),(.62,.52,.45),1,.4,(.12,.07,.05)); crater(6,21,.33,.5,.11,(.74,.73,.71),(.70,.70,.70),6,.35,(.16,.15,.14))
    def wood(c,seed):
        rng=np.random.default_rng(seed); n=fbm((C,C),6,rng,4); fib=nd.gaussian_filter1d(rng.normal(size=(C,C)).astype(np.float32),16,axis=0); fib/=fib.std(); q=np.hypot(x*2.3+fib*.10,y*.95+fib*.05); t=sm(.42,.24,q+n*.18); ho=sm(.17,.11,r*(1+.25*n)); lift=np.clip(sm(.62,.40,q+n*.2)-t,0,1)
        col=mix(N,(.74,.66,.52),t*(.75+.2*np.clip(fib,-1,1))); col=mix(col,(.62,.58,.5),lift*.5*(fib>.4)); col=mix(col,(.22,.17,.12),sm(.26,.15,r)*.7); col=mix(col,(.035,.03,.025),ho); put(c,col,-.3*t-.8*ho+fib*.08*t+lift*.12)
    wood(7,31); wood(8,37)
    def metal(c,seed,through):
        rng=np.random.default_rng(seed); n=fbm((C,C),6,rng,4); rr=r*(1+.10*n)/ang(rng,9,.16); ho=sm(.17,.13,rr) if through else sm(.13,.08,rr); bare=sm(.40,.30,rr+n*.12); lip=np.exp(-((rr-.21)/.045)**2); soot=np.exp(-(r/.5)**2)
        col=mix(N,(.30,.28,.26),soot*.5); col=mix(col,(.86,.88,.92),bare*(.6+.3*n)); col=mix(col,(.98,.99,1.),lip*.7); col=mix(col,(.03,.03,.03) if through else (.30,.29,.28),ho*(1 if through else .8)); put(c,col,-.55*sm(.34,.0,rr)+lip*.42-ho*.4,1.3)
    metal(9,41,False); metal(10,45,True)
    rng=np.random.default_rng(51); n=fbm((C,C),5,rng,5); f=fbm((C,C),24,rng,3); rr=r/ang(rng,14,.3); d=sm(.62,.12,rr+n*.25); col=mix(N,(.30,.27,.23),d*.85); col=mix(col,(.60,.58,.54),np.clip(sm(.8,.55,rr+n*.3)-d,0,1)*.7*(f>.0)); put(11,col,-.7*d+f*.16*sm(.9,.4,r)+.2*np.exp(-((rr-.58)/.12)**2))
    rng=np.random.default_rng(55); n=fbm((C,C),8,rng,4); ho=sm(.27,.18,r/ang(rng,8,.35)+n*.02); fr=np.exp(-((r-.31)/.07)**2)*(np.sin(th*23+n*9)*.5+.5); col=mix(N,(.62,.6,.56),fr*.7); col=mix(col,(.42,.4,.38),np.exp(-(r/.3)**2)*.6); col=mix(col,(.03,.03,.03),ho); put(12,col,-.4*sm(.3,.0,r)-ho*.4+fr*.1)
    # 13 blast scorch, 14 burnt floor, 15 small dark mist spatter / dust smudge
    rng=np.random.default_rng(61); n=fbm((C,C),4,rng,5); rays=nd.gaussian_filter1d(rng.normal(size=1024),4,mode='wrap'); rays/=rays.std(); ry=np.interp(th,np.linspace(-np.pi,np.pi,1024),rays); f=fbm((C,C),26,rng,3); q=r+n*.16-ry*.07*sm(.1,.5,r); d=sm(.92,.10,q)**1.25; col=mix(N,(.085,.075,.065),d*.95); col=mix(col,(.30,.28,.25),sm(.26,.05,q)*.6); put(13,col*(1+f[...,None]*.10*d[...,None]),f*.10*d-.4*sm(.3,0,q))
    rng=np.random.default_rng(65); n=fbm((C,C),4,rng,5); f=fbm((C,C),20,rng,4); d=sm(.95,.25,r+n*.42); col=mix(N,(.10,.09,.08),d*np.clip(.82+.5*f,0,1)); col=mix(col,(.42,.40,.38),sm(.15,.5,f)*d*.5); put(14,col,f*.12*d)
    rng=np.random.default_rng(69); n=fbm((C,C),6,rng,5); d=np.exp(-(r/.42)**2)*np.clip(.6+1.1*n,0,1); put(15,mix(N,(.36,.27,.23),d*.8),0*x)
    save('decal_c.webp',A,93); save('decal_n.webp',B,93); wall=np.array([.62,.52,.40],np.float32); nn=B*2-1; L=np.clip(1+(nn[...,0:1]*-.6+nn[...,1:2]*.7)*.9,0,2); Image.fromarray((np.clip(2*A*wall*L,0,1)**(1/1.)*255).astype(np.uint8)).save(W+'/decals.png')
want=sys.argv[1:] or['puffs','sprites','decals']
for w in want: globals()[w]()
