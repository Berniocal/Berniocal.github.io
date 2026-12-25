import assert from 'node:assert/strict';
import {generateMap,resolve,neighbors,validDest,validateOrders,botOrders,ranking} from './engine.mjs';
function game(count=2,goal='bases',teams=[]){
 const s=generateMap(Array.from({length:count},(_,i)=>({name:'P'+i,kind:'human',team:teams[i]||0})),{map:'open',size:5,goal,rounds:3,start:5});
 s.walls=[];s.tunnels=[];s.patrols=[];
 return s
}
const base=(s,p)=>Object.values(s.cells).find(c=>c.base===p);
const source=(s,target,p,n)=>{const id=neighbors(s,target.id).find(x=>s.cells[x].base===null);Object.assign(s.cells[id],{owner:p,troops:n,type:'plain'});return id};
{
 let s=game(),b=base(s,1);b.troops=0;let a=source(s,b,0,3);assert(validDest(s,0,a,b.id));let r=resolve(s,{0:[{from:a,to:b.id,n:3}]});assert.equal(r.state.cells[b.id].owner,1);assert.equal(r.state.cells[b.id].troops,3);assert.equal(r.state.cells[a].troops,3);assert(!r.state.finished);
}
{
 let s=game(),b=base(s,1);b.troops=0;let a=source(s,b,0,4);let r=resolve(s,{0:[{from:a,to:b.id,n:4}]});assert(r.state.finished);assert.deepEqual(r.state.winnerGroups,['P0']);assert.equal(r.state.cells[b.id].troops,4);assert.equal(r.state.cells[b.id].type,'ruins');assert.equal(r.state.cells[b.id].base,null);assert(r.state.players[1].eliminated);assert(r.reports[1].eliminated);assert.deepEqual(r.reports[0].basesDestroyed,[1]);
}
for(const n of [6,7]){
 let s=game(),b=base(s,1);b.troops=3;let a=source(s,b,0,n);let r=resolve(s,{0:[{from:a,to:b.id,n}]});assert.equal(r.state.finished,n===7);assert.equal(r.state.cells[b.id].owner,n===7?0:1);assert.equal(r.state.cells[b.id].troops,n===7?4:3);
}
{
 let s=game(3),b=base(s,1);b.troops=0;let a=source(s,b,0,4),other=Object.values(s.cells).find(c=>c.base===null&&c.owner===-1&&c.id!==a);other.owner=1;other.troops=10;
 s.round=4;const r=resolve(s,{0:[{from:a,to:b.id,n:4}]});assert(!r.state.finished);assert.equal(r.state.round,5);assert.equal(r.state.cells[other.id].owner,-1);assert.equal(r.state.cells[other.id].troops,0);assert.deepEqual(botOrders(r.state,1),[]);assert(validateOrders(r.state,1,[]));assert(!validateOrders(r.state,1,[{from:other.id,to:a,n:1}]));
}
{
 let s=game(),b0=base(s,0),b1=base(s,1);b0.troops=b1.troops=0;let a=source(s,b1,0,4),b=source(s,b0,1,4);const r=resolve(s,{0:[{from:a,to:b1.id,n:4}],1:[{from:b,to:b0.id,n:4}]});assert(r.state.finished);assert.deepEqual(r.state.winnerGroups,[]);assert(r.state.players.every(p=>p.eliminated));
}
{
 let s=game(3,'bases',[1,1,2]),b=base(s,1);let a=source(s,b,0,6);assert(!validDest(s,0,a,b.id));let target=base(s,2);target.troops=0;let src=source(s,target,0,4);let r=resolve(s,{0:[{from:src,to:target.id,n:4}]});assert(r.state.finished);assert.deepEqual(r.state.winnerGroups,['T1']);assert.equal(ranking(r.state)[0].key,'T1');
}
{
 let s=game(2,'rounds'),b=base(s,1);b.troops=0;let a=source(s,b,0,50);assert(!validDest(s,0,a,b.id));s.round=3;assert(resolve(s).state.finished);
}
console.log('PASS empty base 3 vs 4; 3 defenders 6 vs 7; post-round recruitment, elimination, no round limit, simultaneous tie, team win, original mode.');
