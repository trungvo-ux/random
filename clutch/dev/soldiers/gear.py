# What each of the ten wears.
from kit import *
F=-pi/2 # azimuth of the front
def dress(name,X,K,S):
    T,H,N_,BJ,ey,fit,J=[S[k] for k in('T','H','N','BJ','ey','fit','J')]; kd=X['kind']; rig=np.array(X['rig']); war=name.startswith('def'); dk=lambda c,k:tuple(np.array(c)*k); sc=bpy.context.scene; made=[]
    seed=sum(map(ord,name)); rs=np.random.RandomState(seed); fem=name[3]=='4'
    surf=lambda x,z,B=T,dy=-1:(lambda h:np.array(h[0]) if h[0] else V3(x,dy*.13,z))(B.ray_cast(Vector((x,dy*.6,z)),Vector((0,-dy,0))))
    def add(o,*a,**k): made.append(o); return K.add(o,*a,**k)
    Cb=lambda z:(0,-.005)
    ctr=lambda q:V3(q[0]*.35,-.01,min(q[2],1.36))
    # ------------------------------------------------ belt, always
    cz=1.0; b=ring('belt',T,Cb,cz-.024,cz+.024,.004 if not J else -.01,44,3,*((0,2*pi) if not J else (F-.85,F+.85)),conv=12,th=.004,far=.29,rmax=.195); add(b,'strap',dk(rig,.8) if war else X.get('belt',(.10,.062,.036)),'fit'); bk=rbox('buckle',.052,.010,.044,.003,1); place(bk,surf(0,cz,bvh(b))+V3(0,-.001,0),(0,-1,0)); boxuv(bk,900,TR['metal']); add(bk,'metal' if not war else 'plastic',(.34,.27,.15) if not war else (.03,.032,.036),'fitc')
    # ------------------------------------------------ pouch helper
    def pouch(B,x,z,w,h,d,tint,n=None,flap=True,curve=0.,trim='pouch',up=(0,0,1),dirv=None,wmode='fitc',sink=.004,tab=True):
        dirv=np.array(dirv if dirv is not None else (0,-1,0),float); o_=V3(x,0,z) if dirv[0]==0 else V3(0,x,z); q=B.ray_cast(Vector(o_-(-dirv)*.6),Vector(-dirv)); c=np.array(q[0]) if q[0] else o_+dirv*.14; n=unit(n if n is not None else dirv)
        # rest on the highest point under the pouch so nothing sinks in
        o=rbox('pouch',w,d,h,min(.009,d*.3),2,.05,curve,1 if curve else 0); boxuv(o,1000,TR[trim],True); place(o,c-n*sink-V3(0,0,h/2),n,up); c2=cos(o); add(o,trim,np.array(tint)*rs.uniform(.92,1.08),wmode)
        if flap:
            f=rbox('flap',w*1.05,d*1.0+.007,h*.36,.006,2); boxuv(f,1000,TR['pouch'],True); place(f,c-n*sink+V3(0,0,h/2-h*.33)+n*curve*.8,n,up); add(f,'pouch',np.array(tint)*rs.uniform(1.0,1.14),wmode)
            if tab: t=rbox('tab',.020,.006,h*.30,.002,1); boxuv(t,900,TR['strap2']); place(t,c+n*(d+curve*.8+.0005)+V3(0,0,h*.5-h*.50),n,up); add(t,'strap2',np.array(tint)*.62,wmode)
        return c
    # ------------------------------------------------ torso
    if war:
        # plate carrier: front and back slabs, cummerbund, padded straps, pouches
        zc=1.225 if not fem else 1.215; pw=.285 if not fem else .262; prof=lambda v:1-.26*smooth(.74,.99,v)-.05*smooth(.18,0,v)
        fr=patch('platef',T,surf(0,zc),(0,-1,.02),(0,0,1),pw,.335,.030,15,15,cyl=.17,prof=prof,conv=30,puff=.25,seed=seed); add(fr,'molle',rig,'fit'); TB=bvh(fit,fr)
        yb=T.ray_cast(Vector((0,.6,zc)),Vector((0,-1,0)))[0]; bkp=patch('plateb',T,yb,(0,1,.02),(0,0,1),pw+.01,.36,.030,15,15,cyl=.18,prof=prof,conv=30,puff=.25,seed=seed+1); add(bkp,'molle',rig*.95,'fit'); TA=bvh(fit,fr,bkp)
        cm=ring('cummer',T,Cb,1.075,1.205,.006,44,5,conv=14,th=.008,far=.29,rmax=.19); add(cm,'molle',rig*.88,'fit')
        for s in(-1,1):
            way=[(s*.088,surf(s*.088,1.36,TA)[1],1.355),(s*.098,-.125,1.42),(s*.106,-.06,1.475),(s*.108,.0,1.475),(s*.10,.06,1.43),(s*.090,.10,1.37)]; P,U=drape(TA,way,16,.009,ctr); add(strap('sstrap',P,U,.058,.016,wf=lambda t:.72+.28*math.sin(pi*t)),'cordura',rig*1.05,'fit')
        # magazines: three pouches, open topped with a tab, tops showing
        for x in(-.082,0,.082):
            c=pouch(TB,x,1.135,.074,.135,.034,rig*1.12,n=(x*1.3,-1,0),flap=kd not in('cap','helmet'))
            if kd in('cap','helmet'): m=rbox('magtop',.058,.020,.045,.004,1); boxuv(m,900,TR['plastic']); place(m,c+unit((x*1.3,-1,0))*.004+V3(0,0,.052),(x*1.3,-1,0)); add(m,'plastic',(.030,.031,.034),'fitc'); t=rbox('tab',.018,.006,.085,.002,1); boxuv(t,900,TR['strap2']); place(t,c+unit((x*1.3,-1,0))*.0315+V3(0,0,-.0),(x*1.3,-1,0)); add(t,'strap2',rig*.7,'fitc')
        pouch(TB,-.055,1.275,.115,.062,.022,rig*1.05,tab=False); pt=rbox('patch',.085,.004,.032,.002,1); boxuv(pt,900,TR['jersey']); place(pt,surf(.055,1.29,TB)+V3(0,.001,0),(0,-1,.02)); add(pt,'jersey',(.10,.115,.14),'fitc') # plain name tape, nothing on it
        for s in(-1,1): pouch(bvh(fit,cm),-.01,1.115,.095,.12,.045,rig*rs.uniform(.92,1.1),dirv=(s,0,0),flap=(s>0))
        # radio on the left shoulder blade with a whip
        rc=surf(.115,1.33,TA,1); r=rbox('radio',.062,.034,.125,.006,2); boxuv(r,900,TR['plastic']); place(r,rc+V3(0,-.004,-.05),(0,1,0)); add(r,'plastic',(.045,.05,.055),'fitc'); r2=rbox('radiop',.070,.036,.085,.006,2); boxuv(r2,900,TR['cordura']); place(r2,rc+V3(0,-.004,-.058),(0,1,0)); add(r2,'cordura',rig*.8,'fitc'); an=rc+V3(.012,.012,.07); add(tubeo('whip',[an,an+V3(0,.002,.05),an+V3(.004,.012,.14),an+V3(.010,.03,.23)],[.0055,.004,.003,.0026],6,(0,1,0)),'plastic',(.02,.02,.022),'fitc')
        if kd in('goggles','helmet','gasmask'): # small assault pack
            pk=rbox('pack',.225 if kd!='gasmask' else .19,.085,.27,.028,3,-.03); boxuv(pk,1000,TR['cordura']); c=cos(pk); c+=np.stack([noise3(c,seed+q,12,2) for q in range(3)],1)*.007*(c[:,1:2]>.01); setcos(pk,c); place(pk,np.array(yb)+V3(-.012,.024,-.165),(0,1,.03)); add(pk,'cordura',rig*(1.25 if kd!='helmet' else 1.05),'fitc',False); PB=bvh(pk)
            q=rbox('packp',.16,.032,.12,.012,2); boxuv(q,1000,TR['pouch'],True); place(q,np.array(yb)+V3(-.012,.102,-.145),(0,1,.03)); add(q,'pouch',rig*1.15,'fitc')
            for s in(-1,1): P=[np.array(yb)+V3(-.012+s*.07,.02+.093*math.sin(min(1,t*1.4)*pi/2),.112-.0*t-.27*max(0,t-.25)) for t in np.linspace(0,1,9)]; P=[p+V3(0,.004,0) for p in P]; add(strap('ps',P,[unit((0,.35+t,1-t)) for t in np.linspace(0,1,9)],.022,.004),'strap2',rig*.6,'fitc')
        # knee pads
        for s,Sd in((1,'Left'),(-1,'Right')):
            k=BJ[Sd+'Leg']; kc=V3(k[0],0,k[2]); q=np.array(T.ray_cast(Vector((k[0],-.6,k[2])),Vector((0,1,0)))[0]); up=unit(BJ[Sd+'UpLeg']-BJ[Sd+'Foot']); w_=[Sd+'Leg']
            p=patch('kneeb',T,q,(s*.12,-1,0),up,.150,.20,.012,10,11,cyl=.075,conv=16,seed=seed,prof=lambda v:.86+.14*math.sin(pi*v)); add(p,'cordura',rig*.9,'fit'); KB=bvh(p); q2=np.array(KB.ray_cast(Vector((k[0],-.6,k[2])),Vector((0,1,0)))[0]); p=patch('kneec',KB,q2+V3(0,0,.004),(s*.12,-1,0),up,.112,.135,.012,10,10,cyl=.066,conv=14,seed=seed,puff=.55,prof=lambda v:.70+.30*math.sin(pi*(.12+.80*v)),bev=.012); add(p,'plastic',(.045,.052,.062) if kd!='cap' else (.09,.10,.11),'fit')
            for dz in(-.062,.062): C=lambda z,k=k:(k[0]+(z-k[2])*-.09*s,k[1]+.012); add(ring('kstrap',T,C,k[2]+dz-.013,k[2]+dz+.013,.003,20,3,conv=5,th=.003,far=.16),'strap2',rig*.55,'fit')
    else:
        # chest rig: a panel of magazines low on the chest, thin straps, no plates
        TT=T; cr=patch('rig',TT,surf(0,1.165),(0,-1,0),(0,0,1),.36 if not fem else .33,.165,.013,19,9,cyl=.150,conv=26,puff=.3,seed=seed,rnd=.002); add(cr,'cordura',rig,'fit'); TB=bvh(fit,cr) if not J else bvh(fit,J,cr)
        for i,x in enumerate((-.115,-.040,.040,.115)):
            n=unit((x*4.6,-1,0)); 
            if i==3 and kd in('shemagh','beard'): pouch(TB,x,1.165,.085,.115,.045,rig*1.2,n=n); continue
            c=pouch(TB,x,1.155,.068,.150,.036,rig*rs.uniform(.95,1.2),n=n,flap=not(kd=='bandana' or(kd=='beard' and i==1)),curve=.010)
            if kd=='bandana' or (kd=='beard' and i==1): m=rbox('magtop',.052,.022,.065,.004,1); boxuv(m,900,TR['metal']); place(m,c+n*.010+V3(0,0,.052),n); add(m,'metal',(.055,.052,.05),'fitc')
        for s in(-1,1):
            way=[(s*.135,surf(s*.135,1.24,TB)[1],1.24),(s*.115,-.13,1.33),(s*.098,-.10,1.42),(s*.092,-.03,1.48),(s*.080,.04,1.455),(s*.045,.10,1.38),(-s*.02,.125,1.28),(-s*.10,.10,1.19),(-s*.15,.05,1.15)]; P,U=drape(TB,way,26,.007,ctr); add(strap('rstrap',P,U,.034 if kd!='beard' else .042,.005),'strap',rig*.85,'fit')
        add(ring('rwaist',T,Cb,1.115,1.145,.005,40,3,a0=-.35,a1=pi+.35,conv=10,th=.003,far=.29,rmax=.19),'strap2',rig*.8,'fit')
        if kd=='bandana': # a bandolier of shells
            way=[(-.10,.02,1.485),(-.085,-.08,1.44),(-.03,-.15,1.33),(.06,-.165,1.20),(.13,-.13,1.10),(.165,-.03,1.05),(.12,.08,1.10),(.03,.12,1.24),(-.05,.10,1.38),(-.10,.03,1.48)]; P,U=drape(TB,way,42,.007,ctr); add(strap('bando',P,U,.046,.006),'leather',(.12,.065,.035),'fit'); T_,S_,U_=frame_path(P,U)
            for i in range(3,21): p=P[i]*.5+P[i]*.5+U_[i]*.011; s_=cyl('shell',.0085,.052,7,.002); boxuv(s_,500,TR['metal']); place(s_,p-S_[i]*.026,S_[i],U_[i]); add(s_,'metal' if i%6 else 'plastic',(.42,.27,.10) if i%6 else (.35,.06,.035),'fitc')
        if kd in('shemagh','beard'): # a satchel slung on the back hip
            q=T.ray_cast(Vector((-.09,.6,1.04)),Vector((0,-1,0)))[0]; b=rbox('sat',.24,.075,.19,.024,3,-.02); c=cos(b); c+=np.stack([noise3(c,seed+u_,13,2) for u_ in range(3)],1)*.008*(c[:,1:2]>.01); setcos(b,c); boxuv(b,900,TR['cordura']); place(b,np.array(q)+V3(0,-.004,-.13),(-.35,1,0)); add(b,'cordura',np.array(X['legs'])*.8 if kd=='shemagh' else (.20,.13,.075),'fitc',False); f=rbox('satf',.25,.084,.085,.020,3); boxuv(f,900,TR['pouch'],True); place(f,np.array(q)+V3(0,-.006,-.022),(-.35,1,0)); add(f,'pouch',np.array(X['legs'])*.9 if kd=='shemagh' else (.23,.15,.085),'fitc')
            way=[(-.17,.10,1.06),(-.13,.12,1.2),(-.0,.13,1.36),(.075,.06,1.47),(.09,-.02,1.49),(.06,-.12,1.40),(-.05,-.17,1.25),(-.15,-.12,1.10),(-.185,-.02,1.03)]; P,U=drape(TB,way,28,.009,ctr); add(strap('sats',P,U,.030,.004),'strap2',(.14,.10,.06),'fit')
        if kd in('balaclava','headscarf'): # bedroll of cloth across the small of the back
            q=np.array(T.ray_cast(Vector((0,.6,1.09)),Vector((0,-1,0)))[0]); P=np.array([[x,q[1]+.045-.10*(x/.2)**2,1.095+.006*math.sin(x*30)] for x in np.linspace(-.17,.17,18)]); r=[.052*(1-.15*(abs(i-5)<1 or abs(i-12)<1))*(.86 if i in(0,17) else 1) for i in range(18)]; add(tubeo('roll',P,r,12,(0,0,1)),'scarf' if kd=='headscarf' else 'jersey',(.26,.21,.13),'fitc',False)
            for x in(-.075,.06): P=[V3(x,q[1]+.045-.10*(x/.2)**2,1.095)+V3(0,math.cos(t),math.sin(t))*.0545 for t in np.linspace(-pi,pi,17)]; add(strap('rs',P,[V3(0,math.cos(t),math.sin(t)) for t in np.linspace(-pi,pi,17)],.020,.004),'leather',(.10,.06,.035),'fitc')
        if kd=='balaclava' or kd=='bandana': # one worn knee pad
            s,Sd=1,'Left'; k=BJ[Sd+'Leg']; q=np.array(T.ray_cast(Vector((k[0],-.6,k[2])),Vector((0,1,0)))[0]); up=unit(BJ[Sd+'UpLeg']-BJ[Sd+'Foot']); add(patch('kneeb',T,q,(.12,-1,0),up,.135,.17,.015,10,10,cyl=.072,conv=16,puff=.5,prof=lambda v:.8+.2*math.sin(pi*v)),'leather',(.10,.075,.05),'fit')
            for dz in(-.05,.05): C=lambda z,k=k:(k[0]-(z-k[2])*.09,k[1]+.012); add(ring('kstrap',T,C,k[2]+dz-.011,k[2]+dz+.011,.003,20,3,conv=5,th=.003,far=.16),'strap2',(.08,.06,.04),'fit')
    # ------------------------------------------------ thigh: cargo pocket each side, holster on the right for most
    for s,Sd in((1,'Left'),(-1,'Right')):
        z=.735; u=BJ[Sd+'UpLeg']; k=BJ[Sd+'Leg']; ax=lambda z,u=u,k=k:(np.interp(z,[k[2],u[2]],[k[0],u[0]]),np.interp(z,[k[2],u[2]],[k[1],u[1]])); cx=ax(z); h=T.ray_cast(Vector((s*.6,cx[1]+.01,z)),Vector((-s,0,0))); q=np.array(h[0]); up=unit(u-k)
        tint=np.array(X['legs'])*1.04; p=patch('cargo',T,q,(s,.12,0),up,.135,.165,.015,10,10,cyl=.088,conv=10,puff=.55,seed=seed+s,rnd=.004); add(p,'pouch',tint,'fit',False); B2=bvh(p,fit); q2=np.array(B2.ray_cast(Vector((s*.6,cx[1]+.01,z+.064)),Vector((-s,0,0)))[0]); p=patch('cargof',B2,q2,(s,.12,0),up,.142,.055,.005,10,6,cyl=.088,conv=8,puff=.2,seed=seed+5+s); add(p,'pouch',tint*1.05,'fit',False)
    if kd not in('headscarf',):
        s=-1; Sd='Right'; u=BJ[Sd+'UpLeg']; k=BJ[Sd+'Leg']; zz=.845; h=np.array(T.ray_cast(Vector((-.6,-.03,zz)),Vector((1,0,0)))[0]); n=unit((-1,-.18,.06)); hc=np.array((.055,.036,.022)) if not war else np.array(X['rig'])*.7
        pl=patch('holp',T,h,n,(0,0,1),.11,.15,.010,9,9,cyl=.10,conv=12,puff=.2); add(pl,'plastic' if war else 'leather',hc,'fitc'); h=np.array(bvh(pl).ray_cast(Vector((-.6,-.03,zz)),Vector((1,0,0)))[0]); b=rbox('hol',.052,.036,.135,.009,2,.12); boxuv(b,900,TR['leather']); place(b,h+n*-.003+V3(0,0,-.095),n,(0,.12,1)); add(b,'leather' if not war else 'plastic',hc*1.15,'fitc')
        g=rbox('grip',.030,.024,.085,.006,2); boxuv(g,900,TR['plastic']); place(g,h+n*.005+V3(0,.012,.036),n,(0,.42,1)); add(g,'plastic',(.028,.028,.03),'fitc'); sl=rbox('slide',.036,.022,.032,.005,1); boxuv(sl,900,TR['metal']); place(sl,h+n*.006+V3(0,-.004,.032),n,(0,.12,1)); add(sl,'metal',(.05,.05,.055),'fitc')
        for zq in(.79,.875): C=lambda z:(np.interp(z,[k[2],u[2]],[k[0],u[0]]),np.interp(z,[k[2],u[2]],[k[1],u[1]])+.01); add(ring('hstrap',T,C,zq-.012,zq+.012,.004,24,3,a0=.75*pi if 0 else 0,conv=6,th=.003,far=.16,rmax=.135),'strap2',hc*.8,'fit')
    head(name,X,K,S,add,seed,rs)

def head(name,X,K,S,add,seed,rs):
    H,N_,BJ,ey,T=[S[k] for k in('H','N','BJ','ey','T')]; kd=X['kind']; war=name.startswith('def'); CH=(0,-.050,1.652); Ch=lambda z:(0,np.interp(z,[1.44,1.50,1.56],[.0,-.022,-.050])); ang=lambda a:abs(math.atan2(math.sin(a-F),math.cos(a-F))) # 0 front .. pi back
    n3=lambda x,y,z,o=3:noise3([(x,y,z)],seed,1,o)[0]
    face=lambda x,z,B=H:(lambda h:np.array(h[0]) if h[0] else V3(x,-.14,z))(B.ray_cast(Vector((x,-.6,z)),Vector((0,1,0))))
    rimh=lambda a:math.radians(np.interp(ang(a),[0,.55,1.0,1.45,1.8,2.3,pi],[13,11,5,6,-4,-24,-28]))
    def tuck(o,limit,targets): # what pokes through cloth wound over it is pushed back under
        B=bvh(o)
        for t in targets:
            if not t: continue
            c=cos(t)
            for i,p in enumerate(c):
                if p[2]<1.38 or abs(p[0])>.17: continue
                x=V3(*Ch(p[2]),p[2]); d=p-x; r=np.linalg.norm(d); d/=r+1e-9; h=B.ray_cast(Vector(x),Vector(d),r+.004)
                if h[0] and r-h[3]<limit: c[i]=x+d*max(.02,h[3]-.003)
            setcos(t,c)
    def folds(amp,fr,sl): # cloth wound round: ridges running round and slightly down
        def f(a,t):
            u=fr*(t+sl*math.sin(a*.5+seed))+.7*n3(math.cos(a)*1.3,math.sin(a)*1.3,t*2.2); r=abs(math.sin(u*pi)); return amp*(r**.6-.45)+amp*.5*n3(math.cos(a)*3,math.sin(a)*3,t*6)
        return f
    def neckwrap(tint,trim='scarf',big=1.,z0=1.415,z1=1.525,w='neck'): # two fat turns of cloth round the neck, front hanging in a point
        fo=folds(.009*big,3.2,.35)
        o=ring('nwrap',N_,Ch,lambda a:z0-.055*math.exp(-(ang(a)/.75)**2)+.03*math.exp(-((ang(a)-1.57)/.5)**2),lambda a:z1+.012*math.cos(ang(a))*-1,.014*big,44,13,conv=20,sm=3,th=.012,far=.24,fold=lambda a,t:(fo(a,t)+.016*big*math.sin(pi*min(1,t*1.15))**.8,.006*math.sin(a*2+seed)),rmax=.125); add(o,trim,tint,w,False); return o
    def tail(tint,x,y,z,l=.24,w_=.10,trim='scarf',dirv=(0,1,0),wm='fit'): # hanging end of the cloth
        nu,nv=9,14; P=np.zeros((nu,nv,3)); d=unit(dirv); sd=np.cross(d,(0,0,1))
        for i in range(nu):
            for j in range(nv): u=i/(nu-1)-.5; v=j/(nv-1); f_=.010*math.sin(u*14+v*2)*(.4+v); q=V3(x,y,z)+sd*u*w_*(.55+.6*v)+V3(0,0,-l*v*(1-.35*abs(u)))+d*(f_+.03*math.sin(min(1,v*2)*pi/2)); h=T.ray_cast(Vector(q+d*.3),Vector(-d),.5); q=q if not h[0] else q+d*max(0,(np.array(h[0])-q)@d+.008+f_*.5); P[i,j]=q
        o=gridobj('tail',P); only(o); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; bpy.ops.object.modifier_apply(modifier='s'); add(o,trim,tint,wm,False,False)
    def lower(tint,trim,off,top,th=.004,bottom=1.475,fold=None,conv=7,nv=9,w='neck'): # cloth over nose, mouth and jaw
        o=ring('mask',H,Ch,lambda a:bottom,top,off,44,nv,conv=conv,sm=2,th=th,far=.24,fold=fold,rmax=.135); add(o,trim,tint,w,False); return o
    toplow=lambda a:np.interp(ang(a),[0,.22,.5,.9,1.4,pi],[1.612,1.607,1.600,1.608,1.640,1.655])
    def goggles(B,c,n,w=.165,h=.082,tint=(.03,.03,.032),lens=(.9,.62,.30),stz=None,bone='Head'):
        f=patch('gog',B,c,n,(0,0,1) if abs(n[2])<.9 else (0,1,0),w,h,.026,14,10,cyl=.088,conv=12,puff=.15,bev=.010,prof=lambda v:.90+.10*math.sin(pi*v)); add(f,'leather',tint,bone,cull=False); q=B2=bvh(f); h_=q.ray_cast(Vector(np.array(c)+np.array(n)*.3),Vector(-np.array(n))); p=patch('lens',B2,np.array(h_[0]),n,(0,0,1),w*.86,h*.70,.0035,13,7,cyl=.092,conv=10,puff=.6,sink=.002,prof=lambda v:.88+.12*math.sin(pi*v)); add(p,'lens',lens,bone,cull=False)
    def headband(z,h,off,tint,trim='strap',B=H,tilt=0.,gap=0,nv=4): # strap right round, tilt raises the front
        a0,a1=(0,2*pi) if not gap else (F+gap,F+2*pi-gap); o=ring('hband',B,Ch,lambda a:z+tilt*math.cos(ang(a))-h/2,lambda a:z+tilt*math.cos(ang(a))+h/2,off,40,nv,a0,a1,conv=8,th=.003,far=.24); add(o,trim,tint,'Head',cull=False)
    def headset(tint,B,off=.0,mic=True,z=1.612):
        for s in(-1,1):
            h=B.ray_cast(Vector((s*.4,-.040,z)),Vector((-s,0,0))); c=np.array(h[0]) if h[0] else V3(s*.08,-.04,z); c[0]=s*max(abs(c[0]),.076); o=rbox('cup',.062,.030,.076,.012,3); boxuv(o,900,TR['plastic']); place(o,c+V3(s*(.004+off),0,-.038),(s,0,-.06)); add(o,'plastic',tint,'Head'); o=rbox('pad',.066,.014,.080,.006,2); boxuv(o,900,TR['leather']); place(o,c+V3(s*(-.007+off),0,-.040),(s,0,-.06)); add(o,'leather',(.02,.02,.022),'Head')
            if mic and s>0: P=[c+V3(.018,-.025,-.022),c+V3(.014,-.055,-.036),c+V3(-.006,-.088,-.046),V3(.030,ey-.026,1.553)]; add(tubeo('boom',smoothp(resample(P,10),1),[.0028]*8+[.007,.006],6),'plastic',(.025,.025,.028),'Head',cull=False)
    def helmet(tint,ridge=True,cover=False):
        fo=(lambda a,t:.0016*n3(math.cos(a)*4,math.sin(a)*4,t*5)) if cover else None
        o=dome('helmet',H,CH,rimh,.023,48,13,conv=8,sm=4,th=.017,fold=fo,rfix=.12); add(o,'shell' if not cover else 'cordura',tint,'Head'); HB=bvh(o)
        # rails, front mount, velcro, back weight
        for s in(-1,1):
            P=[];U=[]
            for a in np.linspace(.95,2.25,12): az=F+s*a; e=rimh(az)+math.radians(np.interp(a,[.95,1.5,2.25],[13,11,15])); d=V3(math.cos(e)*math.cos(az),math.cos(e)*math.sin(az),math.sin(e)); h=HB.ray_cast(Vector(np.array(CH)+d*.4),Vector(-d)); P.append(np.array(h[0])+d*.003); U.append(d)
            add(strap('rail',P,U,.024,.009),'plastic',(.035,.037,.042),'Head')
        d=unit((0,-1,.42)); h=np.array(HB.ray_cast(Vector(np.array(CH)+d*.4),Vector(-d))[0]); o=rbox('shroud',.044,.011,.044,.004,1,.15); boxuv(o,900,TR['metal']); place(o,h-d*.002-V3(0,0,.020),d); add(o,'metal',(.05,.052,.058),'Head')
        d=unit((0,1,.12)); h=np.array(HB.ray_cast(Vector(np.array(CH)+d*.4),Vector(-d))[0]); o=rbox('cw',.095,.024,.05,.008,2); boxuv(o,900,TR['cordura']); place(o,h-d*.004-V3(0,0,.02),d); add(o,'cordura',np.array(tint)*.8,'Head')
        if kd!='gasmask': # chin strap from both sides to a cup
            for s in(-1,1):
                for y in(-.075,-.012):
                    way=[V3(s*.083,y,1.655),V3(s*.076,y*.6-.030,1.60),V3(s*.056,-.082,1.545),V3(s*.024,-.118,1.518)]; P,U=drape(H,way,10,.004,lambda q:V3(0,-.05,q[2])); add(strap('chin',P,U,.014,.003),'strap2',(.035,.038,.045),'Head',cull=False)
            h=H.ray_cast(Vector((0,-.3,1.522)),Vector((0,1,0)))[0]; p=patch('chinc',H,np.array(h),(0,-1,-.35),(0,0,1),.070,.030,.006,9,6,cyl=.045,conv=6); add(p,'leather',(.035,.037,.042),'Head',cull=False)
        return HB
    base_=len(K.parts)
    if kd=='shemagh':
        w=X['wrap']; dome_=dome('wrap',H,CH,lambda a:math.radians(np.interp(ang(a),[0,.6,1.0,1.5,2.2,pi],[7,4,-6,-22,-38,-42])),.015,52,18,conv=10,sm=3,th=.012,fold=folds(.0075,4.2,.30)); add(dome_,'scarf',w,'Head',False)
        lower(np.array(w)*.96,'scarf',.012,lambda a:np.interp(ang(a),[0,.25,.6,1.0,1.4,pi],[1.612,1.606,1.604,1.625,1.66,1.66]),.009,1.468,fold=lambda a,t:(folds(.0055,3.0,.3)(a,t),0),conv=14,nv=13); neckwrap(np.array(w)*.93,big=1.15); tail(np.array(w)*.9,.045,.055,1.47,.30,.15,'scarf',(0,1,0)); tail(np.array(w)*.95,-.05,-.12,1.43,.17,.12,'scarf',(0,-1,0))
        q=rbox('knot',.05,.04,.045,.016,2); boxuv(q,900,TR['scarf']); place(q,V3(-.074,-.0,1.615),(-1,.5,0)); add(q,'scarf',w,'Head',False)
    if kd=='balaclava':
        w=X['wrap']; add(dome('bala',H,CH,lambda a:math.radians(np.interp(ang(a),[0,.45,.75,1.0,pi],[3,2,-6,-24,-34])),.0055,48,13,conv=3,sm=2,th=.004),'knit',w,'Head',False); lower(w,'knit',.0055,lambda a:np.interp(ang(a),[0,.25,.6,.95,1.25,pi],[1.614,1.609,1.608,1.626,1.66,1.66]),.004,1.465,conv=4,nv=11)
        headband(1.678,.030,.010,(.045,.04,.034),'strap',tilt=.012); neckwrap((.20,.165,.105),'jersey',.75,1.42,1.50)
    if kd=='bandana':
        w=X['wrap']; o=lower(w,'scarf',.007,lambda a:np.interp(ang(a),[0,.2,.6,1.2,1.6,pi],[1.614,1.608,1.598,1.600,1.606,1.585]),.004,1.488,fold=lambda a,t:(.0035*math.sin(t*9+3*math.sin(a*2))*(1-t)+.006*(1-t)*math.exp(-(ang(a)/.6)**2),-.030*(1-t)*math.exp(-(ang(a)/.55)**2)),conv=12); tail(w,.012,.045,1.565,.10,.05,'scarf',(0,1,0),'neck'); tail(np.array(w)*.9,-.018,.045,1.56,.13,.045,'scarf',(0,1,0),'neck')
        headband(1.700,.034,.006,(.07,.055,.04),'strap',tilt=.008); c=face(0,1.708); goggles(H,c,unit((0,-1,.52)),.158,.072,(.075,.055,.038),(.42,.20,.06))
    if kd=='beard':
        w=X['wrap']; add(dome('cloth',H,CH,lambda a:math.radians(np.interp(ang(a),[0,.7,1.3,1.8,pi],[17,14,7,-2,-14])),.009,48,14,conv=8,sm=3,th=.009,fold=folds(.0055,3.4,.55)),'scarf',np.array(w)*.62,'Head',False); q=rbox('knot',.045,.035,.04,.014,2); boxuv(q,900,TR['scarf']); place(q,V3(.0,.052,1.632),(0,1,0)); add(q,'scarf',np.array(w)*.62,'Head',False); tail(np.array(w)*.60,.014,.058,1.64,.17,.06,'scarf',(0,1,0),'Head'); neckwrap(np.array(w)*.85,'scarf',.9,1.405,1.478)
    if kd=='headscarf':
        w=X['wrap']; add(dome('cloth',H,CH,lambda a:math.radians(np.interp(ang(a),[0,.7,1.2,1.7,2.4,pi],[21,17,2,-14,-26,-30])),.012,50,15,conv=9,sm=3,th=.010,fold=folds(.006,3.6,.35)),'scarf',w,'Head',False); o=rbox('bun',.085,.055,.075,.026,3); boxuv(o,900,TR['scarf']); place(o,V3(0,.038,1.655),(0,1,.15)); add(o,'scarf',np.array(w)*.95,'Head',False); neckwrap(np.array(w)*.85,big=1.1,z0=1.41,z1=1.50); tail(np.array(w)*.9,-.06,-.12,1.42,.20,.13,'scarf',(0,-1,0)); c=face(0,1.70); headband(1.695,.026,.024,(.06,.045,.032),'strap',tilt=.012); D_=K.parts[-6:]; goggles(bvh(*[o for o in K.parts if o.name.startswith('cloth')],) if 1 else H,V3(0,-.165,1.712),unit((0,-1,.45)),.150,.066,(.06,.046,.034),(.25,.22,.17))
    if kd=='goggles':
        HB=helmet(X['helmet'],cover=True); neckwrap((.075,.095,.125),'jersey',.7,1.43,1.505); f=face(0,1.632); goggles(H,f+V3(0,.006,0),(0,-1,0),.162,.078,(.028,.03,.034),(.40,.27,.14)); headband(1.640,.026,.005,(.03,.032,.037),'strap',B=H,gap=.75)
        headset((.05,.055,.062),H,.004)
    if kd=='helmet':
        HB=helmet(X['helmet']); headset((.075,.08,.085),H,.004); neckwrap((.12,.13,.15),'jersey',.62,1.43,1.500)
    if kd=='gasmask':
        # hood, rubber face piece, two eyes, twin filters
        add(dome('hood',H,CH,lambda a:math.radians(np.interp(ang(a),[0,.45,.75,1.0,pi],[8,8,2,-20,-34])),.010,44,11,conv=8,sm=3,th=.008),'jersey',np.array(X['shirt'])*.85,'Head',False); HB=helmet(X['helmet'])
        lower(np.array(X['shirt'])*.85,'jersey',.012,lambda a:np.interp(ang(a),[0,.6,.95,1.3,pi],[1.50,1.52,1.60,1.66,1.66]),.006,1.455,conv=12,nv=10); neckwrap(np.array(X['shirt'])*.8,'jersey',.7,1.42,1.50)
        m=ring('gmask',H,Ch,lambda a:np.interp(ang(a),[0,.5,1.25],[1.500,1.512,1.56]),lambda a:np.interp(ang(a),[0,.6,1.25],[1.690,1.686,1.655]),lambda a:.019*math.cos(min(1.4,ang(a))*.9)**.5+.002,30,14,F-1.22,F+1.22,conv=10,sm=4,th=.010,far=.24); add(m,'leather',(.030,.032,.036),'Head',False); MB=bvh(m)
        for s in(-1,1):
            n=unit((s*.30,-1,.04)); h=np.array(MB.ray_cast(Vector(V3(s*.036,-.05,1.634)+n*.3),Vector(-n))[0]); o=cyl('eyer',.0315,.014,22,.005); boxuv(o,900,TR['plastic']); place(o,h-n*.006,n); add(o,'plastic',(.045,.048,.054),'Head'); o=cyl('eyeg',.0255,.0035,20,.0015); boxuv(o,1800,TR['lens']); place(o,h+n*.0075,n); add(o,'lens',(.26,.30,.36),'Head',cull=False)
            n=unit((s*.92,-.62,-.32)); c=V3(s*.050,-.128,1.528); 
            for r,d0,d1,t in((.026,0,.012,'leather'),(.040,.011,.034,'plastic'),(.037,.034,.040,'metal')): o=cyl('filt',r,d1-d0,20,.003); boxuv(o,900,TR[t]); place(o,c+n*d0,n); add(o,t,(.05,.056,.062) if t!='leather' else (.025,.026,.03),'Head')
        o=cyl('valve',.024,.018,18,.005); boxuv(o,900,TR['plastic']); h=np.array(MB.ray_cast(Vector((0,-.4,1.552)),Vector((0,1,0)))[0]); place(o,h+V3(0,.004,0),(0,-1,-.25)); add(o,'plastic',(.06,.066,.072),'Head'); headband(1.625,.018,.014,(.03,.032,.036),'strap2',gap=1.15); headband(1.665,.018,.014,(.03,.032,.036),'strap2',gap=1.15)
    if kd=='cap':
        t=X['helmet']; rc=lambda a:math.radians(np.interp(ang(a),[0,.8,1.5,2.3,pi],[17,13,6,0,-2])); o=dome('cap',H,CH,rc,.0085,48,11,conv=8,sm=4,th=.004,rfix=.10,fold=lambda a,q:-.0012*math.exp(-((math.sin(a*3))/.06)**2)+.004*(1-q)*math.exp(-(ang(a)/1.)**2)); add(o,'cordura',t,'Head',False); CB=bvh(o); nu,nv=17,8; P=np.zeros((nu,nv,3))
        for i in range(nu):
            a=F+(i/(nu-1)-.5)*1.85; e=rc(a)+.03; d=V3(math.cos(e)*math.cos(a),math.cos(e)*math.sin(a),math.sin(e)); h=CB.ray_cast(Vector(np.array(CH)+d*.4),Vector(-d)); b=np.array(h[0]) if h[0] else np.array(CH)+d*.1; u=(i/(nu-1)-.5)*2; L=.072*(1-abs(u)**2.6)+.001
            for j in range(nv): q=j/(nv-1); P[i,j]=b+V3(u*.006*q,-L*q,-.020*q*q*(L/.07)-.012*abs(u)**2*q-.004)
        o=gridobj('bill',P); only(o); m=o.modifiers.new('s','SOLIDIFY'); m.thickness=.004; bpy.ops.object.modifier_apply(modifier='s'); recalc(o); add(o,'cordura',np.array(t)*.9,'Head',False); headset((.10,.105,.11),bvh(*[H] and [o]) if 0 else H,.004,z=1.622)
        P=[]; U=[]
        for t_ in np.linspace(-1,1,25): a=t_*1.42; d=V3(math.sin(a),.0,math.cos(a)); h=CB.ray_cast(Vector(V3(0,-.040,1.652)+d*.4),Vector(-d)); P.append(V3(0,-.040,1.652)+d*((np.array(h[0])-V3(0,-.040,1.652))@d+.006 if h[0] else .095)); U.append(d)
        add(strap('hsb',smoothp(P,2),U,.022,.007),'plastic',(.04,.042,.046),'Head',cull=False); neckwrap((.16,.17,.18),'jersey',.65,1.43,1.495)
        # dark glasses
        for s in(-1,1): n=unit((s*.30,-1,.0)); h=face(s*.031,1.629); p=patch('shade',H,h+V3(0,-.010,0),n,(0,0,1),.052,.036,.010,9,8,cyl=.07,conv=8,puff=.3,prof=lambda v:.80+.20*math.sin(pi*min(1,.25+v*.6)),bev=.004,sink=-.006); add(p,'lens',(.22,.20,.18),'Head',cull=False); P=[h+V3(s*.022,-.004,.012),V3(s*.074,-.105,1.640),V3(s*.079,-.040,1.638)]; add(strap('arm',resample(P,7),[(s,0,0)]*7,.006,.003),'plastic',(.02,.02,.022),'Head',cull=False)
    if kd=='balahelm':
        w=(.050,.058,.075); lower(w,'jersey',.0055,lambda a:np.interp(ang(a),[0,.25,.6,.95,1.25,pi],[1.612,1.607,1.600,1.616,1.64,1.64]),.004,1.465,conv=5,nv=11); add(dome('bala',H,CH,lambda a:math.radians(np.interp(ang(a),[0,.45,.75,1.0,pi],[9,8,-2,-20,-30])),.005,44,9,conv=3,sm=2,th=.004),'jersey',w,'Head',False); HB=helmet(X['helmet']); headset((.055,.06,.068),H,.004,mic=True)
        d=unit((0,-1,.62)); h=np.array(HB.ray_cast(Vector(np.array(CH)+d*.4),Vector(-d))[0]); goggles(HB,h,d,.158,.074,(.03,.032,.037),(.14,.20,.30)); headband(1.70,.024,.005,(.035,.04,.05),'strap',B=HB,tilt=.03,gap=.6); neckwrap((.075,.085,.105),'jersey',.7,1.42,1.49)
    for o in K.parts[base_:]:
        n=o.name.split('.')[0]
        if n in('mask','bala','hood','wrap','gmask','cloth','cap'): tuck(o,.040,[S['hd']])
        if n=='nwrap': tuck(o,.014,[S['fit'],S['J']]); tuck(o,.03,[S['hd']])
