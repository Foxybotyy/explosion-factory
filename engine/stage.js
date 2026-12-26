import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {FireStage} from '../legacy/stage.js';
import {bakeMaterial} from '../legacy/src/surround.js';

function pass(uniforms,code){
  return new FullScreenQuad(new T.ShaderMaterial({
    uniforms,blending:T.NoBlending,depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 v; void main(){ v=uv;gl_Position=vec4(position.xy,0.,1.); }',
    fragmentShader:'varying vec2 v; uniform sampler2D frame,history,meter; uniform float dt,blur,warp,clock,adapt,glare; uniform vec2 source;\n'+code
  }));
}
const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false});
export class CinderStage extends FireStage{
 constructor(renderer,scene,camera,layer=29){
   super(renderer,scene,camera,layer);
   this.rigs=new Set();
   this.frames=[target(),target()];
   this.meters=[target(),target()];
   this.u={frame:{value:this.composite.texture},history:{value:null},meter:{value:null},source:{value:new T.Vector2(.5,.5)}};
   for(const k of ['dt','blur','warp','clock','adapt','glare'])this.u[k]={value:0};
   this.measure=pass(this.u,`
     void main(){
       float lum=0.;
       for(int i=0;i<6;i++)for(int j=0;j<6;j++){
         vec3 p=min(texture2D(frame,(vec2(float(i),float(j))+.5)/6.).rgb,vec3(200.));
         lum+=log(.008+dot(max(p,vec3(0.)),vec3(.2126,.7152,.0722)))/36.;
       }
       float goal=clamp(pow(.059/exp(lum),.29),.42,1.25);
       float last=texture2D(meter,vec2(.5)).r;
       if(!(goal>0.))goal=1.;
       if(!(last>0.))last=goal;
       float adjust=mix(last,goal,1.-exp(-dt*(last>goal?5.5:1.55)));
       gl_FragColor=vec4(vec3(mix(1.,adjust,adapt)),1.);
     }`);
   this.lens=pass(this.u,`
     void main(){
       vec2 dir=v-source;
       vec2 aspect=vec2(float(textureSize(frame,0).x)/float(textureSize(frame,0).y),1.);
       float radius=length(dir);
       float falloff=exp(-6.7*radius*radius);
       vec2 flow=dir*falloff*warp*(.16+.034*sin(radius*41.-clock*13.));
       vec2 uv=clamp(v+flow,0.,1.);
       float iris=texture2D(meter,vec2(.5)).x;
       vec3 col=max(texture2D(frame,uv).rgb,vec3(0.));
       if(blur>0.){
         for(int j=1;j<=4;j++)col+=max(texture2D(frame,clamp(uv-flow*float(j)*.25*blur,0.,1.)).rgb,vec3(0.));
         col*=.2;
         vec3 old=texture2D(history,v).rgb;
         col=mix(col*iris,min(old,col*iris*2.5+.12),blur);
       }else col*=iris;
       float near=dot(dir*aspect,dir*aspect);
       float streak=exp(-abs(dir.y)*90.-dir.x*dir.x*9.);
       col*=1.+glare*(1.4+4.5*exp(-6.*near));
       col+=glare*(1.3*exp(-60.*near)+.14*exp(-8.*near)+streak*.16)*vec3(1.,.86,.66);
       gl_FragColor=vec4(col,1.);
     }`);
   this.resetHistory();this.setSize(this.composite.width,this.composite.height);
   this.pos=new T.Vector3();this.savedPosition=new T.Vector3();this.rotation=new T.Quaternion();
   this.frameMs=0;this.framesSeen=0;this.autoScale=1;
 }
 add(f){if(f?.ctx){f.bind(this);return this}return super.add(f)}
 remove(f){if(f?.ctx){if(f.stage===this)f.unbind();return this}return super.remove(f)}
 resetHistory(){this.fresh=true}
 async prepare(effect){
   const r=this.renderer,c=this.camera,s=this.scene,mask=c.layers.mask,target=r.getRenderTarget(),bg=s.background,flat=new T.PlaneGeometry();
   const near=[],glow=[],grids=[this.shade.quad.material,bakeMaterial];
   for(const f of effect.emitters??[effect]){
     if(f.volume)f.volume.material.side=T.BackSide;
     if(!f.lightVolume)continue;
     f.lightVolume.match();
     grids.push(f.lightVolume.voxels.material,f.lightVolume.gather.material);
   }
   effect.traverse(o=>{if(o.material)(o.layers.isEnabled(this.layer)?glow:near).push(o)});
   const pass=(list,rt,scene)=>{
     const group=new T.Group();
     group.traverse=visit=>list.forEach(visit);
     r.setRenderTarget(rt);
     return r.compileAsync(group,c,scene);
   };
   const jobs=[pass(grids.map(m=>new T.Mesh(flat,m)),this.composite,new T.Scene())];
   try{
     c.layers.disable(this.layer);
     jobs.push(pass(near,this.opaque,s));
     s.background=null;c.layers.set(this.layer);
     jobs.push(pass(glow,this.composite,s));
   }finally{
     c.layers.mask=mask;s.background=bg;r.setRenderTarget(target);
   }
   await Promise.all(jobs);
   flat.dispose();
   return this;
 }
 setSize(w,h){
   super.setSize(w,h);if(!this.frames)return;
   for(const rt of this.frames)rt.setSize(w,h);
   this.resetHistory();
 }
 adapt(seconds){
   if(!(seconds>0)||seconds>1.5)return;
   this.frameMs+=seconds;this.framesSeen++;
   if(this.frameMs<.85)return;
   const fps=this.framesSeen/this.frameMs;this.frameMs=this.framesSeen=0;
   const change=fps<26?-1:fps>51?1:0;let adjusted=false;
   if(!change)return;
   for(const fx of this.rigs)if(fx.quality==='auto'){
     const step=T.MathUtils.clamp(fx.settings.steps+change*12,32,108);
     if(step!==fx.settings.steps)fx.configure({steps:step});
     adjusted=true;
   }
   if(adjusted)this.autoScale=T.MathUtils.clamp(this.autoScale+change*.09,.47,1);
 }
 preFinish(){
   const [prev,next]=this.frames,[last,now]=this.meters;
   const r=this.renderer,u=this.u;
   u.meter.value=last.texture;u.history.value=prev.texture;
   r.setRenderTarget(now);this.measure.render(r);
   u.meter.value=now.texture;
   r.setRenderTarget(next);this.lens.render(r);
   this.finish.material.uniforms.frame.value=next.texture;
   this.frames.reverse();this.meters.reverse();this.fresh=false;
 }
 render(target=null,dt=1/60){
   const camera=this.camera,u=this.u;
   let focus=null,max=-1;
   for(const rig of this.rigs){
     if(!rig.visible)continue;
     const strength=Math.abs(rig.ctx.warp)+rig.ctx.shake;
     if(strength>max){focus=rig;max=strength}
     rig.audio.update(camera);
   }
   const settings=focus?.current,oldExposure=this.exposure;
   const t=focus?.time||0,ctx=focus?.ctx;
   u.clock.value=t;u.dt.value=this.fresh?6:Math.min(.2,Math.max(.001,dt));
   u.adapt.value=settings?.autoExposure?1:0;
   u.blur.value=this.fresh?0:settings?.blur??0;
   u.warp.value=ctx?ctx.warp*settings.distortion:0;
   this.exposure*=settings?.exposure??1;
   this.rotation.copy(camera.quaternion);this.savedPosition.copy(camera.position);
   u.glare.value=ctx?.glare??0;
   try{
     if(focus){
       this.pos.copy(ctx.optical);ctx.root.localToWorld(this.pos);
       camera.updateMatrixWorld();this.pos.project(camera);
       u.source.value.set(.5+.5*this.pos.x,.5+.5*this.pos.y);
       const amplitude=.036*Math.min(2.8,settings.shake*ctx.shake);
       const lateral=Math.sin(49*t+.87)+.41*Math.sin(113*t-.67);
       const vertical=Math.sin(63*t-.43)+.34*Math.sin(99*t+.7);
       camera.translateX(.39*amplitude*lateral);
       camera.translateY(-.34*amplitude*vertical);
       camera.translateZ(1.27*amplitude*(.84+.31*Math.sin(26.7*t)));
       camera.rotateX(amplitude*vertical);
       camera.rotateY(amplitude*.68*lateral);
       camera.rotateZ(amplitude*.59*(Math.sin(t*38.3)+.31*Math.sin(t*92)));
     }
     super.render(target);
   }finally{
     camera.position.copy(this.savedPosition);camera.quaternion.copy(this.rotation);camera.updateMatrixWorld();
     this.exposure=oldExposure;
   }
 }
 dispose(){
   for(const rig of [...this.rigs])rig.unbind();
   for(const rt of [...this.frames,...this.meters])rt.dispose();
   for(const p of [this.measure,this.lens]){p.material.dispose();p.dispose()}
   super.dispose();
 }
}
