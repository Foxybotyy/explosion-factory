export function medium(ctx,source,options,ash=false){
  const fx=ctx.fire({preset:ash?'Nuclear':'Campfire',light:false,wind:0,sparks:0,
    turbulence:1,shockwave:false,shadow:false,...options});
  const m=fx.volume.material;
  fx.uniforms.progress={value:0};
  const anchor=ash?'s=mushroom(at);':'s=flame(at,previous);';
  if(!m.fragmentShader.includes(anchor))throw Error('Expected Cinder volume sampling hook.');
  let frag=m.fragmentShader.replace('void main() {',
    'uniform float progress;\n'+source+'\nvoid main() {').replace(anchor,'s=earthMedium(at);');
  if(ash)frag=frag.replace('#if MODE==NUCLEAR\n    float roof=', '#if 0\n    float roof=');
  m.fragmentShader=frag;
  m.name='Cinder / '+options.name;
  return fx;
}
