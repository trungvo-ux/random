# Small sculpting kit: a signed field on a rectilinear grid, primitives blended in local boxes, brushes that push the surface.
import numpy as np
def smin(a,b,k):
    h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def spline(P,n):
    P=np.asarray(P,float); m=len(P); out=[]
    for i in range(m-1):
        a,b,c,d=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,m-1)]
        for k in range(n):
            t=k/n; out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(P[-1]); return np.array(out)
def pchip(x,xs,ys):
    from scipy.interpolate import PchipInterpolator
    f=PchipInterpolator(xs,ys,extrapolate=False); v=f(np.clip(x,xs[0],xs[-1])); return v
class Field:
    def __init__(s,xs,ys,zs):
        s.x,s.y,s.z=[a.astype(np.float32) for a in (xs,ys,zs)]; s.f=np.full((len(xs),len(ys),len(zs)),.08,np.float32)
    def box(s,lo,hi,pad):
        r=[]
        for a,l,h in zip((s.x,s.y,s.z),lo,hi): i=np.searchsorted(a,l-pad); j=np.searchsorted(a,h+pad); r.append(slice(max(i-1,0),max(j+1,i+1)))
        return tuple(r)
    def pts(s,b): return s.x[b[0]][:,None,None],s.y[b[1]][None,:,None],s.z[b[2]][None,None,:]
    def put(s,b,d,k,op):
        g=s.f[b]
        if op=='add': s.f[b]=smin(g,d,k)
        elif op=='sub': s.f[b]=-smin(-g,d,k)
        elif op=='brush': s.f[b]=g-d
    # ellipsoid with a local frame. R rows are the local axes
    def ell(s,c,r,R=None,k=.02,op='add',xf=None):
        c=np.array(c,float); r=np.array(r,float); m=r.max(); cw=c if xf is None else xf.out(c); b=s.box(cw-m*1.2,cw+m*1.2,k*1.5+.014); X,Y,Z=s.pts(b)
        if xf is not None: X,Y,Z=xf.inn(X,Y,Z)
        q=[X-c[0],Y-c[1],Z-c[2]]
        if R is not None: q=[R[i,0]*q[0]+R[i,1]*q[1]+R[i,2]*q[2] for i in range(3)]
        n=np.sqrt(sum((q[i]/r[i])**2 for i in range(3)))+1e-6; g=np.sqrt(sum((q[i]/r[i]**2)**2 for i in range(3)))+1e-6
        d=(n*(n-1)/g).astype(np.float32); d=np.maximum(d,-m); s.put(b,d,k,op)
    # muscle: ellipsoid stretched from a to b, lateral radius rx (along X-ish), other radius ry
    def mus(s,a,b,rx,ry,k=.015,over=1.12,op='add',xf=None,up=(1,0,0)):
        a,b=np.array(a,float),np.array(b,float); t=b-a; L=np.linalg.norm(t); t/=L; u=np.array(up,float); u-=t*(u@t); u/=np.linalg.norm(u); v=np.cross(t,u)
        s.ell((a+b)/2,(rx,ry,L/2*over),np.array([u,v,t]),k,op,xf)
    # tube along a spline. rows: x y z  lateral  front  back    (front = +n side, n = cross(t, lat) flipped to 'fwd')
    def tube(s,rows,k=.02,op='add',fwd=(0,0,1),n=5,p=2.,xf=None,lat=(1,0,0)):
        S=spline(rows,n); P=S[:,:3]; Rr=np.maximum(S[:,3:6],.001); m=Rr.max()
        Q=P if xf is None else np.array([xf.out(p_) for p_ in P])
        b=s.box(Q.min(0)-m*1.2,Q.max(0)+m*1.2,k+.012); X,Y,Z=s.pts(b)
        if xf is not None: X,Y,Z=xf.inn(X,Y,Z)
        X,Y,Z=np.broadcast_arrays(X,Y,Z); best=np.full(X.shape,9.,np.float32); fwd=np.array(fwd,float); lat=np.array(lat,float)
        for i in range(len(P)-1):
            a=P[i]; t=P[i+1]-a; L2=t@t+1e-12; h=((X-a[0])*t[0]+(Y-a[1])*t[1]+(Z-a[2])*t[2])/L2
            h=np.clip(h,0,1).astype(np.float32); T=t/np.sqrt(L2); u=lat-T*(lat@T); u/=np.linalg.norm(u)+1e-9; v=np.cross(T,u); v=v if v@fwd>=0 else -v
            qx,qy,qz=X-a[0]-t[0]*h,Y-a[1]-t[1]*h,Z-a[2]-t[2]*h
            qu=qx*u[0]+qy*u[1]+qz*u[2]; qv=qx*v[0]+qy*v[1]+qz*v[2]; qt=qx*T[0]+qy*T[1]+qz*T[2]
            rl,rf,rb=[Rr[i,j]*(1-h)+Rr[i+1,j]*h for j in range(3)]; rv=np.where(qv>0,rf,rb); rt=np.minimum(rl,(rf+rb)/2)
            q=np.sqrt(qu*qu+qv*qv+qt*qt)+1e-7
            nn=((np.abs(qu)/rl)**p+(np.abs(qv)/rv)**p+(np.abs(qt)/rt)**p)**(1/p)+1e-7
            best=np.minimum(best,q*(1-1/np.maximum(nn,.02)))
        s.put(b,best.astype(np.float32),k,op)
    # push (amp>0) or crease (amp<0) along a polyline with gaussian falloff
    def brush(s,pts,r,amp,xf=None,n=4,taper=True):
        P=spline(pts,n) if len(pts)>2 else np.array(pts,float); Q=P if xf is None else np.array([xf.out(p_) for p_ in P]); b=s.box(Q.min(0),Q.max(0),r*2.4); X,Y,Z=s.pts(b)
        if xf is not None: X,Y,Z=xf.inn(X,Y,Z)
        best=None
        for i in range(max(len(P)-1,1)):
            a=P[i]; t=(P[i+1] if len(P)>1 else P[i])-a; L2=t@t+1e-12; h=np.clip(((X-a[0])*t[0]+(Y-a[1])*t[1]+(Z-a[2])*t[2])/L2,0,1)
            d2=(X-a[0]-t[0]*h)**2+(Y-a[1]-t[1]*h)**2+(Z-a[2]-t[2]*h)**2
            g=np.exp(-d2/(r*r)*1.3)
            if taper and len(P)>1: w=(i+h)/(len(P)-1); g=g*np.clip(np.minimum(w,1-w)*5+.25,0,1)
            best=g if best is None else np.maximum(best,g)
        s.put(b,(best*amp).astype(np.float32),0,'brush')
class Xf: # rotation about x by ang (nose down positive), scale, then translation
    def __init__(s,o,ang,sc=1.): s.o=np.array(o,float); s.c,s.s,s.sc=np.cos(ang),np.sin(ang),sc
    def out(s,p): x,y,z=np.array(p,float)*s.sc; return np.array([x,y*s.c-z*s.s,y*s.s+z*s.c])+s.o
    def inn(s,X,Y,Z): Y=(Y-s.o[1])/s.sc; Z=(Z-s.o[2])/s.sc; return X/s.sc,Y*s.c+Z*s.s,-Y*s.s+Z*s.c
def grade(lo,hi,spans,base): # spans: (a,b,step)
    v=[lo]
    while v[-1]<hi:
        st=base
        for a,b,sp in spans:
            if a<=v[-1]<=b: st=min(st,sp)
            else:
                d=min(abs(v[-1]-a),abs(v[-1]-b)); st=min(st,sp+d*.12)
        v.append(v[-1]+st)
    return np.array(v)
