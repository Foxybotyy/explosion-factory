import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {presets} from './fire.js';
import {artwork} from './art.js';
import {seeded} from './src/noise.js';

const assets={};
export async function textures(name) {
  const loader=new T.TextureLoader();
  const load=key=>assets[key]??=loader.loadAsync(artwork[key]).then(tex=>{
    tex.wrapS=T.MirroredRepeatWrapping;
    tex.anisotropy=4;
    return tex;
  });
  return Promise.all([load(name),load('Atlas'),load(name+'Back')]);
}

// Hero compositions. Sky parameters are longitude, horizon, angular scale,
// and exposure. The foreground remains fully navigable.
const shots={
  Nuclear:    {sky:[.234,.388,.456,.212],yaw:.001,pitch:-.074,d:28.65,aim:[0,3.24,0],offset:0,at:2.74},
  Campfire:   {sky:[.599,.444,.736,.59],yaw:.06,pitch:.052,d:4.95,aim:[0,.962,0],offset:.106,at:1.31},
  Explosion:  {sky:[.376,.407,1.,.409],yaw:.026,pitch:.006,d:8.68,aim:[0,1.48,0],offset:0,at:.525},
  Candle:     {sky:[.472,.542,1.12,.33],yaw:.27,pitch:.077,d:2.078,aim:[0,1.223,0],offset:.012,at:1.36},
  Afterburner:{sky:[.50,.39,1.135,.32],yaw:-.324,pitch:.061,d:6.25,aim:[.31,1.42,0],offset:0,at:.87},
  Spectral:   {sky:[.57,.38,.92,.25],yaw:.13,pitch:.095,d:6.11,aim:[0,1.688,0],offset:0,at:1.4},
  Wildfire:   {sky:[.133,.48,1.,.61],yaw:-.43,pitch:.099,d:6.53,aim:[0,.966,0],offset:-.02,at:.82}
};
export function frameCamera(camera,controls,fx,delta=0,multiplier=1){
  const name=fx.preset, shot=shots[name];
  camera.fov=name==='Nuclear'?19.18:39;
  const target=new T.Vector3(...shot.aim);
  const ratio=camera.aspect;
  const portrait=Math.max(1,Math.min(2.4,(name==='Afterburner'||name==='Wildfire'?1.48:name==='Nuclear'?1.27:1.04)/ratio));
  // The studio sets retain their original camera positions at stock sizes.
  // Reframe larger user emitters along their local axis on a camera reset.
  const stock=presets[name],s=fx.settings;
  const dy=Math.max(0,s.height-stock.height);
  const dx=Math.max(0,s.width-stock.width);
  const plumeExtra=name==='Nuclear'?Math.max(0,s.lift-1)*s.height:0;
  const bend=s.wind*s.width-stock.wind*stock.width;
  const jet=name==='Afterburner';
  target.add(new T.Vector3(bend*.21,dy*.48+plumeExtra*.48,0).applyQuaternion(fx.quaternion));
  const horizontal=jet?dy*1.32:dx*1.17+.49*Math.abs(bend)+(name==='Nuclear'?Math.max(0,s.capWidth-1)*s.width:0);
  const vertical=jet?dx*1.17+.49*Math.abs(bend):dy*1.18+plumeExtra;
  const gradient=1/(2*Math.tan(camera.fov*Math.PI/360));
  const extra=gradient*Math.max(vertical,horizontal/ratio);
  const d=(shot.d*portrait+extra)*multiplier;
  const y=shot.yaw+delta;
  const p=name==='Nuclear'?Math.max(shot.pitch,Math.asin((.53-target.y)/d)):shot.pitch;
  camera.position.set(Math.sin(y)*Math.cos(p),Math.sin(p),Math.cos(y)*Math.cos(p)).multiplyScalar(d).add(target);
  camera.setViewOffset(ratio*1000,1000,shot.offset*1000*ratio,0,ratio*1000,1000);
  camera.lookAt(target);
  if(controls) {
    controls.target.copy(target);
    controls.minDistance=d*.33;
    controls.maxDistance=d*2.85;
    controls.minPolarAngle=.20;
    controls.maxPolarAngle=name==='Nuclear'?Math.PI*.5+Math.asin((target.y-.32)/d):1.56;
    controls.update();
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return target;
}

const envGLSL=/* glsl */`
uniform sampler2D pano,reversePano;
uniform float reverseHorizon;
uniform vec4 sky;
vec3 environment(vec3 r,float lod){
  float a=atan(r.x,-r.z);
  float azimuth=reverseHorizon<-.068?a+.38*sin(2.*a)+.082*sin(4.*a):a+(.98/sky.z-1.)*sin(a);
  float u=mod(azimuth*.318309886+sky.x+.5,2.)-.5;
  float v=sky.y+asin(clamp(r.y,-1.,1.))/sky.z;
  float seam=smoothstep(.464,.536,abs(u-.5));
  float fa=clamp(u*.921+.0395,.001,.999);
  float ba=clamp((u<.5?u+1.:u-1.)*.921+.0395,.001,.999);
  float horizon=reverseHorizon*smoothstep(.455,.65,abs(u-.5));
  vec3 front=textureLod(pano,vec2(fa,clamp(v,.003,.997)),lod).rgb;
  vec3 back=textureLod(reversePano,vec2(ba,clamp(v+horizon,.003,.997)),lod).rgb;
  vec3 photo=mix(front,back,seam);
  float pole=1.-smoothstep(.0,.73,max(-v,v-1.));
  return pow(photo,vec3(2.18))*sky.w*mix(.16,1.,pole);
}
`;

const common=/* glsl */`
varying vec3 W, N0, localP;
varying vec2 UV;
uniform float time, watts, glow, flashPower;
uniform vec3 flameColor,lamp,ambient,keyDir,keyColor;
uniform sampler2D atlas;
uniform sampler2D reflected;
uniform mat4 mirrorMatrix;
${envGLSL}
float sq(float v){return v*v;}
float hash(vec2 p) {
  vec3 p3=fract(vec3(p.xyx)*.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p) {
  vec2 i=floor(p), f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
             mix(hash(i+vec2(0,1)),hash(i+vec2(1)),f.x),f.y);
}
float fbm(vec2 p){
  mat2 r=mat2(1.69,-1.31,1.31,1.69);
  return .55*noise(p)+.26*noise(r*p+12.)+.13*noise(r*r*p)+.06*noise(r*r*r*p);
}
vec3 surfaceMap(vec2 p,vec2 corner) {
  vec2 mirrored=1.-abs(mod(p,2.)-1.);
  return texture2D(atlas,.5*corner+.007+.486*mirrored).rgb;
}
vec3 bump(vec3 n,float h) {
  vec3 s=dFdx(W), t=dFdy(W);
  vec3 a=cross(t,n), b=cross(n,s);
  float det=dot(s,a);
  vec3 g=sign(det)*(dFdx(h)*a+dFdy(h)*b);
  return normalize(n-g/max(.0000001,abs(det)));
}
float specular(vec3 n,vec3 v,vec3 l,float exponent) {
  return pow(max(0.,dot(normalize(v+l),n)),exponent);
}
vec3 lightSurface(vec3 c, vec3 n, float gloss, float metal, float ao) {
  vec3 v=normalize(cameraPosition-W);
  vec3 l=lamp-W;
  float d=max(.035,dot(l,l));
  l=normalize(l);
  float exponent=mix(6.,156.,gloss*gloss);
  vec3 lit=flameColor*watts/(3.14159*d+.025);
  vec3 reflectedSky=environment(reflect(-v,n),6.-gloss*3.);
  vec3 diffuse=ambient*(.48+.52*max(n.y,0.))+
     keyColor*max(0.,dot(n,keyDir))+lit*max(0.,dot(n,l));
  vec3 spec=keyColor*specular(n,v,keyDir,exponent)+lit*specular(n,v,l,exponent);
  vec3 sheen=mix(vec3(.042),c,metal);
  float fresnel=pow(1.-max(0.,dot(v,n)),4.);
  vec3 coat=(reflectedSky*(.6+gloss)+spec*(.4+gloss*2.))*mix(sheen,vec3(.74),fresnel*.62);
  return (diffuse*c*(1.-metal*.69)+coat*gloss)*ao;
}
`;

export function sceneKit(scene,fx,stage,maps) {
  const name=fx.preset;
  const shot=shots[name];
  const root=new T.Group();
  root.name=name+' / set';
  scene.add(root);
  const uniforms={
    flashPower:{value:1},
    sky:{value:new T.Vector4(...shot.sky)},pano:{value:maps[0]},reversePano:{value:maps[2]},reverseHorizon:{value:({Nuclear:-.07,Campfire:-.066,Explosion:-.022,Candle:.008,Afterburner:0,Spectral:.018,Wildfire:.006})[name]},atlas:{value:maps[1]},
    time:{value:0},watts:{value:0},glow:{value:0},lamp:{value:new T.Vector3()},
    flameColor:{value:fx.light.color},ambient:{value:new T.Color(.07,.095,.138)},
    keyDir:{value:new T.Vector3(-.62,.74,-.47).normalize()},keyColor:{value:new T.Color(.21,.32,.50)},
    reflected:{value:stage.mirror.texture},mirrorMatrix:{value:new T.Matrix4()}
  };
  const skyMaterial=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:/* glsl */`
      varying vec3 ray;
      void main(){
        vec4 pos=inverse(projectionMatrix)*vec4(position.xy,1.,1.);
        ray=transpose(mat3(viewMatrix))*pos.xyz;
        gl_Position=vec4(position.xy,.99999,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec3 ray;
      ${envGLSL}
      uniform float flashPower;
      uniform float time,watts;
      uniform vec3 lamp,flameColor;
      void main(){
        vec3 rd=normalize(ray);
        vec3 skyColor=environment(rd,.20);
        ${name==='Nuclear'?`
        vec3 dst=lamp-cameraPosition;
        float a=length(normalize(dst)-rd)*length(dst);
        float pulse=exp(-6.3*time)*flashPower;
        float horizon=(.392-sky.y)*sky.z;
        float ground=length(rd-normalize(vec3(dst.x,-cameraPosition.y,dst.z)))*length(dst);
        float sunset=exp2(-abs(horizon-rd.y)*17.);
        skyColor*=vec3(.53,.798,.942)+.24*sunset;
        skyColor+=vec3(.083,.034,.012)*sunset;
        float spill=watts/(watts+15.);
        float spread=exp2(-.146*a*a)*.243+.019*exp2(-.084*a*a);
        vec3 air=mix(flameColor,sqrt(flameColor),.51);
        skyColor+=spill*air*(.61*exp2(-.067*ground*ground)*exp(-.38*time)+spread*(1.-smoothstep(2.,6.,time))+.049*exp2(-32.*rd.y*rd.y)*exp(-time));
        skyColor+=spill*vec3(1.,.84,.66)*pulse*(.21+1.31*exp2(-.043*a*a));
        `:''}
        gl_FragColor=vec4(skyColor,1.);
      }
    `
  });
  const dome=new T.Mesh(new T.PlaneGeometry(2,2),skyMaterial);
  dome.frustumCulled=false;dome.renderOrder=-1000;
  root.add(dome);
  const materials=new Set([skyMaterial]), geometries=new Set([dome.geometry]);
  const random=seeded(6543031);
  function material(code,vertex='',options={}){
    const mat=new T.ShaderMaterial({
      uniforms,side:T.DoubleSide,
      vertexShader:/* glsl */`
        varying vec3 W,N0,localP;
        varying vec2 UV;
        uniform float time;
        void main(){
          UV=uv;
          localP=position;
          vec3 p=position;
          ${vertex}
          W=(modelMatrix*vec4(p,1.)).xyz;
          N0=normalize(transpose(mat3(viewMatrix))*normalMatrix*normal);
          gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);
        }
      `,
      fragmentShader:common+'\nvoid main(){\nvec3 N=normalize(N0)*(gl_FrontFacing?1.:-1.); vec3 V=normalize(cameraPosition-W);\n'+code+'\n}',
      ...options
    });
    if(Array.isArray(mat))mat.forEach(m=>materials.add(m));else materials.add(mat);
    return mat;
  }
  function mesh(geo,mat,parent=root){
    geometries.add(geo);
    if(Array.isArray(mat))mat.forEach(m=>materials.add(m));else materials.add(mat);
    const m=new T.Mesh(geo,mat);
    parent.add(m);
    return m;
  }
  function batch(arr,mat,parent=root){
    const geos=arr.map(g=>g.index?g.toNonIndexed():g);
    const merged=mergeGeometries(geos);
    for(const g of new Set([...arr,...geos]))g.dispose();
    return mesh(merged,mat,parent);
  }
  function update(){
    uniforms.time.value=fx.time;
    uniforms.watts.value=fx.settings.light&&fx.visible?fx.light.intensity:0;
    uniforms.glow.value=fx.settings.power;
    uniforms.flashPower.value=fx.settings.flash??1;
    fx.light.getWorldPosition(uniforms.lamp.value);
    if(stage.reflection){
      const mirror=stage.virtual;
      mirror.updateMatrixWorld();
      uniforms.mirrorMatrix.value.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    }
  }
  function dispose(){
    root.removeFromParent();
    for(const m of materials)m.dispose();
    for(const g of geometries)g.dispose();
  }
  return {random,mesh,material,batch,root,uniforms,shot,dispose,update};
}
