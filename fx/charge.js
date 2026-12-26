import * as T from 'three';
import {V,tau,smooth,group,mesh,glow,scorch,rocks,streaks} from './earthCommon.js';
const {sin,cos,exp,max,min}=Math;

function crate(parent){
  const box=group(parent);
  const paint=new T.MeshStandardMaterial({color:0x4b5038,roughness:.82});
  const trim=new T.MeshStandardMaterial({color:0x33372a,roughness:.7});
  const steel=new T.MeshStandardMaterial({color:0x6d6f6b,roughness:.42,metalness:.7});
  const part=(m,x,y,z,w,h,d)=>mesh(box,new T.BoxGeometry(w,h,d),m).position.set(x,y,z);
  part(paint,0,.21,0,.86,.36,.46);
  part(paint,0,.425,0,.89,.055,.49);
  for(const x of [-.31,.31]){
    part(trim,x,.225,0,.055,.41,.505);
    part(trim,x,.018,0,.09,.036,.5);
    part(steel,x,.375,.257,.045,.085,.012);
  }
  for(const x of [-.442,.442])part(steel,x,.27,0,.014,.03,.17);
  box.rotation.y=.42;
  return box;
}

const altitude=(u,up,drag)=>.18+(up+9.8/drag)/drag*(1-exp(-drag*u))-9.8/drag*u;
function landing(up,drag){
  let lo=.01,hi=8;
  for(let i=0;i<24;i++){const mid=(lo+hi)/2;if(altitude(mid,up,drag)>0)lo=mid;else hi=mid}
  return lo;
}

export const charge={
  duration:7.6,at:.60,eye:[1.6,1.9,11.6],aim:[0,1.95,0],color:'#ff7a1c',hit:.4,
  build(ctx){
    const R=ctx.random,tHit=.4;
    const box=crate(ctx.props);
    const mark=scorch(ctx.root,2.9);
    const blast=ctx.fire({preset:'Explosion',style:'charge',life:7.1,width:6.2,height:4.1,color:'#ff7a1c',sparks:0,light:false,wind:.1});
    const flash=glow(ctx.root,V(0,.5,0),6.4,true);
    const light=new T.PointLight();light.position.set(0,.75,.2);ctx.root.add(light);
    const white=new T.Color('#ffe9c9'),tint=new T.Color();
    const clods=rocks(ctx.debris,R,460);
    const paths=Array.from({length:460},()=>{
      const a=R()*tau,steep=.35+R()*1.05,v=5.5+R()**1.6*15;
      const drag=1.1+R()*1.7,up=v*sin(steep);
      return {ca:cos(a),sa:sin(a),out:v*cos(steep),up,drag,land:landing(up,drag),size:.010+R()**5*.075,k:R()};
    });
    const shrapnel=streaks(ctx.debris,R,420,`
      vec3 flight(float t,out float bright,out float w){
        float a=rand.x*6.283+seed;
        float up=.06+1.35*rand.y*rand.y;
        float reach=(13.+25.*rand.z)*(1.-exp(-2.6*t))/2.6;
        float h=.35+sin(up)*reach-4.9*t*t;
        bright=1.5*step(0.,h)*step(.0001,t)*(1.-smoothstep(.05,.20+.34*rand.w*rand.w,t));
        w=.006+.013*rand.z*rand.z;
        return vec3(cos(a)*cos(up)*reach+.2*wind*t*t,h,sin(a)*cos(up)*reach);
      }`);
    return (t,s)=>{
      const dt=t-tHit,on=dt>=0;
      box.visible=!on;
      mark(on?dt+.12:0,{...s,power:s.power*.10});
      blast.settings.shockwave=s.shockwave!==false;
      blast.seek(max(0,dt));
      blast.visible=on&&dt<7.1;
      const pulse=on?exp(-27*dt):0,ember=on?exp(-8.5*dt):0;
      flash(s,pulse*17+ember*.14);
      light.color.copy(white).lerp(tint.set(s.color),1-pulse);
      light.intensity=(pulse*620+ember*62)*s.power;
      light.visible=!!s.light;
      shrapnel(dt,s,on&&dt<.7?1:0);
      clods.mesh.visible=on;
      if(on){
        for(let i=0;i<paths.length;i++){
          const {ca,sa,out,up,drag,land,size,k}=paths[i];
          const u=min(dt,land),slide=max(0,dt-land);
          const range=.12+out/drag*(1-exp(-drag*u))+out*exp(-drag*land)*.10*(1-exp(-7*slide));
          const hop=.05*up*exp(-drag*land)*Math.abs(sin(slide*13))*exp(-5*slide);
          const r=size*smooth(0,.03,dt);
          clods.set(i,range*ca+s.wind*.12*u*u,max(altitude(u,up,drag),0)+hop+.35*size,range*sa,r,r*(.55+.4*k),r*.8,(u+.15*(1-exp(-7*slide)))*(6+15*k),k**18*.4*exp(-5*dt));
        }
        clods.flush(dt,s);
      }
      ctx.shake=on?exp(-5*dt):0;
      ctx.warp=on?.9*exp(-9*dt):0;
      ctx.impact.set(0,0,0);
    };
  }
};
