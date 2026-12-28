import assert from 'node:assert/strict';
import {generateMap,resolve,neighbors,validateOrders,botOrders} from './engine-v21.mjs';
import {frames,FrameReader} from './transport.mjs';
const utf8=new TextEncoder();
let biggest=0;
function check(packet){
 const parts=frames(packet),reader=new FrameReader();
 for(const x of parts)assert(utf8.encode(JSON.stringify(x)).length<16300);
 let received;for(const x of parts.reverse()){const p=reader.receive(x);if(p)received=p}
 assert.deepEqual(received,JSON.parse(JSON.stringify(packet)));biggest=Math.max(biggest,utf8.encode(JSON.stringify(packet)).length)
}
const s=generateMap([{name:'Ork',kind:'human',race:'orc'},{name:'Golem',kind:'human',race:'golem'}],{size:8,map:'open',rounds:12,start:100,raceLevel:2});
s.patrols=[];for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{owner:((c.q+c.r)%2+2)%2,troops:100,type:'plain'});
const orders={0:[],1:[]};
for(const c of Object.values(s.cells))for(const to of neighbors(s,c.id))if(s.cells[to].owner!==c.owner&&s.cells[to].base===null)orders[c.owner].push({from:c.id,to,n:4});
const r=resolve(s,orders);for(const p of [0,1]){const packet={type:'round',state:r.state,report:r.reports[p],me:p,sync:2};check(packet);assert(packet.report.battles.length>=200)}
const races=['human','elf','skeleton','orc','goblin','dwarf','golem','lizard','frost','demon'];
for(const level of [1,2])for(const goal of ['rounds','bases'])for(const map of ['open','mountain','tunnel','desert','ice','forest']){
 let state=generateMap(races.map((race,id)=>({name:'Český hráč '+id+' 🐎',race,kind:'bot',team:id<5?1:2})),{size:6,map,goal,rounds:8,start:7,raceLevel:level});
 for(let i=0;i<8&&!state.finished;i++){const o=state.players.map(p=>botOrders(state,p.id,'medium'));for(const p of state.players)assert(validateOrders(state,p.id,o[p.id]));const x=resolve(state,o);state=x.state;for(const c of Object.values(state.cells))assert(Number.isSafeInteger(c.troops)&&c.troops>=0);for(const p of state.players)check({type:'round',state,report:x.reports[p.id],me:p.id,sync:i+2});}
}
console.log('PASS 215-battle and team 10-player race-enabled fragmented packets, largest payload '+biggest+' bytes');
