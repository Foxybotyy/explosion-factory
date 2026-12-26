import * as T from 'three';
import {firelight} from '../legacy/src/surround.js';
const fuel=new T.Color();
import {V,tau,smooth,group,mesh,glow,scorch,streaks,uniforms,drive,glslNoise,finish} from './earthCommon.js';
const {sin,cos,exp,max,min,abs}=Math;
const up=V(0,1,0);

const altitude=(u,y,lift,drag)=>y+(lift+9.8/drag)/drag*(1-exp(-drag*u))-9.8/drag*u;
function landing(y,lift,drag,floor){
  let lo=.01,hi=9;
  for(let i=0;i<26;i++){const mid=(lo+hi)/2;if(altitude(mid,y,lift,drag)>floor)lo=mid;else hi=mid}
  return lo;
}

function rip(source,R){
  const g=source.clone(),pos=g.attributes.position,uv=g.attributes.uv,p=new T.Vector3();
  const f=[R()*9,R()*9,R()*9,R()*9],curl=(R()-.35)*1.5,crease=R()*.8+.1,fold=(R()-.5)*1.1,bite=.10+.26*R();
  const wave=(x,k)=>.5+.25*sin(x*7+f[k])+.16*sin(x*17+f[k]*3)+.09*sin(x*37+f[k]*5);
  for(let i=0;i<pos.count;i++){
    const u=uv.getX(i),v=uv.getY(i);p.fromBufferAttribute(pos,i);
    const a=(u<.5?1:-1)*max(0,abs(u-.5)-.18)*2*bite*wave(v,u<.5?0:1),b=(v<.5?1:-1)*max(0,abs(v-.5)-.18)*2*bite*wave(u*2,v<.5?2:3);
    p.multiplyScalar(1-abs(a)*.9);p.x*=1-abs(b)*1.4;
    const c=(v-.5)*curl,h=u>crease?(u-crease)*fold:0;
    p.y+=c*c*.55*Math.sign(curl)+h*.7;p.z+=h*.45+.05*sin(u*11+f[1])*cos(v*9+f[2]);
    pos.setXYZ(i,p.x,p.y,p.z);
  }
  g.computeVertexNormals();return g;
}

function truck(ctx){
  const R=ctx.random,root=group(ctx.props);root.name='Fuel tanker';
  const metals=[];
  const paint=(color,roughness,metalness=0,extra={})=>{
    const m=new T.MeshStandardMaterial({color,roughness,metalness,...extra});
    metals.push({m,color:m.color.clone(),roughness});return m;
  };
  const steel=paint(0xb9bec2,.34,.62,{side:T.DoubleSide}),band=paint(0xb3341f,.42,.1,{side:T.DoubleSide});
  const cabin=paint(0xa9301d,.36,.12),dark=paint(0x1b1d20,.7,.2),rubber=paint(0x121214,.92);
  const hub=paint(0x8b8f92,.4,.6),glass=paint(0x1a2832,.12,.3),trim=paint(0x6f7376,.45,.55);
  const lampMat=new T.MeshStandardMaterial({color:0x2a2016,emissive:0xffd9a0,emissiveIntensity:1.4});
  const box=(p,m,x,y,z,w,h,d,rz=0)=>{const o=mesh(p,new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.rotation.z=rz;return o};
  const tube=(p,m,x,y,z,r,l,axis='z',seg=20)=>{
    const g=new T.CylinderGeometry(r,r,l,seg);
    if(axis==='z')g.rotateX(Math.PI/2);else if(axis==='x')g.rotateZ(Math.PI/2);
    const o=mesh(p,g,m);o.position.set(x,y,z);return o;
  };
  const wheel=(p,x,z)=>{
    const w=group(p);w.position.set(x,.46,z);
    tube(w,rubber,0,0,0,.46,.27,'z',28);
    tube(w,hub,0,0,Math.sign(z)*.12,.25,.06,'z',16);
    tube(w,dark,0,0,Math.sign(z)*.15,.085,.05,'z',10);
    return w;
  };

  const frame=group(root);
  for(const z of [-.36,.36])box(frame,dark,-.55,.68,z,5.1,.17,.10);
  for(const x of [-2.9,-1.9,-.9,.1,1.1])box(frame,dark,x,.66,0,.09,.12,.80);
  for(const x of [-2.45,-1.42])for(const z of [-.80,.80])wheel(frame,x,z);
  for(const x of [-2.45,-1.42])tube(frame,dark,x,.46,0,.07,1.5);
  for(const z of [-.82,.82])box(frame,trim,-1.93,1.0,z,2.1,.045,.34);
  for(const z of [-.66,.66])box(frame,trim,.35,.55,z,1.25,.34,.24);
  box(frame,trim,-3.12,.56,0,.09,.13,1.7);

  const cab=group(root);cab.position.set(2.35,0,0);
  const outline=new T.Shape();
  for(const [i,p] of [[-.74,.55],[.80,.55],[.84,1.02],[.80,1.42],[.56,2.20],[.42,2.34],[-.66,2.36],[-.74,2.24]].entries())outline[i?'lineTo':'moveTo'](...p);
  outline.closePath();
  const shell=new T.ExtrudeGeometry(outline,{depth:1.66,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2}).translate(0,0,-.83);
  mesh(cab,shell,cabin);
  const screen=box(cab,glass,.755,1.80,0,.03,.60,1.46);screen.rotation.z=.298;
  for(const z of [-.888,.888]){
    box(cab,glass,.12,1.78,z,.74,.50,.014);
    box(cab,dark,-.28,1.28,z*1.004,.17,.035,.02);
    box(cab,trim,.10,.60,z,.62,.09,.05);
    const mirror=box(cab,dark,.66,1.72,z*1.17,.06,.36,.14);mirror.rotation.y=.2;
    wheel(cab,.18,Math.sign(z)*.80);
    box(cab,lampMat,.895,.86,Math.sign(z)*.63,.03,.14,.26);
  }
  box(cab,dark,.90,1.16,0,.03,.24,1.14);box(cab,trim,.91,.58,0,.10,.24,1.76);
  tube(cab,trim,-.80,1.75,.62,.055,1.9,'y',10);

  const pieces=[],center=V(-.80,1.62,0),ry=.76,rz=.88,start=-3.0,length=4.4,rings=4,sectors=7;
  const add=(geometry,material,normal,kind)=>{
    geometry.computeBoundingBox();
    const rest=geometry.boundingBox.getCenter(new T.Vector3());
    geometry.translate(-rest.x,-rest.y,-rest.z);
    const part=group(root);part.name=kind;part.position.copy(rest);mesh(part,geometry,material);
    pieces.push({part,rest,normal,kind,mesh:part.children[0]});return part;
  };
  const share=Array.from({length:rings},()=>.6+R()),whole=share.reduce((a,b)=>a+b),plan=[];
  for(let i=0,x=start;i<rings;i++){
    const w=length*share[i]/whole,turn=R()*tau;
    for(let j=0;j<sectors;){const n=min(sectors-j,1+Math.floor(R()*R()*3.4));plan.push([x+w/2,w,turn+tau*j/sectors,tau*n/sectors,n]);j+=n}
    x+=w;
  }
  for(const [x,w,a,da,joined] of plan){
    const g=new T.CylinderGeometry(1,1,w,8*joined,6,true,a,da).rotateZ(Math.PI/2);
    g.scale(1,ry,rz).translate(x,center.y,0);
    const pos=g.attributes.position;let ny=0,nz=0;
    for(let k=0;k<pos.count;k++){ny+=pos.getY(k)-center.y;nz+=pos.getZ(k)}
    const plate=add(g,steel,V(0,ny,nz).normalize(),'Tank plate');
    pieces.at(-1).torn=rip(g,R);
    if(joined===1&&abs(nz)>abs(ny)*1.1){
      const s=mesh(plate,new T.BoxGeometry(w*.999,.16,.012),band);
      s.position.set(0,center.y-.02-plate.position.y,Math.sign(nz)*(rz+.006)-plate.position.z);
    }
  }
  for(const side of [-1,1]){
    const g=new T.SphereGeometry(1,28,10,0,tau,0,Math.PI/2).rotateZ(-side*Math.PI/2);
    g.scale(.26,ry,rz).translate(side<0?start:start+length,center.y,0);
    add(g,steel,V(side,0,0),'Tank end');
  }
  for(const x of [-2.1,-1.23,-.37,.5])add(new T.BoxGeometry(.86,.04,.42).translate(x,center.y+ry+.05,0),trim,V(0,1,0),'Walkway');
  for(const x of [-2.1,-.8,.5])add(new T.CylinderGeometry(.17,.19,.12,18).translate(x,center.y+ry+.11,0),dark,V(0,1,0),'Hatch');

  for(const p of pieces){
    const end=p.kind==='Tank end',n=p.normal;
    const away=V(p.rest.x+.8,0,p.rest.z).normalize();
    const speed=end?11+3*R():4.2+R()*6.6;
    p.velocity=end?V(n.x*speed,0,(R()-.5)*3.4):V(n.x+away.x*.55+(R()-.5)*.7,0,n.z*1.15+(R()-.5)*.6).normalize().multiplyScalar(speed);
    p.lift=end?3.2+1.6*R():3.4+max(0,n.y)*6.8+R()*4.4;
    p.drag=end?.55:.62+R()*.5;
    p.floor=p.kind==='Hatch'?.09:end?.30:.10;
    p.land=landing(p.rest.y,p.lift,p.drag,p.floor);
    p.axis=V(R()-.5,R()-.5,R()-.5).normalize();
    p.spin=(2.8+7*R())*(R()<.5?-1:1);
    const yaw=new T.Quaternion().setFromAxisAngle(up,R()*tau);
    p.settle=yaw.multiply(new T.Quaternion().setFromUnitVectors(n,R()<.5?up:V(0,-1,0)));
  }
  for(const p of pieces)p.whole=p.mesh.geometry;
  ctx.dispose=()=>{for(const p of pieces){p.whole.dispose();p.torn?.dispose()}};
  const spin=new T.Quaternion(),black=new T.Color(0x0b0a0a);
  return {pieces,move(d,s){
    const on=d>0,burnt=smooth(.02,.9,d);
    for(const {m,color,roughness} of metals){m.color.copy(color).lerp(black,.96*burnt);m.roughness=roughness+(.93-roughness)*burnt}
    lampMat.emissiveIntensity=on?0:1.4;
    const push=on?1-exp(-2.3*d):0,rock=on?exp(-2.6*d)*sin(7.2*d):0;
    cab.position.set(2.35+1.75*push,.30*max(0,rock),.38*push);
    cab.rotation.set(.05*push+.05*rock,-.34*push,-.045*push-.24*max(0,rock));
    frame.position.y=0;frame.rotation.z=on?.035*rock:0;
    for(const p of pieces){
      p.part.visible=!on||s.debris;
      if(p.torn)p.mesh.geometry=on?p.torn:p.whole;
      for(let i=1;i<p.part.children.length;i++)p.part.children[i].visible=!on;
      if(!on){p.part.position.copy(p.rest);p.part.quaternion.identity();continue}
      const u=min(d,p.land),slide=max(0,d-p.land);
      const run=(1-exp(-p.drag*u))/p.drag+.16*exp(-p.drag*p.land)*(1-exp(-6*slide));
      const hop=.045*abs(p.lift)*exp(-p.drag*p.land)*abs(sin(slide*9))*exp(-4.5*slide);
      p.part.position.set(p.rest.x+p.velocity.x*run,max(p.floor,altitude(u,p.rest.y,p.lift,p.drag))+hop,p.rest.z+p.velocity.z*run);
      p.part.quaternion.setFromAxisAngle(p.axis,p.spin*(1-exp(-.8*u))/.8);
      if(slide>0)p.part.quaternion.slerp(spin.copy(p.settle),smooth(0,.42,slide));
    }
  }};
}

function spill(parent,size){
  const u={...uniforms(),front:{value:0},heat:{value:0}};
  const m=mesh(parent,new T.PlaneGeometry(2,2).rotateX(-Math.PI/2),new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
    vertexShader:'varying vec2 p;void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`
      varying vec2 p;
      uniform float time,energy,front,heat,seed;
      uniform vec3 tint;
      ${glslNoise}
      void main(){
        float edge=length(p)+.52*(fbm(p*1.9+seed*.03+4.)-.5)*1.35+.13*(fbm(p*8.+2.)-.5);
        float wet=1.-smoothstep(front-.05,front,edge);
        if(wet<.002)discard;
        float lead=1.-smoothstep(front*.52,front*.86,edge);
        vec2 q=p*7.+vec2(.4*sin(time*1.7),-time*.8);
        float a=fbm(q+1.6*fbm(q*.6+time*.7));
        float b=fbm(p*21.+vec2(time*1.3,-time*2.1)+a*2.);
        float cells=smoothstep(.40,.74,a+.34*(b-.5));
        vec3 c=vec3(.006,.006,.007);
        c+=energy*heat*lead*(tint*tint*.24+tint*cells*1.5+sqrt(tint)*cells*cells*1.5);
        gl_FragColor=vec4(c,wet*.93);
        ${finish}
      }`
  }));
  m.position.y=.022;m.scale.set(size,1,size*.82);m.renderOrder=-5;
  return (t,s,front,heat)=>{
    m.visible=front>.01;drive(u,t,s);u.front.value=front;u.heat.value=heat;
  };
}

export const tanker={
  duration:11.4,at:2.35,eye:[5.6,2.5,18.4],aim:[.1,4.35,0],color:'#ff5c0a',hit:1.1,
  build(ctx){
    const R=ctx.random,tHit=1.1,tint='#ff5c0a';
    const rig=truck(ctx);
    const mark=scorch(ctx.root,4.7,1.15),pool=spill(ctx.root,4.3);
    const ball=ctx.fire({preset:'Explosion',style:'tank',life:10.2,width:12.2,height:6.1,color:tint,seed:41,sparks:240,light:false,wind:.12,haze:.5});
    ball.position.set(-.7,0,0);
    const flame=(x,z,width,height,seed,smoke=1.7)=>{
      const f=ctx.fire({preset:'Campfire',width,height,seed,sparks:70,light:false,wind:.16,smoke,haze:0,color:tint});
      f.position.set(x,.03,z);return f;
    };
    const leak=flame(-2.35,.45,2.5,2.5,17),vent=flame(-.8,0,.85,2.7,51,.8);
    vent.position.y=2.50;
    const pools=[flame(-.35,.35,4.3,3.6,83),flame(1.7,1.25,2.3,2.1,131),flame(-3.3,-.85,2.5,2.4,207)];
    const flash=glow(ctx.root,V(-.7,1.6,0),7.6,true);
    const light=new T.PointLight();ctx.root.add(light);
    const drops=streaks(ctx.debris,R,520,`
      vec3 flight(float t,out float bright,out float w){
        float a=rand.x*6.283+seed;
        float age=t-.05*rand.y;
        float push=(1.-exp(-1.1*age))/1.1;
        float r=.5+(1.5+8.5*rand.z)*push;
        float h=1.4+(2.5+9.5*rand.w*rand.w+3.*rand.y)*push-4.1*age*age;
        bright=smoothstep(0.,.08,age)*smoothstep(-.05,.12,h)*(1.-smoothstep(.55+rand.y,1.1+1.5*rand.y,age))*(.7+.3*sin(age*41.+rand.x*60.));
        w=.010+.034*rand.y*rand.y*rand.y;
        return vec3(-.7+cos(a)*r+.25*wind*age*age,max(h,.02),sin(a)*r*.9);
      }`);
    return (t,s)=>{
      const d=t-tHit,on=d>=0,dry=1-smooth(.12,.90,s.wet||0);
      rig.move(d,s);
      mark(on?d+.1:0,{...s,power:s.power*.12});
      const seep=.34*smooth(-1.1,0,d),front=on?.34+.62*(1-exp(-1.5*d)):seep;
      pool(t,s,front,dry*(on?1-.80*smooth(6.5,10.2,d):.8*smooth(-.9,-.3,d)));
      ball.settings.shockwave=s.shockwave!==false;
      ball.seek(max(0,d));ball.visible=on&&d<10.2;
      const grow=on?1:.34+.66*smooth(-1.1,-.1,d);
      leak.scale.setScalar(max(.001,grow*dry*(1-.75*smooth(7.4,10.3,d))));leak.visible=dry>.02;leak.seek(t*1.08);
      const roar=on?0:smooth(-.86,-.12,d)*dry;
      vent.scale.set(max(.001,roar*.8),max(.001,roar*(.9+.12*sin(31*t))),max(.001,roar*.8));vent.visible=roar>.02;vent.seek(t*2.1);
      for(let i=0;i<pools.length;i++){
        const f=pools[i],k=on?smooth(.12+.16*i,1.15+.2*i,d)*dry*(1-.78*smooth(7.1,10.3,d)):0;
        f.visible=k>.02;f.scale.setScalar(max(.001,k));f.seek(t+i*.71);
      }
      const burst=on?exp(-11*d):0,burn=on?exp(-.52*d)*(1-smooth(3.1,5.6,d)):0;
      const fire=(on?smooth(0,.9,d)*(1-.8*smooth(7.1,10.3,d)):.55*grow)*dry;
      const flicker=.94+.05*sin(23*t)+.04*sin(37*t+1);
      flash(s,burst*9+burn*.10);
      firelight(light.color,fuel.set(s.color));
      light.position.set(on?-.7:-2.3,on?1.5+2.6*(1-exp(-.5*d)):.9,on?.6:1.1);
      light.intensity=(burst*420+burn*330+fire*52)*flicker*s.power;light.visible=!!s.light;
      drops(d,s,on&&d<3?dry:0);
      ctx.shake=on?exp(-2.1*d):.03*roar;ctx.warp=on?.55*exp(-5*d):0;ctx.impact.set(0,0,0);
    };
  }
};
