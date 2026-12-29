import {neighbors,validDest,validateOrders,resolveInbound,botOrders,allied,baseGoal,EASY_BOT,easyTraining,disconnectPlayer} from './engine-v22.mjs';
export const RT={step:1,edge:4,base:8,building:24,history:24};
const copy=o=>JSON.parse(JSON.stringify(o));
export const recruitmentInterval=(s,c)=>c.type==='base'?(easyTraining(s,c.owner)?24:RT.base):['barracks','village'].includes(c.type)?RT.building:0;
export function pathFor(s,p,from,to){
 if(!validDest(s,p,from,to))return null;
 if(s.cells[to].owner!==p)return [from,to];
 const prev=new Map([[from,null]]),q=[from];
 for(let i=0;i<q.length;i++){if(q[i]===to)break;for(const n of neighbors(s,q[i]).sort())if(s.cells[n].owner===p&&!prev.has(n)){prev.set(n,q[i]);q.push(n)}}
 if(!prev.has(to))return null;const path=[];for(let v=to;v!==null;v=prev.get(v))path.unshift(v);return path;
}
export class RealTime {
 constructor(state,{duration=15}={}){
  this.state=copy(state);this.state.settings.pace='live';this.state.settings.minutes=duration;this.state.settings.limit=0;
  this.elapsed=0;this.nextId=1;this.flights=[];this.recruits={};this.made=state.players.map(()=>0);this.seq=state.players.map(()=>0);
  this.refreshRecruitment({});this.publicClock();
 }
 publicClock(){this.state.live={elapsed:this.elapsed,production:[...this.made],recruits:{...this.recruits},inTransit:this.state.players.map(p=>this.flights.filter(f=>f.p===p.id).reduce((a,f)=>a+f.n,0))};}
 refreshRecruitment(old){for(const c of Object.values(this.state.cells)){const gap=recruitmentInterval(this.state,c);if(c.owner<0||!gap){delete this.recruits[c.id];continue}if(!this.recruits[c.id]||old[c.id]!==undefined&&old[c.id]!==c.owner)this.recruits[c.id]=this.elapsed+gap}}
 launch(p,orders){
  if(!validateOrders(this.state,p,orders)||orders.length>80||this.flights.filter(f=>f.p===p).length+orders.length>80)return false;
  const planned=orders.map(o=>({...o,path:pathFor(this.state,p,o.from,o.to),kind:this.state.cells[o.to].owner===p?'move':'attack'}));if(planned.some(o=>!o.path))return false;
  for(const o of planned){this.state.cells[o.from].troops-=o.n;this.flights.push({...o,p,id:this.nextId++,start:this.elapsed,arrive:this.elapsed+RT.edge*(o.path.length-1)})}
  this.publicClock();return true;
 }
 // Only the host accepts numbered input, exactly once. Rejected orders still consume the sequence.
 command(p,seq,orders){if(!Number.isSafeInteger(seq)||seq<1||!this.state.players[p])return false;if(seq<=this.seq[p])return null;if(seq!==this.seq[p]+1)return false;this.seq[p]=seq;return this.launch(p,orders)}
 disconnect(p){
  const next=disconnectPlayer(this.state,p);if(next===this.state)return false;
  this.state=next;this.flights=this.flights.filter(f=>f.p!==p);
  this.refreshRecruitment({});
  if(this.state.finished){for(const f of this.flights){const dest=this.state.cells[f.from]?.owner===f.p?f.from:neighbors(this.state,f.from).sort().find(id=>this.state.cells[id].owner===f.p);if(dest&&!this.state.players[f.p].eliminated)this.state.cells[dest].troops+=f.n}this.flights=[]}
  this.publicClock();return true;
 }
 personal(p){return this.flights.filter(f=>f.p===p).map(({p,...f})=>({...f}))}
 advance(){
  if(this.state.finished)return null;
  this.elapsed++;
  const old=Object.fromEntries(Object.values(this.state.cells).map(c=>[c.id,c.owner]));
  const due=this.flights.filter(f=>f.arrive<=this.elapsed),inbound={},returning=[];
  this.flights=this.flights.filter(f=>f.arrive>this.elapsed);
  for(const o of due){
   if(this.state.players[o.p].eliminated)continue;
   const dest=this.state.cells[o.to];
   // A movement through land that was cut off cannot teleport through a hostile cell.
   if((o.kind==='move'&&o.path.slice(0,-1).some(id=>this.state.cells[id].owner!==o.p))||
      (dest.owner!==o.p&&(allied(this.state,o.p,dest.owner)||dest.base!==null&&!baseGoal(this.state)))){returning.push(o);continue}
   (inbound[o.to]??=[]).push(o);
  }
  let reports=null;
  if(due.length||this.elapsed%RT.building===0){
   const result=resolveInbound(this.state,inbound,{patrol:this.elapsed%RT.building===0,returning});this.state=result.state;reports=result.reports;
   this.flights=this.flights.filter(f=>!this.state.players[f.p].eliminated);
  }
  if(!baseGoal(this.state)&&this.elapsed>=this.state.settings.minutes*60)this.state.finished=true;
  this.refreshRecruitment(old);
  if(!this.state.finished)for(const c of Object.values(this.state.cells)){
   const gap=recruitmentInterval(this.state,c);if(c.owner>=0&&gap&&this.recruits[c.id]<=this.elapsed){c.troops++;this.made[c.owner]++;this.recruits[c.id]=this.elapsed+gap}
  }
  // Bot orders are issued on deterministic intervals with differing reaction speed.
  if(!this.state.finished)for(const p of this.state.players){if(p.kind!=='bot'||p.eliminated)continue;const every={easy:EASY_BOT.liveEvery,medium:7,hard:5}[p.level]||7;if(this.elapsed%every===0)this.launch(p.id,botOrders(this.state,p.id,p.level,{elapsed:this.elapsed}).slice(0,Math.max(0,80-this.flights.filter(f=>f.p===p.id).length)))}
  if(this.state.finished){ // All still-travelling units stop: return home if possible, otherwise retreat.
   for(const f of this.flights){const dest=this.state.cells[f.from]?.owner===f.p?f.from:neighbors(this.state,f.from).sort().find(id=>this.state.cells[id].owner===f.p);if(dest&&!this.state.players[f.p].eliminated)this.state.cells[dest].troops+=f.n}
   this.flights=[];
  }
  this.publicClock();
  return {state:this.state,reports,played:this.elapsed};
 }
}
