import * as T from 'three';
import {rock} from './camp.js';
const {sin,cos,PI}=Math;
const tau=2*PI;
function height(x,z){
  return -.046+.43*Math.sin(.63*x+.27*z)*Math.min(1.,Math.abs(z)*.21)+.037*sin(3*x+z)*cos(2*z)+.016*sin(9*z+11*x);
}

export function wildfire(kit,fx) {
  const {mesh,material,batch,random:R,uniforms:u}=kit;
  u.ambient.value.setRGB(.173,.121,.085);
  u.keyDir.value.set(-.87,.17,-.43).normalize();
  u.keyColor.value.setRGB(.69,.226,.082);
  fx.position.y=-.093;
  u.windForce=fx.uniforms.wind;
  const heat=`
    float line=W.z+.33*sin(W.x*1.95+.2)+.33*cos(W.x*2.7+.63)-.07*W.x*W.x;
    float charLine=1.-smoothstep(-.21,.24,line);
    float over=1.-smoothstep(2.16,3.27,abs(W.x));
    float gust=noise(W.xz*4.2+vec2(-time,0.));
    float burn=over*exp2(-min(abs(line),abs(line+.83))*2.44)*(.31+.95*gust);
  `;
  const groundMat=material(heat+`
    vec3 tex=surfaceMap(W.xz*.89,vec2(1.));
    vec3 c=tex*tex*mix(vec3(.19,.114,.062),vec3(.017,.014,.015),charLine*over);
    c+=flameColor*glow*burn*tex*(.16+.55*tex.g);
    vec3 far=environment(-V,.38);
    c=mix(c,far,smoothstep(3.1,5.8,length(W.xz)));
    gl_FragColor=vec4(c,1.);
  `);
  const ground=new T.PlaneGeometry(20,20,198,198).rotateX(-PI/2);
  const p=ground.attributes.position;
  for(let i=0;i<p.count;i++)p.setY(i,height(p.getX(i),p.getZ(i)));
  ground.computeVertexNormals();
  mesh(ground,groundMat);

  const grassMat=material(heat+`
    float h=UV.y;
    float dry=UV.x;
    float sunlit=.3+.7*abs(dot(N,keyDir));
    vec3 yellow=mix(vec3(.092,.056,.034),vec3(.89,.51,.162),dry);
    float back=pow(1.-abs(dot(N,V)),2.);
    float straw=.28+.72*h;
    vec3 c=yellow*(ambient+keyColor*(.38*sunlit+.84*back))*straw;
    c*=1.-charLine*over*.92;
    c+=flameColor*glow*burn*(.19+dry*.91)*straw;
    c+=vec3(1.,.363,.046)*max(0.,.15-W.x*.026)*h*h*dry*sunlit;
    c=mix(c,environment(-V,.48),smoothstep(3.32,5.38,length(W.xz)));
    gl_FragColor=vec4(c,1.);
  `,`
    float phase=p.x*2.37+p.z*.81-time*2.42;
    float bend=sin(phase)+.58*cos(p.z*5.32-time*3.84);
    p.x+=(.064*bend+.23)*UV.y*UV.y*.44;
    p.z+=.022*sin(phase*2.)*UV.y*UV.y;
  `);
  grassMat.vertexShader='uniform float windForce;\n'+grassMat.vertexShader.replace('(.064*bend+.23)','(.054*bend+.45*windForce)');
  const positions=[],uvs=[],indices=[];
  for(let j=0;j<3400;j++){
    const r=Math.sqrt(R())*4.6,a=R()*tau;
    const x=r*sin(a),z=r*cos(a);
    const ash=z<.09&&Math.abs(x)<2.83;
    const h=(.096+.36*R()**2)*(ash?.44:1);
    const amount=4+Math.floor(R()*8);
    for(let k=0;k<amount;k++){
      const s=R()*tau, spread=R()*.117;
      const dx=x+sin(s)*spread,dz=z+cos(s)*spread;
      const y=height(dx,dz)-.024;
      const l=h*(.46+.54*R()),w=.0036+.011*R();
      const vx=.18*sin(s)*l,vz=.47*cos(s)*l;
      const ax=w*cos(s),az=-w*sin(s);
      const dry=.13+.74*R(),i=positions.length/3;
      positions.push(dx-ax,y,dz-az,dx+ax,y,dz+az,
        dx+.23*vx-ax*.56,y+l*.56,dz+.31*vz-az*.56,
        dx+.23*vx+ax*.56,y+l*.56,dz+.31*vz+az*.56,
        dx+vx,y+l,dz+vz);
      uvs.push(dry,0,dry,0,dry,.56,dry,.56,dry,1.);
      indices.push(i,i+1,i+2,i+1,i+3,i+2,i+2,i+3,i+4);
    }
  }
  const grass=new T.BufferGeometry();
  grass.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  grass.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  grass.setIndex(indices);
  grass.computeVertexNormals();mesh(grass,grassMat);
  const rocks=[];
  for(let i=0;i<141;i++){
    const a=R()*tau,d=R()*3.56,x=d*sin(a),z=d*cos(a);
    const width=.032+.18*R()**2;
    rocks.push(rock(R,1).scale(width,width*.6,width*.87).translate(x,height(x,z),z));
  }
  batch(rocks,material(heat+`
    vec3 tex=surfaceMap(W.xz*1.8,vec2(0.));
    vec3 c=lightSurface(tex*tex*.23,bump(N,tex.r*.014),.19,.03,.48);
    c+=flameColor*glow*burn*tex*.091;
    gl_FragColor=vec4(c,1.);
  `));
}
