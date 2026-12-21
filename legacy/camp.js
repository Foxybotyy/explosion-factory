import * as T from 'three';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
const tau=Math.PI*2;
const {sin,cos,abs,pow}=Math;

// Irregular rounded stones cut from a noisy superellipsoid.
export function rock(random,detail=2,shape=.81) {
  const source=new T.IcosahedronGeometry(1,detail);
  source.deleteAttribute('uv');source.deleteAttribute('normal');
  const geo=mergeVertices(source);
  source.dispose();
  const pos=geo.attributes.position;
  const a=random()*10,b=random()*11;
  const point=x=>Math.sign(x)*pow(abs(x),shape);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const f=.975+.11*sin(4*x+2*z+a)*cos(4*y+b)+.067*sin(9*z+b*y)*cos(7*x)+random()*.045;
    pos.setXYZ(i,point(x)*f+.1*y,point(y)*f,point(z)*f-.08*x);
  }
  geo.computeVertexNormals();
  return geo;
}

function splitLog(radius,len,s) {
  const g=new T.CylinderGeometry(radius*.91,radius,len,60,48);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
    if(Math.hypot(x,z)<.00001)continue;
    const a=Math.atan2(z,x);
    const f=1+.047*sin(7*a+s+y)+.039*cos(3*a+y*1.8+s)+.025*sin(17*a+3*y+s)+.023*sin(25*a-3*y);
    const offset=.016*sin(6*a+s)+.009*cos(19*a+s)+.012*sin(11*a);
    p.setXYZ(i,x*f,y+offset,z*f+.026*sin(y*2.7+s));
  }
  g.computeVertexNormals();
  return g;
}

export function campfire(kit,fx){
  const {mesh,material,batch,random:R,uniforms:u}=kit;
  fx.position.y=.125;
  u.ambient.value.setRGB(.058,.084,.123);
  u.keyColor.value.setRGB(.15,.23,.37);
  u.keyDir.value.set(.73,.46,-.44).normalize();
  const groundMat=material(`
    vec2 uv=W.xz*.58;
    vec3 tex=surfaceMap(uv,vec2(1.,1.));
    tex*=.50+.68*surfaceMap(uv*1.82+.35,vec2(1.,1.));
    N=bump(N,tex.g*.034);
    float d=length(W.xz);
    float ash=smoothstep(.57,1.04,d+.23*tex.r);
    float ao=.58+.42*ash;
    float shadow=.61+.39*smoothstep(1.12,1.85,d);
    vec3 albedo=mix(tex.rrr*vec3(.08,.057,.052),pow(tex,vec3(2.1)),ash);
    vec3 c=lightSurface(albedo,N,.28,.0,ao*shadow);
    vec3 shore=environment(-V,.27);
    c=mix(c,shore,smoothstep(2.9,5.4,d+tex.r*.44));
    gl_FragColor=vec4(c,1.);
  `);
  const ground=new T.CircleGeometry(8,120);
  ground.rotateX(-Math.PI/2);
  mesh(ground,groundMat);
  const granite=material(`
    vec3 weights=abs(N);
    weights=weights*weights;
    vec3 tex=surfaceMap(W.zy*1.84,vec2(0.))*weights.x+
             surfaceMap(W.xz*1.84,vec2(0.))*weights.y+
             surfaceMap(W.xy*1.84,vec2(0.))*weights.z;
    N=bump(N,.014*tex.r);
    float fireSide=1.-smoothstep(.59,1.16,length(W.xz));
    vec3 c=pow(tex,vec3(2.1))*(.56+.65*noise(W.xz*8.));
    float ao=.20+.8*smoothstep(-.012,.23,W.y);
    vec3 lit=lightSurface(c,N,.46,.09,ao);
    lit+=flameColor*glow*fireSide*tex.r*.085;
    gl_FragColor=vec4(lit,1.);
  `);
  const stones=[];
  for(let i=0;i<16;i++){
    const a=tau*(i+.12*R())/16;
    const rad=1.002+R()*.142;
    const size=.167+.094*R();
    const b=rock(R,4,.72+.19*R());
    b.scale(size*.98,size*(.49+.53*R()),size*(.72+.28*R()));
    b.rotateZ((R()-.5)*.49);b.rotateY(a);
    b.translate(sin(a)*rad,.029+R()*.052,cos(a)*rad);
    stones.push(b);
  }
  for(let i=0;i<580;i++){
    const a=R()*tau,rad=1.06+R()**1.3*1.91;
    const s=.012+R()**5*.091;
    const b=rock(R,0);
    b.scale(s,s*(.28+.51*R()),s*(.66+.7*R()));
    b.rotateY(a);b.translate(sin(a)*rad,0,cos(a)*rad);
    stones.push(b);
  }
  batch(stones,granite);
  const bark=material(`
    vec3 tex=surfaceMap(UV*vec2(1.,1.25),vec2(0.,1.));
    float h=tex.r*.68+tex.b*.32;
    float d=length(W.xz);
    float heat=(1.-smoothstep(.22,.86,d+.23*W.y))*(.45+.92*noise(UV*vec2(8.,14.)+W.y));
    float crack=(1.-smoothstep(.036,.172,h));
    float coal=crack*heat;
    float flash=.89+.12*sin(6.*time+W.y*16.+W.z*8.);
    vec3 fire=flameColor*glow*flash*(coal*coal*2.31+.048*heat);
    vec3 albedo=pow(tex,vec3(2.06)) * vec3(.92,.64,.51);
    N=bump(N,h*.028);
    float ao=.38+.62*smoothstep(.012,.30,W.y);
    vec3 c=lightSurface(albedo,N,.40,.07,ao);
    c+=vec3(.42,.043,.001)*heat*h*glow*.52;
    gl_FragColor=vec4(c+fire,1.);
  `);
  const endgrain=material(`
    vec2 uv=UV-.5;
    float a=atan(uv.y,uv.x);
    float d=length(uv);
    float rings=.5+.5*sin((d+noise(UV*9.)*.022)*142.);
    float split=smoothstep(.72,.83,noise(vec2(a*15.,1.34)+d*.7));
    vec3 tex=surfaceMap(UV,vec2(0.,1.));
    vec3 albedo=mix(vec3(.14,.064,.024),vec3(.037,.021,.008),rings*.52+split);
    albedo*=.5+tex.r*1.41;
    albedo*=1.-smoothstep(.32,.51,d)*.67;
    vec3 c=lightSurface(max(albedo,vec3(.0)),N,.16,0.,.61);
    c+=flameColor*glow*tex.g*.041*(1.-smoothstep(.45,.99,length(W.xz)));
    gl_FragColor=vec4(c,1.);
  `);
  // The top two pieces lean into the stack. End caps remain individual
  // so their cut grain has a radial coordinate system.
  const beam=(from,to,r,seed)=>{
    const a=new T.Vector3(...from),b=new T.Vector3(...to),axis=b.clone().sub(a);
    const geo=splitLog(r,axis.length(),seed);
    const m=mesh(geo,[bark,endgrain,endgrain]);
    m.position.copy(a).lerp(b,.5);
    m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
  };
  beam([-.58,.108,.43],[.62,.13,.38],.122,1.42);
  beam([-.66,.106,-.26],[.51,.136,-.49],.14,2.1);
  beam([-.43,.205,.62],[.14,.32,-.62],.123,5.78);
  beam([.55,.175,.54],[.10,.36,-.58],.126,1.);
  beam([-.65,.18,.13],[.45,.52,-.085],.135,1.92);
  beam([.53,.26,.38],[-.19,.63,-.30],.105,3.28);
  const coalMat=material(`
    float n=fbm(W.xz*31.+W.y*12.);
    float surface=smoothstep(.35,.74,n);
    float red=pow(surface,1.4)*(.4+.6*noise(W.xz*28.+time*.48));
    vec3 c=lightSurface(vec3(.037,.021,.013),N,.19,0.,.45);
    c+=glow*red*(flameColor*1.83+vec3(.42,.06,.004)*red);
    gl_FragColor=vec4(c,1.);
  `);
  const coals=[];
  for(let i=0;i<270;i++){
    const r=Math.sqrt(R())*.82,a=R()*tau;
    const s=.035+R()*.071;
    coals.push(rock(R,0).scale(s,s*.61,s*.76).rotateY(a).translate(r*cos(a),.03+R()*.056,r*sin(a)));
  }
  batch(coals,coalMat);
}
