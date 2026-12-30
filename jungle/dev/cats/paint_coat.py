# The coat. Everything is decided in space on the animal, never in the picture, so charts leave no seams.
import numpy as np; from scipy.spatial import cKDTree; from rig import *; from sculpt import ER
lin=lambda r,g,b: np.array([((c/255+.055)/1.055)**2.4 if c>10 else c/3294.6 for c in (r,g,b)])
def coat(d):
    P,N,C,hl,noise,fbm=[d[k] for k in ('P','N','C','hl','noise','fbm')]; mixv=lambda a,b,t: a*(1-t[:,None])+b*t[:,None]
    V,Vn,F=d['V'],d['Vn'],d['F']; rng=np.random.RandomState(11)
    # --- spacing of the marks, metres between neighbours
    def spacing(p,on,limb,tail,ear):
        y,z=p[:,1],p[:,2]; hz=headlocal(p); s=np.full(len(p),.096)
        s=s-.034*ss(.22,.42,z); s=s-.016*ss(-.30,-.46,z); s=s*(1-.42*limb); s=np.where(limb>.5,np.minimum(s,.030+.045*ss(.12,.42,y)),s)
        s=s-.026*ss(.655,.70,y)*(1-on); s=s*(1-.30*ss(.40,.34,y)*(1-limb)); s=s*(1-tail)+.036*tail
        h=.0165+.016*ss(.09,-.02,hz[:,2])+.010*ss(.075,.10,np.abs(hz[:,0])); s=s*(1-on)+h*on; s=np.where(y<.075,.0185,s); return np.maximum(s*(1-.45*ear),.011)
    fa=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); fa=np.linalg.norm(fa,axis=1); m=60000; t=rng.choice(len(F),m,p=fa/fa.sum()); u=rng.rand(m,2); s=np.sqrt(u[:,:1]); w=np.concatenate([1-s,s*(1-u[:,1:]),s*u[:,1:]],1)
    I=lambda a: (a[F[t]]*(w[...,None] if a.ndim>1 else w)).sum(1); Q=I(V); Qc=I(d['Vc']); Qn=I(Vn); att=[I(d[k]) for k in ('Von','Vlimb','Vtail','Vear')]; sp=spacing(Q,*att)
    # dart throwing with a varying radius, then relax a little so cells pack like the real thing
    keep=[]; cell={}; g=.08; kq=np.floor(Q/g).astype(int)
    for i in range(m):
        a=tuple(kq[i]); good=True; qi=Q[i]; si=sp[i]
        for dx in (-1,0,1):
            for dy in (-1,0,1):
                for dz in (-1,0,1):
                    for j in cell.get((a[0]+dx,a[1]+dy,a[2]+dz),()):
                        if (Q[j]-qi)@(Q[j]-qi)<(.88*(si+sp[j])/2)**2: good=False; break
                    if not good: break
                if not good: break
            if not good: break
        if good: keep.append(i); cell.setdefault(a,[]).append(i)
    k=np.array(keep); c=Q[k]; cs=sp[k]; cn=Qn[k]; cc=Qc[k]-((Qc[k]*cn).sum(1))[:,None]*cn; cc/=np.linalg.norm(cc,axis=1,keepdims=True)+1e-9; cu=np.cross(cn,cc); ro=rng.rand(len(k),12); con,clm,ctl,cer=[a[k] for a in att]; d['say']('marks',len(k))
    # --- which cell, how far from its border
    x=np.abs(P[:,0]); sgn=np.sign(P[:,0]); y,z=P[:,1],P[:,2]; hx,hy,hz=np.abs(hl[:,0]),hl[:,1],hl[:,2]; on,limb,tail,ear,earin=[d[k_] for k_ in ('onhead','onlimb','ontail','ear','earin')]
    # hair carries the edge of every mark along with it
    Pj=P+C*((d['st1']-.5)*.0070*(1-.45*on)+(d['st2']-.5)*.0035*(1-.5*on))[:,None]
    sl=spacing(P,on,limb,tail,ear); wv=np.stack([fbm(P,30,k_+50,2)-.5 for k_ in range(3)],1)+.45*np.stack([noise(P,95,k_+60)-.5 for k_ in range(3)],1); Pw=Pj+wv*(sl*.36)[:,None]
    dd,ii=cKDTree(c).query(Pw,k=8,workers=2)
    same=((cn[ii]*N[:,None,:]).sum(2)>-.1); dn=np.where(same,dd,9)/cs[ii]; o=np.argsort(dn,1)[:,:2]; d1=np.take_along_axis(dn,o[:,:1],1)[:,0]; d2=np.take_along_axis(dn,o[:,1:],1)[:,0]; w=np.take_along_axis(ii,o[:,:1],1)[:,0]; e=np.clip(d2-d1,0,1)   # 0 on the border, about 1 at the middle
    q=Pw-c[w]; a=(q*cc[w]).sum(1)/cs[w]; b=(q*cu[w]).sum(1)/cs[w]; th=np.arctan2(b,a); r=np.hypot(a,b); R=ro[w]
    S=lambda lo,hi,v: ss(lo,hi,v)
    size=cs[w]; soft=np.clip(.0035/size,.03,.2)
    ring=S(.15-soft,.15+soft,e+.08*(R[:,8]-.5))*(1-S(.47-soft,.47+soft,e+.08*(R[:,9]-.5)+.07*np.sin(th*2+R[:,3]*6.3)))
    nn=np.floor(3+R[:,0]*3); brk=np.cos(nn*th+R[:,1]*6.3)+.55*np.cos((nn+2)*th+R[:,2]*6.3)+.25*(noise(P,70,77)-.5); ring*=S(-.86,-.62,brk)
    dots=np.zeros(len(P)); nd=np.floor(R[:,4]*3.6)
    for j in range(3): ph=R[:,5+j]*6.3+j*2.1; rr=.03+.13*R[:,7]; dots=np.maximum(dots,(nd>j)*S(.062+soft*.4,.062-soft*.4,np.hypot(a-np.cos(ph)*rr,b-np.sin(ph)*rr)*(1+.2*np.sin(th*3+j))))
    rosette=np.maximum(ring,dots); ell=np.hypot(a*(.80+.25*R[:,6]),b*(1.05+.35*R[:,7]))*(1+.16*np.sin(th*2+R[:,2]*6.3)+.10*np.sin(th*3+R[:,3]*6.3))
    solid=S(.335+soft*.5,.335-soft*.5,ell+.06*(R[:,8]-.5))*S(.02,.14,e)
    kind=S(.052,.062,size)*(1-S(.30,.6,clm[w]))*(1-S(.5,.8,con[w]))*(1-S(.3,.6,ctl[w]))*(1-S(.35,.75,-cn[w][:,1])); mark=solid*(1-kind)+rosette*kind; core=S(.30,.46,e)*kind
    # spine: a broken chain of solid strokes
    sx=x+.004*(noise(P,40,81)-.5); mark=np.maximum(mark*(1-S(.022,.010,x)*(y>.6)*(z<.40)*(1-on)*(1-tail)),S(.0105,.0075,sx+.004*np.sin(z*37))*S(-.25,.15,np.sin(z*58+9*noise(P*[0,0,1],7,3)+40*x))*(y>.60)*(z<.36)*(1-on)*(1-tail))
    # --- ground colour
    warm=fbm(P,7,4)-.5; back=S(.44,.69,y+.05*(noise(P,14,12)-.5)); back=np.maximum(back*(1-limb),limb*S(.05,.5,y)*.75); gold=mixv(lin(194,162,116)[None],lin(158,120,76)[None],back); gold=gold*(1+.22*warm)[:,None]
    under=S(.05,.72,-N[:,1]+.25*(noise(P,18,21)-.5))*S(.50,.36,y)*(z<.45)*(z>-.52)
    inner=S(.15,.75,-N[:,0]*sgn+.15*(noise(P,22,22)-.5))*S(.40,.32,y)*(1-tail)
    throat=S(.15,.75,-N[:,1]*.9+N[:,2]*.25)*S(.30,.42,z)*(1-on)*S(.62,.52,y)
    belly=np.clip(np.maximum.reduce([under*(1-limb),inner,throat]),0,1); tw=tail*S(-.1,.6,-N[:,1])*.7
    # face whites: chin, lips, the pads, a patch over and under each eye, cheeks low
    de=np.linalg.norm(np.stack([hx,hy,hz],1)-EYE,axis=1); jn=.010*(noise(P,55,25)-.5)
    fw=np.maximum.reduce([S(-.030,-.056,hy+jn),S(-.004,-.020,hy+jn)*S(.158,.196,hz)*S(.008,.014,hx),.62*S(.0155,.0060,np.hypot((hx-.041),(hy-.0580)*1.5)+jn*.5)*(hz>.10),.62*S(.020,.007,np.hypot(hx-.044,(hy-.0125)*1.7)+jn*.5)*(hz>.10)])
    belly=np.maximum(belly,fw*on*(1-ear)); belly=np.maximum(belly,tw); cream=lin(212,203,185)
    col=mixv(gold,cream[None]*(1+.10*warm)[:,None],belly)
    col=mixv(col,col*np.array([.76,.66,.54]),core*(1-belly)*.75)                      # the rosette's heart is a shade deeper
    # --- special marks
    ink=lin(26,19,15); m=mark
    m*=1-S(.030,.022,hx)*S(.150,.175,hz)*on*S(-.02,.0,hy)*.85                          # bridge of the nose stays clean
    m*=1-S(ER+.012,ER+.006,de)*on
    pad=on*S(-.004,-.012,hy)*S(.170,.185,hz)*S(-.052,-.046,hy); rowy=(hy+.0135)/.0085; rz=(hz-hx*.95-.13)/.0118+.5*np.round(rowy); wh=S(.36,.12,np.hypot(rowy-np.round(rowy)+.5*(noise(P,130,45)-.5),rz-np.round(rz)+.6*(noise(P,110,46)-.5)))*S(.013,.018,hx)*S(.25,.5,noise(P,150,47)); m=m*(1-pad)+wh*pad*.75
    corner=S(.020,.008,np.hypot(hz-.146,(hy+.047)*1.0))*S(.03,.045,hx); m=np.maximum(m,corner*on*.95)
    tear=S(.0052,.0022,np.abs(hx-(.0255-(hz-.158)*.10)+.002*(noise(P,90,33)-.5)))*S(.153,.160,hz)*S(.200,.175,hz)*(hy<.040)*(hy>-.004); m=np.maximum(m,tear*on*.85)
    m=np.maximum(m,on*S(ER+.0062,ER+.0036,de+.0012*(noise(P,150,34)-.5))*.98)          # kohl round the eye
    lb=lip(hx,hz); lower=S(.0125,.0070,np.abs(hy-lb+.002)+.002*noise(P,120,36))*(hz>.135)*(hz<.236); m=np.maximum(m,lower*on*(hy<lb+.003)*S(.012,.02,hx)*.9)
    # back of the ear: black with a pale thumbprint
    eu=np.array([.50,.85,-.14]); eu/=np.linalg.norm(eu); et=np.stack([hx-.068,hy-.061,hz-.026],1)@eu; bk=ear*(1-earin)*S(.004,.012,et); m=m*(1-ear); m=np.maximum(m,bk*(1-.88*S(.0125,.0085,np.abs(et-.023))*S(.02,.012,np.abs(hx-.079))*(N[:,2]<.1)))
    # chest bars, inner arm bars
    ch=S(.30,.8,N[:,2])*(z>.24)*(1-on)*(1-limb)*S(.33,.38,y)*S(.60,.54,y); by=np.sin((y+.022*(noise(P,16,38)-.5)+.10*x)*132); m=np.maximum(m*(1-ch*.15),ch*S(.35,.62,by)*S(.30,.45,noise(P*[1,.3,1],17,39)))
    ib=inner*S(.13,.2,y)*S(.45,.3,y); m=np.maximum(m*(1-ib*.15),ib*S(.45,.7,np.sin((y+.02*noise(P,20,40))*105))*S(.35,.5,noise(P,24,41)))
    # tail: spots that close into rings, black tip
    tp=[B[IX[f'tail{i}']] for i in range(1,7)]; best=np.full(len(P),9.); ta=np.zeros(len(P)); s0=0
    for t_ in tp: D,h=seg(P,t_[2],t_[3]); ln=np.linalg.norm(t_[3]-t_[2]); ta=np.where(D<best,s0+h*ln,ta); best=np.minimum(best,D); s0+=ln
    f=ta/s0; rg=S(.05,.45,np.sin((ta+.010*(noise(P,28,44)-.5))*2*np.pi/.060))*S(.42,.62,f); rg=np.maximum(rg,S(.945,.965,f+.03*(d['st2']-.5))); m=np.where(tail>.5,np.maximum(m*(1-S(.45,.62,f)),rg),m)
    m=np.clip(m,0,1); col=mixv(col,ink[None]*(1+.5*belly)[:,None],m)
    # hair by hair
    h=(d['st1']-.5)*.42+(d['st2']-.5)*.26; col=col*np.exp(h*(1-.45*m))[:,None]*(1+(noise(P,1100,71)-.5)*.10)[:,None]
    col=mixv(col,lin(186,170,148)[None]*np.exp(h)[:,None],earin*.75)
    ns,lp,cav,lid=d['bare'](hl,None,None); hh=(on>.5); pk=lin(132,96,90)[None]*(1+.35*(fbm(P,160,81)-.5))[:,None]; sp_=S(.50,.66,fbm(P,120,82,2)); pk=mixv(pk,lin(46,32,30)[None],np.clip(sp_*.7+.55*S(.010,.02,hx)*S(.004,-.010,hy),0,1))
    col=mixv(col,pk,ns*hh); col=mixv(col,lin(30,22,21)[None],lp*hh); col=mixv(col,lin(128,62,60)[None]*(.75+.5*noise(P,90,83))[:,None],cav*hh); col=mixv(col,lin(24,18,16)[None],lid*hh)
    pd=d['pads'](P,N); col=mixv(col,lin(52,40,38)[None]*(.8+.4*noise(P,300,84))[:,None],pd)
    return np.clip(col,0,1),m
