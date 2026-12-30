# Builds assets/audio/*.mp3 and js/audio/manifest.js from the CC0 recordings plus offline synthesis.
#   /opt/jungle/bl/bin/python dev/audio/build.py [--keep /tmp/au/wav]
# Sprites start with a one-sample marker so the player can cancel whatever delay a decoder leaves in. Loops are periodic
# with period `loop` and carry .3 s of wrap-around, so the player can cut an exact, click-free loop from any decoder.
import os, sys, json, subprocess, wave, numpy as np
from scipy import signal
from scipy.ndimage import uniform_filter1d
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from an import load, SR, db
HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'..','..'); OUT=os.path.join(ROOT,'assets/audio'); SRC='/opt/jungle/src/sfx/package/public/sounds/'
KEEP=sys.argv[sys.argv.index('--keep')+1] if '--keep' in sys.argv else '/tmp/au/wav'; os.makedirs(KEEP,exist_ok=True); os.makedirs(OUT,exist_ok=True)
R=np.random.default_rng(11); used=set(); S=lambda t:int(t*SR); cache={}
ALIAS={'o':'opengameart','f':'freesound','i':'impact-sounds','r':'rpg-audio','u':'ui-audio','n':'interface-sounds'}
def src(n):
    k,f=n.split('/'); p=ALIAS[k]+'/'+f+'.mp3'; used.add(p)
    if n not in cache: cache[n]=load(SRC+p)
    return cache[n].copy()
def bq(x,kind,fc,order=2): return signal.sosfiltfilt(signal.butter(order,np.array(fc)/(SR/2),kind,output='sos'),x) if len(x)>60 else x
hp=lambda x,f,o=2:bq(x,'highpass',f,o); lp=lambda x,f,o=2:bq(x,'lowpass',f,o); bp=lambda x,a,b,o=2:bq(x,'bandpass',(a,b),o)
def peakq(x,f,g,q=1.):
    A=10**(g/40); w=2*np.pi*f/SR; a=np.sin(w)/2/q; c=np.cos(w); b=[1+a*A,-2*c,1-a*A]; d=[1+a/A,-2*c,1-a/A]; return signal.lfilter(np.array(b)/d[0],np.array(d)/d[0],x)
def rate(x,r): return signal.resample(x,max(8,int(len(x)/r)))
def fade(x,a=.004,b=.02):
    x=x.copy(); n=min(S(a),len(x)//2); m=min(S(b),len(x)//2)
    if n: x[:n]*=np.sin(np.linspace(0,np.pi/2,n))**2
    if m: x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2
    return x
def cut(x,a,b,fa=.004,fb=.02): return fade(x[S(a):S(b)],fa,fb)
def trim(x,th=-45,pre=.004,fb=.03):
    e=np.abs(x); t=e.max()*10**(th/20); i=np.flatnonzero(e>t); return fade(x[max(0,i[0]-S(pre)):i[-1]+S(.02)],.002,fb)
def onset(x,th=-26,**k): return trim(x,th,.003,**k) # sharp start, for steps
def strms(x,w=.05):
    n=min(S(w),len(x)); c=np.cumsum(np.r_[0,x**2]); return np.sqrt(((c[n:]-c[:-n])/n).max())
def lev(x,target=-16,ceil=.84):
    x=x-x.mean(); x=x*10**(target/20)/max(strms(x),1e-9); k=.6*ceil; a=np.abs(x); o=a>k; x[o]=np.sign(x[o])*(k+(ceil-k)*np.tanh((a[o]-k)/(ceil-k))); return x
def mix(*parts,n=None): # (signal, gain, start)
    n=n or max(S(p[2] if len(p)>2 else 0)+len(p[0]) for p in parts); o=np.zeros(n)
    for p in parts: a=S(p[2]) if len(p)>2 else 0; k=min(len(p[0]),n-a); o[a:a+k]+=p[0][:k]*p[1]
    return o
unit=lambda x:x/max(strms(x),1e-9)*.1
def mid(x,g=.7,a=230,b=1500): # throat overtones by saturation, so a growl still reads on small speakers
    u=unit(x); return u+unit(bp(np.tanh(u*22),a,b))*g*np.minimum(1,np.sqrt(uniform_filter1d(u**2,2205))/.06)
def env(n,pts): t=np.arange(n)/n; p=np.array(pts,float); return np.interp(t,p[:,0],p[:,1])
def wob(n,hz,lo,hi): # smooth random curve
    k=max(4,int(n/SR*hz)+4); return np.interp(np.linspace(0,k-1,n),np.arange(k),R.uniform(lo,hi,k)) if hz<8 else lp(np.repeat(R.uniform(lo,hi,k),n//k+1)[:n],hz)
def gate(x,depth=.03,over=2.2,lo=900,hi=14000): # spectral gate: lifts a call out of field-recording hiss
    f,t,Z=signal.stft(x,SR,nperseg=1024,noverlap=768); M=np.abs(Z); fl=np.percentile(M,25,axis=1,keepdims=True)*over
    g=np.clip((M-fl)/(M+1e-9),0,1)**1.3; g=signal.convolve2d(g,np.ones((3,5))/15,mode='same'); g=depth*0+np.clip(g*1.25,depth,1); g[(f<lo)|(f>hi)]*=.02
    return signal.istft(Z*g,SR,nperseg=1024,noverlap=768)[1][:len(x)]
def stretch(x,k,win=.25): # paulstretch
    n=S(win)//2*2; w=np.hanning(n); hop=n//4; o=np.zeros(int(len(x)*k)+n); x=np.r_[x,np.zeros(n)]
    for i in range(0,len(o)-n,hop):
        a=int(i/k); s=x[a:a+n]
        if len(s)<n: break
        F=np.abs(np.fft.rfft(s*w)); o[i:i+n]+=np.fft.irfft(F*np.exp(1j*R.uniform(0,6.283,len(F))),n)*w
    return o[n:-n]

# ---- throat model: jittered glottal pulses plus pulse-locked breath noise, through moving formants
def throat(dur,f0,form,breath=.4,jit=.06,shim=.25,sub=.35,drive=1.6,tilt=700):
    n=S(dur); f=env(n,f0)*wob(n,9,1-jit,1+jit); ph=np.cumsum(f)/SR; idx=np.flatnonzero(np.diff(np.floor(ph)))
    e=np.zeros(n); nz=R.standard_normal(n); br=np.zeros(n)
    for j,i in enumerate(idx):
        T=int(SR/f[i]*R.uniform(1-jit,1+jit)); a=R.uniform(1-shim,1)*(1-sub*(j%2)); m=min(T,n-i); u=np.arange(m)/T
        p=np.where(u<.42,np.sin(np.pi*u/.42)**2*u*2.4,0)-np.where((u>=.38)&(u<.6),np.exp(-(u-.38)*28)*1.1,0); e[i:i+m]+=a*p[:m]; br[i:i+m]+=a*np.exp(-u*3.2)
    e=e*1.0+nz*br*breath*.55+nz*breath*.05
    F,t,Z=signal.stft(e,SR,nperseg=1024,noverlap=896); T=t/dur; H=np.ones(Z.shape)
    for c in form: # (freq points, bandwidth, )
        fc=np.interp(T,*np.array(c[0],float).T); bw=c[1]; H*=1/np.sqrt((1-(F[:,None]/fc)**2)**2+(F[:,None]*bw/fc**2)**2+1e-4)**.9*1
        H*=np.sqrt(1+(F[:,None]/fc)**2)**.95
    H*=1/(1+(F[:,None]/tilt)**2)**.55; H/=np.percentile(H,99,axis=0,keepdims=True)
    y=signal.istft(Z*H,SR,nperseg=1024,noverlap=896)[1]; y=np.pad(y,(0,max(0,n-len(y))))[:n]; y/=np.sqrt((y**2).mean())+1e-9
    y=np.tanh(y*.45*drive)/drive; return hp(y,28)
def breathy(dur,form,pts,gain=1): # unvoiced air
    n=S(dur); x=R.standard_normal(n); y=sum(bp(x,max(60,f-b),f+b)*g*30/np.sqrt(b) for f,b,g in form)*env(n,pts)*wob(n,14,.7,1); return unit(y)*gain
def shape(x,n,pts): x=np.resize(x,n) if len(x)<n else x[:n]; return x*env(n,pts)

CLIPS={}; put=lambda sheet,pool,x,t=-16,c=.84:CLIPS.setdefault(sheet,[]).append((pool,lev(x,t,c)))

# ================= FOLEY
for i in range(10): x=onset(src(f'r/footstep0{i}'),-22,fb=.05); put('foley','boot',hp(x,45),-17)
for i in (0,1,2,4): put('foley','grass',hp(onset(src(f'i/footstep_grass_00{i}'),-34,fb=.06),70),-20)
for i in range(5): put('foley','crunch',hp(trim(src(f'i/footstep_snow_00{i}'),-30),90),-19)
for i in (1,2,3,4): put('foley','stone',hp(onset(src(f'i/footstep_concrete_00{i}'),-34),50)*1,-17)
for i in (0,1,3): put('foley','woodstep',mix((hp(onset(src(f'i/footstep_wood_00{i}'),-34),55),1),(rate(src(f'i/impactWood_medium_00{i}'),.85),.35)),-17)
# leaf pieces: short crunches from longer rustles, chosen at local energy peaks
def grains(x,k,w,gap):
    e=np.convolve(np.abs(x),np.ones(S(.03))/S(.03),'same'); e[:S(.02)]=0; e[-S(w):]=0; o=[]
    for _ in range(k):
        i=int(e.argmax()); 
        if e[i]<=0: break
        a=max(0,i-S(w*.3)); o.append(fade(x[a:a+S(w)],w*.15,w*.5)); e[max(0,i-S(gap)):i+S(gap)]=0
    return o
for n,k in ((2,2),(3,2),(4,4),(5,3),(1,2)):
    for g in grains(hp(src(f'o/leaves-{n}'),160),k,.24,.2): put('foley','leaf',g,-18)
for n,a,b in ((1,0,.84),(3,0,.8),(4,.9,1.9),(5,.3,1.25)): put('foley','brush',hp(cut(src(f'o/leaves-{n}'),a,b,.06,.2),180),-18)
t1,t2=src('o/twig_snap-1'),src('o/twig_snap-2')
put('foley','twig',trim(t1,-30),-15,.9); put('foley','twig',trim(t2,-30),-15,.9)
put('foley','twig',mix((rate(trim(t1,-30),.72),1),(rate(cut(t2,.4,.55),.8),.6,.05)),-15,.9); put('foley','twig',mix((rate(cut(t2,.4,.59),.65),1),(rate(cut(t1,.12,.33),1.2),.35,.03),(src('o/wood_chop-2'),.25)),-15,.9)
put('foley','tick',cut(t1,.1,.16),-22); put('foley','tick',cut(t1,.18,.25),-22); put('foley','tick',cut(t2,.42,.48),-22); put('foley','tick',cut(t2,.25,.33),-22)
for n in (1,3,4,5): put('foley','squish',lp(rate(src(f'o/squish-{n}'),.72),4200),-18)
put('foley','squish',lp(cut(src('o/squish-2'),0,.46),6000),-18)
s3=src('o/splash-3'); put('foley','wade',cut(src('o/splash-2'),0,.55,.01,.2),-18); put('foley','wade',cut(src('o/splash-5'),0,.58,.01,.2),-18)
put('foley','wade',cut(src('o/swim-1'),.18,.5,.02,.1),-19); put('foley','wade',lp(cut(s3,.35,.85,.08,.2),7000),-18); put('foley','wade',lp(cut(s3,1.6,2.2,.06,.3),6000),-19)
put('foley','splash',mix((s3,1),(rate(src('o/splash-4'),.6),.5,.1)),-15); put('foley','splash',mix((rate(cut(s3,.5,2.2,.01,.4),1.25),1),(src('o/splash-1'),.5)),-15)
for r in (1.,.78): put('foley','plop',mix((rate(src('o/splash-4'),r),1),(cut(src('o/splash-1'),.02,.25),.3,.06)),-17)
for n in (1,2,3,4): put('foley','cloth',hp(trim(src(f'r/cloth{n}'),-30,fb=.06),140),-20)
for a in ('r/handleSmallLeather','r/handleSmallLeather2'): put('foley','gear',hp(trim(src(a),-34),160),-20)
put('foley','gear',hp(cut(src('r/clothBelt2'),.0,.4),200),-22)
for n in (0,1,2,3): put('foley','pad',lp(src(f'i/impactSoft_medium_00{n}'),900),-17)
for n in (0,2): put('foley','thud',mix((src(f'i/impactSoft_heavy_00{n}'),1),(lp(src(f'i/impactPunch_medium_00{n//2}'),1500),.5)),-15)
put('foley','knock',src('o/wood_chop-4'),-16); put('foley','knock',mix((src('i/impactWood_medium_000'),1),(src('o/wood_chop-2'),.5)),-16); put('foley','knock',src('o/wood_chop-5'),-16)
def clack(f): # small stone on stone: dense, very short, inharmonic
    n=S(.09); t=np.arange(n)/SR; y=sum(np.sin(6.283*q*f*t+R.uniform(0,6))*np.exp(-t*k)*g for q,k,g in ((1,140,1),(1.63,210,.7),(2.41,280,.5),(3.7,400,.35))); return y+hp(R.standard_normal(n),1500)*np.exp(-t*600)*.9
for f in (1450,1900,1650): put('foley','rock',mix((clack(f),.5),(hp(onset(src('i/footstep_concrete_001'),-34),80),.7),(clack(f*1.13),.16,R.uniform(.07,.11))),-18)
put('foley','swish',src('o/whoosh-2'),-20); put('foley','swish',src('o/whoosh-5'),-20)
put('foley','drip',cut(src('f/drip-2'),2.68,2.95,.002,.1),-24); 
d3=hp(src('f/drip-3'),500)
for i in signal.find_peaks(np.abs(d3),height=np.abs(d3).max()*.3,distance=S(.4))[0][:4]: put('foley','drip',fade(d3[max(0,i-S(.01)):i+S(.14)],.002,.08),-24)
put('foley','wing',src('o/wing_flap-2'),-19)
put('foley','ui',src('u/click1'),-22); put('foley','ui',src('n/tick_001'),-24); put('foley','uiSwitch',src('u/switch1'),-22); put('foley','uiLatch',src('r/metalLatch'),-20); put('foley','uiMetal',src('r/metalClick'),-20); put('foley','uiDrop',src('r/dropLeather'),-18)
hb=src('o/heartbeat-2'); e=np.abs(hp(hb,30)); pk=signal.find_peaks(np.convolve(e,np.ones(1500)/1500,'same'),distance=S(.18),height=.02)[0]; print('heart peaks',pk/SR)
def beat(a,b,r): x=rate(cut(hb,a,b,.004,.06),r); x=x/np.abs(x).max(); y=np.tanh(x*2.6); return lp(x*.8+bp(y,90,420)*.75,700) # odd harmonics so small speakers carry it
put('foley','lub',beat(.27,.52,1),-14); put('foley','dub',beat(1.17,1.42,1.12),-15)
# human breath: exhales from the recording, inhales are exhales reversed and tightened
b3=hp(src('o/breath-3'),260,4); e=np.convolve(np.abs(hp(b3,600)),np.ones(2000)/2000,'same'); pk=signal.find_peaks(e,distance=S(.7),height=e.max()*.35)[0]; print('breath peaks',pk/SR)
for i in pk[:3]:
    x=fade(b3[max(0,i-S(.28)):i+S(.4)],.09,.22); put('foley','exhale',lp(x,7500),-20); put('foley','inhale',hp(lp(fade(rate(x[::-1],1.18),.2,.05),9000),500),-21)

# ================= LIFE
for n,cuts in (('bird-1',((.0,2.15),(2.15,3.9))),('bird-2',((0,2.1),(3.4,5))),('bird-3',((0,2.0),(1.95,3.48))),('bird-4',((0,1.73),))):
    y=gate(src('o/'+n))
    for a,b in cuts: put('life','bird',trim(cut(y,a,b,.02,.1),-38,fb=.1),-18)
b5=gate(src('o/bird-5'),lo=1400,over=1.6)
for a,b in ((.4,1.25),(1.6,2.73)): put('life','bird',cut(b5,a,b,.04,.15),-18)
for n in (1,2,3,4): put('life','frog',hp(trim(gate(src(f'o/frog-{n}'),lo=250,over=1.3),-32,fb=.08),260),-18)
o1=src('f/owl-1'); put('life','far',gate(cut(o1,.2,1.6,.05,.3),lo=350,over=1.5),-18); put('life','far',hp(fade(gate(src('f/monkey-1'),lo=330,over=1.5),.2,.6),330),-17)

# ================= BEASTS
p2,p3,p4=(trim(src(f'f/pig-{i}')) for i in (2,3,4)); r1,r2,r3=(src(f'o/roar-{i}') for i in (1,2,3)); r4=src('o/roar-4')
F=lambda *a:[(0,a[0]),(.5,a[1]),(1,a[2])]
def growl(d,f0,open_,seed_layers,breath=.5,**k): # layered: model body + slowed recordings under one contour
    g=throat(d,f0,[(F(230,230+260*open_,240),130),(F(640,700+420*open_,640),220),(F(1500,1650,1450),380),(F(2700,2900,2600),600)],breath=breath,**k); n=len(g); o=unit(g)
    for x,r,a in seed_layers: y=rate(x,r); y=np.r_[y,y[::-1]] if len(y)<n else y; o=o+unit(shape(hp(y,45),n,[(0,1),(1,1)]))*a
    return mid(peakq(o,90,2,.8),.75)
E1=[(0,0),(.12,.5),(.4,1),(.62,.85),(.85,.45),(1,0)]
def G(d,*a,e=E1,**k): x=growl(d,*a,**k); return x*env(len(x),e)
put('beasts','cat_growl',G(2.3,[(0,46),(.4,58),(1,40)],.25,((p2,.42,.5),(r2,.8,.55)),sub=.5),-15)
put('beasts','cat_growl',G(1.9,[(0,52),(.3,66),(1,44)],.45,((p4,.45,.45),(r3,.85,.5)),e=[(0,0),(.08,.7),(.3,1),(.5,.7),(.68,.95),(1,0)],sub=.4),-15)
put('beasts','cat_growl',G(2.6,[(0,38),(.5,50),(1,36)],.1,((r2,.62,.7),(p2,.36,.35)),e=[(0,0),(.25,.7),(.5,1),(.75,.7),(1,0)],sub=.55),-15)
# idle: slow nasal breath and the soft puffing of a relaxed or curious big cat
def chuff(k):
    ps=[]; t=.05
    for i in range(k):
        d=R.uniform(.085,.11); y=throat(d,[(0,70),(1,55)],[(F(260,300,250),140),(F(900,1000,900),300),(F(2100,2200,2000),600)],breath=1.6,jit=.1); y=unit(y)+breathy(d,((700,350,1),(1900,700,.6)),[(0,0),(.2,1),(1,0)],.8); ps.append((y*env(len(y),[(0,0),(.12,1),(.5,.6),(1,0)]),R.uniform(.7,1),t)); t+=R.uniform(.13,.17)
    return mix(*ps)
def catbreath(d,f=1): return breathy(d,((300*f,120,.9),(820*f,300,1),(1900*f,700,.45)),[(0,0),(.3,1),(.55,.7),(1,0)])
put('beasts','cat_idle',mix((chuff(5),1),(catbreath(.9),.35,.7)),-18); put('beasts','cat_idle',mix((catbreath(.75,1.15),.6),(catbreath(1.1,.85),1,.85),(G(1.1,[(0,34),(1,30)],0,((r2,.6,.6),)),.3,.8)),-20)
put('beasts','cat_alert',mix((unit(rate(src('o/breath-1'),.62))*env(int(len(src('o/breath-1'))/.62)+0,[(0,1),(1,1)])[:len(rate(src('o/breath-1'),.62))],1),(G(1.2,[(0,56),(.3,72),(1,48)],.3,((p3,.5,.5),),e=[(0,0),(.1,1),(.5,.6),(1,0)]),.8,.32)),-16)
put('beasts','cat_alert',G(.95,[(0,60),(.25,95),(1,52)],.7,((p3,.55,.6),(r1,.9,.5)),e=[(0,0),(.06,1),(.35,.75),(1,0)],breath=.9),-15)
def bark(d,hi,o=1.): return G(d,[(0,hi*.7),(.2,hi),(1,hi*.55)],o,((p4,.6,.7),(r1,1.05,.6)),e=[(0,0),(.07,1),(.4,.8),(.7,.35),(1,0)],breath=.95,jit=.13,drive=2.4)
def saw(k): # the jaguar's rasping "sawing": hoarse out-strokes, weaker in-strokes, swelling then dying off
    ps=[]; t=.03
    for i in range(k):
        a=np.interp(i/(k-1),[0,.35,.7,1],[.45,1,.9,.4]); d=R.uniform(.24,.29)
        y=unit(throat(d,[(0,78),(.3,92),(1,58)],[(F(330,460,320),140),(F(880,1050,860),240),(F(1900,2050,1800),420),(F(3000,3100,2900),700)],breath=.9,jit=.12,sub=.5,drive=2.2)); q=rate(p2,.55); s=int(R.uniform(0,max(1,len(q)-S(d)))); z=unit(q[s:s+S(d)]); m=min(len(y),len(z)); y=y[:m]+z[:m]*.7
        ps.append((y*env(m,[(0,0),(.14,1),(.5,.8),(1,0)]),a,t)); t+=d+.02; w=breathy(.17,((650,260,1),(1500,500,.7)),[(0,0),(.4,1),(1,0)]); ps.append((w,a*.33,t)); t+=.17+R.uniform(.03,.06)
    return mix(*ps)
put('beasts','cat_roar',saw(7),-13)
rr=G(2.4,[(0,70),(.18,128),(.45,112),(1,48)],1.3,((r1,.92,.6),(r2,.8,.7),(p4,.4,.5)),e=[(0,0),(.05,.6),(.18,1),(.5,.8),(.75,.35),(1,0)],breath=.75,jit=.1,drive=2.6); put('beasts','cat_roar',rr,-12)
put('beasts','cat_chase',mix((bark(.62,120),1),(bark(.5,105,.8),.8,.68),(catbreath(.4,1.2),.5,1.2)),-13); put('beasts','cat_chase',mix((bark(.9,135,1.2),1),(catbreath(.35,1.3),.6,.92),(bark(.45,100,.6),.7,1.2)),-13)
def crunch(r): return mix((rate(src('o/eat-4'),r),1),(rate(src('o/eat-2'),r*.9),.8,.12),(lp(rate(src('o/squish-1'),.6),3000),.8,.05))
put('beasts','cat_bite',mix((bark(.7,125,1.1),.12/.1),(crunch(.62),1.1,.22),(src('i/impactPunch_heavy_000'),.9,.2),(G(1.2,[(0,60),(1,42)],.2,((p2,.42,.6),)),.6,.75)),-12)
hs=[rate(src(f'o/hiss-{i}'),.42) for i in (1,2,3)]
def hiss(d,r,cf,pts,fl=.5): x=stretch(rate(src('o/hiss-2'),r),d/(.87/r)*1.25,.06); n=min(S(d),len(x)); x=x[:n]; x=bp(x,cf*.35,min(cf*2.6,15000),1)*env(n,pts)*(1-fl+fl*wob(n,18,0,1)); return unit(x)
H1=[(0,0),(.1,.7),(.3,1),(.6,.75),(1,0)]
put('beasts','cai_idle',mix((unit(lp(cut(src('o/bubbles-1'),.3,1.7,.1,.4),1200)),1),(hiss(1.3,.35,900,H1),.35,.2)),-20)
put('beasts','cai_alert',mix((hiss(1.7,.4,1500,H1),1),(G(1.5,[(0,27),(1,24)],0,((r2,.5,.5),)),.45,.1)),-17)
def bellow(d,pts,f=27): x=throat(d,[(0,f),(.4,f*1.25),(1,f*.85)],[(F(120,150,120),60),(F(310,380,300),130),(F(690,800,680),240),(F(1500,1600,1400),500)],breath=.55,jit=.05,sub=.15,drive=2.6,tilt=420); y=rate(r3,.55); n=len(x); return mid(peakq(unit(x)+unit(shape(y,n,[(0,1),(1,1)]))*.6,75,1,.8),1.05,210,1100)*env(n,pts)
put('beasts','cai_growl',bellow(2.2,[(0,0),(.2,.8),(.5,1),(1,0)]),-15); put('beasts','cai_roar',mix((bellow(2.6,[(0,0),(.12,.8),(.35,1),(.7,.8),(1,0)],31),1),(hiss(1.0,.4,1300,H1),.4,2.2)),-13)
put('beasts','cai_chase',mix((unit(cut(s3,.5,2.1,.01,.5)),1),(hiss(1.1,.45,1800,H1),.8,.15),(bellow(.9,[(0,0),(.1,1),(1,0)],36),.7,.1)),-13)
snap=mix((src('o/wood_chop-3'),1),(src('i/impactPlank_medium_000')[:S(.4)],.9),(rate(src('o/clap-2'),.6),.7),(src('i/impactPunch_heavy_001'),.7,.01))
put('beasts','cai_bite',mix((unit(snap),1.5,.02),(unit(s3),.6,.05),(unit(crunch(.5)),.6,.16)),-11,.9)
def slither(d,q): # scales over wet litter: overlapping leaf grains under a slow push-and-glide contour
    n=S(d); o=np.zeros(n+S(.4)); pool=[hp(src(f'o/leaves-{i}'),200) for i in (1,3,4,5)]
    for _ in range(int(d*42)):
        p=pool[R.integers(4)]; w=S(R.uniform(.08,.22)); a=R.integers(0,len(p)-w-1); i=R.integers(0,n); o[i:i+w]+=unit(p[a:a+w])*np.hanning(w)*R.uniform(.2,1)
    o=o[:n]; return lp(hp(o,240),3600)*env(n,q)
SL=[(0,0),(.15,.8),(.3,.4),(.5,1),(.65,.45),(.82,.85),(1,0)]
put('beasts','ana_idle',slither(2.4,SL),-21); put('beasts','ana_alert',mix((hiss(2.1,.62,3300,H1,.35),1),(slither(1.2,SL),.35)),-17)
put('beasts','ana_growl',hiss(2.5,.5,2300,[(0,0),(.25,.8),(.5,1),(.7,.5),(.85,.7),(1,0)],.4),-16); put('beasts','ana_roar',mix((hiss(1.8,.7,3600,[(0,0),(.05,1),(.4,.8),(1,0)],.3),1),(breathy(1.6,((450,200,1),(1100,400,.8)),H1),.5)),-14)
put('beasts','ana_chase',mix((slither(1.7,[(0,0),(.08,1),(.4,.7),(.6,1),(1,0)]),1),(hiss(1.0,.72,3600,H1,.3),.8,.25)),-14)
put('beasts','ana_bite',mix((hiss(.35,.8,4200,[(0,0),(.4,1),(1,.2)],.1),1),(unit(src('i/impactPunch_medium_000')),1.3,.2),(unit(lp(rate(src('o/squish-3'),.6),3000)),1.1,.24),(unit(crunch(.55)),.5,.3),(unit(slither(1.3,SL)),.6,.35)),-12)
put('beasts','pant',mix((catbreath(.3,1.2),1),(catbreath(.24,1.5),.55,.33)),-20); put('beasts','pant',mix((catbreath(.34,1.05),1),(catbreath(.26,1.35),.55,.37)),-20)
# thunder: recording slowed for size, a model of the long rolling tail
th=src('o/thunder-1'); n=S(6.5); roll=lp(np.cumsum(R.standard_normal(n))*0+R.standard_normal(n),160)*env(n,[(0,0),(.03,.6),(.12,1),(.3,.55),(.6,.3),(1,0)])*wob(n,5,.15,1)
put('beasts','thunder',lp(mix((unit(rate(th,.72)),1),(unit(th),.6),(unit(roll),.7,.1)),6000)*1,-12)
# outboard: two-cylinder two-stroke at idle, exhaust through water
def motor(n,rpmf,rough=.12):
    o=np.zeros(n+S(.2)); ph=0; i=0; j=0
    while i<n:
        T=SR/rpmf(i/SR); a=R.uniform(1-rough*2,1)*(1 if j%2 else .82); m=S(.075); t=np.arange(m)/SR; f=R.uniform(.96,1.04)
        o[i:i+m]+=a*(np.sin(6.283*88*f*t)*np.exp(-t*38)+.7*np.sin(6.283*205*f*t+.5)*np.exp(-t*60)+.42*np.sin(6.283*470*f*t)*np.exp(-t*95)+R.standard_normal(m)*np.exp(-t*85)*.42); i+=int(T*R.uniform(1-rough*.4,1+rough*.4)); j+=1
    return np.tanh(o[:n]*.8)
idleRaw=motor(S(5.2),lambda t:33); bub=np.resize(hp(src('o/bubbles-1'),120),len(idleRaw)); idle=unit(lp(idleRaw,3800))+unit(bub)*.38+unit(bp(R.standard_normal(len(idleRaw)),900,3400))*.12*wob(len(idleRaw),30,.6,1)
def pull(): x=src('o/zipper-1'); y=rate(cut(x,.5,.95,.02,.08),.62); return unit(y)
rev=motor(S(1.9),lambda t:np.interp(t,[0,.12,.5,1.1,1.9],[14,26,72,46,33])); rev=unit(lp(rev,4200))*env(len(rev),[(0,.3),(.1,.9),(.35,1.1),(.7,.95),(1,1)])
cough=unit(motor(S(.35),lambda t:np.interp(t,[0,.35],[22,9])))*env(S(.35),[(0,1),(.6,.7),(1,0)])
start=mix((pull(),.6,.02),(cough,.55,.55),(pull(),.7,1.35),(rev,1,1.85)); start[-S(.5):]*=np.linspace(1,0,S(.5)); put('beasts','engineStart',start,-14)

# ================= LOOPS
def loop(x,L,xf=1.2): # equal-power self-crossfade: result has period L
    n,m=S(L),S(xf); assert len(x)>=n+m,(len(x)/SR,L,xf); y=x[:n].copy(); u=np.linspace(0,np.pi/2,m); y[:m]=x[:m]*np.sin(u)+x[n:n+m]*np.cos(u); return y
LOOPS={}
f1=src('o/forest-1'); LOOPS['birds']=(lev(hp(loop(f1,12.4,2.4),900),-19),12.4,'80k')
LOOPS['crickets']=(lev(hp(loop(src('o/crickets-2')[S(1):],9.,3),2400),-20),9.,'64k')
r=src('o/rain-1')[S(3.2):S(14.6)]; LOOPS['rain']=(lev(hp(loop(r,9.5,1.8),90),-18),9.5,'80k')
w2=src('o/water_flow-2'); LOOPS['river']=(lev(hp(loop(w2,7.2,1.4),70),-18),7.2,'72k')
w1=src('o/water_flow-1'); LOOPS['lap']=(lev(hp(loop(w1,2.8,.7),150),-19),2.8,'80k')
n=S(10); lf=np.zeros(n+S(1)); pool=[hp(src(f'o/leaves-{i}'),300) for i in (1,2,3,4,5)]
for _ in range(900): p=pool[R.integers(5)]; w=S(R.uniform(.15,.5)); w=min(w,len(p)-2); a=R.integers(0,len(p)-w-1); i=R.integers(0,n); lf[i:i+w]+=unit(p[a:a+w])*np.hanning(w)*R.uniform(.1,1)**2
LOOPS['leaves']=(lev(lp(loop(lf[S(.5):],8.,1.2),6500),-20),8.,'64k')
sc=stretch(hp(rate(src('r/creak1'),.4),60),7,.35); sc2=stretch(hp(rate(src('o/chain-1'),.3),60),4,.4); m=S(10); sc=np.resize(sc,m); sc2=np.resize(sc2,m); ev=lambda q:q/(np.sqrt(uniform_filter1d(q**2,S(1.2)))+.02*np.abs(q).max()); sx=ev(bp(sc,90,1400))+ev(bp(sc2,150,1800))*.5; LOOPS['scrape']=(lev(loop(sx,8.,1.8),-20),8.,'48k')
LOOPS['engine']=(lev(loop(idle,4.,.03),-16),4.,'64k')

# ================= WRITE
def wav(p,x):
    with wave.open(p,'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x+R.uniform(-.5,.5,len(x))/32768,-1,1)*32767).astype('<i2').tobytes())
def mp3(name,x,br):
    p=f'{KEEP}/{name}.wav'; wav(p,x); subprocess.run(['ffmpeg','-v','error','-y','-i',p,'-map_metadata','-1','-c:a','libmp3lame','-ac','1',*(['-q:a',br[1:]] if br[0]=='q' else ['-b:a',br]),f'{OUT}/{name}.mp3'],check=True)
man={'mark':.05,'sprites':{},'loops':{}}
for sheet,items in CLIPS.items():
    buf=[np.zeros(S(.15))]; buf[0][S(.05)]=.9; t=.15; tab=[]
    for pool,x in items: x=fade(x,.001,.01); tab.append([pool,round(t,5),round(len(x)/SR,4)]); wav(f'{KEEP}/{sheet}_{pool}_{sum(q[0]==pool for q in tab)}.wav',x); g=S(.06)+(-len(x)-S(.06))%16; buf+=[x,np.zeros(g)]; t+=(len(x)+g)/SR
    mp3(sheet,np.concatenate(buf+[np.zeros(S(.1))]),{'foley':'q5','life':'q5','beasts':'q6'}[sheet]); man['sprites'][sheet]=tab
for k,(x,L,br) in LOOPS.items(): n=S(L); x=x[:n]; mp3(k,np.r_[x,np.resize(x,S(.3))],br); man['loops'][k]=n/SR
os.makedirs(f'{ROOT}/js/audio',exist_ok=True)
with open(f'{ROOT}/js/audio/manifest.js','w') as f: f.write('// Generated by dev/audio/build.py. Do not edit. sprites: [pool, start s, length s]; loops: period in seconds.\nexport default '+json.dumps(man,separators=(',',':'))+';\n')
json.dump(sorted(used),open('/tmp/au/used.json','w')); tot=0
for f in sorted(os.listdir(OUT)): s=os.path.getsize(f'{OUT}/{f}'); tot+=s; print(f'{f:16s}{s/1024:8.1f} KB')
print('total',round(tot/1024),'KB', {k:round(sum(len(x) for _,x in v)/SR,1) for k,v in CLIPS.items()})
