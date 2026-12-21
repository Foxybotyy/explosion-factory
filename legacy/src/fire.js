import * as T from 'three';
import {takeNoise, dropNoise, takeCells, dropCells} from './noise.js';
import {vertexShader, fragmentShader} from './volume.js';
import {embers, pressure} from './particles.js';
export {vertexShader, fragmentShader};

export const presets = Object.freeze({
  Campfire:   {width:1.72,height:1.96,wind:.11,turbulence:1.04,speed:1,smoke:.35,sparks:164,color:'#ff5b09'},
  Explosion:  {width:4.55,height:3.03,wind:.12,turbulence:1,speed:1,smoke:1,sparks:370,color:'#ff5606'},
  Candle:     {width:.50,height:.88,wind:0,turbulence:.17,speed:.74,smoke:0,sparks:0,color:'#ff982e'},
  Afterburner:{width:1.11,height:4.05,wind:0,turbulence:.94,speed:1.31,smoke:.08,sparks:0,color:'#175aff'},
  Spectral:   {width:1.69,height:2.2,wind:-.08,turbulence:1.35,speed:.72,smoke:.23,sparks:146,color:'#02e9be'},
  Wildfire:   {width:5.45,height:1.94,wind:.47,turbulence:1.16,speed:1.14,smoke:1.3,sparks:420,color:'#ff5909'},
  Nuclear:    {width:7.25,height:5.23,wind:.113,turbulence:1,speed:1,smoke:1,sparks:0,color:'#ff670f',capWidth:1,stemWidth:1,lift:1,flash:1,condensation:true}
});
for (const config of Object.values(presets)) Object.freeze(config);
export const burstDuration=3.6;
export const nuclearDuration=10;
export function effectDuration(preset) {
  return preset==='Explosion'?burstDuration:preset==='Nuclear'?nuclearDuration:Infinity;
}
const limits={
  width:[.001,1e4], height:[.001,1e4], wind:[-1,1], turbulence:[0,2],
  speed:[0,10], smoke:[0,4], power:[0,10], sparks:[0,768], steps:[12,160],
  seed:[0,65535], haze:[0,3], capWidth:[.6,1.28], stemWidth:[.55,1.65], lift:[.6,1.21], flash:[0,1]
};
const flashColor=new T.Color(1,.84,.57);
const flags=['light','loop','shockwave','condensation'];
function settings(input) {
  const clean={};
  for(const key of Object.keys(limits)) {
    const val=input[key];
    if(val===undefined)continue;
    if(!Number.isFinite(val))throw new TypeError('Invalid Cinder parameter '+key);
    const x=T.MathUtils.clamp(val,...limits[key]);
    clean[key]=['steps','sparks','seed'].includes(key)?Math.round(x):x;
  }
  if(input.color!==undefined) {
    if(typeof input.color!=='string'||!/^#[\da-f]{6}$/i.test(input.color))throw new TypeError('Expected a #rrggbb flame color');
    clean.color=input.color;
  }
  for(const key of flags)if(input[key]!==undefined) {
    if(typeof input[key]!=='boolean')throw new TypeError('Expected a boolean for '+key);
    clean[key]=input[key];
  }
  return clean;
}

export class FireEffect extends T.Group {
  constructor({preset='Campfire',...options}={}) {
    super();
    if (typeof preset!=='string'||!Object.hasOwn(presets,preset)) throw new RangeError('Unknown Cinder preset '+preset);
    this.preset=preset;
    this.duration=effectDuration(preset);
    const nuclear=preset==='Nuclear';
    this.name='Cinder / '+preset;
    this.time=0;
    this.disposed=false;
    this.settings={...presets[preset],power:1,steps:nuclear?108:72,light:true,loop:false,seed:0,haze:1,shockwave:true,...settings(options)};
    const mode=Object.keys(presets).indexOf(preset);
    const u=this.uniforms={
      flow:{value:takeNoise()},cells:{value:Number.isFinite(this.duration)?takeCells():null}, tint:{value:new T.Color()}, viewport:{value:new T.Vector2()},
      cloud:{value:new T.Vector4()},cloudShape:{value:new T.Vector4()},
      halfBox:{value:nuclear?new T.Vector3(2.1,.94,1.75):new T.Vector3(1.65,.90,1.28)},
      useDepth:{value:false},useColor:{value:false},sceneDepth:{value:null},sceneColor:{value:null},
      directDisplay:{value:false},zNear:{value:.01},zFar:{value:100}
    };
    for (const key of ['t','power','rough','wind','smoke','steps','seed','haze'])u[key]={value:0};
    const shader=new T.ShaderMaterial({
      name:'Cinder '+preset,defines:{MODE:mode},uniforms:u,vertexShader,fragmentShader,
      transparent:true,premultipliedAlpha:true,depthWrite:false
    });
    const half=u.halfBox.value;
    this.volume=new T.Mesh(new T.BoxGeometry(2*half.x,2*half.y,2*half.z).translate(0,half.y,0),shader);
    this.volume.name='Cinder / volume';
    this.particles=embers(u,mode);
    this.light=new T.PointLight();
    this.add(this.volume,this.particles,this.light);
    if(Number.isFinite(this.duration)) {
      this.ring=pressure(u,mode);
      this.add(this.ring);
    }
    const eye=new T.Vector3(), viewport=new T.Vector4();
    // Use the exit face with a depth prepass or from inside the volume.
    // In a simple single-pass scene the near face preserves hardware Z.
    this.volume.onBeforeRender=(renderer,scene,camera)=>{
      const material=this.volume.material;
      this.volume.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld));
      const inside=Math.abs(eye.x)<half.x && Math.abs(eye.z)<half.z && eye.y>=0 && eye.y<2*half.y;
      material.side=u.useDepth.value||inside?T.BackSide:T.FrontSide;
      u.directDisplay.value=renderer.getRenderTarget()===null;
      u.zNear.value=camera.near;
      u.zFar.value=camera.far;
    };
    this.particles.onBeforeRender=(renderer,scene,camera)=>{
      renderer.getCurrentViewport(viewport);
      u.viewport.value.set(viewport.z,viewport.w);
      u.zNear.value=camera.near;
      u.zFar.value=camera.far;
    };
    if(this.ring)this.ring.onBeforeRender=(renderer,scene,camera)=>{
      u.zNear.value=camera.near;
      u.zFar.value=camera.far;
    };
    this.configure();
  }
  // Supply a linear HDR color texture and standard WebGL depth from the
  // opaque pass. Neither texture may be attached to the current render target.
  setSceneTextures(depth=null,color=null) {
    const u=this.uniforms;
    u.useDepth.value=!!depth;
    u.useColor.value=!!color;
    u.sceneDepth.value=depth;
    u.sceneColor.value=color;
    this.volume.material.depthTest=!depth;
    this.particles.material.depthTest=!depth;
    if(this.ring)this.ring.material.depthTest=!depth;
    return this;
  }
  configure(patch={}) {
    const s=Object.assign(this.settings,settings(patch)),u=this.uniforms;
    u.tint.value.set(s.color);
    this.light.color.copy(u.tint.value);
    u.rough.value=s.turbulence;
    for(const key of ['wind','power','smoke','steps','haze','seed'])u[key].value=s[key];
    this.volume.scale.set(s.width*.5,s.height,this.preset==='Wildfire'?s.width*.386:s.width*.5);
    this.particles.scale.copy(this.volume.scale);
    this.particles.geometry.instanceCount=s.sparks;
    this.particles.visible=s.sparks>0;
    this.light.visible=s.light;
    return this.seek(this.time);
  }
  seek(seconds) {
    if (!Number.isFinite(seconds))throw new TypeError('Expected a finite time');
    const s=this.settings, blast=Number.isFinite(this.duration);
    const age=Math.max(0,seconds);
    const t=this.time=this.uniforms.t.value=blast&&s.loop?age%this.duration:age;
    if(blast)this.visible=t<this.duration;
    const a=t+s.seed;
    const flutter=.97+.072*Math.sin(17*a)+.073*Math.sin(8.43*a)+.06*Math.cos(23.36*a);
    this.light.position.set(s.wind*s.width*.09,s.height*(blast?.14+.26*t:.245),0);
    let scale=flutter;
    if(this.preset==='Nuclear') {
      // This is an art-directed animation clock. All layers use the same
      // progression, so scrubbing and re-triggering produce the same frame.
      const k=Math.min(t,this.duration);
      const rise=(.32*(1-Math.exp(-1.55*k))+.63*(1-Math.exp(-.584*k)))*s.lift;
      const y=.028+rise;
      const radius=.046+.434*(1-Math.exp(-2.7*k))+.504*(1-Math.exp(-.49*k));
      const roll=T.MathUtils.smoothstep(k,.29,2.78);
      const fade=1-T.MathUtils.smoothstep(k,7.18,this.duration);
      const u=this.uniforms;
      u.cloud.value.set(y,radius,roll,fade);
      u.cloudShape.value.set(s.capWidth,s.stemWidth,s.condensation?1:0,s.flash);
      this.light.position.set(s.wind*s.width*.30*y, s.height*y*.86,0);
      const flare=Math.exp(-6.7*k);
      const entry=s.flash+(1-s.flash)*T.MathUtils.smoothstep(k,0,.81);
      this.light.color.copy(u.tint.value).lerp(flashColor,.86*flare*s.flash);
      scale=fade*entry*(s.flash*(28*flare+8.7*Math.exp(-1.57*k))+3.3*Math.exp(-.24*k)*(1-T.MathUtils.smoothstep(k,3.41,6.9)));
      this.ring.visible=s.shockwave && k<3.3;
      this.ring.scale.setScalar(s.width*(.013+1.85*(1-Math.exp(-.82*k))));
    } else if(blast) {
      scale=6.8*Math.exp(-3.08*t)+14.*Math.exp(-24*t);
      this.ring.visible=s.shockwave && t<.94;
      this.ring.scale.setScalar(s.width*(.01+1.61*(1.-Math.exp(-3.62*t))));
    } else if(this.preset==='Candle') {
      scale=.38+.03*(flutter-1);
    } else if(this.preset==='Afterburner') {
      scale=.64+.28*(flutter-1);
    }
    this.light.intensity=scale*s.power*s.width*s.height;
    return this;
  }
  update(dt){return this.seek(this.time+dt*this.settings.speed)}
  trigger(){return this.seek(0)}
  exportPreset(){return {preset:this.preset,...this.settings}}
  dispose() {
    if(this.disposed)return;
    this.disposed=true;
    this.dispatchEvent({type:'dispose'});
    this.removeFromParent();
    for (const o of [this.volume,this.particles,this.ring]) {
      if(o) {o.geometry.dispose();o.material.dispose()}
    }
    this.light.dispose();
    this.setSceneTextures();
    if(Number.isFinite(this.duration))dropCells();
    dropNoise();
  }
}
