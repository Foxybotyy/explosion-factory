import * as T from 'three';

// A drop sweeps a fixed-height cycle and spends the last tenth splashing.
// Time is absolute so queued GPU readbacks cannot accumulate drift.
const kernel=/* wgsl */`
struct Impact { p: vec4f, v: vec4f };
@group(0) @binding(0) var<storage,read> seeds: array<vec4f>;
@group(0) @binding(1) var<storage,read_write> state: array<Impact>;
@group(0) @binding(2) var<uniform> env: vec4f;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) id: vec3u) {
  let i=id.x;
  if (i>=arrayLength(&seeds)) { return; }
  let s=seeds[i];
  let scale=env.z;
  let freq=.86+s.w*.68;
  let u=fract(env.x*freq+s.y);
  let q=min(1.,u/.89);
  let splash=max(0.,(u-.89)/.11);
  let a=s.x*45.+q*1.37+s.z*17.+.8*env.x;
  let gust=sin(a);
  let dx=env.y*(.136+.076*s.w)+.012*gust;
  let dz=.009*cos(a);
  let x=s.x+dx*(q-.5);
  let z=s.z+dz*q;
  let y=.48*(1.-q)+splash*(1.-splash)*.021;
  let spread=vec2f(cos(s.z*92.),sin(s.z*92.))*splash*.009;
  let p=vec3f(fract(x)-.5+spread.x,y,fract(z)-.5+spread.y)*scale;
  let length=.006+.011*s.w;
  var trail=vec3f(dx,-.48,dz)*length*scale;
  if(splash>0.) { trail=vec3f(spread.x,(1.-2.*splash)*.018,spread.y)*scale*.104; }
  state[i].p=vec4f(p,s.w);
  state[i].v=vec4f(trail,splash);
}
`;

function simulate(data,seeds,t,wind,span){
  for(let i=0,k=0;i<seeds.length;i+=4,k+=8){
    const sx=seeds[i],sz=seeds[i+2],speed=seeds[i+3];
    const u=(t*(.86+.68*speed)+seeds[i+1])%1;
    const q=Math.min(1,u/.89),p=Math.max(0,(u-.89)/.11);
    const a=sx*45+q*1.37+sz*17+.8*t;
    const dx=wind*(.136+.076*speed)+.012*Math.sin(a),dz=.009*Math.cos(a);
    const x=sx+dx*(q-.5),z=sz+dz*q;
    const ex=Math.cos(sz*92)*p*.009,ez=Math.sin(sz*92)*p*.009;
    const l=(.006+.011*speed)*span;
    data[k]=(x-Math.floor(x)-.5+ex)*span;
    data[k+1]=(.48*(1-q)+p*(1-p)*.021)*span;
    data[k+2]=(z-Math.floor(z)-.5+ez)*span;
    data[k+3]=speed;
    data[k+4]=p>0 ? ex*span*.104 : dx*l;
    data[k+5]=p>0 ? (1-2*p)*.018*span*.104 : -.48*l;
    data[k+6]=p>0 ? ez*span*.104 : dz*l;
    data[k+7]=p;
  }
}

async function computeDevice(seeds){
  const adapter=await globalThis.navigator?.gpu?.requestAdapter({powerPreference:'high-performance'});
  if(!adapter)return null;
  const device=await adapter.requestDevice();
  try{
    const mod=device.createShaderModule({label:'Cinder rain advection',code:kernel});
    const errors=(await mod.getCompilationInfo()).messages.filter(m=>m.type==='error');
    if(errors.length)throw Error(errors.map(e=>e.message).join('\n'));
    const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module:mod, entryPoint:'main'}});
    const size=seeds.byteLength*2;
    const alloc=(size,usage)=>device.createBuffer({size,usage});
    const source=alloc(seeds.byteLength,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST);
    const dest=alloc(size,GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC);
    const env=alloc(16,GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST);
    const staging=alloc(size,GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ);
    device.queue.writeBuffer(source,0,seeds);
    const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
      entries:[source,dest,env].map((buffer,binding)=>({binding,resource:{buffer}}))});
    return {
      device,
      async evaluate(t,wind,span,receive){
        device.queue.writeBuffer(env,0,new Float32Array([t,wind,span,0]));
        const encoder=device.createCommandEncoder();
        const pass=encoder.beginComputePass();
        pass.setPipeline(pipeline);
        pass.setBindGroup(0,group);
        pass.dispatchWorkgroups(Math.ceil(seeds.length/256));
        pass.end();
        encoder.copyBufferToBuffer(dest,0,staging,0,size);
        device.queue.submit([encoder.finish()]);
        await staging.mapAsync(GPUMapMode.READ);
        try{receive(new Float32Array(staging.getMappedRange()))}
        finally{staging.unmap()}
      }
    };
  }catch(err){device.destroy();throw err}
}

export class RainField extends T.Mesh {
  constructor(count,span,rng){
    const geo=new T.InstancedBufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));
    geo.setIndex([0,1,2,0,2,3]);
    const stream=new T.InstancedInterleavedBuffer(new Float32Array(count*8),8).setUsage(T.DynamicDrawUsage);
    geo.setAttribute('drop',new T.InterleavedBufferAttribute(stream,4,0));
    geo.setAttribute('trail',new T.InterleavedBufferAttribute(stream,4,4));
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:/* glsl */`
        attribute vec4 drop,trail;
        varying vec2 coord;
        varying float strength;
        void main(){
          vec4 eye=modelViewMatrix*vec4(drop.xyz,1.);
          vec3 dir=mat3(modelViewMatrix)*trail.xyz;
          vec2 ortho=normalize(vec2(-dir.y,dir.x)+vec2(.00001));
          eye.xyz-=dir*position.y;
          eye.xy+=ortho*position.x*(.0018+.00069*abs(eye.z));
          coord=position.xy;
          strength=(.104+.35*drop.w)*smoothstep(.6,2.4,-eye.z);
          if(trail.w>0.)strength*=2.2*(1.-trail.w);
          gl_Position=projectionMatrix*eye;
        }`,
      fragmentShader:/* glsl */`
        varying vec2 coord;
        varying float strength;
        void main(){
          float a=(1.-abs(coord.x))*strength*pow(1.-coord.y,.85);
          gl_FragColor=vec4(vec3(.48,.675,.912),a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    super(geo,mat);
    this.name='Cinder • Rain';
    this.frustumCulled=false;
    this.renderOrder=12;
    this.visible=false;
    this.count=count;
    this.span=span;
    this.stream=stream;
    this.seeds=Float32Array.from({length:count*4},rng);
    this.versionId=0;
    this.disposed=false;
    this.gpu=null;
    this.gpuError=null;
    this.outputReady=false;
  }
  async enableWebGPU(){
    if(this.gpu||this.disposed)return !!this.gpu;
    if(!this.initializing)this.initializing=this.connect().finally(()=>{this.initializing=null});
    return this.initializing;
  }
  async connect(){
    try{
      const gpu=await computeDevice(this.seeds);
      if(!gpu)return false;
      if(this.disposed){gpu.device.destroy();return false}
      this.gpu=gpu;
      this.gpuError=null;
      gpu.device.lost.then(info=>{
        if(this.gpu===gpu){this.gpu=null;this.gpuError=info.message}
      });
      return true;
    }catch(err){this.gpuError=String(err);return false}
  }
  update(t,wind,rain){
    this.visible=rain>0;
    this.geometry.instanceCount=Math.round(this.count*rain);
    if(!this.visible)return;
    if(!this.gpu || !this.outputReady)this.cpu(t,wind);
    if(this.gpu){
      // Keep only the latest pending sample so a slow adapter cannot stall
      // a WebGL game or build an unbounded queue of staging transfers.
      if(this.job)this.queued=[t,wind];
      else this.dispatch(t,wind);
    }
  }
  cpu(t,wind){
    simulate(this.stream.array,this.seeds,t,wind,this.span);
    this.stream.needsUpdate=true;
    this.outputReady=true;
  }
  dispatch(t,wind){
    const gpu=this.gpu,version=this.versionId;
    this.job=gpu.evaluate(t,wind,this.span,arr=>{
      if(!this.disposed&&version===this.versionId){
        this.stream.array.set(arr);
        this.stream.needsUpdate=true;
      }
    }).catch(err=>{
      this.gpuError=String(err);
      if(this.gpu===gpu){
        this.gpu=null;gpu.device.destroy();
        if(!this.disposed&&version===this.versionId)this.cpu(t,wind);
      }
    }).finally(()=>{
      this.job=null;
      const next=this.queued;
      this.queued=null;
      if(next&&!this.disposed){
        if(this.gpu)this.dispatch(...next);else this.cpu(...next);
      }
    });
  }
  reset(){
    this.versionId++;
    this.queued=null;
    this.outputReady=false;
    this.visible=false;
  }
  async ready(){while(this.job)await this.job}
  dispose(){
    this.disposed=true;
    this.gpu?.device.destroy();this.gpu=null;
    this.removeFromParent();this.geometry.dispose();this.material.dispose();
  }
}
