// Shading. One room, one window, one lamp's worth of lightning; everything glazed reflects the same panes.
export const COMMON = `
#define PI 3.14159265
const float H=1.0,RR=1.1,CUPY=.17;
uniform vec3 eye,L;uniform float dim,T,flash;uniform vec3 flashP;uniform vec4 blob[14];uniform vec3 sp0,sp1;uniform float spW;uniform sampler2D uNoise;
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
float cupR(float y){float t=clamp(y/H,0.,1.);return RR*sqrt(max(0.,1.-pow(1.-t,1.9)));}
float cupY(float r){float t=r/RR;return H*(1.-pow(max(0.,1.-t*t),.5263));}
const vec3 PINK=vec3(1.,.265,.455),PLUM=vec3(.043,.005,.04);
// the room seen in a reflection: a tall window with six panes, blossom walls
uniform float winK;
vec3 room(vec3 p,vec3 d,float blur){
 float up=clamp(d.y,-1.,1.);vec3 wall=mix(vec3(.55,.10,.17),vec3(.86,.50,.52),smoothstep(-.1,.95,up));if(up<.0)wall=mix(wall,vec3(.75,.13,.12),smoothstep(.0,-.3,up));
 vec3 c=wall*mix(.13,.62,dim)*(winK>1.5?.55:1.);
 if(d.y>.05){vec2 q=(p+d*((7.-p.y)/d.y)).xz;q-=vec2(-.98,-5.25);q.x+=q.y*.16;vec2 h=vec2(.66,.93);float b=.03+blur;
  vec2 e=smoothstep(h+b,h-b,abs(q));float w=e.x*e.y;vec2 m=abs(fract(vec2(q.x/.66,(q.y+.93)/.62))-.5);
  float bar=smoothstep(.435-b*.5,.435+.02+b*.5,max(m.x,m.y));w*=1.-bar*.95*smoothstep(.7,.1,blur);
  float far=smoothstep(-.93,.93,q.y);vec3 sky=mix(vec3(.98,1.,.98),vec3(.55,.83,1.),far);vec3 grim=mix(vec3(.30,.42,.44),vec3(.16,.26,.30),far);
  c+=w*mix(grim*1.6,sky*3.4,dim)*winK;c+=vec3(.7,.8,1.)*flash*w*2.;}
 return c;}
float seg(vec3 p){vec3 u=sp1-sp0,w=p-sp0;float b=dot(u,L),c=dot(u,u),dw=dot(L,w),e=dot(u,w),D=c-b*b;float s=clamp((e-b*dw)/D,0.,1.);float t=b*s-dw;if(t<=.0)return 1.;float d=length(p+L*t-(sp0+u*s));float r=spW*(1.+2.2*smoothstep(.22,.0,s));return smoothstep(r-.02-t*.06,r+.03+t*.13,d);}
// soft light from the window, worked out per caster: cup, saucer, and small things as discs
float sun(vec3 p,bool cupToo,bool saucerToo){float s=1.;
 if(cupToo){for(int i=0;i<5;i++){float y=CUPY+.02+float(i)*.245;if(y>p.y+.01){vec3 q=p+L*((y-p.y)/L.y);float d=length(q.xz)-(cupR(y-CUPY)+.03);float k=.03+(y-p.y)*.16;s=min(s,smoothstep(-k,k,d));}}
  vec3 q=p+L*((.75-p.y)/L.y);if(p.y<.7){float d=abs(length((q.xz-vec2(1.33,0.))*vec2(1.,1.))-.25)-.05;s=min(s,smoothstep(-.06,.10,d));}}
 if(saucerToo){vec3 q=p+L*((.2-p.y)/L.y);s=min(s,smoothstep(-.045,.05,length(q.xz)-1.72));}
 for(int i=0;i<14;i++){vec4 b=blob[i];if(b.w>0.&&b.y>p.y+.01){float h=b.y-p.y;vec3 q=p+L*(h/L.y);s=min(s,mix(.0,1.,smoothstep(b.w-.02-h*.12,b.w+.02+h*.2,length(q.xz-b.xz))));}}
 return min(s,seg(p));}
float ao(vec3 p){float s=1.;for(int i=0;i<14;i++){vec4 b=blob[i];if(b.w>0.){float d=length((p-b.xyz)*vec3(1.,1.4,1.))-b.w;s*=1.-.45*exp(-max(d,0.)*7.)*step(p.y,b.y);}}return s;}
vec3 light(vec3 n,float s,float a){float k=max(0.,dot(n,L));vec3 key=mix(vec3(.50,.62,.76)*.42,vec3(1.18,1.10,.96),dim)*k*s*1.12;
 vec3 amb=mix(mix(vec3(.55,.17,.20),vec3(.28,.30,.48),.5+.5*n.y)*.34,mix(vec3(.60,.24,.26),vec3(.52,.50,.58),.5+.5*n.y),dim)*a;return key+amb;}
vec3 bolt(vec3 p,vec3 n){vec3 d=flashP-p;float r=dot(d,d);return vec3(.75,.88,1.)*flash*(2.2*max(0.,dot(n,d)/sqrt(r))+.5)/(.7+r*.55);}
vec3 film(vec3 c){c=max(c,0.);vec3 k=max(c-.72,0.);c=min(c,.72)+.28*(1.-exp(-k/.42));return pow(c,vec3(.4545));}
`;
export const OBJ_V = `layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec2 aT;uniform mat4 VP,Mo;uniform int mat;uniform vec4 par;out vec3 wp,wn,op;out vec2 tc;
void main(){vec3 p=aP;if(mat==7){p.y-=par.x*par.x*.16*dot(p.xz,p.xz)*3.;p.xz*=1.+par.x*.10;p.y*=1.+par.x*.35;}op=p;tc=aT;vec4 w=Mo*vec4(p,1);wp=w.xyz;wn=mat3(Mo)*aN;gl_Position=VP*w;}`;
export const OBJ_F = COMMON + `in vec3 wp,wn,op;in vec2 tc;out vec4 o;uniform int mat;uniform vec4 col,par;uniform vec4 under;// under: x on, y surface height, z tea radius, w strength
uniform sampler2D tOut,tIn,tRose,tSau,tLeaf,tCau;uniform float hemY,wet;
vec3 inside(vec3 q,vec3 n){float r=length(q.xz);float a=atan(q.z,q.x)/(2.*PI);vec3 c=lin(vec3(1.,.985,.955));if(q.y>.5)c=lin(textureGrad(tIn,vec2(a,1.-(q.y-.5)/.5),dFdx(q.xz)*.3,dFdy(q.xz)*.3).rgb);
 vec4 ro=texture(tRose,q.xz/1.5+.5);c=mix(c,lin(ro.rgb/max(ro.a,.01)),ro.a*step(r,.72)*(1.-.84*wet));return c;}
// weather map cloth: isobars in poppy on pink, with a front coming through
vec3 cloth(vec2 p,out float seam){vec2 w=p+.16*vec2(sin(p.y*1.5+.6),sin(p.x*1.3+2.));float f=length(w-vec2(-3.3,-2.6))*.86-.55*length(w-vec2(3.3,2.9))+.42*sin(w.x*.9+w.y*.55)+3.;
 f/=.62;float b=abs(fract(f)-.5)*2.,fw=fwidth(f)*2.;float m=smoothstep(.52-fw,.52+fw,b);vec3 c=mix(vec3(1.,.235,.43),vec3(.80,.028,.018),m);
 float s=p.x+.0,g=1.62-1.95*tanh(s*.55)*-1.+.18*sin(s*1.6);g=mix(g,2.55+.45*sin(s*1.1+.7),0.);
 float gp=1.95*.55/pow(cosh(s*.55),2.)+.288*cos(s*1.6);float d=(p.y-g)/sqrt(1.+gp*gp);float aa=fwidth(d);
 seam=0.;return c;}
float ggx(float nh,float a){a*=a;float d=nh*nh*(a-1.)+1.;return a/(PI*d*d);}
void main(){
 vec3 n=normalize(wn),v=normalize(eye-wp);if(dot(n,v)<0.)n=-n;float s,a=1.,gloss=.0,blur=.02,spec=1.;vec3 c=lin(col.rgb),extra=vec3(0);
 if(under.x>.5){if(wp.y>under.y+.012||length(wp.xz)>under.z)discard;}
 if(mat==0){ // cloth
  float sm;c=cloth(wp.xz,sm);vec2 q=wp.xz*46.;float fw=length(fwidth(q));float wv=sin(q.x*PI)*sin(q.y*PI);vec4 nz=texture(uNoise,wp.xz*.11),n2=texture(uNoise,wp.xz*1.7);
  c*=1.+wv*.13*smoothstep(1.2,.3,fw);c*=.93+.14*n2.g;
  float e=.004;vec2 g=vec2(texture(uNoise,wp.xz*.11+vec2(e,0)).r-nz.r,texture(uNoise,wp.xz*.11+vec2(0,e)).r-nz.r)/e;
  // ironed folds
  float fx=(wp.x-2.35),fz=(wp.z+1.15);g+=vec2(-1.,0.)*sign(fx)*exp(-abs(fx)*16.)*1.6+vec2(0.,1.)*sign(fz)*exp(-abs(fz)*16.)*1.4;
  n=normalize(vec3(-g.x*.085,1.,-g.y*.085));
  s=sun(wp,true,true);a=ao(wp)*(1.-.62*exp(-max(0.,length(wp.xz)-1.45)*4.));o=vec4((c*light(n,s,a)*mix(.42+.58*exp(-max(0.,length(wp.xz)-1.5)*.9),1.,smoothstep(.2,.9,dim))+c*bolt(wp,n)),1);o.rgb=film(o.rgb);return;}
 else if(mat==1){ // cup outside, handle
  if(par.x>.5){float t=tc.y;c=lin(vec3(1.,.985,.955));float st=smoothstep(.03,.0,abs(tc.x-.75)-.055*smoothstep(0.,.2,t)*smoothstep(1.,.8,t));c=mix(c,vec3(0.,.115,.08),st);}
  else c=lin(textureGrad(tOut,vec2(tc.x,tc.y),dFdx(tc),dFdy(tc)).rgb);
  if(op.y>.99&&par.x<.5)c=lin(vec3(1.,.985,.955));
  gloss=.045;s=min(1.,sun(wp+n*.03,false,false));a=mix(.35,1.,smoothstep(.05,.9,wp.y));}
 else if(mat==2){ // cup inside
  vec3 q=op;c=inside(q,n);vec4 lf=texture(tLeaf,q.xz/1.8+.5);float lv=par.x;
  vec3 g=q+par.yzw*0.;float d=RR-length((wp+L*((CUPY+H-wp.y)/L.y)).xz);s=smoothstep(-.03,.07,d)*seg(wp);a=mix(.62,1.,smoothstep(0.,.9,q.y));
  // light bounced round the bowl
  a+=.25*(1.-s);
  if(q.y<.6&&length(q.xz)<.88){vec2 e=vec2(1./512.,0);float sh=texture(tLeaf,(q.xz+L.xz*.02)/1.8+.5).a;c*=1.-.38*sh*(1.-lf.a);
   c=mix(c,lin(lf.rgb/max(lf.a,.01)),lf.a);
   // a last film of tea stains the bottom
   c*=mix(vec3(1),vec3(.93,.62,.28),smoothstep(.72,.1,length(q.xz))*wet);}
  float stain=smoothstep(.02,.0,abs(q.y-par.x-.01))*.0;gloss=.045;}
 else if(mat==3){ // saucer
  if(par.x>.5){c=lin(texture(tSau,op.xz/3.52+.5).rgb);}else c=lin(vec3(1.,.98,.95));s=sun(wp+vec3(0,.01,0),true,false);float r=length(wp.xz);a=ao(wp)*(1.-.75*exp(-max(0.,r-.5)*3.6));gloss=.045;}
 else if(mat==4){ // silver
  s=sun(wp+n*.05,false,false);vec3 r=reflect(-v,n);vec3 e=room(wp,r,.06);e=mix(e,vec3(dot(e,vec3(.33))),.55);e*=mix(.30,1.5,smoothstep(.45,.98,abs(r.y+.25*r.x)));e=mix(e,vec3(1.5,1.42,1.36)*(.2+.8*dim),smoothstep(.10,.0,abs(r.z+.22+r.x*.3))*.85);if(r.y<.25){vec3 fl=vec3(.09,.05,.08)+vec3(.42,.22,.27)*smoothstep(-.1,-.6,r.y)*dim;e=mix(fl,e,smoothstep(-.05,.25,r.y));}
  o=vec4(film((e*vec3(.98,.95,.90)+.10*light(n,s,1.))*mix(1.,.82,1.-s)+bolt(wp,n)*.6),1);if(under.x>.5){float d=max(0.,under.y-wp.y);o=vec4(film(pow(o.rgb,vec3(2.2))*exp(-vec3(.5,2.3,6.)*d*1.6)),.75*exp(-d*under.w));}return;}
 else if(mat==5){ // folded newsprint: columns, a headline, a wet edge
  c=lin(vec3(1.,.99,.95));vec2 q=vec2(op.x*34.,op.y*90.+op.z*20.);float ln=smoothstep(.35,.5,abs(fract(q.y*.5)-.5))*step(.25,texture(uNoise,floor(vec2(q.x*2.,q.y*.5))*.013).a)*step(.12,fract(q.x*.17));float fw=fwidth(q.y);c=mix(c,vec3(.10,.03,.09),ln*.55*smoothstep(1.4,.3,fw));
  if(tc.x<.2)c=mix(c,vec3(.80,.05,.03),smoothstep(.012,.006,abs(op.y-.062+abs(op.x)*-.12)));
  c*=mix(vec3(1),vec3(.75,.55,.35),smoothstep(.06,-.03,op.y-par.x*.13));s=sun(wp+n*.03,false,false);a=1.05;c*=1.08;}
 else if(mat==6){ // sugar: crystals
  vec4 nz=texture(uNoise,op.xy*5.+op.z*3.);vec3 j=vec3(nz.g,nz.r,texture(uNoise,op.zy*6.+op.x).g)-.5;n=normalize(n+j*.9);c=vec3(.95,.94,.96);c=mix(c,vec3(.75,.42,.14),par.x*smoothstep(.05,-.08,op.y)*.7);s=sun(wp+n*.03,false,false);extra=vec3(2.)*pow(max(0.,dot(reflect(-L,n),v)),24.)*step(.72,nz.a);a=1.;}
 else if(mat==7){ // biscuit
  float r=length(op.xz),an=atan(op.z,op.x);vec4 nz=texture(uNoise,op.xz*1.4+.3),n2=texture(uNoise,op.xz*5.);c=mix(lin(vec3(.98,.76,.40)),lin(vec3(.88,.52,.20)),smoothstep(.22,.335,r+nz.g*.06-.03));
  vec2 gq=op.xz/.085;vec2 id=floor(gq+.5);float h=length(gq-id)*.085;float hole=smoothstep(.013,.008,h)*step(length(id*.085),.2)*step(0.,op.y);c*=1.-.72*hole;
  float ring=smoothstep(.010,.004,abs(r-.265))*step(0.,op.y);c*=1.-.35*ring;c*=.86+.28*n2.g;if(op.x>.115&&par.y>.5)c=mix(c,lin(vec3(1.,.86,.55)),.8);
  c*=mix(vec3(1),vec3(.62,.40,.24),par.x);n=normalize(n+(vec3(n2.r,.5,n2.g)-.5)*.35);s=sun(wp+n*.03,false,false);gloss=0.;extra=vec3(.2)*par.x*pow(max(0.,dot(reflect(-L,n),v)),20.);}
 else if(mat==8){ // teabag: gauze over leaves, two staples that look like eyes
  vec2 q=op.xz*70.;float w=.5+.5*sin(q.x*2.)*sin(q.y*2.);float bd=max(abs(op.x)/.19,abs(op.z)/.25);c=mix(lin(vec3(.62,.34,.15)),lin(vec3(.36,.15,.06)),smoothstep(.35,.65,texture(uNoise,op.xz*5.).g));c=mix(c,lin(vec3(.98,.90,.74)),.16+.84*smoothstep(.76,.80,bd+.05*(texture(uNoise,op.xz*2.).r-.5)));c*=1.-.3*smoothstep(.012,.004,abs(bd-.86))*step(.5,fract((op.x+op.z)*36.));c*=.85+.2*w;c=mix(c,c*vec3(.62,.34,.16),par.x);
  vec2 ey=vec2(abs(op.x)-.065,op.z+.17);float E=smoothstep(.034,.029,length(ey));float pu=smoothstep(.017,.013,length(ey-vec2(0.,.008)));if(op.y>-.02)c=mix(mix(c,vec3(1.,.55,.0),E*par.y),vec3(.01),pu*E*par.y);s=sun(wp+n*.03,false,false);}
 else if(mat==9){ // crew: yellow coats
  float t=op.y;c=t>.104?vec3(1.,.55,.005):t>.078?lin(vec3(.62,.33,.22)):vec3(1.,.55,.005);if(t<.1&&t>.078&&op.z>.0)c=mix(c,vec3(.02),smoothstep(.007,.004,length(vec2(abs(op.x)-.009,t-.094))));if(t<.02)c=vec3(.0,.10,.075);s=sun(wp+n*.03,false,false);gloss=.02;blur=.4;}
 else if(mat==10){ // tag
  c=lin(vec3(.0,.38,.31));vec2 q=op.xz/vec2(.13,.15);if(op.y>0.){float w=smoothstep(.10,.05,abs(q.y-.25-.18*sin(q.x*9.)))*step(abs(q.x),.72);float w2=smoothstep(.10,.05,abs(q.y+.1-.18*sin(q.x*9.+1.)))*step(abs(q.x),.72);c=mix(c,vec3(1.),max(w,w2));c=mix(c,vec3(1.,.52,.0),smoothstep(.15,.1,length((q-vec2(0.,-.66))*vec2(1.,1.15))));}s=sun(wp+n*.03,false,false);}
 else if(mat==11){ // milk in the jug
  c=vec3(.98,.93,.84);s=.75;gloss=.03;}
 else{gloss=col.a;s=par.z>.5?.55+.45*smoothstep(-.5,.5,dot(normalize(op.xz+1e-4),-L.xz)):sun(wp+n*.04,false,false);if(par.x>.5&&tc.y<.10)c=lin(vec3(1.,.98,.95));if(par.y>.5){float b=abs(fract(tc.x*14.)-.5);float m=smoothstep(.17,.14,length(vec2(b*1.6,(tc.y-.42)*3.)));c=mix(c,vec3(.80,.04,.025),m);}a=mix(.5,1.,smoothstep(.0,.6,wp.y));}
 vec3 L0=c*(light(n,s,a)+bolt(wp,n))+extra*s;
 if(gloss>0.){float nv=max(0.,dot(n,v));float F=gloss+(1.-gloss)*pow(1.-nv,5.);vec3 r=reflect(-v,n);vec3 e=room(wp,r,blur);if(r.y<.1)e=mix(vec3(.55,.06,.09)*(.2+.5*dim),e,smoothstep(-.25,.1,r.y));L0=L0*(1.-F)+e*F*1.35;}
 if(under.x>.5){float d=max(0.,under.y-wp.y);o=vec4(film(L0*exp(-vec3(.5,2.3,6.)*d*1.4)),.85*exp(-d*under.w));return;}
 o=vec4(film(L0),col.a>=0.&&par.w>0.?par.w:1.);}`;

export const TEA_V = COMMON + `layout(location=0) in vec3 aP;uniform mat4 VP,Mo;uniform float level,slope;uniform sampler2D tSurf;out vec2 s;out vec3 q;
void main(){vec2 d=aP.xz;float r=length(d);vec2 e=r>1e-4?d/r:vec2(1,0);float h=textureLod(tSurf,d*.985*.5+.5,0.).z;h=h/(1.+max(h,0.)*3.2)*min(1.,level*3.);float y=level+slope*e.y*cupR(level)+h*r*r;float R=cupR(max(.004,y))+.004;
s=d;q=vec3(d.x*R,level+slope*d.y*cupR(level)+h+.012*exp(-(1.-r)*26.),d.y*R);gl_Position=VP*Mo*vec4(q,1);}`;
export const TEA_F = COMMON + `in vec2 s;in vec3 q;out vec4 o;uniform mat4 Mo;uniform vec3 eyeC,LC;uniform float level,slope,Rt,rain,storm,temp,strength;uniform vec3 stormE;uniform sampler2D tSurf,tDye,tVel,tRose,tLeaf,tCau,tIn;
const vec3 SIG=vec3(.30,1.75,7.);
vec3 bottom(vec3 b,out float r){r=length(b.xz);float a=atan(b.z,b.x)/(2.*PI);vec3 c=lin(vec3(1.,.985,.955));vec4 ro=textureLod(tRose,b.xz/1.5+.5,1.);c=mix(c,lin(ro.rgb/max(ro.a,.01)),ro.a*step(r,.72));if(b.y>.5)c=lin(textureLod(tIn,vec2(a,1.-(b.y-.5)/.5),1.).rgb);
 vec4 lf=textureLod(tLeaf,b.xz/1.8+.5,0.);float sh=textureLod(tLeaf,(b.xz+LC.xz*.03)/1.8+.5,0.).a;c*=1.-.4*sh;c=mix(c,lin(lf.rgb/max(lf.a,.01)),lf.a);return c;}
float M(vec2 p){return textureLod(tDye,p*.5+.5,0.).x;}
void main(){vec2 uv=s*.985*.5+.5;float rr=length(s);vec4 sf=texture(tSurf,uv),dy=texture(tDye,uv);vec2 vel=texture(tVel,uv).xy;float sp=length(vel);
 float milk=dy.x,skin=dy.w;
 // fine ripple the grid cannot hold, carried with the flow; skin irons it flat and then wrinkles it
 float e=.01;vec2 rq=s*9.+vec2(sin(s.y*5.+T*.6),sin(s.x*6.-T*.5));vec2 rg=(vec2(sin(rq.y*1.1+T*.9)+.6*sin(rq.x*1.9-rq.y*.7-T*1.1),sin(rq.x*1.3-T*.8)+.6*sin(rq.y*2.1+rq.x*.6+T*1.2))*.0035*(1.+2.*min(sp,1.))+vec2(sin(rq.x*4.1+rq.y*2.3+T*3.),sin(rq.y*4.4-rq.x*1.9-T*3.3))*.016*min(sp,1.6))*(1.-skin);
 float sk=smoothstep(.2,.7,skin);vec2 wq=s*3.;vec2 wr=vec2(texture(uNoise,wq*.2+vec2(e,0)).b-texture(uNoise,wq*.2).b,texture(uNoise,wq*.2+vec2(0,e)).b-texture(uNoise,wq*.2).b)/e*.075;rg+=wr*sk;
 vec2 gr=sf.xy*(1.-.0*sk)*min(1.,level*3.)+rg+vec2(0.,slope);gr+=normalize(s+1e-5)*.55*exp(-(1.-rr)*24.);
 // milk clouds stand a little proud
 float px=1.6/384.;float mk=smoothstep(.02,.9,milk);vec2 mg=vec2(M(s+vec2(px*2.,0))-M(s-vec2(px*2.,0)),M(s+vec2(0,px*2.))-M(s-vec2(0,px*2.)))/(8.*px);
 vec3 n=normalize(vec3(-gr.x,1.,-gr.y)),v=normalize(eyeC-q);
 // refract to the china
 vec3 rf=refract(-v,n,.75);// how much of it milk covers; under thick milk nobody can see the bottom, so nobody works it out
 float det=texture(uNoise,s*1.3+vec2(.2,.1)).b;float mm=max(0.,milk-.10*det);float al=1.-exp(-mm*(2.2+mm*5.));bool deep=al<.985;
 float shade=smoothstep(-.03,.10,RR-length(q.xz+LC.xz*((H-q.y)/LC.y)));
 vec3 wq3=(Mo*vec4(q,1)).xyz;float ss=sun(wq3+vec3(0,.012,0),false,false);
 vec3 key=mix(vec3(.50,.62,.72)*.42,vec3(1.18,1.10,.96),dim),col=vec3(0);float glow=0.;
 vec3 lamb=key*shade*ss*.9+mix(vec3(.22,.24,.30),vec3(.50,.46,.50),dim);
 if(deep){vec3 b=q;float t=0.;for(int i=0;i<7;i++){vec3 c=q+rf*t;float gap=c.y-cupY(min(length(c.xz),RR*.999));t+=max(gap,0.)*.82+.002;}b=q+rf*t;float r;vec3 bc=bottom(b,r);
 vec2 cu=b.xz/Rt*.5*.94+.5;vec4 ca=textureLod(tCau,cu,0.);glow=ca.y*smoothstep(.985,.94,al);float lit=smoothstep(-.05,.16,RR-length(b.xz+LC.xz*((H-b.y)/LC.y)))*mix(1.,ss,.8);
 float cst=pow(max(ca.x,0.),1.6);bc*=key*lit*(.10+.80*min(cst,2.6)+.40*min(ca.y,2.))+mix(.13,.34,dim)*vec3(1.,.93,.92)+vec3(.8,.9,1.)*flash*1.3;
 vec3 sig=SIG*strength;vec3 tr=exp(-sig*t);
 col=bc*tr;
 // milk within: two looks into the depth
 for(int i=1;i>=0;i--){float dp=(i==1?.34:.12)*min(1.,level*1.6);vec3 c=q+rf*dp;float dm=textureLod(tDye,c.xz/Rt*.5+.5,0.).y;col=mix(col,vec3(1.,.70,.40)*lamb*exp(-sig*dp*.62)*.86,1.-exp(-dm*(i==1?1.5:1.0)));}}
 // surface cloud: march towards the window for self shadow, light the slopes
 vec3 mc=vec3(0);if(al>.002){float so=0.;vec2 sd=normalize(LC.xz);for(int i=1;i<=6;i++){float k=float(i)*.021;so+=max(0.,M(s+sd*k)-milk-k*2.1);}
 vec3 mn=normalize(vec3(-mg.x*.045-gr.x,1.,-mg.y*.045-gr.y));float ml=mix(.80,clamp(dot(mn,LC),0.,1.),.62);
 vec3 cl=mix(vec3(1.,.74,.48),vec3(1.,.955,.89),smoothstep(.05,.75,mm));
 mc=cl*(key*shade*ss*(ml*1.15)*exp(-so*1.1)+mix(vec3(.10,.12,.20),vec3(.52,.36,.33),dim)*(1.-.25*min(1.,so))+key*shade*glow*.18);mc+=cl*vec3(.75,.88,1.)*flash*(1.4*max(0.,dot(mn,normalize(flashP-wq3)))+.4)/(.5+dot(flashP-wq3,flashP-wq3)*.6);}
 col=mix(col,mc,al);
 // froth where it breaks
 float fm=sf.w;float fn=texture(uNoise,s*2.6-vel*.02).b;float fo=smoothstep(.45,1.15,fm*1.0+fn*.5-.28)*.62;vec3 fc=vec3(1.,.93,.80)*(lamb*.95+flash*.7);col=mix(col,fc,fo);
 // skin
 col=mix(col,vec3(.80,.52,.30)*lamb,sk*.42);
 // window in the tea
 vec2 gs=gr*.17/(1.+length(gr)*.8)+normalize(s+1e-5)*.5*exp(-(1.-rr)*24.);vec3 rn=normalize(vec3(-gs.x,1.,-gs.y));float nv=clamp(dot(rn,v),0.,1.);float F=.025+.975*pow(1.-nv,5.);F*=1.9;vec3 rd=reflect(-v,rn);vec3 re=room(q,rd,mix(.03,.5,max(sk*.7,fo)));
 // wall of the cup in grazing reflections
 if(rd.y<.35)re=mix(vec3(.8,.74,.70)*(.25+.55*dim),re,smoothstep(.0,.35,rd.y));
 col=col*(1.-min(F,.9)*(1.-.6*al))+re*F*mix(1.,.12,al)*mix(1.,.45,sk);
 // meniscus: a bright line where the tea climbs the china
 col+=vec3(1.,.72,.36)*key*smoothstep(.022,.0,abs(rr-.978))*.30*shade;col*=mix(.80,1.,smoothstep(1.,.93,rr));
 o=vec4(film(col),1);}`;

export const CAU_V = `layout(location=0) in vec3 aP;uniform sampler2D tSurf;uniform vec3 LC;uniform float depth,T;out float k;
vec2 off(vec2 s){vec2 g=vec2(0);for(int i=0;i<5;i++){vec2 o=i==0?vec2(0):i==1?vec2(.02,0):i==2?vec2(-.02,0):i==3?vec2(0,.02):vec2(0,-.02);g+=textureLod(tSurf,(s+o)*.985*.5+.5,0.).xy*.2;}
 g=g*1.1+.034*vec2(sin(s.y*7.+T*.5+sin(s.x*5.-T*.3)*1.4),sin(s.x*6.-T*.42+sin(s.y*5.+T*.25)*1.5));vec3 r=refract(-LC,normalize(vec3(-g.x,1.,-g.y)),.75),r0=refract(-LC,vec3(0,1,0),.75);return (r.xz/-r.y-r0.xz/-r0.y)*depth*1.5;}
void main(){vec2 s=aP.xz;float e=.02;vec2 d=off(s),dx=(off(s+vec2(e,0))-d)/e,dy=(off(s+vec2(0,e))-d)/e;float J=(1.+dx.x)*(1.+dy.y)-dx.y*dy.x;k=min(3.2,1./max(abs(J),.05));vec2 b=s+d;gl_Position=vec4(b*.94,0,1);}`;
export const CAU_F = `in float k;out vec4 o;void main(){o=vec4(k,0,0,0);}`;
// the coffee cup curve: window light folded once by the round wall
export const NEP_V = `uniform vec3 LC;out float k;const float N=220.,U=16.;void main(){int quad=gl_VertexID/6,c=gl_VertexID%6;int i=quad%220,j=quad/220;vec2 o=c==0?vec2(0,0):c==1||c==3?vec2(1,0):c==2||c==5?vec2(0,1):vec2(1,1);
 vec2 t=-normalize(LC.xz);float base=atan(t.y,t.x),th=base+((float(i)+o.x)/N-.5)*3.0;vec2 w=vec2(cos(th),sin(th));vec2 r=t-2.*dot(t,w)*w;float u=(float(j)+o.y)/U*1.5;
 vec2 dw=vec2(-w.y,w.x);float c0=dot(t,w);vec2 dn=dw;vec2 dr=-2.*(dot(t,dn)*w+c0*dn);vec2 q=dw+u*dr;float sep=abs(q.x*r.y-q.y*r.x);k=min(5.,c0/max(sep,.03))*exp(-u*1.1)*.34;gl_Position=vec4((w+r*u)*.94,0,1);}`;
export const NEP_F = `in float k;out vec4 o;void main(){o=vec4(0,k,0,0);}`;
export const LEAF_V = `layout(location=0) in vec2 aQ;layout(location=1) in vec4 aI;layout(location=2) in vec2 aJ;out vec2 q;out float sh;void main(){q=aQ;sh=aJ.y;vec2 p=aQ*vec2(aI.w,aI.w*aJ.x);p.y+=aQ.x*aQ.x*aI.w*.35*(aJ.y-.5);float c=cos(aI.z),s=sin(aI.z);p=vec2(p.x*c-p.y*s,p.x*s+p.y*c)+aI.xy;gl_Position=vec4(p/.9,0,1);}`;
export const LEAF_F = `in vec2 q;in float sh;out vec4 o;void main(){float d=q.x*q.x+q.y*q.y;float a=smoothstep(1.,.72,d);vec3 c=mix(vec3(.13,.05,.03),vec3(.34,.15,.07),sh);c*=.75+.6*smoothstep(-.6,.7,-q.y)+.25*smoothstep(.12,.0,abs(q.y));o=vec4(c*a,a);}`;
export const RIB_V = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aC;layout(location=2) in vec2 aK;uniform mat4 VP;out vec4 c;out vec2 k;void main(){c=aC;k=aK;gl_Position=VP*vec4(aP,1);}`;
// k.x across the ribbon -1..1, k.y kind: 0 round and lit, 1 glow
export const RIB_F = `in vec4 c;in vec2 k;out vec4 o;void main(){float a=abs(k.x);if(k.y>1.5){o=vec4(mix(vec3(.23,.05,.30),c.rgb,smoothstep(.95,.62,a))*c.a,c.a)*smoothstep(1.,.9,a);return;}if(k.y>.5){float g=exp(-a*a*5.)*(1.-a);o=vec4(c.rgb*c.a*g,0);return;}float e=smoothstep(1.,.78,a);vec3 q=c.rgb*(.72+.42*sqrt(max(0.,1.-a*a))*(.7-.5*k.x));o=vec4(pow(q,vec3(.4545))*c.a*e,c.a*e);}`;
export const STM_V = `layout(location=0) in vec3 aP;uniform mat4 VP;uniform vec4 lay;out vec2 s;out vec3 wp;void main(){s=aP.xz;wp=vec3(aP.x*lay.y,lay.x,aP.z*lay.y+lay.z);gl_Position=VP*vec4(wp,1);}`;
export const STM_F = COMMON + `in vec2 s;in vec3 wp;out vec4 o;uniform vec4 lay;uniform float steam,storm,spin,ang,puff;uniform vec2 drift;
float fb(vec2 p){return texture(uNoise,p).r;}
float dens(vec2 p){float r=length(p)+1e-3;
 // calm: slow curls rising and leaning
 vec2 q=p*.42+drift+vec2(lay.w*.37,lay.w*.71);q+=.10*vec2(fb(q*1.3+T*.010)-.5,fb(q*1.3+.5-T*.012)-.5)*4.;float a=smoothstep(.50,.80,fb(q)+.22*(texture(uNoise,q*2.7-T*.01).g-.5))*smoothstep(1.,.25,r)*steam*.62*(1.-puff);
 // storm: the steam winds itself into a ring with a hole to look through
 float th=ang*(1.+.35/(r+.35));float c=cos(th),k=sin(th);vec2 m=vec2(p.x*c-p.y*k,p.x*k+p.y*c);float pa=atan(m.y,m.x);
 float n=fb(m*.55+lay.w*.23)*.62+texture(uNoise,m*1.35+lay.w*.4).g*.42;float arm=.5+.5*sin(pa*3.+spin*log(r)*5.);
 float ring=smoothstep(.54,.80,r+(n-.5)*.34)*smoothstep(1.0,.82,r-(n-.5)*.22);float b=smoothstep(.36,.78,n+arm*.26-.06)*ring;
 return mix(a,b*.92,smoothstep(.05,.8,storm));}
void main(){float d=dens(s);if(d<.004)discard;vec2 l=normalize(L.xz)*.07;float d1=dens(s+l),d2=dens(s+l*2.4);float sh=exp(-(d1+d2)*1.15);
 vec3 lo=mix(vec3(.17,.15,.27),vec3(.80,.62,.70),dim),hi=mix(vec3(.62,.66,.76),vec3(1.,.97,.95),dim);vec3 c=mix(lo,hi,clamp(sh*1.15,0.,1.));d*=mix(1.,mix(1.,.38,smoothstep(-.1,.7,s.y)),storm);
 vec3 f=flashP-wp;c+=vec3(.78,.86,1.)*flash*1.5/(.18+dot(f,f)*2.6);float a=d*mix(.80,.78,storm);o=vec4(pow(min(c,1.4),vec3(.4545))*a,a);}`;
