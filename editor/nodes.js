import {defaultGraph,operators} from '../engine/graph.js';

const $=id=>document.getElementById(id);
const num=n=>Math.round(n*1000)/1000;
export function nodeEditor(view,remember,toast){
 let nodes,from=null,next=5;
 const port=(id,i)=>$('blocks').querySelector('[data-id="'+id+'"] [data-socket="'+i+'"]');
 function sync(){
   if($('graph').hidden)return;
   $('connection').textContent=from==null?'Select an output, then an input':'Choose an input · Esc cancels';
   for(const el of $('blocks').querySelectorAll('.port.out'))el.classList.toggle('armed',+el.closest('article').dataset.id===from);
   const r=$('board').getBoundingClientRect();
   const center=port=>{const q=port.getBoundingClientRect();return [num((q.left-r.left+q.width*.5)*1560/r.width),num((q.top-r.top+q.height*.5)*930/r.height)]};
   let svg='';
   for(const n of nodes)n.inputs.forEach((src,i)=>{
     const input=port(n.id,i);input.classList.toggle('wired',src!=null);
     if(src==null)return;
     const [a,b]=center(port(src,'out')),[x,y]=center(input);
     const gap=Math.max(30,(x-a)*.5);
     svg+='<path d="M'+a+' '+b+' C'+(a+gap)+' '+b+' '+(x-gap)+' '+y+' '+x+' '+y+'" stroke="#e48f60" fill="none" stroke-width="2"/>';
   });
   $('wires').innerHTML=svg;
 }
 function commit(enabled=true){
   const previous=view.fx.graph;
   try{
     view.fx.setGraph(enabled?nodes:null);
     $('useGraph').checked=enabled;view.stage.resetHistory();view.dirty=true;remember();
   }catch(e){
     toast(e.message);nodes=structuredClone(previous||defaultGraph());render();
   }
 }
 function render(){
   from=null;
   $('blocks').replaceChildren();
   for(const n of nodes){
     const item=document.createElement('article');
     item.className='block'+(n.type==='Output'?' last':'');
     item.dataset.id=n.id;
     function move(){item.style.left=n.x+'px';item.style.top=n.y+'px'}
     move();
     const output=n.type==='Output',param=({Noise:'Scale',Constant:'Value',Add:'Free B',Multiply:'Free B',Threshold:'Cutoff',Gain:'Factor',Pulse:'Rate'})[n.type];
     item.innerHTML='<h4>'+n.type+(output?'':'<button title="Delete node">×</button>')+'</h4>'+
       (output?'':'<button class="port out" data-socket="out" title="Connect output"></button>')+
       operators[n.type].map((s,i)=>'<label><button title="Connect or disconnect" class="port in" data-socket="'+i+'"></button>'+s+'</label>').join('')+
       (param?'<label>'+param+'<input type="number" min="-100" max="100" step=".05" value="'+n.value+'"></label>':output?'':'<label>Field</label>');
     $('blocks').append(item);
     const head=item.firstChild;
     head.onpointerdown=e=>{
       if(e.target!==head)return;
       const zoom=$('board').getBoundingClientRect().width/1560;
       const x=e.clientX/zoom-n.x,y=e.clientY/zoom-n.y;
       head.setPointerCapture(e.pointerId);
       head.onpointermove=p=>{
         n.x=Math.min(1410,Math.max(9,p.clientX/zoom-x));n.y=Math.min(770,Math.max(4,p.clientY/zoom-y));
         move();sync();
       };
       head.onlostpointercapture=()=>{head.onpointermove=null;if(view.fx.graph)commit()};
     };
     if(param)item.querySelector('input').onchange=e=>{n.value=e.target.valueAsNumber;commit()};
     if(!output){
       port(n.id,'out').onclick=()=>{from=from===n.id?null:n.id;sync()};
       head.querySelector('button').onclick=()=>{
         nodes=nodes.filter(m=>m!==n);
         nodes.forEach(m=>m.inputs=m.inputs.map(k=>k===n.id?null:k));
         commit();render();
       };
     }
     n.inputs.forEach((_,i)=>port(n.id,i).onclick=()=>{n.inputs[i]=from;from=null;commit();sync()});
   }
   sync();
 }
 $('addNode').innerHTML='<option value="">+ Add node</option>'+Object.keys(operators).filter(t=>t!=='Output').map(t=>'<option>'+t+'</option>').join('');
 $('addNode').onchange=e=>{
   const type=e.target.value;if(!type)return;
   e.target.value='';
   if(nodes.length>=48)return toast('Maximum 48 nodes');
   const r=$('scrollNodes');
   const n={type,id:next++,x:Math.min(1360,18+(nodes.length%4)*166+r.scrollLeft),y:Math.min(760,168+Math.floor((nodes.length-4)/4)*126+r.scrollTop),inputs:operators[type].map(()=>null),value:1};
   nodes.push(n);commit();render();r.scrollTop=Math.max(0,n.y-89);
 };
 $('resetGraph').onclick=()=>{nodes=defaultGraph();$('scrollNodes').scrollTo(0,0);commit();render()};
 $('useGraph').onchange=e=>commit(e.target.checked);
 return {
   reload(){nodes=structuredClone(view.fx.graph||defaultGraph());next=Math.max(...nodes.map(n=>n.id))+1;$('useGraph').checked=!!view.fx.graph;render()},
   sync,cancel(){from=null;sync()}
 };
}
