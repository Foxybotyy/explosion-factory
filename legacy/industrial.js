import * as T from 'three';
const {sin,cos,PI}=Math;
const tau=PI*2;

function tarmac(kit,stage,jet=false) {
  const {mesh,material,uniforms:u}=kit;
  stage.reflection=true;
  u.keyDir.value.set(-.56,.76,-.41).normalize();
  u.ambient.value.setRGB(.1,.15,.21);
  u.keyColor.value.setRGB(.27,.41,.50);
  const mat=material(`
    vec2 p=W.xz;
    float d=length(p);
    vec3 rock=surfaceMap(p*.67,vec2(0.));
    vec2 tile=abs(fract((p+vec2(1.3,.85))*.281)-.5);
    float slab=max(tile.x,tile.y);
    float seam=smoothstep(.495,.4997,slab+rock.r*.002);
    float wear=fbm(p*.82)+.49*(rock.r-.47);
    float water=smoothstep(.31,.63,wear);
    float dry=1.-water;
    float wet=water*.77+.204;
    vec2 grit=surfaceMap(p*2.4,vec2(.0)).rb-.44;
    float ripple=fbm(p*vec2(8.,21.));
    vec3 n=bump(N,((rock.r*.012+grit.x*.004)*dry+ripple*.002-seam*.006));
    vec3 road=vec3(.086,.092,.103)*(.46+.8*rock.r)*(1.-.65*seam);
    float stripe=min(abs(abs(p.x)-3.32),abs(abs(p.x)-3.46));
    float paint=(1.-smoothstep(.023,.037,stripe))*(1.-smoothstep(.39,.69,wear+grit.y*.4));
    road=mix(road,vec3(.56,.274,.037),paint*.69);
    vec3 lit=lightSurface(road,n,.42,.07,.91);
    vec3 panorama=environment(-V,.22);
    vec3 c=mix(lit,panorama*(.58+.47*water),.57);
    ${jet?'':`
      float soot=smoothstep(.12,1.,time)*(1.-smoothstep(2.76,3.6,time));
      float scorch=1.-smoothstep(.66,1.86,d+(wear-.42)*1.37);
      float ash=soot*scorch;
      c*=1.-ash*.84;
      c*=1.-.47*exp2(-sq(d*.42))*smoothstep(.52,1.24,time)*(1.-smoothstep(1.8,2.69,time));
      float glint=smoothstep(.932,.996,hash(floor(84.*p)));
      c+=ash*glint*glow*flameColor*(.26+5.4*exp(-2.4*time))*smoothstep(.39,.72,rock.r);
    `}
    vec4 clip=mirrorMatrix*vec4(W,1.);
    vec2 uv=.5+.5*clip.xy/max(.001,clip.w);
    vec2 shift=vec2(grit.x*.029,(ripple-.5)*.22+grit.y*.056)*(.17+dry*.88);
    vec3 mirror=texture2D(reflected,uv+shift).rgb;
    float bounds=smoothstep(0.,.039,min(uv.x,uv.y))*smoothstep(0.,.039,min(1.-uv.x,1.-uv.y));
    float fresnel=.13+.72*pow(1.-max(0.,V.y),3.);
    c+=mirror*wet*wet*fresnel*bounds*.69;
    c+=flameColor*watts*(.20+.80*wet)*.017/(.39+d*d);
    ${jet?`
      float pool=exp2(-.135*sq(p.x-.31)-.676*sq(p.y-.17));
      vec3 streaks=mix(flameColor,sqrt(flameColor),.12)*watts;
      c+=streaks*pool*(.008+.013*wet*wet+.007*rock.r)*(.91+.09*sin(time*12.26));
    `:''}
    c=mix(c,panorama,smoothstep(5.,21.,d));
    float mount=1.-smoothstep(.14,.62,length(max(vec2(0.),abs(p-vec2(3.46,0.))-vec2(.58,.71))));
    float shadow=smoothstep(3.50,4.32,abs(p.x))*(1.-smoothstep(.03,.98,abs(p.y+4.93)));
    c*=1.-${jet?'mount*.83':'shadow*.81'};
    gl_FragColor=vec4(c,1.);
  `);
  const floor=mesh(new T.PlaneGeometry(75,75).rotateX(-PI*.5),mat);
  floor.onBeforeRender=()=>{
    const v=stage.virtual;
    u.mirrorMatrix.value.multiplyMatrices(v.projectionMatrix,v.matrixWorldInverse);
  };
}

export function explosion(kit,fx,stage){
  tarmac(kit,stage);
  const {mesh,material,batch,random:R}=kit;
  // Loose black fragments follow ballistic trajectories and fade in size
  // as they lose momentum. The lit side catches the initial flash.
  const fragments=[];
  for(let i=0;i<96;i++){
    const s=.009+R()**3*.048;
    const g=new T.DodecahedronGeometry(s,0).scale(1.3,.64,1);
    g.rotateX(R()*tau);g.rotateZ(R()*tau);
    const uv=g.attributes.uv, u=R(), v=R();
    for(let k=0;k<uv.count;k++)uv.setXY(k,u,v);
    fragments.push(g);
  }
  const debris=material(`
    if(time>2.1||W.y<.008)discard;
    vec3 rock=vec3(.016,.013,.012);
    vec3 c=lightSurface(rock,N,.27,.11,.67);
    c+=flameColor*.08*watts*max(0.,dot(normalize(-W),N));
    gl_FragColor=vec4(c,1.);
  `,`
    float a=UV.x*6.283185;
    float strength=.42+.67*UV.y;
    float age=max(0.,time-.1*UV.x);
    float d=(1.-exp(-2.6*age))*(2.6+4.2*UV.y);
    float y=age*(3.7+4.8*fract(UV.x*78.)-5.66*age);
    float s=sin(a+time*14.), c=cos(a+time*14.);
    p.xy=mat2(c,s,-s,c)*p.xy;
    p*=1.-smoothstep(.71,1.85,age);
    p+=vec3(d*sin(a),y,d*cos(a));
  `);
  const shards=batch(fragments,debris);
  shards.frustumCulled=false;
  const padMat=material(`
    vec3 stone=surfaceMap(W.xy*.91+W.z*.18,vec2(0.));
    float paint=smoothstep(.51,.59,fract((W.x-W.y*.56)*2.13));
    float top=smoothstep(.57,.60,W.y)*(1.-smoothstep(.79,.81,W.y));
    float wear=smoothstep(.31,.72,stone.r+noise(W.xy*16.)*.23);
    vec3 base=mix(stone*.24,mix(vec3(.024),vec3(.84,.46,.068),paint),top*wear);
    float ao=.29+.71*smoothstep(0.,.51,W.y);
    vec3 col=lightSurface(base*(.3+stone),bump(N,stone.r*.019),.21,.07,ao);
    gl_FragColor=vec4(col,1.);
  `);
  const jersey=[];
  for(const x of [-8.6,-5.48,5.7,8.84]){
    const geo=new T.BoxGeometry(3.08,.84,.58);
    const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      if(p.getY(i)>0)p.setZ(i,p.getZ(i)*.45);
    }
    geo.computeVertexNormals();
    geo.translate(x,.42,-4.93);
    jersey.push(geo);
  }
  batch(jersey,padMat);
}


export function afterburner(kit,fx,stage) {
  tarmac(kit,stage,true);
  const {mesh,batch,material,uniforms:u}=kit;
  const x0=1.43,y0=1.47;
  fx.rotation.z=PI*.5;
  fx.position.set(x0+.036,y0,0);
  u.ambient.value.setRGB(.16,.21,.28);
  u.keyDir.value.set(-.23,.87,.54).normalize();
  u.keyColor.value.setRGB(.74,.82,1.);
  const sky=new T.HemisphereLight(0xc7ddff,0x574a43,1.25);
  const key=new T.DirectionalLight(0xffecd4,3.21);key.position.set(-1,4,3);
  const rim=new T.DirectionalLight(0x8ebaff,4.4);rim.position.set(2,1,-5);
  kit.root.add(sky,key,rim);
  const black=material('gl_FragColor=vec4(lightSurface(vec3(.037,.046,.058),N,.41,.56,.86),1.);');
  const metal=material('gl_FragColor=vec4(lightSurface(vec3(.123,.154,.184),N,.68,.51,.93),1.);');
  const steel=material('gl_FragColor=vec4(lightSurface(vec3(.411,.417,.423),N,.8,.86,.94),1.);');
  for(const dx of [1.76,2.38]){
    mesh(new T.BoxGeometry(.18,.79,.82).translate(x0+dx,.395,0),black);
    mesh(new T.BoxGeometry(.39,.12,1.53).translate(x0+dx,.067,0),metal);
    mesh(new T.BoxGeometry(.23,.11,1.05).translate(x0+dx,.738,0),metal);
    const parts=[],braces=[];
    for(const side of [-1,1]){
      for(let row=0;row<3;row++){
        const yy=.21+.178*row;
        parts.push(new T.BoxGeometry(.214,.045,.73).translate(x0+dx,yy,0));
        parts.push(new T.CylinderGeometry(.032,.033,.043,6).rotateX(PI/2).translate(x0+dx,yy,side*.421));
      }
      parts.push(new T.CylinderGeometry(.043,.045,.035,6).translate(x0+dx,.142,side*.675));
      braces.push(new T.BoxGeometry(.07,.081,.77).rotateX(-side*.87).translate(x0+dx,.413,side*.45));
      for(const dz of [.39,.58]){
        parts.push(new T.BoxGeometry(.24,.038,.09).translate(x0+dx,.791,side*dz));
      }
    }
    batch(parts,steel);batch(braces,metal);
    for(const side of [-1,1]){
      mesh(new T.BoxGeometry(.085,1.57,.115).rotateX(side*.16).translate(x0+dx,.78,side*.46),metal);
    }
  }
}
