import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {readLights} from './src/lightVolume.js';
import {SmokeShade,setAmbience} from './src/surround.js';

const quadVertex=`
varying vec2 vUv;
void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}
`;

function quad(uniforms,main) {
  return new FullScreenQuad(new T.ShaderMaterial({
    uniforms,vertexShader:quadVertex,
    fragmentShader:'varying vec2 vUv; uniform sampler2D frame;\n'+main,
    depthTest:false,depthWrite:false,blending:T.NoBlending
  }));
}
function target(w,h,withDepth=false) {
  const rt=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:withDepth});
  if(withDepth) rt.depthTexture=new T.DepthTexture(w,h,T.UnsignedIntType);
  return rt;
}

const seen=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true};
const parts=fx=>[fx.volume,fx.particles,fx.ring,fx.wave,fx.shadow];

export class FireStage {
  constructor(renderer,scene,camera,layer=29){
    if(!Number.isInteger(layer)||layer<1||layer>31)throw new RangeError('Reserve a layer from 1 to 31 for Cinder.');
    if(!camera.isPerspectiveCamera&&!camera.isOrthographicCamera)throw new TypeError('Use a PerspectiveCamera or OrthographicCamera.');
    if(!renderer.getContext().getExtension('EXT_color_buffer_float'))throw new Error('FireStage requires floating-point render targets.');
    this.renderer=renderer;
    this.scene=scene;
    this.camera=camera;
    this.layer=layer;
    this.bloom=true;
    this.exposure=1;
    this.vignette=.26;
    this.lighting=null;
    this.obstacles=null;
    this.smokeShadows=true;
    this.shade=new SmokeShade();
    this.effects=new Set();
    this.savedLayers=new WeakMap();
    this.onEffectDispose=event=>this.remove(event.target);
    this.savedColor=new T.Color();
    this.opaque=target(1,1,true);
    const gl=renderer.getContext();
    const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,gl.RGBA16F,gl.SAMPLES);
    this.supportedSamples=[0,...(samples??[])].filter(v=>v<=4);
    this.multisampling=0;
    this.composite=target(1,1);
    this.mirror=target(1,1);
    this.backdrop=target(1,1);
    this.reflection=false;
    this.shine=new UnrealBloomPass(new T.Vector2(1,1),.143,.39,.85);
    this.copy=quad({frame:{value:this.opaque.texture}},'void main(){vec3 c=texture2D(frame,vUv).rgb;c=vec3(c.r>=0.?c.r:0.,c.g>=0.?c.g:0.,c.b>=0.?c.b:0.);gl_FragColor=vec4(min(c,vec3(900.)),texture2D(frame,vUv).a);}');
    this.finish=quad({
      frame:{value:this.composite.texture},exposure:{value:1},vignette:{value:.26}
    },`
      uniform float exposure,vignette;
      void main(){
        vec2 v=2.*vUv-1.;
        float corner=smoothstep(.12,1.68,dot(v,v));
        vec2 t=vec2(.74)/vec2(textureSize(frame,0));
        vec3 sharp=texture2D(frame,vUv).rgb;
        vec3 cornerMean=.25*(texture2D(frame,vUv+t).rgb+texture2D(frame,vUv-t).rgb+
           texture2D(frame,vUv+vec2(t.x,-t.y)).rgb+texture2D(frame,vUv+vec2(-t.x,t.y)).rgb);
        vec3 x=max(vec3(0.),mix(sharp,cornerMean,.42))*exposure*(1.-vignette*corner);
        vec3 c=(x*(2.51*x+vec3(.12)))/(x*(2.43*x+vec3(.59))+vec3(.18));
        c=clamp(c,0.,1.);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=(grain-.5)*.012;
      }
    `);
    this.virtual=camera.clone();
    this.normal=new T.Vector3();
    const size=renderer.getDrawingBufferSize(new T.Vector2());
    this.setSize(size.x,size.y);
  }
  add(effect) {
    if(effect.disposed)throw new Error('Cannot register a disposed effect.');
    if(this.effects.has(effect))return this;
    for(const o of parts(effect))if(o){
      this.savedLayers.set(o,o.layers.mask);
      o.layers.set(this.layer);
    }
    effect.addEventListener('dispose',this.onEffectDispose);
    this.effects.add(effect);
    return this;
  }
  remove(effect) {
    if(this.effects.delete(effect)){
      effect.removeEventListener('dispose',this.onEffectDispose);
      for(const o of parts(effect))if(o){
        o.layers.mask=this.savedLayers.get(o);
        this.savedLayers.delete(o);
      }
      effect.setSceneTextures();
      effect.stageLighting=effect.stageObstacles=null;
    }
    return this;
  }
  set samples(value){
    const n=Math.max(0,...this.supportedSamples.filter(x=>x<=value));
    if(n===this.multisampling)return;
    this.multisampling=this.opaque.samples=n;
    this.opaque.dispose();
  }
  get samples(){return this.multisampling}
  setSize(w,h){
    if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)throw new RangeError('Use positive integer pixel dimensions.');
    this.opaque.setSize(w,h);
    this.composite.setSize(w,h);
    this.backdrop.setSize(w,h);
    this.shine.setSize(w,h);
    this.mirror.setSize(Math.max(2,Math.ceil(w/3)),Math.max(2,Math.ceil(h/3)));
  }
  mirrorFire(){
    const {camera,virtual,renderer,scene}=this;
    virtual.copy(camera,false);
    camera.getWorldPosition(virtual.position);
    virtual.position.y*=-1;
    camera.getWorldDirection(this.normal);
    this.normal.y*=-1;
    this.normal.add(virtual.position);
    virtual.up.set(0,-1,0);
    virtual.lookAt(this.normal);
    virtual.layers.set(this.layer);
    for(const fx of this.effects) {
      fx.setSceneTextures();
      fx.uniforms.steps.value=32;
    }
    renderer.setRenderTarget(this.mirror);
    renderer.setClearColor(0x000000,0);
    renderer.clear();
    renderer.render(scene,virtual);
  }
  render(output=null) {
    const {renderer:r,scene:s,camera:c}=this;
    const mask=c.layers.mask, auto=r.autoClear, bg=s.background;
    const saved=r.getRenderTarget(), oldColor=r.getClearColor(this.savedColor), oldAlpha=r.getClearAlpha();
    const lighting=this.lighting||readLights(s,r);
    setAmbience(lighting);
    for(const fx of this.effects){fx.stageLighting=lighting;fx.stageObstacles=this.obstacles}
    try {
      r.autoClear=false;
      if(this.reflection){s.background=null;this.mirrorFire();s.background=bg}
      c.layers.disable(this.layer);
      r.setRenderTarget(this.opaque);
      r.setClearColor(oldColor,oldAlpha);
      r.clear();
      r.render(s,c);
      r.setRenderTarget(this.composite);
      this.copy.render(r);
      let behind=this.opaque;
      if(this.smokeShadows&&lighting&&c.isPerspectiveCamera)for(const fx of this.effects)if(fx.lightVolume&&seen(fx)&&(fx.settings.shadow||!fx.shadow)){
        fx.illuminate(r,s);
        r.setRenderTarget(this.composite);
        this.shade.draw(r,c,this.opaque.depthTexture,fx,fx.lighting||lighting);
        if(fx.shadow)fx.shadow.visible=false;
        behind=this.backdrop;
      }
      if(behind===this.backdrop){
        const frame=this.copy.material.uniforms.frame;
        frame.value=this.composite.texture;
        r.setRenderTarget(behind);
        this.copy.render(r);
        frame.value=this.opaque.texture;
        r.setRenderTarget(this.composite);
      }
      s.background=null;
      c.layers.set(this.layer);
      for (const fx of this.effects) {
        fx.uniforms.steps.value=fx.settings.steps;
        fx.setSceneTextures(this.opaque.depthTexture,behind.texture);
      }
      r.render(s,c);
      if (this.bloom)this.shine.render(r,null,this.composite);
      this.preFinish?.();
      this.finish.material.uniforms.exposure.value=this.exposure;
      this.finish.material.uniforms.vignette.value=this.vignette;
      r.setRenderTarget(output);
      this.finish.render(r);
    } finally {
      r.setRenderTarget(saved);
      r.autoClear=auto;
      r.setClearColor(oldColor,oldAlpha);
      s.background=bg;
      c.layers.mask=mask;
    }
  }
  dispose(){
    for(const fx of this.effects)this.remove(fx);
    this.shade.dispose();
    for(const t of [this.opaque,this.composite,this.mirror,this.backdrop,this.shine])t.dispose();
    for(const q of [this.finish,this.copy]){q.material.dispose();q.dispose()}
  }
}
