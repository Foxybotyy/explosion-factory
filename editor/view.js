import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {create,restore} from '../engine/effect.js';
import {CinderStage} from '../engine/stage.js';
import {FireWorld} from '../engine/world.js';
import {location,fit} from './locations.js';

export class View{
 constructor(canvas,interactive=true){
   this.renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',antialias:false,alpha:false});
   this.camera=new T.PerspectiveCamera(39,1,.025,360);
   this.scene=new T.Scene();
   this.controls=interactive?new OrbitControls(this.camera,canvas):null;
   if(this.controls){
     this.controls.enablePan=false;this.controls.rotateSpeed=.67;
     this.controls.addEventListener('change',()=>this.dirty=true);
     this.controls.addEventListener('start',()=>{this.manual=true;this.orbit=false});
   }
   this.stage=new CinderStage(this.renderer,this.scene,this.camera);
   this.grid=new T.GridHelper(54,54,0x655449,0x282833);this.scene.add(this.grid);this.grid.visible=false;
   this.backdrop='Location';this.serial=0;this.worldMode=false;
   this.test=new T.Group();
   const material=new T.MeshStandardMaterial({color:0x8b8178,roughness:.86});
   this.wall=new T.Mesh(new T.BoxGeometry(4.3,2.15,.48,3,2,1),material);
   this.wall.position.set(0,1.08,1.3);
   this.test.add(this.wall);
   this.test.add(new T.HemisphereLight(0xcbdcff,0x7a6148,1.04));
   const key=new T.DirectionalLight(0xffffff,1.38);key.position.set(-3,6,3);this.test.add(key);
   this.test.visible=false;this.scene.add(this.test);
   this.floor=new T.Mesh(new T.PlaneGeometry(20,20).rotateX(-Math.PI/2),material);
   this.floor.updateMatrixWorld();
   this.world=new FireWorld({seed:83});this.scene.add(this.world);this.world.addSurface(this.floor);
   this.sun=new T.HemisphereLight(0xb8d5ff,0x57535b,1.25);this.scene.add(this.sun);this.sun.visible=false;
 }
 async load(preset){
   const ticket=++this.serial;
   const fx=typeof preset==='string'?create(preset):restore(preset);
   fx.seek(fx.definition.at);
   const prev=this.kit;
   const stage={reflection:false,mirror:this.stage.mirror,virtual:this.stage.virtual,shine:{strength:.143}};
   let kit;
   try{kit=await location(this.scene,fx,stage)}
   catch(e){fx.dispose();throw e}
   if(ticket!==this.serial){kit.dispose();fx.dispose();return false}
   prev?.dispose();this.fx?.dispose();
   this.fx=fx;this.linked=false;
   fx.addEventListener('impact',e=>{if(this.linked)this.damageAt(e.point)});
   this.kit=kit;this.mirror=stage.reflection;
   this.stage.shine.strength=stage.shine.strength;
   this.stage.autoScale=1;
   this.stage.resetHistory();this.world.reset();if(this.worldMode)this.world.removeSurface(this.wall);this.test.visible=this.worldMode=false;
   this.scene.add(fx);fx.bind(this.stage);
   this.show(this.backdrop);this.fit();this.dirty=true;
   return true;
 }
 show(value){
   this.backdrop=value;this.dirty=true;
   if(!this.kit)return;
   const env=value==='Location';
   this.kit.root.visible=env;
   this.stage.lighting=env?this.kit.lighting||null:null;
   this.stage.reflection=env&&this.mirror;
   this.grid.visible=value==='Grid';
   this.sun.visible=!env||!!this.model;
   this.scene.background=env?null:new T.Color(this.grid.visible?0x101217:0);
   this.stage.resetHistory();
 }
 fit(yaw=0,dist=1){
   if(!this.fx)return;
   this.manual=false;this.dirty=true;this.stage.resetHistory();
   this.target=fit(this.camera,this.controls,this.fx,yaw,dist);
 }
 size(w,h,refit=false){
   w=Math.max(2,Math.round(w));h=Math.max(2,Math.round(h));
   this.renderer.setSize(w,h,false);
   this.camera.aspect=w/h;
   this.camera.setViewOffset(w,h,(this.kit?.shot?.offset||0)*w,0,w,h);
   this.camera.updateProjectionMatrix();
   this.stage.setSize(w,h);this.dirty=true;
   if(refit&&!this.manual)this.fit();
 }
 render(dt=0){
   const e=this.fx;if(!e)return;
   if(this.orbit&&this.controls){this.controls.autoRotate=true;this.controls.update(dt);this.controls.autoRotate=false}
   this.world.setWeather(e.current);
   if(dt>0)this.world.update(dt);
   this.kit.update();
   if(e.definition.classic){
     const f=e.emitters[0],u=this.kit.uniforms;
     u.watts.value=e.visible&&f.light.visible&&f.visible?f.light.intensity:0;
     u.glow.value=e.visible&&f.visible?f.uniforms.power.value:0;
   }
   const c=this.camera,eye=c.position.clone(),rot=c.quaternion.clone();
   if(e.preset==='Afterburner'&&this.kit.root.visible){
     const axis=c.position.clone().sub(this.target).normalize();
     c.position.addScaledVector(axis,1.87*T.MathUtils.smoothstep(axis.x,.60,.998));
   }
   if(this.kit.root.visible&&c.position.y<.155)c.position.y=.155;
   try{this.stage.render(null,dt);this.dirty=false}
   finally{c.position.copy(eye);c.quaternion.copy(rot);c.updateMatrixWorld()}
 }
 damageAt(point){
   const fx=this.fx,ground=point.clone();ground.y=0;
   const size=fx.current.size,force=fx.current.power;
   if(force<=0)return;
   if(fx.current.debris&&['FuelTanker','HighExplosive','MeteorImpact','VehicleExplosion','Nuclear','Explosion','Lightning'].includes(fx.preset)){
     const meshes=this.worldMode?[this.wall,...this.targets||[]]:this.targets||[];
     const bounds=new T.Box3();
     let budget=12;
     for(const m of meshes)if(m.visible&&bounds.setFromObject(m).distanceToPoint(ground)<3.4*size){
       this.world.fracture(m,ground,1.25*force);
       if(!--budget)break;
     }
   }
   this.world.scorch(ground,1.86*size);
   this.world.ignite(ground,.82*size);
   this.dirty=true;
 }
 toggleWall(enabled){
   this.world.reset();
   if(this.worldMode)this.world.removeSurface(this.wall);
   this.worldMode=this.test.visible=enabled;
   if(enabled)this.world.addSurface(this.wall);
   this.dirty=true;
 }
 interact(tool,x=0,y=0){
   const ray=new T.Raycaster();
   ray.setFromCamera(new T.Vector2(x,y),this.camera);
   const candidates=[...this.targets||[]];
   if(this.worldMode)candidates.push(this.wall);
   const target=ray.intersectObjects(candidates.filter(m=>m.visible),false)[0];
   const ground=ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),0),new T.Vector3());
   const point=target?.point||ground;
   if(tool==='fracture'){
     if(!target)throw Error('Click a visible model or the test wall.');
     this.world.fracture(target.object,point,1.3);
     if(!this.world.ruptures.has(target.object))throw Error('Choose a solid static mesh.');
   }else{
     if(!point||point.length()>13)throw Error('Choose a point closer to the center.');
     this.world[tool](point,tool==='ignite'?.69:1.24);
     if(!this.world.lastAffected)throw Error('Click a registered surface or the ground near the center.');
   }
   this.dirty=true;
 }
 async loadModel(file){
   if(!file.name.toLowerCase().endsWith('.glb'))throw Error('Choose a self-contained .glb file.');
   const data=await file.arrayBuffer(),manager=new T.LoadingManager();
   manager.setURLModifier(url=>{
     if(!/^(blob:|data:)/.test(url))throw Error('This studio requires embedded assets. Export a self-contained GLB.');
     return url;
   });
   const gltf=await new GLTFLoader(manager).parseAsync(data,'');
   const model=gltf.scene;
   const bounds=new T.Box3().setFromObject(model),extent=bounds.getSize(new T.Vector3());
   if(!Number.isFinite(extent.length())||extent.length()<1e-6)throw Error('No geometry in this model.');
   const scale=3.52/Math.max(extent.x,extent.y,extent.z);
   const container=new T.Group();container.add(model);container.scale.setScalar(scale);
   container.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale);
   container.position.y=-bounds.min.y*scale;container.position.z+=1.8;
   container.updateMatrixWorld(true);
   const targets=[];
   model.traverse(o=>{if(o.isMesh&&!o.isSkinnedMesh&&!o.isInstancedMesh&&o.geometry.attributes.position)targets.push(o)});
   this.unloadModel();
   this.model=container;this.targets=targets;this.scene.add(container);this.sun.visible=true;
   for(const target of targets)this.world.addSurface(target);
   this.dirty=true;
   return targets.length;
 }
 unloadModel(){
   if(!this.model)return;
   this.world.reset();for(const mesh of this.targets)this.world.removeSurface(mesh);
   this.model.removeFromParent();
   const textures=new Set();
   this.model.traverse(o=>{
     o.geometry?.dispose();
     for(const m of [].concat(o.material||[])){
       for(const v of Object.values(m))if(v?.isTexture)textures.add(v);
       m.dispose();
     }
   });
   for(const t of textures){t.dispose();t.image?.close?.()}
   this.model=null;this.targets=[];this.sun.visible=this.backdrop!=='Location';this.dirty=true;
 }
 dispose(){
   this.unloadModel();this.fx?.dispose();this.kit?.dispose();this.world.dispose();
   this.stage.dispose();this.controls?.dispose();
   this.wall.material.dispose();this.wall.geometry.dispose();this.floor.geometry.dispose();
   this.grid.geometry.dispose();this.grid.material.dispose();this.renderer.dispose();
 }
}
