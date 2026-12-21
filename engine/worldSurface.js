import * as T from 'three';

const sat=x=>Math.min(1,Math.max(0,x));
const key=(x,y,z)=>(x*131072+y)*131072+z;
const SHARED=/* glsl */`
  uniform sampler2D grain;
  float noise(vec2 p){return texture2D(grain,p*.00390625).r;}
  float field(vec2 p){
    mat2 turn=mat2(1.57,-1.59,1.59,1.57);
    return .534*noise(p)+.27*noise(turn*p)+.139*noise(turn*turn*p)+.057*noise(turn*turn*turn*p);
  }
`;

function damageMaterial(texture){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3,
    side:T.DoubleSide,forceSinglePass:true,
    uniforms:{grain:{value:texture},time:{value:0},wet:{value:0}},
    vertexShader:/* glsl */`
      attribute vec3 burn;
      varying vec3 w,f;
      void main(){
        w=position;
        f=burn;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:/* glsl */`
      varying vec3 w,f;
      uniform float time,wet;
      ${SHARED}
      void main(){
        if(f.x+f.y+f.z<.001)discard;
        vec2 p=w.xz+vec2(.486,1.09)*w.y;
        float grit=field(16.*p);
        float bruise=field(p*3.+grit*1.66);
        float weight=.63*f.y+.27*f.x+.26*f.z;
        float opacity=smoothstep(.0,.57,weight+(.56*grit+.44*bruise-.476)*.76);
        float erosion=field(p*7.+grit*1.26);
        float seam=abs(erosion-.508);
        float vein=exp2(-seam*96.)+.13*exp2(-seam*16.);
        float glow=(f.z*1.84+f.x*.72)*(.21+.51*grit+.16*sin(time*7.+bruise*8.))*(1.-wet*.72);
        vec3 charred=mix(vec3(.004,.003,.003),vec3(.037,.032,.026),grit*grit);
        charred*=1.-wet*.48;
        vec3 ember=vec3(1.,.116,.006)*glow*vein;
        ember+=vec3(1.,.49,.03)*glow*glow*vein*vein*.197;
        gl_FragColor=vec4(charred+ember,opacity*.966);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}

// Draw the numerous small ignition sites in a single instanced call. Each
// plume has a hotter turbulent base, wispy smoke and a wind-driven tip.
class Front extends T.Mesh{
  constructor(texture,max){
    const geometry=new T.InstancedBufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));
    geometry.setIndex([0,1,2,0,2,3]);
    const stream=new T.InstancedInterleavedBuffer(new Float32Array(8*max),8).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('source',new T.InterleavedBufferAttribute(stream,4,0));
    geometry.setAttribute('fuel',new T.InterleavedBufferAttribute(stream,4,4));
    const material=new T.ShaderMaterial({
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      uniforms:{grain:{value:texture},time:{value:0},wind:{value:0}},
      vertexShader:/* glsl */`
        uniform float time,wind;
        attribute vec4 source,fuel;
        varying vec2 coord;
        varying vec4 state;
        void main(){
          bool puff=fuel.w>0.;
          vec3 world=(modelMatrix*vec4(source.xyz,1.)).xyz;
          vec3 front=normalize(cameraPosition-world+vec3(.0001));
          vec3 right=normalize(vec3(front.z+.00001,0.,-front.x));
          vec3 up=normalize(mix(vec3(0.,1.,0.),cross(front,right),smoothstep(.6,.985,abs(front.y))));
          float x=position.x;
          float y=position.y;
          float k=source.w;
          float flicker=.96+.094*sin(time*9.37+fuel.y*56.)+.081*sin(time*6.23+fuel.y*14.);
          float base=puff?1.0:1.8;
          float height=puff?2.:base*(.76+fuel.y*.61)*flicker;
          float h=k*y*height;
          vec3 p=world+up*(h-(puff?k:.025*k))+right*(k*x*(puff?1.:.739));
          p.x+=wind*y*h*.93;
          p.z+=sin(fuel.y*51.+time*3.6)*k*y*y*.113;
          coord=vec2(x,y);
          state=fuel;
          gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
        }`,
      fragmentShader:/* glsl */`
        uniform float time;
        varying vec2 coord;
        varying vec4 state;
        ${SHARED}
        void main(){
          float pulse=state.x;
          float seed=state.y;
          float vapor=state.z;
          float t=time*(.90+seed*.29)+seed*66.;
          float y=coord.y,x=coord.x;
          vec2 q=vec2(2.97*x+seed*193.,y*5.36-t*3.81);
          float gust=field(q*.808+vec2(0.,t*1.05));
          float turb=field(q*1.48+3.54*gust);
          float fleck=field(q*3.93+turb*.86);
          if(state.w>.0){
            float d=length(vec2(x,y*2.-1.));
            float k=1.-smoothstep(.125,.98,d+turb*.51-.19);
            gl_FragColor=vec4(mix(vec3(.074,.058,.046),vec3(.255,.204,.157),gust),k*state.w);
          }else{
            float curl=(gust-.5)*(.26+1.49*y)+(turb-.5)*.337;
            float d=abs(x+curl);
            float density=.676+.516*pulse-y*1.55-d*1.21+
              (turb-.5)*.94+(fleck-.5)*.418;
            float taper=(1.-smoothstep(.65,.944,abs(x)))*smoothstep(.0,.097,y+.14*(gust-.5)-.027*abs(x));
            float hot=smoothstep(.31,1.185,density)*pulse;
            float a=smoothstep(.0,.56,density)*pulse*taper;
            vec3 red=vec3(.68,.029,.001);
            vec3 orange=vec3(3.41,.69,.012);
            vec3 col=mix(red,orange,smoothstep(.04,.83,hot))+vec3(2.66,2.22,.69)*hot*hot*hot;
            float smoke=(1.-smoothstep(.13,.68,abs(x+curl*.31)+.29*(turb-.5)));
            smoke*=vapor*smoothstep(.064,.41,y)*(1.-smoothstep(.45,1.,y))*taper;
            vec3 soot=mix(vec3(.009,.007,.008),vec3(.119,.103,.097),turb);
            soot+=vec3(.267,.044,.005)*pulse*(1.-y);
            float alpha=a*.65+smoke*.53*(1.-a);
            vec3 outputColor=mix(soot,col,clamp(a*1.59,0.,1.));
            gl_FragColor=vec4(outputColor,alpha);
          }
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    });
    super(geometry,material);
    this.name='Cinder • Surface flames';
    this.max=max;this.stream=stream;
    this.frustumCulled=false;this.renderOrder=9;this.visible=false;
  }
  begin(){this.amount=0}
  emit(x,y,z,k,heat,turbulence,smoke,puff){
    if(this.amount>=this.max)return;
    const a=this.stream.array,i=8*this.amount++;
    a[i]=x;a[i+1]=y;a[i+2]=z;a[i+3]=k;
    a[i+4]=heat;a[i+5]=turbulence;a[i+6]=smoke;a[i+7]=puff;
  }
  end(time,wind){
    this.visible=this.amount>0;
    this.material.uniforms.time.value=time;
    this.material.uniforms.wind.value=wind;
    this.geometry.instanceCount=this.amount;
    if(this.visible)this.stream.needsUpdate=true;
  }
  dispose(){this.geometry.dispose();this.material.dispose()}
}

// Uniform barycentric subdivision preserves the original surface silhouette
// and works on indexed, non-indexed or UV-free static meshes. Vertices in a
// common spatial cell share heat even at seams of adjacent primitives.
function tessellate(mesh,cell,mat,store){
  const geometry=mesh.geometry,ip=geometry.index;
  const size=ip?.count??geometry.attributes.position.count;
  const start=geometry.drawRange.start,end=Math.min(size,start+geometry.drawRange.count);
  const positions=[],indices=[],nodes=new Map();
  const a=new T.Vector3(),b=a.clone(),c=a.clone();
  const read=(v,i)=>mesh.getVertexPosition(ip?ip.getX(i):i,v).applyMatrix4(mesh.matrixWorld);
  const at=new T.Vector3();
  const sample=()=>{
    const i=positions.length/3;
    positions.push(at.x,at.y,at.z);
    const x=Math.round(at.x/cell),y=Math.round(at.y/cell),z=Math.round(at.z/cell);
    const index=key(x,y,z);
    let n=nodes.get(index);
    if(!n){
      const seed=Math.sin(x*133.92+y*745.26+z*41.87+store.seed)*7164.82;
      n={x,y,z,p:at.clone(),seed:seed-Math.floor(seed),refs:[],s:store,
         heat:0,glow:0,soot:0,influx:0,fuel:store.fuel,neighbors:null};
      nodes.set(index,n);
    }
    n.refs.push(i*3);
  };
  const maxVertices=320000;
  for(let i=start;i+2<end;i+=3){
    read(a,i);read(b,i+1);read(c,i+2);
    const length=Math.sqrt(Math.max(a.distanceToSquared(b),a.distanceToSquared(c),b.distanceToSquared(c)));
    const n=Math.min(256,Math.max(1,Math.ceil(length/(cell*.93))));
    if(positions.length/3+(n+2)*(n+1)/2>maxVertices)throw Error('Cinder surface is too dense. Use a simpler collision mesh or a larger cellSize.');
    b.sub(a);c.sub(a);
    for(let j=0;j<=n;j++){
      const m=n-j,row=positions.length/3;
      for(let k=0;k<=m;k++){
        at.copy(a).addScaledVector(b,j/n).addScaledVector(c,k/n);
        sample();
        if(k<m){
          const ix=row+k;
          indices.push(ix,ix+m+1,ix+1);
          if(k+1<m)indices.push(ix+1,ix+m+1,ix+m+2);
        }
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setIndex(indices);
  const state=new T.BufferAttribute(new Float32Array(positions.length),3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('burn',state);
  const overlay=new T.Mesh(geo,mat);
  overlay.name='Cinder • Scorch '+(mesh.name||'surface');
  overlay.renderOrder=1;overlay.visible=false;
  store.state=state;
  store.nodes=nodes;
  store.overlay=overlay;
  store.dirty=false;
  return overlay;
}

function sync(n){
  if(!n.s.overlay)return;
  n.s.dirty=true;
  const a=n.s.state.array;
  for(const i of n.refs){
    a[i]=n.heat;a[i+1]=n.soot;a[i+2]=n.glow;
  }
  n.s.overlay.visible=true;
}

export class SurfaceSystem extends T.Group{
  constructor(cellSize,seed,rng){
    super();
    this.name='Cinder • Reactive surfaces';
    this.cell=cellSize;
    this.seed=seed;
    const tex=this.grain=new T.DataTexture(Uint8Array.from({length:256*256},()=>255*rng()),256,256,T.RedFormat);
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.magFilter=tex.minFilter=T.LinearFilter;
    tex.needsUpdate=true;
    this.material=damageMaterial(tex);
    this.front=new Front(tex,4096);
    this.light=new T.PointLight(0xff6d1f,0,9,2);
    this.light.name='Cinder • Spread light';
    this.add(this.light,this.front);
    this.surfaces=new Map();
    this.active=new Set();
    this.marks=0;
    this.burning=0;
    this.timer=0;
    this.puffs=[];
  }
  register(mesh,fuel){
    this.unregister(mesh);
    this.surfaces.set(mesh,{mesh,fuel,seed:this.seed,bounds:new T.Box3(),removed:false});
    this.invalidate();
  }
  unregister(mesh){
    const s=this.surfaces.get(mesh);
    if(!s)return;
    if(s.overlay){
      s.overlay.removeFromParent();
      s.overlay.geometry.dispose();
      for(const n of s.nodes.values()){
        if(!s.removed&&n.soot>0)this.marks--;
        this.active.delete(n);
      }
    }
    this.surfaces.delete(mesh);
    this.invalidate();
  }
  invalidate(){for(const n of this.active)n.neighbors=null}
  prepare(p,r){
    let changed=false;
    for(const s of this.surfaces.values()){
      if(s.removed||s.overlay)continue;
      s.mesh.updateWorldMatrix(true,false);
      s.bounds.setFromObject(s.mesh,true);
      if(s.bounds.distanceToPoint(p)>r)continue;
      this.add(tessellate(s.mesh,this.cell,this.material,s));
      changed=true;
    }
    if(changed)this.invalidate();
  }
  damage(p,r,flame,wet){
    // Load contiguous tagged meshes for a moving front. Distant surfaces
    // stay dormant until they are approached by the active fire.
    this.prepare(p,r+this.cell*2);
    let hits=0;
    for(const s of this.surfaces.values()){
      if(s.removed||!s.overlay)continue;
      for(const n of s.nodes.values()){
        const distance=n.p.distanceTo(p);
        if(distance>=r+this.cell*.61)continue;
        const influence=sat((r+.61*this.cell-distance)/(.46*r+this.cell*.5));
        if(n.soot===0)this.marks++;
        n.soot=Math.max(n.soot,influence*(flame?.55:1));
        n.glow=Math.max(n.glow,influence*(1.-wet));
        if(flame&&n.fuel>0)n.heat=Math.max(n.heat,influence*(1.-wet));
        this.active.add(n);
        sync(n);hits++;
      }
    }
    return hits;
  }
  detach(mesh){
    const s=this.surfaces.get(mesh);
    if(!s)return;
    if(s.removed)return;
    s.removed=true;
    if(s.overlay){
      s.overlay.visible=false;
      for(const n of s.nodes.values()){
        if(n.soot>0)this.marks--;
        this.active.delete(n);
      }
    }
    this.invalidate();
  }
  neighbors(n){
    if(n.neighbors)return n.neighbors;
    const near=[];
    const span=this.cell*1.82;
    for(const s of this.surfaces.values()){
      if(s.removed)continue;
      if(!s.overlay&&(s.bounds.isEmpty()||s.bounds.distanceToPoint(n.p)<=span))this.prepare(n.p,span);
      if(!s.overlay)continue;
      for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){
        const m=s.nodes.get(key(n.x+x,n.y+y,n.z+z));
        if(!m||m===n)continue;
        const d=m.p.distanceTo(n.p);
        if(d>span || (s!==n.s&&d>this.cell*.97))continue;
        near.push({m,dx:(m.p.x-n.p.x)/Math.max(d,.001),factor:.65+Math.max(0,1.-d/span)});
      }
    }
    return n.neighbors=near;
  }
  advance(dt,wind,rain,wet){
    const active=this.active;
    const dry=Math.max(0,1-wet*1.27-rain*.93);
    if(!active.size)return;
    this.timer+=dt;
    const step=1/30;
    while(this.timer>=step-.000001){
      this.timer-=step;
      for(const n of active){
        if(n.heat<.31||n.fuel<=0||!dry)continue;
        for(const {m,dx,factor} of this.neighbors(n)){
          if(m.fuel<=0||m.heat>.42)continue;
          m.influx+=step*(.467+.387*n.seed)*n.heat*factor*(1.+.91*wind*dx)*dry;
          active.add(m);
        }
      }
      for(const n of active){
        const cooling=step*(rain*1.65+wet*1.33+(n.fuel>0?.083:.92));
        if(n.heat>.31&&n.fuel>0&&dry>0){
          n.heat=sat(n.heat+(1.-n.heat)*step*4.5*dry);
          n.fuel=Math.max(0,n.fuel-step*n.heat*(.17+.114*n.seed));
          if(!n.soot)this.marks++;
          n.soot=sat(n.soot+step*n.heat*.981);
          n.glow=Math.max(n.glow,n.heat);
        }
        n.heat=sat(n.heat+n.influx-cooling);
        n.influx=0;
        n.glow=Math.max(0,n.glow-step*(.21+wet*.64));
        if(n.heat===0&&n.glow===0){
          // A cold receiver can be ignited much later, after a neighboring
          // mesh has been removed or fractured. Drop its adjacency cache.
          n.neighbors=null;
          active.delete(n);
        }
        sync(n);
      }
    }
  }
  puff(p,size,strength,rng){
    if(this.puffs.length>160)return;
    const count=Math.min(21,1+Math.floor(strength));
    for(let k=0;k<count;k++){
      const a=rng()*Math.PI*2,travel=size*(.4+rng()*1.65);
      this.puffs.push({t:0,life:.51+rng()*.85,pos:p.clone(),r:size*(.63+rng()*.7),
        vel:new T.Vector3(Math.cos(a)*travel,size*(.31+rng()),Math.sin(a)*travel),seed:rng()});
    }
  }
  flush(time,wind,wet){
    this.material.uniforms.time.value=time;
    this.material.uniforms.wet.value=wet;
    for(const s of this.surfaces.values())if(s.dirty){
      s.state.needsUpdate=true;s.dirty=false;
    }
    const front=this.front;
    front.begin();
    const center=this.light.position.setScalar(0);
    let lum=0;
    this.burning=0;
    for(const n of this.active){
      const heat=sat((n.heat-.125)*1.17);
      if(heat>.18)this.burning++;
      if(heat+n.glow<.014)continue;
      const size=this.cell*(.53+.48*heat+.25*n.seed+.29*n.glow);
      center.addScaledVector(n.p,heat);
      lum+=heat;
      const variation=.665+.54*n.seed+.124*Math.cos(n.p.z*3+n.p.x*2+time*4.7);
      const j=this.cell*.207;
      front.emit(n.p.x+j*Math.sin(95*n.seed),n.p.y,n.p.z+j*Math.cos(56*n.seed),size*variation,
        heat*(.886+.123*Math.sin(n.seed*32+time*4.41)),n.seed,Math.min(1,n.glow+.48*heat),0);
    }
    if(lum>0)center.divideScalar(lum);
    center.y+=.27;
    this.light.intensity=Math.min(16,lum*.198)*(.94+.093*Math.sin(time*15.48));
    for(const p of this.puffs){
      const u=p.t/p.life,k=p.r*(.3+.86*Math.sqrt(u));
      front.emit(p.pos.x+p.vel.x*u+wind*u*.67,p.pos.y+k*.54+p.vel.y*u,p.pos.z+p.vel.z*u,k,0,p.seed,0,.425*(1-u)**1.41);
    }
    front.end(time,wind);
  }
  movePuffs(dt){
    for(let i=this.puffs.length-1;i>=0;i--){
      const p=this.puffs[i];
      p.t+=dt;
      if(p.t>=p.life)this.puffs.splice(i,1);
    }
  }
  reset(){
    this.active.clear();
    this.puffs.length=0;
    this.timer=this.burning=this.marks=0;
    this.front.visible=false;this.light.intensity=0;
    for(const s of this.surfaces.values()){
      s.removed=false;
      if(!s.overlay)continue;
      s.overlay.visible=false;
      s.state.array.fill(0);s.state.needsUpdate=true;
      for(const n of s.nodes.values()){
        n.fuel=s.fuel;n.heat=n.glow=n.soot=n.influx=0;n.neighbors=null;
      }
    }
  }
  dispose(){
    this.active.clear();
    for(const mesh of this.surfaces.keys())this.unregister(mesh);
    this.front.dispose();
    this.material.dispose();
    this.grain.dispose();
    this.light.dispose();
    this.clear();this.removeFromParent();
  }
}
