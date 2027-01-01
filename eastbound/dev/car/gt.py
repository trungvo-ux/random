import numpy as np, sys
from surf import *
# rows: (x at centre, sweep back at the side, [11 (y,z)])  nose -> tail.  cols: top centre, .3, hood/roof edge, valley/belt, shoulder, upper side, mid side, lower, sill, under, belly
T=[
(2.285,.46,[(0,.43),(.30,.43),(.55,.43),(.72,.43),(.80,.43),(.82,.42),(.80,.41),(.70,.41),(.5,.41),(.3,.41),(0,.41)]),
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
(-.80,-.02,[(0,1.225),(.32,1.215),(.545,1.145),(.785,.928),(.925,.905),(.972,.755),(.962,.46),(.972,.25),(.90,.13),(.5,.12),(0,.12)]),
(-1.10,-.03,[(0,1.172),(.31,1.162),(.53,1.09),(.765,.95),(.95,.93),(1.0,.775),(.995,.48),(.985,.25),(.90,.13),(.5,.12),(0,.12)]),
(-1.40,-.03,[(0,1.095),(.31,1.085),(.53,1.022),(.74,.958),(.945,.94),(1.01,.785),(1.015,.49),(.995,.26),(.90,.14),(.5,.13),(0,.13)]),
(-1.70,-.05,[(0,1.02),(.32,1.012),(.545,.97),(.745,.942),(.925,.928),(.995,.785),(.998,.50),(.975,.28),(.88,.18),(.5,.16),(0,.16)]),
(-1.96,-.10,[(0,.975),(.34,.970),(.58,.95),(.76,.932),(.895,.912),(.965,.78),(.968,.52),(.945,.32),(.85,.23),(.5,.2),(0,.2)]),
(-2.16,-.17,[(0,.972),(.35,.970),(.60,.958),(.77,.938),(.875,.905),(.935,.79),(.94,.55),(.915,.36),(.82,.27),(.5,.24),(0,.24)]),
(-2.275,-.22,[(0,.955),(.35,.953),(.60,.943),(.76,.925),(.85,.885),(.90,.78),(.905,.58),(.875,.40),(.78,.32),(.48,.29),(0,.29)]),
(-2.265,-.25,[(0,.84),(.35,.84),(.58,.835),(.73,.825),(.80,.80),(.83,.74),(.83,.62),(.79,.50),(.68,.44),(.42,.41),(0,.41)]),
(-2.27,-.26,[(0,.64),(.33,.64),(.55,.64),(.68,.64),(.74,.64),(.755,.635),(.74,.63),(.68,.63),(.55,.63),(.33,.63),(0,.63)]),
]
FA,RA=1.30,-1.38; RW=.345; AR=.392; WZ=.345
net=[[(x-np.sign(b)*abs(b)*min(1,(y/.9))**2.2 if b else x,y,z) for y,z in pts] for x,b,pts in T]
def arch(p): return np.minimum(np.hypot(p[...,0]-FA,p[...,2]-WZ),np.hypot(p[...,0]-RA,p[...,2]-WZ-.005))
def ss(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def disp(p,u,v):
    x,y,z=p[...,0],p[...,1],p[...,2]; side=ss(3.6,4.6,v)*ss(8.6,7.8,v); r=arch(p); d=side*.013*np.exp(-((r-AR)/.045)**2)*ss(.1,.25,z)
    door=ss(1.0,.55,x)*ss(-1.05,-.45,x)*side; d=d-door*.016*np.exp(-((z-(.44-.05*x))/.085)**2)          # scallop in the door
    d=d+.010*np.exp(-((y-.33-.05*(1.6-x))/.045)**2)*ss(2.1,1.7,x)*ss(.72,.95,x)*(v<3)                    # hood blades
    d=d+.018*ss(-1.98,-2.17,x)*ss(.86,.93,z)*ss(.86,.6,y)*(v<4.2)                                        # lip on the tail
    return d
P=Patch(net,disp); M=Mesh(P,240,118); R=P.R-1
parts={}
def add(n,g): parts.setdefault(n,[]).append(g)
alive=lambda: M.tag==0
def region(g,tag):
    m=M.cut(g)&(M.tag==0); M.tag[m]=tag; return m
X=lambda X,uv:X
# --- wheel openings
M.cut(lambda p,uv:np.where((uv[:,1]>4)&(uv[:,1]<9.4),arch(p)-AR,1.)); region(lambda p,uv:np.where((uv[:,1]>3.9),arch(p)-AR,1.),1)
# underside
region(lambda p,uv:8.35-uv[:,1],2)
# --- glass, in uv
def rr(u0,u1,v0,v1,r,sk=0): 
    def f(p,uv):
        a=uv[:,0]; b=uv[:,1]; cu,cv=(u0+u1)/2,(v0+v1)/2; qx=np.abs(a-cu)-(u1-u0)/2+r; qy=np.abs(b-cv)-(v1-v0)/2+r; return np.minimum(np.maximum(qx,qy),0)+np.hypot(np.maximum(qx,0),np.maximum(qy,0))-r
    return f
def poly(which,pts,r=0,cond=None):
    a,b={'xz':(0,2),'yz':(1,2),'xy':(0,1)}[which]
    def f(p,uv):
        d=poly_sd(p[:,a],p[:,b],pts,r)
        return d if cond is None else np.where(cond(p,uv),d,1.)
    return f
wind=lambda p,uv:np.maximum(np.maximum(np.maximum(p[:,0]-(.80-.20*(p[:,1]/.7)**2),(-.02-.05*(p[:,1]/.5)**2)-p[:,0]),uv[:,1]-1.93),-1)
side_pts=smooth_closed([(.44,.925),(.22,1.035),(-.10,1.125),(-.45,1.148),(-.80,1.118),(-1.08,1.048),(-1.19,1.002),(-1.10,.985),(-.8,.965),(-.45,.945),(0,.928),(.30,.918)],10)
sideg=poly('xz',side_pts,0,lambda p,uv:(uv[:,1]>1.9)&(uv[:,1]<3.6)&(p[:,0]>-1.3)&(p[:,0]<.7))
rear=lambda p,uv:np.maximum(np.maximum(p[:,0]-(-.95+.10*(p[:,1]/.5)**2),(-1.72-.03*(p[:,1]/.5)**2)-p[:,0]),uv[:,1]-(1.90-.25*ss(-1.0,-1.7,p[:,0])))
def glass(g,tg,tb,w):
    region(lambda p,uv:g(p,uv)+w,tg); region(lambda p,uv:g(p,uv),tb)
glass(wind,10,11,.022); 
M.cut(sideg); glass(sideg,12,13,.014); glass(rear,14,11,.02)
# roof: black panel between screens
region(lambda p,uv:np.maximum(np.maximum(uv[:,1]-1.62,p[:,0]+.05),-.93-p[:,0]),15)
# --- lights
hl=smooth_closed([(2.03,.60),(1.90,.672),(1.72,.725),(1.58,.748),(1.60,.722),(1.74,.668),(1.90,.605),(2.00,.565)],8)
hlg=poly('xz',hl,0,lambda p,uv:(uv[:,1]>2.6)&(uv[:,1]<5.3)&(p[:,0]>1.3)&(p[:,1]>.5))
region(hlg,20)
back=lambda p,uv:(uv[:,0]>17.4)
tlz=lambda y:.832+.0*y-.02*ss(.5,.9,y)
def tail(p,uv): y,z=p[:,1],p[:,2]; h=.021+.012*ss(.45,.85,y); return np.where(uv[:,0]>17.2,np.maximum(np.abs(z-tlz(y))-h,-9),np.where((uv[:,0]>16.2)&(p[:,0]<-1.9),np.maximum(np.abs(z-tlz(y))-h*np.clip((-1.90-p[:,0])/.14,.01,1),-9),1.))
region(tail,21)
# --- openings
front=lambda p,uv:(uv[:,0]<3.2)
region(poly('yz',smooth_closed([(-.66,.225),(0,.215),(.66,.225),(.60,.335),(.50,.365),(0,.372),(-.50,.365),(-.60,.335)],8),0,lambda p,uv:front(p,uv)&(p[:,0]>1.95)),30)
region(poly('yz',smooth_closed([(.74,.235),(.86,.26),(.875,.40),(.84,.49),(.785,.43),(.74,.33)],8),0,lambda p,uv:front(p,uv)&(p[:,0]>1.5)),30)
region(poly('yz',smooth_closed([(-.48,.478),(0,.474),(.48,.478),(.56,.492),(.48,.506),(0,.510),(-.48,.506),(-.56,.492)],8),0,lambda p,uv:front(p,uv)&(p[:,0]>1.95)),31)
region(poly('xz',smooth_closed([(-.66,.44),(-.80,.60),(-.90,.74),(-.95,.76),(-.955,.66),(-.90,.50),(-.80,.40),(-.70,.38)],8),0,lambda p,uv:(uv[:,1]>4.2)&(uv[:,1]<8)),32)
region(poly('yz',smooth_closed([(.865,.34),(.90,.40),(.925,.62),(.915,.70),(.895,.69),(.87,.55),(.845,.40)],8),0,lambda p,uv:(uv[:,0]>17.0)&(p[:,0]<-1.95)),33)
# plate recess, black lower valance
region(poly('yz',[(-.27,.555),(.27,.555),(.245,.705),(-.245,.705)],.012,back),34)
val=lambda p,uv:np.where(p[:,0]<-1.9,p[:,2]-(.43+.05*ss(.35,.55,p[:,1])-.10*ss(.72,.9,p[:,1])),1.)
region(val,35)
region(lambda p,uv:np.where((p[:,0]>-1.0)&(p[:,0]<.95),p[:,2]-(.205),1.),36)   # black sill
region(lambda p,uv:np.where(p[:,0]>1.5,p[:,2]-.185,1.),36)
# --- hood vents
region(poly('xy',smooth_closed([(1.22,.40),(1.20,.56),(1.10,.585),(1.02,.56),(1.05,.41),(1.14,.385)],6),0,lambda p,uv:uv[:,1]<3.2),37)
# --- engine louvres behind the rear glass
for k in range(4):
    x0=-1.80-.052*k; region(lambda p,uv:np.maximum(np.abs(p[:,0]-x0-.03*(p[:,1]/.5)**2)-.013,p[:,1]-(.50-.01*k)+np.where(uv[:,1]<3,0,9)),37)
# --- panel gaps
def line(f,w=.0026,tag=40):
    region(lambda p,uv:np.abs(f(p,uv))-w,tag)
def bounded(f,c): return lambda p,uv:np.where(c(p,uv),f(p,uv),1.)
S=lambda p,uv:(uv[:,1]>3.0)&(uv[:,1]<8.3)
line(bounded(lambda p,uv:p[:,0]-(.66+.22*(p[:,2]-.5)**2-.05*(p[:,2]-.5)),S))
line(bounded(lambda p,uv:p[:,0]-(-.60-.55*ss(.55,.95,p[:,2])*.55-.10*(p[:,2]-.3)),lambda p,uv:S(p,uv)&(p[:,0]>-1.3)))
line(bounded(lambda p,uv:uv[:,1]-2.62,lambda p,uv:(p[:,0]>.80)&(p[:,0]<2.02)))      # bonnet
line(bounded(lambda p,uv:p[:,0]-(2.02-.25*(p[:,1]/.7)**2),lambda p,uv:uv[:,1]<2.63))
line(bounded(lambda p,uv:p[:,0]-(1.72-.10*(.8-p[:,2])),lambda p,uv:(uv[:,1]>4.55)&(uv[:,1]<8.3)))   # front bumper
line(bounded(lambda p,uv:p[:,0]+1.90-.10*(.8-p[:,2]),lambda p,uv:(uv[:,1]>4.2)&(uv[:,1]<8)))
line(bounded(lambda p,uv:uv[:,1]-2.35,lambda p,uv:(p[:,0]<-1.74)&(p[:,0]>-2.13)))
# fuel cap
# --- collect
t=M.tag; G=M.patch_geo
add('paint',G(t==0)); add('dark',G(t==2)); add('glass',G(t==10,-.002)); add('glass',G(t==14,-.002)); add('glass',G(t==12,-.004)); add('black',G(t==11,-.001)); add('black',G(t==13,-.001)); add('glass.roof',G(t==15,-.001)); add('gap',G(t==40,-.006))
add('carbon',G(t==35)); add('carbon',G(t==36))
inward=lambda d:(lambda a,n:a-n*d)
def rec(tag,d,matin,matw='black',axis=None):
    m=t==tag
    if not m.any(): print('empty',tag); return
    f=inward(d) if axis is None else (lambda a,n:a+np.asarray(axis)); add(matw,M.walls(m,f)); g=G(m); g.X=f(g.X,g.N); add(matin,g)
rec(30,.07,'grille'); rec(31,.02,'grille'); rec(32,.07,'grille'); rec(33,.03,'grille'); rec(34,.018,'black','paint'); rec(37,.025,'grille')
rec(20,.055,'black'); add('clear',G(t==20,-.001)); rec(21,.030,'black'); add('tailglass',G(t==21,-.002))
# light guides: strips that follow the opening
def strip(tag,g,lo,hi,off,mat):
    c=M.uv[M.F].mean(1); p=P.pos(c[:,0],c[:,1]); d=g(p,c); add(mat,G((t==tag)&(d>lo)&(d<hi),-off))
def curve_on(pts_uv): pass
zc=lambda p,uv:(p[:,2]-tlz(p[:,1]))
M.cut(lambda p,uv:np.abs(zc(p,uv))-.0065,t==21); t=M.tag
strip(21,lambda p,uv:np.abs(zc(p,uv)),-1,.0065,.012,'tail')
M.cut(lambda p,uv:hlg(p,uv)+.012,t==20); t=M.tag; M.cut(lambda p,uv:np.where(p[:,2]>.64+.30*(1.86-p[:,0]),1,-1)*1.,t==20); t=M.tag
c=M.uv[M.F].mean(1); pc=P.pos(c[:,0],c[:,1]); dl=hlg(pc,c); add('drl',G((t==20)&(dl>-.012)&(pc[:,2]<.655+.27*(1.86-pc[:,0])-.012),-.022))
# wheel lips: painted roll then dark liner
m=t==1; add('paint',M.walls(m,lambda a,n:np.stack([a[...,0],a[...,1]-.03,a[...,2]],-1)))
def liner(a,n): return np.stack([a[...,0],np.full_like(a[...,1],.60),a[...,2]],-1)
add('dark',M.walls(m,liner))
for ax in(FA,RA): th=np.linspace(-.35,np.pi+.35,40); pts=np.stack([ax+AR*np.cos(th),np.full(40,.605),WZ+AR*np.sin(th)],1); cc=np.array([[ax,.605,WZ]]); add('dark',flat(np.concatenate([cc,pts]),[(0,i+1,i+2) for i in range(39)]+[(0,i+2,i+1) for i in range(39)],ang=1))
