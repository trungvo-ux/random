# DSP helpers for build.py: loading, filters, K-weighted loudness, onset cutting, modal synthesis.
import os, sys, numpy as np
from scipy import signal
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from an import load, SR, db
S=lambda t:int(round(t*SR)); R=np.random.default_rng(1603)
KIT='/opt/jungle/src/game-sound-effects/package/public/sounds/'; LIB='/opt/jungle/src/audio-extra/com.mavrodiev.asset-library/package/Sounds/'; ZI='/opt/jungle/src/audio-extra/_kition_resource-instruments-zither/package/instruments/zither/zither'
VS='/opt/jungle/src/audio-extra/_minicut_music-samples-2/package/'
ALIAS={'o':'opengameart','f':'freesound','i':'impact-sounds','r':'rpg-audio','u':'ui-audio','n':'interface-sounds','s':'sci-fi-sounds'}; used=set(); cache={}
def src(n):
    if n not in cache:
        k,f=n.split('/',1); p=LIB+f+'.ogg' if k=='L' else KIT+ALIAS[k]+'/'+f+'.mp3'; used.add(n); cache[n]=load(p)
    return cache[n].copy()
def bq(x,kind,fc,o=2):
    fc=np.minimum(np.array(fc,float),SR*.47); return signal.sosfilt(signal.butter(o,fc/(SR/2),kind,output='sos'),x)
hp=lambda x,f,o=2:bq(x,'highpass',f,o); lp=lambda x,f,o=2:bq(x,'lowpass',f,o); bp=lambda x,a,b,o=2:bq(x,'bandpass',(a,b),o)
def peakq(x,f,g,q=1.):
    A=10**(g/40); w=2*np.pi*f/SR; a=np.sin(w)/2/q; c=np.cos(w); b=[1+a*A,-2*c,1-a*A]; d=[1+a/A,-2*c,1-a/A]; return signal.lfilter(np.array(b)/d[0],np.array(d)/d[0],x)
rate=lambda x,r:signal.resample(x,max(16,int(len(x)/r)))
def fade(x,a=.0005,b=.02):
    x=x.copy(); n=min(S(a),len(x)//2); m=min(S(b),len(x)//2)
    if n: x[:n]*=np.linspace(0,1,n)
    if m: x[-m:]*=np.cos(np.linspace(0,np.pi/2,m))**2
    return x
cut=lambda x,a,b,fa=.001,fb=.03:fade(x[S(a):S(b)],fa,fb)
def onset(x,th=-28,pre=.0008,end=-48,fb=.03): # sharp start, tail trimmed where it falls under `end`
    e=np.abs(x); m=e.max(); i=np.flatnonzero(e>m*10**(th/20)); j=np.flatnonzero(e>m*10**(end/20)); return fade(x[max(0,i[0]-S(pre)):j[-1]+S(.01)],.0004,fb)
def hits(x,n,gap=.12,lo=60,th=.12): # positions of the n strongest attacks, in time order
    y=np.abs(hp(x,lo)); e=np.convolve(y,np.ones(S(.004))/S(.004),'same'); d=np.maximum(0,e-np.convolve(e,np.ones(S(.03))/S(.03),'full')[:len(e)]); p,_=signal.find_peaks(d,distance=S(gap),height=d.max()*th); p=p[np.argsort(-d[p])[:n]]; return np.sort(p)
def slices(x,n,dur,gap=.12,pre=.004,fb=.05,**k): o=[x[max(0,i-S(pre)):i+S(dur)] for i in hits(x,n,gap,**k)]; return [onset(s,fb=fb) for s in o if len(s)>S(dur*.5)]
def mix(*parts,n=None): # (signal, gain, start s)
    n=n or max(S(p[2] if len(p)>2 else 0)+len(p[0]) for p in parts); o=np.zeros(n)
    for p in parts:
        a=S(p[2]) if len(p)>2 else 0; k=min(len(p[0]),n-a)
        if k>0: o[a:a+k]+=p[0][:k]*p[1]
    return o
def pk(x): return x/max(np.abs(x).max(),1e-9)
def noise(d): return R.standard_normal(S(d))
def tt(d): return np.arange(S(d))/SR
def env(n,pts): t=np.arange(n)/n; p=np.array(pts,float); return np.interp(t,p[:,0],p[:,1])
def wob(n,hz,lo,hi): k=max(4,int(n/SR*hz)+4); return np.interp(np.linspace(0,k-1,n),np.arange(k),R.uniform(lo,hi,k))
# K weighting (BS.1770, designed for this rate) and the loudest window: `kl` in LUFS-like dB
def kw(x):
    def sh(f0,G,Q): K=np.tan(np.pi*f0/SR); V=10**(G/20); Vb=V**.4996667741545416; a=1+K/Q+K*K; return [(V+Vb*K/Q+K*K)/a,2*(K*K-V)/a,(V-Vb*K/Q+K*K)/a],[1,2*(K*K-1)/a,(1-K/Q+K*K)/a]
    b,a=sh(1681.974450955533,3.999843853973347,.7071752369554196); y=signal.lfilter(b,a,x); K=np.tan(np.pi*38.13547087602444/SR); Q=.5003270373238773; d=1+K/Q+K*K; return signal.lfilter([1,-2,1],[1,2*(K*K-1)/d,(1-K/Q+K*K)/d],y)
def kl(x,w=.1): # x mono or (n,2)
    x=x if x.ndim>1 else x[:,None]; n=S(w); p=0
    for c in range(x.shape[1]): q=np.cumsum(np.r_[np.zeros(n),kw(x[:,c])**2,np.zeros(n)]); p=p+(q[n:]-q[:-n])/n
    return -.691+10*np.log10(max(p.max(),1e-12))
def modes(d,fs,q=1,start=None): # [(freq, decay per s, gain)]
    t=tt(d); return sum(g*np.sin(2*np.pi*f*t+R.uniform(0,.4))*np.exp(-t*k*q) for f,k,g in fs)
def centroid(x): X=np.abs(np.fft.rfft(x))**2; f=np.fft.rfftfreq(len(x),1/SR); return (X*f).sum()/X.sum()
def t20(x): # time for the envelope to fall 20 dB from its peak
    n=S(.004); e=np.convolve(x**2,np.ones(n)/n,'same'); i=e.argmax(); j=np.flatnonzero(e[i:]>e[i]*.01); return j[-1]/SR
def tilt(x,cen,lim=1.6): # bend the spectrum (100 Hz..6 kHz) until its energy centroid sits at `cen`, so every sound keeps its place on a phone speaker too
    n=(len(x)+SR//10+4095)//4096*4096; X=np.fft.rfft(x,n); f=np.fft.rfftfreq(n,1/SR); u=np.log2(np.clip(f,100,6000)/800); P=np.abs(X)**2; a,b=-lim,lim
    for _ in range(24):
        s=(a+b)/2; Q=P*2**(2*s*u); c=(Q*f).sum()/Q.sum(); a,b=(s,b) if c<cen else (a,s)
    return np.fft.irfft(X*2**(s*u),n)[:len(x)]
