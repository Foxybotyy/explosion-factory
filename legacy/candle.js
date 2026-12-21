import * as T from 'three';
const {sin,cos,exp,PI}=Math;
const tau=PI*2;

// Continuous topology from the outside of the pillar into the wax pool.
// Each rivulet has a narrow run and a thick bead at its lower end.
function meltedWax(rand) {
  const drips=[];
  for(let i=0;i<27;i++){
    const a=tau*(i+.68*rand())/27;
    const len=.088+.52*rand()**1.97;
    drips.push([a,len,.032+.041*rand(),.013+.024*rand(),rand()*20]);
  }
  const points=[[0,.037],[.35,.037],[.382,.043],[.393,.06]];
  for(let i=0;i<=116;i++)points.push([.399,.077+i*.845/116]);
  points.push([.398,.934],[.395,.943],[.388,.954],[.378,.958],[.367,.956],
    [.357,.946],[.351,.934],[.338,.916],[.316,.901],[.295,.89],
    [.277,.88],[.24,.866],[.19,.859],[.14,.858],[.09,.858],[.053,.858],[.034,.859],[.026,.861],[.020,.867],[.013,.875],[.0,.876]);
  const segments=328;
  const g=new T.LatheGeometry(points.map(([x,y])=>new T.Vector2(x,y)),segments);
  const p=g.attributes.position,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    const a=uv.getX(i)*tau;
    let r=Math.hypot(p.getX(i),p.getZ(i)),y=p.getY(i);
    const oldR=r,oldY=y;
    const lip=.020*sin(4*a+1.6)+.012*sin(7*a+1)+.006*sin(12*a)+.003*cos(19*a+1.6);
    const roll=T.MathUtils.smoothstep(r,.18,.37)*T.MathUtils.smoothstep(y,.72,.925);
    y+=lip*roll;
    let wax=0;
    if(r>.354&&oldY>.16){
      for(const [angle,len,width,fat,s] of drips){
        const down=.942-oldY;
        const tip=len-down;
        const shift=.024*sin(14*down+s)+.067*down*sin(s);
        const d=2*sin((a-angle+shift)*.5)/width;
        const bead=exp(-((tip/.026)**2));
        const rim=T.MathUtils.smoothstep(tip,-.028,.003)*T.MathUtils.smoothstep(down,-.019,.03);
        wax+=fat*rim*(.76+.60*bead)*exp(-d*d/(1.+bead*.42));
      }
    }
    r+=T.MathUtils.smoothstep(oldR,.055,.37)*(.0017*sin(18*a+y*5)+.0023*cos(11*a-y*4)+.002*cos(5*a))-roll*.0045*sin(a*13);
    r+=wax*T.MathUtils.smoothstep(oldR,.365,.398);
    p.setXYZ(i,r*sin(a),y,r*cos(a));
  }
  g.computeVertexNormals();
  return g;
}
export function candle(kit,fx) {
  const {material,mesh,random:R,uniforms:u}=kit;
  fx.position.y=.918;
  u.ambient.value.setRGB(.037,.022,.014);
  u.keyColor.value.setRGB(.125,.128,.155);
  const wax=material(`
    float d=length(W.xz);
    vec2 grainUV=vec2(atan(W.x,W.z)*.46,W.y);
    float grain=fbm(grainUV*63.);
    float film=1.-smoothstep(.185,.33,d);
    float top=smoothstep(.79,.91,W.y);
    N=bump(N,.0011*(1.-film)*grain);
    vec3 shade=vec3(.98,.69,.445)*(.952+.081*grain);
    float inside=length(W-vec3(0.,1.14,0.));
    float bleed=exp(-max(.1,inside)*6.15);
    float lip=smoothstep(.838,.99,W.y);
    vec3 sss=mix(vec3(1.,.26,.049),vec3(1.,.64,.235),lip);
    float edge=pow(1.-clamp(dot(N,V),0.,1.),2.);
    vec3 transmitted=watts*sss*bleed*(12.7+4.25*edge);
    vec3 l=normalize(lamp-W);
    float spec=specular(N,V,l,95.);
    float point=specular(N,V,l,420.);
    vec3 shine=vec3(1.,.68,.4)*watts*(spec*1.41+point*5.);
    float wet=mix(.55,.87,film);
    vec3 color=lightSurface(shade,N,wet,0.,.68);
    color+=transmitted*(.82+.18*grain)+shine;
    float ridge=smoothstep(.396,.429,d);
    float glint=specular(N,V,normalize(vec3(.56,.42,.77)),178.);
    float fill=specular(N,V,normalize(vec3(-.6,.63,.27)),69.);
    color+=vec3(1.,.74,.49)*watts*(glint*3.6+fill*2.6+ridge*.26);
    // Occlusion under the wick and the liquid meniscus along its base.
    vec2 toWick=vec2(dot(W.xz,normalize(V.xz+vec2(.0001))),dot(W.xz,normalize(vec2(-V.z,V.x)+.0001)));
    float shadow=exp2(-sq(toWick.y/.017))*smoothstep(-.012,.016,toWick.x)*(1.-smoothstep(.008,.144,toWick.x));
    float baseShade=exp2(-sq(d/.038));
    float gleam=exp2(-sq((d-.029)/.006))*(.5+.5*cos(grainUV.x*4.6));
    color*=1.-(.091+.61*baseShade+.21*shadow)*film;
    color+=vec3(1.,.76,.41)*watts*gleam*2.36;
    float waxGlint=specular(N,V,normalize(vec3(-.24,.17,-.95)),316.);
    color+=vec3(.415,.265,.185)*film*waxGlint*watts;
    color+=edge*vec3(.22,.13,.067)*watts;
    gl_FragColor=vec4(color,1.);
  `);
  mesh(meltedWax(R),wax);
  const wick=material(`
    float y=UV.x;
    float strands=.5+.5*sin(UV.y*31.416+y*29.);
    float carbon=fbm(UV*vec2(32.,18.));
    N=bump(N,.0015*strands+.0023*carbon);
    float ember=smoothstep(.47,.97,y+.15*carbon);
    vec3 c=lightSurface(vec3(.072,.032,.012)*(.32+strands),N,.16,.0,.64);
    c+=vec3(.033,.012,.0025)*(.38+.68*strands)*carbon*glow;
    c+=glow*pow(ember,2.)*vec3(3.8,.43,.027)*pow(carbon*1.63,4.);
    gl_FragColor=vec4(c,1.);
  `);
  const path=new T.CatmullRomCurve3([[0,.85,0],[.001,.907,0],[.006,.962,.002],[.014,1.015,.003],[.035,1.064,.009],[.044,1.082,.019]].map(x=>new T.Vector3(...x)));
  const tube=new T.TubeGeometry(path,72,.0164,24);
  const pos=tube.attributes.position;
  for(let i=0;i<pos.count;i++){
    const a=tube.attributes.uv.getY(i)*tau;
    const y=tube.attributes.uv.getX(i);
    const f=.0018*sin(5*a+39*y)+.001*R()+.003*exp(-((y-.965)**2)/.0016);
    pos.setXYZ(i,pos.getX(i)+f*cos(a),pos.getY(i)+.001*R(),pos.getZ(i)+f*sin(a));
  }
  tube.computeVertexNormals();mesh(tube,wick);
  const holder=material(`
    float age=fbm(UV*vec2(135.,12.));
    vec3 c=lightSurface(vec3(.59,.26,.074)*(.4+age),N,.78,.92,.9);
    gl_FragColor=vec4(c,1.);
  `);
  const profile=[[0,.012],[.39,.012],[.415,.021],[.418,.03],[.47,.045],
    [.48,.059],[.49,.082],[.491,.091],[.48,.096],[.473,.093],[.467,.078],[.46,.065],[.4,.044],[0,.04]];
  mesh(new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),128),holder);
  const ledge=new T.CylinderGeometry(.94,.94,.16,128).translate(0,-.07,0);
  mesh(ledge,material(`
    vec3 tex=surfaceMap(W.xz,vec2(0.));
    gl_FragColor=vec4(lightSurface(tex*.085,bump(N,.009*tex.b),.26,.2,.72),1.);
  `));
}
