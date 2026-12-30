"""Tileable prop surfaces: aircraft skin with rivets and panel gaps, dull boat aluminium, canvas weave, old wood."""
import sys,os
sys.argv=['x','none']; exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'bake_ground.py')).read().replace("globals()[sys.argv[1]]()",""))
def nrm(H,px,s=1): H=nd.gaussian_filter(H,.6,mode='wrap'); gx=(np.roll(H,-1,1)-np.roll(H,1,1))/(2*px)*s; gy=(np.roll(H,-1,0)-np.roll(H,1,0))/(2*px)*s; l=np.sqrt(gx*gx+gy*gy+1); return -gx/l*.5+.5, gy/l*.5+.5
def out(name,c,H,px,rough,size=512,s=1,q=82):
    x,y=nrm(H,px,s); n=np.stack([x,y,np.clip(rough,0,1)],-1)   # b = roughness
    for im,suf in((srgb(c),'_c'),(n,'_n')): Image.fromarray((np.clip(im,0,1)*255+.5).astype(np.uint8)).resize((size,size),Image.LANCZOS).save(OUT+name+suf+'.webp',quality=q,method=6); print(name+suf,os.path.getsize(OUT+name+suf+'.webp')//1024,'KB')
# skin: 1.2 m tile, panels .6 x .4
S=1024; px=1.2/S; r=np.random.default_rng(2); Y,X=np.mgrid[0:S,0:S]*px; H=np.zeros((S,S)); g=np.minimum(np.abs((X+.0)%.6-.3)*-1+.3,9); dx=np.minimum(X%.6,.6-X%.6); dy=np.minimum(Y%.4,.4-Y%.4); seam=np.minimum(dx,dy); H-=.0012*np.exp(-(seam/.0016)**2)
rx=(X%.03)-.015; ry=(Y%.03)-.015; near1=np.abs(dy-.018)<.006; near2=np.abs(dx-.018)<.006; d=np.where(near1,np.hypot(rx,dy-.018),9); d=np.minimum(d,np.where(near2,np.hypot(dx-.018,ry),9)); H+=.0010*np.exp(-(d/.0035)**4); H+=(tnoise(S,5,1,3)-.5)*.010+(tnoise(S,3,12,2)-.5)*.02
wear=tnoise(S,12,3,6); edge=np.exp(-seam/.02)*.10+np.exp(-(d/.006)**2)*.12; bare=np.clip((wear+edge-.66)*16,0,1); scr=np.zeros((S,S),np.float32)
b=Bed(S,1.2,9)
for i in range(160): b.C[:]=0; 
im=Image.new('L',(S*2,S*2),0); 
from PIL import ImageDraw; dr=ImageDraw.Draw(im)
for i in range(260): x,y=r.random(2)*S*2; a=r.normal(.1,.5); L=r.uniform(20,260); dr.line([x,y,x+np.cos(a)*L,y+np.sin(a)*L],fill=int(r.uniform(60,220)),width=1)
scr=np.asarray(im.resize((S,S),Image.LANCZOS)).astype(np.float32)/255; bare=np.maximum(bare,scr*.8); grime=np.clip(tnoise(S,6,7,6)*1.5-.45,0,1)*.55+.6*np.exp(-seam/.006)+np.exp(-(d/.006)**2)*.2
paint=np.ones((S,S,3))*.62; c=paint*(1-bare[...,None])+np.array([.36,.37,.38])*bare[...,None]; c=c*(1-np.clip(grime,0,.85)[...,None]*np.array([.62,.68,.78])); streak=nd.gaussian_filter1d(np.random.default_rng(4).random((1,S)).repeat(S,0),2,axis=1); out('skin',c*(.9+.2*(streak-.5))[...,None],H,px,.42+.35*np.clip(grime,0,1)-.08*bare,1024)
# alu: Metal009 brushed + dents + oxide bloom
M=np.asarray(Image.open(PACK+'Metal009_2K-JPG/Metal009_2K_Color.jpg').convert('RGB').resize((512,512),Image.LANCZOS)).astype(np.float32)/255; S=512; ox=tnoise(S,8,20,6); c=lin(M)*np.array([.92,.95,.97])*(.45+.65*ox)[...,None]; H=(tnoise(S,4,21,4)-.5)*.016; st=np.clip(tnoise(S,20,22,5)*2-1.05,0,1); c=c*(1-st[...,None]*np.array([.45,.6,.75])); out('alu',c,H,1.0/S,.38+.35*(1-ox)+.3*st)
# canvas: plain weave, 0.3 m tile, water stains
S=512; px=.3/S; n=120; u=X[:S,:S]/ (1.2/1024)/S*n; Y2,X2=np.mgrid[0:S,0:S]/S; a=np.sin(X2*n*np.pi); bb=np.sin(Y2*n*np.pi); w=np.where((np.floor(X2*n)+np.floor(Y2*n))%2==0,np.abs(a),np.abs(bb)); th=tnoise(S,60,30,2); H=w*.0005*(.7+.6*th)+(tnoise(S,9,31,3)-.5)*.004; st=tnoise(S,5,33,6); c=np.array([.30,.30,.30])*(.45+.55*w*(.6+.8*th))[...,None]*(.55+.8*st)[...,None]*2.0; out('canvas',c,H,px,.8+.15*st,s=.8)
for f,o in(('rough_wood','wood'),):
    c=np.asarray(Image.open(SRC+f+'-color.webp').convert('RGB')).astype(np.float32)/255; n=np.asarray(Image.open(SRC+f+'-normal.webp').convert('RGB')).astype(np.float32)/255; L=lin(c).mean(-1); n[...,2]=np.clip(.9-.25*(L/L.mean()-1),.5,1)
    for im,suf in((srgb(lin(c)*np.array([.8,.72,.62])),'_c'),(n,'_n')): Image.fromarray((np.clip(im,0,1)*255).astype(np.uint8)).save(OUT+o+suf+'.webp',quality=82,method=6); print(o+suf,os.path.getsize(OUT+o+suf+'.webp')//1024)
