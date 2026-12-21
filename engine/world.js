import * as T from 'three';
import {RainField} from './worldRain.js';
import {Rupture} from './worldFracture.js';
import {SurfaceSystem} from './worldSurface.js';

function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
function scalar(value,key,min,max){
  if(!Number.isFinite(value))throw new TypeError('Expected finite '+key);
  return T.MathUtils.clamp(value,min,max);
}
function position(p){
  if(!p?.isVector3||![p.x,p.y,p.z].every(Number.isFinite))throw new TypeError('Expected a finite THREE.Vector3');
  return p;
}
function checkMesh(mesh){
  if(!mesh?.isMesh||!mesh.geometry?.attributes?.position||mesh.isInstancedMesh||mesh.isBatchedMesh)
    throw new TypeError('Use a single triangle mesh with a position attribute');
}

// This layer owns its simulation and generated geometry. It never takes
// ownership of a game model's geometry, textures or materials.
export class FireWorld extends T.Group {
  constructor({seed=1,cellSize=.34,groundY=0,maxChunks=36,rainDrops=6144,rainSpan=22,contactShadows=true}={}){
    super();
    this.name='Cinder • Destruction and atmosphere';
    this.seed=scalar(seed,'seed',0,0xffffffff)>>>0;
    this.cellSize=scalar(cellSize,'cellSize',.05,8);
    this.groundY=scalar(groundY,'groundY',-1e5,1e5);
    this.maxChunks=Math.round(scalar(maxChunks,'maxChunks',2,128));
    this.rainDrops=Math.round(scalar(rainDrops,'rainDrops',64,65536));
    this.contactShadows=Boolean(contactShadows);
    this.rainSpan=scalar(rainSpan,'rainSpan',.2,2000);
    this.random=random(this.seed);
    this.time=0;this.pending=0;
    this.wind=0;this.rain=0;this.wet=0;
    this.lastAffected=0;
    this.disposed=false;
    this.ruptures=new Map();
    this.damage=new SurfaceSystem(this.cellSize,this.seed,random(this.seed^84137));
    this.rainField=new RainField(this.rainDrops,this.rainSpan,random(this.seed^35057));
    this.rainField.position.y=this.groundY;
    this.add(this.damage,this.rainField);
    const p=new T.Vector3();
    this._impact=(at,speed)=>{
      p.copy(at);p.y=this.groundY;
      this.damage.puff(p,.047+Math.min(9,speed)*.027,speed*.68,this.random);
    };
  }
  get backend(){return this.rainField.gpu?'webgpu':'cpu'}
  get gpuError(){return this.rainField.gpuError}
  get burningCount(){return this.damage.burning}
  get scorchCount(){return this.damage.marks}
  get chunkCount(){
    let sum=0;
    for(const burst of this.ruptures.values())sum+=burst.bodies.length;
    return sum;
  }
  _check(){if(this.disposed)throw Error('This FireWorld has been disposed.')}
  enableWebGPU(){this._check();return this.rainField.enableWebGPU()}
  ready(){return this.rainField.ready()}
  setWeather({rain=this.rain,wind=this.wind}={}){
    this._check();
    const r=scalar(rain,'rain',0,1),w=scalar(wind,'wind',-1,1);
    if(r===this.rain&&w===this.wind)return this;
    this.rain=r;this.wind=w;
    this.rainField.update(this.time,w,r);
    this.damage.flush(this.time,w,this.wet);
    return this;
  }
  addSurface(mesh,{fuel=1}={}){
    this._check();checkMesh(mesh);
    this.damage.register(mesh,scalar(fuel,'fuel',0,8));
    return this;
  }
  removeSurface(mesh){
    this._check();
    this.damage.unregister(mesh);
    this.damage.flush(this.time,this.wind,this.wet);
    return this;
  }
  _burn(point,radius,ignite){
    this._check();
    this.lastAffected=this.damage.damage(position(point),scalar(radius,'radius',.01,1e4),ignite,this.wet);
    this.damage.flush(this.time,this.wind,this.wet);
    return this;
  }
  ignite(point,radius=1){return this._burn(point,radius,true)}
  scorch(point,radius=1){return this._burn(point,radius,false)}
  fracture(mesh,worldPoint,strength=1){
    this._check();checkMesh(mesh);position(worldPoint);
    const force=scalar(strength,'strength',0,6);
    if(this.ruptures.has(mesh)||force===0)return this;
    mesh.updateWorldMatrix(true,false);
    const burst=new Rupture(mesh,worldPoint,mesh.matrixWorld,force,this.random,this.maxChunks,this.groundY,this.contactShadows);
    if(!burst.bodies.length){burst.dispose();return this}
    this.damage.detach(mesh);
    this.ruptures.set(mesh,burst);
    this.add(burst);
    this.damage.puff(worldPoint,.28+.31*force,12*force,this.random);
    this.damage.flush(this.time,this.wind,this.wet);
    return this;
  }
  update(dt){
    this._check();
    if(!Number.isFinite(dt)||dt<0)throw new RangeError('Expected nonnegative elapsed seconds');
    this.time+=dt;
    this.pending+=dt;
    // Fixed contacts and heat propagation replay identically under variable
    // frame cadence. With no active events only the analytic sky needs time.
    const step=1/60;
    let ticks=0;
    while(this.pending>=step-1e-8){
      if(ticks++%60===0&&!this.damage.active.size&&!this.damage.puffs.length){
        let settled=true;
        for(const burst of this.ruptures.values())if(!burst.settled){settled=false;break}
        if(settled){
          const skip=Math.floor((this.pending+1e-8)/step)*step;
          this.wet+=(this.rain-this.wet)*(1-Math.exp(-skip*(this.rain>this.wet?1.51:.64)));
          for(const burst of this.ruptures.values())burst.advance(skip,this.groundY,this.wind,this.rain,this._impact);
          this.pending-=skip;
          break;
        }
      }
      this.pending-=step;
      this.wet+=(this.rain-this.wet)*(1-Math.exp(-step*(this.rain>this.wet?1.51:.64)));
      this.damage.movePuffs(step);
      for(const burst of this.ruptures.values())burst.advance(step,this.groundY,this.wind,this.rain,this._impact);
      this.damage.advance(step,this.wind,this.rain,this.wet);
    }
    this.damage.flush(this.time,this.wind,this.wet);
    this.rainField.update(this.time,this.wind,this.rain);
    return this;
  }
  reset(){
    this._check();
    for(const burst of this.ruptures.values())burst.dispose();
    this.ruptures.clear();
    this.time=this.pending=this.wet=this.lastAffected=0;
    this.random=random(this.seed);
    this.damage.reset();
    this.rainField.reset();
    this.rainField.update(0,this.wind,this.rain);
    return this;
  }
  dispose(){
    if(this.disposed)return;
    this.disposed=true;
    this.removeFromParent();
    for(const burst of this.ruptures.values())burst.dispose();
    this.ruptures.clear();
    this.damage.dispose();
    this.rainField.dispose();
    this.clear();
  }
}
