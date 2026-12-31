# numpy: turns the baked geometry maps (position, normal, occlusion, convexity) into colour / normal / ORM pictures. All looks live here.
#   nice -n 10 /opt/jungle/bl/bin/python paint.py marten
import sys, os, json, time, math, numpy as np; from PIL import Image, ImageDraw, ImageFont; from scipy import ndimage as nd
D=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,D); import marks
W='/opt/jungle/work/guns'; A=D+'/../../assets/guns/'; id=sys.argv[1]; T0=time.time(); MATS=json.load(open(D+'/mats.json'))
Z=np.load(W+f'/{id}.npz'); mask=Z['mask']; R=mask.shape[0]; ij=np.where(mask); P=Z['pos'][ij]; N=Z['nor'][ij]; N/=np.linalg.norm(N,axis=1)[:,None]+1e-9; M=Z['mid'][ij]
def soft(a,s):   # blur inside islands only
    w=nd.gaussian_filter(mask.astype('f4'),s); return nd.gaussian_filter(np.where(mask,a,0).astype('f4'),s)/np.maximum(w,1e-4)
occ=Z['occ'].astype('f4'); ao=soft(occ[...,0],1.1)[ij]; conv=np.clip(1-soft(occ[...,1],.9)[ij],0,1); crev=soft(occ[...,2],.9)[ij]
dx=np.linalg.norm(np.diff(Z['pos'],axis=1),axis=2)[mask[:,1:]&mask[:,:-1]]; TEX=float(np.median(dx));
_e=lambda ax: (lambda d,o: np.where(o&(d<TEX*3),d,np.nan))(np.linalg.norm(np.roll(Z['pos'],-1,ax)-Z['pos'],axis=2),mask&np.roll(mask,-1,ax))
LT=np.nanmean(np.stack([_e(0),_e(1)]),axis=0); LT=np.where(np.isnan(LT),0,LT); _w=nd.uniform_filter((LT>0).astype('f4'),9); LT=np.where(_w>.02,nd.uniform_filter(LT.astype('f4'),9)/np.maximum(_w,1e-3),TEX)   # local texel size, metres
print(id,'texel %.3f mm'%(TEX*1e3), 'conv pct',np.percentile(conv,[10,50,90,99]).round(2),'ao',np.percentile(ao,[5,50,95]).round(2))
rng=np.random.default_rng(7); VOL=[rng.random((48,48,48)).astype('f4') for _ in range(4)]
def noise(p,f,k=0):
    q=p*np.asarray(f,'f4')+k*7.13; i=np.floor(q); t=q-i; t=t*t*(3-2*t); return nd.map_coordinates(VOL[k%4],(i+t).T,order=1,mode='grid-wrap')
def fbm(p,f,o=4,k=0):
    s=0;a=.5;n=0
    for j in range(o): s=s+a*noise(p,np.asarray(f)*2.03**j,k+j); n+=a; a*=.5
    return s/n
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
mix=lambda a,b,t: a+(b-a)*(t[:,None] if np.ndim(a)>1 or np.ndim(b)>1 or np.ndim(a)==1 and len(np.atleast_1d(a))==3 else t)
def scr_sheet(n,seed,L=(40,260),w=1):
    S=1024; im=Image.new('L',(S*2,S*2),0); d=ImageDraw.Draw(im); r=np.random.default_rng(seed)
    for _ in range(n):
        x,y=r.random(2)*S*2; a=r.normal(0,.55)+(math.pi/2 if r.random()<.2 else 0); l=r.uniform(*L); b=int(r.uniform(60,255)); c=r.normal(0,.12); pts=[(x+math.cos(a+c*t)*l*t,y+math.sin(a+c*t)*l*t) for t in np.linspace(0,1,6)]
        for ox in (0,-S*2):
            for oy in (0,-S*2): d.line([(u+ox,v+oy) for u,v in pts],fill=b,width=w)
    return np.asarray(im.resize((S,S),Image.BOX),'f4')/255
SCR=scr_sheet(520,3); SCR2=scr_sheet(120,5,(150,700),2)
def scratches(p,n,sheet,mpp):
    ax=np.argmax(np.abs(n),1); u=np.where(ax==2,p[:,0],p[:,2])/mpp; v=np.where(ax==1,p[:,0],p[:,1])/mpp; return nd.map_coordinates(sheet,(v%1024,u%1024),order=1,mode='grid-wrap')
col=np.zeros((len(P),3),'f4'); rough=np.zeros(len(P),'f4'); metal=np.zeros(len(P),'f4'); H=np.zeros(len(P),'f4')   # H in metres
C=lambda h: np.array([int(h[i:i+2],16)/255 for i in (0,2,4)],'f4')
# name: base, rough, metal, wear colour, wear rough, wear amount 0..1, mottling, scratch
METAL={'steel':('46484c',.44,'a3a29d',.30,.62,.10,.5),'blued':('3a3e47',.27,'9b9a96',.24,.55,.06,.4),'bare':('9a9893',.30,'c9c6bf',.22,.5,.10,.7),'nickel':('8b8a86',.33,'c6c2ba',.20,.55,.06,.5),'brass':('b98d47',.30,'e0bd78',.22,.4,.10,.5),'bladecoat':('46484a',.42,'b7b6b2',.22,.55,.08,.8),'edge':('b4b4b2',.24,'d4d3cf',.18,.4,.05,.7),'block':('6a6c70',.38,'b0afab',.26,.55,.08,.5)}
PLAST={'polymer':('1b1c1f',.54,'4a4a4a',.10),'polymer2':('222325',.62,'565553',.10),'grip':('18191b',.70,'3c3c3c',.08),'rubber':('1b1b1c',.82,'333333',.10),'green':('3f4a2f',.55,'8b8868',.10),'red':('741711',.42,'c4604e',.10),'redgrip':('8c1c12',.48,'c86a58',.10),'keys':('34363a',.5,'77777a',.10),'dark':('070707',.9,'070707',0),'tape':('2a2a2b',.5,'4a4a4a',.15)}
GAIN=4.
PAINT={'olive':('4b5232',.50),'grey':('6c7671',.46),'yellow':('c79a1f',.45)}
def dust(c,r,p,n,a,cr,amt=1.):
    'sand in the crevices and a breath of it on upward faces'
    k=amt*np.clip((1-ss(.35,.95,cr))*.55*ss(.35,.7,fbm(p,220,3,1))+.10*ss(.2,.9,n[:,1])*ss(.4,.75,fbm(p,70,3,2)),0,1); return mix(c,C('9a8468')*.8,k),r+(.85-r)*k
for i,name in enumerate(MATS):
    m=M==i
    if not m.any(): continue
    p,n,a,cv,cr=P[m],N[m],ao[m],conv[m],crev[m]; f1,f2=fbm(p,60,4,0),fbm(p,420,3,1); s1=scratches(p,n,SCR,.00016); s2=scratches(p[:,[2,1,0]]*np.array([1,1,-1]),n,SCR2,.00022); h=np.zeros(len(p),'f4')
    if name in METAL:
        b,r0,wc,wr,wa,mot,sc=METAL[name]; c=np.repeat(C(b)[None],len(p),0)*(1+mot*(f1-.5)*2.2+.05*(f2-.5))[:,None]; r=r0+.16*(f1-.5)+.10*(f2-.5)+.10*(fbm(p,(26,26,26),3,2)-.5)*2
        if name in('nickel','bare','edge','block'): r=r+.05*(noise(p,(2600,2600,60),1)-.5)*2; h+=1.2e-6*noise(p,(2600,2600,60),1)
        if name=='steel': h+=9e-6*fbm(p,900,2,3)
        big=ss(.52,.72,fbm(p,38,3,3)); w=np.clip(ss(.30,.78,cv+.55*(f2-.5)+.30*(f1-.5)+.12*big)*wa*(.55+.75*big),0,1); s=np.clip(s1*sc*.55*(.35+.65*big)+s2*sc*.5,0,1)*(cr>.6); w=np.maximum(w,s*.75)
        c=mix(c,np.repeat(C(wc)[None],len(p),0),w); r=r+(wr-r)*w; me=np.ones(len(p),'f4'); h-=s*7e-6
        c*=(.45+.55*ss(.0,.8,cr))[:,None]; c,r=dust(c,r,p,n,a,cr,.15 if name in('bladecoat','edge') else .4); me=me-.5*(1-ss(.3,.8,cr))*.6
        if name=='bladecoat': k=ss(.05,.11,-n[:,1])*ss(.9,.6,-n[:,1])*ss(.0585,.0600,p[:,2]); g_=noise(p,(1800,160,1800),2)-.5; c=mix(c,np.repeat(C('a3a29e')[None],len(p),0)*(1+.25*g_)[:,None],k*.92); r=r+(.27+.12*g_-r)*k; me=me+(1-me)*k; h+=k*3e-6*g_
    elif name in PLAST:
        b,r0,wc,wa=PLAST[name]; c=np.repeat(C(b)[None],len(p),0)*(1+(.07 if name=='green' else .13)*(f1-.5)*2)[:,None]; r=r0+.14*(f1-.5)+.06*(f2-.5); me=np.zeros(len(p),'f4')
        w=np.clip(ss(.30,.85,cv+.5*(f2-.5))*.55+s1*.35+s2*.3,0,1)*min(1,wa*8); c=mix(c,np.repeat(C(wc)[None],len(p),0),w); r=r-.10*w; h-=s2*8e-6; h+=1.3e-5*fbm(p,900,2,2)
        if name in('grip','redgrip'):
            q=p/.00155; ax=np.argmax(np.abs(n),1); u=np.where(ax==2,q[:,0],q[:,2]); v=np.where(ax==1,q[:,0],q[:,1]); row=np.floor(v/.866); uu=u+.5*(row%2); d=np.hypot((uu%1)-.5,((v/.866)%1-.5)*.866); st=1-ss(.18,.42,d); edge_=1-ss(.18,.45,cv); st*=edge_; h+=5.5e-5*st; c=c*(1-.28*(1-st)*edge_)[:,None]; r=r+.06*(1-st)
        if name=='green': h+=2.5e-5*fbm(p,900,2,1)
        if name=='tape': ph=(p[:,1]/.011+.12*np.sin(p[:,0]*60)+p[:,2]*6)%1; h+=6e-5*ph; c*=(.8+.25*ph)[:,None]; h+=2e-5*noise(p,(3000,900,3000),1)
        c*=(.5+.5*ss(0,.8,cr))[:,None]
        if name!='dark': c,r=dust(c,r,p,n,a,cr,.4)
    elif name in PAINT:
        b,r0=PAINT[name]; c=np.repeat(C(b)[None],len(p),0)*(1+.18*(f1-.5)*2)[:,None]; r=r0+.2*(f1-.5)+.06*(f2-.5); me=np.zeros(len(p),'f4')
        chip=ss(.46,.56,cv*.85+.55*(fbm(p,520,3,2)-.5)+.25*(f1-.5))*1.; chip=np.maximum(chip,ss(.35,.6,s2)*.9); rust=ss(.5,.62,fbm(p,300,3,3)); cc=mix(np.repeat(C('8d8b86')[None],len(p),0),C('5a3c28'),rust*.6); c=mix(c,cc,chip); r=r+(.38+.3*rust-r)*chip; me=chip*(1-.7*rust); h-=chip*4e-5; h+=1.5e-5*fbm(p,900,2,1); c*=(.5+.5*ss(0,.8,cr))[:,None]; c,r=dust(c,r,p,n,a,cr,1)
    elif name in('wood','walnut'):
        q=p.copy(); 
        if name=='walnut': q=p[:,[0,2,1]]*np.array([1,1,-1]); 
        wob=np.column_stack([noise(q,(14,14,7),k)-.5 for k in (0,1)]); X=q[:,0]+.021+.020*wob[:,0]; Y=q[:,1]*.42+.052+.026*wob[:,1]; d=np.hypot(X,Y); ph=d*640+2.2*fbm(q,(60,60,9),3,2); ring=ph%1; ring=np.where(ring<.78,ring/.78,(1-ring)/.22); late=ring**2.2
        fib=noise(q,(1000,1000,30),1)*.6+noise(q,(560,560,14),2)*.4; pore=ss(.66,.80,noise(q,(800,800,55),3))*(.35+.65*late); fig=fbm(q,(30,30,12),3,3)
        A1,B1,K=('7d4c2a','4f2d17','25120a') if name=='wood' else ('6b4024','452711','1d0f07'); c=mix(np.repeat(C(A1)[None],len(p),0),C(B1),np.clip(.55*late+.5*(fib-.5)+.9*(fig-.42),0,1)); c=mix(c,C(K),pore*.62); c*=(1+.22*(fib-.5))[:,None]
        r=.40+.16*(f1-.5)+.12*pore+.08*(fib-.5); me=np.zeros(len(p),'f4'); h-=3.5e-5*pore+1.2e-5*(1-late)+8e-6*fib
        rub=ss(.42,.85,cv+.5*(f1-.5)+.2*(f2-.5)); c=mix(c,C('c08a55'),rub*.45); r+=.12*rub; dent=ss(.62,.8,fbm(p,(130,130,60),2,1))*ss(.55,.7,noise(p,35,2)); h-=9e-5*dent; c*=(1-.2*dent)[:,None]; sk=np.maximum(ss(.3,.8,s2),ss(.55,1,s1)*.5); h-=5e-5*sk; c=mix(c,C('b98455'),sk*.35); grime=1-ss(.15,.95,cr); c*=(1-.62*grime)[:,None]; c,r=dust(c,r,p,n,a,cr,.5)
    elif name in('canvas','strap','rag'):
        pitch={'canvas':.00115,'strap':.0013,'rag':.0009}[name]; ax=np.argmax(np.abs(n),1); u=np.where(ax==0,p[:,2],p[:,0])/pitch; v=np.where(ax==1,p[:,2],p[:,1])/pitch; ck=(np.floor(u)+np.floor(v))%2; bump=np.where(ck>0,np.abs(np.sin(math.pi*u)),np.abs(np.sin(math.pi*v))); h+=5e-5*bump; b={'canvas':'8f7b56','strap':'5c5a41','rag':'b3a68a'}[name]
        c=np.repeat(C(b)[None],len(p),0)*(.70+.36*bump+.55*(f1-.5)+.12*(noise(p,(900,900,900),1)-.5))[:,None]; r=.90-.05*bump; me=np.zeros(len(p),'f4'); c=mix(c,C('c2ad84'),ss(.35,.9,cv)*.45); st=ss(.55,.7,fbm(p,24,4,2)); c*=(1-.28*st)[:,None]; c*=(.4+.6*ss(0,.85,cr))[:,None]
        if name=='rag': c=mix(c,C('4a3a26'),ss(.150,.128,p[:,1])*.7)
    elif name in('lens','redlens'):
        g=np.clip(np.hypot(p[:,0],p[:,1]-spec_sight)/.022,0,1) if (spec_sight:=marks.LENS.get(id,0)) else np.zeros(len(p)); c=mix(np.repeat(C('33208a')[None],len(p),0),C('1f8a86'),ss(.2,1,g)); r=np.full(len(p),.05,'f4'); me=np.full(len(p),.75,'f4')
    elif name=='amber':
        lv=.028; c=mix(np.repeat(C('4e2706')[None],len(p),0),C('2a1404'),ss(-.06,.06,p[:,1])); c=mix(c,C('7a4410'),ss(lv+.002,lv-.0005,p[:,1])*.35); r=.07+.10*ss(.5,.75,fbm(p,40,4,1)); me=np.full(len(p),.0,'f4'); c=mix(c,C('9a8468'),.16*ss(.5,.8,fbm(p,50,4,2)))
    else:   # screen
        c=np.repeat(C('0a0a0b')[None],len(p),0); r=np.full(len(p),.12,'f4')+.1*(f1-.5); me=np.zeros(len(p),'f4')
    c*=(.62+.38*ss(.05,.85,a))[:,None]; col[m]=c; rough[m]=r; metal[m]=me; H[m]=h*GAIN
# engraving, print and recesses, drawn in metres on six flat sheets around the item
class Sheet:
    PX=.000125
    def __init__(s): s.c={}
    ax={'+x':(2,-1,1,0,1),'-x':(2,1,1,0,-1),'+y':(0,-1,2,1,1),'-y':(0,1,2,1,-1),'-z':(0,-1,1,2,-1),'+z':(0,1,1,2,1)}   # a axis, a sign, b axis, facing axis, facing sign
    def get(s,side):
        if side not in s.c:
            a,sg,b,_,_=s.ax[side]; A_=P[:,a]*sg; a0,a1,b0,b1=A_.min()-.01,A_.max()+.01,P[:,b].min()-.01,P[:,b].max()+.01; sz=(int((a1-a0)/s.PX),int((b1-b0)/s.PX)); s.c[side]=dict(o=(a0,b1),h=np.zeros(sz[::-1],'f4'),i=np.zeros(sz[::-1]+(4,),'f4'),sz=sz)
        return s.c[side]
    def put(s,side,at,im,depth,fill,op=1):
        'at = (first coordinate as named by the axis letter pair, second): x sides take (z,y), y sides (x,z), z sides (x,y)'
        k=s.get(side); sg=s.ax[side][1]; x=int((at[0]*sg-k['o'][0])/s.PX-im.width/2); y=int((k['o'][1]-at[1])/s.PX-im.height/2); a=np.asarray(im,'f4')/255; H_,W_=k['h'].shape; x0,y0=max(0,x),max(0,y); x1,y1=min(W_,x+im.width),min(H_,y+im.height)
        if x1<=x0 or y1<=y0: return
        a=a[y0-y:y1-y,x0-x:x1-x]; k['h'][y0:y1,x0:x1]-=a*depth*1e-3
        if fill: t=k['i'][y0:y1,x0:x1]; f=C(fill); t[...,:3]=np.where(a[...,None]>.02,f,t[...,:3]); t[...,3]=np.maximum(t[...,3],a*op)
    def text(s,side,at,txt,h=3,depth=.12,fill=None,rot=0,font='crosextra/Carlito-Bold.ttf',op=1):
        f=ImageFont.truetype('/usr/share/fonts/truetype/'+font,int(h*1e-3/s.PX*1.38)); bb=f.getbbox(txt); im=Image.new('L',(bb[2]-bb[0]+8,bb[3]-bb[1]+8),0); ImageDraw.Draw(im).text((4-bb[0],4-bb[1]),txt,255,font=f); s.put(side,at,im.rotate(rot,expand=True,resample=Image.BICUBIC) if rot else im,depth,fill,op)
    def shape(s,side,at,fn,size,depth=.3,fill=None,op=1):
        n=int(size*1e-3/s.PX)+4; im=Image.new('L',(n*3,n*3),0); fn(ImageDraw.Draw(im),n*3/2,3e-3/s.PX); s.put(side,at,im.resize((n,n),Image.LANCZOS),depth,fill,op)
    def hexs(s,side,at,r=1.6,depth=.9): s.shape(side,at,lambda d,c,k:d.polygon([(c+r*k*math.cos(i*math.pi/3+.3),c+r*k*math.sin(i*math.pi/3+.3)) for i in range(6)],fill=255),r*2.2,depth,'050505',.85)
    def slot(s,side,at,r=2.6,w=.8,rot=30,depth=.6): a=math.radians(rot); s.shape(side,at,lambda d,c,k:d.line([(c-r*k*math.cos(a),c-r*k*math.sin(a)),(c+r*k*math.cos(a),c+r*k*math.sin(a))],fill=255,width=int(w*k)),r*2.2,depth,'050505',.8)
    def dot(s,side,at,r=1,depth=0,fill='ffffff',op=1): s.shape(side,at,lambda d,c,k:d.ellipse([c-r*k,c-r*k,c+r*k,c+r*k],fill=255),r*2.2,depth,fill,op)
    def ring(s,side,at,r=1,w=.3,depth=.1,fill=None): s.shape(side,at,lambda d,c,k:d.ellipse([c-r*k,c-r*k,c+r*k,c+r*k],outline=255,width=max(1,int(w*k))),r*2.3,depth,fill)
    def line(s,side,p,q,w=.4,depth=.25,fill=None,op=1):
        sg=s.ax[side][1]; a=((p[0]+q[0])/2,(p[1]+q[1])/2); dx=(q[0]-p[0])*sg/s.PX; dy=-(q[1]-p[1])/s.PX; w_=int(abs(dx)+w*1e-3/s.PX)+6; h_=int(abs(dy)+w*1e-3/s.PX)+6; im=Image.new('L',(w_*2,h_*2),0); ImageDraw.Draw(im).line([(w_-dx,h_-dy),(w_+dx,h_+dy)],fill=255,width=max(2,int(w*2e-3/s.PX))); s.put(side,a,im.resize((w_,h_),Image.LANCZOS),depth,fill,op)
    def rect(s,side,p,q,depth=.2,fill=None,r=0,op=1):
        a=((p[0]+q[0])/2,(p[1]+q[1])/2); w_=int(abs(q[0]-p[0])/s.PX); h_=int(abs(q[1]-p[1])/s.PX); im=Image.new('L',(w_+4,h_+4),0); ImageDraw.Draw(im).rounded_rectangle([2,2,w_+1,h_+1],radius=int(r*1e-3/s.PX),fill=255); s.put(side,a,im,depth,fill,op)
S=Sheet(); getattr(marks,id,lambda s:None)(S)
for side,k in S.c.items():
    a,sg,b,fa,fs=S.ax[side]; m=np.where(N[:,fa]*fs>.62)[0]; r=(k['o'][1]-P[m,b])/S.PX; c=(P[m,a]*sg-k['o'][0])/S.PX; s=TEX/S.PX*.45; hh=nd.gaussian_filter(k['h'],s); H[m]+=nd.map_coordinates(hh,(r,c),order=1)
    im=[nd.gaussian_filter(k['i'][...,3],s*.8)]; al=nd.map_coordinates(im[0],(r,c),order=1); rgb=np.column_stack([nd.map_coordinates(nd.maximum_filter(k['i'][...,j],3),(r,c),order=0) for j in range(3)]); wn=1-.55*ss(.45,.75,fbm(P[m],600,3,2)+.4*conv[m]); al=np.clip(al*wn,0,1); dark=rgb.max(1)<.06; al=np.where(dark,np.clip(al/np.maximum(wn,.01),0,1),al)
    d=-nd.map_coordinates(hh,(r,c),order=1); col[m]*=(1-.45*np.clip(d/2e-4,0,1))[:,None]; col[m]=mix(col[m],rgb,al); rough[m]+=(.6-rough[m])*al; metal[m]*=1-al
# assemble and pad past the island edges
def full(v,c=1): a=np.zeros((R,R) if c==1 else (R,R,c),'f4'); a[ij]=v; return a
di=nd.distance_transform_edt(~mask,return_distances=False,return_indices=True); pad=lambda a:a[di[0],di[1]]
h=pad(full(H)); gx=(np.roll(h,-1,1)-h)/LT; gy=(np.roll(h,-1,0)-h)/LT; inner=mask&np.roll(mask,-1,0)&np.roll(mask,-1,1); gx=pad(np.where(inner,gx,0)); gy=pad(np.where(inner,gy,0)); nn=np.dstack([-gx,-gy,np.ones_like(gx)]); nn/=np.linalg.norm(nn,axis=2)[...,None]
Cimg=pad(np.clip(full(col,3),0,1)); O=np.clip(np.dstack([pad(full(.25+.75*ss(0,.9,ao))),pad(full(np.clip(rough,.04,1))),pad(full(np.clip(metal,0,1)))]),0,1)
os.makedirs(A+'s',exist_ok=True); tot=0; big=R>=1500
for nm,a,q in (('c',Cimg,82 if id!='bomb' else 68),('n',nn*.5+.5,84 if id!='bomb' else 72),('r',O,72 if id!='bomb' else 60)):
    im=Image.fromarray((a*255+.5).clip(0,255).astype('u1')); f=A+f'{id}_{nm}.webp'; im.save(f,quality=q,method=6,use_sharp_yuv=True); g=A+f's/{id}_{nm}.webp'; im.resize((R//2,R//2),Image.LANCZOS).save(g,quality=q-4,method=6,use_sharp_yuv=True); tot+=os.path.getsize(f); print(nm,os.path.getsize(f)//1024,'KB small',os.path.getsize(g)//1024)
print(f'{id} painted {tot//1024} KB in {time.time()-T0:.0f}s')
