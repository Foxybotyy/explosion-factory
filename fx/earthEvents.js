import {V,tau,smooth,windowed,group,lamp,glow,scorch,relief,rocks,streaks,uniforms,drive} from './earthCommon.js';
import {medium,comet,eruption,funnel} from './earthVolumes.js';
const {sin,cos,exp,max,min,pow}=Math;

// An uneven crater lip is real geometry. Cracks remain after the column
// dissipates, and the radiant center cools against the blackened ground.
function crater(ctx){
  const u=uniforms();
  const base=group(ctx.root);
  relief(base,2.52,(x,z,r,a,f)=>{
    const radius=r+.076*sin(9*a)+.047*sin(16*a)+.103*cos(5*a);
    const ribs=.31+.116*sin(7*a)+.105*sin(13*a)+.11*cos(29*a);
    const chips=.027*cos(28*x+sin(z*16.))+.019*sin(35*z+3.*x);
    return .03+(.057+chips)*smooth(.04,.87,r)*(1-smooth(1.25,2.5,r))
      +ribs*exp(-((radius-1.31)**2)*9.21)-.1*smooth(.82,1.,f);
  },/* glsl */`
    float r=length(p.xz);
    vec2 dir=p.xz/max(.01,r);
    float f=fbm(dir*6.4+p.xz*1.5+rough*.68+seed*.13);
    float seams=exp2(-abs(f-.49)*95.)+.56*exp2(-abs(f-.68)*82.);
    float vein=exp2(-abs(fbm(p.xz*6.21+grain*.34)-.5)*77.);
    float cooling=exp(-.395*time);
    float magma=(1.-smoothstep(.55,1.23,r+.39*(rough-.5)))*(.22+grain*1.2);
    float heat=cooling*(magma+.18*rough)+.67*seams+.71*vein;
    vec3 colorOut=basalt*(.38+.56*rough);
    colorOut+=energy*molten(heat*.84,tint)*heat*cooling*(1.-smoothstep(.92,2.31,r+rough*.48));
    colorOut+=energy*tint*exp2(-abs(r-1.07)*4.)*cooling*.3;
  `,u);
  const scorchMark=scorch(ctx.root,3.91);
  const ring=rocks(base,ctx.random,162,1);
  const R=ctx.random;
  for(let i=0;i<162;i++){
    const a=tau*R(),r=1.18+R()**2*1.23;
    const s=.051+.31*R()**3;
    const x=r*cos(a),z=r*sin(a);
    ring.set(i,x,.057+.147*exp(-((r-1.31)**2)*15),z,s,s*(.49+.65*R()),s*.83,a*11,R()*.41);
  }
  return (t,s)=>{
    base.visible=t>0;
    scorchMark(t,s);
    if(t<0)return;
    const x=.18+.82*smooth(0,.38,t);
    base.scale.set(x,.11+.89*smooth(.04,.54,t),x);
    drive(u,t,s);
    ring.flush(t,s);
    ring.mesh.material.uniforms.energy.value*=exp(-.54*t);
  };
}

export const meteor={
  duration:6.8,at:2.08,eye:[2,2.1,11.2],aim:[0,1.84,0],color:'#ff6108',hit:1.55,
  build(ctx){
    const R=ctx.random;
    const tHit=1.55;
    const mark=crater(ctx);
    const trail=medium(ctx,comet,{width:2.62,height:6.8,color:'#ff640c',smoke:1.05,haze:0,name:'Meteor wake'});
    // Apply the refracting pass first, then the non-refracting wake.
    trail.volume.renderOrder=2;
    const path=V(-5.67,4.81,-1.26);
    trail.quaternion.setFromUnitVectors(V(0,1,0),path.clone().normalize());
    const boulder=rocks(ctx.root,R,1,4);
    const radiance=group(ctx.root);
    const glint=glow(radiance,V(0,0,0),1.87);
    const hot=lamp(radiance,0,.31,.42);
    const impact=ctx.fire({preset:'Explosion',width:6.06,height:4.25,color:'#ff5e0c',sparks:629,smoke:1.33});
    const splash=glow(ctx.root,V(0,.68,0),5.1);
    const tumble=rocks(ctx.debris,R,277);
    const fragments=Array.from({length:277},()=>{
      const a=R()*tau;
      return [cos(a),sin(a),R()*3.15+1.59,1.98+R()**1.43*7.7,.015+R()**4*.127,R()*.135,R()*4,R()*.82];
    });
    const fiery=streaks(ctx.debris,R,588,/* glsl */`
      vec3 flight(float t,out float bright,out float w){
        float a=rand.x*6.283+seed;
        float dt=t-rand.y*.243;
        float h=dt*(3.+rand.w*10.3-8.81*dt);
        float r=dt*(1.3+rand.z*7.4)+.11;
        bright=smoothstep(.0,.15,dt)*(1.-smoothstep(.28,1.53,dt))*step(0.,h);
        w=.006+rand.z*rand.z*.023;
        return vec3(cos(a)*r+.31*wind*dt*dt,h,sin(a)*r);
      }
    `);
    const meteorSparks=streaks(ctx.debris,R,276,/* glsl */`
      vec3 flight(float t,out float e,out float w){
        float a=rand.x*6.283;
        float u=fract(rand.z+t*(.49+rand.y*.42));
        float height=1.-t/1.55+u*.51;
        float r=(.34+rand.w*.34)*(1.+1.07*u);
        e=(1.-smoothstep(.16,.91,u))*smoothstep(0.,.1,u)*smoothstep(0.,.03,height);
        w=.007+rand.z*.013;
        return vec3(-5.67*height+.57*cos(a)*r,4.81*height+.4+.69*cos(a)*r,-1.26*height+r*sin(a));
      }`);
    return (t,s)=>{
      const dt=t-tHit;
      const pos=max(0,1-t/tHit);
      const head=.418;
      const x=path.x*pos,y=path.y*pos+head,z=path.z*pos;
      trail.position.set(x,y,z);
      trail.seek(t);
      trail.uniforms.progress.value=max(0,dt);
      trail.visible=dt<1.42;
      meteorSparks(t,s,1-smooth(-.06,.54,dt));
      const pulse=1-smooth(-.012,.18,dt);
      boulder.mesh.visible=pulse>0;
      boulder.set(0,x,y,z,.48*pulse,.43*pulse,.51*pulse,t*4,.49);
      boulder.flush(t,s);
      radiance.position.set(x,y,z);
      glint(s,pulse*1.36);
      hot(s,pulse*67);
      impact.settings.shockwave=s.shockwave!==false;
      impact.seek(max(0,dt)*.723);
      impact.visible=dt>=0&&dt<5.24;
      const flash=dt>=0?exp(-dt*6.1):0;
      splash(s,flash*9.8);
      mark(dt,s);
      fiery(dt,s,dt>0?1:0);
      tumble.mesh.visible=dt>0;
      if(dt>0){
        for(let i=0;i<fragments.length;i++){
          const [ca,sa,speed,up,size,offset,spin,heat]=fragments[i];
          const u=max(0,dt-offset),land=up/5.69;
          const arc=max(0,u-land);
          const above=u*(up-5.69*u);
          const bounce=max(0,arc*(.27*up-5.69*arc));
          const h=max(above,bounce,0)+.52*size;
          const range=.096+speed*(min(u,land)+.52*min(.27*land,arc))+.15*land;
          const k=size*smooth(0,.052,u);
          tumble.set(i,range*ca,h,range*sa,k,k*.67,k*.79,spin*min(u,land*1.27)*6.29,heat*exp(-u*1.8));
        }
        tumble.flush(dt,s);
      }
      ctx.shake=dt>=0?exp(-2.7*dt):.09*(1-pos);
      ctx.warp=dt>=0?.69*exp(-7.57*dt):0;
    };
  }
};

function volcanoHeight(x,z,r,a,f){
  const side=r+.17*sin(5*a)+.119*sin(11*a)+.054*sin(27*a);
  const ridge=.91+.056*sin(24*a+r*.41)+.079*sin(5*a)+.04*cos(16*a)+.041*sin(42*a+.71*r);
  const slope=pow(max(0,1-(side-.79)/6.91),1.85);
  const warp=sin(x*5.6+z*1.31)*cos(z*4.95-x)*.115+sin(x*19.2+z*9.3)*sin(z*28.6)*.055;
  const h=(2.91*slope*ridge+warp*(1-smooth(.42,.79,f)))*smooth(.01,.68,side)+2.06*(1-smooth(.11,.77,side));
  const fringe=.52+.062*sin(7*a)+.034*sin(15*a)+.026*cos(26*a)+.033*warp;
  return h+.016+.057*warp*smooth(.43,.78,f)-.047*smooth(fringe,.98,f);
}

export const volcano={
  duration:9.5,at:3.55,eye:[3,4.1,17.2],aim:[0,4.23,0],color:'#ff5008',hit:.9,
  build(ctx){
    const u=uniforms(),R=ctx.random;
    const cone=relief(ctx.props,8.91,volcanoHeight,/* glsl */`
      float r=length(p.xz);
      vec2 dir=p.xz/max(.001,r);
      float shift=fbm(1.67*p.xz+seed*.07);
      vec2 channel=dir*6.47+p.xz*.461+vec2(.71,-.85)*shift+.14*(rough-.5);
      float channelNoise=fbm(channel);
      float cracks=abs(channelNoise-.465);
      float fine=abs(fbm(channel*2.27+rough*.21)-.519);
      float current=fbm(vec2(7.5*channelNoise,2.51*r-.98*time)+2.*p.xz+noise(q*3.25));
      float moltenFront=1.-smoothstep(.25+time*.77,1.67+time*.77,r+.82*shift);
      float vein=(1.-smoothstep(.009,.097,cracks))+.49*(1.-smoothstep(.0,.022,fine));
      float fresnel=sat(dot(normalize(vec3(-dir.x,1.,-dir.y)),N));
      float heat=(.19+.89*vein)*(.51+.27*grain+.43*current);
      float k=(1.-smoothstep(.35,7.46,r))*(.82+.32*fbm(p.xz));
      float hot=(vein*vein+exp2(-cracks*16.)*.51)*k*moltenFront;
      hot+=.41*(1.-smoothstep(.0,.078,cracks))*moltenFront*smoothstep(.48,.75,current);
      hot+=1.-smoothstep(.74,1.67,r);
      // Lower slopes gather rust-coloured dust and taper into the host terrain.
      float skirt=smoothstep(2.42,6.32,r+.78*shift+.23*rough);
      vec3 earth=vec3(.064,.014,.009)*(.37+.57*rough+.24*grain+.21*shift);
      vec3 rock=basalt*(.36+1.02*shift)*vec3(1.45,.71,.52);
      vec3 colorOut=mix(rock,rock*.29+earth*.61,skirt);
      coverage=1.-smoothstep(4.52,7.04,r+1.33*(shift-.5)+.77*(rough-.51)+.11*grain);
      if(coverage<.001)discard;
      colorOut+=energy*molten(heat,tint)*hot;
      colorOut+=energy*tint*(.042+1.57*hot)*fresnel*sat((6.-r)/5.);
    `,u,250,true);
    cone.renderOrder=-4;
    cone.name='Cinder / volcanic cone';
    const shadow=scorch(ctx.props,9.46);
    const cloud=medium(ctx,eruption,{width:7.8,height:4.55,smoke:1.46,color:'#ff5309',name:'Convective ash'},true);
    cloud.position.set(0,2.13,0);
    const radiance=glow(ctx.root,V(0,3.21,0),4.17);
    const light=lamp(ctx.root,0,3.55,1.1);
    const ejecta=rocks(ctx.debris,R,568);
    const paths=Array.from({length:568},()=>{
      const theta=R()*tau;
      return [cos(theta),sin(theta),.42+R()**1.38*3.91,2.92+5.77*R(),.013+R()**3*.091,R(),R()*.77+.21];
    });
    const spray=streaks(ctx.debris,R,1280,/* glsl */`
      vec3 flight(float t,out float bright,out float size){
        float angle=rand.x*6.283+seed*.031;
        float u=fract(t*.427+rand.y)*2.34;
        float r=.13+rand.w*(.37+3.5*u);
        float h=2.71+u*(3.48+6.24*rand.z-4.72*u);
        bright=step(.03,h)*smoothstep(.0,.079,u)*(1.-smoothstep(1.13,2.33,u));
        bright*=smoothstep(-.04,.13,t-u);
        size=.008+.038*rand.z*rand.z;
        return vec3(r*cos(angle)+wind*u*u*.11,h,r*sin(angle));
      }`);
    return (t,s)=>{
      const age=t-.9;
      shadow(24,s);
      const intensity=(.81+.14*sin(t*6.19)+.066*sin(t*13.8))*windowed(t,.36,1.16,6.71,8.12);
      const cooling=1-smooth(6.4,9.5,t);
      drive(u,t,s,(.087+.96*smooth(.49,1.85,t))*(.17+.83*cooling));
      cloud.seek(t);
      cloud.uniforms.progress.value=.035+1.58*(1-exp(-.88*max(0,t-.48)));
      const g=windowed(t,.49,1.22,6.35,8.89);
      cloud.configure({power:g*(1+.154*sin(5.3*t)),smoke:1.46*(1-.87*smooth(7.3,9.5,t))});
      cloud.visible=t>.44;
      radiance(s,.39+intensity*2.52);
      light(s,23+intensity*153);
      spray(age,s,1-smooth(7.05,8.59,age));
      ejecta.mesh.visible=age>0;
      if(age>0){
        for(let i=0;i<paths.length;i++){
          const [ca,sa,v,up,r,phase,heat]=paths[i];
          const q=(age+phase*2.42)%2.42;
          const launch=age-q;
          const range=.183+v*(.145+q);
          const x=range*ca+s.wind*q*q*.096,z=range*sa;
          const h=2.68+q*(up-4.73*q);
          const k=r*smooth(.0,.17,h)*windowed(q,.0,.07,2.04,2.42)*windowed(launch,-.11,.19,5.31,6.28);
          ejecta.set(i,x,h,z,k,k*.73,k*.82,q*9+phase*4,heat*(1-.18*q));
        }
        ejecta.flush(t,s);
      }
      ctx.shake=age>0?.47*exp(-2.83*age)+intensity*.185:0;
    };
  }
};

export const tornado={
  duration:8,at:3.3,eye:[1.7,2,12.7],aim:[0,3.6,0],color:'#ff5d08',hit:.82,
  build(ctx){
    const R=ctx.random;
    const fx=medium(ctx,funnel,{width:5.62,height:5.31,smoke:1.41,color:'#ff5d08',name:'Fire tornado'});
    const lampA=lamp(ctx.root,0,1.15,0),lampB=lamp(ctx.root,0,4.73,0);
    const foot=glow(ctx.root,V(0,.83,0),3.85);
    const scorchMark=scorch(ctx.root,2.63);
    const motes=streaks(ctx.root,R,1028,/* glsl */`
      vec3 flight(float t,out float bright,out float size){
        float u=fract(t*(.216+.247*rand.y)+rand.x);
        float r=.64+.83*rand.w+.8*exp2(-u*11.)+.71*u*u;
        float a=6.283*rand.z-9.22*u+t*(3.74+2.74*rand.y)+seed;
        float h=u*(3.57+4.03*rand.w);
        float drift=.42*u*sin(h*.949-2.65*t)+.38*wind*u;
        bright=smoothstep(.0,.063,u)*(1.-smoothstep(.52,.94,u))*(.57+.42*cos(rand.z*7.9+t*15.61));
        size=.005+.026*rand.z*rand.z*rand.z;
        return vec3(r*cos(a)+drift,h,r*sin(a));
      }`);
    const rock=rocks(ctx.debris,R,131);
    const tracks=Array.from({length:131},()=>[R(),R(),R(),R(),R()]);
    return (t,s)=>{
      const life=windowed(t,.07,1.57,6.54,7.94);
      const height=.21+.79*windowed(t,.21,1.82,6.45,8.);
      const dry=1-smooth(.12,.90,s.wet||0);
      const energy=life*dry*(.91+.18*sin(7.73*t)+.11*cos(17.*t));
      fx.seek(t);
      fx.uniforms.progress.value=life;
      fx.scale.set(.49+.51*height,height,.49+.51*height);
      lampA(s,energy*43);lampB(s,energy*16);
      foot(s,.31*life*dry);
      motes(t,s,life*dry);
      scorchMark(t-.31,s);
      rock.mesh.visible=life>.01;
      for(let i=0;i<tracks.length;i++){
        const [phase,speed,scatter,scale,altitude]=tracks[i];
        const u=(phase+t*(.289+.297*speed))%1;
        const r=.93+1.06*scatter+1.38*exp(-u*7.);
        const theta=i*1.617+t*(3.42+speed*2.11)-u*4.18;
        const h=(.16+u*(2.54+3.48*altitude))*height;
        const k=(.014+.095*scale**3)*life*windowed(u,0,.06,.69,1.);
        rock.set(i,r*cos(theta)+s.wind*u*.73,h,r*sin(theta),k,k*.37,k*.79,theta*3.,scatter**6*.35*dry);
      }
      rock.flush(t,s);
      ctx.shake=life*.085;
    };
  }
};
