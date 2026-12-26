import * as T from 'three';
import {body} from './cosmicMetal.js';

export function vehicleRig(parent,random){
  const parts=[];
  const up=new T.Vector3(0,1,0);
  let builder,piece,counts={};
  const loose=type=>{
    const n=counts[type]=(counts[type]??0)+1;
    return type==='Glass'||type==='Trunk'||type==='Mirror'||type==='Lights'||type==='Splitter'||type==='Tail light'&&n===1||type==='Door'&&n===1||type==='Bumper'||type==='Wheel'&&n===1;
  };
  const clamp=T.MathUtils.clamp;
  function finish(){
    if(!piece)return;
    builder.end();
    const box=new T.Box3().setFromObject(piece);
    if(box.isEmpty()) {parent.remove(piece);return}
    const rest=box.getCenter(new T.Vector3());
    const size=box.getSize(new T.Vector3());
    const type=piece.name;
    const window=type==='Glass',wheel=type==='Wheel',heavy=type==='Frame';
    const roof=type==='Roof',door=type==='Door',r=random;
    const phase=rest.x<-.54?.39:0,free=loose(type);
    const delay=phase+.012+r()*(window?.074:.108);
    const a=Math.atan2(rest.z,rest.x-(phase?-.55:.58))+(r()-.5)*.92;
    const lateral=heavy?1.62+r()*2.37:wheel?4.1+r()*1.6:window?4+r()*9:door?5.4:3.85+r()*5;
    const velocity=new T.Vector3(Math.cos(a),0,Math.sin(a)).multiplyScalar(lateral);
    const lift=heavy?1.7+2*r():roof?9.75:wheel?4.8+r()*3.1:window?1.45+r()*9.11:3.1+r()*5.9;
    const spin=(window?20:wheel?14:7)*(r()+.56)*(r()<.5?1:-1);
    const axis=new T.Vector3(2*r()-1,2*r()-1,2*r()-1).normalize();
    if(wheel)axis.set(.12,2*r()-.8,1).normalize();
    const land=(lift+Math.sqrt(lift*lift+19.62*Math.max(.02,rest.y)))/9.81;
    const min=Math.min(size.x,size.y,size.z);
    const thin=size.x===min?new T.Vector3(1,0,0):size.z===min?new T.Vector3(0,0,1):up;
    const settle=new T.Quaternion().setFromAxisAngle(up,r()*6.28)
      .multiply(new T.Quaternion().setFromUnitVectors(thin,up));
    for(const mesh of piece.children)mesh.position.copy(rest).negate();
    piece.position.copy(rest);
    parts.push({free,piece,rest,size,velocity,lift,delay,spin,axis,land,settle,
      drag:heavy?1.72:window?1.09:wheel?.75:1.22,bounce:wheel?.41:window?.14:.24});
  }
  function part(type){
    finish();
    piece=new T.Group();piece.name=type;parent.add(piece);
    builder=body(piece);return builder;
  }
  function pane(material,rows){
    const vec=p=>new T.Vector3(...p);
    for(let k=0;k<rows[0].length-1;k++){
      const nx=rows[0].length===2?5:3,ny=2;
      const points=Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>{
        const u=(i+(i&&i<nx?.67*(random()-.5):0))/nx;
        const v=(j+(j&&j<ny?.72*(random()-.5):0))/ny;
        const row=q=>vec(q[k]).lerp(vec(q[k+1]),u);
        return row(rows[0]).lerp(row(rows[1]),v).toArray();
      }));
      for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)
        part('Glass').surface(material,[points[j].slice(i,i+2),points[j+1].slice(i,i+2)]);
    }
  }
  const matrix=new T.Matrix4();
  function bake(){
    finish();
    const kick=(t,v)=>{
      if(t<=0)return 0;
      const air=2*v/9.81;
      if(t<air)return v*t-4.905*t*t;
      return .16*v*Math.abs(Math.sin((t-air)*13))*Math.exp(-6.5*(t-air));
    };
    const turn=new T.Quaternion(),tilt=new T.Euler();
    return (age,enabled)=>{
      const nose=kick(age-.01,1.75)+.35*kick(age-.42,1.5),tail=kick(age-.40,3.05);
      const sag=.075*T.MathUtils.smoothstep(age,.5,4.5),shove=age>0?.34*(1-Math.exp(-2.2*age)):0;
      const pitch=Math.atan2(nose-tail,2.85),roll=age>0?.055*Math.sin(9*age)*Math.exp(-2.4*age)+.018*T.MathUtils.smoothstep(age,.4,1.2):0;
      turn.setFromEuler(tilt.set(roll,.05*shove,pitch));
      for(const p of parts){
        if(!p.free){
          p.piece.visible=true;
          if(age<=0){p.piece.position.copy(p.rest);p.piece.quaternion.identity();continue}
          p.piece.position.copy(p.rest).applyQuaternion(turn);
          p.piece.position.x+=.3*shove;p.piece.position.z-=shove;
          p.piece.position.y=Math.max(.05,p.piece.position.y+(nose+tail)*.5-sag);
          p.piece.quaternion.copy(turn);
          continue;
        }
        const {piece,rest,velocity,lift,delay,spin,axis,land,settle,drag,bounce,size}=p;
        const t=age-delay;
        piece.visible=t<=0||enabled;
        if(t<=0){piece.position.copy(rest);piece.quaternion.identity();continue}
        const after=Math.max(0,t-land),hop=2*bounce*lift/9.81;
        const roll=Math.min(t,land+hop+.38);
        piece.quaternion.setFromAxisAngle(axis,spin*roll);
        piece.quaternion.slerp(settle,T.MathUtils.smoothstep(after,0,hop+.36));
        const e=matrix.makeRotationFromQuaternion(piece.quaternion).elements;
        const floor=(Math.abs(e[1])*size.x+Math.abs(e[5])*size.y+Math.abs(e[9])*size.z)*.5;
        const rebound=after<hop?4.905*after*(hop-after):
          .06*lift*bounce*Math.abs(Math.sin((after-hop)*16))*Math.exp(-7*(after-hop));
        piece.position.copy(rest).addScaledVector(velocity,(1-Math.exp(-drag*roll))/drag);
        piece.position.y=.003+Math.max(floor,rest.y+t*(lift-4.905*t))+rebound;
      }
    };
  }
  return {part,pane,bake};
}
