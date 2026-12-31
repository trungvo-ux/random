"""The six places worth finding, one GLB each: python build_places.py steps|falls|trunk|hut|old   (the plane's tail comes out of build_props.py)
Game axes, metres. steps and trunk and hut sit on their decks from layout.js to within a few centimetres."""
import sys; sys.path.insert(0,'/home/user/random/jungle/dev/ground'); from places_lib import *; import places_lib as L
WHAT=sys.argv[1]; OUT=f'/home/user/random/jungle/assets/props/{WHAT}.glb'; g=np.random.default_rng(5)
def begin(n): L.begin(n); L.cur=L.props[n]
ST=lambda: np.array((.86,.84,.78))*(1+g.normal()*.10)*np.array([1,1+g.normal()*.025,1+g.normal()*.05])
if WHAT=='steps':
    HH=[9,6.6,4.2]
    def wrapq(k): return rotm(0,[0,-np.pi/2,np.pi,np.pi/2][k])
    def mask(at,rot,s,mat='tstone',n=46,crack=0):
        """The carved face: brow, round eyes, broad nose, a mouth with fangs, bars of a headdress. A thousand wet seasons have been at it."""
        G=lambda x,y,cx,cy,rx,ry,p=2: np.exp(-(abs((x-cx)/rx)**p+abs((y-cy)/ry)**p))
        def fn(u,v):
            x,y=(u*2-1),(v*2-1); X=abs(x); h=.10*(1-X**4)*(1-abs(y)**4)
            h+=.17*G(X,y,.44,.24,.26,.09,3)+.10*G(X,y,.40,.00,.13,.12,4)-.09*G(X,y,.40,.00,.21,.19,4)-.05*G(X,y,.40,0,.045,.045)
            h+=.26*G(X,y,.0,-.10,.13,.25,3)+.15*G(X,y,.17,-.25,.10,.08)+.10*G(X,y,0,.30,.10,.10)
            h-=.17*G(X,y,.0,-.58,.50,.13,6); h+=.10*G(X,y,0,-.43,.56,.05,4)+.10*G(X,y,0,-.76,.52,.06,4)+.14*G(X,y,.30,-.55,.055,.11,3)+.09*G(X,y,.10,-.49,.06,.05,4)
            h+=.12*G(X,y,.86,-.05,.12,.20,6)-.09*G(X,y,.86,-.05,.05,.09,4); 
            if y>.42: h+=.08*(1 if (x*4.5)%1>.18 else -.05)*ss(.42,.48,y)*(1-ss(.92,1,y))+.07*G(x,y,0,.70,.16,.18,4)
            p=np.array([x,y,h]); h=h*1.25+fr(p,2.1,3)*.045+fr(p,7,9)*.020; e=max(X,abs(y)); h-=.22*ss(.93,1.0,e)+max(0,fr(p,1.1,17)-.20)*.7*crack; return np.array([-x*.75,y*.7,-h*.9])*s
        grid(fn,n,n,mat,(1.,.97,.90)); L.cur[-1]['v']=L.cur[-1]['v']@rot.T+np.array(at)
    for lod in(0,1):
        g=np.random.default_rng(5); L.R_=np.random.default_rng(21); begin('steps'+str(lod)); y0=0; sg=(5,3,3) if lod==0 else (3,3,2); bk=0
        for t,H in enumerate(HH):
            top=1.5*(t+1)
            for c in range(3):
                for k in range(4):
                    thru=(k+c)%2; a=-H if thru else -H+.62; e=H if thru else H-.62; x=a
                    while x<e-.05:
                        w=g.uniform(.72,1.65); w=e-x if e-(x+w)<.6 else w; cx=x+w/2; q=wrapq(k); out=g.normal()*.022+(.05 if c==2 else 0)-.02*(2-c)*0; dy=g.normal()*.008-.012; miss=c==2 and g.random()<.07 and not(k==0 and abs(cx)<3)
                        if k==0 and abs(cx)+w/2<1.9: x+=w; continue
                        if not miss:
                            d=.66; h=.5-.014; pos=q@np.array([cx,0,-H+d/2-out]); sink=.0; yaw=g.normal()*.008; 
                            block(w-.018,h,d,(pos[0],top-1.5+.25+.5*c+(dy if c<2 else -.006),pos[2]),q@rotm(g.normal()*.006,yaw,g.normal()*.006),r=.04,amp=.030,chip=.16,seg=sg,tint=ST(),flat=.35,back=0)
                        x+=w
            # paving between this edge and the next wall
            inner=HH[t+1]-.1 if t<2 else 0; n=int(2*(H-.6)/1.06); s=2*(H-.6)/n
            for i in range(n):
                for j in range(n):
                    cx=-H+.6+s*(i+.5); cz=-H+.6+s*(j+.5)
                    if max(abs(cx),abs(cz))+s/2<inner or (abs(cx)<1.5 and cz<-HH[t]+3.2 and t<2) or g.random()<.045: continue
                    block(s-.022+g.normal()*.006,.16,s-.022+g.normal()*.006,(cx+g.normal()*.006,top-.086+g.normal()*.006,cz+g.normal()*.006),rotm(g.normal()*.006,g.normal()*.012,g.normal()*.006),r=.03,amp=.022,chip=.12,faces=('+y',),seg=(4,2,4) if lod==0 else (3,2,3),tint=ST()*.96,flat=.3)
            m=.24; box(2*(H-m),1.5-.13,2*(H-m),'tdark',(.30,.29,.25),(0,top-1.5+(1.5-.13)/2,0),bev=.05)
        for i in range(18):
            z=-11.1+7/18*(i+.5); yt=.25*i+.125; xs=[-1.7,*(np.sort(g.uniform(-1.0,1.0,2))+np.array([-.12,.12])),1.7]
            for a,b in zip(xs,xs[1:]): block(b-a-.014,.30,.52,((a+b)/2,yt-.150+g.normal()*.006,z+.06+g.normal()*.010),rotm(g.normal()*.004,g.normal()*.006,g.normal()*.006),r=.035,amp=.024,chip=.13,faces=('+y','-z'),seg=(5,3,3) if lod==0 else (3,2,2),tint=ST(),flat=.4)
        for s in(-1,1): # stringers; along the first flight they are high and end in heads
            an=np.arctan2(4.5,7)
            for k in range(6):
                z=-10.75+1.17*k; hi=.30 if k<2 else -.05; block(.50,.62,1.36,(s*1.96,4.5*(z+11.1)/7-.31+hi,z),rotm(-an,0,0),r=.05,amp=.03,chip=.14,faces=('+y','-x','+x','-z'),seg=(3,3,6) if lod==0 else (3,3,3),tint=ST(),flat=.5)
            block(.74,.95,.72,(s*1.98,.36,-11.35),rotm(0,s*.03,0),r=.09,amp=.05,chip=.2,seg=sg,tint=ST()); mask((s*1.98,.44,-11.68),rotm(.06,s*.03,0),.50,n=34 if lod==0 else 18)
        for s in(-1,1): mask((s*3.75,2.27,-6.63),rotm(0,0,s*.0),1.02,crack=.25 if s>0 else .9,n=42 if lod==0 else 24); mask((s*3.75,.78,-9.03),rotm(0,0,0),.98,crack=.7 if s>0 else .2,n=42 if lod==0 else 24)
        # the shrine: a doorway, its lintel, the stumps of its walls
        Y=4.5
        for s in(-1,1):
            y=Y
            for h in(.62,.55,.60,.50): block(.62,h-.012,.66,(s*1.02+g.normal()*.018,y+h/2,1.9+g.normal()*.018),rotm(0,g.normal()*.02,0),r=.045,amp=.04,chip=.2,faces=('+y','-z','-x','+x','+z'),seg=sg,tint=ST()); y+=h
            for c,(x1,z1) in enumerate([(3.55,3.75),(3.3,3.2),(2.55,3.0),(1.9,2.2)][:4 if s<0 else 3]):
                x=1.36
                while x<x1-.2: w=min(g.uniform(.6,1.1),x1-x); block(w-.016,.48,.56,(s*(x+w/2),Y+.25+.5*c,1.94),rotm(0,g.normal()*.012,0),amp=.035,chip=.2,faces=('+y','-z','-x','+x','+z'),seg=sg,tint=ST()); x+=w
                z=2.25
                while z<z1-.2 and c<3: w=min(g.uniform(.6,1.0),z1-z); block(.54,.48,w-.016,(s*3.27,Y+.25+.5*c,z+w/2),None,amp=.035,chip=.2,faces=('+y','-z','-x','+x','+z'),seg=sg,tint=ST()); z+=w
        for c in range(3):
            x=-3.5+(.0,.35,.9)[c]; e=(3.5,2.6,1.3)[c]
            while x<e-.2: w=min(g.uniform(.7,1.2),e-x); block(w-.016,.48,.5,(x+w/2,Y+.25+.5*c,3.83),rotm(0,g.normal()*.012,0),amp=.035,chip=.2,faces=('+y','-z','-x','+x','+z'),seg=sg,tint=ST()); x+=w
        block(1.72,.50,.70,(-.52,Y+2.27+.24,1.9),rotm(0,.012,.012),r=.05,amp=.045,chip=.2,faces=('+y','-z','-x','+x','+z','-y'),seg=sg,tint=ST()); block(1.02,.50,.70,(.90,Y+2.27+.225,1.91),rotm(0,-.03,-.035),r=.05,amp=.05,chip=.28,faces=('+y','-z','-x','+x','+z','-y'),seg=sg,tint=ST())
        block(1.5,.62,.55,(-.12,Y+3.05,1.94),rotm(.0,.02,.01),r=.07,amp=.06,chip=.34,faces=('+y','-z','-x','+x','+z'),seg=sg,tint=ST()); mask((-.12,Y+3.04,1.64),rotm(0,.02,.01),.72,crack=.3,n=42 if lod==0 else 22)
        def drum(p,rot,h,r=.34,top=False):
            sd=g.random()*50; pr=[(r-.05,0),(r-.008,.03),(r,.10),(r,h*.35),(r,h*.65),(r,h-.10),(r-.008,h-.03),(r-.06,h),(r*.5,h+.004),(.002,h+.006)]; lathe(pr if lod==0 else [pr[i] for i in(0,1,4,6,7,9)],'tstone',ST(),n=24 if lod==0 else 16,cap=False); q=L.cur[-1]; v=q['v']; an=np.arctan2(v[:,2],v[:,0]); rr=np.hypot(v[:,0],v[:,2]); fl=.018*np.abs(np.sin(an*7))*(rr>r*.8); k=np.array([fr(x+sd,2.4)*.07+min(0,.10-fr(x+sd,1.6,8))*.9*(top or .4)*(x[1]>h*.6) for x in v]); m=(1-(fl-k)/np.maximum(rr,.05)*(rr>r*.4)); v=np.stack([v[:,0]*m,v[:,1]+np.where(v[:,1]>h*.8,np.minimum(0,k*1.6),0),v[:,2]*m],1); q['v']=(v@rot.T if rot is not None else v)+np.array(p)
        for x,z,hs in((-3.1,-2.7,(.62,.66,.6,.66,.5)),(3.1,-2.7,(.6,.55)),(-3.1,-.2,(.62,.4)),(3.1,-.2,(.64,.6,.62,.45))):
            block(.92,.22,.92,(x,Y+.10,z),rotm(0,g.normal()*.03,0),r=.04,amp=.02,chip=.14,faces=('+y','-z','-x','+x','+z'),seg=sg,tint=ST()); y=Y+.20
            for i,h in enumerate(hs): drum((x+g.normal()*.018,y,z+g.normal()*.018),rotm(g.normal()*.01,g.random()*6,g.normal()*.01),h-.012,top=i==len(hs)-1); y+=h
        # what has come down
        for x,z,y,rx,ry,rz in((-7.6,-12.0,.18,1.45,.5,.1),(-6.75,-12.35,.2,1.62,.9,.0),(7.7,-7.75,1.72,1.5,1.2,.15)): drum((x,y+.10,z),rotm(rx,ry,rz),.66,top=True)
        for x,z,s,sd in((5.1,-11.4,.9,1),(6.4,-10.6,.62,2),(-5.2,-10.9,.75,3),(-10.6,-7.2,.95,4),(-10.2,2.2,.8,5),(10.7,-3.4,.9,6),(11.2,4.5,.75,7),(-3.9,-12.6,.55,8),(9.9,-10.2,.7,9),(3.7,-10.4,.45,10),(-11.6,-10.4,.6,11),(-7.2,-8.0,.5,12)):
            y=1.5 if abs(z)<9 and abs(x)<9 else 0; block(s*1.25,s*.62,s*.8,(x,y+s*.20,z),rotm(g.normal()*.22,g.random()*6,g.normal()*.25),r=.05,amp=.05,chip=.24,faces=('+y','-z','-x','+x','+z'),seg=sg,tint=ST())
        mask((-8.9,.52,-10.9),rotm(-.62,.5,.24),.86,crack=.35,n=44 if lod==0 else 22); block(1.25,1.15,.55,(-8.74,.35,-10.62),rotm(-.62,.5,.24),r=.07,amp=.05,chip=.2,seg=sg,tint=ST(),faces=('+y','-z','-x','+x','+z'))
        # a strangler took the corner: dead now and snapped, its roots still hold the wall
        c=np.array([5.9,1.4,-7.75]); ns=15 if lod==0 else 11
        def snag(u,v):
            a=u*2*np.pi; y=v*6.4; r=.60*(1-.42*v)+.55*np.exp(-y/.45); r*=1+.16*np.sin(a*5+y*.7)+.10*np.sin(a*9-y*1.1+2); jag=ss(.86,1,v)*(1.1*fr((np.cos(a)*2,np.sin(a)*2,1),1.3,4)-.1); return c+np.array([np.cos(a)*r+.10*y*.3,y+jag*1.6,np.sin(a)*r+.12*np.sin(y*.5)])
        grid(snag,40 if lod==0 else 22,30 if lod==0 else 14,'bark',(1,1,1),uv=lambda u,v,p:(u*2/4,v*6.4/3/4),flip=True)
        def prof(dx,l): # a root creeps out along the terrace, over the edge, down the face, and out over the soil
            s=[]; x=c[0]+dx; ed=-9.02
            return [(c[0]+dx*.25,1.95,c[2]-.25),(c[0]+dx*.55,1.62,-8.35),(x*1.0,1.56,-8.85),(x+.05*np.sin(l*9),1.42,ed-.10),(x+.10*np.sin(l*5),.95,ed-.10),(x+.12*np.sin(l*7+1),.45,ed-.11),(x+dx*.15,.09,ed-.32),(x+dx*.35,.02,ed-.95),(x+dx*.5,-.14,ed-1.6-l)]
        for i in range(ns): dx=(i/(ns-1)-.5)*4.4+g.normal()*.15; rr=g.uniform(.055,.15); P=curve(prof(dx,g.random()),5 if lod==0 else 3); P=P+np.array([[fr(p,1.6,i)*.13,0,fr(p,2,i+9)*.03] for p in P]); tube(P,rr,'bark',(1,1,1),n=8 if lod==0 else 6,rfun=lambda t:(1-.72*t)*(1+.12*np.sin(t*31))); q=L.cur[-1]; m=8 if lod==0 else 6; q['uv']=np.array([((k%m)/m*.35/4,k//m*.07) for k in range(len(q['v']))])
        for i in range(8): 
            a=.4+i*.36; r2=g.uniform(1.2,2.2); P=curve([c+np.array([np.cos(a)*.45,.55,np.sin(a)*.45]),c+np.array([np.cos(a)*r2*.55,.17,np.sin(a)*r2*.55]),c+np.array([np.cos(a+.15)*r2,.09,np.sin(a+.15)*min(r2,1.05)]),c+np.array([np.cos(a+.3)*r2*1.5,.05,min(1.02,np.sin(a+.3)*r2*1.4)])],6); tube(P,.11,'bark',(1,1,1),n=8 if lod==0 else 6,rfun=lambda t:1-.75*t); q=L.cur[-1]; m=8 if lod==0 else 6; q['uv']=np.array([((k%m)/m*.35/4,k//m*.07) for k in range(len(q['v']))])
    finish('steps',OUT,reach=.9,nd=14,ground=-.02)
if WHAT=='falls':
    # the cliff grows out of the game's own heightfield: walk down its profile at every angle, then break the surface up along bedding and joints. Origin = pool centre, y absolute.
    N=400; F=np.fromfile('/tmp/falls.f32',np.float32).reshape(N,N); DIR=1.245+np.pi
    def HT(x,z):
        i=np.clip((x+50)/.25,0,N-1.001); j=np.clip((z+50)/.25,0,N-1.001); a,b=i.astype(int),j.astype(int); s,t=i-a,j-b; return (F[b,a]*(1-s)+F[b,a+1]*s)*(1-t)+(F[b+1,a]*(1-s)+F[b+1,a+1]*s)*t
    A0=2.05
    def cliff(nu,nv):
        a=np.linspace(-A0,A0,nu+1); d=np.arange(8,19,.05); P=np.zeros((nu+1,nv+1,3)); E=np.zeros((nu+1,nv+1)); S=np.zeros((nu+1,nv+1,2))
        for i,t in enumerate(a):
            q=DIR+t; h=HT(np.sin(q)*d,np.cos(q)*d); k0=int(np.argmax(h>-1.0)); dd,hh=d[k0:],h[k0:]; sl=np.concatenate([[0],np.cumsum(np.hypot(np.diff(dd),np.diff(hh)))]); w=np.interp(np.linspace(0,1,nv+1),[0,1],[0,sl[-1]]); D=np.interp(w,sl,dd); Hh=np.interp(w,sl,hh); gd,gh=np.gradient(D),np.gradient(Hh); L_=np.hypot(gd,gh)+1e-9; nd_,nh=-gh/L_,gd/L_; P[i,:,0]=D; P[i,:,1]=Hh; P[i,:,2]=t; S[i,:,0]=nd_; S[i,:,1]=nh; E[i]=w/w[-1]
        for _ in range(3): S[:,1:-1]=(S[:,:-2]+S[:,1:-1]*2+S[:,2:])/4
        arc=P[:,:,2]*12.4; y=P[:,:,1]; bend=np.array([[fr((u*.09,v*.16,0),1,3)*1.5 for u,v in zip(r,s)] for r,s in zip(arc,y)]); Q=np.stack([arc+bend*.6,y+arc*.10+bend],2).reshape(-1,2)
        h1,c1=vor(Q,(2.5,1.35),3,.30); h2,c2=vor(Q+7,(.95,.46),4,.35); h3,_=vor(Q+3,(5.5,3.1),9,.25); fz=np.array([fr((u,v,1),1.3,8,4) for u,v in Q]); disp=(h3*.75+h1*.62+h2*.20+fz*.16-c1*.16-c2*.05).reshape(nu+1,nv+1)
        steep=ss(.35,.85,-S[:,:,0]); steep=np.maximum(steep,.22); ta=abs(P[:,:,2]); fall=1-ss(.13,.30,abs(P[:,:,2]+.0)); endk=1-ss(1.40,1.98,ta); top=1-ss(.80,1.0,E); foot=ss(0,.1,E)
        e=(.10+np.maximum(disp,-.05)*steep*(1-.72*fall*ss(1,3,y)))*top*endk+.02-.42*(1-endk)-.35*(1-top)*(1-.0)
        e+=.55*np.exp(-((y-4.6)/.55)**2)*fall*endk+.25*np.exp(-((y-8.3)/.35)**2)*fall*np.exp(-((P[:,:,2]-.08)/.09)**2)   # ledges the water strikes
        D=P[:,:,0]+S[:,:,0]*e; Y=y+S[:,:,1]*e; q=DIR+P[:,:,2]; V_=np.stack([np.sin(q)*D,Y,np.cos(q)*D],2).reshape(-1,3); f=[(i*(nv+1)+j,i*(nv+1)+j+1,(i+1)*(nv+1)+j+1,(i+1)*(nv+1)+j) for i in range(nu) for j in range(nv)]
        shade=(1+.10*h3+.10*h1-.0*c1).reshape(-1); t=np.stack([.86*shade,.84*shade,.80*shade],1); return V_,f,t
    def at(a,d): q=DIR+a; return np.array([np.sin(q)*d,0,np.cos(q)*d])
    B_=[] # boulders: angle, distance, size, lift
    r2=np.random.default_rng(12)
    for a in(-.62,-.50,-.36,-.24,.22,.33,.47,.60): B_.append((a+r2.normal()*.03,r2.uniform(9.9,11.0),r2.uniform(.55,1.25),.05))
    for a in(-1.72,-1.55,-1.35,-1.15,-.93,-.78,.78,.92,1.12,1.33,1.52,1.70): B_.append((a+r2.normal()*.04,r2.uniform(10.6,11.4),r2.uniform(.6,1.35),.1))
    for a,d,s in((-.10,9.7,.75),(.09,9.5,.6),(.0,10.3,.8),(-.30,8.6,.55),(.36,8.7,.62)): B_.append((a,d,s,None))
    for a,d,s in((-.205,12.7,.62),(.20,12.6,.75),(-.24,14.2,.8),(.21,14.9,.6),(-.18,16.8,.7),(.20,17.8,.9)): B_.append((a,d,s,.02))
    for lod in(0,1):
        begin('falls'+str(lod)); v,f,t=cliff(*((190,88) if lod==0 else (104,46))); add(v,f,'cliff',t)
        for k,(a,d,s,lift) in enumerate(B_):
            p=at(a,d); y=HT(p[0:1],p[2:3])[0]; y=(-.28+s*.30) if lift is None else y+s*.18; boulder((p[0],y,p[2]),s,40+k,sub=(4 if s>.95 else 3) if lod==0 else 2,sq=(1,.72,.88),tint=np.array((.80,.79,.75))*(1+r2.normal()*.06))
    print([(round(float(at(a,d)[0]),2),round(float(at(a,d)[2]),2),round(s,2)) for a,d,s,l in B_ if d<11.6 and abs(a)>.7]); finish('falls',OUT,reach=1.6,nd=14)
def bark_tube(P,r,n,mat='bark',rfun=None,rough=0,sd=0,tint=(1,1,1)):
    P=np.asarray(P); tube(P,r,mat,tint,n=n,rfun=rfun); q=L.cur[-1]; q['f']=q['f'][:-2]; le=np.concatenate([[0],np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]); k=np.arange(len(q['v'])); c=P[k//n]; d=q['v']-c; m=1+np.array([fr(v,2.6,sd)*rough+fr(v,7,sd+3)*rough*.5 for v in q['v']]) if rough else 1; q['v']=c+d*(np.asarray(m)[:,None] if rough else 1); q['uv']=np.stack([(k%n)/n*max(.5,r*6.28/1.4)/4,le[k//n]/2.6/4],1); return q
def splinters(c,ax,R,n,l0,l1,sd,mat='wood'):
    r3=np.random.default_rng(sd); ax=np.array(ax,float); ax/=np.linalg.norm(ax); b=np.cross(ax,[0,1,0] if abs(ax[1])<.95 else [1,0,0]); b/=np.linalg.norm(b); u=np.cross(ax,b)
    for i in range(n): a=r3.random()*6.28; rr=R*np.sqrt(r3.uniform(.05,.92)); p=np.array(c)+b*np.cos(a)*rr+u*np.sin(a)*rr*.72; l=r3.uniform(l0,l1)*(1.2-.5*rr/R); e=p+ax*l+(b*r3.normal()+u*r3.normal())*l*.10; tube([p-ax*.35,p,(p+e)/2,e],r3.uniform(.02,.055),mat,np.array((.95,.74,.50))*r3.uniform(.6,1.05),n=5,rfun=lambda t:1.05-t)
if WHAT=='trunk':
    HZ=16.77; Y0,Y1=1.7227,1.2325; top=lambda z: Y0+(Y1-Y0)*(z+HZ)/(2*HZ)
    for lod in(0,1):
        g=np.random.default_rng(5); begin('trunk'+str(lod)); nu,nv=(48,140) if lod==0 else (28,60); Z0,Z1=-HZ-.35,HZ+.15
        def shape(a,z,push=0):
            k=(z+HZ)/(2*HZ); W=.84+.16*k+.05*np.sin(z*.7); Hh=.60+.12*k+.03*np.sin(z*.9+1); e=2/2.7; c,s=np.cos(a),np.sin(a); x=W*np.sign(c)*abs(c)**e; y=Hh*np.sign(s)*abs(s)**e; p=np.array([x,y,z]); sideness=1-ss(.45,.95,s)
            n=fr((np.cos(a)*1.2,np.sin(a)*1.2,z*.35),1.2,4)*.16+fr((np.cos(a)*3,np.sin(a)*3,z*.9),1.5,9)*.07+.035*np.sin(a*9+z*.35+fr((z*.3,a,0),1,2)*4); m=1+n*sideness+.02*n; bend=.10*np.sin((z+3)*.17)
            return np.array([x*m+bend*.5,top(z)-Hh+y*m+.02*fr((x*2,z*1.2,0),1,6)*(s>.4),z])
        def fn(u,v):
            a=u*2*np.pi; z=Z0+(Z1-Z0)*v; p=shape(a,z)
            for ze,sg in((Z0,-1),(Z1,1)): w=1-abs(z-ze)/.55; p[2]+=sg*max(0,w)*(.55*fr((np.cos(a)*2.2,np.sin(a)*2.2,ze),1.6,3)+.16*np.sin(a*13)-.12)
            return p
        grid(fn,nu,nv,'bark',uv=lambda u,v,p:(u*3/4,p[2]/3.0/4),flip=False)
        for ze,sg in((Z0,-1),(Z1,1)):
            c=np.array([0,top(ze)-.60,ze]); rim=[fn(u,0 if sg<0 else 1) for u in np.linspace(0,1,nu+1)]
            grid(lambda u,v:(lambda P:c+(P-c)*(1-v)+np.array([0,0,sg*(-.34*np.sin(v*1.57)+.26*fr(((P[0]-c[0])*(1-v)*5,(P[1]-c[1])*(1-v)*5,ze),1.2,8))]))(rim[int(round(u*nu))]),nu,7 if lod==0 else 4,'dirt',(.80,.52,.30),uv=lambda u,v,p:(p[2]*1.4+p[0]*.2,p[1]*.9+p[0]*.35),flip=sg<0)
            splinters(c+np.array([0,0,-sg*.1]),(0,0,sg),.80,34 if lod==0 else 12,.25,.75,7+sg)
        # broken limbs, off the sides and underneath
        for i,(z,sd,l,r,up) in enumerate(((-9.5,1,1.5,.17,.35),(-3.2,-1,.95,.20,.15),(2.4,1,2.3,.15,.62),(6.8,-1,1.9,.19,-.05),(11.2,1,.8,.24,.25),(12.6,-1,1.3,.13,.5))):
            b=np.array([sd*.62,top(z)-.60,z]); d=np.array([sd,up,.35*(-1)**i]); d/=np.linalg.norm(d); P=curve([b,b+d*l*.4,b+d*l*.75+np.array([0,.08,0]),b+d*l+np.array([0,.2*up,.1])],6 if lod==0 else 3); bark_tube(P,r,16 if lod==0 else 8,rfun=lambda t:1.5*np.exp(-t*7)+1-.30*t,rough=.12,sd=i); splinters(P[-1]-d*.02,d,r*.62,9 if lod==0 else 4,.08,.28,i+20)
        # brackets: tiers of half plates
        r3=np.random.default_rng(3)
        for z,sd,n in((-11.8,1,6),(-6.4,-1,7),(-1.3,1,5),(4.3,-1,8),(8.7,1,7),(13.9,-1,6)):
            for k in range(n):
                zz=z+r3.normal()*.28; an=(.12+.22*k-.45) if sd>0 else np.pi-(.12+.22*k-.45); p=shape(an,zz); s=r3.uniform(.07,.17)
                def br(u,v,s=s,p=p,sd=sd): a=(u-.5)*np.pi; rr=np.sqrt(v)*s*(1+.10*np.sin(a*3+zz*9)); return p+np.array([sd*(np.cos(a)*rr*.95-.02),.030*(1-v)+.012*np.sin(v*9)-.02*v,np.sin(a)*rr])
                grid(br,10 if lod==0 else 6,4 if lod==0 else 2,'dirt',thick=.016,flip=sd<0,uv=lambda u,v,p:(p[0],p[2]),tf=lambda u,v,p:np.array((1,.93,.75)) if v>.84 else np.array((.75,.42,.20))*(.65+.35*np.sin(v*24)**2))
        # its root plate, stood on edge where it tore out
        C=np.array([.15,top(19.4)-.35,19.55]); 
        def soil(u,v): a=u*2*np.pi; r=v*1.35*(1+.18*np.sin(a*3+1)+.12*np.sin(a*7)); q=np.array([np.cos(a)*r,np.sin(a)*r,.0]); return C+q+np.array([0,0,.42*(1-v**2)+.55*fr((q[0],q[1],3),1.4,2)*(1-v**4)+.20*fr((q[0],q[1],7),4.5,5)])
        grid(soil,54 if lod==0 else 26,16 if lod==0 else 7,'dirt',(.50,.42,.34),uv=lambda u,v,p:(p[0],p[1])); grid(lambda u,v:soil(u,v)*np.array([1,1,-1])+np.array([0,0,2*C[2]-.15]),54 if lod==0 else 26,12 if lod==0 else 6,'dirt',(.46,.39,.31),flip=True,uv=lambda u,v,p:(p[0],p[1]))
        bark_tube(curve([C+np.array([-.08,.05,-1.05]),C+np.array([-.04,.02,-.5]),C+np.array([0,0,.15])],6),.60,30 if lod==0 else 14,rfun=lambda t:1+.55*t**3,rough=.10,sd=5); grid(lambda u,v:C+np.array([-.08+np.cos(u*6.2832)*.61*(1-v),.05+np.sin(u*6.2832)*.61*(1-v),-1.05+.30*np.sin(v*1.57)+.22*fr((np.cos(u*6.2832)*(1-v)*2,np.sin(u*6.2832)*(1-v)*2,3),1.4,4)*(v>0)]),24 if lod==0 else 12,6 if lod==0 else 3,'dirt',(.80,.52,.30),uv=lambda u,v,p:(p[0],p[1])); splinters(C+np.array([-.08,.05,-1.0]),(0,0.05,-1),.55,26 if lod==0 else 9,.15,.6,31)
        for i in range(27):
            a=i/27*6.283+r3.normal()*.12; l=r3.uniform(1.6,3.0)*(1 if np.sin(a)>-.3 else .7); r=r3.uniform(.07,.17); P=[C+np.array([np.cos(a)*.3,np.sin(a)*.3,-.1]),C+np.array([np.cos(a)*l*.45,np.sin(a)*l*.45,r3.uniform(-.18,.12)]),C+np.array([np.cos(a+.10)*l*.8,np.sin(a+.1)*l*.8,r3.uniform(-.3,.35)]),C+np.array([np.cos(a+r3.normal()*.25)*l,np.sin(a+.1)*l-.12,r3.uniform(-.5,.6)])]; P=curve(P,7 if lod==0 else 3); bark_tube(P,r,9 if lod==0 else 5,rfun=lambda t:1.25-1.12*t,rough=.10,sd=i)
            if lod==0:
                for k in range(3): j=int(len(P)*r3.uniform(.3,.9)); d=np.array([np.cos(a+r3.normal()*.8),np.sin(a+r3.normal()*.8)-.2,r3.normal()*.6])*r3.uniform(.25,.7); bark_tube(curve([P[j],P[j]+d*.5+np.array([0,.03,0]),P[j]+d+np.array([0,-.12,0])],4),r*.28,5,rfun=lambda t:1-.8*t)
    finish('trunk',OUT,reach=.9,nd=14)
if WHAT=='old':
    begin('tally'); r3=np.random.default_rng(2)
    P=curve([(0,-.35,0),(.02,.35,.01),(-.01,.8,-.01),(.03,1.22,.02)],14); bark_tube(P,.085,22,mat='bark',rough=.07); splinters(P[-1],(0.1,1,0),.06,9,.03,.13,4)
    def blaze(u,v): a=(u-.5)*1.9; y=.62+.44*v; r=.079; n=0; k=(v*13)%1; row=int(v*13); cut=np.exp(-((k-.5)/.17)**2)*(abs(u-.5)<.30+.05*np.sin(row*3)); q=(1-abs(a)/.95)**.5 if abs(a)<.95 else 0; c=np.array([np.interp(y,[.35,.8,1.22],[.02,-.01,.03]),y,np.interp(y,[.35,.8,1.22],[.01,-.01,.02])]); return c+np.array([np.sin(a)*(r+.004),0,-np.cos(a)*(r+.004)+cut*.016])
    grid(blaze,18,78,'wood',(.92,.74,.52),uv=lambda u,v,p:(p[1],p[0]),flip=True,tf=lambda u,v,p:np.array((1.,.95,.78))*(1-.80*np.exp(-((((v*13)%1)-.5)/.17)**2)*(abs(u-.5)<.33)))
    tube([(np.cos(a)*.092+.0,.545+.012*np.sin(a*2)+.012*k,np.sin(a)*.092) for k in range(3) for a in np.linspace(0,6.28,18)],.007,'canvas',(.55,.10,.05),n=6)
    begin('bowl'); lathe([(.002,.012),(.05,.0),(.07,.004),(.115,.045),(.135,.085),(.137,.093),(.130,.094),(.108,.052),(.06,.022),(.002,.018)],'dirt',(.95,.55,.36),n=34,cap=False); q=L.cur[-1]; q['v']=np.array([v*(1-(.12*max(0,np.cos(np.arctan2(v[2],v[0])-1)-.75)*4 if v[1]>.07 else 0)) for v in q['v']])
    for i in range(9): a=r3.random()*6.28; d=r3.uniform(0,.065); boulder((np.cos(a)*d,.045+r3.random()*.02,np.sin(a)*d),r3.uniform(.013,.026),i,sub=2,mat='gloss' if i<4 else 'stone',tint=[(.42,.05,.03),(.30,.16,.04),(.9,.88,.8)][i%3],sq=(1,.9,1))
    boulder((.0,-.10,.02),.42,8,sub=4,mat='tstone',tint=(.8,.78,.72),sq=(1.15,.42,.85),rot=rotm(0,.4,0)); L.cur[-1]['v'][:,1]=np.minimum(L.cur[-1]['v'][:,1],.012)
    begin('snapped') # the tree that caught the tail: broken off at head height, the rest of it lying where it swung
    def st(u,v): a=u*2*np.pi; y=-.4+v*3.5; r=.34*(1-.07*y)+.30*np.exp(-(y+.4)/.35)*(1+.35*np.sin(a*4+1)); r*=1+.07*np.sin(a*7+y)+.10*fr((np.cos(a),y*.5,np.sin(a)),1.5,3); j=ss(.80,1,v)*(1.0*fr((np.cos(a)*2,np.sin(a)*2,1),1.5,6)-.05); return np.array([np.cos(a)*r+.05*y,y+j,np.sin(a)*r])
    grid(st,40,34,'bark',uv=lambda u,v,p:(u*1.6/4,v*3.5/2.6/4),flip=True); grid(lambda u,v:(lambda P:np.array([.15,2.55,0])*v+P*(1-v)+np.array([0,.25*fr((P[0]*(1-v)*6,P[2]*(1-v)*6,2),1.3,3)*(v>0),0]))(st(u,1)),40,6,'dirt',(.85,.58,.34),flip=True,uv=lambda u,v,p:(p[0],p[2])); splinters((.15,2.6,0),(0,1,0),.32,30,.25,.95,12)
    P=curve([(.35,2.75,-.05),(1.9,1.75,-.5),(3.9,.55,-1.2),(6.2,.22,-2.1),(8.0,.12,-3.0)],8); bark_tube(P,.27,20,rfun=lambda t:1-.45*t,rough=.12,sd=3); splinters(P[0],(-1,.75,.2),.22,22,.2,.8,14)
    for k,(i,l,r) in enumerate(((14,1.5,.09),(19,1.9,.08),(23,1.2,.07),(27,1.6,.06))): d=np.array([.3,.55 if k%2 else .15,(1 if k%2 else -1)*.8]); d/=np.linalg.norm(d); bark_tube(curve([P[i],P[i]+d*l*.5,P[i]+d*l+np.array([0,.15,0])],5),r,9,rfun=lambda t:1.2-.95*t,rough=.12,sd=k)
    begin('notebook') # oilcloth covers, swollen pages, a pencil in the gutter
    for sd in(-1,1):
        box(.125,.004,.185,'dark',(.10,.05,.03),(sd*.066,.004,0),rotm(0,0,sd*.03),bev=.0015)
        grid(lambda u,v,sd=sd:np.array([sd*(.002+u*.118),.008+.017*np.sin(min(1,u*1.9+.08)*1.57)*(1-.35*u)+.004*fr((u*3,v*3,sd),1.5,2),(v-.5)*.172]),14,14,'canvas',(.80,.74,.58),thick=.012,flip=sd<0,uv=lambda u,v,p:(u*.02,v*.02),tf=lambda u,v,p,sd=sd:np.array((.80,.74,.58))*(.42 if (.12<u<.88 and .12<v<.88 and (v*17)%1<.28 and fr((u*9,int(v*17),sd),1.2,1)>-.15) else 1)*(1-.25*(u>.95)))
    tube([(.012,.030,-.07),(-.006,.031,.075)],.0036,'gloss',(.50,.30,.05),n=6)
    finish('old',OUT,reach=.6)
if WHAT=='hut':
    Y=1.75; r3=np.random.default_rng(4); GREY=np.array((.74,.70,.62)); W_=lambda k=.16: GREY*(1+r3.normal()*k)*np.array([1,1+r3.normal()*.03,1+r3.normal()*.06]); lg=lambda z: 1.2 if z<7.5 else 1.2-(z-7.5)*.62
    def pole(a,b,r,sd=0,n=None,rf=None): a,b=np.array(a,float),np.array(b,float); m=(a+b)/2+r3.normal(size=3)*.018*np.linalg.norm(b-a); P=curve([a,m,b],7 if LOD==0 else 3); return bark_tube(P,r,n or (12 if LOD==0 else 6),mat='pole',rfun=rf or (lambda t:1.06-.14*t+.03*np.sin(t*23)),rough=.06,sd=sd+r3.random()*9,tint=GREY*(1+r3.normal()*.08))
    def plank(a,b,w,th=.028,sag=.0,rough=.012,tw=0):
        """a weathered split board from a to b: cupped, edges nibbled, ends ragged"""
        a,b=np.array(a,float),np.array(b,float); l=np.linalg.norm(b-a); t=(b-a)/l; s=np.cross([0,1,0],t); s/=np.linalg.norm(s); n=np.cross(t,s); sd=r3.random()*80; nu=max(3,int(l/(.24 if LOD==0 else .6))); e0,e1=r3.uniform(-.03,.03,2); tin=W_()
        def fn(u,v):
            k=v*4; side=1 if k<2 else -1; x=(k-1) if k<1.999 else (3-k); x=np.clip(x*1.12,-1,1); q=(u-.5)*l*(1.0)+(e0+.03*fr((x*2,sd,0),2,0) if u<.02 else e1+.03*fr((x*2,sd,4),2,0) if u>.98 else 0); ed=1+.10*fr((q*1.4,x,sd),1.6,2); y=side*th/2*(1-.25*abs(x)**6)+.008*x*x+rough*fr((q*.9,x*.4,sd),1.5,1)-sag*(1-(2*u-1)**2)+tw*x*(u-.5)
            return (a+b)/2+t*q+s*x*w/2*ed+n*y
        grid(fn,nu,8 if LOD==0 else 4,'wood',tin,uv=lambda u,v,p:((u-.5)*l+sd%3,(abs(v*2-1))*w+sd%.7),flip=False,tf=lambda u,v,p:tin*(1-.30*(u<.03 or u>.97)))
    def lash(p,ax,r):
        ax=np.array(ax,float); ax/=np.linalg.norm(ax); b=np.cross(ax,[.3,1,.2]); b/=np.linalg.norm(b); c=np.cross(ax,b); m=40 if LOD==0 else 14; tube([np.array(p)+ax*(i/m-.5)*.07+(b*np.cos(i/m*6.283*4)+c*np.sin(i/m*6.283*4))*(r+.004) for i in range(m+1)],.008,'canvas',(.42,.33,.20),n=5 if LOD==0 else 3)
    def weave(o,uax,vax,wu,wv,cell,hole):
        """Split-cane matting: every strip goes over and under."""
        o,uax,vax=map(lambda q:np.array(q,float),(o,uax,vax)); n=np.cross(uax,vax); nu,nv=int(wu/cell),int(wv/cell); v=[];f=[];t=[];uv=[]; cu=[W_(.13)*np.array((1.0,.90,.68)) for _ in range(nu)]; cv=[W_(.13)*np.array((1.0,.90,.68)) for _ in range(nv)]
        for i in range(nu):
            for j in range(nv):
                over=(i+j)%2; jit=.22*fr((j*3.7,1,0),1.1,3,1) if over else .22*fr((i*3.7,5,0),1.1,3,1)
                if hole(i/nu+(jit if over else 0),j/nv+(0 if over else jit),i,j): continue
                c=o+uax*(i+.5)*cell+vax*(j+.5)*cell; c=c+n*(.05*fr((c[0],c[1],c[2]),.8,5)+.03*np.sin(j/nv*3.1)); A,B=(uax,vax) if over else (vax,uax); col=cv[j] if over else cu[i]; hw=cell*.47; hl=cell*.98; ks=(-1,-.45,.45,1) if LOD==0 else (-1,1)
                for sgn in(1,):
                    k0=len(v)
                    for k in ks: 
                        z=.016*(1-abs(k)**2*1.15)*sgn if True else 0
                        for e in(-1,1): v.append(c+A*k*hl+B*e*hw+n*(z+(.004 if sgn>0 else -.004))); t.append(col*(.50 if abs(k)>.9 else 1)*(1 if sgn>0 else .7)); uv.append((((j if over else i)*.37)%2+k*hl+(i if over else j)*cell,e*hw+((j if over else i)*.21)%1))
                    if sgn<0 : pass
                    for m in range(len(ks)-1): q=(k0+m*2,k0+m*2+1,k0+m*2+3,k0+m*2+2); f.append(q[::-1] if (sgn>0)==(over==1) else q)
        add(v,f,'wood',t,uv=np.array(uv))
    def thatch(o,uax,dax,wu,ld,rows,per,hole=lambda u,v:False,sc=1):
        """Rows of split palm leaf laid like tiles; each leaf a folded, drooping blade."""
        o,uax,dax=map(lambda q:np.array(q,float),(o,uax,dax)); n=np.cross(dax,uax); n*=np.sign(n[1]+1e-6); v=[];f=[];t=[];uv=[]
        for r in range(rows):
            s=r/rows*ld; base=W_(.10)
            for k in range(per):
                u=(k+r3.random())/per
                if hole(u,r/rows): continue
                l=r3.uniform(.55,.95)*sc; w=r3.uniform(.030,.062); a=r3.normal()*.13; d=dax*np.cos(a)+uax*np.sin(a); sd=np.cross(n,d); lift=.05+.030*r3.random()+.012*(rows-r)/rows; p0=o+uax*u*wu+dax*(s-.10)+n*(.03+r3.random()*.03); c=np.array((.92,.80,.58))*r3.uniform(.42,1.05)*(1 if r3.random()>.12 else .55); k0=len(v); K=(0,.5,1) if LOD==0 else (0,1)
                for q in K: 
                    P=p0+d*l*q+n*(lift*np.sin(q*2.2)*1.0)+np.array([0,-1,0])*(.16*q**3*l*(1 if r<rows-1 else 2.4)); ww=w*(1-.75*q**2)*(1+.3*q*(1-q)); 
                    for e in(-1,0,1): v.append(P+sd*e*ww+n*(.012*(1-abs(e)))); t.append(c*(1-.35*(q==0)-.0*q)); uv.append((q*l+u*9%3,e*ww+(k*.13)%1))
                for m in range(len(K)-1):
                    for e in(0,1): b=k0+m*3+e; f.append((b,b+1,b+4,b+3))
        add(v,f,'wood',t,uv=np.array(uv))
    for LOD in(0,1):
        r3=np.random.default_rng(4); begin('hut'+str(LOD)); X=[np.array([1,0,0.]),np.array([0,1.,0]),np.array([0,0,1.])]
        ry=lambda z: 1.1435+(z-1.5)/3*(Y-1.1435); jy=lambda z: Y+(z-14)/6*(.55-Y)
        for s in(-1,1): pole((s*.52,ry(1.35)-.10,1.35),(s*.52,Y-.10,4.6),.055); pole((s*.60,Y-.11,4.4),(s*.60,Y-.11,9.2),.065); pole((s*.52,Y-.10,13.9),(s*.52,.55-.10,20.05),.055)
        z=1.5
        while z<4.42: plank((-.70+r3.normal()*.03,ry(z)-.018,z+.09),(.70+r3.normal()*.03,ry(z)-.018,z+.09),.155,tw=r3.normal()*.02); z+=.172
        z=4.5
        while z<8.95:
            if r3.random()>.05: plank((-.80+r3.normal()*.03,Y-.018,z+.09),(.80+r3.normal()*.04,Y-.018,z+.09),.165,sag=.012,tw=r3.normal()*.025)
            z+=.178
        z=14.05
        while z<19.95:
            if r3.random()>.07: plank((-.70+r3.normal()*.04,jy(z)-.018,z+.09),(.70+r3.normal()*.05,jy(z)-.018,z+.09),.165,sag=.012,tw=r3.normal()*.03)
            z+=.182
        for i in range(24): # the floor: boards laid across, two runs, butted on a beam
            z=9.06+i*.206; sp=r3.normal()*.02
            for a,b in((-2.62,sp-.008),(sp+.008,2.62)):
                if not(b>2 and i in(20,21) ): plank((a,Y-.017,z+.10),(b,Y-.017,z+.10),.194,sag=.008,tw=r3.normal()*.014)
        for x in(-2.3,0,2.3): pole((x,Y-.12,8.9),(x,Y-.12,14.12),.075)
        for z in(9.15,11.5,13.85): pole((-2.75,Y-.25,z),(2.75,Y-.25,z),.075)
        for z,h in((2.9,0),(4.6,1),(6.8,1)): 
            for s in(-1,1): pole((s*.68,lg(z)-.7,z),(s*.70,(ry(z) if z<4.5 else Y)-(.08 if not(h and s<0) else -.88+r3.normal()*.05),z),.060)
        for z in(15.4,17.4,19.6):
            for s in(-1,1): t=jy(z)+(.42 if s>0 or z>19 else -.05); pole((s*.76,-1.9,z),(s*.74+r3.normal()*.04,t,z+r3.normal()*.05),.062); lash((s*.72,jy(z)-.10,z),(0,1,0),.066)
            pole((-.85,jy(z)-.15,z),(.85,jy(z)-.15,z),.045)
        P=[(-.70,Y+.80,4.6),(-.72,Y+.62,5.7),(-.70,Y+.84,6.8),(-.75,Y+.66,7.9),(-.86,Y+1.0,9.05)]; tube(curve(P,8),.013,'canvas',(.50,.42,.28),n=6)
        # house posts and frame. Left of the ridge the roof still holds; on the right it has let go
        E_,Rg=Y+1.95,Y+3.25
        for x in(-2.5,2.5):
            for z in(9.2,11.5,13.8): pole((x,-1.8,z),(x+r3.normal()*.03,E_+.06 if not(x>0 and z>13) else Y+1.15,z),.080); lash((x,Y-.22,z),(0,1,0),.085); lash((x,E_-.03,z),(0,1,0),.080) if not(x>0 and z>13) else None
        for z in(9.2,13.8): pole((0,E_-(.02 if z<10 else .1),z),(0,Rg+.05,z),.060)
        for x in(-.80,.80): pole((x,Y,9.12),(x,E_,9.12),.045)
        pole((-2.5,E_,8.7),(-2.5,E_,14.4),.06); pole((2.5,E_+.02,8.8),(2.5,E_-.10,11.9),.06); pole((0,Rg,8.5),(0,Rg-.05,14.5),.065); pole((-2.6,E_,9.2),(2.6,E_,9.2),.055); pole((-2.6,E_,13.8),(1.6,E_-.16,13.7),.055)
        ea=np.array([-3.15,E_-.36,0]); rd=np.array([0.,Rg+.08,0])
        for z in np.linspace(8.75,14.35,8): pole(rd+np.array([.12,.02,z]),ea+np.array([0,0,z]),.034)
        for k in range(1,6): q=rd+(ea-rd)*k/6; pole(q+np.array([0,.05,8.6]),q+np.array([0,.05,14.45]),.020,n=6)
        d=(ea-rd); L1=np.linalg.norm(d); d/=L1; nr=(12,72) if LOD==0 else (8,44)
        thatch(rd+np.array([0,.10,8.55]),(0,0,1),d,5.95,L1,nr[0],nr[1],hole=lambda u,v:(u>.90 and v>.45+.3*np.sin(u*40)) or (abs(u-.30)<.045 and .35<v<.62))
        grid(lambda u,v:rd+np.array([0,.085,8.62+5.7*u])+d*v*L1*.98+np.array([0,.02*np.sin(u*40+v*9),0]),24,8,'wood',(.34,.27,.18),thick=.03,uv=lambda u,v,p:(v*3.1+(int(u*24)*.37)%1,p[2]*2.3),drop=lambda u,v:(u>.88 and v>.45) or (abs(u-.30)<.045 and .35<v<.62))
        e2=np.array([3.10,E_-.36,0]); d2=(e2-rd); L2=np.linalg.norm(d2); d2/=L2 
        for i,z in enumerate(np.linspace(8.75,14.2,8)): 
            if i in(0,1,2,3): pole(rd+np.array([-.1,.02,z]),e2+np.array([0,0,z+r3.normal()*.06]),.034)
            elif i in(4,6): pole(rd+np.array([-.1,0,z]),rd+d2*L2*(.45 if i==4 else .28)+np.array([0,-.10,z+.1]),.034)
        thatch(rd+np.array([0,.10,8.55]),(0,0,1),d2,2.7,L2,nr[0],nr[1]//2,hole=lambda u,v:(u>.62-.35*v+.12*np.sin(v*17))or(.42<v<.6 and u<.2))
        thatch(rd+np.array([-.06,.13,8.5]),(0,0,1),np.array([.55,-.83,0]),5.9,.35,2,nr[1],sc=.75); thatch(rd+np.array([.06,.13,8.5]),(0,0,1),np.array([-.55,-.83,0]),5.9,.35,2,nr[1],sc=.75)
        o=np.array([2.62,E_-1.05,11.6]); dd=np.array([.50,-.86,.05]); dd/=np.linalg.norm(dd)  # the fallen half hangs off the edge into the water
        thatch(o,(0,.10,.995),dd,2.7,2.5,8 if LOD==0 else 5,46 if LOD==0 else 22); thatch(o+np.array([-.05,-.04,0]),(0,.10,.995),dd,2.7,2.2,6 if LOD==0 else 4,34 if LOD==0 else 16)
        for v in(.15,.55,1.0,1.45,1.9): pole(o+dd*v+np.array([-.02,0,-.05]),o+dd*v+np.array([-.02,.26,2.65]),.018,n=5)
        for u in(.3,1.4,2.4): pole(o+np.array([0,0,u])-dd*.25,o+np.array([0,0,u])+dd*2.75,.030)
        # two walls of matting
        C=.088 if LOD==0 else .125
        weave((-2.50,Y+.06,9.25),(0,0,1),(0,1,0),4.5,1.82,C,lambda u,v,i,j:(v>.62+.25*np.sin(u*9)+.1*np.sin(u*31) and u>.55) or (abs(u-.52)<.09 and .38<v<.80) or (r3.random()<.012))
        weave((-2.48,Y+.06,9.13),(1,0,0),(0,1,0),1.66,1.84,C,lambda u,v,i,j:(v<.12 and .3<u<.6) or r3.random()<.012); weave((.82,Y+.06,9.13),(1,0,0),(0,1,0),1.66,1.84,C,lambda u,v,i,j:(u+v*.8>1.22+.12*np.sin(v*20)) or r3.random()<.012)
        for h in(.07,.95,1.86): pole((-2.55,Y+h,9.2),(-2.55,Y+h+.02,13.75 if h<1 else 11.9),.018,n=6)
        # a canoe that went down at its mooring
        def canoe(u,v):
            z=-2.1+4.2*u; e=max(0,1-abs(z/2.12)**3.2); w=.36*e**.6; s=v*2-1; x=np.sin(s*1.6)*w; y=-.30*np.cos(s*1.57)*(.45+.55*e)+.30+.14*abs(z/2.1)**3; return np.array([x,y+.015*fr((x*3,y*3,z*2),1,3),z])
        Rm=rotm(-.115,.30,.30); k0=len(L.cur); grid(canoe,46 if LOD==0 else 18,18 if LOD==0 else 8,'wood',(.46,.36,.26),thick=.030,uv=lambda u,v,p:(p[2]+3,v*.9),flip=True); 
        for z in(-.9,.7): box(.62,.026,.18,'wood',(.5,.4,.3),(0,.24,z),bev=.006)
        for q in L.cur[k0:]: q['v']=q['v']@Rm.T+np.array([1.75,-.30,17.2])
        tube(curve([(1.42,.42,18.9),(1.1,.2,19.1),(.86,.62,19.55),(.78,.72,19.6)],8),.011,'canvas',(.5,.42,.28),n=6)
        # basket traps, one hung on a post and one left on the boards
        def trap(p,rot,l=.95,r=.20):
            k0=len(L.cur); nb=16 if LOD==0 else 9; prf=lambda t: r*(.55+.45*np.sin(min(1,t*1.25)*1.57))*(1-.62*max(0,t-.72)/.28)
            for i in range(nb): a=i/nb*6.283; tube([(np.cos(a+.25*t)*prf(t),t*l,np.sin(a+.25*t)*prf(t)) for t in np.linspace(0,1,9 if LOD==0 else 5)],.0065,'wood',np.array((.80,.66,.44))*r3.uniform(.75,1.1),n=4 if LOD==0 else 3)
            for t in np.linspace(.02,.98,8 if LOD==0 else 4): q=prf(t)+.005; tube([(np.cos(a)*q,t*l,np.sin(a)*q) for a in np.linspace(0,6.283,21 if LOD==0 else 11)],.0075,'wood',(.70,.56,.36),n=4 if LOD==0 else 3)
            for i in range(nb): a=i/nb*6.283; tube([(np.cos(a)*prf(0),0,np.sin(a)*prf(0)),(np.cos(a)*.045,l*.42,np.sin(a)*.045)],.005,'wood',(.7,.56,.36),n=3)
            for q in L.cur[k0:]: q['v']=q['v']@rot.T+np.array(p)
        trap((1.9,Y+.20,13.2),rotm(0,.7,np.pi/2-.02)); trap((2.05,Y+.20,12.45),rotm(np.pi/2,.5,.2),.8,.18); trap((-.90,.62,15.35),rotm(.12,.4,.08),.85,.17)
        # net, bowl and jar in the corner; a mat gone to rags
        grid(lambda u,v:np.array([-1.35+(u-.5)*1.0,Y+.012+.008*np.sin(u*40+v*3)+.03*max(0,fr((u*2,v*3,1),1.5,2)),12.55+(v-.5)*1.9]),26 if LOD==0 else 10,40 if LOD==0 else 12,'canvas',(.52,.43,.27),uv=lambda u,v,p:(u*1.6,v*3),drop=lambda u,v:fr((u*3,v*5,4),1.4,1)>.22 and (u<.2 or v>.75))
        lathe([(.06,0),(.12,.02),(.17,.12),(.165,.22),(.10,.30),(.085,.33),(.10,.355),(.088,.35),(.075,.32)],'dirt',(.95,.52,.34),(-2.1,Y,9.75),rotm(0,0,.02),n=30 if LOD==0 else 14,cap=False)
        tube(curve([(.60,E_-.01,9.45),(.60,E_-.04,9.46),(.60,E_-.075,9.46)],4),.006,'canvas',(.42,.34,.22),n=5)
    begin('sack'); # somebody's river pebbles, mouth rolled down
    def bag(u,v): a=u*6.2832; y=.02+.34*min(1,v/.86); r=(.13+.075*np.sin(min(1,v/.80)*2.5))*(1-.10*np.exp(-((v-.80)/.08)**2)); fold=.012*np.sin(a*11+v*3)*ss(.35,.9,v)+.02*fr((np.cos(a)*2,v*3,np.sin(a)*2),1.3,3); q=max(0,v-.86)/.14; return np.array([np.cos(a)*(r+fold+.028*q),y-.006*q,np.sin(a)*(r+fold+.028*q)])
    grid(bag,46,24,'canvas',(.62,.50,.33),uv=lambda u,v,p:(u*1.2,v*.6),flip=True)
    for i in range(20): a=i*2.4; d=.105*np.sqrt((i+.5)/20); boulder((np.cos(a)*d,.285+.02*(i%3),np.sin(a)*d),r3.uniform(.022,.034),i,sub=2,mat='stone',tint=np.array((.75,.72,.66))*r3.uniform(.6,1.1),sq=(1,.7,.85))
    for i,(x,z) in enumerate(((.27,.10),(.22,-.17),(-.10,.27))): boulder((x,.014,z),.026,i+50,sub=2,mat='stone',tint=(.7,.68,.62),sq=(1,.7,.85))
    finish('hut',OUT,reach=.8,nd=12)
