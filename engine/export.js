import * as T from 'three';
import {finish} from '../legacy/sprites.js';
import {restore} from './effect.js';
import {AlphaMovie} from './webm.js';

// Keep an invariant screen pivot for every frame in a take. Single PNGs
// can use a tighter bound for effects which travel out of their start area.
function isolate(e,scale,props,still){
 const c=new T.PerspectiveCamera(33,1,.02,500);
 const def=e.definition;
 const focus=new T.Vector3(),eye=new T.Vector3(0,.086,1);
 const setting=still?e.current:e.settings;
 const extent=key=>still?setting[key]:Math.max(setting[key],...(e.tracks[key]||[]).map(f=>f.value));
 const unit=extent('size'),height=extent('height');
 let span;
 if(def.classic){
   const a=e.emitters[0].settings;
   const jet=e.preset==='Afterburner',nuclear=e.preset==='Nuclear';
   const wind=T.MathUtils.clamp(a.wind+setting.wind,-1,1);
   const lift=nuclear?extent('lift')-1:0;
   focus.y=a.height*(nuclear?.693+.49*lift:e.preset==='Candle'?.51:.615);
   focus.x=a.width*wind*.226;
   if(jet)focus.set(props?-1.42:-a.height*.61,0,0);
   const tall=nuclear?1.77+1.1*lift:e.preset==='Candle'?1.21:1.58;
   const wide=nuclear?1.74*Math.max(1,extent('capWidth')):e.preset==='Explosion'?1.84:1.31;
   span=Math.max(jet&&props?9.2:a.height*tall,a.width*(wide+.45*Math.abs(setting.wind)));
 }else{
   focus.fromArray(def.aim);
   eye.fromArray(def.eye).sub(focus);
   span=eye.length()*.78;
   switch(e.preset){
     case 'Lightning': focus.y=5.07;span=13.57;break;
     case 'FireTornado': focus.y=3.74;span=11.69;break;
     case 'VolcanicEruption': focus.y=4.73;span=props?20.85:15.17;break;
     case 'MeteorImpact': span*=1.34;break;
     case 'VehicleExplosion': focus.y=2.27;span*=1.89;break;

   }
 }
 focus.multiplyScalar(unit);focus.y*=height;
 const d=.53*span*unit*Math.max(1,height)*scale/Math.tan(T.MathUtils.degToRad(c.fov*.5));
 c.far=Math.max(500,d*2.5);c.updateProjectionMatrix();
 c.position.copy(focus).addScaledVector(eye.normalize(),d);c.lookAt(focus);
 c.updateMatrixWorld();
 return c;
}

// Additive materials contribute radiance only. Their geometric quad coverage
// would otherwise produce dark opaque boxes and halos over light backgrounds.
// The final pass derives the required straight alpha from HDR color.
function prepareAlpha(fx){
 fx.traverse(obj=>{
   for(const m of [].concat(obj.material||[]))if(m.blending===T.AdditiveBlending){
     m.blending=T.CustomBlending;
     m.blendEquation=m.blendEquationAlpha=T.AddEquation;
     m.blendSrc=m.premultipliedAlpha?T.OneFactor:T.SrcAlphaFactor;
     m.blendDst=m.blendDstAlpha=T.OneFactor;
     m.blendSrcAlpha=T.ZeroFactor;
   }
 });
}
export async function bake(renderer,source,options={}){
 const {kind='sheet',size=256,columns=8,fps=24,scale=1,includeProps=false,signal,onProgress}=options;
 if(!['sheet','png','webm'].includes(kind)||![128,256,512,1024,2048].includes(size)||
    (kind==='sheet'&&(![2,4,6,8,16].includes(columns)||columns*size>4096))||
    !(Number.isFinite(fps)&&fps>=1&&fps<=60&&Number.isFinite(scale)&&scale>=.25&&scale<=4))throw RangeError('Invalid export settings.');
 const n=kind==='sheet'?columns:1;
 const count=kind==='webm'?Math.round(fps*source.duration):n*n;
 const canvas=document.createElement('canvas');canvas.width=canvas.height=n*size;
 const ctx=canvas.getContext('2d'),movie=kind==='webm'?new AlphaMovie(size,size,fps):null;
 const fx=restore(source.exportPreset()),scene=new T.Scene();
 fx.settings.loop=false;
 prepareAlpha(fx);
 if(kind==='png')fx.seek(source.time);
 const camera=isolate(fx,scale,includeProps,kind==='png');
 scene.add(fx);
 if(includeProps){
   const sky=new T.HemisphereLight(0xf0f7ff,0x292025,1.4),sun=new T.DirectionalLight(0xffe4cc,2.3);
   sun.position.set(-3,5,4);scene.add(sky,sun);
 }
 const origin=new T.Vector3().project(camera);
 const pivot={x:.5+.5*origin.x,y:.5-.5*origin.y};
 const hdr=new T.WebGLRenderTarget(size,size,{type:T.HalfFloatType});
 // Render depth separately so the volume integration stops at the
 // visible hull.
 let depth=null;
 if((includeProps&&fx.ctx.props.children.length)){
   depth=new T.WebGLRenderTarget(size,size);
   depth.depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType);
   scene.traverse(obj=>{
     if(obj.isLight||(obj.material&&!obj.material.transparent&&obj.material.depthWrite))obj.layers.enable(1);
   });
   for(const f of fx.emitters)f.setSceneTextures(depth.depthTexture);
 }
 const out=new T.WebGLRenderTarget(size,size,{depthBuffer:false});
 const pass=finish(hdr.texture,hdr.texture,1);
 const pixels=new Uint8Array(size*size*4);
 const image=new ImageData(new Uint8ClampedArray(pixels.buffer),size,size);
 const r=renderer;
 try{
   for(let i=0;i<count;i++){
     signal?.throwIfAborted();
     const prev=r.getRenderTarget(),old=r.getClearColor(new T.Color()),alpha=r.getClearAlpha(),auto=r.autoClear;
     try{
       r.autoClear=false;r.setClearColor(0,0);
       const time=count===1?source.time:kind==='webm'?i/fps:i/count*fx.duration;
       fx.seek(time);
       fx.ctx.props.visible=includeProps;
       pass.material.uniforms.exposure.value=fx.current.exposure;
       if(depth){
         camera.layers.set(1);r.setRenderTarget(depth);r.clear();r.render(scene,camera);camera.layers.set(0);
       }
       r.setRenderTarget(hdr);r.clear();r.render(scene,camera);
       r.setRenderTarget(out);pass.render(r);
       r.readRenderTargetPixels(out,0,0,size,size,pixels);
     }finally{
       r.setRenderTarget(prev);r.setClearColor(old,alpha);r.autoClear=auto;
     }
     if(movie)await movie.append(image);else ctx.putImageData(image,(i%n)*size,Math.floor(i/n)*size);
     onProgress?.(i+1,count);
     if(count>1)await new Promise(r=>setTimeout(r,0));
   }
   signal?.throwIfAborted();
   const blob=movie?movie.finish():await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
   if(!blob)throw Error('Unable to encode this size.');
   return {blob,pivot,count,size,columns:n,duration:count===1?0:source.duration};
 }finally{
   fx.dispose();hdr.dispose();out.dispose();pass.material.dispose();pass.dispose();
   depth?.dispose();
 }
}
