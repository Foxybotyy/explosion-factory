import {medium} from './earthVolumes.js';

const column=`
uniform vec4 source;
uniform vec4 motion;
uniform vec3 pale,dark;
uniform float glow;
vec4 eddies(vec3 q,float scale,float n){
  return blob(q*scale*exp2(-n)+n*vec3(.37,.11,.59)+vec3(0.,0.,.11*t));
}
Medium earthMedium(vec3 p){
  float y=p.y,up=max(0.,y-source.z*.5);
  if(progress<.002||y<source.z*.35||y>source.w)return Medium(vec3(0.),0.);
  float birth=y-motion.x*t;
  vec4 swing=field(vec3(.7,birth*.42,seed*.13+4.1));
  vec4 gust=field(vec3(2.9,birth*1.15,seed*.17+1.3));
  vec2 bend=windDir*motion.z*wind*(up+.16*up*up)+(1.5*swing.xz+.62*gust.xz)*up*(.34+.13*up);
  vec2 c=p.xz-bend;
  float gather=ss(.2,1.7,up);
  float puffs=field(vec3(5.1,birth*(.9/source.y)*.42,seed*.11)).w;
  float wide=(source.y+motion.y*up)*(1.+.55*swing.w+1.15*puffs*ss(.0,.5,up));
  wide*=1.+ss(.0,.3,source.x)*1.3*field(vec3(c.x*1.5/source.y,birth*.5,seed*.19+2.)).w;
  float along=max(0.,abs(c.x)-source.x*(1.-.62*gather));
  float d=length(vec2(along,c.y));
  if(d>wide*2.3+.05)return Medium(vec3(0.),0.);
  float fine=ss(24.,110.,steps);
  vec3 q=vec3(c.x,birth,c.y);
  float level=max(0.,log2(wide/source.y)),n=floor(level),mixer=ss(.15,.85,level-n);
  float k=.62/source.y;
  vec4 big=mix(eddies(q,k,n),eddies(q,k,n+1.),mixer);
  float now=k*exp2(-level);
  vec3 w=q+big.xyz*.55/now;
  vec4 mid=mix(eddies(twist*w,k*2.15,n),eddies(twist*w,k*2.15,n+1.),mixer);
  vec4 small=mix(eddies(w+mid.xyz*.2/now,k*4.7,n),eddies(w+mid.xyz*.2/now,k*4.7,n+1.),mixer);
  float grain=field(twist*w*k*9.6*exp2(-n)+small.xyz).w*fine;
  float billow=.52*big.w+.30*mid.w+.155*small.w+.05*grain;
  float f=1.-d/wide+rough*2.15*billow;
  float old=ss(.35,1.,y/source.w);
  f-=.30*old*(1.+1.6*swing.y)+.5*old*ss(-.1,.35,mid.x);
  float soft=mix(.16,.62,ss(0.,.7,up/source.w));
  float density=ss(-.03,soft,f)*ss(source.z*.35,source.z*1.25,y+.5*source.z*big.y)*fall(source.w*.70,source.w*.98,y+.35*billow);
  if(density<.0004)return Medium(vec3(0.),0.);
  float thin=source.y/wide;
  float thick=density*motion.w*smoke*pow(thin,1.25)*(.45+1.1*ss(-.25,.3,billow))*progress;
  smokeNormal=normalize(.42*vec3(c.x,.15*wide,c.y)/max(d,.3*wide)+.95*big.xyz+.62*transpose(twist)*mid.xyz+.40*small.xyz);
  scatter=thick*mix(dark,pale,ss(.10,.75,y/source.w))*(.50+.72*ss(-.26,.26,billow));
  vec3 under=base*power*glow*exp(-2.4*up/source.z)*sat(.5+1.6*mid.w);
  return Medium(under*thick,thick);
}
`;

export function plume(ctx,{size,length=0,width,from,top,speed,spread=.17,lean=1.,strength=9.,glow=.55,pale,dark,box=[2.3,2,2.3],color='#ff5b09',name='smoke'}){
  const fx=medium(ctx,column,{width:size*2,height:size,smoke:1,color,box,solid:true,name});
  const u=fx.uniforms,v=(...n)=>n.map(x=>x/size);
  fx.volume.material.defines.COLUMN=1;
  u.source={value:{x:0,y:0,z:0,w:0}};u.motion={value:{x:0,y:0,z:0,w:0}};
  Object.assign(u.source.value,Object.fromEntries(['x','y','z','w'].map((k,i)=>[k,v(length,width,from,top)[i]])));
  Object.assign(u.motion.value,{x:speed/size,y:spread,z:lean,w:strength*size});
  u.glow={value:glow};u.pale={value:pale};u.dark={value:dark};
  u.puff.value=1;
  return (t,s,amount=1)=>{
    fx.seek(t);u.progress.value=amount;
  };
}
