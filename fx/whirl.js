import {V,tau,smooth,windowed,lamp,glow,scorch,rocks,streaks} from './earthCommon.js';
import {medium} from './earthVolumes.js';
import {plume} from './plume.js';
import * as T from 'three';
const {sin,cos,exp,max,min,log}=Math;

const whirl=`
uniform float reach,tight;
float spinAt(float r,float core){
  float x=r*r/(core*core);
  return (1.-exp(-1.26*x))/max(.05,x);
}
Medium earthMedium(vec3 p){
  float y=p.y,life=progress;
  if(life<=.001)return Medium(vec3(0.),0.);
  float sway=y*y/(y+.35);
  vec2 axis=vec2(.150*sin(2.3*y-1.35*t+seed)+.075*sin(5.1*y-2.6*t)+.030*sin(10.7*y-5.2*t),
                 .140*cos(2.0*y-1.10*t+seed*.7)+.070*cos(4.6*y-2.2*t)+.030*cos(9.8*y-4.6*t))*sway;
  axis+=windDir*wind*y*(.30+.22*y);
  vec2 c=p.xz-axis;
  float r=length(c);
  if(r>1.16)return Medium(vec3(0.),0.);
  float fine=ss(30.,120.,steps);

  float swell=field(vec3(1.3,y*2.2-t*1.9,seed*.1)).w;
  float core=mix(.30,.125,tight)*(1.+1.05*swell)+.11*ss(.25,1.5,y)+.24*exp(-9.*y)*mix(1.25,1.,tight);
  vec3 glowing=vec3(0.);
  float k=0.;

  float funnel=.27+.40*ss(.05,1.45,y)+.22*exp(-9.*y);
  if(r<max(core*2.5+.20,funnel+.26)&&y<reach+.62){
    float pitch=6.4*(y-1.38*t)+15.5*t;
    float shear=8.5*(spinAt(r,core)-.55);
    vec4 a=vec4(0.),b=vec4(0.),d=vec4(0.);
    float period=.82;
    for(int i=0;i<2;i++){
      float cycle=t/period+.5*float(i);
      float part=fract(cycle);
      float weight=1.-abs(2.*part-1.);
      vec2 w=rot(pitch+shear*(part-.5)*period)*c;
      vec3 q=vec3(w.x*6.9,y*2.6-t*3.6,w.y*6.9)+floor(cycle)*vec3(3.1,1.7,2.3);
      vec4 a0=field(q*.62);
      vec4 b0=field(q*1.55+.75*a0.xyz);
      vec4 d0=field(vec3(q.x*3.9,q.y*2.1,q.z*3.9)+1.1*b0.xyz);
      a+=weight*a0;b+=weight*b0;d+=weight*d0;
    }
    float grit=field(vec3(c.x*34.,y*13.-t*15.,c.y*34.)+2.*d.xyz).w*fine;
    float n=.44*a.w+.33*b.w+.20*d.w+.055*grit;
    float amp=(.17+1.25*core)*(.75+.6*ss(.2,1.2,y));
    float turn=atan(c.y,c.x)-pitch;
    float strand=.5+.5*cos(2.*turn+6.5*a.x+3.6*b.y+1.6*d.x);
    float tip=reach*(1.+.30*a.y+.20*b.x);
    float thin=ss(tip,tip*.46,y);
    float f=core*mix(.52,1.,thin)*(.66+.46*strand)-r+rough*amp*n;
    float body=ss(-.015,.085,f);
    float open=ss(-.30,.26,b.w+.75*d.w+.62*(strand-.5));
    float cooling=ss(.30,1.,y/max(.1,tip));
    float flame=body*mix(1.,open,.62+.36*cooling)*fall(tip*.72,tip*1.06,y+.55*a.w);
    if(flame>.0005){
      float temp=.80-.36*cooling+.62*b.z+.50*d.x+.14*grit+.36*(strand-.5)-.22*ss(.02,.16,f)*ss(0.,.5,y);
      float bright=.10+1.40*sat(.34+1.25*b.w+1.0*d.w+.5*a.z+.3*grit+.45*(strand-.5));
      glowing+=flame*radiation(sat(temp))*bright*power*6.0*mix(1.1,.66,cooling);
      k+=flame*6.2;
    }
    float veil=ss(-.02,.20,core*.95-r+.05*y+rough*(amp*1.1*(.8*a.w+.35*b.w)));
    float soot=smoke*veil*ss(reach*.50,reach*1.0,y+.45*a.x)*fall(reach+.10,reach+.55,y+1.1*a.w+.5*b.x)*ss(.45,1.,reach)*fall(1.34,1.72,y);
    soot*=.75+.5*ss(-.22,.26,b.w);
    vec3 tone=mix(vec3(.12,.112,.108),vec3(.25,.24,.235),ss(reach,reach+.5,y))*(.45+1.2*ss(-.3,.3,a.w+.6*b.w));
    scatter+=tone*soot*9.;
    smokeNormal=normalize(vec3(c.x,.1,c.y)/max(r,.05)*.5+b.xyz*1.4+d.xyz);
    glowing+=base*power*.10*exp(-4.5*max(0.,y-reach*.72))*soot*9.;k+=soot*9.;
    float band=.5+.5*cos(2.*turn+3.6*a.y+2.4*b.x);
    float wall=.115+.05*y-abs(r-funnel)+rough*(.24*a.z+.17*b.y+.10*d.z);
    float torn=ss(.02,.42,a.w+.8*b.y+.55*d.w);
    float ash=.62*smoke*ss(-.04,.24,wall)*torn*ss(-.35,1.25,band+.9*b.w+.7*d.w)*ss(.35,.9,tight)*fall(reach*.30,reach*.95,y+.5*a.x)*fall(1.34,1.72,y);
    scatter+=vec3(.30,.235,.18)*(.4+1.1*ss(-.25,.3,b.w+.6*d.w))*ash*3.4;
    vec3 dirt=base*power*(.030+.16*exp(-3.2*max(0.,r-core))*exp(-1.6*y))*(.6+band);
    glowing+=dirt*ash*3.4;k+=ash*3.4;
  }

  if(y<.30){
    float swirl=2.7*t-2.5*log(max(r,.03));
    vec2 g=rot(swirl)*c;
    float inflow=t*1.55+1.9*log(max(r,.03));
    vec2 dir=g/max(r,.001);
    vec4 arm=field(vec3(dir*1.45,inflow*.55+seed*.1));
    vec4 lick=field(vec3(dir*3.9,inflow*1.5)+.6*arm.xyz);
    vec4 torn=field(vec3(c.x*9.,y*9.-t*4.2,c.y*9.)+lick.xyz*1.6);
    float amount=ss(.02,.30,arm.w+.60*lick.w+.10*(1.-r));
    float height=(.006+.150*exp(-4.2*r)+.052*amount*(.5+1.3*sat(.4+lick.y))*fall(.35,.95,r))*(.7+.3*tight);
    float f=height-y+rough*(.036*torn.w+.02*lick.x)*(.35+.65*exp(-3.*r));
    float sheet=ss(-.004,.022,f)*max(amount,ss(.42,.10,r)*(.55+.9*lick.w))*fall(.62,1.0,r+.25*arm.y)*ss(.02,.16,r);
    float temp=.80-.42*r-2.4*y+.55*torn.w+.35*lick.z;
    glowing+=sheet*radiation(sat(temp))*power*7.5*(.35+1.1*sat(.5+torn.w+lick.w));
    k+=sheet*4.2;
    float dust=smoke*.55*ss(-.05,.09,.055+.05*arm.x+.10*exp(-7.*abs(r-.30))-y+.05*torn.w)*fall(.72,1.08,r);
    scatter+=vec3(.36,.285,.21)*(.6+.8*ss(-.3,.3,torn.w))*dust*2.6;
    vec3 earth=base*power*.11*exp(-4.*r);
    glowing+=earth*dust*2.6;k+=dust*2.6;
  }
  life*=fall(.94,1.13,r);
  scatter*=life;
  return Medium(glowing*life,k*life);
}
`;

export const tornado={
  duration:8,at:3.6,eye:[1.8,1.9,14.6],aim:[0,4.25,0],color:'#ff5d08',hit:.82,
  build(ctx){
    const R=ctx.random;
    const fx=medium(ctx,whirl,{solid:true,width:5.0,height:6.5,smoke:1.25,color:'#ff5d08',name:'Fire tornado'});
    fx.uniforms.reach={value:1};fx.uniforms.tight={value:1};
    const smoke=plume(ctx,{size:7.5,width:.62,from:7.0,top:15,speed:3.4,spread:.20,lean:.7,strength:3.2,glow:.09,pale:new T.Color(.30,.285,.27),dark:new T.Color(.13,.115,.105),name:'tornado smoke'});
    const lampA=lamp(ctx.root,0,1.1,0),lampB=lamp(ctx.root,0,4.9,0);
    const foot=glow(ctx.root,V(0,1.1,0),4.4,true);
    const scorchMark=scorch(ctx.root,2.9);
    const motes=streaks(ctx.root,R,900,`
      vec3 flight(float t,out float bright,out float size){
        float speed=.20+.26*rand.y;
        float u=fract(t*speed+rand.x);
        float inward=smoothstep(0.,.26,u),rise=max(0.,u-.16)/.84;
        float out1=.40+.55*rand.w;
        float r=mix(2.75,out1,inward)+1.25*rise*rise*rand.w+.35*rise;
        float a=6.283*rand.z+seed-3.1*log(max(.3,r))+t*3.1+(7.5+5.*(1.-rand.w))*u;
        float h=.05+(5.4+4.2*rand.w)*pow(rise,1.25);
        vec2 bend=vec2(.105*sin(.354*h-1.35*t+seed),.095*cos(.308*h-1.1*t+seed*.7))*2.5*h/6.5;
        bright=smoothstep(.0,.10,u)*(1.-smoothstep(.45,.97,u))*(.45+.55*rand.w)*(.7+.3*cos(rand.z*7.9+t*19.));
        size=.004+.019*rand.z*rand.z*rand.z;
        return vec3(r*cos(a)+bend.x+wind*h*.12,h,r*sin(a)+bend.y);
      }`);
    const rock=rocks(ctx.debris,R,150);
    const tracks=Array.from({length:150},()=>[R(),R(),R(),R(),R()]);
    return (t,s)=>{
      const life=windowed(t,.04,.75,7.0,7.95);
      const tight=smooth(.35,2.0,t)*(1+.35*smooth(6.2,7.7,t));
      const reach=(.20+.95*smooth(.30,2.35,t))*(1-.42*smooth(6.5,7.95,t))*(1+.05*sin(1.9*t)+.035*sin(4.3*t+1));
      const dry=1-smooth(.12,.90,s.wet||0);
      const energy=life*dry*(.93+.10*sin(7.73*t)+.07*cos(17*t));
      fx.seek(t);smoke(t,s,smooth(1.4,2.9,t)*(1-smooth(6.9,7.95,t))*dry);
      fx.uniforms.progress.value=life;fx.uniforms.reach.value=reach;fx.uniforms.tight.value=tight;
      lampA(s,energy*(34+20*tight));lampB(s,energy*30*reach);
      foot(s,.17*life*dry);
      motes(t,s,life*dry*(.25+.75*min(1,tight)));
      scorchMark(t-.31,s);
      rock.mesh.visible=life>.01;
      for(let i=0;i<tracks.length;i++){
        const [phase,speed,scatter,scale,altitude]=tracks[i];
        const u=(phase+t*(.21+.24*speed))%1;
        const lift=max(0,u-.18)/.82;
        const r=(3-2.1*smooth(0,.3,u))+.5*scatter+1.5*lift*lift*scatter;
        const theta=i*1.617-3.1*log(max(.4,r))+t*2.6+u*7;
        const h=.05+(.6+4.6*altitude**1.6)*lift*(1.25-.6*lift)*min(1,tight);
        const k=(.010+.085*scale**4)*life*windowed(u,0,.08,.80,1);
        rock.set(i,r*cos(theta)+s.wind*u*.73,h,r*sin(theta),k,k*.37,k*.79,theta*3,scatter**9*.3*dry);
      }
      rock.flush(t,s);
      ctx.shake=life*(.05+.05*min(1,tight));
    };
  }
};
