# Analysis: python an.py out.png file... -> sheet of log-frequency spectrograms + waveform envelopes, prints peak/RMS/etc.
import sys, subprocess, numpy as np
from scipy import signal
from PIL import Image, ImageDraw
SR = 44100
def load(f, ch=1):
    b = subprocess.run(['ffmpeg','-v','error','-i',f,'-ac',str(ch),'-ar',str(SR),'-f','f32le','-'],capture_output=True,check=True).stdout
    a = np.frombuffer(b,np.float32).astype(np.float64); return a if ch==1 else a.reshape(-1,ch)
db = lambda v: 20*np.log10(max(v,1e-9))
def stats(x):
    p=np.abs(x).max(); X=np.abs(np.fft.rfft(x*np.hanning(len(x))))**2; f=np.fft.rfftfreq(len(x),1/SR); c=(X*f).sum()/X.sum()
    return dict(dur=len(x)/SR,peak=db(p),rms=db(np.sqrt((x**2).mean())),centroid=c)
def tile(x,name,w=300,h=170):
    n=2048 if len(x)>SR else 1024; x=np.pad(x,(0,max(0,n-len(x)))); hop=max(1,(len(x)-n)//w) or 1
    f,t,S=signal.spectrogram(x,SR,nperseg=n,noverlap=n-min(hop,n),scaling='spectrum') ; S=10*np.log10(S+1e-12)
    fy=np.geomspace(18000,40,h-40); r=np.clip(np.searchsorted(f,fy),1,len(f)-1); c=np.linspace(0,S.shape[1]-1,w).astype(int); T=S[r][:,c]
    top=S.max(); v=np.clip((T-top+75)/75,0,1); im=np.zeros((h,w,3),np.uint8)
    im[12:h-28]=np.stack([255*v**.7,255*v**1.8,255*(.25*np.sin(v*3.14)+v**5)],-1).clip(0,255)
    e=np.array([np.abs(s).max() if len(s) else 0 for s in np.array_split(x,w)]); 
    for i,q in enumerate(e): k=int(min(1,q)*13); im[h-14-k:h-13+k,i]=(120,220,160)
    I=Image.fromarray(im); d=ImageDraw.Draw(I); d.text((2,0),name,fill='white')
    for hz in (100,1000,5000): y=12+int(np.interp(-hz,-fy,np.arange(len(fy)))); d.line((0,y,5,y),fill='cyan')
    return I
if __name__=='__main__':
    T=[]
    for f in sys.argv[2:]:
        x=load(f); s=stats(x); n='/'.join(f.split('/')[-1:]).replace('.mp3','').replace('.wav',''); print(f"{n:28s} {s['dur']:6.2f}s pk {s['peak']:6.1f} rms {s['rms']:6.1f} cen {s['centroid']:6.0f}"); T.append(tile(x,f"{n} {s['dur']:.1f}s c{s['centroid']:.0f}"))
    c=5; W,H=T[0].size; o=Image.new('RGB',(c*(W+4),-(-len(T)//c)*(H+4)),(60,60,60))
    for i,t in enumerate(T): o.paste(t,(i%c*(W+4),i//c*(H+4)))
    o.save(sys.argv[1])
