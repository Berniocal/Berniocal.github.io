import assert from 'node:assert/strict';
import {generateMap,disconnectPlayer,resolve,validateOrders} from './engine-v20.mjs';
import {RealTime} from './realtime-v20.mjs';
const gen=(goal='rounds',teams=[0,0,0])=>{const s=generateMap(teams.map((team,i)=>({name:'P'+i,kind:'human',team})),{size:5,map:'open',goal,rounds:12});s.patrols=[];s.walls=[];s.tunnels=[];for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{type:'plain',owner:-1,troops:0});Object.assign(s.cells['0,0'],{owner:0,troops:10});Object.assign(s.cells['1,0'],{owner:1,troops:5,type:'barracks'});Object.assign(s.cells['2,0'],{owner:1,troops:3});return s};
for(const goal of ['rounds','bases']){
 const s=gen(goal),base=Object.values(s.cells).find(c=>c.base===1).id,old=JSON.stringify(s),r=disconnectPlayer(s,1);
 assert.equal(JSON.stringify(s),old);assert.equal(r.players.length,3);assert.equal(r.players[1].disconnected,true);assert.equal(r.players[1].eliminated,true);assert(!r.finished);
 assert.equal(r.cells[base].base,null);assert.equal(r.cells[base].type,'plain');assert.equal(r.cells['1,0'].owner,-1);assert.equal(r.cells['1,0'].troops,0);assert.equal(r.cells['1,0'].type,'barracks');assert(!Object.values(r.cells).some(c=>c.owner===1||c.base===1));
 assert(validateOrders(r,0,[{from:'0,0',to:'1,0',n:7}]));const done=resolve(r,{0:[{from:'0,0',to:'1,0',n:7}],1:[],2:[]});assert.equal(done.state.cells['1,0'].owner,0);
 const end=disconnectPlayer(r,2);assert(end.finished);assert.deepEqual(end.winnerGroups,['P0']);assert.equal(disconnectPlayer(r,1),r);
}
{
 const s=gen('rounds',[1,1,2]),r=disconnectPlayer(s,1);assert(!r.finished);assert.equal(r.players[0].eliminated,undefined);assert.deepEqual(disconnectPlayer(r,2).winnerGroups,['T1']);
}
{
 const s=gen('bases'),live=new RealTime(s);assert(live.command(1,1,[{from:'1,0',to:'0,0',n:4}]));assert(live.command(0,1,[{from:'0,0',to:'1,0',n:7}]));assert.equal(live.state.live.inTransit[1],4);assert(live.disconnect(1));assert.equal(live.state.live.inTransit[1],0);assert.equal(live.personal(1).length,0);assert.equal(live.personal(0).length,1);assert.equal(live.state.live.recruits['1,0'],undefined);for(let i=0;i<4;i++)live.advance();assert.equal(live.state.cells['1,0'].owner,0);assert.equal(live.state.cells['1,0'].troops,7);assert(!live.state.finished);assert(live.disconnect(2));assert(live.state.finished);assert.equal(live.flights.length,0);
}
console.log('PASS stable player seats, neutral territory and removed base, team/point/base winners, valid remaining plans and live flights/recruitment.');
