import assert from 'node:assert/strict';
import {generateMap,resolve} from './engine.mjs';
import {replayCells,replayTiming,replayView} from './replay-map-v18.mjs';
const s=generateMap(Array.from({length:3},(_,i)=>({name:'P'+i,kind:'human',team:0})),{size:5,rounds:12,map:'open'});
s.patrols=[];s.walls=[];s.tunnels=[];
for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{type:'plain',troops:0,owner:-1});
Object.assign(s.cells['0,0'],{owner:0,troops:7});
Object.assign(s.cells['1,0'],{owner:1,troops:5});
Object.assign(s.cells['-1,0'],{owner:0,troops:3});
Object.assign(s.cells['0,-1'],{owner:2,troops:4});
const {state,reports}=resolve(s,{0:[{from:'0,0',to:'1,0',n:7},{from:'-1,0',to:'-2,0',n:3}],2:[{from:'0,-1',to:'-1,0',n:4}]});
const events=reports[0].battles.sort((a,b)=>Number(b.owner===0&&b.captor>=0)-Number(a.owner===0&&a.captor>=0)),f=JSON.stringify(state);
assert.equal(events.length,3);assert.equal(replayCells(state,events,0,0).get('-1,0').owner,0);
for(let i=0;i<events.length;i++){let e=events[i],pre=replayCells(state,events,i,0),post=replayCells(state,events,i,2);
assert.equal(pre.get(e.id).owner,e.owner);assert.equal(pre.get(e.id).troops,e.def);
assert.equal(post.get(e.id).owner,e.ownerAfter);assert.equal(post.get(e.id).troops,e.troopsAfter);
for(let j=0;j<i;j++)assert.equal(post.get(events[j].id).owner,events[j].ownerAfter);
for(let j=i+1;j<events.length;j++)assert.equal(post.get(events[j].id).owner,events[j].owner);
for(const [w,h] of [[320,568],[393,873],[740,360],[1280,900]]){const view=replayView(state,e,w,h);assert(view.every(Number.isFinite));assert(Math.abs(view[2]/view[3]-w/h)<1e-9);const whole=replayView(state,e,w,h,true);assert(whole[2]>=view[2]);}
}
assert.equal(JSON.stringify(state),f);assert.equal(reports[1].battles.length,1);assert.equal(reports[2].battles.length,1);
assert(replayTiming(3).reduce((a,b)=>a+b)<1400);
assert(replayTiming(40).reduce((a,b)=>a+b)<1000);
console.log('PASS cumulative real captures/losses, private reports, immutable state, camera and speed.');
