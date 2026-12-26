import assert from 'node:assert/strict';
import {generateMap,neighbors,baseGoal} from './engine.mjs';
import {RealTime,RT,pathFor} from './realtime.mjs';
import {roundStats} from './stats.mjs';
import {frames,FrameReader} from './transport.mjs';
const players=Array.from({length:3},(_,i)=>({name:'P'+i,kind:'human',team:0}));
function game(opts={}){const s=generateMap(players,{size:5,goal:'bases',...opts});s.patrols=[];for(const c of Object.values(s.cells))if(c.base===null)Object.assign(c,{type:'plain',owner:-1,troops:0});return s}
function cell(s,id,p,n,type='plain'){Object.assign(s.cells[id],{owner:p,troops:n,type})}
function run(r,n){let out;for(let i=0;i<n;i++)out=r.advance();return out}
{
 const s=game();cell(s,'-1,0',0,7);cell(s,'1,0',1,5);const r=new RealTime(s);
 assert(r.command(0,1,[{from:'-1,0',to:'0,0',n:7}]));assert.equal(r.command(0,1,[{from:'-1,0',to:'0,0',n:7}]),null);
 assert(r.command(1,1,[{from:'1,0',to:'0,0',n:5}]));
 assert.equal(r.state.cells['-1,0'].troops,0);assert.equal(r.state.live.inTransit[0],7);
 assert.equal(r.personal(2).length,0);assert(!r.command(0,2,[{from:'-1,0',to:'0,0',n:1}]));
 run(r,3);assert.equal(r.state.cells['0,0'].owner,-1);const result=run(r,1);
 assert.equal(r.state.cells['0,0'].owner,0);assert.equal(r.state.cells['0,0'].troops,2);assert.equal(result.reports[0].battles[0].groups.length,2);assert.equal(result.reports[2].battles.length,0);
 assert.equal(r.state.live.inTransit[0],0);
}
{
 const s=game();cell(s,'-1,0',0,5);cell(s,'1,0',1,5);const r=new RealTime(s);
 r.launch(0,[{from:'-1,0',to:'0,0',n:5}]);r.launch(1,[{from:'1,0',to:'0,0',n:5}]);run(r,4);
 assert.equal(r.state.cells['0,0'].owner,-1);assert.equal(r.state.cells['0,0'].troops,0);
}
{
 const s=game();cell(s,'-1,0',0,4);cell(s,'0,0',-1,0,'barracks');const r=new RealTime(s);const b=Object.values(s.cells).find(c=>c.base===0);
 r.launch(0,[{from:'-1,0',to:'0,0',n:2}]);run(r,4);assert.equal(r.state.cells['0,0'].troops,2);
 run(r,4);assert.equal(r.state.cells[b.id].troops,b.troops+1);
 run(r,19);assert.equal(r.state.cells['0,0'].troops,2);run(r,1);assert.equal(r.state.cells['0,0'].troops,3);
 assert.equal(r.made[0],4);
}
{
 const s=game();cell(s,'-2,0',0,6);cell(s,'-1,0',0,0);cell(s,'0,0',0,0);const r=new RealTime(s);
 assert.deepEqual(pathFor(s,0,'-2,0','0,0'),['-2,0','-1,0','0,0']);
 r.launch(0,[{from:'-2,0',to:'0,0',n:4}]);run(r,7);assert.equal(r.state.cells['0,0'].troops,0);run(r,1);assert.equal(r.state.cells['0,0'].troops,4);
}
{
 const s=game();cell(s,'-2,0',0,6);cell(s,'-1,0',0,0);cell(s,'0,0',0,0);cell(s,'-1,1',1,4);const r=new RealTime(s);
 r.launch(0,[{from:'-2,0',to:'0,0',n:4}]);r.launch(1,[{from:'-1,1',to:'-1,0',n:4}]);run(r,8);assert.equal(r.state.cells['0,0'].troops,0);assert.equal(r.state.cells['-2,0'].troops,6);
}
{
 const s=game({goal:'rounds'});const r=new RealTime(s,{duration:1});run(r,59);assert(!r.state.finished);run(r,1);assert(r.state.finished);assert.equal(r.elapsed,60);
}
for(const map of ['open','mountain','tunnel','desert','ice','forest']){
 const p=Array.from({length:8},(_,i)=>({...players[i%3],name:'bot'+i,kind:'bot',level:['easy','medium','hard'][i%3]}));
 const r=new RealTime(generateMap(p,{size:6,map,goal:'bases'}));for(let i=0;i<240&&!r.state.finished;i++){const out=r.advance();for(const c of Object.values(r.state.cells))assert(Number.isSafeInteger(c.troops)&&c.troops>=0);for(const f of r.flights)assert(f.n>0&&f.arrive>r.elapsed);if(i%24===0){const st=roundStats(r.state,r.elapsed);assert(st.players.every(p=>p.troops>=0));for(const p of r.state.players){const packet={type:'liveUpdate',state:r.state,flights:r.personal(p.id),report:out.reports?.[p.id]};const reader=new FrameReader();let result;for(const frame of frames(packet))result=reader.receive(frame);assert.deepEqual(result,JSON.parse(JSON.stringify(packet)))}}}
}
console.log('PASS real-time: simultaneous arrival, tie, production timing, duplicate sequence, path length/cutoff, timed victory, 6 deterministic bot maps and fragmented personal updates.');
