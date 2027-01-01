import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open('seg.py').read().split('import matplotlib')[0])
OX,OY=556000.,4184500.
def chain(ids,rev=()):
    o=[]
    for i in ids: p=sel[i][3]; o+=list(p if not o else p[1:])
    return np.array(o)-[OX,OY]
def resample(p,ds,sig):
    d=np.r_[0,np.cumsum(np.hypot(*np.diff(p,axis=0).T))]; n=int(d[-1]/ds); s=np.linspace(0,d[-1],n+1); q=np.stack([np.interp(s,d,p[:,k]) for k in(0,1)],1)
    from scipy.ndimage import gaussian_filter1d as g
    return g(q,sig/ds,axis=0,mode='nearest')
E=resample(chain([5,6,9,11,12,14,19,20,16,33,30,24,52,49]),4,28); Wb=resample(chain([25,28,32,34,17,21,18,15,13,10,8,7,4]) if 0 else chain([34,17,21,18,15,13,10,8,7,4]),8,28)
from PIL import Image
dem=np.load('dem.npy'); Ti=Transformer.from_crs(32610,4326,always_xy=True)
def demat(x,y):
    lon,lat=Ti.transform(x+OX,y+OY); n=2**13; u=((lon+180)/360*n-1306)*256-.5; v=((1-np.arcsinh(np.tan(np.radians(lat)))/np.pi)/2*n-3160)*256-.5
    from scipy.ndimage import map_coordinates; return map_coordinates(dem,[v,u],order=1,mode='nearest')
s=np.r_[0,np.cumsum(np.hypot(*np.diff(E,axis=0).T))]
if __name__=='__main__':
    h=demat(E[:,0],E[:,1]); print(len(E),s[-1]); 
    for i in range(0,len(E),25): print(int(s[i]),E[i].round().astype(int),round(float(h[i]),1),end=' | ')
    a=np.unwrap(np.arctan2(*np.gradient(E,axis=0).T)); k=np.gradient(a)/4; print('\nmin radius',1/np.abs(k).max(),s[np.abs(k).argmax()])
