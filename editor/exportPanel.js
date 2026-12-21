import {bake} from '../engine/export.js';
const $=s=>document.getElementById(s);
function download(blob,name){
 const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=name;link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),45000);
}
export function exportPanel(view,toast,freeze){
 const dialog=$('output'),snippet=$('snippet'),meter=dialog.querySelector('progress');
 let task;
 const status=text=>$('renderStatus').textContent=text;
 function describe(){
   const kind=$('format').value,s=+$('resolution').value,n=+$('columns').value;
   $('isolated').hidden=kind==='scene';
   $('tilesRow').hidden=kind!=='sheet';$('fpsRow').hidden=kind!=='webm';
   const valid=kind!=='sheet'||n*s<=4096;
   $('render').disabled=!valid||!!task;
   $('estimate').textContent=!valid?'Choose a smaller grid or resolution. The limit is 4096 px per side.':
     kind==='sheet'?n*s+' × '+n*s+' px · '+n*n+' frames · top left to bottom right':
     kind==='webm'?Math.round(view.fx.duration*+$('fps').value)+' frames · '+view.fx.duration+' seconds · VP8 + alpha':
     'Current frame at '+view.fx.time.toFixed(3)+' s';
 }
 for(const item of dialog.querySelectorAll('select'))item.onchange=()=>{describe();status('');meter.value=0};
 function cancel(){if(task)task.abort();else dialog.close()}
 dialog.oncancel=e=>{if(task){e.preventDefault();cancel()}};
 for(const b of dialog.querySelectorAll('[data-close]'))b.onclick=cancel;
 snippet.querySelector('[data-close]').onclick=()=>snippet.close();
 $('save').onclick=()=>{if(view.fx)download(new Blob([JSON.stringify(view.fx.exportPreset(),null,2)],{type:'application/json'}),view.fx.preset+'.json')};
 $('code').onclick=()=>{
   if(!view.fx)return;
   $('source').value="import { Cinder } from 'cinder-fire';\n\nconst effect = Cinder.restore("+JSON.stringify(view.fx.exportPreset(),null,2)+");\nscene.add(effect);\neffect.position.set(0, 0, 0);\n"+(view.fx.hasAudio?'// Run this from a user gesture\neffect.enableSound(true, camera);\n':'')+"effect.play();\n\n// In your animation loop before rendering\neffect.update(deltaSeconds, camera);";
   snippet.showModal();
 };
 $('copy').onclick=async()=>{
   try{await navigator.clipboard.writeText($('source').value);snippet.close();toast('Three.js setup copied')}
   catch{$('source').select();if(document.execCommand('copy')){snippet.close();toast('Copied')}}
 };
 $('export').onclick=()=>{if(!view.fx)return;freeze();meter.value=0;status('');describe();dialog.showModal()};
 const frame=async()=>{
   freeze();view.render();
   const b=await new Promise(resolve=>view.renderer.domElement.toBlob(resolve,'image/png'));
   if(!b)throw Error('Cannot save scene frame.');
   download(b,view.fx.preset+'-scene.png');
 };
 $('shot').onclick=async()=>{if(view.fx)try{await frame()}catch(e){toast(e.message)}};
 $('options').onsubmit=async e=>{
   e.preventDefault();if(task)return;
   const kind=$('format').value;
   task=new AbortController();meter.value=0;status('Rendering…');$('cancel').textContent='Stop';
   const lock=v=>dialog.querySelectorAll('select,input,#render').forEach(el=>el.disabled=v);
   lock(true);
   try{
     if(kind==='scene'){await frame();meter.value=1;status('Scene saved.');return}
     const result=await bake(view.renderer,view.fx,{
       kind,size:+$('resolution').value,columns:+$('columns').value,scale:+$('distance').value,
       includeProps:$('include').checked,fps:+$('fps').value,signal:task.signal,
       onProgress:(i,n)=>{meter.value=i/n;status('Frame '+i+' / '+n)}
     });
     download(result.blob,view.fx.preset+'-'+kind+(kind==='webm'?'.webm':'.png'));
     status('Saved · normalized pivot '+result.pivot.x.toFixed(3)+', '+result.pivot.y.toFixed(3));
   }catch(err){status(err.name==='AbortError'?'Stopped.':err.message)}
   finally{lock(false);task=null;$('cancel').textContent='Cancel';describe();view.dirty=true}
 };
}
