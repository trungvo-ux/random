# White-on-clear side views for the buy menu and kill feed, drawn from the real meshes. Barrel points right. icons.json: { sheet:[w,h], id:[x,y,w,h] }
import json,base64,struct,os,math,numpy as np; from PIL import Image, ImageDraw, ImageFilter; from scipy import ndimage as nd
A=os.path.dirname(os.path.abspath(__file__))+'/../../assets/guns/'; NJ=json.load(open(A+'nodes.json')); OUT={}
def tris(id,lod='view'):
    b=base64.b64decode(json.load(open(A+id+'.bin.json'))['base64']); n=struct.unpack('<I',b[:4])[0]; h=json.loads(b[4:4+n]); base=4+n; pad=lambda x:x+3&~3; R=[]
    for node,s,nv,ni,off,big in h[lod]:
        if node in('shell',): continue
        o=base+off; p=np.frombuffer(b,'<i2',nv*3,o).reshape(-1,3)*s/32767+np.array(NJ[id].get(node,[0,0,0]) if node!='body' else [0,0,0]); o+=pad(nv*6)+nv*8; i=np.frombuffer(b,'<u4' if big else '<u2',ni,o).reshape(-1,3); R.append(p[i])
    return np.concatenate(R)
def raster(T,view,W,H,SS=4):
    if view=='side': u,v,d=T[...,2],T[...,1],T[...,0]
    else: u,v,d=(T[...,2],T[...,0],-T[...,1]) if view=='topz' else (-T[...,0],T[...,2],-T[...,1])
    a0,a1,b0,b1=u.min(),u.max(),v.min(),v.max(); s=min((W-4)/(a1-a0),(H-4)/(b1-b0)); w,h=int((a1-a0)*s+4),int((b1-b0)*s+4); X=((u-a0)*s+2)*SS; Y=((b1-v)*s+2)*SS; Z=np.full((h*SS,w*SS),9.); 
    for x,y,z in zip(X,Y,d):
        x0,x1,y0,y1=int(max(0,x.min()-.5)),int(min(w*SS-1,x.max()+1)),int(max(0,y.min()-.5)),int(min(h*SS-1,y.max()+1)); D=(x[1]-x[0])*(y[2]-y[0])-(x[2]-x[0])*(y[1]-y[0])
        if abs(D)<1e-6: continue
        gx,gy=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5); l1=((gx-x[0])*(y[2]-y[0])-(x[2]-x[0])*(gy-y[0]))/D; l2=((x[1]-x[0])*(gy-y[0])-(gx-x[0])*(y[1]-y[0]))/D; k=(l1>=-.02)&(l2>=-.02)&(l1+l2<=1.02); zz=z[0]+l1*(z[1]-z[0])+l2*(z[2]-z[0]); S=Z[y0:y1+1,x0:x1+1]; S[k&(zz<S)]=zz[k&(zz<S)]
    m=Z<8; Zf=np.where(m,Z,Z[m].max()); e=nd.maximum_filter(Zf,3)-nd.minimum_filter(Zf,3); inner=nd.binary_erosion(m,iterations=5); line=nd.binary_dilation((e>.0035)&inner,iterations=1); a=m*(1-.72*line); im=Image.fromarray((a*255).astype('u1')).resize((w,h),Image.LANCZOS); return im
SZ={'marten':(260,84),'heron':(260,84),'longcase':(280,84),'bellows':(270,84),'swift':(200,96),'hornet':(200,96),'wren':(120,84),'magpie':(170,84),'anvil':(140,84),'knife':(170,60),'he':(60,84),'flash':(60,84),'smoke':(60,84),'fire':(60,92),'bomb':(110,84),'kit':(120,60)}
for k,(w,h) in SZ.items():
    if os.path.exists(A+k+'.bin.json'): OUT[k]=raster(tris(k),{'bomb':'top','kit':'topz'}.get(k,'side'),w,h)
def draw(w,h,f):
    im=Image.new('L',(w*8,h*8),0); f(ImageDraw.Draw(im),8); return im.resize((w,h),Image.LANCZOS)
P=lambda d,k,pts,c=255: d.polygon([(x*k,y*k) for x,y in pts],fill=c)
def armour(d,k):
    P(d,k,[(18,6),(28,4),(32,14),(40,18),(48,14),(52,4),(62,6),(66,30),(72,44),(70,76),(56,82),(24,82),(10,76),(8,44),(14,30)]); [d.rounded_rectangle([x*k,y*k,(x+11)*k,(y+14)*k],2*k,fill=70) for x,y in ((16,58),(34.5,58),(53,58))]; d.line([(16*k,50*k),(64*k,50*k)],fill=70,width=3*k)
def helmet(d,k): d.pieslice([8*k,8*k,84*k,88*k],180,360,fill=255); P(d,k,[(8,46),(90,46),(92,54),(66,54),(60,62),(56,74),(44,74),(40,60),(8,56)]); d.line([(20*k,42*k),(74*k,42*k)],fill=70,width=3*k); d.line([(56*k,74*k),(62*k,84*k),(74*k,84*k)],fill=255,width=4*k)
def head(d,k): d.ellipse([10*k,6*k,62*k,58*k],outline=255,width=6*k); [d.line([(a*k,b*k),(c*k,e*k)],fill=255,width=6*k) for a,b,c,e in ((36,0,36,18),(36,46,36,64),(4,32,22,32),(50,32,68,32))]; d.ellipse([32*k,28*k,40*k,36*k],fill=255)
def wall(d,k):
    for r in range(4):
        for c in range(-1,3): x=c*22+(r%2)*11+4; x<46 and x>-14 and d.rectangle([max(4,x)*k,(6+r*14)*k,min(48,x+20)*k,(18+r*14)*k],fill=255)
    d.line([(0,34*k),(74*k,34*k)],fill=0,width=12*k); d.line([(2*k,34*k),(66*k,34*k)],fill=255,width=5*k); P(d,k,[(62,26),(76,34),(62,42)])
OUT.update(armour=draw(80,88,armour),helmet=draw(96,88,helmet),head=draw(72,64,head),wall=draw(78,64,wall))
W=1024; x=y=0; rh=0; J={}
for k,im in sorted(OUT.items(),key=lambda t:-t[1].height):
    if x+im.width+4>W: x=0; y+=rh+4; rh=0
    J[k]=[x,y,im.width,im.height]; x+=im.width+4; rh=max(rh,im.height)
S=Image.new('L',(W,y+rh),0); [S.paste(OUT[k],tuple(J[k][:2])) for k in OUT]; I=Image.merge('RGBA',[Image.new('L',S.size,255)]*3+[S]); I.save(A+'icons.webp',lossless=True,exact=True); json.dump({'sheet':list(S.size),**J},open(A+'icons.json','w'),separators=(',',':')); pv=Image.new('RGB',S.size,(30,34,38)); pv.paste(I,(0,0),I); pv.save('/tmp/icons.png'); print(S.size,os.path.getsize(A+'icons.webp')//1024,'KB',len(J))
