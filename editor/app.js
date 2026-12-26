import {View} from './view.js';
import {catalog,defaults,limits} from '../engine/effect.js';
import {icon,icons} from './icons.js';
import {nodeEditor} from './nodes.js';
import {exportPanel} from './exportPanel.js';

const $=i=>document.getElementById(i),all=s=>document.querySelectorAll(s);
const listen=(id,fn)=>$(id).onclick=fn;
const title=s=>s==='Afterburner'?'Rocket engine':s.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/^./,v=>v.toUpperCase());
const keyLabels={ramp:'Ramp mix',shade:'Self shadow',shake:'Shake',haze:'Heat haze',blur:'Motion blur',autoExposure:'Auto exposure',distortion:'Lens warp',power:'Intensity',light:'Cast light',sparks:'Particles',color:'Mid tone',height:'Height',size:'Scale',smoke:'Smoke',temperature:'Temperature',turbulence:'Turbulence'};
const label=k=>keyLabels[k]||title(k);
const list=['FuelTanker','HighExplosive','MeteorImpact','Lightning','FireTornado','VehicleExplosion','Nuclear','Explosion','Campfire','Candle','Afterburner','Wildfire','Spectral'];
const cards=THUMBS;
icons();
let notice;
function toast(s){$('notice').textContent=s;clearTimeout(notice);notice=setTimeout(()=>$('notice').textContent='',3500)}
let view;
try{view=new View($('canvas'))}catch(e){$('busy').textContent='WebGL 2 with floating-point targets is required. '+e.message;throw e}
const presets=new Map();
let section='Effect',sound=false,tool='orbit',running=false,showStats=0,fx,busy=false,loadId=0;
let history=[],cursor=-1,selection=null,tracked=false,modelName='',drawing=false;
const graph=nodeEditor(view,remember,toast);
function fitSize(refit=true){
 const r=$('screen').getBoundingClientRect();
 if(!r.width||!r.height)return;
 const s=(fx?.quality==='auto'&&fx.playing?view.stage.autoScale:1)*Math.min(devicePixelRatio,1.6,1920/r.width,1280/r.height);
 view.size(r.width*s,r.height*s,refit);
}
new ResizeObserver(()=>fitSize()).observe($('screen'));
function edited(){view.dirty=true;view.stage.resetHistory()}
function redraw(){fx.seek(fx.time);edited();sync()}
function historyButtons(){
 $('undo').disabled=cursor<1;$('redo').disabled=cursor>=history.length-1;
}
function remember(){
 const s=JSON.stringify(fx.exportPreset());
 if(s===history[cursor])return;
 history.length=cursor+1;history.push(s);if(history.length>64)history.shift();
 cursor=history.length-1;historyButtons();
}
function travel(offset){
 const next=history[cursor+offset];
 if(busy||!next)return;
 cursor+=offset;const data=JSON.parse(next);fx.pause().configure(data.settings).setGraph(data.graph);
 fx.quality=data.quality;fx.tracks=data.tracks;selection=null;
 redraw();graph.reload();panel();lanes();sync();historyButtons();fitSize(false);
}
listen('undo',()=>travel(-1));listen('redo',()=>travel(1));
function tiles(){
 let s='',count=0,group='';
 for(const name of list){
   if(!(title(name)+' '+name).toLowerCase().includes($('query').value.trim().toLowerCase()))continue;
   const g=catalog[name].classic?'Originals':'Destruction & atmosphere';
   if(g!==group){s+='<h3>'+g+'</h3>';group=g}
   s+='<button class="tile'+(name===fx?.preset?' on':'')+'" data-fx="'+name+'" title="'+title(name)+'"><img draggable="false" alt="" src="'+cards[name]+'"><span>'+title(name)+'</span></button>';count++;
 }
 $('tiles').innerHTML=s||'<h3>No effects found</h3>';$('total').textContent=count;
 for(const el of all('.tile'))el.onclick=()=>{
   $('library').classList.remove('show');if(el.dataset.fx!==fx?.preset||busy)load(el.dataset.fx);
 };
}
$('query').oninput=tiles;
listen('density',()=>icon($('density'),$('tiles').classList.toggle('list')?'grid':'list'));
function changeMode(mode){
 const nodes=mode==='nodes';$('graph').hidden=!nodes;
 $('nodes').classList.toggle('on',nodes);$('viewport').classList.toggle('on',!nodes);
 if(nodes){graph.sync();$('board').style.zoom=Math.max(.64,Math.min(1,($('graph').clientWidth-12)/725));graph.sync()}
}
listen('nodes',()=>changeMode('nodes'));listen('viewport',()=>changeMode('viewport'));
for(const [id,other,panel] of [['drawer','inspector','library'],['drawer2','library','inspector']])listen(id,()=>{$(other).classList.remove('show');$(panel).classList.toggle('show')});
async function load(item){
 const ticket=++loadId;busy=true;$('busy').hidden=false;$('busy').textContent='Preparing scene';
 if(fx){presets.set(fx.preset,fx.exportPreset());fx.pause()}
 try{
   const data=typeof item==='string'?presets.get(item)||item:item;
   if(!await view.load(data))return;
   fx=view.fx;
   if(typeof data==='string')fx.configure({loop:true});
   if(sound)fx.enableSound(true,view.camera);
   selection=null;running=false;view.orbit=false;useTool('orbit');history=[];cursor=-1;
   $('project').textContent=title(fx.preset);$('quality').value=fx.quality;
   for(const el of all('.tile'))el.classList.toggle('on',el.dataset.fx===fx.preset);
   section='Effect';panel();lanes();graph.reload();remember();fitSize();sync();
   view.render();
   $('stats').textContent=$('canvas').width+' × '+$('canvas').height+'  ·  '+fx.settings.steps+' steps';
   $('busy').hidden=true;
 }catch(e){if(fx){toast(e.message);$('busy').hidden=true}else $('busy').textContent=e.message}
 finally{if(ticket===loadId)busy=false}
}
function useTool(t){
 tool=t;view.controls.enabled=tool==='orbit';$('canvas').classList.toggle('paint',!view.controls.enabled);
 all('[data-tool]').forEach(el=>el.classList.toggle('on',el.dataset.tool===t));
 $('hint').textContent=t==='orbit'?'':({ignite:'Click to ignite',fracture:'Click a solid mesh to fracture',scorch:'Click to scorch'})[t]+' · Esc to orbit';
 if(t==='fracture'&&!view.worldMode&&!view.targets?.length){view.toggleWall(true);if(section==='World')panel();toast('Added a test wall for fracture')}
 if(t!=='orbit')view.orbit=false;
}
for(const el of all('[data-tool]'))el.onclick=()=>{if(fx)useTool(el.classList.contains('on')?'orbit':el.dataset.tool)};
$('canvas').onpointerdown=e=>{
 $('inspector').classList.remove('show');$('library').classList.remove('show');
 if(tool==='orbit'||!fx)return;
 const r=$('canvas').getBoundingClientRect();
 try{view.interact(tool,2*(e.clientX-r.x)/r.width-1,1-2*(e.clientY-r.y)/r.height);running=true;sync()}
 catch(e){toast(e.message)}
};
listen('focus',()=>{view.orbit=false;view.fit();sync()});
listen('spin',()=>{useTool('orbit');view.orbit=!view.orbit;sync()});
listen('maximize',()=>{const big=document.body.classList.toggle('big');icon($('maximize'),big?'minimize':'maximize')});
$('background').onchange=e=>view.show(e.target.value);
$('quality').onchange=e=>{fx.setQuality(e.target.value);view.stage.autoScale=1;fitSize(false);remember();sync()};
function pause(){fx.pause();fitSize(false);sync()}
function seek(t){if(fx.playing)pause();fx.seek(t);edited();sync()}
function toggle(){if(!fx)return;if(fx.playing)pause();else{fx.time===0?fx.play():fx.resume();fitSize(false);sync()}}
listen('play',toggle);
listen('back',()=>{fx.play();edited();sync()});
listen('next',()=>seek(Math.min(fx.duration,fx.time+1/30)));
listen('loop',()=>{fx.configure({loop:!fx.settings.loop});remember();sync()});
listen('sound',()=>{try{fx.enableSound(!sound,view.camera);sound=!sound;sync();toast(sound?'Spatial audio on · press Play to listen':'Audio off')}catch(e){toast(e.message)}});
function keyButton(k){return '<button class="key" data-key="'+k+'" title="Add or remove '+label(k)+' key at current time" aria-label="Key '+label(k)+'"></button>'}
function slider(k){
 const [min,max]=limits[k];
 return '<div class="row"><label for="s-'+k+'">'+label(k)+'</label><input data-control="'+k+'" type="range" step="0.01" min="'+min+'" max="'+max+'" id="s-'+k+'"><input data-control="'+k+'" aria-label="'+label(k)+' value" type="number" min="'+min+'" max="'+max+'" step=".01">'+keyButton(k)+'</div>';
}
const sliders=keys=>keys.split(' ').map(slider).join('');
const check=(k,txt=label(k))=>'<label class="row bool">'+txt+'<input type="checkbox" data-control="'+k+'"></label>';
const group=(s,text)=>'<div class="group"><h3>'+s+'</h3>'+text+'</div>';
function panel(){
 for(const el of all('[data-section]'))el.classList.toggle('on',section===el.dataset.section);
 let html='';
 if(section==='Effect'){
   html+=group('Emitter <button id="reset">Reset effect</button>',sliders('power size height speed')+check('light')+check('debris'));
   if(['FuelTanker','HighExplosive','VehicleExplosion','Explosion','MeteorImpact'].includes(fx.preset))html+=group('Impact',sliders('flash'));
   if(fx.preset==='Nuclear')html+=group('Cloud shape',sliders('capWidth stemWidth lift flash')+check('condensation')+check('shockwave'));
   if(['FuelTanker','HighExplosive','Explosion','MeteorImpact'].includes(fx.preset))html+=group('Wave',check('shockwave'));
   html+=group('Volume & particles',sliders('smoke turbulence sparks shade')+
    '<div class="row seed"><label for="seed">Seed</label><div class="spacer"></div><input id="seed" type="number" data-control="seed" min="0" max="65535"><button id="randomize">Shuffle</button></div>');
   html+=group('Emission gradient','<div id="gradient"></div><div class="colors">'+['low','color','high'].map(k=>'<label title="'+label(k)+'"><input data-control="'+k+'" type="color" aria-label="'+label(k)+'">'+keyButton(k)+'</label>').join('')+'</div>'+sliders('ramp temperature'));
 }else if(section==='Camera'){
   html+=group('Lens',sliders('exposure distortion haze shake blur')+check('autoExposure'))+
   group('Framing','<button id="fit">Frame effect</button><button id="hero">Jump to hero frame</button><button id="still">Save scene PNG</button><p>Drag to orbit. Scroll to zoom. F expands the scene. Space toggles playback.</p>');
 }else{
   html+=group('Weather',sliders('wind rain')+'<p>Play to advance rainfall. Sustained rain cools burning surfaces.</p><button id="gpu">'+(view.world.backend==='webgpu'?'WebGPU rain active':'Enable WebGPU rain')+'</button>')+
   group('Interactive damage','<label class="row bool">Damage on impact<input type="checkbox" id="linkFX"></label><label class="row bool">Test wall<input type="checkbox" id="wall"></label><label class="row bool">Simulate while paused<input type="checkbox" id="simulate"></label><p>Pick a tool, then click the floor, wall or model. Fracture requires a solid static mesh.</p>'+
   '<div class="row"><button data-action="ignite">Ignite</button><button data-action="fracture">Fracture</button><button data-action="scorch">Scorch</button></div><p id="phys"></p><button id="clear">Reset damage</button>')+
   group('Model','<p id="model"></p><button id="browse">Browse for GLB</button>'+(view.model?'<button id="unload">Remove model</button>':''));
 }
 $('params').innerHTML=html;
 for(const input of all('[data-control]')){
   const k=input.dataset.control;
   input.oninput=()=>{
     if(input.type==='number')return;
     apply(k,input.type==='checkbox'?input.checked:input.type==='color'?input.value:+input.value);
   };
   input.onchange=()=>{
     if(input.type==='number'&&Number.isFinite(input.valueAsNumber))apply(k,Math.min(limits[k][1],Math.max(limits[k][0],input.valueAsNumber)));
     input.blur();sync();remember();
   };
 }
 for(const button of all('[data-key]'))button.onclick=()=>toggleKey(button.dataset.key);
 if(section==='Effect'){
   listen('randomize',()=>{apply('seed',Math.floor(Math.random()*65536));remember()});
   listen('reset',()=>{
     fx.pause().configure({...defaults(fx.preset),loop:true}).setGraph(null);fx.tracks={};fx.quality='auto';selection=null;
     fx.seek(fx.definition.at);graph.reload();view.fit();lanes();sync();remember();
   });
 }else if(section==='World'){
   $('linkFX').checked=view.linked;
   $('linkFX').onchange=e=>{view.linked=e.target.checked;if(view.linked)toast('Press R to replay with surface damage')};
   $('wall').checked=view.worldMode;
   $('wall').onchange=e=>{view.toggleWall(e.target.checked);running=false;useTool('orbit');sync()};
   $('simulate').onchange=e=>{running=e.target.checked;sync()};
   listen('clear',()=>{running=false;view.world.reset();useTool('orbit');edited();sync()});
   listen('gpu',async()=>{
     $('gpu').textContent='Detecting GPU…';const ok=await view.world.enableWebGPU();
     if($('gpu'))$('gpu').textContent=ok?'WebGPU rain active':'CPU rain · retry GPU';
     toast(ok?'WebGPU compute active':view.world.gpuError||'WebGPU unavailable · CPU rain active');
   });
   for(const el of all('[data-action]'))el.onclick=()=>{useTool(el.dataset.action);sync()};
   $('model').textContent=modelName?modelName+' · '+view.targets.length+' static meshes':'Drop a self-contained .glb on the viewport.';
   listen('browse',()=>$('import').click());
   if(view.model)listen('unload',()=>{view.unloadModel();modelName='';running=false;panel()});
 }else{
   listen('fit',()=>$('focus').click());listen('hero',()=>seek(fx.definition.at));listen('still',()=>$('shot').click());
 }
 sync();
}
for(const el of all('[data-section]'))el.onclick=()=>{if(!fx)return;section=el.dataset.section;panel();$('params').scrollTop=0};
function near(k){return fx.tracks[k]?.find(f=>Math.abs(f.time-fx.time)<.0001)}
function apply(k,v){
 if(fx.playing)pause();
 if(fx.tracks[k]?.length){
   const fresh=!near(k);
   fx.keyframe(k,fx.time,v,near(k)?.ease||$('ease').value);selection={k,t:fx.time};
   if(fresh)lanes();
 }else fx.configure({[k]:v});
 if((k==='low'||k==='high')&&!fx.current.ramp&&!fx.tracks.ramp)fx.configure({ramp:1});
 redraw();
}
function toggleKey(k){
 if(fx.playing)pause();
 selection={k,t:fx.time};
 if(near(k))return deleteKey();
 fx.keyframe(k,fx.time,fx.current[k],$('ease').value);
 lanes();redraw();remember();
 const row=$('rows').querySelector('[data-track="'+k+'"]');row?.scrollIntoView({block:'nearest'});
}

function deleteKey(){
 if(!selection)return;
 const {k,t}=selection;
 const a=fx.tracks[k];if(!a)return;
 const i=a.findIndex(f=>f.time===t);if(i<0)return;
 const [f]=a.splice(i,1);
 if(!a.length){delete fx.tracks[k];fx.configure({[k]:f.value})}
 selection=null;lanes();redraw();remember();
}
listen('removeKey',deleteKey);
$('ease').onchange=e=>{
 if(selection){const frame=near(selection.k);if(frame){frame.ease=e.target.value;remember()}}
};
function lanes(){
 const lane=(l,key,html)=>'<section><label>'+l+'</label><div class="lane" data-track="'+key+'">'+html+'</div></section>';
 const ticks=Array.from({length:10},(_,i)=>'<b style="left:'+i*10+'%">'+(i*fx.duration/10).toFixed(1)+'</b>').join('');
 let s=lane('Timeline','',ticks)+lane('Effect','clip','<div class="clip">'+title(fx.preset)+'</div>');
 const tracks=Object.entries(fx.tracks);
 for(const [k,a] of tracks)s+=lane(label(k),k,a.map(f=>'<button title="'+label(k)+' · '+f.value+' at '+f.time.toFixed(3)+'s" class="dot" data-time="'+f.time+'" style="left:'+f.time*100/fx.duration+'%"></button>').join(''));
 if(!tracks.length)s+='<div id="empty">Use the diamonds beside controls to add keyframes.</div>';
 $('rows').innerHTML=s;
 $('needle').style.height=(2+tracks.length)*30-4+'px';
 for(const lane of all('.lane'))lane.onpointerdown=e=>{
   if(busy)return;
   const r=lane.getBoundingClientRect(),k=lane.dataset.track,dot=e.target.closest('.dot');
   const get=p=>Math.max(0,Math.min(fx.duration,Math.round((p.clientX-r.left)/r.width*fx.duration*1000)/1000));
   let key;
   if(dot){
     key=fx.tracks[k].find(f=>f.time===+dot.dataset.time);
     selection={k,t:key.time};$('ease').value=key.ease;seek(key.time);
   }else{
     selection=null;seek(get(e));
   }
   lane.setPointerCapture(e.pointerId);
   lane.onpointermove=p=>{
     const t=get(p);
     if(key){
       if(fx.tracks[k].some(f=>f!==key&&Math.abs(f.time-t)<.0001))return;
       selection.t=key.time=t;
       fx.tracks[k].sort((a,b)=>a.time-b.time);
       dot.style.left=(t*100/fx.duration)+'%';dot.dataset.time=t;
     }
     seek(t);
   };
   lane.onlostpointercapture=()=>{
     lane.onpointermove=null;
     if(key){remember();lanes();sync()}
   };
 };
}
function toggleClass(id,on){$(id).classList.toggle('on',on)}
function sync(){
 if(!fx)return;
 $('quality').value=fx.quality;
 if(tracked!==fx.playing){
   tracked=fx.playing;icon($('play'),tracked?'pause':'play');
   if(tracked)selection=null;
 }
 if(sound!==$('sound').classList.contains('on'))icon($('sound'),sound?'volume':'mute');
 toggleClass('loop',fx.settings.loop);toggleClass('spin',!!view.orbit);toggleClass('sound',sound);
 $('time').innerHTML='<b>'+fx.time.toFixed(2)+'</b><span> / '+fx.duration.toFixed(2)+'</span> s';
 $('needle').style.setProperty('--t',fx.time/fx.duration);
 if(selection&&selection.t!==fx.time)selection=null;
 $('removeKey').disabled=!selection;
 for(const d of all('.dot'))d.classList.toggle('selected',!!selection&&d.parentNode.dataset.track===selection.k&&+d.dataset.time===selection.t);
 const s=fx.current;
 for(const field of all('[data-control]')){
   const k=field.dataset.control,v=s[k];
   if(field.type==='checkbox')field.checked=v;
   else if(field.type==='range'){
     field.value=v;field.style.setProperty('--fill',100*(v-field.min)/(field.max-field.min)+'%');
   }else if(document.activeElement!==field)field.value=typeof v==='number'?+v.toFixed(2):v;
 }
 if($('gradient'))$('gradient').style.background='linear-gradient(to right,'+[s.low,s.color,s.high].join(',')+')';
 for(const btn of all('[data-key]')){
   const k=btn.dataset.key;
   btn.classList.toggle('track',!!fx.tracks[k]);btn.classList.toggle('filled',!!near(k));
 }
 if($('simulate')){$('simulate').checked=running;physicsStats()}
}
function physicsStats(){
 if(!$('phys'))return;
 const w=view.world;
 $('phys').textContent=w.chunkCount+' fragments · '+w.scorchCount+' marks\n'+w.burningCount+' burning · '+Math.round(w.wet*100)+'% wet';
 for(const el of all('[data-action]'))el.classList.toggle('on',el.dataset.action===tool);
}
function open(accept){$('file').value='';$('file').accept=accept;$('file').click()}
listen('open',()=>open('.json,.glb'));listen('import',()=>open('.glb'));
async function read(file){
 if(!file||busy)return;
 try{
   if(file.name.toLowerCase().endsWith('.glb')){
     await view.loadModel(file);modelName=file.name;section='World';panel();toast('Model placed at the center');
   }else{
     const data=JSON.parse(await file.text());
     if(!data||!Object.hasOwn(catalog,data.preset))throw Error('Select a Cinder effect JSON file.');
     await load(data);
   }
 }catch(e){toast(e.message)}
}
$('file').onchange=e=>read(e.target.files[0]);
window.ondragover=e=>{e.preventDefault();document.body.classList.add('dragging')};
window.ondragleave=e=>{if(!e.relatedTarget)document.body.classList.remove('dragging')};
window.ondrop=e=>{e.preventDefault();document.body.classList.remove('dragging');read(e.dataTransfer.files[0])};
exportPanel(view,toast,()=>{if(fx)pause();running=false;view.orbit=false;sync()});
window.onkeydown=e=>{
 if(!fx||busy||document.querySelector('dialog[open]'))return;
 if(e.ctrlKey||e.metaKey){
   const b=({s:'save',o:'open',z:e.shiftKey?'redo':'undo',y:'redo'})[e.key.toLowerCase()];
   if(b){e.preventDefault();$(b).click()}return;
 }
 if(e.target.matches('input,select,textarea'))return;
 if(e.key==='Escape'){
   useTool('orbit');graph.cancel();$('inspector').classList.remove('show');$('library').classList.remove('show');
   if(document.body.classList.contains('big'))$('maximize').click();
 }
 const id=({' ':'play',f:'maximize',r:'back',Home:'focus',Delete:'removeKey',ArrowRight:'next'})[e.key];
 if(id){e.preventDefault();$(id).click()}
 if(e.key==='ArrowLeft')seek(Math.max(0,fx.time-1/30));
};
let last=0,avg=1/30;
function frame(now){
 requestAnimationFrame(frame);
 const elapsed=(now-last)*.001;last=now;
 if(!fx||busy||drawing||document.hidden)return;
 const dt=Math.min(fx.hasAudio?1:.15,elapsed),live=fx.playing||view.orbit||running;
 if(!view.dirty&&!live)return;
 drawing=true;
 try{
   if(fx.playing){
     const old=view.stage.autoScale;
     if(fx.quality==='auto'){view.stage.adapt(elapsed);if(view.stage.autoScale!==old)fitSize(false)}
     fx.update(dt,view.camera);if(!fx.playing)fitSize(false);
   }
   view.render(live?dt:0);
   if(live){avg=avg*.9+elapsed*.1;sync()}
   if(!live||now-showStats>330){
     const c=$('canvas');
     $('stats').textContent=c.width+' × '+c.height+'  ·  '+fx.settings.steps+' steps'+(live?'  ·  '+Math.round(1/avg)+' fps':'');showStats=now;
   }
 }catch(e){console.error(e);toast(e.message);fx.pause();view.dirty=false;running=false;view.orbit=false}
 finally{drawing=false}
}
document.onvisibilitychange=()=>{if(document.hidden&&fx?.playing)pause()};
tiles();fitSize();const first=window.location.hash.slice(1);load(list.includes(first)?first:'VehicleExplosion');requestAnimationFrame(frame);
