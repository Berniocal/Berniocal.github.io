// PeerJS JSON refuses frames >= 16,300 UTF-8 bytes. Native RTC channels can
// also have low negotiated limits; keep every application frame below 12 kB.
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const PART=6000,MAX=240000,MAX_PARTS=Math.ceil(MAX/PART);
const b64=bytes=>btoa(String.fromCharCode(...bytes));
const unb64=text=>Uint8Array.from(atob(text),x=>x.charCodeAt(0));
let serial=0;
export function frames(packet){
 const bytes=encoder.encode(JSON.stringify(packet));
 if(bytes.length>MAX)throw Error('Zpráva je příliš velká.');
 if(bytes.length<=PART)return [packet];
 const id=++serial,count=Math.ceil(bytes.length/PART);
 return Array.from({length:count},(_,index)=>({type:'chunk',id,index,count,data:b64(bytes.subarray(index*PART,(index+1)*PART))}));
}
export class FrameReader{
 constructor(){this.pending=new Map()}
 receive(p){
  if(!p||typeof p!=='object')return null;
  if(p.type!=='chunk')return p;
  const {id,index,count,data}=p;
  if(!Number.isSafeInteger(id)||id<1||!Number.isInteger(count)||count<2||count>MAX_PARTS||!Number.isInteger(index)||index<0||index>=count||typeof data!=='string'||data.length>PART*4/3||!/^[A-Za-z0-9+/]*={0,2}$/.test(data))return null;
  let bytes;try{bytes=unb64(data)}catch{return null}
  if(!bytes.length||bytes.length>PART||index<count-1&&bytes.length!==PART)return null;
  let a=this.pending.get(id);
  if(!a){if(this.pending.size>=8)this.pending.delete(this.pending.keys().next().value);a={count,parts:new Map()};this.pending.set(id,a)}
  if(a.count!==count)return null;
  a.parts.set(index,bytes);
  if(a.parts.size!==count)return null;
  this.pending.delete(id);
  const size=[...a.parts.values()].reduce((s,x)=>s+x.length,0);if(size>MAX)return null;
  const all=new Uint8Array(size);let offset=0;for(let i=0;i<count;i++){const x=a.parts.get(i);all.set(x,offset);offset+=x.length}
  try{return JSON.parse(decoder.decode(all))}catch{return null}
 }
}
