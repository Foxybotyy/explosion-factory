import * as T from 'three';
import {artwork} from '../legacy/art.js';
import {sceneKit,textures,frameCamera} from '../legacy/sceneKit.js';
import {campfire,rock} from '../legacy/camp.js';
import {wildfire} from '../legacy/prairie.js';
import {candle} from '../legacy/candle.js';
import {explosion,afterburner} from '../legacy/industrial.js';
import {spectral} from '../legacy/ruins.js';
import {nuclear} from '../legacy/desert.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {seeded} from '../legacy/src/noise.js';
import Storm from '../art/Storm.webp';

const older={Campfire:campfire,Wildfire:wildfire,Candle:candle,Explosion:explosion,Afterburner:afterburner,Nuclear:nuclear,Spectral:spectral};
const envs={
  MeteorImpact:[artwork.Nuclear,.49,.412,.32,0x775044,.24],
  HighExplosive:[artwork.Nuclear,.31,.412,.60,0x8a6a50,.12,2.1],
  Lightning:[Storm,.38,.225,.88,0x2b3853,.89],
  FireTornado:[artwork.Wildfire,.64,.438,.36,0x624631,.16],
  VehicleExplosion:[artwork.ExplosionBack,.426,.368,.41,0x494954,.86],
  FuelTanker:[artwork.ExplosionBack,.60,.368,.46,0x4a4a50,.42],
};
const cache=new Map();
function tex(asset){
 if(!cache.has(asset))cache.set(asset,new T.TextureLoader().loadAsync(asset).then(t=>{
   t.wrapS=T.MirroredRepeatWrapping;t.anisotropy=4;return t;
 }));
 return cache.get(asset);
}
export function fit(camera,controls,fx,yaw=0,dist=1){
 const d=fx.definition;
 if(d.classic){
   return frameCamera(camera,controls,fx.emitters[0],yaw,dist*fx.current.size*Math.max(1,fx.current.height));
 }
 const target=new T.Vector3(...d.aim);
 const eye=new T.Vector3(...d.eye).sub(target);
 const portrait=T.MathUtils.clamp(1.23/camera.aspect,1,2.6);
 const z=dist*portrait*fx.current.size*Math.max(1,fx.current.height);
 eye.applyAxisAngle(new T.Vector3(0,1,0),yaw).multiplyScalar(z);
 target.multiplyScalar(fx.current.size);target.y*=fx.current.height;
 camera.clearViewOffset();camera.fov=39;camera.far=360;
 camera.position.copy(target).add(eye);
 camera.position.y=Math.max(.68,camera.position.y);
 camera.lookAt(target);camera.updateProjectionMatrix();camera.updateMatrixWorld();
 if(controls){
  controls.target.copy(target);controls.minDistance=.17*eye.length();controls.maxDistance=eye.length()*3.25;
  controls.minPolarAngle=.022;controls.maxPolarAngle=Math.PI*.5+Math.asin(Math.min(.95,Math.max(0,(target.y-.31)/eye.length())));
  controls.update();
 }
 return target;
}
const skyCode=`
uniform sampler2D pano;
uniform vec4 sky;
uniform vec3 fireTint,source;
uniform float pulse,time;
vec3 skyColor(vec3 d){
  float a=atan(d.x,-d.z);
  float v=clamp(sky.y+asin(clamp(d.y,-1.,1.))*sky.z,.012,.988);
  float u=sky.x+(a+.33*sin(a))*.318309886;
  vec3 air=pow(texture2D(pano,vec2(u,v)).rgb,vec3(2.2))*sky.w;
  vec3 dir=normalize(source-cameraPosition);
  air+=fireTint*pulse*(.027+.32*exp(-16.*dot(d-dir,d-dir)));
  return air;
}`;
export async function location(scene,fx,stage){
 const name=fx.preset;
 if(fx.definition.classic){
   const f=fx.emitters[0];
   const kit=sceneKit(scene,f,stage,await textures(name));
   older[name](kit,f,stage);
   const l=kit.uniforms;
   kit.lighting={direction:l.keyDir.value,sun:l.keyColor.value,sky:l.ambient.value,ground:l.ambient.value.clone().multiplyScalar(.45)};
   if(name==='Afterburner')fx.ctx.props.position.copy(f.position);
   return kit;
 }
 const [asset,az,horizon,ev,ground,gloss,daylight=1]=envs[name];
 const [pano,atlas]=await Promise.all([tex(asset),tex(artwork.Atlas)]);
 const tanker=name==='FuelTanker',city=tanker||name==='VehicleExplosion';
 const root=new T.Group();scene.add(root);
 const luminosity=name==='Lightning'?.95:.826;
 const u={
   pano:{value:pano},atlas:{value:atlas},sky:{value:new T.Vector4(az,horizon,luminosity,ev)},fireTint:{value:new T.Color()},
   source:{value:new T.Vector3()},pulse:{value:0},time:{value:0},baseSoil:{value:new T.Color(ground)},
   gloss:{value:gloss},rain:{value:0},far:{value:tanker?1.9:1}
 };
 const sky=new T.Mesh(new T.SphereGeometry(165,48,28),new T.ShaderMaterial({
   uniforms:u,depthWrite:false,side:T.BackSide,
   vertexShader:`varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
   fragmentShader:`varying vec3 dir;${skyCode}
   void main(){gl_FragColor=vec4(skyColor(normalize(dir)),1.);}`
 }));
 sky.renderOrder=-999;sky.frustumCulled=false;root.add(sky);
 const terrain=new T.ShaderMaterial({uniforms:u,defines:{PAVED:city?1:0},
  vertexShader:`varying vec3 W;void main(){W=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec3 W;${skyCode}
  uniform vec3 baseSoil;uniform float gloss,rain,far;uniform sampler2D atlas;
  float hash(vec2 p){vec3 u=fract(p.xyx*.1031);u+=dot(u,u.yzx+33.3);return fract((u.x+u.y)*u.z);}
  float n(vec2 q){vec2 i=floor(q),b=fract(q);b=b*b*(3.-2.*b);return mix(mix(hash(i),hash(i+vec2(1,0)),b.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1)),b.x),b.y);}
  vec3 detail(vec2 p,vec2 corner){return texture2D(atlas,.5*corner+.008+.484*(1.-abs(mod(p,2.)-1.))).rgb;}
  void main(){
    vec3 V=normalize(cameraPosition-W);
    float r=length(W.xz);
    float wet=clamp(gloss+rain*.44,0.,1.);
    vec2 g=W.xz;
    vec3 grit=detail(g*.265,vec2(0.));
    vec3 stone=detail(g*.057+.143*grit.x,vec2(1.));
    float f=.61*n(g*.92)+.31*n(g*1.98)+.08*n(g*5.);
    float puddle=smoothstep(.27,.55,f)*wet;
    float h=dot(grit,vec3(.33))+.37*stone.r+.22*f;
    vec3 c=baseSoil*(.11+.77*grit.r+.78*stone.r)*(.3+.92*f);
    #if PAVED==1
      vec2 seams=abs(fract(g/2.9+.5)-.5);
      float edge=smoothstep(.001,.004,min(seams.x,seams.y));
      c*=.34+.66*edge;
      h+=.14*edge;
      float stripe=(1.-smoothstep(.027,.047,abs(abs(g.x)-3.2)))*step(.28,fract(.42*g.y));
      c+=vec3(.24,.174,.066)*stripe*(.27+.75*f);
    #endif
    vec3 N=normalize(vec3(-dFdx(h),.71+puddle,-dFdy(h)));
    vec3 L=source-W;
    float diff=max(.0,dot(N,normalize(L)));
    vec3 lit=fireTint*pulse*18./(2.6+dot(L,L));
    vec3 reflected=skyColor(reflect(-V,N));
    float spec=pow(max(.0,dot(N,normalize(V+normalize(L)))),mix(15.,162.,puddle));
    vec3 col=c*(.52+diff*lit*3.4)+reflected*(.026+puddle*.46)+lit*(.019+spec*(.28+puddle*2.5));
    float haze=smoothstep(8.*far,29.*far,distance(cameraPosition,W));
    col=mix(col,skyColor(-V),haze);
    gl_FragColor=vec4(col,1.);
  }`});
 const floor=new T.Mesh(new T.PlaneGeometry(230,230).rotateX(-Math.PI/2),terrain);
 floor.position.y=-.012;root.add(floor);
 if(!city){
   const R=seeded(3313),rocks=[];
   for(let i=0;i<434;i++){
     const a=R()*Math.PI*2,r=3.56+R()*10,s=.035+R()**5*(.21+.14*Math.min(1,r/14));
     const g=rock(R,i%4?0:1,.7);g.scale(s*(1+R()),s*.7,s);g.rotateY(R()*6.28);
     g.translate(r*Math.sin(a),-.24*s,r*Math.cos(a));rocks.push(g.toNonIndexed());g.dispose();
   }
   root.add(new T.Mesh(mergeGeometries(rocks),new T.MeshStandardMaterial({color:ground,roughness:.94})));
   for(const g of rocks)g.dispose();
 }
 const hemi=new T.HemisphereLight(0xb2ceff,0x605667,city?1.35:.72*daylight);
 const sun=new T.DirectionalLight(0xffe1bb,city?2.15:1.04*daylight);
 sun.position.set(-6,8,-4);root.add(hemi,sun);
 const rim=new T.DirectionalLight(0x94c6ff,city?1.01:.37);rim.position.set(2,2.2,3);root.add(rim);
 if(city){
   const shadow=new T.Mesh(new T.PlaneGeometry(tanker?9:6,3.5).rotateX(-Math.PI/2),
    new T.ShaderMaterial({transparent:true,depthWrite:false,
      vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;void main(){gl_FragColor=vec4(.0,.0,.0,.74*(1.-smoothstep(.14,.52,length(v-.5))));}'}));
   shadow.position.y=-.005;root.add(shadow);
 }
 const update=()=>{
   u.time.value=fx.time;u.rain.value=fx.current.rain;u.fireTint.value.set(fx.current.color);
   let strongest=0,source=u.source.value;source.set(0,1,0);
   fx.traverseVisible(o=>{
     if(o.isPointLight&&o.intensity>strongest){
       strongest=o.intensity;o.getWorldPosition(source);u.fireTint.value.copy(o.color);
     }
   });
   source.y=Math.max(source.y,.56);
   u.pulse.value=Math.min(2.4,strongest/(tanker?190:city?92:60));
   if(name==='Lightning')u.pulse.value*=2.2;

 };
 return {root,floor,update,dispose(){
   root.removeFromParent();
   root.traverse(o=>{o.material?.dispose();o.geometry?.dispose();if(o.isLight)o.dispose()});
 }};
}
