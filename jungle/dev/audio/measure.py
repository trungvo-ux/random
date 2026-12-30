# Levels of the rendered WAVs: integrated LUFS, true peak, and the loudest 400 ms of each scripted event
import sys,subprocess,re,numpy as np
from an import load,SR,db
D='/tmp/au/out/'
def lufs(f):
    e=subprocess.run(['ffmpeg','-hide_banner','-nostats','-i',f,'-af','ebur128=peak=true','-f','null','-'],capture_output=True,text=True).stderr; e=e[e.rindex('Summary'):]; return float(re.search(r'I:\s+(\S+)',e)[1]),float(re.search(r'Peak:\s+(\S+)',e)[1])
EV={'step-crouch':(1.5,'litter dirt moss mud wood rock water'),'step-walk':(1.5,'litter dirt moss mud wood rock water'),'step-run':(1.5,'litter dirt moss mud wood rock water'),'step-animal':(2,'2m 6m 12m 25m'),**{f'call-{s}':(4,'idle alert growl roar chase bite') for s in ('jaguar','panther','caiman','anaconda')},'foley':(1.5,'rustle.2 rustle1 twig splash.2 splash1 throw i-litter i-rock i-wood i-water i-mud'),'ui':(1,'hover click open pickup install deny alert'),'pan':(4,'left(+X) right(-X) far60'),'amb-hunted':(4,'0 4 8 12 16 20 24'),'amb-calm':(6,'0 6 12 18'),'stealth':(4,'bed bed crouch+ walk+ jag-step12m growl25m'),'body':(4,'0 4 8 12')}
import os
for n in sorted(os.listdir(D)):
    f=D+n; n=n[:-4]; x=load(f,2); L,P=lufs(f); jump=np.abs(np.diff(x,axis=0)).max(); print(f'{n:14s} LUFS {L:6.1f}  TP {P:5.1f}  maxstep {jump:.2f}  crest {db(np.abs(x).max())-db(np.sqrt((x**2).mean())):.1f}')
    if n in EV:
        w,names=EV[n]; o=[]
        for i,k in enumerate(names.split()):
            s=x[int(i*w*SR):int((i+1)*w*SR)]; m=(s**2).mean(1); c=np.cumsum(np.r_[0,m]); q=int(.4*SR); r=10*np.log10(((c[q:]-c[:-q])/q).max()+1e-12); o.append(f'{k} {r:.0f}'+(f' L-R{db(np.sqrt((s[:,0]**2).mean()))-db(np.sqrt((s[:,1]**2).mean())):+.0f}' if n=='pan' else ''))
        print('     400ms dB:',' | '.join(o))
