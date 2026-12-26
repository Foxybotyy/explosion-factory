export const chargeGLSL=`
#if MODE == BLAST && STYLE == 2
float chargeRadius(){return .035+.70*(1.-exp(-13.*t))+.42*(1.-exp(-.50*t))+.040*t;}
float chargeLift(float R){return .20*R+.46*(1.-exp(-.34*t));}
Medium charge(vec3 p,float age){
  float R=chargeRadius(),lift=chargeLift(R);
  p.xz-=windDir*wind*age*(.35+.9*p.y);
  float ground=length(p.xz);
  bool surge=dustAmount>0.&&p.y<.42&&ground<1.75;
  vec3 c=vec3(p.x,p.y-lift,p.z);
  float far=length(c*vec3(1.,1.08,1.));
  bool cloud=far<R*1.75;
  if(!cloud&&!surge)return Medium(vec3(0.),0.);
  float fine=ss(30.,120.,steps);
  float late=ss(.22,.92,age);
  float k=0.;
  vec3 glow=vec3(0.);

  if(cloud){
    vec3 from=vec3(p.x,p.y-.05,p.z);
    vec3 dir=from/max(.001,length(from));
    float relax=ss(.12,2.4,t);
    vec4 bend=field(from*4.2+vec3(2.,.3,1.1));
    vec3 aim=dir+bend.xyz*(.10+.42*relax);
    vec4 broad=field(aim*2.1+seed*.13);
    vec4 sharp=field(aim*mix(5.2,7.4,ss(-.2,.2,broad.x))+vec3(1.7,.4,2.9)+seed*.07);
    vec4 thin=field(aim*14.5+vec3(3.1,1.9,.2));
    float sector=ss(-.22,.30,broad.y+.35*broad.z);
    float jet=ss(-.12,.30,broad.w)*.34+pow(ss(-.05,.34,sharp.w),1.6)*mix(.12,1.02,sector)+pow(ss(.0,.34,thin.w),2.)*.26*(1.-.6*sector);
    jet*=(1.-.96*relax)*ss(.05,.30,length(from));
    vec3 q=c/R;
    float along=dot(q,dir);
    vec3 v=mix(q-dir*along*.62,q,.25+.75*ss(.04,.7,t))*2.25-vec3(.03,.13,-.03)*t;
    vec4 wide=field(v*.9+vec3(4.1,.6,2.2));
    vec3 n=v+wide.xyz*.55*rough;
    vec4 one=blob(n+vec3(2.,5.,1.));
    vec4 two=blob(twist*n*2.25+.28*wide.xyz+vec3(.07*t,0.,3.));
    vec4 three=blob(n*5.1+.38*two.xyz);
    vec4 four=blob(twist*n*11.3+.45*three.xyz);
    float grain=field(n*19.+three.xyz*.6).w*fine;
    vec4 fray=blob(p*8.6+.5*three.xyz-vec3(0.,.2*t,0.));
    float billow=one.w*.46+two.w*.27+three.w*.15+four.w*.08*(.35+.65*fine);
    float f=.64+.80*jet-length(q*vec3(1.,mix(1.05,1.22,relax),1.))+rough*(.23*wide.w+.84*billow+.115*fray.w*(1.-.9*ss(.3,1.8,t))+.035*grain);
    f-=late*(.50*ss(-.16,.36,wide.x)*(.3+.7*late)+.22*one.y-.04);
    float density=ss(-.02,mix(.05,.36,late),f);
    if(density>.0001){
      float heat=1.75*exp(-13.*t)+1.05*exp(-5.2*t)*ss(.02,.42,f)+rough*(-.75*billow+.45*wide.y)*ss(.02,.12,t)-.24;
      float fire=ss(.16,.40,heat);
      vec3 gas=power*flameColor(ss(.12,1.25,heat))*(.35+1.1*ss(-.24,.28,billow));
      gas+=power*mix(vec3(1.,.93,.82),vec3(1.,.46,.13),ss(.025,.085,t))*(.45+.9*ss(-.25,.2,billow))*exp(-38.*t)*34.;
      float thick=density*mix(smoke*mix(33.,6.2,late),20.,fire)/max(.34,R);
      k+=thick;glow+=thick*fire*gas;
      float earth=ss(.55,-.45,q.y+.9*wide.z);
      vec3 tone=mix(vec3(.105,.098,.094),dustColor*.70,earth*min(1.,dustAmount));
      tone=mix(tone,mix(vec3(.24,.23,.22),dustColor*.8,.5*min(1.,dustAmount)),.65*late);
      scatter+=thick*(1.-fire)*tone*(.44+.74*ss(-.28,.26,billow));
      smokeNormal=normalize(.46*dir+.80*one.xyz+.64*transpose(twist)*two.xyz+.46*three.xyz+.28*transpose(twist)*four.xyz+.40*fray.xyz*(1.-.8*late));
    }
  }
  if(surge){
    vec2 way=p.xz/max(.001,ground);
    vec4 uneven=field(vec3(way*1.5,seed*.1+1.9));
    vec4 rays=field(vec3(way*6.4,.6));
    float reach=(.10+1.26*(1.-exp(-6.2*t))+.16*(1.-exp(-.6*t)))*(1.+.34*uneven.x+.26*rays.w*exp(-1.1*t));
    vec3 s=vec3(p.x*3.5,p.y*5.6-t*.3,p.z*3.5);
    s.xz*=1./(.5+.5*reach);
    vec4 warp=field(s*.6);
    vec4 a=blob(s+.6*warp.xyz);
    vec4 b=blob(twist*s*2.5+.35*a.xyz);
    vec4 d=blob(s*5.6+.35*b.xyz);
    float n=.12*a.w+.062*b.w+.03*d.w;
    float top=(.050+(.12+.13*uneven.z)*(1.-exp(-1.7*t)))*(.45+.55*ss(.0,.75,ground/max(.05,reach)));
    float f=min(top-p.y,(reach-ground)*.42)+rough*n;
    float dust=ss(-.008,mix(.05,.16,late),f)*ss(.0,.05,t)*fall(.46,.96,age);
    float thick=dust*mix(13.,2.6,ss(.03,.5,age))*(.35+.95*ss(-.18,.25,uneven.w+.5*a.x))*dustAmount*smoke;
    k+=thick;
    scatter+=thick*dustColor*.82*(.42+.62*ss(-.24,.26,a.w+.5*b.w));
    vec3 bump=normalize(.5*vec3(way.x*.4,.8,way.y*.4)+.85*a.xyz+.6*transpose(twist)*b.xyz+.35*d.xyz);
    smokeNormal=normalize(mix(smokeNormal,bump,thick/max(.001,k)));
  }
  float fade=fall(.74,1.,age);
  scatter*=fade;
  return Medium(glow*fade,k*fade);
}
#endif
`;
