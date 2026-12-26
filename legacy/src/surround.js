import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

export const MAX_BOXES=6;

export const ambience={
  sunWay:{value:new T.Vector3(-.53,.77,-.28).normalize()},sunLight:{value:new T.Color(.34,.33,.32)},
  skyLight:{value:new T.Color(.13,.16,.21)},groundLight:{value:new T.Color(.05,.045,.04)}
};
export function setAmbience(l){
  if(!l)return;
  ambience.sunWay.value.copy(l.direction);ambience.sunLight.value.copy(l.sun);
  ambience.skyLight.value.copy(l.sky);ambience.groundLight.value.copy(l.ground||l.sky);
}
export const ambienceGLSL=`
uniform vec3 sunWay,sunLight,skyLight,groundLight;
vec3 daylight(vec3 n){
  return sunLight*max(0.,dot(n,sunWay))+mix(groundLight,skyLight,.5+.5*n.y);
}
`;

const amber=new T.Color().setRGB(1,.44,.13),pale=new T.Color(.74,.70,1),hsl={};
export function firelight(target,tint){
  target.copy(tint);tint.getHSL(hsl);
  if(hsl.h>.55&&hsl.h<.72)return target.lerp(pale,.5*hsl.s);
  return hsl.h<.13||hsl.h>.97?target.lerp(amber,.74*hsl.s):target;
}

export function surroundUniforms(){
  const v=()=>Array.from({length:MAX_BOXES},()=>new T.Vector3());
  return {
    fogColor:{value:new T.Color()},fogShape:{value:new T.Vector3()},windDir:{value:new T.Vector2(1,0)},
    place:{value:new T.Matrix4()},placeBack:{value:new T.Matrix4()},
    boxes:{value:0},boxLow:{value:v()},boxHigh:{value:v()},layout:{value:0},nearMap:{value:null}
  };
}

export const fogGLSL=`
uniform vec3 fogColor,fogShape;
float fogAt(float depth){
  if(fogShape.x>0.)return 1.-exp(-fogShape.x*fogShape.x*depth*depth);
  return fogShape.z>0.?smoothstep(fogShape.y,fogShape.z,depth):0.;
}
`;
const CELLS=24,ACROSS=6,DOWN=4,WIDE=CELLS*ACROSS*2,HIGH=CELLS*DOWN;
export const surroundGLSL=`
uniform mat4 place,placeBack;
uniform int boxes;
uniform vec2 windDir;
uniform sampler2D nearMap;
${fogGLSL}
vec4 nearAt(vec3 p,float side){
  vec3 q=clamp((p+vec3(halfBox.x,0.,halfBox.z))/(2.*halfBox),0.,1.);
  float y=q.y*${CELLS-1}.,a=min(floor(y),${CELLS-2}.),b=a+1.;
  vec2 c=.5+q.xz*${CELLS-1}.+vec2(side*${WIDE/2}.,0.),k=1./vec2(${WIDE}.,${HIGH}.);
  vec4 low=textureLod(nearMap,(vec2(mod(a,${ACROSS}.),floor(a/${ACROSS}.))*${CELLS}.+c)*k,0.);
  vec4 high=textureLod(nearMap,(vec2(mod(b,${ACROSS}.),floor(b/${ACROSS}.))*${CELLS}.+c)*k,0.);
  return mix(low,high,y-a);
}
float yieldTo(inout vec3 p){
  if(boxes==0)return 1.;
  vec4 n=nearAt(p,0.);
  p+=n.xyz;
  return n.w;
}
vec2 shelter(vec3 p,vec3 sun){
  return boxes==0?vec2(1.):nearAt(p,1.).xy;
}
`;
const solidGLSL=`
uniform mat4 place,placeBack;
uniform int boxes;
uniform vec3 boxLow[${MAX_BOXES}],boxHigh[${MAX_BOXES}],halfBox,sunDir;
float yieldTo(inout vec3 p){
  if(boxes==0)return 1.;
  vec3 w=(place*vec4(p,1.)).xyz,push=vec3(0.),axis=(place*vec4(0.,p.y,0.,1.)).xyz;
  vec3 from=(place*vec4(0.,.03+.45*p.y,0.,1.)).xyz;
  float unit=length(place[0].xyz),open=1.;
  for(int i=0;i<${MAX_BOXES};i++){
    if(i>=boxes)break;
    vec3 c=.5*(boxLow[i]+boxHigh[i]),h=.5*(boxHigh[i]-boxLow[i]);
    vec3 s=abs(from-c)-h;
    if(max(s.x,max(s.y,s.z))<0.)continue;
    vec3 q=w-c,o=max(abs(q)-h,0.);
    float d=length(o),reach=min(.30*unit,1.2*max(h.x,max(h.y,h.z)));
    vec3 n=d>.0001?sign(q)*o/d:vec3(0.);
    float near=exp(-d/reach);
    push-=n*reach*near;
    if(n.y<-.5)w.xz=mix(w.xz,axis.xz,.58*near);
    vec3 way=w-from;
    way+=vec3(lessThan(abs(way),vec3(.0001)))*.0001;
    vec3 a=(boxLow[i]-from)/way,b=(boxHigh[i]-from)/way,lo=min(a,b),hi=max(a,b);
    float enter=max(0.,max(lo.x,max(lo.y,lo.z))),leave=min(1.,min(hi.x,min(hi.y,hi.z)));
    open*=exp(-9.*max(0.,leave-enter)*length(way)/(.05*unit+.02));
  }
  p=(placeBack*vec4(w+push,1.)).xyz;
  p.y=max(p.y,0.);
  return open;
}
vec2 shelter(vec3 p,vec3 sun){
  vec2 left=vec2(1.);
  if(boxes==0)return left;
  vec3 w=(place*vec4(p,1.)).xyz,d=normalize(mat3(place)*sun);
  d+=vec3(lessThan(abs(d),vec3(.0001)))*.0001;
  for(int i=0;i<${MAX_BOXES};i++){
    if(i>=boxes)break;
    vec3 a=(boxLow[i]-w)/d,b=(boxHigh[i]-w)/d,lo=min(a,b),hi=max(a,b);
    if(min(hi.x,min(hi.y,hi.z))>max(0.,max(lo.x,max(lo.y,lo.z))))left.x=0.;
    vec2 edge=max(boxLow[i].xz-w.xz,w.xz-boxHigh[i].xz);
    float gap=max(0.,boxHigh[i].y-w.y);
    if(gap>0.)left.y*=mix(.28,1.,smoothstep(-.35,.5,max(edge.x,edge.y)/(gap+.15)));
  }
  return left;
}

void main(){
  vec2 at=floor(gl_FragCoord.xy);
  float side=step(${WIDE/2}.,at.x);
  at.x-=side*${WIDE/2}.;
  vec2 tile=floor(at/${CELLS}.),cell=at-tile*${CELLS}.;
  vec3 p=vec3(-halfBox.x,0.,-halfBox.z)+2.*halfBox*vec3(cell.x,tile.x+tile.y*${ACROSS}.,cell.y)/${CELLS-1}.;
  if(side>.5){gl_FragColor=vec4(shelter(p,sunDir),0.,1.);return;}
  vec3 q=p;
  float open=yieldTo(q);
  gl_FragColor=vec4(q-p,open);
}`;
const bake=new FullScreenQuad(new T.ShaderMaterial({
  name:'Cinder / nearby solids',depthTest:false,depthWrite:false,fragmentShader:solidGLSL,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  uniforms:Object.fromEntries(['place','placeBack','boxes','boxLow','boxHigh','halfBox','sunDir'].map(k=>[k,{value:null}]))
}));
export const bakeMaterial=bake.material;
export class SolidField{
  constructor(){
    this.key='';
    this.target=new T.WebGLRenderTarget(WIDE,HIGH,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
  }
  update(renderer,u){
    u.nearMap.value=this.target.texture;
    const key=[u.boxes.value,u.layout.value,u.place.value.elements.join(),u.sunDir.value.toArray().join()].join('|');
    if(key===this.key&&renderer===this.renderer)return;
    this.key=key;this.renderer=renderer;
    for(const [name,v] of Object.entries(bakeMaterial.uniforms))v.value=u[name].value;
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    const xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate;
    renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;
    try{renderer.setRenderTarget(this.target);bake.render(renderer)}
    finally{renderer.setRenderTarget(target,face,mip);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows}
  }
  dispose(){this.target.dispose()}
}

const box=new T.Box3(),spot=new T.Vector3(),back=new T.Matrix4();
export function applySurround(u,{matrix,fog,obstacles,wind}){
  u.place.value.copy(matrix);u.placeBack.value.copy(matrix).invert();
  if(fog){
    u.fogColor.value.copy(fog.color);
    if(fog.isFogExp2)u.fogShape.value.set(fog.density,0,0);
    else u.fogShape.value.set(0,fog.near,fog.far);
  }else u.fogShape.value.set(0,0,0);
  const e=matrix.elements,yaw=Math.atan2(-e[2],e[0]),a=(wind||0);
  const x=Math.cos(a),z=Math.sin(a),c=Math.cos(yaw),s=Math.sin(yaw);
  u.windDir.value.set(x*c-z*s,x*s+z*c);
  let count=0,sum=0;
  if(obstacles?.length){
    spot.setFromMatrixPosition(matrix);
    const range=3.2*Math.hypot(e[0],e[1],e[2])+Math.hypot(e[4],e[5],e[6]);
    const near=[];
    for(const o of obstacles){
      const b=o.isBox3?o:box.setFromObject(o);
      if(b.isEmpty()||o.visible===false)continue;
      const d=b.distanceToPoint(spot);
      if(d<range)near.push([d,b.min.toArray(),b.max.toArray()]);
    }
    near.sort((p,q)=>p[0]-q[0]);
    for(const [,lo,hi] of near.slice(0,MAX_BOXES)){
      u.boxLow.value[count].fromArray(lo);u.boxHigh.value[count++].fromArray(hi);
      for(let i=0;i<3;i++)sum=(sum*31+lo[i]*7.13+hi[i]*3.71)%1e6;
    }
  }
  u.boxes.value=count;u.layout.value=sum;
}

export class SmokeShade{
  constructor(){
    this.u={};
    for(const k of ['sceneDepth','densityMap','unproject','toLocal','gridLow','gridSize','sunDir','sunColor','skyColor','groundColor','sunWorld','texel','shade'])this.u[k]={value:null};
    this.u.unproject.value=new T.Matrix4();this.u.toLocal.value=new T.Matrix4();
    this.u.sunWorld.value=new T.Vector3();this.u.texel.value=new T.Vector2();
    this.quad=new FullScreenQuad(new T.ShaderMaterial({
      name:'Cinder / smoke shadow on the scene',uniforms:this.u,depthTest:false,depthWrite:false,
      transparent:true,blending:T.CustomBlending,blendSrc:T.ZeroFactor,blendDst:T.SrcColorFactor,
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        precision highp sampler3D;
        uniform sampler2D sceneDepth;uniform sampler3D densityMap;
        uniform mat4 unproject,toLocal;uniform vec2 texel;
        uniform vec3 gridLow,gridSize,sunDir,sunColor,skyColor,groundColor,sunWorld;
        uniform float shade;
        varying vec2 v;
        vec3 at(vec2 q){vec4 w=unproject*vec4(vec3(q,texture2D(sceneDepth,q).x)*2.-1.,1.);return w.xyz/w.w;}
        float smokeAt(vec3 p){
          vec3 q=(p-gridLow)/gridSize,k=step(vec3(0.),q)*step(q,vec3(1.));
          return texture(densityMap,q).r*k.x*k.y*k.z;
        }
        float along(vec3 p,vec3 d,float grain,int count){
          d+=vec3(lessThan(abs(d),vec3(.0001)))*.0001;
          vec3 a=(gridLow-p)/d,b=(gridLow+gridSize-p)/d,lo=min(a,b),hi=max(a,b);
          float t0=max(0.,max(lo.x,max(lo.y,lo.z))),t1=min(hi.x,min(hi.y,hi.z));
          if(t1<=t0)return 0.;
          float s=(t1-t0)/float(count),sum=0.;
          for(int i=0;i<count;i++)sum+=smokeAt(p+d*(t0+(float(i)+grain)*s));
          return sum*s;
        }
        void main(){
          if(texture2D(sceneDepth,v).x>=.9999999)discard;
          vec3 w=at(v);
          vec3 r=at(v+vec2(texel.x,0.))-w,l=w-at(v-vec2(texel.x,0.)),t=at(v+vec2(0.,texel.y))-w,b=w-at(v-vec2(0.,texel.y));
          vec3 n=cross(dot(r,r)<dot(l,l)?r:l,dot(t,t)<dot(b,b)?t:b);
          n=dot(n,n)>0.?normalize(n):vec3(0.,1.,0.);
          vec3 p=(toLocal*vec4(w,1.)).xyz;
          float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
          float toSun=along(p,sunDir,grain,22),above=along(p,vec3(0.,1.,0.),grain,7);
          if(toSun+above<.002)discard;
          float up=.5+.5*n.y;
          vec3 sun=sunColor*max(.22,dot(n,sunWorld)),sky=mix(groundColor,skyColor,up);
          vec3 left=(sun*exp(-toSun*.8)+sky*mix(1.,exp(-above*.45),.55*up))/max(vec3(.0001),sun+sky);
          gl_FragColor=vec4(mix(vec3(1.),left,shade),1.);
        }`
    }));
  }
  draw(renderer,camera,depth,fx,lighting){
    const u=this.u,s=fx.uniforms;
    u.sceneDepth.value=depth;u.densityMap.value=s.densityMap.value;
    u.unproject.value.multiplyMatrices(camera.projectionMatrix,back.copy(camera.matrixWorld).invert()).invert();
    u.toLocal.value.copy(fx.volume.matrixWorld).invert();
    for(const k of ['gridLow','gridSize','sunDir','sunColor','skyColor','groundColor'])u[k].value=s[k].value;
    u.sunWorld.value.copy(lighting.direction);
    u.texel.value.set(1/depth.image.width,1/depth.image.height);
    u.shade.value=Math.min(1,s.selfShadow.value);
    this.quad.render(renderer);
  }
  dispose(){this.quad.material.dispose();this.quad.dispose()}
}
