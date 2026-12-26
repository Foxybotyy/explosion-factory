import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MARKS } from './ground.js';

const random = (s => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296))(4177);
const grain = `
  float pHash(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
  float pNoise(vec3 p){
    vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(mix(pHash(i),pHash(i+vec3(1,0,0)),f.x),mix(pHash(i+vec3(0,1,0)),pHash(i+vec3(1,1,0)),f.x),f.y),
      mix(mix(pHash(i+vec3(0,0,1)),pHash(i+vec3(1,0,1)),f.x),mix(pHash(i+vec3(0,1,1)),pHash(i+vec3(1)),f.x),f.y),f.z);
  }
  float pFbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*pNoise(p);p=p.yzx*2.03+5.1;a*=.5;}return s;}`;

export function surface(body, options = {}) {
  const material = new T.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...options });
  material.customProgramCacheKey = () => body;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 local;varying float pick;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        local=position;pick=0.;
        #ifdef USE_INSTANCING
          pick=fract(float(gl_InstanceID)*.61803);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 local;varying float pick;float pHeight,pRough,pMetal;${grain}`)
      .replace('#include <map_fragment>', `
        vec3 P=local+pick*7.;pHeight=0.;pRough=roughness;pMetal=metalness;vec3 C=diffuseColor.rgb;
        ${body}
        diffuseColor.rgb=C;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=pRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=pMetal;')
      .replace('#include <normal_fragment_maps>', `{
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition),r1=cross(dy,normal),r2=cross(normal,dx);
        float det=dot(dx,r1);
        normal=normalize(max(abs(det),1e-9)*normal-sign(det)*(dFdx(pHeight)*r1+dFdy(pHeight)*r2)*smoothstep(26.,3.,length(vViewPosition)));}`);
  };
  return material;
}

export const looks = {
  brick: () => surface(`
    float n=pFbm(P*9.),f=pNoise(P*74.);
    C=mix(vec3(.30,.105,.062),vec3(.44,.185,.11),pick)*(.62+.62*n)*(.86+.28*f);
    C=mix(C,vec3(.42,.38,.34),smoothstep(.60,.78,pFbm(P*4.+3.))*.55);
    pHeight=.007*n+.0024*f;pRough=.93;`),
  concrete: () => surface(`
    float n=pFbm(P*3.),f=pNoise(P*58.),hole=smoothstep(.86,.94,pNoise(P*34.));
    C=vec3(.40,.39,.37)*(.70+.5*n)*(.90+.2*f)*(1.-.35*hole);
    C*=1.-.35*smoothstep(.5,.75,pFbm(vec3(P.x*2.,P.y*.35,P.z*2.)+8.));
    pHeight=.010*n-.004*hole+.0016*f;pRough=.9;`),
  wood: () => surface(`
    vec3 g=abs(normalize(cross(dFdx(local),dFdy(local)))).y>.6?P.xzy:P;
    float plank=floor(g.y*5.2+.5),gap=smoothstep(.045,.0,abs(fract(g.y*5.2+.5)-.5)-.455);
    float rings=pFbm(vec3(g.x*1.4+plank*3.,g.y*26.,g.z*1.4));
    float streak=pNoise(vec3(g.x*4.+plank*9.,g.y*120.,g.z*4.));
    C=mix(vec3(.20,.125,.066),vec3(.44,.30,.175),rings)*(.72+.35*pHash(vec3(plank,pick,2.)))*(.85+.3*streak);
    C=mix(C,vec3(.27,.255,.235),.35*pFbm(P*2.));
    C*=mix(.18,1.,gap);pHeight=.007*rings+.0025*streak+.012*gap;pRough=.88;`),
  drum: tint => surface(`
    float n=pFbm(P*5.),f=pNoise(P*44.);
    float bands=exp2(-pow((abs(P.y-pick*7.)-.15)*70.,2.));
    float worn=smoothstep(.56,.66,n+.16*bands+.10*smoothstep(.36,.44,abs(local.y)));
    vec3 rust=mix(vec3(.13,.045,.016),vec3(.36,.155,.055),pFbm(P*19.));
    C=mix(C*(.72+.42*n),rust,worn);pRough=mix(.42+.2*f,.94,worn);pMetal=mix(.25,.1,worn);
    pHeight=.004*worn*f;`, { color: tint }),
  steel: () => surface(`
    float n=pFbm(P*4.);C=vec3(.30,.31,.32)*(.7+.5*n);
    float rust=smoothstep(.58,.72,pFbm(P*6.+2.));C=mix(C,vec3(.24,.11,.05),rust);
    pMetal=mix(.85,.1,rust);pRough=mix(.42,.9,rust);`),
  wax: () => surface(`
    C=vec3(.80,.70,.53)*(.92+.14*pFbm(P*6.));pRough=.42;pHeight=.004*pFbm(P*7.);`, { emissive: 0xff7a22, emissiveIntensity: 0.05 })
};
looks.bark = () => surface(`
  float n=pFbm(vec3(P.x*22.,P.y*3.,P.z*22.)),f=pNoise(P*60.);
  float split=smoothstep(.40,.52,pFbm(vec3(P.x*16.,P.y*7.,P.z*16.)+4.));
  C=mix(vec3(.018,.014,.012),vec3(.10,.062,.038),n*split)*(.7+.5*f);
  pHeight=.018*n*split;pRough=.95;`);

export function bevel(x, y, z, r) {
  const g = new T.BoxGeometry(x, y, z, 3, 3, 3), p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), c = new T.Vector3();
  const half = new T.Vector3(x / 2, y / 2, z / 2), axis = ['x', 'y', 'z'];
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (const a of axis) {
      const s = Math.sign(v[a]), full = Math.abs(v[a]) > half[a] - 1e-5;
      if (!full) v[a] = s * (half[a] - r);
      c[a] = s * (half[a] - r);
    }
    const flats = axis.filter(a => Math.abs(v[a]) > half[a] - 1e-5);
    if (flats.length > 1) {
      const d = v.clone().sub(c).normalize();
      v.copy(c).addScaledVector(d, r);
      n.setXYZ(i, d.x, d.y, d.z);
    }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}

export function drum(r = 0.29, h = 0.88) {
  const q = [[0, 0], [r * 0.9, 0], [r * 0.93, 0.012], [r, 0.0], [r * 1.02, 0.015], [r, 0.035]];
  for (const y of [h / 3, 2 * h / 3]) for (const [d, k] of [[-0.022, 1], [-0.01, 1.035], [0.01, 1.035], [0.022, 1]]) q.push([r * k, y + d]);
  q.push([r, h - 0.035], [r * 1.02, h - 0.015], [r, h], [r * 0.93, h - 0.012], [r * 0.9, h - 0.025], [0, h - 0.022]);
  const body = new T.LatheGeometry(q.map(([x, y]) => new T.Vector2(x, y - h / 2)), 40);
  const cap = new T.CylinderGeometry(0.04, 0.04, 0.03, 14).translate(r * 0.55, h / 2 - 0.012, 0);
  return mergeGeometries([body.toNonIndexed(), cap.toNonIndexed()]);
}

export function shards(width, height, count) {
  const cols = Math.round(Math.sqrt(count * width / height)), rows = Math.round(count / cols), points = [];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) {
    const inner = i && j && i < cols && j < rows;
    points.push([(i / cols - 0.5) * width + (inner ? (random() - 0.5) * width / cols * 0.8 : 0), (j / rows - 0.5) * height + (inner ? (random() - 0.5) * height / rows * 0.8 : 0)]);
  }
  const out = [], at = (i, j) => points[j * (cols + 1) + i];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
    for (const face of random() < 0.5 ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]]) {
      const x = (face[0][0] + face[1][0] + face[2][0]) / 3, y = (face[0][1] + face[1][1] + face[2][1]) / 3;
      const shape = new T.Shape(face.map(p => new T.Vector2(p[0] - x, p[1] - y)));
      out.push({ x, y, geometry: new T.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: false }) });
    }
  }
  return out;
}

export function stone(size) {
  const g = new T.IcosahedronGeometry(1, 3), p = g.attributes.position, s = random() * 90, v = new T.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.16 * Math.sin(v.x * 2.7 + s) * Math.cos(v.y * 2.3 + s) + 0.09 * Math.sin(v.z * 5.1 + s * 2) + 0.03 * Math.sin(v.x * 13 + v.y * 11 + s);
    p.setXYZ(i, v.x * k * size, v.y * k * size * 0.68, v.z * k * size * 0.88);
  }
  g.computeVertexNormals();
  return g;
}

export function sign(text) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#d9d3c4'; g.fillRect(0, 0, 256, 160);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(70,50,35,${random() * 0.11})`; g.fillRect(random() * 256, random() * 160, random() * 22, random() * 3); }
  g.fillStyle = '#23221f'; g.font = '700 104px "Segoe UI",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 86);
  const map = new T.CanvasTexture(c);
  map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
  return new T.MeshStandardMaterial({ map, roughness: 0.75 });
}

export function rainfall(count = 5200) {
  const g = new T.InstancedBufferGeometry(), seeds = new Float32Array(count * 4);
  g.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3));
  for (let i = 0; i < seeds.length; i++) seeds[i] = random();
  g.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4));
  const uniforms = { time: { value: 0 }, amount: { value: 0 }, wind: { value: 0 }, light: { value: new T.Color() } };
  const material = new T.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: `
      attribute vec4 seed;uniform float time,amount,wind;varying float along,side,fade;
      void main(){
        float speed=8.5+2.*seed.w;
        vec3 fall=normalize(vec3(wind*3.2,-speed,0.));
        vec3 p=vec3(seed.x,seed.y,seed.z)*vec3(26.,15.,26.)+vec3(wind*3.2*time,-speed*time,0.);
        vec3 middle=cameraPosition+vec3(0.,2.,0.);
        p=middle+mod(p-middle,vec3(26.,15.,26.))-vec3(13.,7.5,13.);
        p-=fall*position.y*(.20+.13*seed.w);
        vec4 v=viewMatrix*vec4(p,1.);
        vec3 axis=(viewMatrix*vec4(fall,0.)).xyz;
        float wide=max(.0016,-v.z*.00055);
        v.xy+=normalize(vec2(-axis.y,axis.x)+1e-5)*position.x*wide;
        along=position.y;side=position.x;
        fade=step(seed.w,amount)*step(.0,p.y)*smoothstep(.5,1.8,-v.z)*smoothstep(14.,8.,-v.z)*min(1.,.0016/wide+.35);
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform vec3 light;varying float along,side,fade;
      void main(){gl_FragColor=vec4(light,fade*(1.-side*side)*sin(along*3.1416)*.34);}`
  });
  const mesh = new T.Mesh(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  return { mesh, uniforms };
}

export function grass(uniforms, count) {
  const p = [], n = [], u = [];
  for (let b = 0; b < 6; b++) {
    const a = b * 1.05 + random(), r = 0.02 + 0.09 * random(), lean = 0.08 + 0.22 * random(), h = 0.55 + 0.45 * random(), w = 0.007 + 0.006 * random();
    const cx = Math.cos(a * 2.3) * r, cz = Math.sin(a * 2.3) * r, dx = Math.cos(a), dz = Math.sin(a), rows = [0, 0.4, 0.75, 1];
    const at = (k, s) => [cx + dx * lean * k * k * h - dz * w * s * (1 - k * 0.92), h * k * (1 - 0.12 * k), cz + dz * lean * k * k * h + dx * w * s * (1 - k * 0.92)];
    for (let i = 0; i < 3; i++) for (const [k, s] of [[rows[i], -1], [rows[i], 1], [rows[i + 1], 1], [rows[i], -1], [rows[i + 1], 1], [rows[i + 1], -1]]) {
      p.push(...at(k, s)); n.push(-dx * 0.3, 1, -dz * 0.3); u.push(k, b / 6);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(u, 2));
  const material = new T.MeshStandardMaterial({ roughness: 0.8, side: T.DoubleSide });
  material.defines = { USE_UV: '' };
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float time,flow;uniform vec4 marks[${MARKS}];varying vec3 blade;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec2 root=instanceMatrix[3].xz;
          float k=uv.x,pick=fract(sin(dot(root,vec2(12.98,78.23)))*43758.5);
          float gust=sin(root.x*.42-time*(1.1+abs(flow)*2.)+sin(root.y*.3+time*.4))+.4*sin(root.x*1.7+root.y*1.1-time*3.7);
          float bend=k*k*(flow*.42+(.05+.17*abs(flow))*gust);
          float burnt=0.;
          for(int i=0;i<${MARKS};i++){
            vec4 m=marks[i];
            if(m.w<=0.)continue;
            float d=length(root-m.xy)/m.z;
            burnt=max(burnt,m.w*smoothstep(1.3+.35*pick,.55,d));
          }
          transformed.y*=mix(1.,.10+.16*pick,burnt);
          transformed.x+=bend*(1.-burnt);transformed.y-=.4*bend*bend;
          blade=vec3(k,pick,burnt);
        }`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 blade;')
      .replace('#include <map_fragment>', `
        vec3 leaf=clamp(blade,0.,1.);
        vec3 straw=mix(vec3(.20,.155,.062),vec3(.50,.40,.20),leaf.x);
        vec3 green=mix(vec3(.055,.075,.022),vec3(.20,.235,.075),leaf.x);
        diffuseColor.rgb=mix(straw,green,smoothstep(.45,.95,leaf.y))*(.42+.68*leaf.x);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.011,.010),leaf.z);`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);');
  };
  const mesh = new T.InstancedMesh(g, material, count), m = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), s = new T.Vector3(), at = new T.Vector3();
  for (let i = 0; i < count; i++) {
    let x, z, keep;
    do {
      x = 17 + random() * 35; z = -24 + random() * 41;
      const edge = Math.max(Math.abs(x - 34.5) - 17.5, Math.max(-z - 24, z - 17));
      const clump = 0.5 + 0.5 * Math.sin(x * 0.9 + 1.7 * Math.sin(z * 0.6)) * Math.cos(z * 0.8 + x * 0.21);
      keep = random() < Math.min(1, -edge * 0.5) * (0.3 + 0.7 * clump);
    } while (!keep);
    const h = 0.28 + 0.42 * random() ** 1.6;
    mesh.setMatrixAt(i, m.compose(at.set(x, 0, z), q.setFromAxisAngle(up, random() * 6.283), s.set(0.9 + random() * 0.8, h, 0.9 + random() * 0.8)));
  }
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}
export { random };
