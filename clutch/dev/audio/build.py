# Builds assets/audio/*.mp3 and js/audio/manifest.js:  /opt/jungle/bl/bin/python dev/audio/build.py
# Each sheet is one mono mp3 that starts with a one-sample marker (cancels whatever delay a decoder leaves). The manifest row is
# [pool, start, length, gain]: clips are stored near full scale and `gain` brings them to the loudness target in TARGET (K-weighted, loudest 100 ms).
import json, subprocess, wave
from lib import *
ROOT=os.path.join(HERE:=os.path.dirname(os.path.abspath(__file__)),'..','..'); OUT=ROOT+'/assets/audio'; KEEP='/opt/jungle/work/audio/wav'; os.makedirs(KEEP,exist_ok=True); os.makedirs(OUT,exist_ok=True); [os.remove(f'{KEEP}/{f}') for f in os.listdir(KEEP)]
CLIPS={}; LOOPS={}; TARGET={}
def crush(x,drive): return np.tanh(pk(x)*drive)/np.tanh(drive)
CEN=dict(wren=1500,magpie=520,anvil=580,hornet=1150,swift=2300,marten=900,heron=1700,longcase=1350,bellows=410,wren_far=700,anvil_far=330,hornet_far=560,swift_far=900,marten_far=420,heron_far=760,longcase_far=300,bellows_far=280,tail_yard_r=520,tail_room_r=620,tail_yard_b=380,tail_room_b=480,
 crack=900,body=360,vest=420,hurt=260,kill=300,killhead=480,bodyfall=300,imp_stone=2100,imp_plaster=950,imp_wood=720,imp_metal=1700,imp_dirt=520,imp_cloth=420,knife_body=700,bounce_dirt=420,bounce_wood=800,bounce_metal=1100,
 step_dirt=820,step_stone=1200,step_wood=420,step_metal=1450,step_tile=2400,land_dirt=420,land_stone=560,land_wood=280,land_metal=700,land_tile=900,he=420,he_far=170,flash=1300,ignite=520,explode=260,deny=420) # spectral centroid each pool is bent to, Hz
def put(sheet,pool,x,t):
    TARGET[pool]=t
    if pool in CEN: x=fade(tilt(x,CEN[pool]),.0001,.01)
    for dr in (1.3,1.8,2.4,3.2,4.2): # hold the crest down so the clip can reach its loudness under full scale
        if t-kl(pk(x))<=-.8: break
        x=crush(x,dr)
    CLIPS.setdefault(sheet,[]).append((pool,pk(x)*.89))

# ================= GUNS
BF=np.array([90,180,360,720,1440,2900,5800,11000.])
def blast(d,db_,tau,rise=.0004): # muzzle gas: eight bands, each with its own level and decay, so it darkens as it dies like the real thing
    y=0; t=tt(d)
    for f,g,k in zip(BF,db_,tau): y=y+pk(bp(noise(d),f/1.42,f*1.42,1))*10**(g/20)*np.exp(-t/(k/1000))*(1-np.exp(-t/rise))
    return y
def thump(d,f1,f0,tf,ta,sat=1.6): f=f0+(f1-f0)*np.exp(-tt(d)/tf); return np.tanh(np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-tt(d)/ta)*sat)
def nwave(d,w,lpf=16000): # supersonic crack: fast up, straight down, fast up
    n=S(d); y=np.zeros(n); m=S(w); y[:m]=np.linspace(1,-1,m); y=y+hp(noise(d),3500)*np.exp(-tt(d)/(w*1.3))*.45; return lp(y,lpf,1)
SHOTS={k:slices(src(f'o/gunshot-{k}'),4,.34) for k in (1,2,3,4)}
M2=slices(src('o/reload-2'),4,.12,.05); M4=slices(src('o/reload-4'),4,.14,.05); LV=[onset(src('o/lever-1')),onset(src('o/lever-2'))]; UL=slices(src('o/unlock-1'),4,.12,.05); LA=onset(src('r/metalLatch')); MC=onset(src('r/metalClick'))
MET=[onset(src(f'i/impactMetal_light_00{i}')) for i in range(5)]; MEM=[onset(src(f'i/impactMetal_medium_00{i}')) for i in range(5)]; PLA=[onset(src(f'i/impactPlate_light_00{i}')) for i in range(5)]
def clack(f,d=.06,q=1,n=.8): # steel on steel, short
    return pk(modes(d,[(f,70*q,1),(f*1.51,95*q,.8),(f*2.33,130*q,.7),(f*3.42,180*q,.5),(f*5.1,260*q,.35)])+hp(noise(d),1800)*np.exp(-tt(d)/.0022)*n)
def tick(f=2600): return pk(clack(f,.035,2.2,1.2))
G={ # d, band dB, band decay ms, crack(gain,width), thump(gain,f1,f0,tf,ta), recorded(kit, rate, gain), drive, eq[(f,dB,q)], mech[(clip,gain,s)]
 'wren':    dict(d=.42,b=[-16,-8,-3,0,-1,-3,-8,-15],t=[26,24,22,20,16,12,8,5],crack=(.55,.00045),th=(.55,260,105,.012,.030),rec=(3,1.12,.9),dr=2.4,eq=[(1150,4,1.2),(300,-2,1)],mech=[(tick(3100),.10,.030),(tick(2300),.09,.062)]),
 'magpie':  dict(d=.36,b=[-14,-5,0,-3,-9,-15,-20,-30],t=[26,30,26,18,14,18,24,10],crack=(0,.0004),th=(.75,190,84,.016,.036),rec=(4,.8,.18),dr=1.3,eq=[(420,4,1.4),(2600,-5,.8)],mech=[(clack(1900,.05),.20,.026),(M2[1],.22,.060),(tick(3300),.11,.082)]),
 'anvil':   dict(d=.60,b=[-4,0,0,-3,-6,-9,-13,-20],t=[60,62,50,38,28,20,12,7],crack=(.8,.0008),th=(1.15,230,58,.022,.075),rec=(1,.74,.9),dr=3.0,eq=[(170,4,1),(620,3,1.2)],mech=[(clack(1250,.08),.09,.05),(clack(980,.08),.09,.10)]),
 'hornet':  dict(d=.32,b=[-14,-9,-2,1,-3,-9,-13,-20],t=[20,24,24,22,15,10,7,5],crack=(.35,.0005),th=(.6,240,125,.010,.026),rec=(2,.84,.6),dr=2.0,eq=[(820,7,2.2),(2400,-4,1)],mech=[(clack(1500,.05,.8),.26,.020),(MEM[1],.20,.044),(clack(1180,.05,.8),.18,.048)]),
 'swift':   dict(d=.26,b=[-20,-13,-6,-3,0,0,-4,-10],t=[14,15,14,13,12,9,7,5],crack=(.5,.00035),th=(.45,300,150,.008,.018),rec=(3,1.38,.7),dr=2.2,eq=[(2100,5,1.6),(420,-3,1)],mech=[(tick(3900),.15,.018),(tick(3100),.14,.040)]),
 'marten':  dict(d=.52,b=[-6,0,2,0,-4,-7,-11,-17],t=[42,46,40,30,22,16,10,6],crack=(.85,.0007),th=(1.0,215,78,.018,.050),rec=(1,.92,1.0),dr=2.8,eq=[(270,4,1.1),(900,4,1.6),(2000,-2,1)],mech=[(clack(1350,.07,.8),.13,.030),(M4[0],.12,.066),(clack(1050,.07,.8),.11,.072)]),
 'heron':   dict(d=.46,b=[-12,-7,-3,0,2,1,-3,-8],t=[30,30,28,25,22,16,11,7],crack=(1.1,.0005),th=(.75,270,98,.014,.034),rec=(2,1.08,1.0),dr=2.6,eq=[(1700,5,1.3),(3400,3,1.4),(300,-3,1)],mech=[(tick(2900),.12,.024),(PLA[1],.10,.050),(tick(2200),.11,.056)]),
 'longcase':dict(d=.95,b=[0,2,1,0,-1,-2,-5,-10],t=[110,100,82,60,42,28,17,10],crack=(2.2,.0010),th=(1.0,190,48,.026,.100),rec=(1,.62,.9),dr=2.4,eq=[(120,4,1),(1300,3,1)],mech=[]),
 'bellows': dict(d=.72,b=[-1,2,3,2,0,-3,-7,-14],t=[80,84,76,60,44,30,18,9],crack=(.6,.0010),th=(1.25,170,52,.026,.090),rec=(4,.66,.9),dr=3.4,eq=[(480,5,1),(210,3,1)],mech=[]) }
LOUD={'wren':-13.5,'magpie':-20,'anvil':-10.5,'hornet':-13.8,'swift':-14,'marten':-11.5,'heron':-11.8,'longcase':-8.5,'bellows':-9}
def shot(p,i):
    v=R.uniform(.95,1.06); d=p['d']; b=np.array(p['b'],float)+R.uniform(-1.2,1.2,8); t=np.array(p['t'])*R.uniform(.92,1.1,8); k,r,g=p['rec']; rec=pk(rate(SHOTS[k][i%len(SHOTS[k])],r*v)); cg,cw=p['crack']; tg,f1,f0,tf,ta=p['th']
    y=mix((pk(blast(d,b,t)),1),(rec,g),(nwave(d,cw*v),cg),(thump(d,f1*v,f0*v,tf,ta),tg),n=S(d))
    for f,q,w in p['eq']: y=peakq(y,f*v,q,w)
    y=crush(hp(y,38),p['dr']); y=mix((y,1),*[(pk(rate(c,R.uniform(.95,1.06))),a,s*R.uniform(.94,1.08)) for c,a,s in p['mech']],n=S(d)); return fade(y,.0001,d*.45)
def diffuse(x,ms,g): n=S(ms/1000); h=R.standard_normal(n)*np.exp(-np.arange(n)/n*4); h/=np.sqrt((h**2).sum()); return mix((x,1-g),(signal.fftconvolve(x,h),g))
def ir(d,echoes,diff,tau,bright): # echoes: [(s, gain, low-pass)]; diffuse field after `bright`
    n=S(d); y=np.zeros(n+S(.05))
    for s,g,f in echoes:
        s*=R.uniform(.95,1.05); m=S(.010+s*.16); c=R.standard_normal(m)*env(m,[(0,.2),(.18,1),(1,1)])*np.exp(-np.arange(m)/m*3); c=lp(np.r_[c,np.zeros(300)],f,1); c/=np.sqrt((c**2).sum()); a=S(s); y[a:a+len(c)]+=(c*g)[:len(y)-a]
    t=tt(d); f1=bp(R.standard_normal(n),160,900,1)*np.exp(-t/tau)+bp(R.standard_normal(n),900,bright,1)*np.exp(-t/(tau*.5))*.8; r=S(.03); f1[:r]*=np.linspace(0,1,r)**2; f1/=np.sqrt((f1**2).sum()); y[:n]+=f1*diff; return y[:n]
YARD=[(.048,.9,5200),(.079,.75,4200),(.121,.62,3400),(.176,.5,2600),(.262,.42,1900),(.385,.26,1300),(.56,.13,900)]; ROOM=[(.007,.9,8000),(.013,.9,7000),(.019,.8,6000),(.028,.7,5000),(.041,.5,4000)]
NEAR={}
for g,p in G.items():
    NEAR[g]=[shot(p,i) for i in range(4 if g in('marten','heron','swift','hornet') else 3)]
    for x in NEAR[g]: put('guns',g,x,LOUD[g])
    if g=='magpie': continue
    for i in range(2): # across the map: the air has eaten the crack, walls have smeared the front, the town answers
        x=np.r_[NEAR[g][i],np.zeros(S(.55))]; w=diffuse(lp(x,2600 if g in('heron','swift','longcase') else 1900,1),26,.55); e=signal.fftconvolve(lp(x,1500,1),ir(.8,[(s*1.3,a,f*.55) for s,a,f in YARD],.8,.16,1500))[:len(x)]
        y=mix((pk(w),1),(pk(e),.33)); put('guns',g+'_far',fade(crush(hp(y,55),1.5)[:S(min(1.25,p['d']+.5))],.001,.35),LOUD[g]-3)
CL={'p':'wren','s':'swift','r':'marten','b':'longcase'}
for c,g in CL.items():
    x=NEAR[g][0]
    for i in range(2):
        y=signal.fftconvolve(lp(x,6500,1),ir(1.5 if c=='b' else 1.05,YARD,.75 if c!='b' else 1,.22 if c!='b' else .34,3000)); d={'p':.75,'s':.6,'r':1.05,'b':1.7}[c]; put('tails','tail_yard_'+c,fade(hp(y,70)[:S(d)],.001,d*.5),{'p':-25,'s':-26,'r':-22,'b':-18}[c])
        y=signal.fftconvolve(lp(x,7500,1),ir(.6,ROOM,1.3,.085 if c!='b' else .12,5200)); d={'p':.4,'s':.34,'r':.46,'b':.7}[c]; put('tails','tail_room_'+c,fade(peakq(hp(y,90),310,4,1.4)[:S(d)],.001,d*.5),{'p':-19.5,'s':-20.5,'r':-17,'b':-13.5}[c])

# ================= HANDLING
for i in range(2): put('mech','dry',mix((clack(2300+300*i,.05,1.6),1),(tick(3600),.4,.012),(M2[0],.5)),-27)
CLO=[hp(onset(src(f'r/cloth{i}'),-30,fb=.08),160) for i in (1,2,3,4)]; LEA=[hp(onset(src(a),-32,fb=.06),160) for a in ('r/handleSmallLeather','r/handleSmallLeather2','r/beltHandle1','r/beltHandle2')]
def scrape(d,f=2600): return bp(noise(d),f*.6,f*1.7)*env(S(d),[(0,.2),(.7,1),(.86,.6),(1,0)])*wob(S(d),90,.5,1)
def seat(f,k=1): return mix((clack(f,.07,.9),1),(M4[1],.7,.002),(thump(.06,190,95,.01,.02),.55*k),(tick(f*1.9),.35,.014))
for c,f,r in (('p',1750,1.12),('s',1450,1.03),('r',1120,.9),('b',900,.8)):
    big=c in 'rb'
    for i in range(2):
        v=1+.04*(i*2-1); put('mech','magout_'+c,mix((clack(f*1.5*v,.05,1.5),.7),(pk(rate(LV[i],r*1.1)),.5),(pk(scrape(.11 if big else .08,f*1.7)),.28,.02),(CLO[i],.18,.06),(pk(rate(M4[2],r)),.22,.09)),-26)
        put('mech','magin_'+c,mix((pk(scrape(.07,f*1.5)),.25),(seat(f*v,1.3 if big else .8),1,.065),(LEA[i],.12,.12)),-24)
        put('mech','rack_'+c,mix((pk(scrape(.06,f*2)),.35),(clack(f*1.2*v,.07),.75,.045),(pk(rate(M2[3],r)),.5,.05),(pk(scrape(.05,f*2.4)),.22,.10),(seat(f*.92*v),1,.15 if big else .125)),-23)
    put('mech','draw_'+c,mix((CLO[2],.55),(LEA[0 if big else 1],.4,.03),(pk(rate(LA,r)),.35,.11),(tick(f*2),.3,.16)),-28)
for i in range(3): put('mech','shellin',mix((pk(scrape(.05,1900)),.3),(pk(rate(LV[i%2],.95+.08*i)),.7,.03),(clack(1500+130*i,.05,1.4),.7,.036),(thump(.05,240,130,.01,.016),.4,.034)),-25)
def boltcyc(): return mix((clack(1500,.06),.8),(pk(rate(UL[1],.8)),.4,.004),(pk(scrape(.10,1900)),.33,.07),(clack(1050,.08,.8),.85,.18),(tick(4200),.22,.20),(pk(scrape(.11,2200)),.33,.22),(seat(980),1,.33),(clack(1750,.06),.75,.42),(pk(LA),.3,.425)) # handle up, back, home, down: .00 .18 .33 .42 s, as the hands do it
for i in range(2): put('mech','boltcycle',boltcyc(),-22)
for i in range(2): put('mech','pump',mix((pk(scrape(.11,1300)),.5),(clack(820+50*i,.09,.7),1,.105),(pk(rate(M4[1],.72)),.7,.108),(pk(scrape(.11,1500)),.45,.165),(clack(700,.09,.7),1,.275),(pk(rate(M2[3],.7)),.7,.277),(thump(.07,170,90,.012,.025),.8,.276)),-19.5)
put('mech','scope',mix((tick(2500),.7),(pk(scrape(.05,3000)),.16,.01),(tick(1900),.5,.045)),-28)
KN=[onset(src(f'r/drawKnife{i}'),fb=.1) for i in (1,2,3)]; put('mech','draw_knife',mix((pk(KN[0]),1),(pk(modes(.35,[(3150,11,1),(5230,16,.6),(7900,24,.4)])),.10,.1)),-26)
put('mech','draw_nade',mix((LEA[2],.7),(pk(MET[0]),.22,.09),(CLO[3],.5)),-29); put('mech','draw_bomb',mix((LEA[1],.6),(CLO[0],.6),(pk(rate(LA,.7)),.4,.16)),-28)
W=[onset(src(f'o/whoosh-{i}'),-30,fb=.08) for i in (1,2,3,4,5)]
def swish(d,f,p=.45): t=np.arange(S(d))/S(d); c=np.exp(-((t-p)/.17)**2); y=0; x=noise(d); return pk(bp(x,f*.6,f*1.6,1)*c+bp(x,f*1.6,f*3.4,1)*c**2.2*.8)
for i in range(3): put('mech','swing',mix((swish(.2,1000+130*i,.4),1),(pk(W[(1,4,1)[i]])[:S(.25)],.35)),-25)
for i in range(2): put('mech','swing_heavy',mix((swish(.32,620+80*i,.45),1),(CLO[i],.35)),-24)
SQ=[src(f'o/squish-{i}') for i in (1,3,4)]; PU=[onset(src(f'i/impactPunch_medium_00{i}')) for i in range(5)]; PH=[onset(src(f'i/impactPunch_heavy_00{i}')) for i in range(3)]; SO=[onset(src(f'i/impactSoft_heavy_00{i}')) for i in range(4)]; SM=[onset(src(f'i/impactSoft_medium_00{i}')) for i in range(5)]
for i in range(2): put('mech','knife_body',mix((pk(PU[i]),.8),(pk(src('r/knifeSlice' if i else 'r/knifeSlice2'))[:S(.22)],.4),(pk(lp(SQ[i],2600))[:S(.2)],.35,.01)),-18)
def stoneclick(f): return pk(modes(.09,[(f,140,1),(f*1.63,210,.7),(f*2.41,280,.5),(f*3.7,400,.35)])+hp(noise(.09),1500)*np.exp(-tt(.09)*600)*.9)
for i in range(2): put('mech','knife_wall',mix((stoneclick(2300+400*i),.7),(pk(modes(.22,[(3400,22,1),(5600,34,.6),(8100,50,.4)])),.5),(pk(scrape(.09,4200)),.3,.01)),-21)
SHELL=[onset(x,fb=.05) for f in ('f/casing-1','f/casing-2') for x in slices(hp(src(f),1500),3,.16,.1)]
for i,x in enumerate(SHELL[:5]): put('mech','casing',x,-33)
for i in range(2): put('mech','casing_big',mix((pk(rate(SHELL[i],.5)),.6),(thump(.05,420,260,.01,.012),.5),(pk(rate(SHELL[i+1],.55)),.4,.09)),-32)

# ================= HITS
def tink(f): return mix((pk(modes(.32,[(f,13,1),(f*1.47,17,.75),(f*2.09,24,.6),(f*2.81,36,.45),(f*4.2,60,.3)])),1),(nwave(.02,.0003),.7),(clack(f*.62,.06,1.3),.5),(thump(.05,320,170,.008,.014),.5))
for f in (2450,2620,2310): put('hits','tink',tink(f),-15.5)
for i in range(3): put('hits','crack',mix((nwave(.06,.0006,9000),.9),(pk(rate(src('o/twig_snap-1'),.8+.1*i))[:S(.12)],.7),(thump(.08,300,130,.01,.022),.8),(pk(PU[i]),.45)),-16)
for i in range(4): put('hits','body',mix((pk(lp(PU[i],2400)),.9),(thump(.09,210,95,.012,.026),.8),(pk(lp(CLO[i],3500))[:S(.12)],.22)),-18)
for i in range(3): put('hits','vest',mix((pk(lp(PH[i],1800)),.9),(clack(900+90*i,.05,1.7,.5),.3),(thump(.08,170,85,.012,.024),.8)),-17.5)
put('hits','hurt',mix((pk(lp(PH[0],1300)),1),(thump(.16,150,55,.02,.045),1),(nwave(.02,.0009,3500),.4)),-16); put('hits','hurt',mix((pk(lp(PH[1],1300)),1),(thump(.16,140,52,.02,.045),1),(nwave(.02,.0009,3500),.4)),-16)
put('hits','kill',fade(mix((thump(.115,165,84,.012,.030,2.2),1),(pk(modes(.1,[(740,70,1),(1480,110,.35)])),.22,.004),(tick(1700),.12)),.0003,.03),-21)
put('hits','killhead',fade(mix((thump(.115,185,92,.012,.030,2.2),1),(pk(modes(.115,[(1660,38,1),(2490,55,.5)])),.26,.004),(tick(2100),.14)),.0003,.03),-20.5)
put('hits','hitmark',mix((tick(2100),.6),(thump(.03,420,260,.006,.009),.5)),-28)
for i in range(3): put('hits','bodyfall',mix((pk(lp(SO[i],1500)),1),(pk(lp(SM[i],1600)),.6,.13+.03*i),(CLO[i],.35,.03),(LEA[i],.25,.1)),-21)
# bullets arriving, by what they hit
GL=[onset(src(f'i/impactMining_00{i}')) for i in range(5)]; WM=[onset(src(f'i/impactWood_medium_00{i}')) for i in range(5)]; PLK=[onset(src(f'i/impactPlank_medium_00{i}')) for i in range(5)]; TIN=[onset(src(f'i/impactTin_medium_00{i}')) for i in range(5)]; PHV=[onset(src(f'i/impactPlate_heavy_00{i}')) for i in range(5)]
def debris(d,n,f0,f1,late=.02): # chips and grit falling away
    y=np.zeros(S(d+.05))
    for _ in range(n): a=min(late+R.exponential(d*.28),d-.01); m=S(R.uniform(.003,.012)); g=np.exp(-a/d*2.4)*R.uniform(.2,1)**2; f=R.uniform(f0,f1); y[S(a):S(a)+m]+=bp(R.standard_normal(m+200),f*.7,f*1.4)[200:]*np.exp(-np.arange(m)/m*4)*g
    return pk(y)
def ric(f,d=.42): # a glancing round singing away
    t=tt(d); q=f*np.exp(-t*1.5)*(1+.012*np.sin(2*np.pi*31*t)); p=2*np.pi*np.cumsum(q)/SR; return (np.sin(p)+.5*np.sin(2.01*p)+bp(noise(d),f*.8,f*1.3)*.4)*env(S(d),[(0,0),(.05,1),(.4,.45),(1,0)])
for i in range(4): put('hits','imp_stone',mix((stoneclick(1900+260*i),.9),(pk(GL[i])[:S(.14)],.55),(nwave(.02,.0004),.5),(debris(.28,34,2500,8000),.4),*([(pk(ric(2600)),.16,.01)] if i==3 else [])),-21)
for i in range(4): put('hits','imp_plaster',mix((pk(lp(GL[i],4200))[:S(.12)],.8),(thump(.06,260,130,.01,.016),.7),(nwave(.015,.0006,6000),.4),(debris(.34,46,1400,5200),.42)),-21.5)
for i in range(4): put('hits','imp_wood',mix((pk(rate(WM[i],.95)),.9),(pk(PLK[i])[:S(.16)],.5),(pk(rate(src('o/twig_snap-2'),.9+.1*i))[:S(.12)],.35),(nwave(.015,.0005,7000),.4)),-21)
for i in range(4): put('hits','imp_metal',mix((pk(TIN[i])[:S(.3)],.8),(pk(MEM[i])[:S(.3)],.6),(nwave(.015,.0004),.6),(clack(1500+210*i,.09,.6),.5),*([(pk(ric(3300,.36)),.2,.01)] if i%2 else [])),-19.5)
for i in range(3): put('hits','imp_dirt',mix((pk(lp(SM[i],1700)),.9),(thump(.07,190,90,.012,.02),.8),(debris(.24,50,700,3200,.01),.5)),-23)
for i in range(3): put('hits','imp_cloth',mix((pk(lp(SM[i],1300)),.8),(pk(CLO[i])[:S(.14)],.4),(thump(.05,210,120,.01,.014),.5)),-25)
for i in range(4): # supersonic snap past the ear, then the air closing behind it
    put('hits','whizz',mix((nwave(.03,.00035),1),(pk(swish(.17,(2300,2900,1900,3400)[i],.2)*np.linspace(1,.3,S(.17))),.42,.003),(pk(ric((3100,2500,3800,2100)[i],.15)),.10,.004)),-19)

# ================= FEET. Heel, then toe; the floor decides everything after that.
CC=slices(src('L/Effects/Footsteps/Footsteps-Concrete-Corridor'),14,.26,.3); FB=slices(src('L/Effects/Footsteps/Footsteps-Floorboards'),12,.28,.3); SN=[onset(src(f'i/footstep_snow_00{i}'),-24,fb=.06) for i in range(5)]; CO=[onset(src(f'i/footstep_concrete_00{i}'),-30,fb=.05) for i in range(5)]; WO=[onset(src(f'i/footstep_wood_00{i}'),-30,fb=.05) for i in range(5)]; RP=[onset(src(f'r/footstep0{i}'),-22,fb=.05) for i in range(10)]
def heel(f1,f0,g=1): return thump(.09,f1*R.uniform(.92,1.08),f0*R.uniform(.92,1.08),.012,.022)*g
def grit(d,n,a,b): return debris(d,n,a,b,.004)
def foot(mat,i): # hard = 0..1
    r=R.uniform(.94,1.07); toe=R.uniform(.055,.085)
    if mat=='dirt': y=mix((heel(150,70),.8),(pk(lp(RP[i%10],2400)),.55),(pk(bp(rate(SN[i%5],1.15*r),600,5200)),.42,.004),(grit(.17,60,1200,4200),.5,.008),(grit(.12,34,1500,5000),.32,toe))
    if mat=='stone': y=mix((heel(210,105),.6),(pk(rate(CO[i%5],r)),.9),(pk(rate(CC[i%len(CC)],r))[:S(.2)],.5),(grit(.12,20,2600,7500),.22,.02),(pk(rate(CO[(i+2)%5],1.2*r)),.24,toe))
    if mat=='wood': y=mix((pk(modes(.2,[(118*r,26,1),(196*r,30,.8),(331*r,42,.5),(560*r,62,.3)])),.75),(pk(rate(WO[i%5],.92*r)),.9),(pk(lp(FB[i%len(FB)],3000))[:S(.2)],.45),(pk(rate(WO[(i+1)%5],1.1*r)),.25,toe))
    if mat=='metal': y=mix((heel(230,120),.5),(pk(rate(PLA[i%5],.62*r))[:S(.3)],.5),(pk(modes(.32,[(342*r,17,1),(611*r,19,.8),(987*r,24,.7),(1530*r,30,.55),(2480*r,44,.4)])),.6),(pk(rate(CO[i%5],1.05*r)),.6),(pk(rate(TIN[i%5],.8*r))[:S(.22)],.2,toe))
    if mat=='tile': y=mix((heel(260,140),.35),(stoneclick(2500*r),.42),(pk(hp(rate(CO[i%5],1.28*r),500)),.85),(pk(modes(.1,[(1240*r,60,1),(2710*r,80,.6)])),.28),(pk(rate(stoneclick(3000*r),1)),.22,toe),(pk(hp(rate(CC[(i+3)%len(CC)],1.2),700))[:S(.16)],.35))
    return fade(hp(y,45)[:S(.3)],.0008,.09)
ST={'dirt':-20,'stone':-19.5,'wood':-19.5,'metal':-18.5,'tile':-19.5}
for m,t in ST.items():
    for i in range(6): put('steps','step_'+m,foot(m,i),t)
    a=foot(m,1); b=foot(m,3); put('steps','land_'+m,fade(mix((pk(rate(a,.84)),1),(pk(b),.7,.045),(thump(.13,130,58,.02,.04),.9),(CLO[1],.2,.02),(LEA[2],.2,.05)),.0005,.1),t+3.5)
for i in range(2): put('steps','jump',mix((CLO[i],.7),(pk(lp(RP[i+4],1800)),.6),(LEA[i],.4,.05)),-24)
for i in range(4): put('steps','gear',mix((CLO[i],.6),(LEA[i],.4,.02)),-34)

# ================= GRENADES AND THE BOMB
put('nades','pin',mix((pk(modes(.3,[(4100,15,1),(6250,20,.7),(8700,30,.4)])),.42),(fade(pk(MC)[:S(.2)],0,.05),.8),(tick(3300),.6,.05),(pk(rate(src('o/chain-4'),1.4))[:S(.18)],.15,.06)),-23)
put('nades','spoon',mix((pk(modes(.24,[(2900,20,1),(4600,28,.7),(7300,40,.5)])),.6),(tick(2600),.8)),-26)
for i in range(2): put('nades','throw',mix((swish(.26,700+120*i,.35),.9),(pk(W[i])[:S(.3)],.25),(CLO[i+1],.6)),-25)
CAN=lambda f,k=1:pk(modes(.2,[(f,24*k,1),(f*1.71,30*k,.8),(f*2.63,42*k,.5),(f*4.05,70*k,.35)]))
for m,x in (('hard',lambda i:stoneclick(1700+300*i)),('dirt',lambda i:pk(lp(SM[i],1500))),('wood',lambda i:pk(WM[i])),('metal',lambda i:pk(PHV[i])[:S(.4)])):
    for i in range(3): put('nades','bounce_'+m,mix((x(i),.9),(CAN(980+120*i,1 if m!='dirt' else 1.8),.55 if m!='dirt' else .2),(thump(.05,260,140,.01,.014),.4)),-21 if m!='dirt' else -23)
CSt=src('L/Effects/Weather/Thunder-Close-Strike'); e0=int(np.argmax(np.abs(hp(CSt,200))>np.abs(hp(CSt,200)).max()*.3)); CSt=CSt[max(0,e0-40):]; MID=src('L/Effects/Weather/Thunder-Mid-Crack-Rumble'); BLO=src('L/Effects/Moments/Boom-Low-Distant'); RUB=src('L/Effects/Impacts/Rubble-Debris-Crash'); EC=[onset(src(f's/explosionCrunch_00{i}')) for i in range(4)]
def boom(d,db_,tau,f1,f0,tf,ta,rec,dr): return crush(hp(mix((pk(blast(d,db_,tau,.0006)),1),(nwave(.05,.0016),1.2),(thump(d,f1,f0,tf,ta,2.4),1.2),*rec,n=S(d)),26),dr)
def echo(x,taps): return mix((x,1),*[(pk(diffuse(lp(x,f,1),30,.7)),g,s) for s,g,f in taps])
for i in range(2): h=boom(1.5,[2,3,2,0,-2,-5,-9,-14],[190,170,130,95,70,45,28,16],150,40,.05,.17,[(pk(EC[1+i]),.7,.004),(pk(CSt[:S(1.4)]),.8),(debris(1.1,150,900,6000,.1),.16)],3.2); put('nades','he',fade(echo(h,[(.11,.3,2600),(.23,.22,1700),(.41,.16,1000)])[:S(1.9)],.0003,.8),-8.5)
x=np.r_[h,np.zeros(S(.6))]; put('nades','he_far',fade(pk(diffuse(lp(x,900,1),40,.6))[:S(1.9)],.002,.8),-12)
for i in range(2): put('nades','flash',.0+fade(mix((nwave(.05,.0008),1.5),(pk(SHOTS[2][i]),.7),(pk(blast(.7,[-10,-4,-1,0,1,2,0,-4],[40,42,40,36,32,26,20,14])),1),(thump(.3,320,95,.014,.04),.9),(pk(modes(.6,[(3950,9,1),(5870,12,.6)])),.05)),.0003,.35)[:S(.7)],-12)
SP=src('o/spray-2'); FI=src('o/campfire-1'); FW=src('f/lighter-1')
put('nades','smoke',mix((clack(1300,.06),.5),(pk(blast(.5,[-10,-3,0,-1,-4,-6,-9,-14],[60,70,70,60,60,60,50,40],.004)),.8,.01),(pk(bp(SP,900,9000,1)*env(len(SP),[(0,0),(.08,1),(.4,.6),(1,0)])),.6,.05)),-19)
wh=noise(1.3); wh=(lp(wh,700)*2+bp(wh,700,2600)*.5)*env(S(1.3),[(0,0),(.05,1),(.2,.8),(.5,.45),(1,0)])*wob(S(1.3),16,.6,1)
put('nades','ignite',mix((pk(onset(src('i/impactGlass_heavy_000')))[:S(.4)],.55),(pk(onset(src('i/impactGlass_medium_001')))[:S(.4)],.4,.02),(pk(wh),1,.03),(thump(.4,120,48,.05,.12),.8,.03)),-15)
put('nades','fireout',mix((pk(bp(SP,1500,9000,1)*env(len(SP),[(0,0),(.04,1),(.35,.35),(1,0)])),1)),-24)
for i in range(4): put('bomb','key',mix((tick(1500+90*i),.5),(pk(modes(.075,[(1180+110*i,14,1),(2360+220*i,22,.25)])*env(S(.075),[(0,1),(.8,1),(1,0)])),.6,.006),(pk(rate(src('o/typing-1')[:S(.09)],.9)),.2)),-22)
def beep(f,d): t=tt(d); return np.tanh((np.sin(2*np.pi*f*t)+.42*np.sin(4*np.pi*f*t+.4)+.18*np.sin(6*np.pi*f*t))*1.1)*env(S(d),[(0,0),(.03,1),(.75,.9),(1,0)])
put('bomb','beep',mix((beep(1864,.085),1),(tick(3000),.15)),-18); put('bomb','beep_last',mix((beep(2217,.06),1),(tick(3000),.15)),-17)
put('bomb','planted',mix((seat(760),1),(beep(1397,.09),.5,.09),(beep(1864,.15),.55,.2)),-18)
for i in range(4): put('bomb','defuse',mix((pk(UL[i]),.8),(tick(2200+350*i),.6,.02),(pk(scrape(.06,3300)),.25,.05),(clack(1900,.04,1.8),.35,.09+.02*i)),-23)
put('bomb','defused',mix((clack(1600,.05),.9),(pk(rate(LA,.8)),.5,.01),(beep(1864,.07),.45,.12),(beep(1244,.22),.45,.21)),-18)
def roll(d): # the blast travelling the streets: later, darker, longer
    y=np.zeros(S(d)); b=lp(diffuse(big[:S(1.1)],60,.8),1500,1)
    for s,g,f in ((.33,.62,1500),(.58,.5,1100),(.95,.44,800),(1.4,.36,560),(2.0,.27,400),(2.75,.18,300)): c=pk(lp(diffuse(b,90,.8),f,1)); a=S(s); k=min(len(c),len(y)-a); y[a:a+k]+=c[:k]*g*np.linspace(1,.6,k)
    return y
big=boom(2.4,[6,5,3,0,-2,-5,-9,-14],[520,420,300,210,140,90,50,28],110,27,.11,.42,[(pk(CSt[:S(2.3)]),1.0),(pk(EC[1]),.7),(pk(hp(BLO,22)[:S(2.2)]),.5)],3.6)
rb=pk(RUB)*env(len(RUB),[(0,0),(.08,.6),(.25,1),(.6,.5),(1,0)]); put('bomb','explode',fade(mix((big,1),(roll(4.8),.62),(rb,.32,.45),(debris(3,260,500,4500,.5),.10,.3))[:S(4.9)],.0003,2.2),-6.5)

# ================= VOICE BLIP, UI
sq=lambda d:pk(bp(noise(d),900,3000)*env(S(d),[(0,.6),(.2,1),(1,.7)])*wob(S(d),120,.4,1))
put('ui','radio',mix((tick(1900),.5),(sq(.075),.35,.008),(tick(1500),.35,.085)),-30); put('ui','radio',mix((tick(2100),.5),(sq(.055),.35,.008),(tick(1600),.35,.065)),-30)
U=lambda n:pk(onset(src(n)))
put('ui','hover',mix((U('n/tick_001'),.6),(tick(2600),.3)),-37); put('ui','click',mix((U('u/click1'),.8),(thump(.03,300,190,.006,.008),.3)),-30); put('ui','toggle',mix((U('u/switch1'),.9)),-30)
put('ui','buy',mix((CLO[1],.35),(LEA[0],.35,.02),(pk(rate(LA,.95)),.9,.07),(clack(1500,.05),.5,.075)),-25); put('ui','deny',mix((thump(.09,190,150,.02,.028,1.2),.8),(thump(.1,160,120,.02,.03,1.2),.9,.1),(tick(700),.15),(tick(620),.15,.1)),-26)
put('ui','open',mix((CLO[0],.6),(pk(LV[0]),.4,.03)),-30); put('ui','close',mix((CLO[3],.6),(pk(rate(LV[1],.85)),.35,.02)),-32)
put('ui','pickup',mix((LEA[1],.6),(pk(M4[0]),.6,.05),(CLO[2],.4)),-25)
for i in range(2): put('ui','drop',mix((pk(M4[1]),.6),(pk(lp(SO[i],1600)),.7),(pk(MET[i]),.25,.07)),-23)

# ================= MUSIC: zither (VCSL, played) and a frame drum (modelled membrane). Original, in an open fourths-and-fifths mode on F sharp.
Z=json.load(open(ZI+'.json'))['zones']; ZW=load(ZI+'.opus')
def zi(m,v=1,d=2.2,damp=None):
    z=min(Z,key=lambda z:abs(z['root']-m)*10+abs(z['velocity']-(1 if v>.62 else .55))); a,b=(int(z[k]*SR/48000) for k in('start','end')); x=onset(ZW[a:b],-34,fb=.3); x=pk(rate(x,2**((m-z['root'])/12)))*v; x=x[:S(d)]
    if damp: x=x*np.exp(-tt(len(x)/SR)[:len(x)]/damp)
    return fade(x,.0005,min(.5,len(x)/SR*.4))
def dum(v=1,f=74): d=1.1; t=tt(d); g=1+.09*np.exp(-t/.05); p=2*np.pi*np.cumsum(f*g)/SR; y=sum(a*np.sin(p*q)*np.exp(-t*k) for q,k,a in((1,5.5,1),(1.59,9,.5),(2.14,12,.33),(2.65,17,.22),(3.6,26,.14))); return pk(y+lp(noise(d),900)*np.exp(-t/.012)*.7+pk(PU[1][:S(.05)]).sum()*0)*v
def tek(v=1): d=.3; t=tt(d); return pk(modes(d,[(410,30,.8),(655,36,1),(1120,48,.7),(1840,60,.5)])+hp(noise(d),1800)*np.exp(-t/.006)*1.1)*v
def ring(v,n=7): return mix(*[(pk(modes(.12,[(R.uniform(5200,8800),45,1),(R.uniform(3800,5200),60,.4)])),v*R.uniform(.4,1),R.uniform(0,.05)) for _ in range(n)]) # the little rings inside the frame
def hall(x,w=.2,d=1.1): n=S(d); h=bp(R.standard_normal(n),250,4200,1)*np.exp(-np.arange(n)/n*6); h/=np.sqrt((h**2).sum()); y=signal.fftconvolve(x,h); return mix((x,1),(pk(y),w*np.abs(x).max()))
def tune(ev,dr,end,w=.18): x=mix(*[(zi(m,v,d),v,s+R.uniform(0,.008)) for s,m,v,d in ev],*[(dum(v) if k=='D' else mix((tek(v),1),(ring(.18*v),1)),.8*v if k=='D' else .42*v,s) for s,k,v in dr]); return fade(hall(hp(x,55),w)[:S(end)],.0003,min(1.2,end*.45))
put('music','start',tune([(0,54,.95,2),(.02,61,.8,2),(.30,66,.6,1.6),(.60,64,.7,1.5),(.75,61,.55,1.5),(1.05,59,.8,1.6)],[(0,'D',1),(.45,'T',.5),(.60,'D',.6),(.75,'T',.7),(1.05,'D',.9)],2.5),-20)
put('music','win',tune([(0,54,.8,2),(.13,59,.8,2),(.26,61,.85,2),(.39,66,.95,2.4),(.78,68,.8,2),(.92,66,.6,2),(1.05,71,1,2.4),(1.07,59,.7,2.4),(1.10,66,.6,2.4)],[(0,'D',.8),(.26,'T',.5),(.39,'D',.9),(.65,'T',.6),(.78,'T',.8),(1.05,'D',1)],3.1),-18.5)
put('music','lose',tune([(0,66,.75,2),(.36,64,.7,2),(.72,59,.8,2),(1.2,57,.55,2),(1.44,52,.85,2.2),(1.46,47,.7,2.2)],[(0,'D',.6),(1.44,'D',.85)],3.1),-20)
put('music','half',tune([(0,59,.8,2),(.02,66,.7,2),(.5,61,.7,2),(.52,68,.6,2)],[(0,'D',.8),(.25,'T',.5),(.5,'D',.8),(.625,'T',.6),(.75,'T',.7)],2.2),-20)
put('music','ten',tune([(0,61,.7,.5),(.25,61,.45,.35),(.5,61,.7,.5),(.75,61,.45,.35),(1.0,62,.8,1.2)],[(0,'T',.8),(.25,'T',.4),(.5,'T',.8),(.75,'T',.4),(1.0,'D',.9)],1.9,.1),-20)
put('music','plant',tune([(0,47,1,2),(.02,54,.7,2),(.42,53,.75,1.6)],[(0,'D',1),(.21,'D',.45),(.42,'D',.8)],1.9),-19.5)
put('music','matchwin',tune([(0,54,.8,2),(.18,61,.8,2),(.36,66,.9,2),(.54,68,.7,2),(.72,71,.95,2),(1.08,68,.7,2),(1.26,66,.7,2),(1.44,68,.9,2),(1.80,54,.8,2.4),(1.83,61,.8,2.4),(1.86,66,.85,2.4),(1.89,70,.9,2.4),(1.92,73,1,2.4)],[(0,'D',1),(.36,'T',.6),(.54,'T',.5),(.72,'D',.9),(1.08,'T',.7),(1.26,'T',.5),(1.44,'D',.9),(1.62,'T',.8),(1.80,'D',1)],4.4,.24),-18)
put('music','matchlose',tune([(0,61,.8,2.2),(.45,59,.7,2.2),(.9,54,.8,2.2),(1.6,57,.6,2.2),(2.05,52,.6,2.2),(2.5,47,.9,2.4),(2.53,54,.5,2.4)],[(0,'D',.7),(.9,'D',.6),(2.5,'D',.9)],4.4,.24),-20)

# ================= AMBIENCE
def dove(k): # three soft notes, the middle one longest; air in the throat
    y=[]; t0=0
    for d,f,g in ((.30,455,.6),(.62,505,1),(.36,440,.7)):
        d*=R.uniform(.94,1.06); f*=k; n=S(d); q=f*(1+.05*np.sin(np.pi*np.arange(n)/n)-.02*np.arange(n)/n); p=2*np.pi*np.cumsum(q)/SR; a=env(n,[(0,0),(.18,1),(.7,.85),(1,0)]); r=1+.16*np.sin(2*np.pi*23*tt(d)[:n]); y.append(((np.sin(p)+.09*np.sin(2*p)+.05*np.sin(3*p))*r+bp(R.standard_normal(n),f*.8,f*1.5)*.22)*a*g); y.append(np.zeros(S(R.uniform(.09,.13))))
    return np.concatenate(y)
for k in (1,.93): put('amb','dove',hall(np.r_[dove(k),np.zeros(S(.1)),dove(k)*.8],.22,.7),-34)
def flap(): # cloth on a pole: slack, belly, snap
    y=np.zeros(S(1.9)); t=.03
    while t<1.55:
        d=R.uniform(.09,.2); g=R.uniform(.3,1); n=S(d); a=S(t); c=lp(R.standard_normal(n),R.uniform(500,1300))*3*env(n,[(0,0),(.55,.6),(.8,1),(1,0)])+bp(R.standard_normal(n),1200,3600)*env(n,[(0,0),(.7,.1),(.82,1),(1,0)])*.6; y[a:a+n]+=c*g; t+=d*R.uniform(.8,1.8)
    return hp(y,120)
for i in range(3): put('amb','flag',mix((pk(flap()),1),(CLO[i],.3,R.uniform(.2,1))),-35)
put('amb','creak',lp(rate(src('r/creak2'),.7),2600),-37)
def loop(x,L,xf=1.): n,m=S(L),S(xf); assert len(x)>=n+m,(len(x)/SR,L); y=x[:n].copy(); u=np.linspace(0,np.pi/2,m); y[:m]=x[:m]*np.sin(u)+x[n:n+m]*np.cos(u); return y
wg=src('L/Effects/Weather/Wind-Gust-Corridor'); even=lambda x,w=1.5:x/(np.sqrt(signal.fftconvolve(x**2,np.hanning(S(w))/np.hanning(S(w)).sum(),'same').clip(1e-9))+.15*np.sqrt((x**2).mean()))
LOOPS['wind']=(peakq(hp(loop(even(wg[S(3):S(16)],3),9.,2.),90),2600,4,.5),9.,'56k',-30); LOOPS['generator']=(lp(loop(src('f/generator-2')[S(1):],4.,1.),3200),4.,'48k',-30)
LOOPS['fire']=(hp(mix((pk(loop(src('o/campfire-1')[S(1):],6.,1.5)),1),(pk(loop(lp(noise(7.5),900)*wob(S(7.5),7,.4,1),6.,1.)),.5)),60),6.,'64k',-21); LOOPS['hiss']=(loop(bp(np.resize(SP[S(.3):S(1.5)],S(4)),900,8000,1)*.35+bp(noise(4),700,5500,1)*np.std(SP)*.6,3.,.6),3.,'56k',-28)

# ================= WRITE
def wav(p,x):
    with wave.open(p,'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x+R.uniform(-.5,.5,len(x))/32768,-1,1)*32767).astype('<i2').tobytes())
def mp3(name,x,br): p=f'/opt/jungle/work/audio/_{name}.wav'; wav(p,x); subprocess.run(['ffmpeg','-v','error','-y','-i',p,'-map_metadata','-1','-c:a','libmp3lame','-ac','1',*(['-q:a',br[1:]] if br[0]=='q' else ['-b:a',br]),f'{OUT}/{name}.mp3'],check=True); os.remove(p)
Q={'guns':'q2','tails':'q5','mech':'q5','hits':'q5','steps':'q5','nades':'q5','bomb':'q5','ui':'q5','music':'q5','amb':'q6'}
man={'mark':.05,'sprites':{},'loops':{}}; stats=[]
for sheet,items in CLIPS.items():
    buf=[np.zeros(S(.15))]; buf[0][S(.05)]=.9; t=len(buf[0]); tab=[]; cnt={}
    for pool,x in items:
        g=10**((TARGET[pool]-kl(x))/20); cnt[pool]=cnt.get(pool,0)+1; tab.append([pool,round(t/SR,5),round(len(x)/SR,4),float(f'{g:.4g}')]); wav(f'{KEEP}/{pool}.{cnt[pool]}.wav',x); stats.append([sheet,pool,cnt[pool],len(x)/SR,TARGET[pool],20*np.log10(g)-1,centroid(x),t20(x)]); z=S(.05); buf+=[x,np.zeros(z)]; t+=len(x)+z
    mp3(sheet,np.concatenate(buf+[np.zeros(S(.1))]),Q[sheet]); man['sprites'][sheet]=tab
for k,(x,L,br,tg) in LOOPS.items(): x=pk(x[:S(L)])*.89; g=10**((tg-kl(x,.4))/20); wav(f'{KEEP}/loop_{k}.wav',x); mp3('l_'+k,np.r_[x,x[:S(.3)]],br); man['loops'][k]=[len(x)/SR,float(f'{g:.4g}')]
open(f'{ROOT}/js/audio/manifest.js','w').write('// Generated by dev/audio/build.py. Do not edit. sprites: [pool, start s, length s, gain]; loops: [period s, gain].\nexport default '+json.dumps(man,separators=(',',':'))+';\n')
json.dump(stats,open('/opt/jungle/work/audio/stats.json','w')); json.dump(sorted(used),open('/opt/jungle/work/audio/used.json','w'))
tot=0
for f in sorted(os.listdir(OUT)): s=os.path.getsize(f'{OUT}/{f}'); tot+=s; print(f'{f:16s}{s/1024:8.1f} KB')
print('total',round(tot/1024),'KB',{k:round(sum(len(x) for _,x in v)/SR,1) for k,v in CLIPS.items()})
last=None
for sh,p,i,d,tg,pkdb,c,dc in stats:
    if p!=last: print(f'{p:14s} {d*1e3:5.0f}ms  target {tg:6.1f}  peak {pkdb:6.1f} dB  centroid {c:5.0f}  t20 {dc*1e3:5.0f}ms'); last=p
