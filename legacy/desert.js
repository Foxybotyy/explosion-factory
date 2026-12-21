import * as T from 'three';
import {rock} from './camp.js';

// A dry basin with a shallow alluvial wash. The ground, basalt and
// illuminated dust are separate from both the panorama and the emitter.
export function nuclear(kit,fx,stage){
  const {random:R,mesh,batch,material,uniforms:u}=kit;
  u.ambient.value.setRGB(.116,.155,.228);
  u.keyColor.value.setRGB(.256,.236,.219);
  u.keyDir.value.set(-.68,.36,-.72).normalize();
  stage.shine.strength=.155;
  const basin=material(/* glsl */`
    vec2 uv=W.xz;
    float r=length(uv);
    float shift=fbm(uv*vec2(.17,.38));
    float shale=fbm(uv*1.1+shift*1.32);
    float swale=abs(.236*uv.x+.46*sin(.74*uv.y+.84)+shift-.61);
    float wash=1.-smoothstep(.11,.236,swale+.146*shale);
    vec3 gravel=surfaceMap(uv*.255+shift*.045,vec2(1.));
    vec3 pebble=surfaceMap(uv*1.5,vec2(.0));
    vec3 c=mix(vec3(.139,.092,.073),vec3(.465,.307,.214),shift);
    c*=pow(max(gravel.r*1.293+.14*pebble.r,.05),1.34)*(.4+1.14*shale);
    c=mix(c,vec3(.31,.22,.16)*(.58+.86*gravel.r),wash*.84);
    vec3 n=bump(N,(gravel.r*.065+pebble.g*.012+shale*.062)*(1.-.861*wash));
    float facing=max(0.,dot(n,normalize(lamp-W)));
    float occlusion=smoothstep(.0,.56,.6*gravel.r+.5*shale);
    vec3 lit=lightSurface(c,n,.091+.24*wash,.0,.52+.48*occlusion);
    lit+=flameColor*watts*(.015+.051*facing)/(1.+r*r);
    float haze=smoothstep(12.,31.,distance(cameraPosition,W));
    vec3 air=environment(-V,.56);
    float flash=exp(-time*6.3)*flashPower;
    float spill=watts/(15.+watts);
    float ground=length(V-normalize(cameraPosition))*length(cameraPosition);
    vec3 skyGlow=flameColor*watts*(.009+.056*wash)/(9.+r*r);
    skyGlow+=mix(flameColor,sqrt(flameColor),.49)*spill*(.033+.35*exp2(-.13*ground*ground))*exp(-time*.31);
    skyGlow+=vec3(1.,.84,.66)*flash*spill*(.21+1.31*exp2(-.043*ground*ground));
    air*=vec3(1.11,.94,.85);
    gl_FragColor=vec4(mix(lit*.74,air+skyGlow,haze)+flameColor*spill*.126*exp2(-.016*r*r),1.);
  `);
  const floor=new T.PlaneGeometry(86,86,144,144).rotateX(-Math.PI/2);
  const p=floor.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),r=Math.hypot(x,z);
    p.setY(i,-.008+T.MathUtils.smoothstep(r,6,13)*(.12*Math.sin(x+2*z)+.135*Math.sin(z*.75-x*.49)+R()*.052));
  }
  floor.computeVertexNormals();
  mesh(floor,basin);
  const basalt=material(/* glsl */`
    vec3 q=W*1.257;
    vec3 a=abs(N);
    vec3 tri=pow(a,vec3(5.));
    tri/=dot(tri,vec3(1.));
    vec3 grain=surfaceMap(q.yz,vec2(.0))*tri.x+surfaceMap(q.zx,vec2(.0))*tri.y+surfaceMap(q.xy,vec2(.0))*tri.z;
    float fracture=fbm(W.xz*7.+W.y*15.);
    vec3 n=bump(N,.018*grain.r+.012*fracture);
    vec3 c=vec3(.124,.079,.058)*(.21+grain.r)*(.36+fracture);
    float ao=.22+.78*smoothstep(-.068,.16,W.y);
    vec3 col=lightSurface(c,n,.185,.0,ao)+vec3(.012,.01,.011)*smoothstep(19.,32.,distance(cameraPosition,W));
    col+=flameColor*watts*.0005*max(.0,dot(n,normalize(lamp-W)))*ao;
    gl_FragColor=vec4(col,1.);
  `);
  const pieces=[];
  for(let i=0;i<765;i++){
    const a=R()*6.283185;
    const r=6.5+R()*10.11;
    const s=.026+.138*R()**4+.591*R()**3*T.MathUtils.smoothstep(r,10.14,17.8);
    const g=rock(R,s>.19?2:0,.69);
    g.scale(s*(.84+R()*.91),s*(.46+R()*.39),s);
    g.rotateY(6.28*R()).rotateZ(.36*(R()-.5));
    g.translate(r*Math.cos(a),-.045-.22*s,r*Math.sin(a));
    pieces.push(g);
  }
  // Jagged foreground ledges frame the basin without occluding the emitter.
  for(let i=0;i<128;i++){
    const side=i%2?1:-1;
    const z=10.73+R()*4.7;
    const x=side*((28.65-z)*.225+R()*1.8);
    const s=.095+.78*(R()**2);
    const g=rock(R,2,.6);
    g.scale(s*1.38,s*.64,s*.94);
    g.rotateY(.75*R()).rotateZ(side*(.19+R()*.24));
    g.translate(x,.008+.08*R()+.062*(x*side-3.5),z);
    pieces.push(g);
  }
  batch(pieces,basalt);
}
