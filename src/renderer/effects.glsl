#version 300 es
 precision highp float;
 uniform float t,bend,detail,light,height,caption;
 uniform int scene;
 uniform vec3 a,b,c;
 out vec4 pixel;
 mat2 rot(float v){return mat2(cos(v),sin(v),-sin(v),cos(v));}
 float hash(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);
 }
 float noise(vec2 p){
  vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
  return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
 }
 float ink(vec2 p){
  float v=0.,w=.52;
  for(int i=0;i<6;i++){
   v+=w*noise(p);p=mat2(1.63,1.27,-1.27,1.63)*p+13.;w*=.5;
  }
  return v;
 }
 vec3 paint(vec2 p){
  p=rot(-.43)*p;
  vec2 q=p*(1.3+detail*1.6);
  vec2 flow=vec2(ink(q+t*.09),ink(q+8.-t*.07))-.5;
  q+=flow*(1.+bend*3.);
  float f=ink(q+vec2(.1*t,0.));
  float z=f+.18*p.x-.15*p.y;
  float vein=abs(z-.52);
  vec3 hue=mix(mix(.09*c,c,smoothstep(.04,.48,z)),mix(a,.08*a,smoothstep(.55,.95,z)),smoothstep(.495,.53,z));
  hue=mix(hue,b,.5*exp(-vein*15.));
  float edge=ink(q*3.5+f*7.);
  return hue*(.22+1.4*edge*edge+light*.55)*smoothstep(.0,.018,vein)+vec3(1.,.68,.22)*pow(edge,5.)*3.;
 }
 vec3 ribbon(vec2 p){
  p=rot(-.46)*p;
  float y=p.y+bend*(.23*sin(2.6*p.x+.4*t)+.07*sin(5.*p.x-.45*t));
  float u=y*(2.5+.65*sin(2.*p.x-.33*t));
  float v=u+.15*sin(u*4.+p.x+.35*t)+.08*sin(u*8.-.2*t);
  vec3 color=mix(c,mix(a,b,smoothstep(.1,.8,v)),smoothstep(-.7,.1,v));
  float phase=v*(36.+detail*54.)+sin(7.*u+t*.6)+2.*p.x;
  float str=sin(phase)*(1.-smoothstep(1.,3.,fwidth(phase)));
  float fine=mix(noise(vec2(v*92.,p.x*.5-t*.35)),.5,smoothstep(.35,1.3,fwidth(v)*92.));
  return color*(.5+fine*.6+.28*str)*exp(-2.*v*v)
   +light*vec3(.9,.95,1.)*(pow(fine,6.)+exp(-90.*pow(abs(v+.15),2.)))*exp(-v*v);
 }
 vec3 room(vec2 p){
  p=rot(.13*t)*p;
  p+=bend*vec2(.45*cos(.45*t+p.y),.36*sin(.35*t+p.x));
  float r=max(max(abs(p.x),abs(p.y)),.001);
  vec2 wall=vec2((abs(p.x)>abs(p.y)?p.y:p.x)/r,log(r)*1.45-.18*t);
  wall.x+=bend*.36*sin(wall.y*.75+.55*t)*(1.-wall.x*wall.x);
  vec2 uv=wall*floor(3.5+detail*6.)+vec2(.5,0.);
  vec2 grid=sin(3.141593*uv)/max(fwidth(uv)*3.14,vec2(.001));
  float tile=.5+.5*clamp(grid.x,-1.,1.)*clamp(grid.y,-1.,1.);
  vec3 white=mix(vec3(1.),mix(a,c,.5+.5*p.x/r),.25);
  return mix(.055*b,white,tile)*smoothstep(.025,.85,r)*(.38+.55*light)*(.98-.35*abs(wall.x));
 }
 vec3 portal(vec2 p){
  p=rot(.15*bend*sin(t*.4))*p;
  float d=max(-p.y*2.,abs(p.x)*1.732+p.y);
  float radius=max(length(p),.001);
  float z=log(radius)*3.-t;
  float angle=atan(p.y,p.x)/6.283185+.5;
  vec2 uv=vec2(angle*floor(60.+detail*128.),z);
  float seed=hash(floor(uv));
  vec2 cell=abs(fract(uv)-.5);
  float spark=exp(-dot(cell*vec2(14.,6.),cell*vec2(14.,6.)))*step(.64,seed);
  vec3 red=mix(c,vec3(1.,.015,.035),.72);
  vec3 result=mix(b,mix(a,vec3(1.,.46,.06),.8),seed)*spark*2.*smoothstep(.35,1.4,radius);
  float u=log(max(.001,d))*2.-.72*t;
  float line=abs(fract(u)-.5);
  result+=red*(.9*exp(-line*55.)+.18*exp(-line*7.))*smoothstep(.15,1.65,d);
  float edge=abs(d-.88-.045*sin(t));
  result+=red*(1.6*exp(-edge*65.)+light*.75*exp(-edge*8.));
  result+=vec3(1.,.62,.8)*(1.-smoothstep(.003,.014,edge));
  return result;
 }
 vec3 chrome(vec2 p){
  vec2 q=rot(.16*sin(.26*t))*p;
  q.y+=.16*sin(q.x*2.7+.35*t);
  vec2 flow=sin(q.yx*3.+vec2(.31,-.23)*t+sin(2.2*q));
  q+=bend*.24*flow;
  vec2 uv=q*vec2(.69,1.56);
  float field=1.-dot(uv,uv)+.13*sin(5.*q.x- .43*t)*cos(4.*q.y+.21*t);
  float h=sqrt(max(field,.00001))+.085*sin((4.+detail*5.)*q.x+.39*t+flow.x*2.)*cos(5.*q.y-.31*t);
  vec3 n=normalize(vec3(-dFdx(h),-dFdy(h),2.6/height));
  vec3 r=reflect(vec3(0.,0.,-1.),n);
  float v=r.y+.26*sin(4.*r.x+.34*t)+.18*r.z;
  vec3 hue=mix(a,c,smoothstep(-.55,.55,r.x));
  float band=abs(v+.25);
  vec3 metal=hue*(.05+1.35*exp(-band*6.))
    +b*(.55+.45*r.z)*exp(-abs(v-.33)*8.);
  metal+=mix(hue,vec3(1.),.85)*smoothstep(.48,.53,v)*(1.-smoothstep(.62,.95,v));
  metal+=a*exp(-abs(r.x+.7+r.z*.26)*32.);
  metal+=vec3(1.)*pow(max(0.,dot(r,normalize(vec3(.4,.1,.8)))),48.)*1.6;
  metal+=hue*pow(1.-n.z,3.);
  float aa=max(fwidth(field),.001);
  vec3 sky=.08*b*exp(-abs(field)*4.);
  return mix(sky,metal*(.6+light),smoothstep(-aa,aa,field))
    *(1.-caption*.54*exp(-10.*p.y*p.y-1.1*p.x*p.x));
 }
 vec3 horizon(vec2 p){
  float water=max(0.,-p.y-.34);
  vec2 q=vec2(p.x,abs(p.y+.34)-.34);
  float wave=noise(vec2(p.x*11.,water*155.-t*1.15))-.5;
  q+=water*vec2(.21*wave,.19*wave+.038*sin(95.*water+t));
  vec2 sky=q*vec2(1.4,2.4)+vec2(.045*t,0.);
  float mist=ink(sky);
  vec3 col=b*(.03+.23*mist*mist)+a*.12*exp(-abs(q.y+.12)*3.);
  vec2 star=q*100.;
  float seed=hash(floor(star));
  col+=smoothstep(.974-.025*detail,1.,seed)*exp(-26.*dot(fract(star)-.5,fract(star)-.5))
       *(.6+.4*sin(90.*seed+t*.55));
  vec2 d=q-vec2(0.,.39);
  float opening=1.-caption;
  float radius=.4+.09*opening+.015*sin(.42*t);
  d.y*=1.+.33*caption;
  float r=length(d),angle=atan(d.y,d.x);
  vec3 hue=mix(a,c,smoothstep(-.48,.48,d.x));
  vec3 glow=hue*.36*exp(-abs(r-radius)*11.);
  for(int i=0;i<6;i++){
   float k=float(i);
   float arc=radius*(.72+.102*k)+bend*.018*sin(3.*angle+t*.47+k);
   float mask=smoothstep(-.6,.15,cos(angle*(2.+mod(k,3.))+t*(.22+.07*k)+k*5.));
   float dist=abs(r-arc);
   glow+=(hue+.45)*mask*(exp(-dist*320.)+.19*exp(-dist*43.));
  }
  float rays=pow(.5+.5*cos(angle*floor(85.+detail*120.)+t*.6),8.);
  glow+=hue*rays*exp(-abs(r-radius)*15.)*.74;
  glow+=(hue+.35)*exp(-r*13.)*2.;
  float beam=abs(abs(d.x)-max(0.,-d.y)*(.31+bend*.23));
  glow+=hue*smoothstep(0.,.32,-d.y)*(.8*exp(-beam*28.)+.35*exp(-beam*6.));
  col+=glow*(.35+light*1.2);
  for(int i=0;i<3;i++){
   float k=float(i);
   float ridge=ink(vec2(q.x*(2.+k)+k*21.+t*.008*(1.+k),k+2.));
   float peak=-.29-k*.12+(.19+.76*ridge)*smoothstep(.12,1.72,abs(q.x));
   col=mix(col,(a*.12+b*.21)*(.45+ridge)/(1.+k*2.),1.-smoothstep(peak-.004,peak+.004,q.y));
  }
  col+=hue*.12*exp(-abs(q.y+.31)*12.);
  return col*mix(1.,.51+wave*.68,smoothstep(0.,.015,water));
 }
 vec3 silk(vec2 p){
  vec2 q=rot(.52)*p;
  float phase=t*.29;
  float fold=q.x+.37*sin(2.4*q.y+phase+q.x)+bend*.52*sin(2.8*q.x-q.y-phase*.7);
  float u=fold*(5.+7.*detail)+1.4*cos(q.y*2.+fold*2.+phase);
  float slope=sin(u)+.32*sin(2.*u+.8*q.y+phase);
  float shine=pow(max(0.,1.-abs(slope-.37)),4.);
  float satin=.5+.5*cos(u-.7);
  vec3 tone=mix(b,mix(a,c,.5+.5*sin(fold*2.+phase)),satin);
  float weave=.95+.05*sin(255.*fold+phase);
  return (tone*(.055+.67*satin*satin)+mix(tone,vec3(1.),.55)*shine*light)*weave
         *(.75+.25*cos(q.y*2.-phase))*(1.-.3*caption*exp(-5.*dot(p,p)));
 }
 vec3 aurora(vec2 p){
  vec2 sky=p*110.;
  float seed=hash(floor(sky));
  vec2 cell=fract(sky)-.5;
  vec3 col=vec3(.012,.025,.065)+.09*b*exp(-2.*abs(p.y+.32));
  col+=smoothstep(.963,1.,seed)*exp(-25.*dot(cell,cell))*(.6+.4*sin(seed*100.+t*.42));
  for(int i=0;i<3;i++){
   float k=float(i);
   float x=p.x+.13*p.y+.24*k+.12*t;
   float edge=.16-k*.29+bend*(.35*sin(2.3*x+.2*t+k)+.14*sin(5.*x-.47*t));
   float y=p.y-edge;
   float rays=noise(vec2((x-.1*y)*(32.+detail*94.),k+t*.43));
   float veil=smoothstep(-.075,.035,y)*exp(-max(0.,y)*(3.+k))*(.35+.85*rays);
   vec3 tint=mix(i==0?c:i==1?b:a,b,smoothstep(.04,.54,y));
   col+=tint*(veil+.19*exp(-abs(y)*36.))*(.36+light);
  }
  return col;
 }
 void main(){
  vec2 p=gl_FragCoord.xy*2./height-vec2(1.7777778,1.);
  vec3 col;
  if(scene==1)col=portal(p);
  else if(scene==2)col=paint(p);
  else if(scene==5)col=ribbon(p);
  else if(scene==9)col=chrome(p);
  else if(scene==12)col=horizon(p);
  else if(scene==13)col=silk(p);
  else if(scene==14)col=aurora(p);
  else col=room(p);
  pixel=vec4(col+vec3(.008,.005,.021),1.);
 }