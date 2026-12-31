# Reads the scenes rendered by steps.mjs and prints what an ear would report. python measure.py [scene...]
import sys, os; from lib import *
D='/opt/jungle/work/audio/out/'; want=sys.argv[1:]
def L(n): return load(D+n+'.wav',2)
seg=lambda x,a,b:x[S(a):S(b)]
def lufs(x,w): return kl(x,w)
def bal(x): e=np.sqrt((x**2).sum(0)); return db(e[1]/max(e[0],1e-9))
def ears(x): # interaural delay, + = right ear first (sound on the right)
    a,b=hp(x[:,0],150),hp(x[:,1],150); c=signal.correlate(a,b,'full',method='fft'); m=len(b)-1; w=S(.0012); return (np.argmax(c[m-w:m+w+1])-w)/SR*1e6
has=lambda n:(not want or n in want) and os.path.exists(D+n+'.wav')
if has('fight'):
    x=L('fight'); print(f"fight: peak {db(np.abs(x).max()):.2f} dBFS, samples over .95: {(np.abs(x)>.951).sum()}, loudest 400ms {lufs(x,.4):.1f}, loudest 3s {lufs(x,3):.1f} LUFS, crest {db(np.abs(x).max()/np.sqrt((x**2).mean())):.1f} dB")
for n in ('ambience','inside'):
    if has(n): x=L(n)[S(1):]; e=[kl(q,.4) for q in np.array_split(x,10)]; print(f"{n}: loudest 400ms per slice {min(e):.1f}..{max(e):.1f}")
G='marten heron swift hornet wren magpie anvil longcase bellows'.split()
for n in ('guns','gunsIn','gunsAway'):
    if not has(n): continue
    x=L(n); print(f"{n}: pool  L100  L400  burst-peak  centroid  t20ms  spectrum 60 125 250 500 1k 2k 4k 8k")
    for i,g in enumerate(G):
        q=seg(x,i*3+.15,i*3+2.9); m=q.mean(1)
        if np.abs(q).max()<1e-3: print(f'  {g:9s} silent (out of earshot)'); continue
        X=np.abs(np.fft.rfft(m))**2; f=np.fft.rfftfreq(len(m),1/SR); o=[10*np.log10(X[(f>c/1.42)&(f<c*1.42)].sum()+1e-9) for c in (60,125,250,500,1000,2000,4000,8000)]; k=max(o); print(f"  {g:9s}{kl(q):6.1f}{kl(q,.4):7.1f}{db(np.abs(q).max()):8.1f}{centroid(m):9.0f}{t20(m)*1e3:8.0f}   "+' '.join(f'{v-k:4.0f}' for v in o))
if has('sides'):
    x=L('sides')
    for i,y in enumerate((0,.9,2.5,-2)): a,b=seg(x,i*3+.15,i*3+1.4),seg(x,i*3+1.65,i*3+2.9); print(f"sides yaw {y:5}: step on the right R-L {bal(a):+.1f} dB, right ear leads {ears(a):+.0f} us | on the left {bal(b):+.1f} dB, {ears(b):+.0f} us   {'OK' if bal(a)>2 and bal(b)<-2 else 'WRONG'}")
if has('steps'):
    x=L('steps'); amb=L('ambience') if os.path.exists(D+'ambience.wav') else x*0; f=lambda q:np.stack([bp(q[:,c],250,5000) for c in (0,1)],1); fl=np.median([kl(f(q),.1) for q in np.array_split(amb[S(1):],20)])
    for i,d in enumerate((2,5,10,15,20,24,27,29)): v=kl(f(seg(x,i*2,i*2+1.9)),.1); print(f"step at {d:2d} m: {v:6.1f} (250-5k), {v-fl:+5.1f} dB over the wind {'audible' if v-fl>3 else 'gone'}")
if has('mats'):
    x=L('mats')
    for i,m in enumerate('dirt stone wood metal tile'.split()): a,b=seg(x,i*2.8+.05,i*2.8+1.35),seg(x,i*2.8+1.45,i*2.8+2.75); print(f"{m:6s} own {kl(a):6.1f}  enemy 3 m {kl(b):6.1f}  diff {kl(a)-kl(b):+.1f}  centroid {centroid(b[:,0]):.0f}, over 1k {db(np.sqrt((hp(b[:,0],1000,4)**2).mean())/np.sqrt((b[:,0]**2).mean())):.0f} dB")
if has('wall'):
    x=L('wall')
    for t,a in (('step',0),('burst',3)): p,q=seg(x,a,a+2.5),seg(x,a+6,a+8.5); print(f"wall {t}: open {kl(p):.1f}, behind a wall {kl(q):.1f}; over 2 kHz {db(np.sqrt((hp(p[:,0],2000,4)**2).mean())):.1f} -> {db(np.sqrt((hp(q[:,0],2000,4)**2).mean())):.1f} dB")
if has('flashed'):
    x=L('flashed'); f=lambda q:kl(np.stack([bp(q[:,c],900,2000,4) for c in (0,1)],1)); r=lambda q:db(np.sqrt((bp(q[:,0],3850,4000)**2).mean()))
    for t in (1,2,3.4,4.4,5.4,6.4,7.4,8): q=seg(x,t,t+.9); print(f"flash t={t}: steps .9-2k {f(q):6.1f}, ring {r(q):6.1f} dB")
if has('mine'):
    x=L('mine'); t=.1
    for n,g in (('draw',.9),('mag out',.6),('mag in',.6),('rack',.8),('dry',.4),('scope',.6),('knife body',.6),('knife wall',.7),('pin',.6),('throw',.6),('headshot tink',.5),('kill (head)',.6),('body hit',.5),('kill',.6),('I am hit',.6),('land',.4)): q=seg(x,t-.01,t+g-.02); print(f"mine {n:14s}{kl(q):6.1f}  peak {db(np.abs(q).max()):.1f}"); t+=g
if has('bomb'): x=L('bomb'); print('bomb: taps',round(kl(seg(x,0,2.9)),1),'planted',round(kl(seg(x,3,3.9)),1),'beeps',round(kl(seg(x,6,10.5)),1),'explosion',round(kl(seg(x,11,13)),1),'peak',round(db(np.abs(x).max()),2))
