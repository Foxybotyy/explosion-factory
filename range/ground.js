import * as T from 'three';

const noise = `
  float gHash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float gNoise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(gHash(i),gHash(i+vec2(1,0)),f.x),mix(gHash(i+vec2(0,1)),gHash(i+1.),f.x),f.y);
  }
  float gFbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*gNoise(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.7;a*=.5;}return s;}
  float gLine(float d,float w,float px){
    float e=max(w,.75*px);
    return smoothstep(e*1.35,e*.45,d)*min(1.,w/e);
  }
  vec3 gCell(vec2 p){
    vec2 i=floor(p),f=fract(p);vec3 best=vec3(9.,9.,0.);
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 o=vec2(x,y),h=vec2(gHash(i+o),gHash(i+o+41.7));
      float d=length(o+.15+.7*h-f);
      if(d<best.x)best=vec3(d,best.x,h.x);else best.y=min(best.y,d);
    }
    return best;
  }`;

export const pool = { x0: -36, x1: -17, z0: -10, z1: 9 };
export const MARKS = 24;

export function surfaceAt(x, z) {
  if (Math.abs(x) < 13 && Math.abs(z) < 13) return 'concrete';
  if (x > pool.x0 && x < pool.x1 && z > pool.z0 && z < pool.z1) return 'water';
  if (z > 17 && z < 23) return 'gravel';
  if (x > 17 && x < 52 && Math.abs(z) < 24 && z < 17) return 'grass';
  if (Math.abs(x) < 15 && z < -17 && z > -38) return 'sand';
  return 'soil';
}

export function heightAt(x, z) {
  const r = Math.hypot(x, z);
  const k = T.MathUtils.smoothstep(r, 62, 150);
  const roll = Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027 - 0.4) + 0.5 * Math.sin(x * 0.071 - z * 0.053);
  return k * (4.6 + 4.4 * roll + 1.1 * Math.sin(x * 0.17 + z * 0.11)) + 0.0;
}

export class Ground {
  constructor() {
    this.root = new T.Group();
    this.uniforms = {
      wet: { value: 0 }, time: { value: 0 }, flow: { value: 0.3 },
      marks: { value: Array.from({ length: MARKS }, () => new T.Vector4(0, 0, 0, 0)) },
      ripples: { value: Array.from({ length: 4 }, () => new T.Vector4(0, 0, -99, 0)) }
    };
    this.next = 0;
    this.wave = 0;
    const geometry = this.sheet();
    const material = new T.MeshStandardMaterial({ roughness: 1, metalness: 0 });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 ground;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nground=position;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 ground;
          uniform float wet;
          uniform vec4 marks[${MARKS}];
          float gHeight,gRough;
          ${noise}
          vec3 terrain(vec2 p,out float h,out float rough){
            float far=length(p-cameraPosition.xz);
            float fine=1.-smoothstep(14.,46.,far);
            float broad=gFbm(p*.11),mid=gFbm(p*.83+3.),grit=gFbm(p*7.3),speck=gNoise(p*61.)*fine;
            vec3 stones=gCell(p*3.1);
            float stone=smoothstep(.34,.18,stones.x)*step(.72,stones.z)*fine;
            vec3 soil=mix(vec3(.245,.165,.105),vec3(.36,.262,.175),mid)*(.62+.42*broad+.34*grit)*(.88+.24*speck);
            soil=mix(soil,vec3(.33,.30,.265)*(.7+.6*stones.z),stone);
            h=.05*grit+.028*stone+.006*speck+.05*mid;rough=.96;
            vec3 c=soil;
            float edge=.9*(gFbm(p*.62)-.5)+.35*(mid-.5);
            float sand=smoothstep(.8,-.8,max(abs(p.x)-15.,abs(p.y+27.5)-10.5)+3.*edge);
            float dune=sin(p.y*7.5+2.2*sin(p.x*.8+3.*broad)+4.*mid);
            c=mix(c,mix(vec3(.52,.42,.30),vec3(.60,.50,.37),mid)*(.88+.10*dune+.14*speck),sand);
            h=mix(h,.012*dune+.004*speck,sand);
            float gravel=smoothstep(.5,-.5,abs(p.y-20.)-3.+1.6*edge);
            vec3 peb=gCell(p*8.5),peb2=gCell(p*19.+5.);
            vec3 rock=mix(vec3(.25,.24,.235),vec3(.47,.45,.42),peb.z)*(1.-.65*smoothstep(.02,.0,peb.y-peb.x))*(.8+.4*peb2.z);
            float rut=exp2(-pow((abs(p.y-20.)-1.05)*3.2,2.));
            c=mix(c,mix(rock,vec3(.30,.265,.225),.65*rut)*(.9+.2*grit),gravel);
            h=mix(h,(.05-.034*rut)*(1.-smoothstep(.1,.5,peb.x)),gravel*fine);
            float turf=smoothstep(1.2,-1.6,max(abs(p.x-34.5)-17.5,max(-p.y-24.,p.y-17.))+3.4*edge);
            c=mix(c,mix(vec3(.115,.10,.050),vec3(.19,.165,.075),mid)*(.6+.7*grit),turf);
            vec2 a=abs(p);
            float pad=smoothstep(.02,-.02,max(a.x,a.y)-13.);
            vec2 slab=fract((p+13.)/4.333)*4.333,to=min(slab,4.333-slab);
            vec2 foot=fwidth(p);float px=length(foot);
            float seam=max(gLine(to.x,.016,foot.x),gLine(to.y,.016,foot.y));
            vec2 id=floor((p+13.)/4.333);
            float tone=gHash(id+3.);
            float pores=smoothstep(.80,.97,gNoise(p*47.)*.7+.4*gNoise(p*23.))*smoothstep(16.,4.,far);
            float stain=smoothstep(.52,.80,gFbm(p*.42+9.));
            vec3 wear=vec3(.37,.36,.34)*(.80+.16*tone+.26*(broad-.5)+.24*(grit-.5)+.10*(speck-.5));
            wear*=1.-.30*stain-.16*pores;
            vec2 w=p+1.1*vec2(gFbm(p*.55),gFbm(p*.55+31.))+.16*vec2(gFbm(p*4.1),gFbm(p*4.1+17.))+.03*vec2(gNoise(p*31.),gNoise(p*31.+9.));
            vec3 crackCell=gCell(w*.19+2.);
            float hair=mix(.0009,.0052,pow(gNoise(p*1.7+5.),2.))*(.6+.8*gNoise(p*13.));
            float crackled=smoothstep(.57,.70,gNoise(p*.27+4.));
            float crack=gLine(crackCell.y-crackCell.x,hair,px*.22)*crackled;
            float chipped=smoothstep(.030,.0,crackCell.y-crackCell.x)*smoothstep(.62,.8,gNoise(p*5.3))*crackled*smoothstep(.03,.008,px);
            wear*=(1.-.66*seam)*(1.-.72*crack)*(1.-.22*chipped);
            wear=mix(wear,soil*.8,.5*smoothstep(12.2,13.,max(a.x,a.y)+edge));
            float ring=min(abs(length(p)-5.),abs(length(p)-10.));
            float paint=gLine(ring,.045,px)*smoothstep(.36,.52,grit+.25*mid);
            float cross=smoothstep(.055,.035,min(a.x,a.y))*step(max(a.x,a.y),.8)*smoothstep(.3,.5,grit+.2);
            wear=mix(wear,vec3(.62,.60,.54),.8*max(paint,cross));
            c=mix(c,wear,pad);h=mix(h,.10+.010*grit-.05*seam*smoothstep(.022,.005,px)-.03*crack-.008*chipped-.003*pores,pad);rough=mix(rough,.84,pad);
            float damp=clamp(wet*(.75+.5*(1.-mid)),0.,1.);
            float puddle=smoothstep(.56,.40,gFbm(p*.34+17.)+.25*(1.-wet))*wet*(1.-.8*max(sand,turf));
            c*=mix(1.,.52,damp);rough=mix(rough,.42,damp*.7);
            rough=mix(rough,.045,puddle);h=mix(h,.02,puddle);c*=1.-.45*puddle;
            for(int i=0;i<${MARKS};i++){
              vec4 m=marks[i];
              if(m.w<=0.)continue;
              vec2 q=p-m.xy;float r=length(q)/m.z;
              if(r>1.7)continue;
              float angle=atan(q.y,q.x);
              float ray=gNoise(vec2(angle*5.+m.x*3.,m.y))*.6+gNoise(vec2(angle*17.,m.x+r))*.4;
              float burn=smoothstep(1.35,.12,r+.75*(ray-.45)+.35*(mid-.5))*m.w;
              c=mix(c,c*.10+vec3(.007),burn*(.86+.14*grit));
              h-=.02*burn;rough=mix(rough,.97,burn*(1.-puddle));
            }
            return c;
          }`)
        .replace('#include <map_fragment>', `
          diffuseColor.rgb=terrain(ground.xz,gHeight,gRough);`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gRough;')
        .replace('#include <normal_fragment_maps>', `
          {
            vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
            vec3 r1=cross(dy,normal),r2=cross(normal,dx);
            float det=dot(dx,r1);
            vec3 slope=sign(det)*(dFdx(gHeight)*r1+dFdy(gHeight)*r2);
            normal=normalize(max(abs(det),1e-9)*normal-1.35*slope*smoothstep(60.,6.,length(vViewPosition)));
          }`);
    };
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.receiveShadow = true;
    this.root.add(this.mesh);
    this.basin();
  }
  sheet() {
    const rows = [], axis = [];
    for (let i = -34; i <= 34; i++) {
      const k = Math.abs(i) / 34;
      axis.push(Math.sign(i) * (k < 0.55 ? k * 120 : 66 + (k - 0.55) ** 1.6 * 1250));
    }
    for (const edge of [pool.x0, pool.x1]) axis.push(edge);
    const xs = [...new Set(axis)].sort((a, b) => a - b);
    const zs = [...new Set([...axis.filter(v => v !== pool.x0 && v !== pool.x1), pool.z0, pool.z1])].sort((a, b) => a - b);
    const p = [], n = [];
    const at = (x, z) => [x, heightAt(x, z), z];
    const up = (x, z) => new T.Vector3(heightAt(x - 1, z) - heightAt(x + 1, z), 2, heightAt(x, z - 1) - heightAt(x, z + 1)).normalize().toArray();
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) {
      const [a, b, c, d] = [xs[i], xs[i + 1], zs[j], zs[j + 1]];
      if (a >= pool.x0 && b <= pool.x1 && c >= pool.z0 && d <= pool.z1) continue;
      for (const [x, z] of [[a, c], [a, d], [b, d], [a, c], [b, d], [b, c]]) {
        p.push(...at(x, z));
        n.push(...up(x, z));
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
    return g;
  }
  basin() {
    const { x0, x1, z0, z1 } = pool, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const concrete = new T.MeshStandardMaterial({ color: 0x75726b, roughness: 0.9 });
    const add = (sx, sy, sz, x, y, z) => {
      const m = new T.Mesh(new T.BoxGeometry(sx, sy, sz), concrete);
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      this.root.add(m);
    };
    add(w + 1, 0.2, d + 1, cx, -2.6, cz);
    for (const s of [-1, 1]) {
      add(0.5, 2.85, d + 1, cx + s * (w / 2 + 0.25), -1.2, cz);
      add(w + 1, 2.85, 0.5, cx, -1.2, cz + s * (d / 2 + 0.25));
    }
    const material = new T.MeshPhysicalMaterial({ color: 0x0e2529, roughness: 0.045, metalness: 0, ior: 1.33, transparent: true, opacity: 0.94 });
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 ground;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nground=(modelMatrix*vec4(position,1.)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
          varying vec3 ground;uniform float time,flow;uniform vec4 ripples[4];
          ${noise}
          vec2 slopeAt(vec2 p){
            vec2 s=vec2(0.);float a=.52,k=1.1;
            float gust=.55+.75*gFbm(p*.13+time*.05);
            for(int i=0;i<9;i++){
              float t=float(i)*2.399+.35;
              vec2 d=normalize(vec2(1.,.0)+1.15*vec2(cos(t),sin(t)));
              s+=d*a*cos(dot(d,p)*k+time*sqrt(9.8*k)*.9+t*7.+1.4*gNoise(p*k*.21+t));
              k*=1.47;a*=.80;
            }
            s*=.055*(.25+abs(flow)*1.6)*gust;
            for(int i=0;i<4;i++){
              vec4 r=ripples[i];float age=time-r.z;
              if(age<0.||age>14.)continue;
              vec2 q=p-r.xy;float d=length(q),front=d-age*2.6;
              s+=q/max(d,.1)*r.w*.5*cos(front*4.2)*exp(-.35*front*front-.24*age)/(1.+.12*d);
            }
            return s;
          }`)
        .replace('#include <normal_fragment_maps>', `
          vec2 slope=slopeAt(ground.xz)*mix(1.,.35,smoothstep(8.,46.,length(vViewPosition)));
          normal=normalize((viewMatrix*vec4(-slope.x,1.,-slope.y,0.)).xyz);`);
    };
    this.water = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-Math.PI / 2), material);
    this.water.position.set(cx, -0.16, cz);
    this.water.receiveShadow = true;
    this.root.add(this.water);
  }
  mark(x, z, radius, strength = 1) {
    if (surfaceAt(x, z) === 'water') {
      this.uniforms.ripples.value[this.wave++ % 4].set(x, z, this.uniforms.time.value, strength);
      return;
    }
    this.uniforms.marks.value[this.next++ % MARKS].set(x, z, radius, strength);
  }
  clear() {
    for (const m of this.uniforms.marks.value) m.set(0, 0, 0, 0);
    for (const m of this.uniforms.ripples.value) m.set(0, 0, -99, 0);
  }
}
