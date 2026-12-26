import * as T from 'three';

export const times = {
  Noon: { sun: [-0.42, 0.8, 0.43], color: [1, 0.95, 0.87], power: 4.4, zenith: [0.1, 0.23, 0.52], horizon: [0.6, 0.71, 0.82], glow: [1, 0.93, 0.8], cloud: 0.46, stars: 0, exposure: 0.6, fog: 0.0052 },
  Sunset: { sun: [-0.78, 0.17, -0.6], color: [1, 0.5, 0.2], power: 3.1, zenith: [0.06, 0.1, 0.24], horizon: [0.5, 0.25, 0.15], glow: [1.5, 0.5, 0.13], cloud: 0.52, stars: 0, exposure: 0.8, fog: 0.0042 },
  Overcast: { sun: [0.3, 0.86, 0.4], color: [0.92, 0.96, 1], power: 0.75, zenith: [0.38, 0.41, 0.45], horizon: [0.56, 0.59, 0.61], glow: [0.6, 0.62, 0.64], cloud: 1, stars: 0, exposure: 0.8, fog: 0.0092 },
  Night: { sun: [0.5, 0.62, -0.6], color: [0.52, 0.66, 1], power: 0.34, zenith: [0.005, 0.009, 0.022], horizon: [0.016, 0.024, 0.042], glow: [0.05, 0.065, 0.1], cloud: 0.4, stars: 1, exposure: 1.35, fog: 0.005 }
};

const fragmentShader = `
  uniform vec3 sun, sunColor, zenith, horizon, glow;
  uniform float cloud, stars, time, disk;
  varying vec3 ray;
  float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float noise(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float fbm(vec2 p){
    float s=0.,a=.5;
    for(int i=0;i<6;i++){s+=a*noise(p);p=mat2(1.62,1.18,-1.18,1.62)*p+3.1;a*=.5;}
    return s;
  }
  void main(){
    vec3 d=normalize(ray);
    float y=max(d.y,0.),mu=max(dot(d,sun),0.);
    float air=exp(-y*4.6);
    vec3 c=mix(zenith,horizon,air);
    c+=glow*(.20*pow(mu,6.)*(.35+.65*air)+.34*pow(mu,48.));
    vec2 q=d.xz/(d.y+.13)*1.25+vec2(time*.004,0.);
    float body=fbm(q+.6*fbm(q*1.7));
    float cover=mix(.66,.18,cloud);
    float k=smoothstep(cover,cover+.27,body)*smoothstep(.0,.16,d.y);
    float toward=fbm(q+sun.xz*.24+.6*fbm(q*1.7));
    float lit=clamp(.62+2.1*(body-toward),0.,1.);
    vec3 shade=mix(zenith,horizon,.62)*.86;
    vec3 bright=shade+sunColor*(.10+.16*pow(mu,5.))*lit;
    c=mix(c,mix(shade,bright,lit),k*mix(.88,.60,cloud*cloud));
    vec2 cell=vec2(atan(d.x,d.z)*190.,asin(d.y)*190.);
    vec2 at=floor(cell);float luck=hash(at);
    vec2 to=fract(cell)-.5-.5*(vec2(hash(at+7.3),hash(at+19.1))-.5);to.x*=cos(asin(d.y));
    float star=step(.9925,luck)*exp(-26.*dot(to,to))*(.15+1.6*pow(hash(at+3.7),6.));
    c+=star*stars*(1.-k)*smoothstep(.04,.3,d.y)*vec3(.55,.62,.75);
    c+=disk*sunColor*(1.-k)*smoothstep(.99965,.99992,dot(d,sun))*7.;
    if(d.y<0.)c=mix(horizon,horizon*vec3(.40,.36,.32),smoothstep(0.,-.12,d.y));
    gl_FragColor=vec4(c,1.);
  }`;

export class Sky {
  constructor(renderer, scene) {
    this.renderer = renderer;
    this.scene = scene;
    const color = () => ({ value: new T.Color() });
    this.uniforms = { sun: { value: new T.Vector3() }, sunColor: color(), zenith: color(), horizon: color(), glow: color(), cloud: { value: 0 }, stars: { value: 0 }, time: { value: 0 }, disk: { value: 1 } };
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms, fragmentShader, side: T.BackSide, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}'
    });
    this.dome = new T.Mesh(new T.SphereGeometry(20, 48, 24), material);
    this.dome.frustumCulled = false;
    this.dome.renderOrder = -1000;
    this.sun = new T.DirectionalLight();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(4096, 4096);
    Object.assign(this.sun.shadow.camera, { left: -34, right: 34, top: 30, bottom: -30, near: 1, far: 150 });
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.03;
    scene.add(this.dome, this.sun, this.sun.target);
    scene.fog = new T.FogExp2(0xffffff, 0.005);
    this.pmrem = new T.PMREMGenerator(renderer);
  }
  set(name) {
    const s = times[name], u = this.uniforms;
    this.name = name;
    this.exposure = s.exposure;
    u.sun.value.set(...s.sun).normalize();
    u.sunColor.value.setRGB(...s.color).multiplyScalar(s.power);
    for (const key of ['zenith', 'horizon', 'glow']) u[key].value.setRGB(...s[key]);
    u.cloud.value = s.cloud;
    u.stars.value = s.stars;
    this.sun.color.setRGB(...s.color);
    this.sun.intensity = s.power;
    this.sun.position.copy(u.sun.value).multiplyScalar(70);
    this.scene.fog.color.setRGB(...s.horizon);
    this.scene.fog.density = s.fog;
    const world = new T.Scene(), dome = this.dome.clone();
    world.add(dome);
    u.disk.value = 0;
    const next = this.pmrem.fromScene(world, 0, 0.1, 60);
    u.disk.value = 1;
    this.scene.environment = next.texture;
    this.map?.dispose();
    this.map = next;
  }
  update(time) {
    this.uniforms.time.value = time;
  }
}
