import {vehicleRig} from './vehicleRig.js';
import * as T from 'three';
import {finish,lit,body} from './cosmicMetal.js';
import {medium} from './earthVolumes.js';
import {pyre} from './pyre.js';
import {group,lamp,shine,pi,tau,smooth,fall,streaks,hotTrail} from './cosmicKernel.js';

function lacquer(damage) {
  const m=finish(0x397087,.24,.31);
  m.onBeforeCompile=shader=>{
    shader.uniforms.cinderBurn=damage;
    shader.vertexShader='varying vec3 carPosition;uniform float cinderBurn;\n'+shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      carPosition=position;
      float swell=smoothstep(.5,2.6,cinderBurn);
      float ripple=sin(position.x*9.+position.z*4.)*.5+sin(position.x*21.-position.z*13.+position.y*9.)*.3;
      transformed.y+=swell*(.13*exp(-2.2*dot(position.xz+vec2(.3,0.),position.xz+vec2(.3,0.)))*smoothstep(1.2,1.5,position.y)+.016*ripple*smoothstep(.8,1.1,position.y));
      transformed.z+=swell*sign(position.z)*smoothstep(.6,.9,abs(position.z))*(.055*exp(-1.4*(position.x+.5)*(position.x+.5))+.019*ripple);`);
    shader.fragmentShader=`
      varying vec3 carPosition;
      uniform float cinderBurn;
      float carhash(vec2 p){
        vec3 p3=fract(p.xyx*.1031);
        p3+=dot(p3,p3.yzx+33.33);
        return fract((p3.x+p3.y)*p3.z);
      }
      float grit(vec2 p){
        vec2 i=floor(p),v=fract(p);v=v*v*(3.-2.*v);
        return mix(mix(carhash(i),carhash(i+vec2(1,0)),v.x),mix(carhash(i+vec2(0,1)),carhash(i+1.),v.x),v.y);
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 car=carPosition;
      vec2 uvCar=car.xy+car.z*vec2(.31,.57);
      float patina=grit(uvCar*4.71)+.41*grit(uvCar*15.)+.216*grit(uvCar*51.)+.142*grit(uvCar*134.);
      float front=length((car-vec3(1.23,.86,-.18))*vec3(.83,1.51,.81))-.46*patina-cinderBurn;
      float burn=1.-smoothstep(-.03,.61,front);
      float flank=smoothstep(.72,.86,abs(car.z));
      float pinstripe=(1.-smoothstep(.001,.006,abs(car.y-.599)))*flank;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.41,.036),pinstripe);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.017,.019,.021)*(.1+1.44*patina),burn);
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 refl=reflect(-normalize(vViewPosition),normal);
      float band=exp2(-abs(refl.y-.22)*5.)+.66*exp2(-abs(refl.y-.27)*67.);
      totalEmissiveRadiance+=vec3(.19,.24,.34)*band*(.39+.61*abs(refl.x))*(1.-burn);
      totalEmissiveRadiance+=vec3(1.,.123,.013)*exp2(-abs(front)*39.)*smoothstep(.59,.97,patina)*smoothstep(.0,.41,cinderBurn);
    `);
  };
  m.customProgramCacheKey=()=>'cinder-vehicle-lacquer';
  return m;
}

function coupe(ctx){
  const car=group(ctx.props);
  const damage={value:-1};
  const paint=lacquer(damage);
  const tyre=finish(0x101116,.12,.89),rubber=finish(0x101417,.14,.57);
  const carbon=finish(0x151a22,.4,.39),black=finish(0x070709,.02,.8);
  const chrome=finish(0xa5a9a9,.69,.23),wheel=finish(0x5e6367,.47,.26);
  const metal=finish(0x313439,.43,.44),red=finish(0xbf2b14);
  const glass=finish(0x112334,.43,.19);
  glass.emissive.setRGB(.006,.017,.034);
  const amber=lit(0xff8b2e,2.46),headlamp=lit(0xffebcb,2.81),brake=lit(0xfd2103,2.1);
  const rig=vehicleRig(car,ctx.random),part=rig.part;
  let m;
  const half=x=>.952-.094*smooth(1.58,2.34,Math.abs(x))+.045*Math.exp(-((Math.abs(x)-1.423)**2)*7.);
  const height=x=>.979-.104*smooth(1.51,2.33,Math.abs(x))-.024*x;
  const lower=x=>{
    const d=Math.abs(Math.abs(x)-1.426);
    return d<.454?.389+Math.sqrt(.454**2-d*d):.243;
  };
  for(const k of [-1,1]){
    const rows=[];
    for(let i=0;i<=200;i++){
      const x=-2.262+4.524*i/200,w=half(x),h=height(x),low=lower(x);
      rows.push([[x,low,k*(w-.056)],[x,low+.033,k*w],[x,.69*h+.31*low,k*(w-.013)],[x,h-.051,k*w],[x,h,k*(w-.05)],[x,h+.008,k*.761]]);
    }
    for(const [start,end,id] of [[0,31,'Quarter'],[31,66,'Arch'],[66,136,'Door'],[136,169,'Arch'],[169,200,'Wing']]){
      m=part(id);m.surface(paint,rows.slice(start,end+1));
      if(id==='Door'){
        m.box(metal,.014,.593,.866*k,1.46,.625,.052,.014);
        m.box(chrome,-.541,.868,k*.972,.213,.042,.036,.011);
        m.box(black,-.544,.849,k*.963,.207,.055,.034,.011);
      }
    }
    m=part('Sill');
    m.path(chrome,.008,rows.filter((_,i)=>i%10===0).map(row=>row[3]),24);
    m.box(rubber,0,.256,.937*k,1.939,.081,.063,.018);
    m.box(metal,0,.202,.935*k,1.994,.051,.085,.014);
    for(const dx of [-.768,.811])m.path(rubber,.006,[[dx,.302,k*.954],[dx,.578,k*.947],[dx,.903,k*.973]],8);
    for(const front of [-1,1]){
      const x=front*1.426;
      const points=[];
      for(let j=0;j<17;j++){
        const a=pi*j/16,px=x+.463*Math.cos(a);
        points.push([px,.394+.463*Math.sin(a),k*(half(px)+.007)]);
      }
      m=part('Wheel arch');
      m.path(carbon,.022,points,36);
      m.path(chrome,.008,points.map(([u,v,w])=>[u,v+.021,w]),36);
      m=part('Wheel');
      m.tube(rubber,x,.388,k*.844,.389,.389,.31,48,pi/2);
      const tyreShape=new T.TorusGeometry(.286,.103,14,48);
      m.add(tyreShape,tyre,x,.388,k*.916);
      m.add(new T.TorusGeometry(.274,.018,10,42),chrome,x,.388,k*1.012);
      m.tube(carbon,x,.388,k*.995,.26,.26,.051,36,pi/2);
      m.tube(wheel,x,.388,k*1.024,.217,.217,.013,36,pi/2);
      m.tube(metal,x,.388,k*1.041,.119,.119,.044,24,pi/2);
      m.tube(chrome,x,.388,k*1.071,.075,.075,.022,24,pi/2);
      m.box(red,x-.153,.453,k*1.034,.057,.103,.024,.006);
      for(let j=0;j<10;j++){
        const a=tau*j/10;
        m.box(j%2?metal:wheel,x+.172*Math.cos(a),.388+.172*Math.sin(a),k*1.043,.192,.039,.021,.003,0,0,a+.078);
        if(j%2===0)m.tube(chrome,x+.097*Math.cos(a),.388+.097*Math.sin(a),k*1.076,.013,.013,.015,6,pi/2);
      }
      for(let j=0;j<30;j++){
        const a=tau*j/30;
        m.box(tyre,x+.389*Math.cos(a),.388+.389*Math.sin(a),k*.887,.013,.033,.184,0,0,0,a);
      }
    }
    m=part('Mirror');
    m.link(carbon,.032,[.59,1.01,.856*k],[.55,1.082,1.024*k]);
    m.box(paint,.548,1.104,1.057*k,.117,.114,.207,.034);
    m.box(chrome,.486,1.111,1.067*k,.009,.074,.169,.004);
    for(let j=0;j<4;j++)m.box(carbon,-1.12+j*.061,.996,k*.826,.036,.116,.033,0,.55*k,0,-.39);
  }
  for(let k=-1;k<=1;k++){
    m=part('Frame');
    m.box(black,1.476*k,.419,0,1.476,.262,1.341,.049);
    for(const z of [-.51,.51])m.box(metal,1.476*k,.268,z,1.47,.12,.16,.026);
  }
  m=part('Engine');
  m.box(metal,1.33,.692,0,1.38,.289,.68,.046);
  for(const k of [-1,1]){
    m.box(carbon,1.31,.686,k*.408,1.13,.31,.182,.037,k*.243);
    m.box(metal,1.36,.778,k*.482,1.01,.081,.181,.026,k*.243);
    for(let j=0;j<5;j++){
      const x=.909+j*.211;
      m.tube(chrome,x,.806,k*.504,.036,.032,.084,6);
      m.path(j%2?metal:chrome,.038,[[x,.741,k*.41],[x,.699,k*.62],[x-.031,.576,k*.648],[x-.18,.522,k*.56],[.61,.513,k*.51]],13);
    }
    m.link(carbon,.039,[1.983,.547,k*.358],[2.113,.678,k*.51]);
    for(let j=0;j<6;j++)m.box(metal,.87+.154*j,.525,k*.146,.077,.092,.35,.008);
  }
  m.tube(black,2.02,.681,0,.159,.159,.071,32,0,pi/2);
  m.tube(chrome,2.061,.681,0,.087,.087,.031,13,0,pi/2);
  for(let i=0;i<9;i++)m.box(i%2?chrome:metal,1.164+.064*i,.873,0,.041,.128,.752,.018);
  m=part('Dashboard');
  m.box(black,.317,.875,0,1.198,.216,1.604,.016);
  m=part('Trunk');
  m.box(paint,-1.522,.904,0,1.384,.166,1.648,.036);
  m=part('Grille');
  m.box(paint,2.197,.543,0,.223,.556,1.763,.085);
  m.box(carbon,2.322,.623,0,.043,.287,1.631,.019);
  m.box(black,2.337,.623,0,.034,.247,.823,.012);
  for(let j=0;j<12;j++)m.box(metal,2.359,.619,-.381+.068*j,.021,.191,.015);
  for(const k of [-1,1]){
    m=part('Lights');
    for(const z of [.49,.692]){
      m.tube(metal,2.366,.639,k*z,.093,.093,.053,27,0,pi/2);
      m.tube(headlamp,2.395,.639,k*z,.076,.076,.015,27,0,pi/2);
      m.tube(chrome,2.406,.639,k*z,.052,.052,.009,27,0,pi/2);
    }
    m.box(amber,2.304,.491,k*.783,.047,.034,.126,.009);
    m.box(black,2.305,.339,k*.493,.041,.074,.352,.007);
    m=part('Tail light');
    m.box(brake,-2.276,.742,k*.561,.033,.104,.495,.016);
    m.tube(metal,-2.307,.263,k*.471,.071,.071,.138,18,0,pi/2);
  }
  m=part('Splitter');
  m.box(carbon,2.245,.203,0,.291,.079,1.833,.021);
  m.box(chrome,2.348,.452,0,.043,.027,1.782,.007);
  m=part('Bumper');
  m.box(paint,-2.191,.553,0,.158,.541,1.725,.048);
  m.box(rubber,-2.19,.276,0,.213,.13,1.784,.02);
  m.box(carbon,-2.079,1.042,.0,.247,.047,1.786,.009);
  m=part('Roof');
  m.box(paint,-.296,1.474,0,1.098,.077,1.478,.038);
  m.box(carbon,-.217,1.515,.0,.737,.016,1.059,.008);
  const canopy=group(car);
  const windows=vehicleRig(canopy,ctx.random);
  for(const k of [-1,1]){
    m=part('Pillars');
    m.link(paint,.051,[.188,1.467,k*.708],[.871,.947,k*.828]);
    m.link(paint,.094,[-.793,1.414,k*.664],[-1.375,.98,k*.798]);
    m.link(rubber,.029,[-.601,1.464,k*.703],[-.655,.952,k*.865]);
    m.link(chrome,.012,[.879,.958,k*.844],[-1.34,.997,k*.865]);
    windows.pane(glass,[[[-1.29,1.0,.847*k],[.81,.978,.833*k]],[[-.775,1.43,.711*k],[.191,1.438,.701*k]]]);
    m.surface(paint,[[[-1.54,1.01,.841*k],[-1.26,.991,.843*k]],[[-.831,1.481,.71*k],[-.761,1.472,.71*k]]]);
    m=part('Seat');
    m.box(rubber,-.383,1.11,.391*k,.19,.531,.387,.079,0,0,.18);
    m.box(carbon,-.394,1.371,.391*k,.162,.151,.289,.044);
  }
  windows.pane(glass,[[[.191,1.458,-.704],[.221,1.461,0],[.191,1.458,.704]],[[.877,.953,-.816],[.943,.98,0],[.877,.953,.816]]]);
  windows.pane(glass,[[[-.791,1.44,-.71],[-.791,1.44,.71]],[[-1.39,.98,-.81],[-1.39,.98,.81]]]);
  const scatter=rig.bake(),shatter=windows.bake();
  const panel=group(ctx.props);
  const skin=body(panel);
  const hoodBurn={value:-1};
  const panelPaint=lacquer(hoodBurn);
  const rows=[];
  for(let j=0;j<=28;j++){
    const x=-.691+1.383*j/28;
    const w=.784-.051*smooth(.45,.7,x)-.037*smooth(.5,.7,-x);
    const h=.025-.016*x*x;
    rows.push([[x,-.019,-w],[x,.009,-w+.021],[x,h,-.53],[x,h+.017,-.46],
      [x,h+.017,.46],[x,h,.53],[x,.009,w-.021],[x,-.019,w]]);
  }
  skin.surface(panelPaint,rows);
  skin.surface(metal,rows.map(r=>r.map(([x,y,z])=>[x,y-.026,z])));
  for(const k of [-1,1]){
    skin.box(metal,0,-.032,.59*k,1.253,.03,.079,.015);
    skin.link(carbon,.034,[-.63,-.057,k*.58],[.591,-.057,-k*.58]);
    skin.path(chrome,.011,rows.map(r=>r[k===1?3:4]),26);
    skin.box(metal,.51,-.035,.39*k,.239,.04,.083,.02);
    skin.box(metal,-.49,-.035,.39*k,.251,.04,.078,.02);
    skin.box(carbon,-.585,.049,.531*k,.079,.012,.106,.005);
    skin.tube(chrome,.587,.036,.618*k,.029,.029,.017,16);
  }
  skin.box(carbon,-.133,.046,0,.521,.047,.641,.019);
  for(let i=0;i<7;i++)skin.box(metal,-.32+i*.061,.077,0,.026,.018,.584,.003,0,0,-.32);
  skin.end();
  const folded=panel.children.map(part=>{
    const p=part.geometry.getAttribute('position');
    p.setUsage(T.DynamicDrawUsage);
    return {p,src:p.array.slice()};
  });
  let fold=-1;
  function buckle(amount){
    if(amount===fold)return;
    fold=amount;
    for(const {p,src} of folded){
      const v=p.array;
      for(let i=0;i<src.length;i+=3){
        const x=src[i],z=src[i+2];
        const a=Math.max(.0,x-.197+.29*z);
        const b=Math.max(.0,-x-.306-.35*z);
        const c=Math.max(.0,Math.abs(z)-.46+.17*x);
        v[i]=x+fold*(-.42*a+.23*b);
        v[i+1]=src[i+1]+fold*(-.72*a-.46*b-.26*c+.022*Math.cos(29.*z));
        v[i+2]=z-fold*(.15*a-.082*b+.17*c*Math.sign(z));
      }
      p.needsUpdate=true;
    }
  }
  const animation=(t,s)=>{
    const age=Math.max(.0,t);
    scatter(t,s.debris);shatter(t,s.debris);
    damage.value=-1.22+5.34*smooth(-.02,1.41,t);
    brake.color.set(0xfd2103).multiplyScalar(2.1*fall(.16,.51,t));
    headlamp.color.set(0xffebcb).multiplyScalar(2.81*fall(.0,.134,t));
    amber.color.set(0xff8b2e).multiplyScalar(2.46*fall(.32,.84,t));
    const u=Math.min(1.31,age);
    hoodBurn.value=-1.2+3.71*smooth(.0,.48,t);
    buckle(smooth(.0,.27,age));
    panel.position.set(1.537+2.99*u,Math.max(.086,.92+4.61*u-4.57*u*u),-.82*u);
    panel.rotation.set(-3.46*u,1.19*u,-.095+6.25*u);
    if(t>1.17){
      const k=smooth(1.17,1.31,t);
      panel.rotation.x=T.MathUtils.lerp(panel.rotation.x,-pi,k);
      panel.rotation.z=T.MathUtils.lerp(panel.rotation.z,tau,k);
      panel.position.y=.087+(Math.max(.0,1.15*t-.094)*Math.abs(Math.sin((age-1.17)*14.))*.14*Math.exp(-4.*(age-1.17)));
    }
    panel.visible=t<0||s.debris;
  };
  return animation;
}

function pieces(ctx) {
  const g=new T.IcosahedronGeometry(1,0),m=finish(0x323e45,.47,.39);
  const total=258;
  const fragments=new T.InstancedMesh(g,m,total);
  fragments.frustumCulled=false;
  ctx.debris.add(fragments);
  const tmp=new T.Object3D(),R=ctx.random;
  const bag=Array.from({length:total},()=>{
    const a=tau*R(),speed=2.13+R()*9.63,size=.019+.181*R()**4;
    return {a,speed,size,lift:1.26+R()*6.89,wait:.38*R()**2,k:R()};
  });
  return t=>{
    fragments.visible=t>0;
    if(t<=0)return;
    for(let i=0;i<total;i++){
      const {a,speed,size,lift,wait,k}=bag[i];
      const u=Math.max(0,t-wait);
      const fly=speed*(1.-Math.exp(-u*1.54));
      const contact=(lift+Math.sqrt(lift**2+19.6))/9.8;
      const air=u<contact?1.+u*lift-4.9*u*u:.44*lift*Math.abs(Math.sin((u-contact)*7.4))*Math.exp(-4.11*(u-contact));
      tmp.position.set(.695+Math.sin(a)*fly,.031+air,Math.cos(a)*fly);
      const rot=Math.min(contact+.66,u);
      tmp.rotation.set(rot*7.*k,rot*5.8,rot*8.7);
      tmp.scale.set(size,size*.24,size*(.19+.61*k)).multiplyScalar(smooth(.0,.017,u));
      tmp.updateMatrix();
      fragments.setMatrixAt(i,tmp.matrix);
    }
    fragments.instanceMatrix.needsUpdate=true;
  };
}

export function vehicle(ctx) {
  const animate=coupe(ctx),eject=pieces(ctx);
  const tint='#ff640c';
  const flare=lamp(ctx.root,tint,1.24,.86,1.14);
  const flash=ctx.fire({preset:'Explosion',width:4.33,height:3.62,sparks:277,seed:213,light:false,shockwave:false,color:tint,life:4.6,smoke:.85,dust:0});
  const burst=ctx.fire({preset:'Explosion',width:5.39,height:4.57,seed:73,sparks:258,light:false,shockwave:false,color:tint,life:5.8,dust:0});
  const bonnet=ctx.fire({preset:'Campfire',width:2.75,height:3.21,seed:67,sparks:91,light:false,color:tint,wind:.139,smoke:1.84});
  const wide=5.2,tall=4.7;
  const blaze=medium(ctx,pyre,{width:wide,height:tall,color:tint,smoke:1,seed:29,name:'Vehicle fire'},true);
  blaze.uniforms.spread={value:0};blaze.uniforms.climb={value:0};
  blaze.uniforms.bed={value:new T.Vector4()};blaze.uniforms.metres={value:new T.Vector2(wide*.5,tall)};
  for(const f of [burst,blaze,bonnet])f.configure({haze:0});
  flash.configure({haze:.31});
  flash.shadow.position.y=.014-.67;burst.shadow.position.y=.014-.36;
  const embers=[[1.9,1.35],[-2.1,1.45]].map(([x,z],i)=>{
    const f=ctx.fire({preset:'Campfire',width:1.25-i*.2,height:.62-i*.1,seed:113+31*i,sparks:55,light:false,wind:.23,smoke:.4,haze:0,color:tint});
    f.position.set(x,.036,z);
    return f;
  });
  const trails=streaks(ctx,ctx.debris,1970,`
    float age=max(.0,clock-ran.z*.44);
    float a=tau*ran.x;
    float speed=(1.7+6.7*ran.w)*(1.-exp(-age*2.11));
    vec3 ray=vec3(sin(a),0.,cos(a));
    head=vec3(1.1-2.1*ran.z,1.08+(ran.y*9.21-1.87)*age-4.14*age*age,.0)+speed*ray;
    tail=head-(ray+vec3(.0,.74*ran.y-1.7*age,.0))*(.076+.331*ran.w*ran.w);
    width=.004+.009*ran.y;
    alpha=smoothstep(.0,.1,age)*fall(.39,1.37,age)*smoothstep(.0,.12,head.y);
  `,hotTrail);
  return (t,s)=>{
    const d=t-.96;
    animate(d,s);eject(d);trails(d,s);
    const rise=smooth(-.96,-.29,d);
    const heat=Math.max(0,1-(s.wet??0));
    const scale=(.11+.157*rise+.74*smooth(-.1,.37,d))*heat;
    bonnet.position.set(1.328,.871-.82*smooth(0,.31,d),.14);
    bonnet.scale.set(Math.max(.01,scale),Math.max(.01,scale),Math.max(.01,scale));
    bonnet.visible=scale>.02&&d<.75;
    bonnet.seek(t*1.14);
    flash.position.set(1.09,.67,-.21);
    flash.seek(Math.max(.0,d));
    flash.visible=d>=.0&&d<4.6;
    burst.position.set(-.717,.36,-.36);
    burst.seek(Math.max(.0,d-.39));
    burst.visible=d>=.39&&d<6.19;
    const take=smooth(.30,1.5,d)*heat,wane=1-.35*smooth(3.6,7,d);
    blaze.visible=take>.01;blaze.seek(t);
    blaze.position.set(.12,.10,-.30*smooth(0,1.2,d));
    blaze.uniforms.progress.value=take;
    blaze.uniforms.climb.value=.8+7.2*(1-Math.exp(-.62*Math.max(0,d-.3)));
    blaze.uniforms.bed.value.set(1.25-1.45*smooth(.3,1.6,d),.35+1.25*smooth(.3,1.8,d),.58+.24*take,(1.25+1.05*take)*wane);
    for(let i=0;i<embers.length;i++){
      const f=embers[i],a=d-.67-i*.12;
      f.visible=a>0&&heat>.02&&s.debris;
      f.scale.setScalar(Math.max(.001,smooth(.0,.41,a)*heat));
      f.seek(t+i*.68);
    }
    const pulse=(d>=0?Math.exp(-2.93*d):0)+(d>=.39?1.32*Math.exp(-3.48*(d-.39)):0);
    flare.position.x=1.22-1.76*smooth(.12,.63,d)+.48*smooth(.83,1.51,d);
    shine(flare,s,(.161+26.84*scale+104.*pulse)*(.94+.073*Math.sin(31.*t)));
    ctx.shake=Math.min(1,pulse*.68);
    ctx.warp=pulse*.35;
  };
}
