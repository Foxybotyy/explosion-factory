import {V,tau,smooth,windowed,group,lamp,glow,scorch,relief,rocks,streaks,uniforms,drive} from './earthCommon.js';
const {sin,cos,exp,max,min,pow}=Math;

export function crater(ctx){
  const u=uniforms();
  const base=group(ctx.root);
  relief(base,2.52,(x,z,r,a,f)=>{
    const radius=r+.076*sin(9*a)+.047*sin(16*a)+.103*cos(5*a);
    const ribs=.40+.070*sin(7*a)+.038*sin(13*a)+.022*cos(29*a);
    const chips=.027*cos(28*x+sin(z*16.))+.019*sin(35*z+3.*x);
    return .03+(.057+chips)*smooth(.04,.87,r)*(1-smooth(1.25,2.5,r))
      +ribs*exp(-((radius-1.31)**2)*9.21)-.1*smooth(.82,1.,f);
  },`
    float r=length(p.xz);
    vec2 dir=p.xz/max(.01,r);
    float f=fbm(dir*6.4+p.xz*1.5+rough*.68+seed*.13);
    float seams=exp2(-abs(f-.49)*95.)+.56*exp2(-abs(f-.68)*82.);
    float vein=exp2(-abs(fbm(p.xz*6.21+grain*.34)-.5)*77.);
    float cooling=exp(-.395*time);
    float magma=(1.-smoothstep(.55,1.23,r+.39*(rough-.5)))*(.22+grain*1.2);
    float heat=cooling*(magma+.18*rough)+.67*seams+.71*vein;
    float bowl=1.-smoothstep(.15,1.28,r+.20*(rough-.5));
    float wall=smoothstep(.35,.95,r)*(1.-smoothstep(1.05,1.36,r));
    vec3 soil=mix(vec3(.105,.074,.050),vec3(.205,.150,.102),grain)*(.55+1.*rough)*1.5*daylight(normalize(mat3(modelMatrix)*N));
    vec3 colorOut=soil*(1.-.90*bowl)*(1.+wall*.6*dot(dir,-sunWay.xz));
    float glowing=(1.-smoothstep(.25,.95,r+rough*.42))*cooling;
    colorOut+=energy*molten(heat*.62,tint)*heat*glowing*.7;
  `,u);
  const scorchMark=scorch(ctx.root,3.91);
  const ring=rocks(base,ctx.random,162,1);
  const R=ctx.random;
  for(let i=0;i<162;i++){
    const a=tau*R(),r=1.18+R()**2*1.23;
    const s=.051+.31*R()**3;
    const x=r*cos(a),z=r*sin(a);
    ring.set(i,x,.057+.147*exp(-((r-1.31)**2)*15),z,s,s*(.49+.65*R()),s*.83,a*11,R()**3*.30);
  }
  return (t,s)=>{
    base.visible=t>0;
    scorchMark(t,s);
    if(t<0)return;
    const x=.18+.82*smooth(0,.38,t);
    const cooled={...s,power:s.power*(.22+.78*exp(-1.1*t))};
    base.scale.set(x,.11+.89*smooth(.04,.54,t),x);
    drive(u,t,cooled);
    ring.flush(t,cooled);
    ring.mesh.material.uniforms.energy.value*=exp(-.54*t);
  };
}
