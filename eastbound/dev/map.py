"""Turns open map data into the game's map. Run from a folder that holds the downloads (see README: Overture parquet, terrain tiles, Sentinel-2 crop).
Local metres: x = east, z = south, origin UTM 10N 556000, 4184500."""
import numpy as np, json, base64, struct, pyarrow.parquet as pq, shapely, shapely.wkb as W
from shapely.geometry import LineString, Polygon, box as sbox
from shapely.ops import transform
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.interpolate import PchipInterpolator
from PIL import Image, ImageDraw
import sys,os; sys.path.insert(0,os.getcwd())
from route import E,Wb,s,demat,T,OX,OY,sel
OUT=sys.argv[1]; blobs=[]; off=0; man={}
def put(n,a):
    global off
    b=a.tobytes(); b+=b'\0'*((4-len(b)%4)%4); man[n]=dict(o=off,n=int(a.size),t=a.dtype.str[1:]); blobs.append(b); off+=len(b)
K=[(0,17),(700,17),(1300,24),(1700,38),(1950,46),(2334,54),(2688,61),(3039,66),(3390,68),(3789,70),(4188,68),(4540,66),(4889,62),(5243,57),(5363,55),(5539,53),(5900,50),(6240,48.5),(6420,48.5),(6805,46),(7400,36),(8100,20),(8600,9),(8900,6.5),(9400,6),(12279,6)]
from scipy.ndimage import gaussian_filter1d
ye=gaussian_filter1d(PchipInterpolator(*np.array(K,float).T)(s),12)
TUN=(5363,5539)
put('route',np.stack([E[:,0],ye,-E[:,1]],1).astype('<f4'))
# the other direction: height follows ours
from scipy.spatial import cKDTree
tr=cKDTree(E); _,ix=tr.query(Wb); yw=gaussian_filter1d(ye[ix]-0.,8); sw=s[ix]; keep=(sw<1990)|(sw>5700); yw=np.where(sw<1990,yw-0,yw); put('west',np.stack([Wb[:,0],np.where(keep,yw,-999),-Wb[:,1]],1).astype('<f4'))
# --- water and land
# parks, streets on top of the satellite picture
X0,X1,Y0,Y1=548500-OX,563500-OX,4179000-OY,4189500-OY; TW=4096; TH=int(TW*(Y1-Y0)/(X1-X0)); px=(X1-X0)/TW
sat=np.asarray(Image.open('sat.png')).astype(np.float32)/255.   # 538000..576000, 4168000..4196000 at 10 m
def crop(x0,x1,y0,y1,w,h): c=(int((x0+OX-538000)/10),int((4196000-y1-OY)/10),int((x1+OX-538000)/10),int((4196000-y0-OY)/10)); return np.asarray(Image.fromarray((sat[c[1]:c[3],c[0]:c[2]]*255).astype('u1')).resize((w,h),Image.BICUBIC)).astype(np.float32)/255
core=crop(X0,X1,Y0,Y1,TW,TH); bl=gaussian_filter(core,(4,4,0)); core=np.clip(core+(core-bl)*.9,0,1)
P=lambda g:[((x-X0)/px,(Y1-y)/px) for x,y in np.asarray(g.coords)]
loc=lambda g:transform(lambda x,y,z=None:tuple(np.array(T.transform(x,y))-np.array([[OX],[OY]])),g)
mask=Image.new('L',(TW,TH),255); md=ImageDraw.Draw(mask)
for r in pq.read_table('ov-water.parquet').to_pylist():
    if r['subtype'] in('stream','canal') : continue
    g=loc(shapely.force_2d(W.loads(r['geometry'])))
    for p in getattr(g,'geoms',[g]):
        if p.geom_type!='Polygon' or p.area<4000: continue
        md.polygon(P(p.exterior),fill=0); [md.polygon(P(i),fill=255) for i in p.interiors]
gx,gy=np.meshgrid(np.linspace(X0,X1,1500),np.linspace(Y1,Y0,1050)); dm=demat(gx.ravel(),gy.ravel()).reshape(gx.shape)
dland=np.asarray(Image.fromarray(((dm>.3)*255).astype('u1')).resize((TW,TH),Image.BILINEAR)); wm=np.asarray(mask)
lons=np.linspace(X0,X1,TW); inside=(lons+OX>550300)&(lons+OX<564500); latm=np.linspace(Y1,Y0,TH)+OY; iny=(latm>4179300)&(latm<4188600)
bluer=(core[...,2]>core[...,0]*1.05)&(core.mean(-1)<.30)
land=np.where(inside[None]&iny[:,None],wm,np.where(dland>127,255,0)).astype('u1')
if (land==0).mean()<.2: land=np.where((dland<127)|(wm==0),0,255).astype('u1')
print('water share',(land==0).mean())
# streets
im=Image.fromarray((core*255).astype('u1')); d2=ImageDraw.Draw(im); WD=dict(motorway=14,trunk=13,primary=15,secondary=14,tertiary=11,residential=9,unclassified=9,motorway_link=7,service=4)
for r in pq.read_table('ov-segment.parquet').to_pylist():
    w=WD.get(r['class']); 
    if not w or r['subtype']!='road': continue
    g=loc(shapely.force_2d(W.loads(r['geometry']))); c=(70,71,76) if w>8 else (88,88,92); d2.line(P(g),fill=c,width=max(1,round(w/px)))
core=np.asarray(im).astype(np.float32)/255; core=core*np.where(land[...,None]==0,.9,1); 
a=Image.fromarray(np.dstack([(np.clip(core,0,1)*255).astype('u1'),land]),'RGBA'); a.save(OUT+'/ground.webp',quality=76,alpha_quality=70,method=5,exact=True)
a.resize((2048,int(2048*TH/TW)),Image.LANCZOS).save(OUT+'/ground_s.webp',quality=74,method=5,exact=True)
Fx0,Fx1,Fy0,Fy1=538000-OX,576000-OX,4168000-OY,4196000-OY; far=crop(Fx0,Fx1,Fy0,Fy1,2048,1509); gx2,gy2=np.meshgrid(np.linspace(Fx0,Fx1,2048),np.linspace(Fy1,Fy0,1509)); df=demat(gx2.ravel(),gy2.ravel()).reshape(gx2.shape); fl=((df>.3)*255).astype('u1')
Image.fromarray(np.dstack([(far*255).astype('u1'),fl]),'RGBA').save(OUT+'/far.webp',quality=72,method=5,exact=True)
man['ground']=[X0,X1,-Y1,-Y0]; man['far']=[Fx0,Fx1,-Fy1,-Fy0]
# --- terrain: a grid that is fine near the road and coarse far away, and a fine patch for Yerba Buena
def axis(a0,a1,c0,c1,f):
    o=list(np.arange(c0,c1+1,f)); st=f
    while o[-1]<a1: st*=1.12; o.append(min(a1,o[-1]+min(st,420)))
    st=f
    while o[0]>a0: st*=1.12; o.insert(0,max(a0,o[0]-min(st,420)))
    return np.array(o)
def landat(x,y):
    i=np.clip(((x-X0)/px).astype(int),0,TW-1); j=np.clip(((Y1-y)/px).astype(int),0,TH-1); ins=(x>X0)&(x<X1)&(y>Y0)&(y<Y1); return np.where(ins,land[j,i]>127,demat(x,y)>.3)
def heights(ax,ay,fine):
    gx,gy=np.meshgrid(ax,ay); q=np.stack([gx.ravel(),gy.ravel()],1); h=demat(q[:,0],q[:,1]); l=landat(q[:,0],q[:,1]); h=np.where(l,np.maximum(h,2.2),np.minimum(h,1.2)); h=np.where((~l)&(h<-4),-9,np.maximum(h,np.where(l,2.2,1.2)*1.))
    d,i=tr.query(q); si=s[i]; yd=ye[i]; tun=(si>TUN[0]+1)&(si<TUN[1]-1)
    if fine: 
        w=np.clip((d-15)/(18+np.maximum(0,h-yd)*.9),0,1); h=np.where(~tun,np.minimum(h,(yd-2.2)+np.maximum(0,h-yd+2.2)*w),np.where(d<16,np.maximum(h,yd+13),h))
    else: h=np.where((d<60),np.minimum(h,yd-3),h)
    return h.reshape(gx.shape)
bx=(-700,500); by=(50,1250); ax=axis(Fx0,Fx1,-4500,6800,50); ay=axis(Fy0,Fy1,-4500,4300,50); H=heights(ax,ay,False); hole=(ax[None]>bx[0]-1)&(ax[None]<bx[1]+1)&(ay[:,None]>by[0]-1)&(ay[:,None]<by[1]+1)
put('tx',ax.astype('<f4')); put('ty',ay.astype('<f4')); put('th',np.round(H*20).clip(-32000,32000).astype('<i2')); man['hole']=[*bx,*by]
fx=np.arange(bx[0],bx[1]+1,6.25); fy=np.arange(by[0],by[1]+1,6.25); Hf=heights(fx,fy,True)
# match the coarse grid along the seam
from scipy.interpolate import RegularGridInterpolator as RG
ci=RG((ay,ax),H); GX,GY=np.meshgrid(fx,fy); ch=ci(np.stack([GY.ravel(),GX.ravel()],1)).reshape(GX.shape); e=np.minimum.reduce([GX-bx[0],bx[1]-GX,GY-by[0],by[1]-GY]); w=np.clip(e/40,0,1); Hf=ch*(1-w)+Hf*w
put('fx',fx.astype('<f4')); put('fy',fy.astype('<f4')); put('fh',np.round(Hf*20).clip(-32000,32000).astype('<i2')); print('terrain',H.shape,Hf.shape)
# --- buildings
B=pq.read_table('ov-building.parquet').to_pylist(); road=LineString(E).buffer(15); roadw=LineString(Wb).buffer(13); rows=[]; names={}
big=('Salesforce Tower','Transamerica Pyramid','181 Fremont Tower','Sather Tower')
for b in B:
    h=b['height'] or (b['num_floors'] or 0)*3.6 or 7.; g=loc(shapely.force_2d(W.loads(b['geometry']))); nm=(b['names'] or {}).get('primary') or ''
    for p in getattr(g,'geoms',[g]):
        if p.geom_type!='Polygon' or p.area<40: continue
        c=p.centroid; d,i=tr.query([c.x,c.y])
        if 'Bay Bridge' in nm or 'Toll' in nm: continue
        if s[i]>5000 and s[i]<8900 and d<60: continue
        near=d<650; A=p.area
        if not near and not(h>15 or A>1800 and h>6 or (d<1500 and h>10 and A>250)): continue
        if p.intersects(road) or p.intersects(roadw): 
            gy0=float(demat(np.array([c.x]),np.array([c.y]))[0])
            if h+gy0>ye[i]-2.5: 
                if A<9000:continue
                p=p.difference(road.union(roadw)); p=max(getattr(p,'geoms',[p]),key=lambda q:q.area)
        if nm in big: names[nm]=(c.x,c.y,h,A); 
        if nm in big[:2]: continue
        q=p.simplify(1.0 if near else 2.5); q=shapely.geometry.polygon.orient(q,1.); pts=np.asarray(q.exterior.coords)[:-1]
        if len(pts)<3: continue
        if len(pts)>60: pts=np.asarray(q.convex_hull.exterior.coords)[:-1]; pts=pts if Polygon(pts).exterior.is_ccw else pts[::-1]
        rows.append((pts,h,max(1.,float(demat(np.array([c.x]),np.array([c.y]))[0])),d,A))
rows.sort(key=lambda r:r[3]); print('buildings',len(rows),'verts',sum(len(r[0]) for r in rows),names)
put('bn',np.array([len(r[0]) for r in rows],'u1')); put('bh',np.array([[r[1]*10,r[2]*10] for r in rows]).clip(0,65535).astype('<u2')); put('bv',np.round(np.concatenate([np.stack([r[0][:,0],-r[0][:,1]],1) for r in rows])*3).astype('<i2')); 
# --- trees: where the picture is green, close enough to see
rng=np.random.default_rng(4); pts=[]; cand=np.stack([rng.uniform(-4400,6700,260000),rng.uniform(-4300,3800,260000)],1); ex=np.stack([rng.uniform(-640,440,40000),rng.uniform(80,1200,40000)],1); cand=np.concatenate([ex,cand]); d,i=tr.query(cand); ii=((cand[:,0]-X0)/px).astype(int); jj=((Y1-cand[:,1])/px).astype(int); c=np.asarray(Image.open('sat.png').crop((int((X0+OX-538000)/10),int((4196000-Y1-OY)/10),int((X1+OX-538000)/10),int((4196000-Y0-OY)/10))).resize((TW,TH)))[jj,ii].astype(float); green=(c[:,1]>c[:,0]*1.03)&(c[:,1]>c[:,2]*1.12)&(c.mean(1)<105)&(land[jj,ii]>127); yb=(np.arange(len(cand))<40000); ok=green&(d>17+4*yb)&((d<520)|yb); t=cand[ok]; hh=demat(t[:,0],t[:,1]); 
fine=RG((fy,fx),Hf,bounds_error=False,fill_value=np.nan)(t[:,::-1]); hh=np.where(np.isnan(fine),hh,fine); kk=hh>1.5; t=t[kk]; hh=hh[kk]; n=min(len(t),9000); sel2=rng.permutation(len(t))[:n]; print('trees',len(t),n); put('trees',np.stack([t[sel2,0],hh[sel2],-t[sel2,1]],1).astype('<f4'))
man['lm']={'ggS': [-10019, -818], 'ggN': [-10176, -2071], 'sutro': [-7798, 5705], 'coit': [-3693, 448], 'ferry': [-2616, 1201], 'camp': [9277, -7384]}  # landmarks that the building data lacks
man['names']=names; man['tunnel']=TUN
json.dump(dict(man=man,bin=base64.b64encode(b''.join(blobs)).decode()),open(OUT+'/map.json','w')); print({f:os.path.getsize(OUT+'/'+f)//1024 for f in('map.json','ground.webp','ground_s.webp','far.webp')})
