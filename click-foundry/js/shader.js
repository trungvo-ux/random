// The whole object is one signed distance field, ray marched. Each mould compiles its own program (MOULD n).
// Local space of the cast piece moves with it, so grain, cracks and craters stay put when you press.
export const VERT = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;

export const FRAG = mould => `#version 300 es
precision highp float; precision highp int;
#define MOULD ${mould}
out vec4 O;
uniform vec2 uRes, uOff; uniform vec3 uEye; uniform mat3 uCam; uniform float uZoom;
uniform float uS, uH, uPos, uSquash, uN, uWear, uHeat, uTime, uMix;   // size, height, motion
uniform vec2 uTilt, uShear; uniform int uA, uB; uniform vec3 uHot;
uniform vec4 uCast;    // flask present, opened, fill, stream thickness
uniform float uSplash; uniform vec3 uField, uBase;

float h1(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float ns(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ return ns(p)*.5+ns(p*2.03+7.)*.27+ns(p*4.1+3.)*.15+ns(p*8.3)*.08; }
mat2 R(float a){ float c=cos(a),s=sin(a); return mat2(c,-s,s,c); }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float smin(float a,float b,float k){ return -smax(-a,-b,k); }
float cyl(vec3 p,float r,float h,float e){ vec2 d=vec2(length(p.xz)-r,abs(p.y)-h)+e; return min(max(d.x,d.y),0.)+length(max(d,0.))-e; }
float box(vec3 p,vec3 b,float e){ vec3 q=abs(p)-b+e; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-e; }
float cap(vec3 p,vec3 a,vec3 b,float r){ vec3 q=p-a,d=b-a; return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.))-r; }
const float FLOOR=-.46;

// World to the frame of the moving piece.
vec3 loc(vec3 p){
  p.xz-=uShear*max(0.,p.y+.1); float sq=1.-uSquash; 
#if MOULD==0 || MOULD==5
  p.y+=uPos*(MOULD==0?.27:.28); p.xy*=R(uTilt.x); p.zy*=R(uTilt.y); p.y/=sq; p.xz*=sqrt(sq);
#elif MOULD==1
  p.xz*=R(-uPos); p.y/=sq;
#elif MOULD==2
  p.y-=.02; p.xy*=R(uPos); p.y/=sq;
#elif MOULD==3
  p-=vec3(-.98,0.,.52); p.xz*=R(uPos); 
#elif MOULD==4
  p.x-=uPos; p.y/=sq;
#endif
  return p; }
// The cast piece, in its own frame.
float piece(vec3 p){
#if MOULD==0
  float r=.96*uS,h=.5*uH; float d=cyl(p-vec3(0,h*.5-.12,0),r,h*.5+.12,.1);
  float Rd=4.2*uS; d=smax(d,-(length(p-vec3(0,h+Rd-.085,0))-Rd),.07);
  return d;
#elif MOULD==1
  float R0=.98*uS,h=.62*uH; float a=atan(p.z,p.x),l=length(p.xz);
  float fl=smoothstep(h+.02,h-.16,p.y)*smoothstep(.1,.24,p.y); float d=cyl(p-vec3(0,h*.5,0),R0-.05*fl*(.5+.5*cos(a*22.)),h*.5,.07);
  d=min(d,cyl(p-vec3(0,.08,0),R0+.1,.075,.04)); d=smax(d,-cyl(p-vec3(0,h+.02,0),R0*.74,.05,.03),.05);
  d=smax(d,-cap(p,vec3(R0*.5,h+.0,0),vec3(R0*.93,h+.0,0),.05),.03); return d*.8;
#elif MOULD==2
  float h=.4*uH; vec3 b=vec3(1.22*uS,.42,.76*uS); vec3 q=p-vec3(0,h-.42,0); float top=.19*(sqrt(q.x*q.x+.012)/uS)-.05*uS;
  float d=box(q-vec3(0,.12,0),b+vec3(0,.12,0),.07); d=smax(d,(q.y-.3-top)*.97,.07);
  float yt=.3+top; d=smax(d,-(max(abs(q.y-yt)-.05,cap(vec3(q.x,0,q.z),vec3(-.78*uS,0,-.17*uS),vec3(-.78*uS,0,.17*uS),.035))),.02);
  vec2 c=vec2(q.x-.76*uS,q.z); d=smax(d,-(max(abs(q.y-yt)-.05,abs(length(c)-.17*uS)-.035)),.02); return d*.9;
#elif MOULD==3
  float h=.27*uH,L=1.92*uS; float d=cyl(p-vec3(0,h*.5+.02,0),.36*uS,h*.5+.06,.07);
  float w=mix(.24,.15,clamp(p.x/L,0.,1.))*uS; vec3 q=p-vec3(L*.5,h*.62+.05,0); float arm=box(q,vec3(L*.5,h*.4,w),.07); d=smin(d,arm,.12);
  d=smin(d,length((p-vec3(L,h*.62+.12,0))/vec3(1.,.9,1.))-.27*sqrt(uS*uH),.14); d=smax(d,-cyl(p-vec3(0,h+.1,0),.15*uS,.07,.02),.03); return d*.92;
#elif MOULD==4
  float h=.56*uH; float w=.42*uS; float d=box(p-vec3(0,h*.5-.05,0),vec3(w,h*.5+.07,.5*uS),.09);
  float rx=clamp(floor(p.x/.17/uS+.5),-1.,1.)*.17*uS; d=smax(d,-(length(vec2(p.x-rx,p.y-h-.035))-.075),.03);
  d=smax(d,-(length(vec2(abs(p.x)-w-.2*uS,(p.y-h*.62)*.8))-.27*uS),.06); return d*.9;
#elif MOULD==5
  float h=.7*uH; float t=clamp(p.y/h,-.3,1.); float s=mix(.98,.7,t*.92)*uS; vec3 q=vec3(p.x,p.y-h*.5+.12,p.z); float d=box(q,vec3(s,h*.5+.12,s),.13)*.88;
  d=smax(d,-(length(vec2(p.x,p.y-h-1.72*uS+.11))-1.72*uS),.06); d=smin(d,cap(p,vec3(-.16*uS,h-.12,.4*uS),vec3(.16*uS,h-.12,.4*uS),.03),.03); return d;
#else
  float d=length(p*vec3(1.,1.12,1.))-.95; return smax(d,-(p.y+.62),.2)*.85;
#endif
}
// The enamelled housing it sits in, which is not for sale.
float base(vec3 p){
#if MOULD==0
  float r=.96*uS; float d=cyl(p-vec3(0,-.23,0),r+.36,.23,.1); d=smax(d,-cyl(p-vec3(0,.1,0),r+.035,.42,.01),.04); return d;
#elif MOULD==1
  float r=.98*uS+.1; float d=cyl(p-vec3(0,-.23,0),r+.34,.23,.1); float a=atan(p.z,p.x),k=6.28318/uN; a=mod(a+k*.5,k)-k*.5; vec2 q=vec2(cos(a),sin(a))*length(p.xz);
  d=smax(d,-(length(vec3(q.x-r-.17,p.y+.0,q.y))-min(.045,.4*k*r)),.02); return d;
#elif MOULD==2
  float d=box(p-vec3(0,-.23,0),vec3(1.22*uS+.27,.23,.76*uS+.27),.12); return smax(d,-box(p,vec3(1.22*uS+.05,.4,.76*uS+.03),.07),.04);
#elif MOULD==3
  float d=box(p-vec3(-.02,-.23,-.14),vec3(1.5,.23,1.1),.2); vec3 q=p-vec3(-.98+1.3*uS,.12,.52); q.z=abs(q.z)-.33*uS; d=smin(d,box(q,vec3(.13,.2+.1*uH,.075),.05),.07); return d;
#elif MOULD==4
  float d=box(p-vec3(0,-.23,0),vec3(1.72,.23,.62*uS+.12),.13); d=smax(d,-cap(p,vec3(-1.27,.02,0),vec3(1.27,.02,0),.11),.04);
  float k=2.4/(uN-1.),x=p.x+1.2; float i=clamp(floor(x/k+.5),0.,uN-1.); d=smax(d,-cap(vec3(x-i*k,p.y,p.z),vec3(0,.01,.55*uS),vec3(0,.01,.55*uS+.14),.03),.02); return d;
#elif MOULD==5
  float d=box(p-vec3(0,-.23,0),vec3(.98*uS+.3),.0)*0.+box(p-vec3(0,-.23,0),vec3(.98*uS+.3,.23,.98*uS+.3),.16); return smax(d,-box(p-vec3(0,.1,0),vec3(.98*uS+.03,.42,.98*uS+.03),.14),.04);
#else
  return 9.;
#endif
}
float sand(vec3 p){ if(uCast.x<.5) return 9.; float o=uCast.y; vec3 q=p; float sd=p.x<0.?-1.:1.; q.x-=sd*o*1.5; q.xy*=R(sd*o*.5);
  float d=box(q-vec3(0,.24,0),vec3(1.62,.68,1.34),.1); d=max(d,-(q.x*sd)+.0); d=smax(d,-(length(q.xz)-.1-.34*smoothstep(.5,.92,q.y)),.05);
  float b=ns(p*4.5); d+=o*(b*1.1)+o*o*1.6+(ns(p*22.)-.5)*.018; d=max(d,-(abs(abs(q.y-.42)-.52)-.02)*step(1.36,abs(q.z))*.0-9.); return d*.75; }
float metalIn(vec3 p){ if(uCast.x<.5||uCast.y>.3) return 9.; return cyl(p-vec3(0,mix(-.4,.80,uCast.z)-.3,0),.42,.3,.01); }
float stream(vec3 p){ if(uCast.w<.01) return 9.; float lo=uCast.x>.5?mix(.1,.76,uCast.z):.5*uH; p.x+=.03*sin(p.y*5.+uTime*13.); p.z+=.03*cos(p.y*4.+uTime*9.); 
  float r=.105*uCast.w*(1.+.16*sin(p.y*7.+uTime*20.)); float d=cap(p,vec3(0,lo,0),vec3(0,7,0),r); float pool=length((p-vec3(0,lo,0))*vec3(1,3.5,1))-.34*uCast.w; return smin(d,pool*.4,.12)*.8; }

float obj(vec3 p){ return piece(loc(p)); }
vec2 map(vec3 p){ vec2 r=vec2(obj(p),1.); if(uCast.x>.5&&uCast.y<.02) r.x=9.; float b=base(p); if(b<r.x) r=vec2(b,2.);
  if(uCast.x>.5){ b=sand(p); if(b<r.x) r=vec2(b,3.); b=metalIn(p); if(b<r.x) r=vec2(b,4.); } b=stream(p); if(b<r.x) r=vec2(b,4.);
  return r; }
float mapd(vec3 p){ float d=min(obj(p),base(p)); if(uCast.x>.5) d=min(d,sand(p)); return d; }
vec3 nrm(vec3 p,float e){ vec2 k=vec2(1,-1); return normalize(k.xyy*map(p+k.xyy*e).x+k.yyx*map(p+k.yyx*e).x+k.yxy*map(p+k.yxy*e).x+k.xxx*map(p+k.xxx*e).x); }
vec3 nobj(vec3 p){ const float e=.004; vec2 k=vec2(1,-1); return normalize(k.xyy*obj(p+k.xyy*e)+k.yyx*obj(p+k.yyx*e)+k.yxy*obj(p+k.yxy*e)+k.xxx*obj(p+k.xxx*e)); }

const vec3 L=vec3(-.50,.74,.45);
float shadow(vec3 p,vec3 l){ float t=.03,s=1.; for(int i=0;i<22;i++){ float d=mapd(p+l*t); s=min(s,.5+.5*d/(.075*t)); if(s<0.) break; t+=clamp(d,.025,.22); if(t>3.6) break; } s=max(s,0.); return s*s*(3.-2.*s); }
float ao(vec3 p,vec3 n){ float s=0.,w=1.; for(int i=1;i<5;i++){ float h=.07*float(i); s+=(h-mapd(p+n*h))*w; w*=.7; } return clamp(1.-1.35*s,0.,1.); }
float slab(vec3 d,vec3 c,vec3 u,vec3 v,vec2 s,float b){ float k=dot(d,c); if(k<=0.) return 0.; vec3 q=d/k; vec2 e=abs(vec2(dot(q,u),dot(q,v)))-s; return smoothstep(b,-b,max(e.x,e.y)); }
// The room: a big window up left, a strip light on the right, a green floor.
vec3 env(vec3 d,float r){ float b=.03+r*.9; vec3 c=mix(uField*.55,vec3(.30,.42,.40),smoothstep(-.25,.35,d.y)); c=mix(c,vec3(.10,.17,.16),smoothstep(.25,1.,d.y)*.75);
  vec3 a=normalize(vec3(-.62,.66,.42)),u=normalize(cross(a,vec3(0,1,0))),v=cross(u,a); float w=slab(d,a,u,v,vec2(.62,.4),b); if(r<.35){ vec2 q=vec2(dot(d,u),dot(d,v))/max(.01,dot(d,a)); w*=1.-(1.-smoothstep(.012,.03,min(abs(q.x),abs(q.y))))*(1.-r*2.8)*.85; }
  c+=vec3(3.3,3.2,3.0)*w/(1.+r*2.2); a=normalize(vec3(.9,.36,.1)); u=normalize(cross(a,vec3(0,1,0))); v=cross(u,a); c+=vec3(1.5,1.9,2.)*slab(d,a,u,v,vec2(.1,.7),b)/(1.+r*2.);
  a=normalize(vec3(.1,.45,-1.)); u=vec3(1,0,0); v=cross(u,a); c+=vec3(1.1,1.05,1.)*slab(d,a,u,v,vec2(1.1,.12),b)/(1.+r*2.);
  a=normalize(vec3(.50,.66,-.56)); u=normalize(cross(a,vec3(0,1,0))); v=cross(u,a); { float x=dot(d,u)/max(.1,dot(d,a)); c+=vec3(1.5,1.45,1.35)*slab(d,a,u,v,vec2(.34,.42),b*1.3)*(.35+.65*smoothstep(.3,-.3,x))*step(0.,dot(d,a))/(1.+r*1.6); }; return c; }

struct M { vec3 a; float r, metal, coat, thru; vec3 ab; float bump, wrap; vec3 sub; };
float bumps(int id,vec3 p){
  if(id==4) return .05*fbm(p*9.)+.03*fbm(p*2.2);
  if(id==6) return .13*fbm(p*2.2)+.006*ns(p*18.)-uWear*.2*exp(-6.*dot(p.xz,p.xz));
  if(id==9){ float h=.05*fbm(p*7.); for(int k=0;k<3;k++){ float f=k==0?1.05:k==1?2.3:5.2; vec3 q=p*f+float(k)*5.3,i=floor(q); float m=9.,rr=.3; for(int a=0;a<8;a++){ vec3 o=vec3(a&1,(a>>1)&1,(a>>2)&1); vec3 c=i+o; vec3 j=vec3(h1(c),h1(c+3.7),h1(c+9.1))*.8+.0; float d=length(q-c-j+.4); if(d<m){ m=d; rr=.22+.26*h1(c+1.3);} } float e=m/rr; h+=(smoothstep(.55,1.,e)*.13-.13+smoothstep(1.45,1.,e)*smoothstep(.7,1.,e)*.07)*step(e,1.45)/f*1.6; } return h; }
  if(id==10) return .035*fbm(p*11.)-.075*smoothstep(.62,.8,ns(p*8.+2.))*(1.+uWear)-.035*smoothstep(.55,.8,ns(p*19.));
  if(id==8) return .03*ns(p*3.)+.02*smoothstep(.5,.7,fbm(p*3.+4.));
  if(id==7) return .025*fbm(p*3.);
  if(id==1) return .006*ns(p*vec3(3.,40.,40.));
  if(id==5) return .008*ns(p*40.);
  return 0.; }
float height(){ return MOULD==0?.5*uH:MOULD==1?.62*uH:MOULD==2?.4*uH:MOULD==3?.27*uH:MOULD==4?.56*uH:MOULD==5?.7*uH:.8; }
M stuff(int id,vec3 p,vec3 n){ M m=M(vec3(.5),.4,0.,0.,0.,vec3(0),0.,0.,vec3(0)); float H=height(),y=p.y/H,l=length(p.xz);
  if(id==0){ float rg=sin((MOULD==2||MOULD==4||MOULD==3?p.z*1.2+p.x*.03:l)*230.)*.5+.5; m.a=mix(vec3(.94,.66,.27),vec3(.98,.75,.38),rg*.5); m.r=.17+.07*rg-.08*uWear*smoothstep(.7,0.,l)+.06*fbm(p*4.); m.metal=1.; }
  else if(id==1){ vec3 q=p*vec3(.55,1.,1.)+vec3(3.,2.35,.35); q+=.22*vec3(0,fbm(p*vec3(.9,1.6,1.6)),fbm(p*vec3(.8,1.6,1.6)+5.)); float g=length(q.yz)*13.; float f=fract(g); float ring=smoothstep(0.,.75,f)*smoothstep(1.,.88,f);
    m.a=mix(vec3(.30,.135,.055),vec3(.105,.042,.02),ring*.85); m.a*=.72+.5*ns(p*vec3(5.,70.,70.)); m.a*=1.-.45*smoothstep(.72,.8,ns(p*vec3(9.,90.,90.)+3.)); m.r=.42; m.coat=.5; m.bump=1.; }
  else if(id==2){ m.a=vec3(.70,.735,.78); float wob=.035*ns(p*3.5); float b=smoothstep(.02,.0,abs(y-.56-wob)-.055)+smoothstep(.012,.0,abs(y-.40-wob)-.008)+smoothstep(.012,.0,abs(y-.72-wob)-.008);
    if(MOULD==6) b=smoothstep(.012,0.,abs(y-.3-wob)-.09); m.a=mix(m.a,vec3(.035,.10,.50)*(.7+.6*ns(p*9.)),clamp(b,0.,1.)*step(n.y,.8)*.95); m.r=.05; m.coat=1.; m.wrap=.2; m.sub=vec3(.5,.6,.75)*.05; }
  else if(id==3){ m.a=vec3(.9); m.r=.02; m.coat=1.; m.thru=1.; m.ab=vec3(.62,.12,.2); }
  else if(id==4){ float f=fbm(p*5.); m.a=mix(vec3(.085,.105,.13),vec3(.19,.22,.25),f); m.a*=.75+.5*ns(p*42.); float v=abs(p.x*.72+p.z*.5+p.y*.35-.22+.16*fbm(p*3.)); m.a=mix(m.a,vec3(.82,.81,.77),smoothstep(.075,.05,v)*(.8+.2*ns(p*20.))); float v2=abs(p.x*-.4+p.z*.8+.42+.12*fbm(p*4.+3.)); m.a=mix(m.a,vec3(.75,.74,.7),smoothstep(.022,.008,v2)*.8); m.r=.52; m.coat=.12; m.bump=1.; }
  else if(id==5){ m.a=vec3(.021,.022,.026); m.r=.42; m.coat=1.7; m.bump=1.; float s=abs(p.x+.0); m.a+=.012*smoothstep(.02,.0,abs(y-.5)-.008)*step(n.y,.6); m.wrap=.2; m.sub=vec3(.02,.022,.028); }
  else if(id==6){ float f=fbm(p*4.); m.a=mix(vec3(.40,.125,.062),vec3(.27,.075,.04),f); float w=smoothstep(.40,.54,fbm(p*2.2+8.)); m.r=mix(.45,.12,w); m.coat=mix(.3,1.9,w); m.bump=mix(1.3,.35,w); m.a*=mix(1.,.72,w); }
  else if(id==7){ float t=smoothstep(1.,-.1,y+.2*fbm(p*4.)-.1); m.a=mix(vec3(.74,.67,.50),vec3(.62,.41,.17),t); m.a=mix(m.a,vec3(.34,.20,.09),smoothstep(.60,.72,fbm(p*vec3(4.,1.6,4.)+2.))*.55*t); m.r=.16; m.coat=.75; m.bump=1.; m.wrap=.3; m.sub=vec3(.15,.08,.03);
    vec2 fc=vec2(-.2,.1)*uS; float am=length((p.xz-fc)*vec2(1.,1.35))-.24*uS+.12*ns(p*5.); if(MOULD==3) am=length(p.xz-vec2(1.05*uS,0.))-.11; if(MOULD==1) am=length(p.xz+vec2(.25,.1))-.2+.1*ns(p*6.); if(MOULD==4) am=length(p.xz-vec2(0.,.27))-.13; if(MOULD==2) am=length(p.xz-vec2(.15,.1))-.2+.1*ns(p*6.); if(am<0.&&n.y>.5){ m.a=vec3(.50,.52,.55)*(.8+.4*ns(p*16.)); m.metal=.9; m.r=.3; m.coat=0.; m.sub=vec3(0); } else if(am<.02&&n.y>.5) m.a*=.45; }
  else if(id==8){ m.a=vec3(.75,.88,.95); float fr=smoothstep(.50,.66,fbm(p*3.1+4.))*smoothstep(.2,.8,n.y); m.r=.05+.4*fr; m.coat=1.; m.thru=1.-.8*fr; m.a=mix(m.a,vec3(.74,.80,.86),fr); m.ab=vec3(1.05,.30,.10); m.bump=.7; m.wrap=.4; m.sub=vec3(.1,.2,.28)*.6; }
  else if(id==9){ float f=fbm(p*1.7+2.); m.a=mix(vec3(.15,.15,.16),vec3(.47,.465,.46),smoothstep(.36,.6,f))*(.8+.4*ns(p*30.)); m.r=.95; m.bump=1.5; }
  else if(id==10){ float cr=smoothstep(.93,.99,y+.05*ns(p*8.)); float e=MOULD==3?0.:smoothstep(.80,.97,MOULD==2?max(abs(p.x)/1.22,abs(p.z)/.76)/uS:MOULD==4?max(abs(p.x)/.42,abs(p.z)/.5)/uS:MOULD==5?max(abs(p.x),abs(p.z))/.72/uS:l/uS/.96); float f=fbm(p*6.); m.a=mix(vec3(.80,.48,.17),vec3(.48,.20,.05),smoothstep(.35,.62,f)); m.a=mix(m.a,vec3(.24,.085,.025),max(e*step(.3,n.y),(1.-smoothstep(.2,.7,n.y))*.85)); m.r=.92; m.bump=1.5; m.wrap=.2;
    vec2 bc=(MOULD==3?vec2(1.92*uS,0.):MOULD==2?vec2(-.05,0.):vec2(.06,-.05)); vec2 q=(p.xz-bc)/uS; q*=R(.35); float bt=max(abs(q.x),abs(q.y))-(MOULD==4||MOULD==3?.13:.25)-.05*ns(p*4.); if(bt<0.&&n.y>.45){ m.a=vec3(.98,.80,.26); m.r=.12; m.coat=.9; m.bump=.12; m.sub=vec3(.2,.14,.02);} else if(bt<.12&&n.y>.45){ m.a*=.62; m.r=.35; m.coat=.45; } }
  else { m.a=vec3(.8,.85,.1); m.r=.05; m.coat=1.; m.thru=1.; m.ab=vec3(.30,.16,2.3); m.wrap=.5; m.sub=vec3(.34,.38,.02); }
  return m; }
M mixm(M a,M b,float t){ a.a=mix(a.a,b.a,t); a.r=mix(a.r,b.r,t); a.metal=mix(a.metal,b.metal,t); a.coat=mix(a.coat,b.coat,t); a.thru=mix(a.thru,b.thru,t); a.ab=mix(a.ab,b.ab,t); a.bump=mix(a.bump,b.bump,t); a.wrap=mix(a.wrap,b.wrap,t); a.sub=mix(a.sub,b.sub,t); return a; }
// Marbling: a folded noise field, thresholded so its area matches the pour.
float vein(vec3 p){ if(uMix<.005) return 0.; vec3 q=p*1.5+1.7*vec3(fbm(p*1.3),fbm(p*1.3+4.),fbm(p*1.3+9.)); float f=fbm(q*1.25); float t=mix(.70,.30,uMix); return smoothstep(t-.012,t+.012,f); }

vec3 behind(vec3 p,vec3 d){ if(d.y>-.02) return env(d,.1); float t=(-.2-p.y)/d.y; vec3 q=p+d*max(t,0.); float b=base(vec3(q.x,-.2,q.z)); 
#if MOULD==6
  return uField*.9;
#endif
  vec3 c=b<.6?uBase*mix(.35,.8,smoothstep(.0,.3,length(q.xz)*.3)):uField*.8; return c; }
// Light through the thing: in, attenuated, out the far side.
vec3 through(vec3 p,vec3 n,vec3 rd,vec3 ab,bool ice,float amt){ float ior=ice?1.31:1.47; vec3 d=refract(rd,n,1./ior); vec3 q=p-n*.02; float t=.02; vec3 acc=vec3(0); float haze=0.;
  for(int i=0;i<26;i++){ float s=-obj(q+d*t); if(s<.003) break; t+=max(s,.02); if(t>3.) break; }
  if(ice||amt<.0) for(int i=0;i<9;i++){ vec3 w=loc(p+d*t*(float(i)+.5)/9.); float a=abs(dot(w,vec3(.6,.25,.74))-.1+.24*(fbm(w*2.3)-.5)); float b=abs(dot(w,vec3(-.8,.3,.45))+.2+.3*(fbm(w*2.+5.)-.5)); float c=abs(dot(w,vec3(.2,.1,-.95))+.35+.3*(fbm(w*3.+1.)-.5)); haze+=smoothstep(.05,.0,min(a,min(b,c)))*.30*smoothstep(.2,.6,ns(w*4.))+smoothstep(.72,.8,ns(w*13.))*.12; }
  else for(int i=0;i<5;i++){ vec3 w=loc(p+d*t*(float(i)+.5)/5.); haze+=smoothstep(.82,.87,ns(w*11.))*.12; }
  vec3 e=p+d*t; vec3 m=-nobj(e); vec3 o=refract(d,m,ior); vec3 c; if(dot(o,o)<.1){ o=reflect(d,m); c=behind(e,o)*1.05; } else c=behind(e,o);
  float glow=pow(max(0.,dot(o,normalize(L*vec3(-1,-1,-1)))),6.); c+=glow*.5; c*=exp(-ab*t*1.15); return mix(c,vec3(.86,.95,1.),clamp(haze,0.,.85)); }

vec3 shade(vec3 p,vec3 rd,float id){ vec3 n=nrm(p,id>2.5?.012:.0035); vec3 q=loc(p); M m; vec3 emit=vec3(0); float sh=shadow(p+n*.012,L); bool ice=false;
  if(id<1.5){ float v=vein(q); int k=v>.5?uB:uA; m=stuff(uA,q,n); if(uMix>.005) m=mixm(m,stuff(uB,q,n),v); ice=k==8;
    if(m.bump>.01){ const float e=.012; float b0=bumps(k,q); vec3 g=vec3(bumps(k,q+vec3(e,0,0))-b0,bumps(k,q+vec3(0,e,0))-b0,bumps(k,q+vec3(0,0,e))-b0)/e; g-=n*dot(g,n); n=normalize(n-g*m.bump); }
    if(uA==0||uB==0) if(m.metal>.5){ vec3 t=vec3(q.x,0,q.z)/max(.05,length(q.xz)); n=normalize(n+t*(.022*sin(length(q.xz)*230.))*step(.8,n.y)); }
#if MOULD==1
    if(cap(q,vec3(.98*uS*.5,.62*uH,0),vec3(.98*uS*.93,.62*uH,0),.056)<.0) { m.a=mix(uBase,vec3(.9,.06,.12),.5); m.metal=0.; m.r=.4; m.coat=.3; m.thru=0.; }
#endif
  }
  else if(id<2.5){ m=M(uBase,.24,0.,.85,0.,vec3(0),0.,.15,vec3(0)); m.a*=.97+.05*ns(p*3.); }
  else if(id<3.5){ float g=ns(p*34.); m=M(mix(vec3(.50,.26,.115),vec3(.34,.165,.07),fbm(p*4.))*(.7+.6*g),.95,0.,0.,0.,vec3(0),0.,.2,vec3(0)); n=normalize(n+.35*(vec3(ns(p*40.),ns(p*40.+5.),ns(p*40.+9.))-.5)); m.a*=1.-.35*smoothstep(.03,.0,abs(p.x))*step(uCast.y,.02); float hot=smoothstep(1.,.2,length(p.xz)-.1)*uCast.z*step(.7,p.y); emit+=uHot*hot*.35; }
  else { float f=.75+.5*ns(vec3(p.x*6.,p.y*3.+uTime*9.,p.z*6.)); vec3 c=uHot*uHot*2.4*f; c+=vec3(1.,.8,.5)*pow(max(0.,dot(n,-rd)),3.)*dot(uHot,vec3(.5)); vec3 r=env(reflect(rd,n),.1); return c+r*.10; }
  float o=ao(p,n),nl=dot(n,L),ndv=max(0.,dot(n,-rd)); vec3 refl=reflect(rd,n);
  float df=clamp((nl+m.wrap)/(1.+m.wrap),0.,1.); vec3 amb=mix(uField*.55+uBase*.12,vec3(.36,.41,.42),n.y*.5+.5)*o;
  vec3 dif=m.a*(1.-m.metal)*(vec3(1.62,1.55,1.42)*df*mix(sh,1.,m.wrap*.3)+amb+vec3(.25,.33,.36)*max(0.,dot(n,normalize(vec3(.9,.3,.2)))));
  dif+=m.sub*(.7+.6*sh)*(1.2-ndv*.5);
  if(m.thru>.01){ vec3 t=through(p,n,rd,m.ab,ice,m.thru); dif=mix(dif,t*(.82+.25*sh),m.thru); if(m.sub.x>.2) dif=mix(dif,m.a*(.55+.7*df),.28)+m.sub*.25; }
  float occ=mix(.35,1.,sh)*mix(.4,1.,o); float fr=pow(1.-ndv,5.);
  vec3 er=env(refl,m.r); if(refl.y<.12&&id<1.5&&uCast.x<.5&&MOULD!=6) { float k=smoothstep(.12,-.2,refl.y)*smoothstep(.9,.0,p.y); er=mix(er,uBase*.5,k*.7*(1.-m.r)); }
  if(id<1.5&&m.metal>.5&&n.y>.8&&(MOULD<2||MOULD==6)){ vec2 w=normalize(p.xz+1e-4); float bw=pow(abs(dot(w,normalize(vec2(-.86,-.5)))),7.),b2=pow(abs(dot(w,normalize(vec2(.45,-.9)))),14.); er*=mix(.42,1.75,min(1.,bw+.45*b2)); }
  vec3 h=normalize(L-rd); float a2=max(.0006,pow(m.r,4.)),nh=max(0.,dot(n,h)); float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)); vec3 sun=vec3(2.6,2.5,2.3)*min(D,40.)*max(0.,nl)*sh*.10;
  vec3 F0=m.a*m.metal; vec3 c=dif; c+=(er*mix(.55,1.,occ)+sun)*(F0+(1.-F0)*fr*.6)*m.metal; 
  float cf=mix(.05,.13,m.thru)+.95*fr*.75; c=mix(c,c*.92,m.coat); c+=(env(refl,min(m.r,.3))*occ*cf+sun*.05)*m.coat*(1.-m.metal); c+=sun*.045*(1.-m.coat)*(1.-m.metal)*(1.-m.r*.7);
  if(id<1.5&&uHeat>.001){ float g=clamp(uHeat*1.35-.35*fbm(q*3.+uTime*.2),0.,1.); vec3 e=mix(uHot*vec3(.9,.35,.2),uHot*1.55+vec3(.25,.06,.0),g)*g*(.72+.4*ndv); c=mix(c,c*.35,g)+e; }
  if(id>1.5&&id<2.5) c+=uHot*uHeat*.55*exp(-3.*max(0.,obj(p)))*step(uCast.y+1.-uCast.x,1.99);
  return c+emit; }
vec3 tone(vec3 c){ c=max(c,0.); c=c*(1.+c*.14)/(1.+c*.62)*1.13; return pow(clamp(c,0.,1.),vec3(1./2.2)); }
void main(){ vec2 uv=(gl_FragCoord.xy+uOff-.5*uRes)/uRes.y*uZoom; vec3 rd=normalize(uCam*vec3(uv,-1.)); vec3 ro=uEye;
  float t=6.; vec2 h=vec2(1,0); bool hit=false; for(int i=0;i<90;i++){ vec3 p=ro+rd*t; if(p.y<FLOOR-.02||t>20.) break; h=map(p); if(h.x<.0012*t*.3){ hit=true; break; } t+=h.x*.92; }
  float tf=(FLOOR-ro.y)/rd.y; if(rd.y<0.&&t>tf) hit=false;
  if(hit){ O=vec4(tone(shade(ro+rd*t,rd,h.y)),1.); return; }
  if(rd.y>=0.){ O=vec4(0); return; }
  vec3 p=ro+rd*tf; vec3 n=vec3(0,1,0); float s=shadow(p+n*.01,L); float a=clamp(1.-(mapd(p+n*.12)/.12),0.,1.)*.5+clamp(1.-(mapd(p+n*.4)/.4),0.,1.)*.32;
  vec2 sc=gl_FragCoord.xy/uRes; float edge=smoothstep(4.6,3.2,length(p.xz))*smoothstep(0.,.16,sc.x)*smoothstep(1.,.84,sc.x)*smoothstep(0.,.12,sc.y); float dark=clamp((1.-s)*.55+a*.55,0.,.8)*edge; vec3 add=vec3(0);
  if(uMix<.5&&(uA==3||uA==8||uA==11)&&uCast.x<.5){ float k=(1.-s)*edge; vec3 tint=uA==11?vec3(.5,.6,.05):uA==3?vec3(.4,.7,.6):vec3(.4,.6,.75); dark*=.62; add=tint*k*.26*smoothstep(.3,.9,s+.45); }
  float g=0.; if(uHeat>.01||uCast.w>.01) g=(uHeat*.5+uCast.w*.25)*exp(-1.1*max(0.,mapd(p)))*edge; add+=uHot*g*.6;
  O=vec4(vec3(.006,.06,.045)*dark+add,dark); }
`;
