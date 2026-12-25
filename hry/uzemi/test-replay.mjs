import assert from 'node:assert/strict';
import {generateMap,resolve,neighbors} from './engine.mjs';
import {replayEvents,eventTerritory} from './replay.mjs';
import {frames,FrameReader} from './transport.mjs';
const setup=()=>{
 const players=Array.from({length:3},(_,i)=>({name:'P'+i,kind:'human',team:0}));
 const s=generateMap(players,{size:4,rounds:12,map:'open'});
 s.patrols=[];s.walls=[];s.tunnels=[];
 for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{type:'plain',troops:0,owner:-1});
 return s;
};
for(const [attack,def,owner,winner,remain] of [[7,5,1,0,2],[2,0,-1,0,2],[3,1,1,0,2],[3,2,1,-1,0],[1,0,-1,-1,0]]){
 const s=setup();Object.assign(s.cells['0,0'],{owner:0,troops:attack});Object.assign(s.cells['1,0'],{owner,troops:def});
 const r=resolve(s,{0:[{from:'0,0',to:'1,0',n:attack}]});
 const e=r.reports[0].battles[0];
 assert.equal(e.def,def);assert.equal(e.defense,1);assert.equal(e.groups[0].n,attack);
 assert.deepEqual(e.groups[0].origins,[{p:0,from:'0,0',n:attack,left:Math.max(0,attack-def)}]);
 assert.equal(e.captor,winner);assert.equal(e.troopsAfter,remain);assert.equal(eventTerritory(e,0),owner);assert.equal(eventTerritory(e,2),winner>=0?winner:owner);
 assert.equal(r.reports[2].battles.length,0);if(owner>=0)assert.deepEqual(r.reports[1].battles[0],e);
 const reader=new FrameReader();let received;for(const f of frames({type:'round',state:r.state,report:r.reports[0]})){received=reader.receive(f)||received}assert.deepEqual(received.report.battles,r.reports[0].battles);
}
{
 const s=setup();Object.assign(s.cells['0,0'],{owner:1,troops:5,type:'barracks'});Object.assign(s.cells['1,0'],{owner:0,troops:4});Object.assign(s.cells['0,1'],{owner:0,troops:3});
 const {state,reports}=resolve(s,{0:[{from:'1,0',to:'0,0',n:4},{from:'0,1',to:'0,0',n:3}]});
 const e=reports[0].battles[0];assert.equal(e.groups[0].n,7);assert.equal(e.groups[0].origins.length,2);assert.equal(e.groups[0].left,2);assert.equal(e.troopsAfter,2);assert.equal(state.cells['0,0'].troops,3);
}
// Allied group and simultaneous opposing factions record distinct totals.
{
 const s=setup();s.players[0].team=1;s.players[1].team=1;Object.assign(s.cells['0,0'],{owner:2,troops:2});Object.assign(s.cells['1,0'],{owner:0,troops:3});Object.assign(s.cells['0,1'],{owner:1,troops:3});
 const {reports}=resolve(s,{0:[{from:'1,0',to:'0,0',n:3}],1:[{from:'0,1',to:'0,0',n:3}]});
 const e=reports[0].battles[0];assert.equal(e.groups.length,1);assert.equal(e.groups[0].n,6);assert.equal(e.groups[0].left,4);assert.deepEqual(reports[1].battles[0],e);assert.deepEqual(reports[2].battles[0],e);
}
{
 const s=setup();s.settings.goal='bases';const b=Object.values(s.cells).find(c=>c.base===1);b.troops=0;const adj=neighbors(s,b.id)[0];Object.assign(s.cells[adj],{owner:0,troops:4,type:'plain'});Object.assign(s.cells['0,0'],{owner:1,troops:3});const {reports}=resolve(s,{0:[{from:adj,to:b.id,n:4}]});
 const e=reports[1].battles[0];assert.equal(e.defense,3);assert.equal(e.typeAfter,'ruins');assert.equal(e.troopsAfter,4);assert(reports[1].neutralized.includes('0,0'));assert.equal(replayEvents(reports[1],1).at(-1).kind,'neutralized');assert(!reports[2].neutralized);
}
console.log('PASS authoritative battle counts 7 vs 5, empty/one defender, tie, combined origins, reinforcements, alliances, private reports, neutralization, transport.');
{
 const s=generateMap([{name:'A',kind:'human'},{name:'B',kind:'human'}],{size:8,map:'open',rounds:12,start:100});
 s.patrols=[];for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{owner:((c.q+c.r)%2+2)%2,troops:100,type:'plain'});
 const orders={0:[],1:[]};
 for(const c of Object.values(s.cells))for(const to of neighbors(s,c.id))if(s.cells[to].owner!==c.owner&&s.cells[to].base===null)orders[c.owner].push({from:c.id,to,n:4});
 const r=resolve(s,orders);
 for(const p of [0,1]){
  const packet={type:'round',state:r.state,report:r.reports[p],me:p,sync:2},parts=frames(packet),reader=new FrameReader();
  let decoded;for(const f of parts)decoded=reader.receive(f)||decoded;assert.deepEqual(decoded,packet);assert(packet.report.battles.length>=200);
 }
 console.log('PASS 215 battle stress test on max map, actual fragmented replay packets.');
}
