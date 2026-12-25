import assert from 'node:assert/strict';
import {generateMap,resolve,neighbors} from './engine.mjs';
import {roundStats,standings} from './stats.mjs';
const s=generateMap([{name:'A',kind:'human',team:1},{name:'B',kind:'human',team:1},{name:'C',kind:'human',team:2}],{size:5,map:'open',rounds:3});
s.patrols=[];for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{owner:-1,troops:0,type:'plain'});
Object.assign(s.cells['0,0'],{owner:0,type:'barracks',troops:4});Object.assign(s.cells['1,0'],{owner:0,type:'fort',troops:2});Object.assign(s.cells['2,0'],{owner:0,type:'village',troops:3});Object.assign(s.cells['2,-1'],{owner:1,type:'village',troops:2});
const start=roundStats(s,0),a=start.players[0];assert.equal(a.bases,1);assert.equal(a.barracks,1);assert.equal(a.forts,1);assert.equal(a.villages,1);assert.equal(a.tiles,4);assert.equal(a.center,2);assert.equal(a.points,6);assert.equal(a.troops,14);assert.equal(a.production,5);assert.equal(a.made,0);assert.equal(a.strategy,6+14+3*5+1);
const teams=standings(start,true);assert.equal(teams.length,2);assert.equal(teams[0].troops,a.troops+start.players[1].troops);assert.equal(teams[0].production,9);
let state=s,history=[start];for(let i=1;i<=3;i++){const r=resolve(state,{});state=r.state;history.push(roundStats(state,r.played))}
assert.deepEqual(history.map(e=>e.players[0].made),[0,5,5,0]);assert.deepEqual(history.map(e=>e.players[0].troops),[14,19,24,24]);assert.equal(history.at(-1).players[0].production,5);assert.equal(state.finished,true);
const t=generateMap([{name:'A',kind:'human'},{name:'B',kind:'human'}],{size:4,goal:'bases'});t.patrols=[];const b=Object.values(t.cells).find(c=>c.base===1);b.troops=0;const adj=neighbors(t,b.id)[0];Object.assign(t.cells[adj],{owner:0,troops:4,type:'plain'});const r=resolve(t,{0:[{from:adj,to:b.id,n:4}]});const end=roundStats(r.state,r.played);assert.equal(end.players[1].eliminated,true);assert.equal(end.players[1].bases,0);assert.equal(end.players[1].production,0);assert.equal(end.players[0].made,0);assert.equal(end.players[0].bases,1);
console.log('PASS exact unit/building/center/point totals, team sums, actual round production, last-round zero, potential production, strategic estimate and elimination.');
