import assert from 'node:assert/strict';
import {generateMap,resolve,validateOrders} from './engine-v22.mjs';
import {RealTime} from './realtime-v22.mjs';
import {replayCells,replayView} from './replay-map-v22.mjs';
import {frames,FrameReader} from './transport.mjs';

const A='0,0',B='1,0',C='0,1',D='-1,0',E='1,-1';
function setup(count=3,settings={},races=[]){
 const s=generateMap(Array.from({length:count},(_,i)=>({name:'P'+i,kind:'human',team:0,race:races[i]||'human'})),{size:5,map:'open',rounds:12,...settings});
 s.patrols=[];s.walls=[];s.tunnels=[];
 for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{type:'plain',owner:-1,troops:0});
 return s
}
const own=(s,id,p,t,type='plain')=>Object.assign(s.cells[id],{owner:p,troops:t,type});
const cmd=(from,to,n)=>({from,to,n});
const cell=(s,id,owner,troops)=>assert.deepEqual([s.cells[id].owner,s.cells[id].troops],[owner,troops],id);
const losses=(r,p,k,killed,lost)=>assert.deepEqual(r.reports[p].casualties[k]||{killed:0,lost:0},{killed,lost});
function run(s,orders){const old=JSON.stringify(s),ord=JSON.stringify(orders);for(const [p,ord] of Object.entries(orders))assert(validateOrders(s,+p,ord));const r=resolve(s,orders);assert.equal(JSON.stringify(s),old);assert.equal(JSON.stringify(orders),ord);return r}

// Exact user examples: 1 survivor stays, 2 captures, tied armies disappear.
for(const [a,b] of [[3,2],[4,2],[4,4],[2,4],[2,3]]){
 const s=setup();own(s,A,0,a);own(s,B,1,b);
 const r=run(s,{0:[cmd(A,B,a)],1:[cmd(B,A,b)]});
 if(a-b>=2){cell(r.state,A,0,0);cell(r.state,B,0,a-b)}
 else if(b-a>=2){cell(r.state,B,1,0);cell(r.state,A,1,b-a)}
 else{cell(r.state,A,0,Math.max(0,a-b));cell(r.state,B,1,Math.max(0,b-a))}
 const c=r.reports[0].battles[0];assert.equal(c.kind,'crossing');assert.equal(r.reports[1].battles[0].id,c.id);assert.equal(r.reports[2].battles.length,0);
 losses(r,0,1,Math.min(a,b),Math.min(a,b));losses(r,1,0,Math.min(a,b),Math.min(a,b));
 assert.deepEqual(c.groups.map(g=>g.n),[a,b]);assert.deepEqual(c.groups.map(g=>g.left),[Math.max(a-b,0),Math.max(b-a,0)]);
 assert(r.reports[0].battles.length===((Math.abs(a-b)>=2)?2:1))
 const pre=replayCells(r.state,r.reports[0].battles,0,0),post=replayCells(r.state,r.reports[0].battles,0,2);
 assert.deepEqual([pre.get(A).owner,pre.get(B).owner],[0,1]);assert.deepEqual([post.get(A).owner,post.get(B).owner],[0,1]);
 assert(replayView(r.state,c,393,873).every(Number.isFinite));
}
{
 // Remaining defending troops and actual terrain are not ignored.
 const s=setup();own(s,A,0,7);own(s,B,1,5);
 const r=run(s,{0:[cmd(A,B,7)],1:[cmd(B,A,2)]});
 cell(r.state,A,0,0);cell(r.state,B,0,2);losses(r,0,1,5,5);
 assert.equal(r.reports[0].battles[1].groups[0].n,5);
}
{
 const s=setup();own(s,A,0,4);own(s,B,1,2,'fort');
 const r=run(s,{0:[cmd(A,B,4)],1:[cmd(B,A,2)]});
 cell(r.state,A,0,2);cell(r.state,B,1,0);losses(r,0,1,2,2);
}
{
 // A returning sole survivor defends in the same round against a third army.
 const s=setup();own(s,A,0,3);own(s,B,1,2);own(s,D,2,3);
 const r=run(s,{0:[cmd(A,B,3)],1:[cmd(B,A,2)],2:[cmd(D,A,3)]});
 cell(r.state,A,2,2);cell(r.state,B,1,0);losses(r,0,1,2,2);losses(r,0,2,1,1);
 assert(r.reports[2].battles.every(e=>e.kind!=='crossing'));
 assert.equal(r.reports[2].battles[0].def,1);
}
{
 // Multiple same-edge orders aggregate, unaffected attacks from other origins remain independent.
 const s=setup();own(s,A,0,7);own(s,B,1,3);own(s,E,0,2);own(s,D,2,4);own(s,C,1,2);
 const r=run(s,{0:[cmd(A,B,3),cmd(A,B,4),cmd(E,B,2)],1:[cmd(B,A,1),cmd(B,A,2)],2:[cmd(D,A,4)]});
 cell(r.state,B,0,6);cell(r.state,A,2,4);
 assert.equal(r.reports[0].battles.filter(e=>e.kind==='crossing').length,1);losses(r,0,1,3,3);
 assert.equal(r.reports[0].battles.find(x=>x.id===B).groups[0].n,6);
}
{
 // Both armies crossed by tunnel, not geometric adjacency.
 const s=setup(),b='2,2';s.tunnels.push([A,b]);own(s,A,0,5,'tunnel');own(s,b,1,3,'tunnel');
 const r=run(s,{0:[cmd(A,b,5)],1:[cmd(b,A,3)]});
 cell(r.state,A,0,0);cell(r.state,b,0,2);
}
{
 // Golem saves one real casualty; no capture by a defeated golem.
 const s=setup(2,{raceLevel:2},['golem','human']);
 const origBase=Object.values(s.cells).find(c=>c.base===0);
 own(s,origBase.id,0,3,'base');
 // Source must be supplied and attackable in classic goal. Here use adjacent owned tile next to base.
 const a=Object.values(s.cells).find(c=>c.base===null&&Math.max(Math.abs(c.q-origBase.q),Math.abs(c.r-origBase.r),Math.abs(c.q-origBase.q+c.r-origBase.r))===1).id;
 own(s,a,0,3);
 const b=Object.values(s.cells).find(c=>c.base===null&&c.id!==a&&Math.max(Math.abs(c.q-s.cells[a].q),Math.abs(c.r-s.cells[a].r),Math.abs(c.q-s.cells[a].q+c.r-s.cells[a].r))===1).id;
 own(s,b,1,5);const r=run(s,{0:[cmd(a,b,3)],1:[cmd(b,a,5)]});
 // Surviving golem takes one enemy soldier in the subsequent defense;
 // 2 incoming vs 1 guarding plus passive defense cannot capture.
 assert.equal(r.state.cells[a].owner,0);
 const edge=r.reports[0].battles[0];assert.equal(edge.groups.find(g=>g.origins[0].p===0).saved,1);
 assert.equal(edge.groups.find(g=>g.origins[0].p===0).continued,0);
}
{
 // Two nearby enemy castles can meet on their common edge. A winner's
 // residual strength must still beat the target castle's passive defence 3.
 const s=setup(2,{goal:'bases'});
 for(const c of Object.values(s.cells))if(c.base!==null)Object.assign(c,{type:'plain',owner:-1,troops:0,base:null});
 own(s,A,0,6,'base');s.cells[A].base=0;own(s,B,1,3,'base');s.cells[B].base=1;
 let r=run(s,{0:[cmd(A,B,6)],1:[cmd(B,A,3)]});
 assert(!r.state.finished);assert.equal(r.state.cells[A].owner,0);assert.equal(r.state.cells[B].owner,1);losses(r,0,1,3,3);
 s.cells[A].troops=7;r=run(s,{0:[cmd(A,B,7)],1:[cmd(B,A,3)]});
 assert(r.state.finished);assert.equal(r.state.cells[B].owner,0);assert.equal(r.state.cells[B].troops,4);assert(r.state.players[1].eliminated);
}
{
 // Live groups launched in the very same one-second bucket meet at the edge.
 const s=setup();own(s,A,0,4);own(s,B,1,2);const live=new RealTime(s);
 assert(live.command(0,1,[cmd(A,B,4)]));assert(live.command(1,1,[cmd(B,A,2)]));
 let r;for(let i=0;i<4;i++)r=live.advance();cell(r.state,A,0,0);cell(r.state,B,0,2);losses(r,0,1,2,2);assert.equal(r.reports[0].battles[0].kind,'crossing');
}
{
 // Staggered real-time arrivals aren't falsely labeled simultaneous orders.
 const s=setup();own(s,A,0,4);own(s,B,1,2);const live=new RealTime(s);
 assert(live.command(0,1,[cmd(A,B,4)]));live.advance();assert(live.command(1,1,[cmd(B,A,2)]));
 let r;for(let i=0;i<3;i++)r=live.advance();assert(r.reports[0].battles.every(e=>e.kind!=='crossing'));
 r=live.advance();if(r.reports)assert(r.reports[0].battles.every(e=>e.kind!=='crossing'));
}
console.log('PASS opposing attacks, equal / unequal, return one, terrain/garrison, multi-origin and duplicate orders, separate third attacks, tunnel, golem perk, private crossing report, midpoint map, live bucket and staggered orders');
