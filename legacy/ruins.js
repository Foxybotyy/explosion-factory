import * as T from 'three';
import {rock} from './camp.js';
const {PI,sin,cos}=Math;
const tau=PI*2;
export function spectral(kit,fx,stage) {
  const {mesh,batch,material,random:R,uniforms:u}=kit;
  fx.position.y=1.027;
  u.ambient.value.setRGB(.059,.127,.143);
  u.keyDir.value.set(.81,.72,-.47).normalize();
  u.keyColor.value.setRGB(.39,.62,.71);
  stage.shine.strength=.168;
  const stone=material(`
    float a=atan(W.z,W.x);
    vec2 p=vec2(a,W.y)*1.39;
    vec3 tex=mix(surfaceMap(p,vec2(0.)),surfaceMap(W.xz*1.18,vec2(0.)),abs(N.y));
    float algae=smoothstep(.44,.71,fbm(W.xz*5.+W.y)+tex.g*.15);
    vec3 albedo=pow(tex,vec3(2.2))*mix(vec3(.37,.48,.47),vec3(.09,.179,.044),algae);
    float ao=.41+.59*smoothstep(.04,.83,W.y);
    vec3 col=lightSurface(albedo,bump(N,tex.r*.018),.54,.21,ao);
    gl_FragColor=vec4(col,1.);
  `);
  const relief=material(`
    vec2 uv=vec2(12.*UV.x,UV.y);
    vec3 tex=surfaceMap(uv,vec2(1.,0.));
    vec3 n=bump(N,.022*tex.r);
    vec3 base=pow(tex,vec3(1.82))*vec3(1.,.7,.51);
    float gold=smoothstep(.28,.55,tex.r);
    vec3 c=lightSurface(base,n,.83,.72,.92);
    c+=vec3(.093,.046,.01)*gold*(.38+.62*tex.r);
    c+=flameColor*glow*(.03+.08*tex.r)*smoothstep(.54,.92,W.y);
    gl_FragColor=vec4(c,1.);
  `);
  const brass=material(`
    vec2 p=vec2(W.x+W.z,W.y);
    float fleck=fbm(p*66.);
    float stain=fbm(p*8.)*.72+fleck*.35;
    vec3 color=mix(vec3(.48,.228,.066),vec3(.032,.116,.079),smoothstep(.40,.71,stain));
    float sparkle=pow(max(.0,dot(N,normalize(vec3(.3,.6,.66)))),14.);
    vec3 c=lightSurface(color*(.73+fleck*.32),bump(N,fleck*.0019),.91,.77,.99);
    c+=color*(.049+.33*sparkle);
    gl_FragColor=vec4(c,1.);
  `);
  const gems=material(`
    float pulse=.9+.1*sin(time*2.72+W.x*4.);
    float crossLight=pow(max(0.,dot(N,normalize(vec3(.25,-.52,.75)))),7.);
    float rim=pow(1.-abs(dot(N,V)),2.);
    vec3 c=flameColor*(.016+.91*crossLight+.127*rim)*pulse*glow;
    c+=glow*vec3(.61,.88,1.)*specular(N,V,normalize(vec3(-.3,.88,.45)),74.);
    c+=vec3(.74,.97,1.)*specular(N,V,keyDir,79.);
    gl_FragColor=vec4(c,1.);
  `);
  const lathe=(coords,mat,n=126)=>mesh(new T.LatheGeometry(coords.map(p=>new T.Vector2(...p)),n),mat);
  lathe([[0,0],[1.33,0],[1.33,.10],[1.24,.16],[1.17,.20],[1.15,.25],[.92,.43],
    [.88,.55],[.98,.66],[1.027,.81],[1.09,.93],[1.05,1.03],[1.01,1.04],
    [.89,1.032],[.81,.96],[0,.96]],stone,16);
  lathe([[1.17,.22],[.96,.35],[.946,.424],[.98,.49]],brass,32);
  lathe([[.967,.447],[1.10,.926]],relief,144);
  lathe([[1.101,.931],[1.182,.977],[1.181,1.024],[1.132,1.034],[1.131,1.12],
    [1.057,1.174],[.96,1.181],[.886,1.14],[.816,1.024],[0,1.024]],brass);
  const hoops=[],beads=[],blocks=[],cabochons=[];
  for(const [r,y,w] of [[1.275,.153,.024],[1.242,.182,.015],[.978,.436,.043],[.987,.489,.019],[1.105,.915,.036],[1.157,.95,.015],[1.15,1.047,.019],[1.122,1.125,.025],[.987,1.181,.012],[.897,1.147,.02]]){
    hoops.push(new T.TorusGeometry(r,w,9,128).rotateX(PI*.5).translate(0,y,0));
  }
  for(let i=0;i<88;i++) {
    const a=i*tau/88;
    beads.push(new T.SphereGeometry(.024,8,5).translate(0,1.087,1.133).rotateY(a));
  }
  for(let i=0;i<12;i++) {
    const a=i*tau/12;
    const place=(geo,h,z)=>geo.translate(0,h,z).rotateY(a);
    blocks.push(place(new T.BoxGeometry(.083,.46,.046).rotateX(.297),.701,1.04));
    for(let k=0;k<2;k++){
      hoops.push(place(new T.TorusGeometry(.119+.029*k,.013,8,32).rotateX(.23),.683,1.072));
    }
    // Petal-studded medallions and riveted gemstone settings.
    for(let k=0;k<8;k++){
      const petal=new T.SphereGeometry(.015,8,6).scale(1.,2.2,1.).translate(0,.076,0).rotateZ(tau*k/8).rotateX(.23);
      beads.push(place(petal,.684,1.091));
    }
    blocks.push(place(new T.CylinderGeometry(.137,.14,.037,24).rotateX(PI*.5+.23),.683,1.066));
    cabochons.push(place(new T.IcosahedronGeometry(.054,1).scale(.83,1.27,.79).rotateX(.23),.683,1.116));
  }
  batch(hoops,brass);batch(beads,brass);batch(blocks,brass);batch(cabochons,gems);
  const groundMat=material(`
    vec2 q=W.xz*1.02;
    vec3 tex=surfaceMap(q*.69,vec2(0.));
    vec2 border=abs(fract(q+.034*tex.g)-.5);
    float grout=smoothstep(.45,.49,max(border.x,border.y));
    float moss=smoothstep(.52,.72,fbm(q*1.82)+grout*.33);
    vec3 c=lightSurface(tex*tex*mix(vec3(.27,.31,.32),vec3(.05,.134,.02),moss),
      bump(N,tex.b*.049-grout*.028),.72,.12,.69);
    c*=.21+.79*smoothstep(1.17,1.76,length(q));
    c=mix(c,environment(-V,.51),smoothstep(3.05,5.41,length(q)));
    gl_FragColor=vec4(c,1.);
  `);
  mesh(new T.CircleGeometry(9,128).rotateX(-PI/2),groundMat);
  const debris=[];
  for(let i=0;i<125;i++){
    const a=R()*tau,d=1.52+2.2*R(),size=.026+R()**4*.24;
    debris.push(rock(R,1).scale(size,size*.52,size).translate(cos(a)*d,0,sin(a)*d));
  }
  batch(debris,stone);
  // Wild ferns grow from cracks around the lower plinth. Each arching rachis
  // carries paired, tapering pinnae. A folded midrib catches the skylight.
  const leafMat=material(`
    float v=UV.y;
    float u=abs(UV.x*2.-1.);
    float margin=smoothstep(.80,.98,u);
    float midrib=1.-smoothstep(.015,.115,u);
    float veins=pow(.5+.5*cos(v*56.-u*7.),9.)*smoothstep(.06,.6,u);
    float mottle=fbm(W.xz*51.+W.y*32.);
    float patchHue=fbm(W.xz*1.58+W.y*.42);
    float fresh=smoothstep(.19,.82,.51*patchHue+.24*v+.45*mottle);
    vec3 pigment=mix(vec3(.017,.056,.019),vec3(.163,.242,.042),fresh);
    pigment*=.78+.33*v+.23*margin+.63*midrib+.19*veins;
    float ao=.15+.85*smoothstep(.006,.34,W.y);
    float rim=pow(1.-abs(dot(N,V)),3.);
    float transmit=max(.0,dot(-N,keyDir));
    vec3 c=lightSurface(pigment,bump(N,.00046*(veins+midrib+mottle)),.58,.01,ao);
    c+=pigment*ao*(keyColor*(.49*transmit+.21)+vec3(.031,.058,.037));
    c+=flameColor*watts*ao*(.011+.017*rim)/max(.2,dot(W-lamp,W-lamp));
    gl_FragColor=vec4(c,1.);
  `,`
    float ripple=.011*sin(2.4*p.x+4.61*p.z-time*1.73)+.004*cos(8.1*p.x-time*2.7);
    p.x+=ripple*p.y;
    p.z+=ripple*.63*p.y;
  `);
  const vertices=[],coords=[],index=[];
  function strip(point,width,steps){
    let last;
    for(let j=0;j<=steps;j++){
      const t=j/steps;
      const p=point(t),w=width(t);
      const start=vertices.length/3;
      for(const k of [-1,0,1]){
        vertices.push(p[0]+k*w[0],p[1]+k*w[1]+(k===0?w[3]:0),p[2]+k*w[2]);
        coords.push(.5+.5*k,t);
      }
      if(j)for(let k=0;k<2;k++)index.push(last+k,start+k,last+k+1,last+k+1,start+k,start+k+1);
      last=start;
    }
  }
  for(let i=0;i<29;i++){
    const a=R()*tau,r=1.46+R()**1.25*1.86;
    const x=r*sin(a),z=r*cos(a);
    const scale=(.32+R()*.69)*(r>2.45?.76:1.);
    const fronds=5+Math.floor(R()*5);
    for(let f=0;f<fronds;f++){
      const angle=(f+.43*R())*tau/fronds;
      const ox=sin(angle),oz=cos(angle),len=scale*(.51+.56*R());
      const lean=.31+.69*R(),sway=(R()-.5)*.42;
      const lift=1.18-lean*.36,bend=.15+R()*.9;
      const center=t=>{
        const d=len*t*(lean*.82+.26*t),s=len*sway*t*t;
        return [x+d*ox+s*oz,.005+len*t*(lift-bend*t*.85),z+d*oz-s*ox];
      };
      const segments=9+Math.floor(R()*6);
      strip(center,t=>{
        const w=.0046*(1.-.81*t);
        return [oz*w,0,-ox*w,.53*w];
      },segments);
      const twist=(R()-.5)*1.72,phase=R()*tau;
      for(let j=1;j<=segments;j++)for(const sign of [-1,1]){
        const t=.07+.915*(j+.24*R()-.46)/segments,root=center(t);
        const span=len*(.047+.145*sin(PI*t)**.66)*(1.-.65*t)*(.89+R()*.26);
        const yaw=angle+sign*(.59+.65*(1.-t));
        const dx=sin(yaw),dz=cos(yaw),roll=twist*t+.23*sin(t*7.+phase);
        const tip=(lift-bend*t*1.7)*.44+sign*.34*sin(roll),arch=.22+R()*.48;
        strip(u=>[
          root[0]+span*(dx*u+.131*dz*u*u),
          root[1]+span*u*(tip+arch*(1.-u)),
          root[2]+span*(dz*u-.131*dx*u*u)
        ],u=>{
          const w=span*(.043+.195*Math.pow(sin(PI*u),.64))*(1.-.65*u);
          return [dz*w,w*sin(roll)*.42,-dx*w,.31*w];
        },4);
      }
    }
  }
  const ferns=new T.BufferGeometry();
  ferns.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  ferns.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
  ferns.setIndex(index);
  ferns.computeVertexNormals();
  mesh(ferns,leafMat);
}
