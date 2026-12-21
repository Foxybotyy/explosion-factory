import * as T from 'three';
import {body,finish} from './cosmicMetal.js';

// Local origin is the exit plane. The exhaust points down the negative X axis.
export function createRocketEngine(){
  const root=new T.Group();root.name='Rocket engine';
  const m=body(root),tau=Math.PI*2;
  const alloy=finish(0x91a0b3,.72,.29),chrome=finish(0xcdd1d6,.78,.18);
  const collar=finish(0x424850,.68,.39),bronze=finish(0xae7145,.74,.31);
  const dark=finish(0x23262a,.57,.52),lining=finish(0x393842,.39,.49);
  lining.emissive.setRGB(.11,.24,.66);
  // Fine radial welds, heat-tinted metal and reflected light from the jet.
  const jacket=finish(0x888179,.58,.32);
  jacket.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 metal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nmetal=position;');
    shader.fragmentShader='varying vec3 metal;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      float ax=metal.x;
      float ang=atan(metal.y,metal.z);
      float k=sin(ang*168.);
      float brushing=fract(sin(dot(floor(vec2(ax*830.,ang*310.)),vec2(71.27,17.37)))*4181.31);
      float pattern=.55+.13*k+.17*brushing+.102*sin(147.*ax+.21*k);
      float wear=ax+.035*sin(13.*ang)+.021*sin(29.*ang);
      vec3 plating=mix(vec3(.29,.35,.45),vec3(.54,.29,.14),smoothstep(.21,.59,wear));
      plating=mix(plating,vec3(.138,.138,.252),smoothstep(.65,1.02,wear));
      diffuseColor.rgb=plating*pattern;
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 R=reflect(-normalize(vViewPosition),normal);
      float strip=exp2(-abs(R.y-.41)*14.)+.25*exp2(-abs(R.y+.24)*46.);
      totalEmissiveRadiance+=strip*vec3(.41,.51,.64)*(.49+.51*pattern)+vec3(.063,.14,.48)*exp(-ax*17.);
    `);
  };
  function section(mat,profile){
    const points=profile.map(([x,r])=>new T.Vector2(r,x));
    m.add(new T.LatheGeometry(points,128).rotateZ(-Math.PI/2),mat);
  }
  const ring=(mat,x,r,t)=>m.add(new T.TorusGeometry(r,t,8,112).rotateY(Math.PI/2),mat,x,0,0);
  const cylinder=(mat,x,r,len,y=0,z=0,n=56)=>m.tube(mat,x,y,z,r,r,len,n,0,-Math.PI/2);
  const radial=(x,r,a)=>[x,Math.sin(a)*r,Math.cos(a)*r];
  const radius=x=>.206+.358*(1-Math.pow(Math.min(1,x/1.47),1.37));
  const profile=Array.from({length:35},(_,j)=>[j*1.43/34,radius(j*1.43/34)]);
  profile.push([1.485,.214],[1.54,.224],[1.69,.324],[1.76,.343],[2.16,.343]);
  section(jacket,profile);
  section(lining,profile.slice(0,35).map(([x,r])=>[x,r-.042]));
  cylinder(lining,1.396,.19,.06);
  ring(chrome,0,.542,.028);
  for(let i=0;i<112;i++){
    const a=i*tau/112;
    m.path(i%14?jacket:alloy,i%14?.0047:.009,profile.slice(0,35).filter((_,j)=>j%4===0).map(([x,r])=>radial(x,r,a)),16);
  }
  for(const x of [.037,.091,.359,.676,.923,1.18,1.36]){
    const r=radius(x);
    ring(collar,x,r+.012,.019);
    ring(chrome,x-.012,r+.022,.006);
    ring(alloy,x+.012,r+.024,.006);
  }
  for(const [x,r] of [[.12,.593],[1.49,.266],[1.78,.39],[2.13,.407],[2.46,.43]]){
    cylinder(alloy,x,r,.052);
    ring(dark,x,r,.009);
    for(let i=0;i<32;i++){
      const a=tau*i/32;
      cylinder(i%3?chrome:bronze,x,r*.041,.078,Math.sin(a)*(r-.016),Math.cos(a)*(r-.016),6);
    }
  }
  for(let i=0;i<15;i++)ring(i%3?bronze:chrome,1.81+.02*i,.344,.009);
  cylinder(dark,2.3,.32,.31);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    m.path(i%3?alloy:bronze,.029,[[1.06,.36],[1.24,.34],[1.59,.43],[1.87,.495],[2.2,.473],[2.31,.327]].map(([x,r])=>radial(x,r,a+.4*x)),22);
  }
  for(const sign of [-1,1]){
    cylinder(collar,1.86,.156,.508,.185,sign*.532);
    cylinder(chrome,1.857,.167,.049,.185,sign*.532);
    for(let i=0;i<4;i++)cylinder(i%2?alloy:bronze,1.637+i*.133,.161,.018,.185,sign*.532);
    m.path(chrome,.068,[[1.578,.185,.532],[1.41,.212,.51],[1.38,.432,.31],[1.66,.578,.254],[1.92,.609,.233],[2.26,.491,.209],[2.31,.28,.122]].map(([x,y,z])=>[x,y,z*sign]),36);
    m.link(alloy,.049,[1.99,-.39,.42*sign],[.68,-.29,.386*sign],18);
    m.link(bronze,.074,[1.82,-.38,.416*sign],[1.15,-.326,.4*sign],18);
    for(let j=0;j<6;j++){
      const a=.031*j;
      m.path(j%2?bronze:alloy,.011,[[.37,.04,.58],[.59,.07,.54],[.99,.24,.43],[1.351,.34,.44],[1.62,.27,.58]].map(([x,y,z])=>[x,y-a,z*sign]),30);
    }
  }
  m.end();
  return root;
}
