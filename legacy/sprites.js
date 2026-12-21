// Optional offline baking for a 2D game or a particle system. This module
// uses its own camera and a separate emitter so the scene stays untouched.
import * as T from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {FireEffect} from './fire.js';

function frame(fx,camera) {
  const {width:w,height:h,wind,turbulence}=fx.settings;
  const kind=fx.preset, nuclear=kind==='Nuclear', blast=kind==='Explosion', jet=kind==='Afterburner';
  const candle=kind==='Candle', front=kind==='Wildfire';
  // Keep a single pivot and camera through the entire take. The fading
  // outer border catches a few stray sparks that extend past these bounds.
  const tall=nuclear?1.68+1.12*(fx.settings.lift-1):blast?1.7:candle?1.125:jet?1.32:1.52;
  const wide=nuclear?1.43*Math.max(1,fx.settings.capWidth):blast?1.73:candle?.72:jet?1.17:front?1.17:1.14;
  const shift=(nuclear?.57:blast?.39:jet?.64:.51)*wind;
  const m=Math.max(tall*h,w*(wide+Math.abs(wind)*.66+.041*turbulence));
  const focus=new T.Vector3(shift*w*.5,h*(nuclear?.744+.52*(fx.settings.lift-1):blast?.69:candle?.51:jet?.635:.643),0);
  if(jet){
    fx.rotation.z=Math.PI/2;
    focus.applyQuaternion(fx.quaternion);
  }
  const dist=.54*m/Math.tan(camera.fov*Math.PI/360);
  camera.near=dist*.32;
  camera.far=dist*1.7;
  camera.position.copy(focus).add(new T.Vector3(0,blast?.123:.043,1).normalize().multiplyScalar(dist));
  camera.lookAt(focus);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  const o=new T.Vector3().project(camera);
  return {x:o.x*.5+.5,y:.5-o.y*.5};
}

export function finish(texture,second,exposure) {
  return new FullScreenQuad(new T.ShaderMaterial({
    depthTest:false,depthWrite:false,blending:T.NoBlending,toneMapped:false,
    uniforms:{a:{value:texture},b:{value:second},exposure:{value:exposure},blend:{value:0}},
    vertexShader:`varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D a,b;
      uniform float exposure,blend;
      vec4 tap(vec2 p) {
        vec4 x=texture2D(a,p);
        if(blend>0.)x=mix(x,texture2D(b,p),blend);
        return x;
      }
      void main(){
        // Flip Y here for top-to-bottom ImageData after readPixels.
        vec2 uv=vec2(vUv.x,1.-vUv.y);
        vec2 t=vec2(.69)/vec2(textureSize(a,0));
        vec4 core=tap(uv);
        vec4 blur=.25*(tap(uv+t)+tap(uv-t)+tap(uv+vec2(-t.x,t.y))+tap(uv+vec2(t.x,-t.y)));
        vec4 raw=mix(core,blur,.414);
        vec3 x=max(vec3(0.),raw.rgb)*exposure;
        vec3 mapped=clamp((x*(2.51*x+.12))/(x*(2.43*x+.59)+.18),0.,1.);
        vec3 rgb=sRGBTransferOETF(vec4(mapped,1.)).rgb;
        // Use enough coverage to encode an emissive pixel in straight alpha.
        float opacity=clamp(max(raw.a,max(rgb.r,max(rgb.g,rgb.b))),0.,1.);
        float r=max(abs(uv.x-.5),abs(uv.y-.5));
        float pad=1.-smoothstep(.427,.491,r);
        gl_FragColor=vec4(rgb/max(.0001,opacity),opacity*pad);
      }`
  }));
}

/**
 * Render a transparent, straight-alpha PNG source. The returned canvas is
 * detached from the DOM. Save it via canvas.toBlob or pass it to a texture.
 * @param {T.WebGLRenderer} renderer
 * @param {FireEffect} source
 */
export async function bakeSprites(renderer,source,options={}) {
  const {columns=1,size=columns===1?1024:256,exposure=1,onProgress,signal}=options;
  if(![1,4,6,8,16].includes(columns)||![128,256,512,1024,2048].includes(size)||columns*size>4096)
    throw new RangeError('Use 1, 4, 6, 8 or 16 columns and a power-of-two tile from 128 to 2048 px. Maximum sheet size is 4096 px.');
  if(!Number.isFinite(exposure)||exposure<0)throw new RangeError('Invalid exposure');
  if(size>renderer.capabilities.maxTextureSize)throw new RangeError('Texture is too large for this device.');
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=size*columns;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('Could not create a PNG. Try a smaller tile.');
  const pixels=new Uint8Array(size*size*4);
  const image=new ImageData(new Uint8ClampedArray(pixels.buffer),size,size);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(16,1,.01,100);
  const fx=new FireEffect({...source.exportPreset(),loop:false,light:false,steps:Math.max(source.settings.steps,columns===1?156:108)});
  const pivot=frame(fx,camera);
  scene.add(fx);
  const target=type=>new T.WebGLRenderTarget(size,size,{type,depthBuffer:false});
  const a=target(T.HalfFloatType),b=target(T.HalfFloatType),out=target(T.UnsignedByteType);
  const pack=finish(a.texture,b.texture,exposure);
  const blast=Number.isFinite(fx.duration);
  const count=columns*columns,start=source.time,speed=fx.settings.speed;
  const duration=count===1?0:blast?fx.duration:2.4;
  const tile=(time,target)=>{
    renderer.setRenderTarget(target);
    renderer.clear();
    fx.seek(time);
    renderer.render(scene,camera);
  };
  try {
    for(let i=0;i<count;i++){
      signal?.throwIfAborted();
      const state=renderer.getRenderTarget(),auto=renderer.autoClear;
      const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
      try{
        renderer.autoClear=false;
        renderer.setClearColor(0,0);
        const phase=i/count;
        const loop=count>1&&!blast;
        const t=count===1?start:blast?phase*duration:start+(.24+phase)*duration*speed;
        tile(t,a);
        const blend=loop?T.MathUtils.smoothstep(phase,.76,1):0;
        // Dissolve the last quarter into pre-roll in linear light. The next
        // frame after the end is the first frame, one sample interval later.
        if(blend>0)tile(t-duration*speed,b);
        pack.material.uniforms.blend.value=blend;
        renderer.setRenderTarget(out);
        pack.render(renderer);
        renderer.readRenderTargetPixels(out,0,0,size,size,pixels);
        ctx.putImageData(image,(i%columns)*size,Math.floor(i/columns)*size);
      } finally{
        renderer.setRenderTarget(state);
        renderer.autoClear=auto;
        renderer.setClearColor(color,alpha);
      }
      onProgress?.(i+1,count);
      if(i+1<count)await new Promise(r=>requestAnimationFrame(r));
    }
    signal?.throwIfAborted();
    return {canvas,columns,rows:columns,count,size,duration,pivot};
  }finally{
    fx.dispose();
    a.dispose();b.dispose();out.dispose();pack.material.dispose();pack.dispose();
  }
}
