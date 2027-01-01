"""Cars for Eastbound. build(name) -> {material: Geo}. x forward, y left, z up, metres. Designs are original."""
import numpy as np
from surf import *
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
GT=dict(FA=1.30,RA=-1.36,AR=.392,WZ=.345,T=[
(2.285,.46,[(0,.42),(.30,.42),(.55,.42),(.72,.42),(.80,.42),(.82,.42),(.80,.42),(.70,.42),(.5,.42),(.3,.42),(0,.42)]),
(2.275,.44,[(0,.55),(.30,.55),(.56,.55),(.74,.545),(.84,.53),(.875,.46),(.88,.36),(.84,.25),(.72,.20),(.4,.19),(0,.19)]),
(2.19,.40,[(0,.625),(.32,.625),(.60,.63),(.78,.645),(.885,.635),(.935,.52),(.94,.36),(.925,.21),(.84,.15),(.45,.14),(0,.14)]),
(1.96,.28,[(0,.685),(.34,.685),(.62,.69),(.77,.735),(.885,.74),(.96,.60),(.965,.40),(.95,.22),(.88,.13),(.5,.12),(0,.12)]),
(1.65,.12,[(0,.755),(.35,.755),(.62,.755),(.745,.80),(.875,.82),(.975,.68),(.985,.45),(.975,.24),(.90,.13),(.5,.12),(0,.12)]),
(1.30,.04,[(0,.815),(.36,.815),(.62,.81),(.74,.84),(.87,.855),(.975,.72),(.995,.48),(.98,.25),(.90,.13),(.5,.12),(0,.12)]),
(1.00,.00,[(0,.865),(.37,.862),(.63,.855),(.745,.855),(.865,.855),(.955,.73),(.965,.47),(.965,.25),(.90,.13),(.5,.12),(0,.12)]),
(.80,.00,[(0,.90),(.38,.895),(.65,.875),(.755,.862),(.865,.855),(.945,.73),(.945,.46),(.958,.25),(.90,.13),(.5,.12),(0,.12)]),
(.52,.03,[(0,1.02),(.37,1.01),(.655,.945),(.765,.875),(.87,.858),(.938,.73),(.935,.45),(.955,.25),(.90,.13),(.5,.12),(0,.12)]),
(.20,.03,[(0,1.145),(.35,1.135),(.605,1.065),(.775,.885),(.88,.862),(.938,.73),(.932,.45),(.955,.25),(.90,.13),(.5,.12),(0,.12)]),
(-.12,.02,[(0,1.222),(.34,1.212),(.57,1.145),(.785,.895),(.89,.868),(.942,.73),(.934,.45),(.957,.25),(.90,.13),(.5,.12),(0,.12)]),
(-.45,.0,[(0,1.245),(.33,1.236),(.56,1.17),(.79,.905),(.90,.88),(.952,.74),(.942,.45),(.962,.25),(.90,.13),(.5,.12),(0,.12)]),
(-.80,-.02,[(0,1.225),(.32,1.215),(.545,1.145),(.785,.928),(.925,.905),(.975,.755),(.962,.46),(.972,.25),(.90,.13),(.5,.12),(0,.12)]),
(-1.10,-.03,[(0,1.168),(.31,1.158),(.53,1.085),(.765,.95),(.955,.93),(1.01,.775),(1.0,.48),(.985,.25),(.90,.13),(.5,.12),(0,.12)]),
(-1.40,-.04,[(0,1.085),(.31,1.075),(.53,1.012),(.74,.955),(.95,.938),(1.02,.785),(1.02,.49),(.995,.26),(.90,.14),(.5,.13),(0,.13)]),
(-1.68,-.06,[(0,1.005),(.32,.998),(.545,.96),(.745,.937),(.925,.922),(1.0,.785),(1.0,.50),(.975,.28),(.88,.20),(.5,.18),(0,.18)]),
(-1.90,-.12,[(0,.965),(.34,.960),(.58,.94),(.76,.922),(.885,.902),(.955,.78),(.96,.52),(.94,.34),(.85,.26),(.5,.24),(0,.24)]),
(-2.08,-.19,[(0,.972),(.35,.968),(.60,.952),(.77,.925),(.865,.885),(.92,.78),(.925,.56),(.90,.40),(.82,.32),(.5,.29),(0,.29)]),
(-2.20,-.24,[(0,.965),(.35,.962),(.60,.945),(.755,.915),(.835,.865),(.875,.775),(.885,.59),(.86,.44),(.77,.37),(.48,.33),(0,.33)]),
(-2.165,-.25,[(0,.862),(.35,.86),(.58,.85),(.72,.835),(.785,.80),(.815,.74),(.82,.63),(.78,.52),(.68,.46),(.42,.43),(0,.43)]),
(-2.20,-.26,[(0,.655),(.33,.655),(.55,.655),(.68,.655),(.74,.655),(.755,.655),(.74,.655),(.68,.655),(.55,.655),(.33,.655),(0,.655)])])
def net_of(c): return [[(x-np.sign(b)*abs(b)*min(1,(y/.9))**2.2 if b else x,y,z) for y,z in pts] for x,b,pts in c['T']]
class Body:
    def __init__(s,c,disp,nu=240,nv=118):
        s.c=c; s.P=Patch(net_of(c),disp); s.M=Mesh(s.P,nu,nv); s.parts={}; s.tags={}
    def add(s,n,g): s.parts.setdefault(n,[]).append(g)
    def region(s,g,tag):
        m=s.M.cut(g)&(s.M.tag==0); s.M.tag[m]=tag; return m
    def line(s,f,c=None,w=.0028):
        s.M.cut(lambda p,uv:f(p,uv) if c is None else np.where(c(p,uv)<0,f(p,uv),9.)); s.region(lambda p,uv:np.maximum(np.abs(f(p,uv))-w,c(p,uv) if c else -9),40)
    def G(s,m,off=0): return s.M.patch_geo(m,off)
    def rec(s,tag,d,matin,matw='black',vec=None):
        m=s.M.tag==tag
        if not m.any(): print('  empty region',tag); return
        f=(lambda a,n:a-n*d) if vec is None else (lambda a,n:a+np.asarray(vec)); s.add(matw,s.M.walls(m,f)); g=s.G(m); g.X=f(g.X,g.N); s.add(matin,g)
    def wheels(s):
        c=s.c; A=c['AR']; WZ=c['WZ']; ar=lambda p:np.minimum(np.hypot(p[...,0]-c['FA'],p[...,2]-WZ),np.hypot(p[...,0]-c['RA'],p[...,2]-WZ-.005)); s.arch=ar
        s.M.cut(lambda p,uv:np.maximum(ar(p)-A,(4.1-uv[:,1])*.1)); s.region(lambda p,uv:np.maximum(ar(p)-A,(4.1-uv[:,1])*.1),1); s.region(lambda p,uv:(8.35-uv[:,1])*.1,2)
    def wells(s,y=.60):
        c=s.c; A=c['AR']; WZ=c['WZ']; m=s.M.tag==1; s.add('paint',s.M.walls(m,lambda a,n:np.stack([a[...,0],a[...,1]-.03,a[...,2]],-1))); s.add('dark',s.M.walls(m,lambda a,n:np.stack([a[...,0],np.full_like(a[...,1],y),a[...,2]],-1)))
        for ax in(c['FA'],c['RA']): th=np.linspace(-.35,np.pi+.35,40); pts=np.stack([ax+A*np.cos(th),np.full(40,y+.005),WZ+A*np.sin(th)],1); cc=np.array([[ax,y+.005,WZ]]); add=flat(np.concatenate([cc,pts]),[(0,i+2,i+1) for i in range(39)],ang=1); s.add('dark',add)
def xz(pts,cond=None,n=8): q=smooth_closed(pts,n) if n else pts; return lambda p,uv:np.maximum(poly_sd(p[:,0],p[:,2],q),cond(p,uv) if cond else -9)
def yz(pts,cond=None,n=8): q=smooth_closed(pts,n) if n else pts; return lambda p,uv:np.maximum(poly_sd(p[:,1],p[:,2],q),cond(p,uv) if cond else -9)
def xy(pts,cond=None,n=6): q=smooth_closed(pts,n) if n else pts; return lambda p,uv:np.maximum(poly_sd(p[:,0],p[:,1],q),cond(p,uv) if cond else -9)
def vin(a,b): return lambda p,uv:np.maximum(a-uv[:,1],uv[:,1]-b)*.1
def both(*f): return lambda p,uv:np.maximum.reduce([g(p,uv) for g in f])
def xgt(a): return lambda p,uv:a-p[:,0]
def xlt(a): return lambda p,uv:p[:,0]-a

def loft_bar(sec,n=8,r=.3):
    """sections (centre, across, up, halfwidth, halfheight) -> rounded bar"""
    t=np.linspace(0,2*np.pi,4*n,endpoint=False); ct,st=np.cos(t),np.sin(t); e=.45; a=np.sign(ct)*np.abs(ct)**e; b=np.sign(st)*np.abs(st)**e; X=[]
    for c,u,v,w,h in sec: X.append(np.asarray(c)+np.outer(a*w,u)+np.outer(b*h,v))
    X=np.array(X); m,k=X.shape[:2]; i=np.arange(m*k).reshape(m,k); F=[]
    for j in range(m-1): p,q=i[j],i[j+1]; F+=[np.stack([p,np.roll(p,-1),np.roll(q,-1)],1),np.stack([p,np.roll(q,-1),q],1)]
    X=X.reshape(-1,3); F=np.concatenate(F); caps=[(0,i[0][::-1]),(1,i[-1])]
    for _,l in caps: F=np.concatenate([F,[(l[0],l[q],l[q+1]) for q in range(1,k-1)]])
    return flat(X,F,ang=50)
def wheel(R,rimR,W,style='y',col='rim'):
    """left wheel, outside face towards +y, centre at origin"""
    o=W/2; out={}; s=R-rimR
    tyre=[(rimR-.004,o-.022),(rimR+.006,o-.010),(rimR+s*.25,o+.001),(rimR+s*.55,o+.004),(rimR+s*.82,o-.006),(R-.008,o-.020),(R-.001,o-.040),(R,o-.062)]
    for k in(.30,.0,-.30): y=k*W*.9; tyre+=[(R,y+.006),(R-.007,y+.005),(R-.007,y-.005),(R,y-.006)]
    tyre+=[(R,-o+.062),(R-.001,-o+.04),(R-.008,-o+.02),(rimR+s*.8,-o+.005),(rimR+s*.5,-o-.003),(rimR,-o+.02)]
    # tread: small blocks
    out['rubber']=lathe(tyre[::-1],64,ang=40)
    barrel=[(rimR+.004,o-.012),(rimR-.006,o-.008),(rimR-.014,o-.014),(rimR-.019,o-.035),(rimR-.030,o-.09),(rimR-.034,-o+.03),(rimR,-o+.02)]
    out[col]=[lathe([(r,h) for r,h in barrel],64,ang=40)]
    N={'y':10,'five':5,'multi':16,'steel':8}[style]; r0,r1=.045,rimR-.012
    for i in range(N):
        sec=[]; base=(i//2)*2*np.pi/(N/2) if style=='y' else i*2*np.pi/N; sg=(1 if i%2 else -1) if style=='y' else 0
        for t in np.linspace(0,1,9):
            r=r0+(r1-r0)*t; da=sg*(.055+.245*t**1.25) if style=='y' else .05*np.sin(t*3); an=base+da; d=np.array([np.cos(an),0,np.sin(an)]); ac=np.array([-np.sin(an),0,np.cos(an)]); dep=o-.030-.045*(1-t)**1.6+.012*t**4; w={'y':.0135+.004*(1-t),'five':.030+.01*t,'multi':.009+.002*t,'steel':.035}[style]; th=.016+.012*(1-t)
            sec.append((d*r+np.array([0,dep-th,0]),ac,np.array([0,1.,0]),w,th))
        out[col].append(loft_bar(sec))
    hub=[(.066,o-.13),(.064,o-.066),(.052,o-.058),(.036,o-.056),(.034,o-.050),(.0,o-.049)]; out[col].append(lathe(hub[::-1],32,ang=30).flip()) if False else out[col].append(lathe(hub,32,ang=30))
    for i in range(5): a=i*2*np.pi/5+.3; out[col].append(lathe([(.0075,o-.075),(.0075,o-.052),(.0,o-.051)],8).move((.046*np.cos(a),0,.046*np.sin(a))))
    out['disc']=lathe([(.09,-o+.09),(rimR-.055,-o+.09),(rimR-.055,-o+.12),(.09,-o+.12),(.085,-o+.14),(.0,-o+.14)][::1],48,ang=20)
    return {k:(join(v) if isinstance(v,list) else v) for k,v in out.items()}
def caliper(rimR,W):
    o=W/2; r=rimR-.075; sec=[]
    for a in np.linspace(-.55,.55,9): an=np.pi+a; d=np.array([np.cos(an),0,np.sin(an)]); sec.append((d*r+[0,-o+.115,0],d,np.array([0,1.,0]),.040*(1-.25*abs(a)),.040))
    return loft_bar(sec)
def cabin(b,wheelpos=(.36,),seats=True):
    """dash, seats, trim. Driver on the left"""
    A=b.add; P=b.P; M=b.M
    # roof lining and pillars: the body again, a little further in
    c=M.uv[M.F].mean(1); p=P.pos(c[:,0],c[:,1]); m=np.isin(M.tag,(0,11,13,15))&(c[:,1]<3.45)&(p[:,0]<.72)&(p[:,0]>-1.25); A('leather',b.G(m,-.028).flip())
    # dash: a loft across the car
    prof=[(.80,.80),(.62,.885),(.44,.905),(.33,.890),(.27,.850),(.265,.800),(.30,.745),(.285,.69),(.33,.62),(.45,.52)]; n=len(prof); Y=np.linspace(-.83,.83,41); X=[]
    for y in Y:
        hood=np.exp(-((y-.36)/.19)**4)*.030; cen=np.exp(-(y/.16)**4)
        for i,(x,z) in enumerate(prof): X.append((x-.05*(y/.8)**2+(.02*cen if i>3 else 0)-(.035*hood/.03 if 1<i<5 else 0),y,z+(hood if 0<i<5 else 0)-.02*(abs(y)/.8)**3))
    F=[]; 
    for j in range(40):
        for i in range(n-1): a=j*n+i; F+=[(a,a+n,a+n+1),(a,a+n+1,a+1)]
    A('leather',flat(X,F,ang=50))
    A('carbon',box((.262,-.42,.775),(.02,.62,.035),.008)); A('chrome',box((.250,-.42,.753),(.01,.62,.004),.001))
    for y in(-.74,-.13,.13): A('gap',box((.262,y,.822),(.022,.12,.030),.008)); A('chrome',box((.252,y,.822),(.006,.112,.004),.001))
    # cluster and centre screen: quads with uv
    def quad(c,w,h,tilt,mat):
        u=np.array([0,-1.,0]); v=np.array([np.sin(tilt),0,np.cos(tilt)]); c=np.array(c); n2=np.cross(u,v); n2*=-1 if n2[0]>0 else 1; X=[c-u*w/2-v*h/2,c+u*w/2-v*h/2,c+u*w/2+v*h/2,c-u*w/2+v*h/2]; A(mat,Geo(X,[n2]*4,[(0,1,2),(0,2,3)],[(0,0),(1,0),(1,1),(0,1)]))
    A('black',box((.244,.36,.885),(.04,.325,.118),.012)); quad((.2225,.36,.886),.295,.098,.10,'cluster')
    A('black',box((.262,0,.905),(.018,.27,.155),.008)); quad((.2515,0,.905),.25,.138,.0,'nav')
    # centre tunnel
    A('leather',box((-.15,0,.44),(1.0,.25,.28),.05)); A('carbon',box((.02,0,.585),(.55,.17,.012),.004)); A('chrome',lathe([(.030,0),(.030,.012),(.026,.016),(0,.016)],24,ax=2).move((-.02,0,.592))); A('leather',box((-.40,0,.60),(.34,.18,.05),.02))
    for s in(1,-1):
        A('leather',box((-.25,.80*s,.66),(1.15,.06,.36),.03)); A('carbon',box((-.20,.768*s,.745),(.80,.014,.045),.006)); A('tan',box((-.30,.758*s,.60),(.62,.05,.05),.02)); A('chrome',box((.08,.752*s,.77),(.10,.012,.016),.004))
    A('dark',box((-.3,0,.22),(2.2,1.6,.06),.01)); A('leather',box((-1.02,0,.62),(.10,1.5,.75),.04))
    for y in(.37,-.37):
        A('tan',box((-.34,y,.36),(.50,.33,.15),.06)); 
        for s in(1,-1): A('leather',box((-.34,y+s*.205,.39),(.52,.10,.20),.045)); A('leather',box((-.70,y+s*.19,.69),(.17,.11,.52),.05).rot(1,0))
        A('tan',box((0,0,0),(.12,.33,.60),.055).rot(1,-.28).move((-.70,y,.66))); A('leather',box((0,0,0),(.10,.26,.20),.045).rot(1,-.2).move((-.82,y,1.01)))
    A('black',box((.205,0,1.098),(.034,.245,.070),.014))
def steering():
    a=np.linspace(0,2*np.pi,72,endpoint=False); R=.178; w=np.array([np.zeros(72),R*np.sin(a),R*np.cos(a)]).T; w[:,2]=np.maximum(w[:,2],-.150+.0*w[:,2]); rad=.0158+.0022*np.exp(-((np.abs(np.cos(a-np.pi/2))-.93)/.12)**2)
    L={'leather':[tube(w,rad,14,True)],'carbon':[],'chrome':[],'tan':[]}; L['leather'].append(box((.030,0,-.012),(.045,.150,.110),.02)); L['black']=[]
    for s in(1,-1): L['carbon'].append(loft_bar([((.020+.0*t,s*(.06+.108*t),.012+.008*t),np.array([0,0,1.]),np.array([1.,0,0]),.020-.004*t,.007) for t in np.linspace(0,1,6)])); L['black'].append(box((.045,s*.135,.055),(.006,.05,.085),.003)); L['chrome'].append(box((.006,s*.085,.014),(.006,.024,.010),.002))
    L['carbon'].append(loft_bar([((.02,0,-.05-.1*t),np.array([0,1.,0]),np.array([1.,0,0]),.018+.012*t,.007) for t in np.linspace(0,1,6)])); L['tan'].append(tube(np.array([[0,.014*k,R] for k in(-1,0,1)]),.0172,14)); L['chrome'].append(lathe([(0,.0),(.020,.0),(.022,.004)],28,ax=0).move((.003,0,-.008)).flip())
    return {k:join(v) for k,v in L.items() if v}
def gt(hero=True,variant=0):
    c=dict(GT); 
    if variant==1:   # the wedge: lower nose, cab forward, higher tail
        T=[]
        for x,b,pts in GT['T']:
            f=ss(.9,2.2,x); r=ss(-.8,-2.1,x); T.append((x+.16*ss(1.0,.3,x)*ss(-1.6,-.6,x),b,[(y*(1+.02*r),z-(.055*f if z>.35 else 0)-.03*ss(1.1,1.22,z)+.035*r*(z>.6)) for y,z in pts]))
        c['T']=T
    dx=.16 if variant==1 else 0
    def disp(p,u,v):
        x,y,z=p[...,0],p[...,1],p[...,2]; side=ss(3.6,4.6,v)*ss(8.6,7.8,v); r=np.minimum(np.hypot(x-c['FA'],z-c['WZ']),np.hypot(x-c['RA'],z-c['WZ'])); d=side*.014*np.exp(-((r-c['AR'])/.045)**2)*ss(.1,.25,z)
        door=ss(1.0,.55,x)*ss(-1.05,-.45,x)*side; d=d-door*(.018 if variant==0 else .03)*np.exp(-((z-(.44-.05*x))/.085)**2)
        if variant==0: d=d+.011*np.exp(-((y-.33-.05*(1.6-x))/.045)**2)*ss(2.1,1.7,x)*ss(.72,.95,x)*(v<3)
        else: d=d-.016*np.exp(-((y-.0)/.20)**4)*ss(2.0,1.6,x)*ss(.75,1.0,x)*(v<3)
        return d
    b=Body(c,disp,240 if hero else 130,118 if hero else 70); b.wheels(); R=b.region; L=b.line
    wind=lambda p,uv:np.maximum(np.maximum(p[:,0]-(.80+dx-.20*(p[:,1]/.7)**2),(-.02+dx-.05*(p[:,1]/.5)**2)-p[:,0]),(uv[:,1]-1.93)*.25)
    sp=[(.44,.925),(.22,1.035),(-.10,1.125),(-.45,1.148),(-.80,1.118),(-1.08,1.040),(-1.19,.995),(-1.10,.980),(-.8,.962),(-.45,.943),(0,.928),(.30,.918)]
    if variant: sp=[(x+dx,z-.03*ss(1.0,1.12,z)) for x,z in sp[:5]]+[(-.86,1.00),(-.78,.965)]+[(x+dx,z) for x,z in sp[9:]]
    sg=xz(sp,both(vin(1.9,3.6)),10)
    rear=lambda p,uv:np.maximum(np.maximum(p[:,0]-(-.95+dx*.6+.10*(p[:,1]/.5)**2),(-1.66-.03*(p[:,1]/.5)**2)-p[:,0]),(uv[:,1]-(1.90-.25*ss(-1.0,-1.7,p[:,0])))*.25)
    for g,a,t,w in((wind,10,11,.022),(sg,12,13,.014),(rear,14,11,.02)): R(lambda p,uv:g(p,uv)+w,a); R(g,t)
    R(lambda p,uv:np.maximum(np.maximum((uv[:,1]-1.62)*.25,p[:,0]+.05-dx),-.93+dx*.6-p[:,0]),15)
    hl=[(2.03,.60),(1.90,.672),(1.72,.725),(1.58,.748),(1.60,.722),(1.74,.668),(1.90,.605),(2.00,.565)]
    if variant: hl=[(2.02,.555),(1.80,.655),(1.60,.715),(1.62,.695),(1.80,.625),(2.0,.53)]
    hlg=xz(hl,both(vin(2.6,5.3),xgt(1.3),lambda p,uv:.5-p[:,1])); R(hlg,20)
    tlz=(lambda y:.838-.022*ss(.5,.9,y)) if not variant else (lambda y:.845+.035*ss(.25,.8,y)); hh=lambda y:.021+.012*ss(.45,.85,y)
    def tail(p,uv): y,z=p[:,1],p[:,2]; h=hh(y)*np.clip((-1.86-p[:,0])/.16,.05,1); return np.maximum.reduce([np.abs(z-tlz(y))-h,p[:,0]+1.88,(4-uv[:,0]*1.+14-2)*.05 if False else p[:,0]*0-9, (.0-y-1)*1.,np.where(uv[:,0]<15.8,.2,-9.)])
    R(tail,21)
    fr=lambda a:both(xgt(a),lambda p,uv:(uv[:,0]-3.4)*.1)
    if not variant:
        R(yz([(-.60,.235),(0,.225),(.60,.235),(.64,.29),(.57,.350),(.48,.372),(0,.378),(-.48,.372),(-.57,.350),(-.64,.29)],fr(1.9)),30); R(yz([(.74,.235),(.84,.26),(.868,.38),(.84,.48),(.785,.42),(.73,.32)],fr(1.5)),30)
        R(yz([(-.48,.482),(0,.478),(.48,.482),(.56,.494),(.48,.506),(0,.510),(-.48,.506),(-.56,.494)],fr(1.9)),31)
    else:
        R(yz([(.16,.24),(.55,.235),(.80,.25),(.855,.36),(.80,.44),(.62,.40),(.36,.33),(.18,.29)],fr(1.5)),30)
    if not variant: R(xz([(-.66,.44),(-.80,.60),(-.90,.74),(-.95,.76),(-.955,.66),(-.90,.50),(-.80,.40),(-.70,.38)],vin(4.2,8)),32)
    else: R(xz([(-.30,.52),(-.60,.66),(-.84,.80),(-.93,.80),(-.95,.62),(-.90,.44),(-.70,.36),(-.45,.42)],vin(4.2,8)),32)
    back=lambda p,uv:(17.0-uv[:,0])*.1
    R(yz([(.845,.40),(.865,.46),(.88,.62),(.87,.70),(.852,.69),(.835,.58),(.822,.46)],both(back,xlt(-1.8))),33)
    R(yz([(-.27,.560),(.27,.560),(.245,.715),(-.245,.715)],back,0),34)
    R(lambda p,uv:np.maximum(p[:,2]-(.475+.030*ss(.30,.62,p[:,1])-.09*ss(.66,.9,p[:,1])),p[:,0]+1.84),35)
    R(lambda p,uv:np.maximum(np.maximum(p[:,0]-.95,-1.0-p[:,0]),p[:,2]-.205),36); R(lambda p,uv:np.maximum(1.5-p[:,0],p[:,2]-.20),36)
    if hero:
        if not variant: R(xy([(1.22,.40),(1.20,.56),(1.10,.585),(1.02,.56),(1.05,.41),(1.14,.385)],lambda p,uv:(uv[:,1]-3.2)*.1),37)
        for k in range(4): x0=-1.735-.045*k; R(lambda p,uv:np.maximum.reduce([np.abs(p[:,0]-x0-.03*(p[:,1]/.5)**2)-.011,p[:,1]-(.50-.01*k),(uv[:,1]-3)*.1]),37)
        sd=lambda lo=3.0,hi=8.3:vin(lo,hi)
        L(lambda p,uv:p[:,0]-(.66+.22*(p[:,2]-.5)**2-.05*(p[:,2]-.5)),sd()); L(lambda p,uv:p[:,0]-(-.60-.30*ss(.55,.95,p[:,2])-.10*(p[:,2]-.3)),sd(3.02))
        L(lambda p,uv:(uv[:,1]-2.62)*.12,lambda p,uv:np.maximum(.80-p[:,0],p[:,0]-(2.02-.25*(p[:,1]/.7)**2))); L(lambda p,uv:p[:,0]-(2.02-.25*(p[:,1]/.7)**2),lambda p,uv:(uv[:,1]-2.62)*.1)
        L(lambda p,uv:p[:,0]-(1.72-.10*(.8-p[:,2])),sd(4.9)); L(lambda p,uv:p[:,0]+1.82-.10*(.8-p[:,2]),sd(4.3,8))
        L(lambda p,uv:(uv[:,1]-2.35)*.12,both(xlt(-1.69),xgt(-2.05))); L(lambda p,uv:p[:,0]+2.05,lambda p,uv:(uv[:,1]-2.36)*.1)
    M=b.M; t=M.tag; G=b.G; A=b.add
    A('paint',G(t==0)); A('dark',G(t==2)); 
    for k,o in((10,-.002),(14,-.002),(12,-.004)): A('glass',G(t==k,o))
    for k in(11,13): A('black',G(t==k,-.001))
    A('roof',G(t==15,-.001)); A('gap',G(t==40,-.005)); A('carbon',G(t==35)); A('carbon',G(t==36))
    for tg,d,m in((30,.07,'grille'),(31,.02,'grille'),(32,.07,'grille'),(33,.03,'grille'),(37,.025,'grille')):
        if (t==tg).any(): b.rec(tg,d,m)
    b.rec(34,.018,'black','paint'); b.rec(20,.055,'black'); A('clear',G(t==20,-.001)); b.rec(21,.030,'black'); A('tailglass',G(t==21,-.002))
    # light guides
    def strip(tag,g,off,mat):
        M.cut(g,M.tag==tag); c2=M.uv[M.F].mean(1); d=g(M.p.pos(c2[:,0],c2[:,1]),c2); A(mat,G((M.tag==tag)&(d<0),-off))
    strip(21,lambda p,uv:np.abs(p[:,2]-tlz(p[:,1]))-.0070*np.clip((-1.88-p[:,0])/.1,.3,1),.010,'tail')
    top=(lambda p,uv:np.maximum(hlg(p,uv)+.007,-(hlg(p,uv)+.019)))
    strip(20,lambda p,uv:np.maximum(top(p,uv),(.0 if variant else 0)+(p[:,2]-(.648+.27*(1.86-p[:,0])))),.018,'drl')
    for k in range(3): x=1.90-.10*k; y=.735+.035*k; z=.612+.037*k-(.05 if variant else 0); A('lamp',lathe([(0,.0),(.012,.004),(.018,.012),(.019,.02)],16,ax=0).flip().scale((-1,1,1)).flip().move((x,y,z))); A('chrome',box((x-.012,y,z),(.012,.046,.040),.005))
    b.wells()
    # aero and hardware
    Y=np.linspace(-.90,.90,49); sec=[((2.20-.36*(abs(y)/.9)**2.2-.06,y,.158),np.array([1.,0,0]),np.array([0,0,1.]),.11,.008) for y in Y]; A('full:carbon',loft_bar(sec,3))
    for s in(1,-1): A('full:carbon',loft_bar([((x,s*(.945+.012*np.sin((x+.0)*1.5)),.172),np.array([0,1.,0]),np.array([0,0,1.]),.030,.011) for x in np.linspace(-.93,.88,14)],3))
    for y in(.14,.28,.42,.56): A('carbon',box((-1.90,y,.355),(.24,.010,.10),.004))
    A('full:carbon',box((-1.84,0,.312),(.36,1.24,.014),.006))
    for y in(.31,.415): A('chrome',lathe([(.040,.0),(.046,-.004),(.047,-.012),(.047,-.12),(.040,-.12),(.040,-.004)],36,ax=0,ang=50).scale((-1,1,1)).flip().move((-2.20,y,.405)) if False else lathe([(.034,.10),(.040,.003),(.044,0),(.047,.005),(.047,.12)],36,ax=0,ang=60).flip().move((-2.165,y,.415))); A('dark',lathe([(.0,.0),(.040,.0)],24,ax=0).move((-2.11,y,.415))); A('dark',lathe([(.0,.0),(.040,.0)],24,ax=0).flip().move((-2.112,y,.415)))
    A('full:plate',Geo([(-2.200,.155,.592),(-2.200,-.155,.592),(-2.186,-.155,.686),(-2.186,.155,.686)],[(-1,0,.1)]*4,[(0,1,2),(0,2,3)],[(0,0),(1,0),(1,1),(0,1)]))
    A('full:reverse',box((-2.145,0,.415),(.02,.12,.018),.005))
    # mirrors
    mp=[]; 
    for t2 in np.linspace(0,1,9): mp.append(((.44+.10*np.sin(t2*np.pi)*0-.03*t2,.945+.145*t2,1.000+.004*t2),np.array([1.,0,0]),np.array([0,0,1.]),.070*np.sqrt(np.clip(1-(2*t2-1)**4,.03,1)),.048*np.sqrt(np.clip(1-(2*t2-1)**4,.03,1)))) 
    A('paint',loft_bar(mp,8)); A('black',loft_bar([((.47+.02*q,.84+.14*q,.90+.085*q),np.array([1.,0,0]),np.array([0,0,1.]),.032,.011) for q in np.linspace(0,1,5)])); A('mirror',box((.352,1.018,1.002),(.006,.105,.070),.002))
    if hero:
        for y0,y1 in((.52,-.10),(-.08,-.62)): A('full:black',tube(np.array([[.815-.26*(abs(y0+(y1-y0)*q)/.9)**2-.10*q,y0+(y1-y0)*q,.908+.028*q-.03*abs(y0+(y1-y0)*q)+.012] for q in np.linspace(0,1,12)]),.007,6))
        A('black',box((-.52,.938,.765),(.19,.012,.022),.005)); cabin(b)
    else: A('full:dark',box((-.35,0,.55),(1.6,1.5,.62),.1)); A('full:leather',box((-.72,.37,.9),(.14,.42,.45),.06)); A('full:leather',box((-.72,-.37,.9),(.14,.42,.45),.06)); A('full:leather',box((.55,0,.84),(.5,1.5,.12),.05))
    return finish(b)
CENTRED={'leather','tan','cluster','nav','chromei'}
def finish(b):
    o={}
    for k,l in b.parts.items():
        full=k.startswith('full:'); n=k.split(':')[-1]
        for g in l:
            if not len(g.X): continue
            # things already built on both sides of the centre line stay as they are
            if full or g.X[:,1].min()<-.01: o.setdefault(n,[]).append(g)
            elif g.X[:,1].max()<=.0: o.setdefault(n,[]).append(g)
            else: o.setdefault(n,[]).append(g); o[n].append(g.mir()) if not (n in('cluster',)) else None
    return {k:clean(weld(join(v))) for k,v in o.items()}
def clean(g):
    f=g.F; ok=(f[:,0]!=f[:,1])&(f[:,1]!=f[:,2])&(f[:,0]!=f[:,2]); g.F=f[ok]; g.N=np.nan_to_num(g.N); return g
def spoiler():
    sec=[((-2.06-.15*(abs(y)/.9)**2*-1,y,.985-.035*(abs(y)/.8)**2),np.array([1.,0,.08]),np.array([-.08,0,1.]),.085,.009) for y in np.linspace(-.76,.76,31)]
    return {'carbon':loft_bar(sec,5),'black':join([box((-2.05,s*.38,.94),(.05,.018,.10),.005) for s in(1,-1)])}

SEDAN=dict(FA=1.42,RA=-1.38,AR=.370,WZ=.33,roof=1.44,T=[
(2.36,.42,[(0,.48),(.30,.48),(.55,.48),(.70,.48),(.77,.48),(.79,.48),(.77,.48),(.68,.48),(.5,.48),(.3,.48),(0,.48)]),
(2.35,.40,[(0,.66),(.30,.66),(.56,.66),(.72,.655),(.81,.64),(.85,.55),(.85,.42),(.81,.28),(.70,.22),(.4,.21),(0,.21)]),
(2.27,.36,[(0,.755),(.32,.755),(.58,.755),(.75,.75),(.85,.735),(.895,.62),(.90,.42),(.88,.24),(.80,.18),(.45,.17),(0,.17)]),
(2.05,.25,[(0,.83),(.34,.828),(.60,.825),(.755,.82),(.86,.80),(.915,.67),(.92,.44),(.91,.24),(.84,.16),(.5,.15),(0,.15)]),
(1.75,.10,[(0,.89),(.35,.888),(.61,.885),(.765,.88),(.865,.85),(.925,.71),(.93,.47),(.92,.25),(.86,.16),(.5,.15),(0,.15)]),
(1.42,.03,[(0,.935),(.36,.932),(.62,.925),(.775,.915),(.868,.88),(.93,.74),(.935,.49),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(1.10,.0,[(0,.975),(.37,.97),(.64,.958),(.785,.94),(.87,.90),(.925,.76),(.925,.49),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(.92,.0,[(0,1.01),(.38,1.00),(.66,.975),(.79,.95),(.87,.905),(.92,.76),(.918,.48),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(.62,.03,[(0,1.16),(.38,1.15),(.665,1.08),(.795,.965),(.87,.915),(.92,.76),(.915,.48),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(.28,.03,[(0,1.32),(.37,1.31),(.635,1.24),(.80,.98),(.87,.925),(.92,.765),(.915,.48),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(-.05,.02,[(0,1.42),(.36,1.41),(.60,1.345),(.805,.99),(.875,.935),(.92,.77),(.915,.48),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(-.45,.0,[(0,1.455),(.35,1.445),(.59,1.38),(.805,1.00),(.875,.945),(.922,.775),(.915,.48),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(-.90,.0,[(0,1.435),(.35,1.425),(.59,1.355),(.80,1.01),(.875,.955),(.925,.785),(.918,.49),(.92,.26),(.86,.16),(.5,.15),(0,.15)]),
(-1.25,.0,[(0,1.36),(.34,1.35),(.58,1.275),(.79,1.025),(.875,.965),(.93,.795),(.93,.50),(.92,.27),(.86,.17),(.5,.16),(0,.16)]),
(-1.58,.0,[(0,1.22),(.34,1.21),(.585,1.155),(.78,1.035),(.87,.97),(.93,.80),(.932,.52),(.915,.30),(.85,.20),(.5,.19),(0,.19)]),
(-1.88,-.03,[(0,1.105),(.34,1.10),(.60,1.075),(.765,1.035),(.855,.97),(.915,.81),(.92,.55),(.90,.34),(.83,.24),(.5,.23),(0,.23)]),
(-2.15,-.10,[(0,1.085),(.34,1.08),(.60,1.06),(.75,1.02),(.83,.955),(.88,.82),(.885,.58),(.87,.38),(.79,.28),(.5,.27),(0,.27)]),
(-2.33,-.18,[(0,1.065),(.33,1.06),(.58,1.04),(.71,1.00),(.78,.935),(.82,.82),(.83,.62),(.81,.44),(.73,.34),(.45,.32),(0,.32)]),
(-2.37,-.20,[(0,.92),(.33,.92),(.56,.91),(.68,.89),(.745,.86),(.78,.79),(.785,.65),(.76,.52),(.68,.45),(.42,.43),(0,.43)]),
(-2.37,-.20,[(0,.70),(.33,.70),(.55,.70),(.66,.70),(.72,.70),(.735,.70),(.72,.70),(.66,.70),(.53,.70),(.33,.70),(0,.70)])])
def suv_table():
    T=[]; 
    for x,b,pts in SEDAN['T']:
        k=ss(.95,.2,x); rr=ss(-1.0,-1.9,x); o=[]
        for i,(y,z) in enumerate(pts):
            z2=z*1.13+.03
            if i<3: z2+=rr*ss(-2.36,-2.25,x)*[.50,.50,.47][i]*(1 if x>-2.2 else .72)+(.02*k)
            if i==3: z2+=rr*ss(-2.36,-2.25,x)*.10
            o.append((y*1.03+(.02*rr if i==2 else 0),z2))
        T.append((x*.985,b,o))
    return dict(FA=1.40,RA=-1.36,AR=.405,WZ=.37,roof=1.68,T=T)
def street(kind):
    c=SEDAN if kind=='sedan' else suv_table(); suv=kind=='suv'; W=c['WZ']
    def disp(p,u,v):
        x,y,z=p[...,0],p[...,1],p[...,2]; side=ss(3.6,4.6,v)*ss(8.6,7.8,v); r=np.minimum(np.hypot(x-c['FA'],z-W),np.hypot(x-c['RA'],z-W)); d=side*.013*np.exp(-((r-c['AR'])/.045)**2)*ss(.1,.25,z); zz=.80 if not suv else .93
        return d+side*.008*np.exp(-((z-zz)/.035)**2)*ss(1.9,1.2,x)*ss(-2.1,-1.6,x)-side*.012*np.exp(-((z-.42-.1*suv)/.08)**2)*ss(1.0,.7,x)*ss(-1,-.7,x)
    b=Body(c,disp,110,64); b.wheels(); R=b.region; L=b.line; M=b.M; A=b.add
    wind=lambda p,uv:np.maximum(np.maximum(p[:,0]-(.90-.18*(p[:,1]/.7)**2),(.02-.05*(p[:,1]/.5)**2)-p[:,0]),(uv[:,1]-1.92)*.25)
    if not suv: sp=[(.60,1.02),(.25,1.19),(-.05,1.32),(-.45,1.36),(-.9,1.335),(-1.25,1.25),(-1.52,1.09),(-1.48,1.055),(-.9,1.035),(-.3,1.015),(.3,1.0)]; rw=lambda p,uv:np.maximum(np.maximum(p[:,0]+1.16-.08*(p[:,1]/.5)**2,-1.80-p[:,0]),(uv[:,1]-1.85)*.25)
    else: sp=[(.58,1.17),(.25,1.37),(-.05,1.52),(-.45,1.57),(-1.2,1.55),(-1.75,1.49),(-1.98,1.38),(-1.95,1.27),(-1.5,1.22),(-.6,1.18),(.3,1.15)]; rw=lambda p,uv:np.maximum.reduce([p[:,0]+2.10,1.24-p[:,2],p[:,2]-1.50,p[:,1]-.60])
    sg=xz(sp,vin(1.9,3.75),8)
    for g,a,t2,w in((wind,10,11,.022),(sg,12,13,.016),(rw,14,11,.02)): R(lambda p,uv:g(p,uv)+w,a); R(g,t2)
    for x0 in((-.42,) if not suv else (-.42,-1.28)): M.cut(lambda p,uv:np.abs(p[:,0]-x0)-.035,M.tag==12); q=M.uv[M.F].mean(1); pp=M.p.pos(q[:,0],q[:,1]); M.tag[(M.tag==12)&(np.abs(pp[:,0]-x0)<.035)]=13
    dz=.13*1 if suv else 0; k=1.13 if suv else 1; h=lambda z:z*k+(.03 if suv else 0)
    R(xz([(2.28,h(.64)),(2.05,h(.755)),(1.80,h(.815)),(1.78,h(.77)),(2.0,h(.66)),(2.2,h(.58))],both(vin(2.7,6),lambda p,uv:.48-p[:,1]),6),20)
    R(yz([(-.46,h(.60)),(.46,h(.60)),(.40,h(.70)),(-.40,h(.70))] if not suv else [(-.48,h(.48)),(.48,h(.48)),(.46,h(.70)),(-.46,h(.70))],both(xgt(1.9)),0),30); R(yz([(-.62,h(.27)),(.62,h(.27)),(.55,h(.40)),(-.55,h(.40))],xgt(1.8),0),30)
    zl=(.90,.99) if not suv else (.98,1.20); yl=.42 if not suv else .56
    R(lambda p,uv:np.maximum.reduce([zl[0]-p[:,2],p[:,2]-zl[1],yl-p[:,1],p[:,0]+1.95]),21)
    R(yz([(-.27,h(.74)),(.27,h(.74)),(.25,h(.87)),(-.25,h(.87))],xlt(-1.9),0),34); R(lambda p,uv:np.maximum(p[:,2]-h(.40),p[:,0]+1.9),35)
    if suv: R(lambda p,uv:np.maximum(b.arch(p)-c['AR']-.05,(4.1-uv[:,1])*.1),35); R(lambda p,uv:np.maximum(np.maximum(p[:,0]-1.1,-1.1-p[:,0]),p[:,2]-.34),35)
    else: R(lambda p,uv:np.maximum(np.maximum(p[:,0]-1.1,-1.1-p[:,0]),p[:,2]-.22),35)
    sd=vin(3.3,8.3); L(lambda p,uv:p[:,0]-.74-.05*(p[:,2]-.5),sd,.004); L(lambda p,uv:p[:,0]+.40,sd,.004); L(lambda p,uv:p[:,0]+1.16+.3*ss(.5,1.0,p[:,2]),vin(3.3,7),.004); L(lambda p,uv:(uv[:,1]-2.9)*.12,lambda p,uv:np.maximum(.95-p[:,0],p[:,0]-2.1),.004)
    t=M.tag; G=b.G; A('paint',G(t==0)); A('dark',G(t==2)); A('black',G(t==35)); A('gap',G(t==40,-.005))
    for q in(10,12,14): A('glass',G(t==q,-.004))
    A('black',G(t==11)); A('black',G(t==13)); b.rec(30,.03,'grille'); b.rec(34,.015,'black','paint'); b.rec(20,.03,'chrome'); A('clear',G(t==20)); A('tail',G(t==21,-.012)); A('tailglass',G(t==21)); b.wells()
    for q in range(2): A('lamp',box((1.98-.14*q,.60+.09*q,h(.675+.055*q)),(.05,.07,.05),.015))
    z0=h(.77); z1=h(.85); A('full:plate',Geo([(-2.362,.155,z0),(-2.362,-.155,z0),(-2.366,-.155,z1),(-2.366,.155,z1)],[(-1,0,.1)]*4,[(0,1,2),(0,2,3)],[(0,0),(1,0),(1,1),(0,1)]))
    zm=1.08 if not suv else 1.24; A('paint',box((.52,1.00,zm),(.10,.17,.12),.045)); A('mirror',box((.466,1.0,zm),(.006,.13,.085),.002)); A('black',box((.56,.90,zm-.06),(.08,.12,.03),.01)); 
    for q in((.20,-.66) if not suv else (.20,-.72)): A('black',box((q,.935 if not suv else .96,.87 if not suv else 1.02),(.18,.03,.025),.01))
    A('full:dark',box((-.4,0,.62*k),(2.2,1.55,.7),.1))
    for y in(.38,-.38):
        for x in(-.55,-1.25): A('full:leather',box((x,y,1.02*k),(.14,.44,.55),.06)); A('full:leather',box((x-.03,y,1.22 if not suv else 1.36),(.09,.24,.16),.04))
    return finish(b)
def truck(kind):
    o={}; A=lambda n,g:o.setdefault(n,[]).append(g); S=(1,-1)
    if kind=='box':
        A('paint',box((2.35,0,1.45),(1.75,2.05,1.75),.16)); A('glass',box((2.95,0,1.82),(.60,1.84,.62),.10).move((.005,0,0))); A('glass',box((2.45,0,1.84),(.8,2.07,.52),.06)); A('black',box((3.2,0,.72),(.22,2.1,.42),.06)); A('grille',box((3.232,0,1.18),(.03,1.2,.30),.01))
        for s in S: A('lamp',box((3.235,s*.82,1.16),(.03,.30,.18),.02)); A('black',box((2.95,s*1.22,1.8),(.10,.20,.38),.04))
        A('white',box((-.85,0,2.10),(4.75,2.35,2.45),.03)); A('chrome',box((-3.235,0,2.10),(.01,2.16,2.24),.0)); A('white',box((-3.245,0,2.06),(.01,2.04,2.10),.0))
        for z in(1.35,1.85,2.35,2.85): A('dark',box((-3.252,0,z),(.006,2.04,.018)))
        A('dark',box((-.4,0,.74),(5.6,.9,.22),.02)); A('black',box((-3.2,0,.52),(.10,2.2,.14),.03)); L=-3.20; zz=.78; wh=[(2.25,.95,1),(-1.95,.92,1)]
        for s in S: A('dark',box((-.2,s*1.02,.72),(2.2,.06,.35),.02))
    else:  # articulated lorry trailer and tractor
        A('paint',box((5.9,0,1.75),(2.5,2.35,2.1),.20)); A('paint',box((5.0,0,3.0),(1.6,2.2,.9),.25)); A('paint',box((7.5,0,1.35),(1.5,1.5,1.1),.22)); A('glass',box((7.08,0,2.28),(.25,2.1,.72),.08)); A('glass',box((6.55,0,2.26),(.85,2.37,.62),.05)); A('chrome',box((8.26,0,1.3),(.03,1.1,.95),.05)); A('chrome',box((8.25,0,.6),(.30,2.35,.38),.08))
        for s in S: A('lamp',box((8.0,s*.95,1.12),(.25,.28,.22),.05)); A('paint',box((7.3,s*.98,.98),(1.25,.42,.45),.18)); A('chrome',lathe([(.075,0),(.075,2.4)],16,ax=2).move((4.55,s*1.12,1.2))); A('chrome',lathe([(0,-.7),(.30,-.7),(.30,.7),(0,.7)],24,ax=0).move((4.9,s*.98,.75)))
        A('white',box((-2.2,0,2.55),(13.6,2.55,2.85),.03)); A('dark',box((0,0,.95),(11,.9,.25),.02)); A('black',box((-8.95,0,.60),(.08,2.3,.12),.02)); L=-9.01; zz=1.05
        for s in S: A('white',box((-1.5,s*1.24,.72),(6.5,.03,.75),.01))
        for x in np.arange(-8.5,4.5,.62): A('dark',box((x,0,2.55),(.012,2.556,2.7)))
        wh=[(7.25,.98,1),(4.35,.92,1),(3.15,.92,1),(-6.6,.92,1),(-7.8,.92,1)]
    for s in S: A('tail',box((L-.03,s*.98,zz),(.03,.26,.12),.015)); A('tail',box((L-.03 if kind!='box' else -3.24,s*.9,3.95 if kind!='box' else 3.26),(.03,.10,.05),.01))
    A('plate',Geo([(L-.06,.155,.62),(L-.06,-.155,.62),(L-.06,-.155,.78),(L-.06,.155,.78)],[(-1,0,0)]*4,[(0,1,2),(0,2,3)],[(0,0),(1,0),(1,1),(0,1)]))
    return {k:clean(weld(join(v))) for k,v in o.items()},wh
