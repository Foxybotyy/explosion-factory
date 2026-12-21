// Deterministic VP8 + alpha WebM. Each color and alpha frame is encoded by
// the browser's WebP codec as an independent keyframe. A separate BlockAdditional
// makes the coverage plane available to WebM players that decode alpha.
function join(parts){
  const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));
  let i=0;for(const p of parts){out.set(p,i);i+=p.length}
  return out;
}
function uint(n,bytes=1){
  while(n>=256**bytes)bytes++;
  const a=new Uint8Array(bytes);
  for(let i=bytes-1;i>=0;i--){a[i]=n%256;n=Math.floor(n/256)}
  return a;
}
function size(n){
  let k=1;
  while(n>=2**(7*k)-1)k++;
  const b=uint(n,k);b[0]|=1<<(8-k);return b;
}
function el(id,value){
  const data=Array.isArray(value)?join(value):typeof value==='string'?new TextEncoder().encode(value):typeof value==='number'?uint(value):value;
  return join([uint(id),size(data.length),data]);
}
function float(n){const a=new Uint8Array(8);new DataView(a.buffer).setFloat64(0,n);return a}
async function vp8(canvas){
  const b=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.945));
  if(!b||b.type!=='image/webp')throw Error('A browser with WebP encoding is required.');
  const u=new Uint8Array(await b.arrayBuffer()),v=new DataView(u.buffer);
  for(let p=12;p+8<=u.length;){
    const len=v.getUint32(p+4,true);
    if(v.getUint32(p)===0x56503820)return u.slice(p+8,p+8+len);
    p+=8+len+(len&1);
  }
  throw Error('This browser did not supply lossy WebP. Use a Chromium browser.');
}
// A WebP RGB encode would remap alpha to video levels (16...235).
// Feed the original 0...255 coverage directly into VP8's luma plane.
async function encodeAlpha(width,height,data){
 if(!globalThis.VideoEncoder)throw Error('Alpha WebM requires WebCodecs in a secure context. Open this file in Chrome or Edge.');
 const bytes=new Uint8Array(width*height*1.5);
 bytes.fill(128,width*height);
 for(let i=0;i<width*height;i++)bytes[i]=data[4*i+3];
 const frame=new VideoFrame(bytes,{format:'I420',codedWidth:width,codedHeight:height,timestamp:0,duration:33333});
 let out,error;
 const encoder=new VideoEncoder({output(chunk){out=new Uint8Array(chunk.byteLength);chunk.copyTo(out)},error(e){error=e}});
 try{
   encoder.configure({codec:'vp8',width,height,bitrate:Math.min(45000000,width*height*95),framerate:30,latencyMode:'realtime'});
   encoder.encode(frame,{keyFrame:true});await encoder.flush();
   if(!out)throw error||Error('VP8 alpha encode failed');
   return out;
 }finally{frame.close();if(encoder.state!=='closed')encoder.close()}
}
export class AlphaMovie {
 constructor(width,height,fps){
   this.w=width;this.h=height;this.fps=fps;this.clusters=[];
   const plane=()=>{
     const c=document.createElement('canvas');c.width=width;c.height=height;
     return c.getContext('2d',{alpha:false});
   };
   this.rgb=plane();
   this.c=this.rgb.createImageData(width,height);
 }
 async append(image){
   const c=this.c.data,d=image.data;
   for(let i=0;i<d.length;i+=4){
     c[i]=d[i];c[i+1]=d[i+1];c[i+2]=d[i+2];c[i+3]=255;
   }
   this.rgb.putImageData(this.c,0,0);
   const [color,matte]=await Promise.all([vp8(this.rgb.canvas),encodeAlpha(this.w,this.h,d)]);
   const ms=Math.round(this.clusters.length*1000/this.fps);
   const block=el(0xa0,[el(0xa1,[new Uint8Array([129,0,0,0]),color]),
     el(0x75a1,[el(0xa6,[el(0xee,1),el(0xa5,matte)])])]);
   this.clusters.push({ms,bytes:el(0x1f43b675,[el(0xe7,ms),block])});
 }
 finish(){
   const header=el(0x1a45dfa3,[el(0x4286,1),el(0x42f7,1),el(0x42f2,4),el(0x42f3,8),el(0x4282,'webm'),el(0x4287,4),el(0x4285,2)]);
   const info=el(0x1549a966,[el(0x2ad7b1,1000000),el(0x4d80,'Cinder'),el(0x5741,'Cinder 1.1'),el(0x4489,float(this.clusters.length*1000/this.fps))]);
   const tracks=el(0x1654ae6b,[el(0xae,[el(0xd7,1),el(0x73c5,1),el(0x83,1),el(0x86,'V_VP8'),
     el(0x23e383,Math.round(1e9/this.fps)),el(0x55ee,1),el(0xe0,[el(0xb0,this.w),el(0xba,this.h),el(0x53c0,1)])])]);
   let position=info.length+tracks.length;
   const cues=el(0x1c53bb6b,this.clusters.map(({bytes,ms})=>{
     const at=position;position+=bytes.length;
     return el(0xbb,[el(0xb3,ms),el(0xb7,[el(0xf7,1),el(0xf1,at)])]);
   }));
   return new Blob([header,uint(0x18538067),size(position+cues.length),info,tracks,...this.clusters.map(x=>x.bytes),cues],{type:'video/webm'});
 }
}
