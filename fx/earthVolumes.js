// Extra media for the shared ray marcher. They keep the existing
// depth, heat refraction, sampling and HDR output path.
export function medium(ctx,source,options,ash=false){
  const fx=ctx.fire({preset:ash?'Nuclear':'Campfire',light:false,wind:0,sparks:0,
    turbulence:1,shockwave:false,...options});
  const m=fx.volume.material;
  fx.uniforms.progress={value:0};
  const anchor=ash?'s=mushroom(p);':'s=flame(p,previous);';
  if(!m.fragmentShader.includes(anchor))throw Error('Expected Cinder volume sampling hook.');
  let frag=m.fragmentShader.replace('void main() {',
    'uniform float progress;\n'+source+'\nvoid main() {').replace(anchor,'s=earthMedium(p);');
  // The ash plume has its own radial bounds and reaches above the mushroom.
  if(ash)frag=frag.replace('#if MODE==NUCLEAR\n    float roof=', '#if 0\n    float roof=');
  m.fragmentShader=frag;
  m.name='Cinder / '+options.name;
  return fx;
}

// Flared high-velocity fire, breaking into a rolling envelope as it travels.
// The trailing smoke and hot bow layer separate as the core reaches ground.
// progress is the local age after contact, clamped to zero during approach.
export const comet=/* glsl */`
Medium earthMedium(vec3 p){
  float y=p.y;
  float u=progress;
  p.x+=.53*u*u-y*.27*wind;
  if(length(p.xz)>1.24)return Medium(vec3(0.),0.);
  vec3 q=vec3(p.x*3.93,y*6.2-t*3.4,p.z*3.93);
  vec4 a=field(q*.52+vec3(1.59,3.6,.0));
  vec4 b=field(q+a.xyz*1.51);
  vec4 c=field(twist*(2.14*q+.98*b.xyz));
  vec4 d=field(5.64*q+1.69*c.xyz+b.xyz*2.);
  float drift=.16+y*.91+u*.52;
  vec2 rr=p.xz+rough*drift*(.54*a.xz+.294*b.xz+.15*c.xz+.061*d.xz);
  float r=length(rr);
  float rad=.39*ss(.0,.046,y)-.22*ss(.12,.67,y)+.27*y+.28*u;
  float f=rad-r+rough*drift*(.47*a.w+.28*b.w+.17*c.y+.068*d.w);
  float heat=1.03-y*.91-r*.22+.38*b.z+.21*c.y+.14*d.z;
  float bright=ss(-.014,.24,f)*(.7+.6*b.w)+exp2(-abs(f)*22.)*(.81+.84*c.x+.35*b.y);
  bright*=fall(.29,.85,y)*fall(.0,.51,u)*ss(0.,.027,y);
  float dust=ss(-.047,.21,f)*ss(.19+.45*u,.61+.34*u,y)*smoke*fall(.32,1.38,u)*fall(.92,1.37,y);
  vec3 ash=vec3(.057,.06,.073)*(.64+1.09*a.w+.56*b.w+.48*c.w);
  ash+=base*power*exp2(-y*5.61-u*6.57)*1.6;
  float bow=exp2(-sq((y-.026-.21*r*r)*42.))*fall(.245,.525,r)*fall(0.,.18,u);
  vec3 plasma=vec3(1.,.88,.68)*bow*17.;
  return Medium(power*(plasma+bright*radiation(heat)*4.21)+dust*ash*6.,dust*6.+bright*.92*min(1.,power));
}
`;

export const funnel=/* glsl */`
Medium earthMedium(vec3 p){
  float y=p.y;
  float life=progress;
  vec2 drift=vec2(.114*sin(4.61*y-2.65*t)+.078*sin(9.4*y-2.57*t),
                  .137*cos(4.3*y-1.82*t))*y;
  drift.x+=wind*y*.45;
  vec2 center=p.xz-drift;
  float r=length(center);
  if(r>1.14||life<=.001)return Medium(vec3(.0),.0);
  float wall=(.205+.38*exp2(-14.*y)+.446*ss(.51,1.45,y))*(.64+.36*life);
  float phase=7.57*y-3.91*t+.51*sin(y*6.84-t*2.14)+.49*r;
  vec2 xy=rot(phase)*center;
  vec3 q=vec3(xy.x*4.57,y*4.92-2.31*t,xy.y*4.57);
  vec4 root=field(twist*(p*vec3(5.24,4.71,5.24)-vec3(0.,2.54*t,0.)));
  vec4 chaos=field(twist*(p*vec3(11.49,9.61,11.49)-vec3(0.,4.56*t,0.))+root.xyz);
  q+=rough*(root.xyz*.76+chaos.xyz*.41);
  vec4 a=field(.618*q);
  vec4 b=field(q+.92*a.xyz+vec3(2.,3.,6.));
  vec4 c=field(twist*(2.18*q+1.18*b.xyz)+vec3(t*.36,0.,0.));
  vec4 d=field(q*5.17+1.88*b.xyz+1.16*c.xyz);
  float fine=field(q*11.39+3.1*c.xyz+1.87*d.xyz).w;
  vec2 v=xy+rough*(.205*a.xz+.147*b.xz+.066*c.xz+.031*d.xz);
  float arm=length(v-vec2(wall*.79,.0));
  float other=length(v+vec2(wall*.81,.016));
  float windings=min(arm,other);
  float n=rough*(.148*a.y+.157*b.w+.087*c.z+.047*d.x+.027*fine+.127*root.y+.104*chaos.z);
  float radial=wall*.74-length(v)+n;
  float f=max(radial,wall*.491-windings+n*.58)-.084*root.z;
  float fade=fall(.83,1.32,y+.354*a.w+.261*b.y+.137*c.x)*fall(.88,1.11,r);
  float body=ss(-.028,.14,f);
  float front=exp2(-abs(f)*48.);
  float strands=sat(.47+1.09*a.z+1.09*b.y+.81*c.x+.62*d.w+.55*fine+.81*chaos.y+.63*root.w);
  float temp=sat(.642-.36*y+f*1.43+.39*b.z+.21*c.y+.16*d.x+.081*fine+.271*root.x);
  float core=ss(.26,.79,.37+root.y*.45+chaos.z*.31+strands*.72+a.x*.49+.46*c.y);
  float cooling=sat((1.-core)*ss(.12,.4,y));
  float k=(body*4.12+front*1.12)*fade*min(1.,power);
  float fuel=(body*(.31+strands*3.49)+front*(.74+12.16*strands))*fade*(1.-.85*cooling);
  float flare=exp2(-abs(f-.047)*53.)*strands*fall(.54,1.08,y)*fade;
  vec3 lit=radiation(temp)*fuel+radiation(.83)*flare*4.19;
  float ash=smoke*ss(-.204,.114,radial+n)*(.47*cooling+ss(.45,1.13,y-.21*c.y))*fall(1.23,1.65,y)*fall(.87,1.18,r);
  vec3 soot=vec3(.041,.044,.053)*(.83+.84*b.y+.41*c.x+.37*a.z+.98*root.x+.48*chaos.z);
  soot+=power*base*exp2(-5.81*abs(y-.62))*(.044+.036*b.x);
  float feeder=exp2(-9.94*y)*ss(-.09,.21,.746-r+root.w+.36*chaos.w+.45*b.w+.36*c.x)*fall(.92,1.14,r);
  ash+=feeder*smoke;
  life*=fall(.74,1.135,r);
  return Medium((power*lit+soot*ash*4.4+base*power*feeder*1.45)*life,(k+ash*4.4)*life);
}
`;

export const eruption=/* glsl */`
Medium earthMedium(vec3 p){
  float y=p.y;
  float height=progress;
  if(y>height+.28)return Medium(vec3(.0),.0);
  float growth=ss(0.,1.37,y);
  p.x-=(.32+.58*wind)*y*y;
  p.z-=.09*y*sin(y*5.-t);
  float r=length(p.xz);
  float radius=.157+.39*y+.19*growth+.084*sin(y*14.7-5.6*t);
  if(r>radius+.39)return Medium(vec3(.0),.0);
  float crown=height-y;
  float plume=min(radius-r,crown*1.33);
  vec3 q=vec3(p.x*4.53,y*7.12-t*2.14,p.z*4.53);
  vec4 a=field(.637*q);
  vec4 b=field(twist*(q*1.41+a.xyz));
  vec3 z=q+rough*(.67*a.xyz+.376*b.xyz);
  vec4 c=blob(z);
  vec4 d=blob(twist*z*2.56+.62*b.xyz);
  vec4 e=blob(z*6.06+d.xyz*.28+.75*b.xyz);
  float fine=field(z*9.7+.5*c.xyz+.61*e.xyz).w;
  float billow=(.36*a.w+.18*b.w+.314*c.w+.175*d.w+.1*e.w+.042*fine)*rough;
  float turrets=rough*(.071*c.y+.062*b.z+.023*fine)*ss(.16,.64,y);
  float f=plume+billow+turrets;
  float root=ss(.0,.055,y);
  float mask=fall(1.09,1.61,y)*fall(1.05,1.41,r);
  float density=ss(-.046,.055,f)*root*mask;
  if(density<.0001)return Medium(vec3(.0),0.);
  vec3 nor=normalize(vec3(p.x,.27,p.z)+c.xyz*.84+transpose(twist)*d.xyz*.53+e.xyz*.33);
  float sky=ss(-.54,.86,dot(nor,normalize(vec3(-.35,.82,-.43))));
  float light=exp2(-max(.0,f)*6.)*(.53+.41*c.w+.36*d.w+.31*e.w+.18*fine);
  float heat=.969-1.72*y-.36*r+rough*(.494*a.y+.248*b.x-.41*c.w-.36*d.w-.16*e.w+.2*fine)+.69*f;
  float fire=ss(.19,.62,heat)*fall(.44,.87,y);
  vec3 ash=vec3(.007,.006,.009)+vec3(.183,.191,.211)*sky*light*(1.+.41*fine);
  ash+=base*power*exp2(-5.64*abs(y-.2))*(.079+.69*light*(.73-.59*nor.y));
  vec3 hot=radiation(heat)*(.82+1.24*fire);
  float k=density*mix(smoke*28.,15.,fire);
  return Medium(mix(ash,hot*power,fire)*k,k);
}
`;
