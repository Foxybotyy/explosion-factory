import * as T from 'three';

const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0);
const M=new T.Matrix4(),Q=new T.Quaternion(),axis=new T.Vector3(),delta=new T.Vector3();
const v=()=>new T.Vector3();
const lerp=(a,b,t)=>({
  p:a.p.clone().lerp(b.p,t),
  uv:a.uv.clone().lerp(b.uv,t),
  n:a.n.clone().lerp(b.n,t).normalize(),
  c:a.c.clone().lerp(b.c,t)
});

function facesFor(mesh,matrix){
  const geom=mesh.geometry;
  const {position,normal,uv,color}=geom.attributes;
  const normalMatrix=new T.Matrix3().getNormalMatrix(matrix);
  const flip=matrix.determinant()<0;
  const indices=geom.index;
  const verts=new Array(position.count);
  const vert=i=>{
    if(indices)i=indices.getX(i);
    if(verts[i])return verts[i];
    return verts[i]={
      p:mesh.getVertexPosition(i,v()).applyMatrix4(matrix),
      n:normal?v().fromBufferAttribute(normal,i).applyNormalMatrix(normalMatrix):v(),
      uv:uv?new T.Vector2().fromBufferAttribute(uv,i):new T.Vector2(),
      c:color?v().fromBufferAttribute(color,i):v().setScalar(1)
    };
  };
  const max=indices?.count??position.count;
  const ranges=Array.isArray(mesh.material)&&geom.groups.length?geom.groups:[{start:0,count:max,materialIndex:0}];
  const faces=[];
  for(const g of ranges){
    const end=Math.min(max,g.start+g.count,geom.drawRange.start+geom.drawRange.count);
    for(let i=Math.max(g.start,geom.drawRange.start);i+2<end;i+=3){
      const a=vert(i),b=vert(i+(flip?2:1)),c=vert(i+(flip?1:2));
      if(normal)faces.push({corners:[a,b,c],material:g.materialIndex||0});
      else {
        const n=T.Triangle.getNormal(a.p,b.p,c.p,v());
        faces.push({corners:[a,b,c].map(t=>({...t,n})),material:g.materialIndex||0});
      }
    }
  }
  return faces;
}

// Trace individual section loops. Multiple disjoint objects in a glTF
// primitive should not acquire a giant triangular bridge when cut.
function closeSection(segments,normal,sides,precision){
  const u=v().crossVectors(normal,Math.abs(normal.x)<.8?X:Y).normalize();
  const w=v().crossVectors(normal,u);
  const points=new Map();
  const point=p=>{
    const key=Math.round(p.x/precision)+','+Math.round(p.y/precision)+','+Math.round(p.z/precision);
    if(!points.has(key))points.set(key,{p,uv:new T.Vector2(p.dot(u),p.dot(w)),adj:new Set()});
    return points.get(key);
  };
  for(const [a,b] of segments){
    const x=point(a),y=point(b);
    if(x!==y){x.adj.add(y);y.adj.add(x)}
  }
  for(const start of points.values()){
    if(!start.adj.size)continue;
    const loop=[];
    let node=start;
    do{
      loop.push(node);
      const next=node.adj.values().next().value;
      if(!next)break;
      node.adj.delete(next);next.adj.delete(node);
      node=next;
    }while(node!==start&&loop.length<=points.size);
    if(node!==start||loop.length<3)continue;
    const tris=T.ShapeUtils.triangulateShape(loop.map(x=>x.uv),[]);
    for(let side=0;side<2;side++){
      const n=normal.clone().multiplyScalar(side===0?1:-1);
      const c=v().setScalar(1);
      const corners=loop.map(t=>({p:t.p,uv:t.uv,c,n}));
      for(const [a,b,d] of tris){
        const tri=side===0?[corners[a],corners[b],corners[d]]:[corners[a],corners[d],corners[b]];
        sides[side].push({corners:tri,material:-1});
      }
    }
  }
}

function split(faces,normal,d,precision){
  const sides=[[],[]],segments=[];
  for(const face of faces){
    const points=face.corners;
    const dots=points.map(x=>x.p.dot(normal)-d);
    if(dots.every(x=>x<=0)){sides[0].push(face);continue}
    if(dots.every(x=>x>=0)){sides[1].push(face);continue}
    const edges=[],pieces=[[],[]];
    for(let i=0;i<points.length;i++){
      const j=(i+1)%points.length;
      if(dots[i]<=0)pieces[0].push(points[i]);
      if(dots[i]>=0)pieces[1].push(points[i]);
      if(dots[i]===0)edges.push(points[i].p);
      if(dots[i]*dots[j]<0){
        const at=lerp(points[i],points[j],dots[i]/(dots[i]-dots[j]));
        pieces[0].push(at);pieces[1].push(at);edges.push(at.p);
      }
    }
    if(edges.length===2)segments.push(edges);
    for(let side=0;side<2;side++)if(pieces[side].length>=3)
      sides[side].push({corners:pieces[side],material:face.material});
  }
  if(!sides[0].length||!sides[1].length)return null;
  closeSection(segments,normal,sides,precision);
  return sides;
}
function measure(faces){
  const bounds=new T.Box3();
  for(const face of faces)for(const x of face.corners)bounds.expandByPoint(x.p);
  const size=bounds.getSize(v()),center=bounds.getCenter(v());
  return {faces,bounds,size,center};
}

function breakApart(faces,hit,count,rand){
  const original=measure(faces);
  const span=original.size.length();
  if(!(span>1e-6))return [];
  const parts=[original];
  for(let pass=0;parts.length<count&&pass<count*2;pass++){
    let largest=0,choice=-1;
    for(let i=0;i<parts.length;i++){
      const part=parts[i];
      // Denser pieces near the impact. Long, thin walls still get broken
      // along their surface rather than into layers parallel to the face.
      const score=part.size.lengthSq()/(.2+part.bounds.distanceToPoint(hit)/span);
      if(score>largest){choice=i;largest=score}
    }
    if(choice<0)break;
    const piece=parts[choice],size=piece.size;
    const k=size.x>size.y?(size.x>size.z?0:2):(size.y>size.z?1:2);
    const n=v().set(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(1.72).setComponent(k,1).normalize();
    const offset=(rand()-.5)*.57*size.getComponent(k);
    const sides=split(piece.faces,n,piece.center.dot(n)+offset,span*1e-6);
    if(sides)parts.splice(choice,1,...sides.map(measure));
  }
  return parts;
}

function chunkGeometry(piece,shell){
  const {faces,center}=piece;
  const p=[],n=[],uv=[],c=[];
  const geo=new T.BufferGeometry();
  faces.sort((a,b)=>a.material-b.material);
  let marker=0,last=faces[0].material;
  const end=()=>geo.addGroup(marker,p.length/3-marker,last<0?shell:last);
  const put=x=>{
    p.push(x.p.x-center.x,x.p.y-center.y,x.p.z-center.z);
    n.push(x.n.x,x.n.y,x.n.z);
    uv.push(x.uv.x,x.uv.y);
    c.push(x.c.x,x.c.y,x.c.z);
  };
  for(const {material,corners} of faces){
    if(material!==last){end();marker=p.length/3;last=material}
    for(let i=1;i+1<corners.length;i++){
      put(corners[0]);put(corners[i]);put(corners[i+1]);
    }
  }
  end();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
  return geo;
}

function makeCutMaterial(){
  return new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{glow:{value:1}},
    vertexShader:/* glsl */`
      varying vec2 q;
      varying vec3 N;
      void main(){
        q=uv;
        N=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 q;
      varying vec3 N;
      uniform float glow;
      float h(vec2 p){
        vec3 t=fract(p.xyx*vec3(.1071,.1393,.1089));
        t+=dot(t,t.yzx+34.51);
        return fract((t.x+t.z)*t.y);
      }
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(h(i),h(i+vec2(1.,0.)),u.x),mix(h(i+vec2(0.,1.)),h(i+1.),u.x),u.y);
      }
      void main(){
        float lit=.29+.66*max(dot(normalize(N),normalize(vec3(-.55,.91,.24))),0.);
        float n=noise(q*14.)*.46+noise(q*56.)*.27+noise(q*124.)*.27;
        float crack=exp(-abs(noise(q*5.+n*.76)-.54)*28.);
        float seam=noise(q*2.17+n*.42);
        vec3 rock=mix(vec3(.019,.015,.012),vec3(.246,.167,.132),n)*lit;
        rock*=mix(.63,1.,seam)*(1.-crack*.52);
        float fire=(.046+.137*n+.68*crack)*glow*seam*seam;
        gl_FragColor=vec4(rock+fire*vec3(6.7,1.04,.064),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
   });
}

// Small chips use one instanced draw and a separate ballistic integrator.
// Large fragments retain real shell geometry and cut faces.
function spray(bodies,hit,strength,rand){
  const n=bodies.length*4;
  const geo=new T.IcosahedronGeometry(1,0);
  const pos=geo.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const f=.78+.31*Math.sin(y*14.46+x*8.63+z*3.89);
    pos.setXYZ(i,x*f,y*f*.46,z*f*.69);
  }
  geo.computeVertexNormals();
  const material=new T.MeshStandardMaterial({roughness:.93,metalness:.02,flatShading:true});
  const mesh=new T.InstancedMesh(geo,material,n);
  mesh.frustumCulled=false;
  mesh.name='Cinder • Chips';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const chunks=[];
  for(let i=0;i<n;i++){
    const parent=bodies[Math.floor(rand()*bodies.length)];
    const p=parent.chunk.position.clone().lerp(hit,.19+rand()*.78);
    const speed=(1+3.7*rand())*Math.sqrt(strength);
    const direction=v().set(2*rand()-1,.33+rand(),rand()*2-1).normalize().multiplyScalar(speed);
    direction.addScaledVector(parent.velocity,.31+rand()*.45);
    const scale=.034+Math.min(.12,parent.radius*.36)*rand()**1.73;
    const size=v().setScalar(scale);
    const spin=v().set(rand()-.5,rand()-.5,rand()-.5).normalize();
    const q=new T.Quaternion().setFromAxisAngle(spin,rand()*Math.PI*2);
    chunks.push({p,size,direction,spin,q,rate:8+rand()*18});
    mesh.setMatrixAt(i,M.compose(p,q,size));
    mesh.setColorAt(i,new T.Color(0x81573a).multiplyScalar(.42+rand()*.96));
  }
  mesh.instanceMatrix.needsUpdate=true;
  return {mesh,chunks};
}
function updateChips({mesh,chunks},dt,floor,wind){
  let changed=false;
  for(let i=0;i<chunks.length;i++){
    const c=chunks[i];
    if(c.sleep)continue;
    const {p,size,direction,spin,q}=c;
    direction.y-=9.81*dt;
    direction.x+=.41*dt*wind;
    direction.multiplyScalar(Math.exp(-.26*dt));
    p.addScaledVector(direction,dt);
    q.premultiply(Q.setFromAxisAngle(spin,c.rate*dt)).normalize();
    if(p.y<=floor+size.x*.32){
      p.y=floor+size.x*.32;
      direction.x*=.70;direction.z*=.70;
      direction.y=-direction.y*.37;
      c.rate*=.48;
      if(direction.lengthSq()<.09)c.sleep=true;
    }
    mesh.setMatrixAt(i,M.compose(p,q,size));
    changed=true;
  }
  if(changed)mesh.instanceMatrix.needsUpdate=true;
}
function shadows(n){
  const geo=new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  geo.setAttribute('weight',new T.InstancedBufferAttribute(new Float32Array(n),1).setUsage(T.DynamicDrawUsage));
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
    vertexShader:/* glsl */`
      attribute float weight;
      varying vec2 v;
      varying float w;
      void main(){
        v=uv-.5;
        w=weight;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec2 v;
      varying float w;
      void main(){gl_FragColor=vec4(.0,.0,.0,w*pow(1.-smoothstep(.0,.50,length(v)),1.72));}`
  });
  const mesh=new T.InstancedMesh(geo,mat,n);
  mesh.frustumCulled=false;
  mesh.renderOrder=3;
  mesh.name='Cinder • Fragment contact';
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}
function updateShadows(mesh,bodies,floor){
  const weight=mesh.geometry.attributes.weight;
  for(let i=0;i<bodies.length;i++){
    const b=bodies[i],p=b.chunk.position;
    const height=Math.max(0,p.y-floor-b.radius*.72);
    const spread=b.radius*2.39+height*.24;
    M.makeScale(spread,1,spread);
    M.setPosition(p.x,floor+.003,p.z);
    mesh.setMatrixAt(i,M);
    weight.setX(i,.844*Math.exp(-height*3.1));
  }
  weight.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
}
// Pick a broad supporting facet near the lowest point of a fragment. A
// resting wedge rolls onto this facet instead of balancing on a corner.
const down=new T.Vector3(0,-1,0);
function restPose(chunk,points){
  const a=v(),b=v(),c=v(),best=v();
  let quality=0;
  for(let i=0;i<points.length;i+=9){
    a.fromArray(points,i);b.fromArray(points,i+3);c.fromArray(points,i+6);
    b.sub(a).cross(c.sub(a));
    const area=b.lengthSq();
    if(area<1e-10)continue;
    b.normalize().applyQuaternion(chunk.quaternion);
    const score=Math.pow(area,.19)*Math.pow(Math.max(0,b.dot(down)),2.);
    if(score>quality){quality=score;best.copy(b)}
  }
  return quality>0?new T.Quaternion().setFromUnitVectors(best,down).multiply(chunk.quaternion):chunk.quaternion.clone();
}

export class Rupture extends T.Group {
  constructor(mesh,hit,matrix,strength,rand,limit,ground,contactShadows){
    super();
    this.name='Cinder • Fractured '+(mesh.name||'mesh');
    this.source=mesh;
    this.age=0;
    this.wasVisible=mesh.visible;
    this.bodies=[];
    const faces=facesFor(mesh,matrix);
    if(!faces.length)return;
    const pieces=breakApart(faces,hit,Math.min(limit,Math.round(12+strength*14)),rand);
    if(pieces.length<2)return;
    this.material=makeCutMaterial();
    const shell=Array.isArray(mesh.material)?[...mesh.material]:[mesh.material];
    const materials=[...shell,this.material];
    for(const p of pieces){
      const geometry=chunkGeometry(p,shell.length);
      const chunk=new T.Mesh(geometry,materials);
      chunk.name='Cinder • Fragment '+this.bodies.length;
      chunk.position.copy(p.center);
      chunk.castShadow=mesh.castShadow;chunk.receiveShadow=mesh.receiveShadow;
      const velocity=p.center.clone().sub(hit);
      const distance=velocity.length();
      const energy=(.48+rand()*.71)*strength/(.79+distance*.386);
      velocity.normalize().multiplyScalar(3.25*energy);
      velocity.addScaledVector(v().set(rand()-.5,.45+rand()*.93,rand()-.5),2.16*energy);
      const omega=v().set(rand()-.5,rand()-.5,rand()-.5).multiplyScalar(13*Math.sqrt(energy));
      const sorted=p.size.toArray().sort((a,b)=>a-b);
      const radius=Math.max(.012,.41*sorted[1]);
      const mass=Math.max(.006,Math.max(sorted[0],.08)*sorted[1]*sorted[2]);
      const bounds=geometry.attributes.position.array;
      this.bodies.push({chunk,velocity,omega,mass,radius,bounds,sleep:false,idle:0});
      this.add(chunk);
    }
    this.chips=spray(this.bodies,hit,strength,rand);
    this.add(this.chips.mesh);
    if(contactShadows){
      this.shadows=shadows(this.bodies.length);
      this.add(this.shadows);
      updateShadows(this.shadows,this.bodies,ground);
    }
    mesh.visible=false;
  }
  advance(dt,floor,wind,rain,impact){
    this.age+=dt;
    this.material.uniforms.glow.value*=Math.exp(-dt*(1.16+rain));
    if(this.settled)return;
    updateChips(this.chips,dt,floor,wind);
    for(const b of this.bodies){
      if(b.sleep)continue;
      const {chunk,velocity,omega}=b;
      velocity.y-=9.81*dt;
      velocity.x+=wind*.34*dt;
      velocity.multiplyScalar(Math.exp(-.111*dt));
      chunk.position.addScaledVector(velocity,dt);
      const speed=omega.length();
      if(b.rest){
        chunk.quaternion.slerp(b.rest,1-Math.exp(-dt*13.6));
      }else if(speed>.001){
        Q.setFromAxisAngle(axis.copy(omega).divideScalar(speed),dt*speed);
        chunk.quaternion.premultiply(Q).normalize();
      }
    }
    for(let i=0;i<this.bodies.length;i++){
      const a=this.bodies[i];
      for(let j=i+1;j<this.bodies.length;j++){
        const b=this.bodies[j];
        if(a.sleep&&b.sleep)continue;
        axis.subVectors(b.chunk.position,a.chunk.position);
        const min=a.radius+b.radius;
        const d2=axis.lengthSq();
        if(d2>min*min||d2<.000001)continue;
        const d=Math.sqrt(d2);
        axis.divideScalar(d);
        const wA=a.sleep?0:1/a.mass,wB=b.sleep?0:1/b.mass;
        const penetration=(min-d)*.48/(wA+wB);
        a.chunk.position.addScaledVector(axis,-wA*penetration);
        b.chunk.position.addScaledVector(axis,wB*penetration);
        const closing=delta.subVectors(a.velocity,b.velocity).dot(axis);
        const impulse=Math.max(0,closing)*1.21/(wA+wB);
        a.velocity.addScaledVector(axis,-wA*impulse);
        b.velocity.addScaledVector(axis,wB*impulse);
      }
    }
    for(const b of this.bodies){
      if(b.sleep)continue;
      // Support against the floor uses the actual rotated mesh, not the
      // broad-phase sphere. Flat fragments settle without hovering.
      const {chunk,velocity,omega,bounds}=b;
      const e=M.makeRotationFromQuaternion(chunk.quaternion).elements;
      let minY=Infinity;
      for(let i=0;i<bounds.length;i+=3)
        minY=Math.min(minY,bounds[i]*e[1]+bounds[i+1]*e[5]+bounds[i+2]*e[9]);
      if(chunk.position.y+minY<floor+.0001||b.rest){
        chunk.position.y=floor-minY;
        const incoming=-velocity.y;
        if(incoming>2)impact(chunk.position,incoming);
        if(incoming>0)velocity.y=incoming>.6?incoming*.28:0;
        velocity.x*=.851;velocity.z*=.851;
        omega.multiplyScalar(.73);
        if(velocity.lengthSq()<.08&&omega.lengthSq()<.19){
          b.idle+=dt;
          if(!b.rest)b.rest=restPose(chunk,bounds);
          if(b.idle>.41){
            b.sleep=true;
            velocity.setScalar(0);omega.setScalar(0);
          }
        }else{b.idle=0;b.rest=null}
      }
    }
    if(this.shadows)updateShadows(this.shadows,this.bodies,floor);
    this.settled=this.bodies.every(b=>b.sleep)&&this.chips.chunks.every(c=>c.sleep);
  }
  dispose(){
    for(const mesh of [this.shadows,this.chips?.mesh]){
      if(mesh){mesh.geometry.dispose();mesh.material.dispose();mesh.dispose()}
    }
    this.source.visible=this.wasVisible;
    for(const b of this.bodies)b.chunk.geometry.dispose();
    this.material?.dispose();
    this.bodies.length=0;
    this.clear();this.removeFromParent();
  }
}
