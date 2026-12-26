import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const GRID=[48,40,36];

const voxelVertex=`
varying vec3 vSurface,vEye;
varying vec4 vClip;
void main(){
  vSurface=vEye=vec3(0.);
  vClip=gl_Position=vec4(position.xy,0.,1.);
}`;

const gatherFragment=`
precision highp sampler3D;
uniform sampler3D density;
uniform vec3 grid,gridLow,gridSize,sunDir;
uniform float layer,blocked;
uniform mat4 place,shadowMatrix;
uniform sampler2D shadowMap;
#include <packing>
float shaded(vec3 p){
  if(blocked<.5)return 0.;
  vec4 s=shadowMatrix*(place*vec4(p,1.));s.xyz/=s.w;
  if(s.x<0.||s.x>1.||s.y<0.||s.y>1.||s.z>1.)return 0.;
  vec2 px=1.5/vec2(textureSize(shadowMap,0));float sum=0.;
  for(int i=0;i<4;i++)sum+=step(unpackRGBAToDepth(texture2D(shadowMap,s.xy+px*(vec2(i&1,i>>1)*2.-1.))),s.z-.002);
  return .25*sum;
}
vec4 at(vec3 p){
  vec3 q=(p-gridLow)/gridSize;
  vec3 inside=step(vec3(0.),q)*step(q,vec3(1.));
  return texture(density,q)*inside.x*inside.y*inside.z;
}
float thickness(vec3 p,vec3 d,float first,float growth){
  float sum=0.,step=first,far=0.;
  for(int i=0;i<9;i++){
    sum+=at(p+d*(far+.5*step)).r*step;
    far+=step;step*=growth;
  }
  return sum;
}
void main(){
  vec3 p=gridLow+gridSize*vec3(gl_FragCoord.xy,layer+.5)/grid;
  float sun=thickness(p,sunDir,.052,1.24)+24.*shaded(p);
  float sky=.32*exp(-.55*thickness(p,vec3(0.,1.,0.),.07,1.25));
  for(int i=0;i<4;i++){
    float a=float(i)*1.5708+.6;
    sky+=.17*exp(-.55*thickness(p,vec3(.78*cos(a),.62,.78*sin(a)),.07,1.25));
  }
  vec3 glow=vec3(0.);
  for(int i=0;i<14;i++){
    float y=1.-2.*(float(i)+.5)/14.,a=2.39996*float(i);
    vec3 d=vec3(sqrt(1.-y*y)*vec2(cos(a),sin(a)),y).xzy;
    float far=.03,step=.06,through=1.;
    for(int j=0;j<6;j++){
      vec4 s=at(p+d*(far+.5*step));
      float pass=exp(-s.r*step*.42);
      glow.x+=through*s.g/max(.05,s.r)*(1.-pass);
      through*=pass;far+=step;step*=1.48;
    }
  }
  gl_FragColor=vec4(min(sun,60.),sky,glow.x/14.,1.);
}`;

const grid3=()=>{
  const rt=new T.WebGL3DRenderTarget(...GRID,{type:T.HalfFloatType,format:T.RGBAFormat,
    minFilter:T.LinearFilter,magFilter:T.LinearFilter,depthBuffer:false});
  rt.texture.wrapS=rt.texture.wrapT=rt.texture.wrapR=T.ClampToEdgeWrapping;
  return rt;
};

const fallback={direction:new T.Vector3(-.53,.77,-.28).normalize(),
  sun:new T.Color(.34,.33,.32),sky:new T.Color(.13,.16,.21),ground:new T.Color(.05,.045,.04)};

const probes=new WeakMap();
function probe(renderer,texture){
  const known=probes.get(texture);
  if(known&&known.version===texture.version)return known;
  const packed=texture.mapping===T.CubeUVReflectionMapping,cube=texture.isCubeTexture;
  if(!packed&&!cube&&texture.mapping!==T.EquirectangularReflectionMapping)return null;
  const size=packed?texture.image?.height??256:1,mip=Math.log2(size)-2,defines={};
  if(packed)Object.assign(defines,{ENVMAP_TYPE_CUBE_UV:'',CUBEUV_TEXEL_WIDTH:(1/(3*Math.max(2**mip,112))).toFixed(9),CUBEUV_TEXEL_HEIGHT:(1/size).toFixed(9),CUBEUV_MAX_MIP:mip.toFixed(1)});
  const rt=new T.WebGLRenderTarget(2,1,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false});
  const quad=new FullScreenQuad(new T.ShaderMaterial({defines,uniforms:{map:{value:texture}},depthTest:false,depthWrite:false,blending:T.NoBlending,
    vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`#include <common>
      ${packed?'#include <cube_uv_reflection_fragment>':''}
      uniform ${cube?'samplerCube':'sampler2D'} map;
      void main(){
        float side=gl_FragCoord.x<1.?1.:-1.;vec3 sum=vec3(0.);
        for(int i=0;i<96;i++){
          float k=(float(i)+.5)/96.,a=2.399963*float(i),y=sqrt(k);
          vec3 d=vec3(sqrt(1.-k)*vec2(cos(a),sin(a)),y*side).xzy;
          vec3 c=${packed?'textureCubeUV(map,d,.6).rgb':cube?'textureLod(map,d,3.).rgb':'textureLod(map,equirectUv(d),3.).rgb'};
          sum+=min(c,vec3(60.));
        }
        gl_FragColor=vec4(sum/96.,1.);
      }`}));
  const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel(),data=new Float32Array(8);
  renderer.setRenderTarget(rt);quad.render(renderer);
  renderer.readRenderTargetPixels(rt,0,0,2,1,data);
  renderer.setRenderTarget(old,face,level);
  quad.material.dispose();quad.dispose();rt.dispose();
  const found={version:texture.version,sky:new T.Color(data[0],data[1],data[2]),ground:new T.Color(data[4],data[5],data[6])};
  probes.set(texture,found);
  return found;
}
export function readLights(scene,renderer=null){
  const out={direction:new T.Vector3(),sun:new T.Color(0,0,0),sky:new T.Color(0,0,0),ground:new T.Color(0,0,0)};
  const from=new T.Vector3(),to=new T.Vector3(),c=new T.Color();
  let best=0,found=false;
  scene.traverseVisible(o=>{
    if(!o.isLight)return;
    if(o.isDirectionalLight){
      found=true;
      const power=o.intensity*(o.color.r+o.color.g+o.color.b);
      if(power<=best)return;
      best=power;out.light=o;
      out.sun.copy(o.color).multiplyScalar(o.intensity/Math.PI);
      out.direction.copy(from.setFromMatrixPosition(o.matrixWorld)).sub(to.setFromMatrixPosition(o.target.matrixWorld)).normalize();
    }else if(o.isHemisphereLight){
      found=true;
      out.sky.add(c.copy(o.color).multiplyScalar(o.intensity/Math.PI));
      out.ground.add(c.copy(o.groundColor).multiplyScalar(o.intensity/Math.PI));
    }else if(o.isAmbientLight){
      found=true;
      c.copy(o.color).multiplyScalar(o.intensity/Math.PI);out.sky.add(c);out.ground.add(c);
    }
  });
  if(renderer&&scene.environment){
    const e=probe(renderer,scene.environment),k=scene.environmentIntensity??1;
    if(e){found=true;out.sky.add(c.copy(e.sky).multiplyScalar(k));out.ground.add(c.copy(e.ground).multiplyScalar(k))}
  }
  if(!found)return null;
  if(!best)out.direction.copy(fallback.direction);
  return out;
}

export function lightUniforms(){
  return {
    selfShadow:{value:1},lightMap:{value:null},densityMap:{value:null},
    gridLow:{value:new T.Vector3()},gridSize:{value:new T.Vector3()},
    sunDir:{value:new T.Vector3(0,1,0)},sunColor:{value:new T.Color()},
    skyColor:{value:new T.Color()},groundColor:{value:new T.Color()}
  };
}

const inverse=new T.Matrix4();
export function aimLights(u,lighting,matrixWorld){
  const l=lighting||fallback;
  u.sunDir.value.copy(l.direction).transformDirection(inverse.copy(matrixWorld).invert());
  u.sunColor.value.copy(l.sun);u.skyColor.value.copy(l.sky);
  u.groundColor.value.copy(l.ground||l.sky);
}
export class LightVolume{
  constructor(uniforms,material,half){
    this.uniforms=uniforms;this.material=material;
    this.density=grid3();this.light=grid3();
    uniforms.densityMap.value=this.density.texture;
    uniforms.lightMap.value=this.light.texture;
    uniforms.gridLow.value.set(-half.x,0,-half.z);
    uniforms.gridSize.value.set(2*half.x,2*half.y,2*half.z);
    this.layer={value:0};
    const grid={value:new T.Vector3(...GRID)};
    this.voxels=new FullScreenQuad(new T.ShaderMaterial({
      name:'Cinder / density grid',uniforms:{...uniforms,layer:this.layer,grid},
      vertexShader:voxelVertex,fragmentShader:'',
      depthTest:false,depthWrite:false,blending:T.NoBlending
    }));
    this.voxels.material.uniforms.lightMap={value:null};
    this.voxels.material.uniforms.densityMap={value:null};
    this.gather=new FullScreenQuad(new T.ShaderMaterial({
      name:'Cinder / smoke lighting',
      uniforms:{density:{value:this.density.texture},layer:this.layer,grid,
        gridLow:uniforms.gridLow,gridSize:uniforms.gridSize,sunDir:uniforms.sunDir,
        place:uniforms.place,shadowMap:{value:null},shadowMatrix:{value:new T.Matrix4()},blocked:{value:0}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:gatherFragment,
      depthTest:false,depthWrite:false,blending:T.NoBlending
    }));
    this.key='';
  }
  signature(renderer){
    const m=this.voxels.material,parts=[];
    for(const [name,{value:v}] of Object.entries(m.uniforms)){
      if(name==='layer'||name==='sunColor'||name==='skyColor'||name==='groundColor'||name==='viewport'||name==='zNear'||name==='zFar'||name==='steps'||name.startsWith('fog'))continue;
      if(typeof v==='number')parts.push(v);
      else if(v?.toArray)parts.push(v.toArray().join());
    }
    if(this.renderer!==renderer){this.renderer=renderer;this.key=''}
    return parts.join('|');
  }
  match(){
    const source=this.material.fragmentShader,m=this.voxels.material;
    if(this.source===source)return;
    this.source=source;this.key='';
    m.fragmentShader=source;m.defines={...this.material.defines,VOXEL:1};
    for(const [name,u] of Object.entries(this.material.uniforms))m.uniforms[name]??=u;
    m.needsUpdate=true;
  }
  update(renderer,lighting=null){
    const g=this.gather.material.uniforms,shadow=lighting?.light?.castShadow&&renderer.shadowMap.enabled&&renderer.shadowMap.type!==T.VSMShadowMap?lighting.light.shadow:null;
    g.blocked.value=shadow?.map?1:0;
    g.shadowMap.value=shadow?.map?.texture??null;
    if(shadow?.map)g.shadowMatrix.value.copy(shadow.matrix);
    this.match();
    const key=this.signature(renderer);
    if(key===this.key)return;
    this.key=key;
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    const auto=renderer.autoClear,xr=renderer.xr.enabled,shadows=renderer.shadowMap.autoUpdate;
    renderer.autoClear=false;renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;
    try{
      for(const [pass,rt] of [[this.voxels,this.density],[this.gather,this.light]])
        for(let i=0;i<GRID[2];i++){
          this.layer.value=i;
          renderer.setRenderTarget(rt,i);
          pass.render(renderer);
        }
    }finally{
      renderer.setRenderTarget(target,face,mip);
      renderer.autoClear=auto;renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=shadows;
    }
  }
  dispose(){
    this.density.dispose();this.light.dispose();
    for(const q of [this.voxels,this.gather]){q.material.dispose();q.dispose()}
  }
}
