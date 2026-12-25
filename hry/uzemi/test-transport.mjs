import assert from 'node:assert/strict';
import {frames,FrameReader} from './transport.mjs';
import {generateMap,resolve,botOrders} from './engine.mjs';
const utf8=new TextEncoder();
let tested=0,large=0;
function check(packet){
 const parts=frames(packet),reader=new FrameReader();
 for(const x of parts)assert(utf8.encode(JSON.stringify(x)).length<16300);
 let received;for(const x of parts.reverse()){const p=reader.receive(x);if(p)received=p}
 assert.deepEqual(received,JSON.parse(JSON.stringify(packet)));tested++;if(parts.length>1)large++;
}
for(const size of [4,5,6,8])for(const map of ['open','mountain','tunnel','desert','ice','forest'])for(const count of [2,4,8,12]){
 const roster=Array.from({length:count},(_,i)=>({name:'Český hráč '+i+' 🐎',kind:'bot',level:'medium',team:0}));
 let state=generateMap(roster,{size,map,rounds:3,start:5,limit:30}),reports=null;
 for(let r=1;r<=3;r++){
  for(let me=0;me<count;me++)check({type:r===1?'state':'round',state,me,ready:[0],sync:r,report:reports?.[me]??null});
  let result=resolve(state,Object.fromEntries(state.players.map(p=>[p.id,botOrders(state,p.id,p.level)])));state=result.state;reports=result.reports;
 }
}
const unicode={type:'state',text:'🦊“\\ř”'.repeat(15000)};
check(unicode);
const split=frames(unicode);const reader=new FrameReader();
assert.equal(reader.receive({...split[0],count:10000}),null);
for(const part of split.slice(1))assert.equal(reader.receive(part),null);
assert.deepEqual(reader.receive(split[0]),unicode);
assert.throws(()=>frames({type:'state',text:'x'.repeat(250000)}));
assert(large>0);console.log('PASS '+tested+' state/report packets, '+large+' fragmented below real PeerJS JSON limit, Unicode and validation.');
