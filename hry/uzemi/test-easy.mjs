import assert from 'node:assert/strict';
import {generateMap,neighbors,validDest,validateOrders,resolve,botOrders,ranking,defense,EASY_BOT,MAPS} from './engine.mjs';
import {RealTime,recruitmentInterval} from './realtime.mjs';
import {roundStats} from './stats.mjs';
const p=[{name:'Začátečník',kind:'human'},{name:'Počítač',kind:'bot',level:'easy'}];
function fixture(opts={}){
 const s=generateMap(p,{size:4,goal:'bases',...opts});s.patrols=[];s.walls=[];s.tunnels=[];
 for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{type:'plain',owner:-1,troops:0});
 return s;
}
const set=(s,id,owner,troops,type='plain')=>Object.assign(s.cells[id],{owner,troops,type});
{
 const s=fixture();set(s,'0,0',1,20);set(s,'1,0',-1,0,'barracks');set(s,'0,1',0,0);set(s,'-1,0',1,20);
 for(const round of [1,3,5,9,11]){
   s.round=round;const orders=botOrders(s,1,'easy');assert(orders.length<=1);assert(validateOrders(s,1,orders));assert(orders.every(o=>o.n<=(round<9?5:10)));assert.deepEqual(orders,botOrders(s,1,'easy'));
 }
 for(const round of [2,4,6,8,10]){s.round=round;assert.deepEqual(botOrders(s,1,'easy'),[])}
}
{
 // Single isolated frontier: no rival attack in learning rounds, no rush at the base.
 const s=fixture();const base=Object.values(s.cells).find(c=>c.base===0);
 for(const c of Object.values(s.cells)){if(c.base===null)Object.assign(c,{type:'mountain',owner:-1,troops:0});}
 const source=Object.values(s.cells).find(c=>Math.max(Math.abs(c.q-base.q),Math.abs(c.r-base.r),Math.abs(c.q+c.r-base.q-base.r))===1&&c.base===null);
 set(s,source.id,1,20);s.round=7;assert(!botOrders(s,1,'easy').some(o=>o.to===base.id));
 s.round=9;assert(botOrders(s,1,'easy').some(o=>o.to===base.id));
 const target=Object.values(s.cells).find(c=>c.base===null&&c.id!==source.id&&Math.max(Math.abs(c.q-source.q),Math.abs(c.r-source.r),Math.abs(c.q+c.r-source.q-source.r))===1&&c.type==='mountain');
 assert(target);set(s,target.id,0,0);s.round=3;assert(!botOrders(s,1,'easy').some(o=>o.to===target.id));
 s.round=5;assert(botOrders(s,1,'easy').some(o=>o.to===target.id));
 s.settings.pace='live';assert(!botOrders(s,1,'easy',{elapsed:89}).some(o=>o.to===target.id));
 assert(botOrders(s,1,'easy',{elapsed:90}).some(o=>o.to===target.id));
 assert(!botOrders(s,1,'easy',{elapsed:179}).some(o=>o.to===base.id));
}
{
 const s=generateMap(p,{size:4,goal:'rounds'});
 const r=new RealTime(s,{duration:10});
 for(let i=1;i<=120;i++){
  const prev=r.nextId;r.advance();
  if(i%EASY_BOT.liveEvery!==0)assert.equal(r.nextId,prev,'easy acts only at paced interval');
  else assert(r.nextId-prev<=1,'one group per decision');
  assert(r.flights.every(f=>f.n<=5));
 }
 assert(r.nextId>1);assert(r.made[1]>=Math.floor(120/24),'training base production continues');
 assert(r.made[1]<r.made[0],'beginner has fewer base recruits');
}
{
 const s=generateMap(p,{size:4,goal:'rounds'});
 const human=Object.values(s.cells).find(c=>c.base===0),bot=Object.values(s.cells).find(c=>c.base===1);
 assert.equal(recruitmentInterval(s,human),8);assert.equal(recruitmentInterval(s,bot),24);
 const result=resolve(s,{}),snap=roundStats(result.state,1);
 assert.equal(result.state.cells[human.id].troops,human.troops+3);
 assert.equal(result.state.cells[bot.id].troops,bot.troops+1);
 assert.equal(snap.players[0].made,3);assert.equal(snap.players[1].made,1);
 const r=new RealTime(s);for(let t=0;t<23;t++)r.advance();assert.equal(r.made[1],0);r.advance();
 assert.equal(r.made[0],3);assert.equal(r.made[1],1);
 // Old host with no feature flag remains correctly displayed by a new guest.
 delete s.settings.easyTraining;assert.equal(recruitmentInterval(s,bot),8);assert.equal(roundStats(s,0).players[1].production,3);
}
for(const map of Object.keys(MAPS)){
 let s=generateMap(p,{size:5,map,rounds:12});
 while(!s.finished){
  const easy=botOrders(s,1,'easy'),medium=botOrders(s,0,'medium');
  assert(easy.length<=1);assert(validateOrders(s,1,easy));assert(validateOrders(s,0,medium));
  if(s.round<5)assert(easy.every(o=>s.cells[o.to].owner<0||s.cells[o.to].owner===1));
  s=resolve(s,{0:medium,1:easy}).state;
 }
}
console.log('PASS easy: every other round, one small group, opening grace, base delay, 24-second live cadence, training production, valid deterministic gameplay on all maps');
