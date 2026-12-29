import {raceId} from './races.mjs';
export const DIRS=[[1,0],[1,-1],[0,-1],[-1,0],[-1,1],[0,1]];
export const COLORS=['#2dd4bf','#fb7185','#60a5fa','#fbbf24','#a78bfa','#a3e635','#f472b6','#fb923c','#22d3ee','#c084fc','#4ade80','#e5e7eb'];
export const MAPS={open:'Otevřená krajina',mountain:'Horské průsmyky',tunnel:'Tunelová síť',desert:'Pouštní oázy',ice:'Ledové království',forest:'Lesní hradby'};
export const BIOMES={open:'grass',mountain:'grass',tunnel:'grass',desert:'sand',ice:'snow',forest:'forest'};
export const biomeFor=map=>BIOMES[map]||'grass';
export const key=(q,r)=>q+','+r;
export const dist=(q,r)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
export const edge=(a,b)=>[a,b].sort().join('|');
export const ring=n=>{let q=-n,r=n;const result=[];for(const [dq,dr] of DIRS)for(let k=0;k<n;k++){result.push(key(q,r));q+=dq;r+=dr}return result};
const cp=o=>JSON.parse(JSON.stringify(o));
const group=(p)=>p.team>0?'T'+p.team:'P'+p.id;
// Optional racial powers are strictly turn-based. No perk changes the old
// rules for classic games or real-time games, including malformed settings.
export function raceLevel(s){const n=Number(s?.settings?.raceLevel);return s?.settings?.pace!=='live'&&(n===2||n===1&&s?.settings?.goal!=='bases')?n:0}
const level2={elfMin:3,orcMin:2,dwarfPower:2,golemMin:3,goblin:2,lizardGarrison:3,frostGarrison:2,skeletonCap:3,demon:2,demonEmpty:1,humanExtraEvery:4,lizardExtraEvery:3};
const level1={elfMin:6,orcMin:4,dwarfPower:0,golemMin:3,goblin:0,lizardGarrison:2,frostGarrison:2,skeletonCap:1,demon:1,demonEmpty:0,humanExtraEvery:5,lizardEvery:3,frostEvery:2,elfOnlyEmpty:true};
const base2={...level2,elfRange:2,elfMin:3,skeletonCap:1,skeletonExtraEvery:3,lizardExtraEvery:0,lizardSkipEvery:5,lizardGarrison:3,frostEvery:2,frostExtraEvery:5,frostGarrison:2,goblinEmpty:1,goblinEmptyCap:1,goblinEmptyMin:1,goblinEmptyEvery:3,goblinRivalEmpty:true,humanSkipEvery:4,dwarfPower:1,orcMinNeutral:3};
const config=s=>raceLevel(s)===2?(baseGoal(s)?base2:level2):level1;
const powerOf=(s,p)=>raceLevel(s)&&s.players[p]&&!s.players[p].eliminated?s.players[p].race:null;
const supplyCache=new WeakMap();
// Scope memoization to a single immutable engine operation. External queries
// always recompute, so a mutated fixture or changed map cannot reuse old paths.
function withSupply(s,fn){
 if(!raceLevel(s)||supplyCache.has(s))return fn();
 supplyCache.set(s,new Map());try{return fn()}finally{supplyCache.delete(s)}
}
export function raceSupplied(s,p,id){
 if(!powerOf(s,p)||p<0)return false;
 const memo=supplyCache.get(s)||new Map();
 if(!memo.has(p)){
  const base=Object.values(s.cells).find(c=>c.base===p&&c.owner===p),seen=new Set(base?[base.id]:[]),queue=[...seen];
  const friendly=n=>s.cells[n].owner===p||allied(s,p,s.cells[n].owner);
  for(let i=0;i<queue.length;i++)for(const n of neighbors(s,queue[i]))if(friendly(n)&&!seen.has(n)){seen.add(n);queue.push(n)}
  memo.set(p,seen)
 }
 return memo.get(p).has(id)
}
const perk=(s,p,id,r)=>powerOf(s,p)===r&&raceSupplied(s,p,id);
export function tileDefense(s,c){
 let d=defense(c),p=c.owner;
 if(perk(s,p,c.id,'dwarf')&&(raceLevel(s)===2||['fort','barracks'].includes(c.type)))d++;
 if(raceLevel(s)===1&&c.type==='plain'&&c.troops>=3&&perk(s,p,c.id,'golem'))d++;
 return d
}
function defenderPower(s,c){return c.troops>0&&perk(s,c.owner,c.id,'dwarf')?config(s).dwarfPower:0}
const orcMinFor=(s,t)=>t.owner<0?(config(s).orcMinNeutral||config(s).orcMin):config(s).orcMin;
function attackerPower(s,p,t,src,n=Infinity){
 if(!src.some(id=>perk(s,p,id,'orc'))||n<orcMinFor(s,t)||t.troops<=0)return 0;
 return raceLevel(s)===2||['fort','base'].includes(t.type)?1:0
}
function attackBonus(s,p,t,src){
 if(!src.some(id=>perk(s,p,id,'goblin')))return 0;if(t.owner>=0)return config(s).goblinRivalEmpty&&t.type==='plain'&&t.troops===0?1:0;
 return raceLevel(s)===2||t.type==='plain'&&t.troops===0?1:0
}
function sourceCanAttack(s,p,from,to){
 if(neighbors(s,from).includes(to))return true;
 if(!perk(s,p,from,'elf')||s.cells[from].troops<config(s).elfMin||(raceLevel(s)===1&&(s.cells[to].owner>=0||(config(s).elfOnlyEmpty&&s.cells[to].troops>0))))return false;
 const range=config(s).elfRange===2&&s.round%3!==0?1:config(s).elfRange||1;
 if(range===1)return neighbors(s,from).some(n=>s.cells[n].owner===p&&neighbors(s,n).includes(to));
 const seen=new Set([from]),queue=[{id:from,dist:0}];for(let i=0;i<queue.length;i++){const {id,dist}=queue[i];if(dist>=range)continue;for(const n of neighbors(s,id))if(s.cells[n].owner===p&&!seen.has(n)){if(neighbors(s,n).includes(to))return true;seen.add(n);queue.push({id:n,dist:dist+1})}}
 return false
}
export function minimumOrderTroops(s,p,from,to){
 return s.cells[to]?.owner!==p&&!neighbors(s,from).includes(to)&&perk(s,p,from,'elf')?config(s).elfMin:1
}
export function raceRecruitBonus(s,c,completedRound=s.round){
 const lv=raceLevel(s),cfg=config(s);
 if(!lv||c.owner<0)return 0;
 if(c.type==='base'&&perk(s,c.owner,c.id,'human'))return lv===2?(cfg.humanEvery?Number(completedRound%cfg.humanEvery===0):cfg.humanSkipEvery?Number(completedRound%cfg.humanSkipEvery!==0):1+Number(cfg.humanExtraEvery>0&&completedRound%cfg.humanExtraEvery===0)):Number(completedRound%cfg.humanExtraEvery===0);
 if(c.type==='village'&&c.troops>=cfg.lizardGarrison&&perk(s,c.owner,c.id,'lizard'))return lv===2?Number(cfg.lizardSkipEvery?completedRound%cfg.lizardSkipEvery!==0:!cfg.lizardEvery||completedRound%cfg.lizardEvery===0)+Number(cfg.lizardExtraEvery>0&&completedRound%cfg.lizardExtraEvery===0):Number(completedRound%(cfg.lizardEvery||2)===0);
 if(c.type==='fort'&&c.troops>=cfg.frostGarrison&&perk(s,c.owner,c.id,'frost'))return Number(lv===2?(cfg.frostSkipEvery?completedRound%cfg.frostSkipEvery!==0:!cfg.frostEvery||completedRound%cfg.frostEvery===0||cfg.frostExtraEvery>0&&completedRound%cfg.frostExtraEvery===0):completedRound%(cfg.frostEvery||2)===0);
 return 0
}
// Color identifies the faction, not the current order or individual soldier.
export function factionColors(players,teamMode=true){
  const assigned=new Map();
  return players.map((p,i)=>{const k=teamMode&&Number(p.team)>0?'T'+Number(p.team):'P'+i;
    if(!assigned.has(k))assigned.set(k,COLORS[assigned.size]);return assigned.get(k)});
}
export const baseGoal=s=>s.settings.goal==='bases';
export const defense=c=>c.type==='base'?3:c.type==='fort'?2:1;
// Legacy v14 hosts may send a training handicap in their state. New games never set it.
export const easyTraining=(s,p)=>!!s.settings.easyTraining&&s.players[p]?.kind==='bot'&&s.players[p]?.level==='easy';
export const recruitAmount=(s,c,completedRound=s.round)=>(c.type==='base'?(easyTraining(s,c.owner)?1:3):['barracks','village'].includes(c.type)?1:0)+raceRecruitBonus(s,c,completedRound);
export function allied(s,a,b){return a>=0&&b>=0&&group(s.players[a])===group(s.players[b])}
export function generateMap(players,settings={}){
  const count=players.length;
  if(count<2||count>12)throw new Error('Zvol 2–12 účastníků.');
  const size=Math.max(count>8?6:4,Math.min(8,Number(settings.size)||5));
  const map=MAPS[settings.map]?settings.map:'open';
  const cells={};for(let q=-size;q<=size;q++)for(let r=-size;r<=size;r++)if(dist(q,r)<=size){const id=key(q,r);cells[id]={id,q,r,owner:-1,troops:0,type:'plain',base:null}}
  const border=ring(size);
  const free=id=>cells[id]&&cells[id].type==='plain';
  const walls=[],tunnels=[],patrols=[];
  const place=(id,type,troops=0)=>{if(!free(id))return false;Object.assign(cells[id],{type,troops});return true};
  const middle=ring(2);for(let i=0;i<6;i++)place(middle[i*2],'village',2);
  for(const id of ring(1))place(id,'fort',0);
  place('0,0','barracks',2);
  if(size>=5){for(let i=0;i<6;i++)place(ring(size-1)[Math.floor(i*(size-1)+((size-1)/2))],'barracks',1)}
  if(map==='mountain'){
    for(let i=0;i<6;i++){const [dq,dr]=DIRS[i];place(key(dq*3,dr*3),'mountain');if(size>=6)place(key(dq*4,dr*4),'mountain')}
    const rr=ring(3);for(let i=0;i<6;i++){const a=rr[i*3+1],b=rr[i*3+2];if(cells[a]?.type!=='mountain'&&cells[b]?.type!=='mountain')walls.push(edge(a,b))}
  }
  if(map==='tunnel'){
    const rr=ring(size-1);for(let i=0;i<3;i++){const a=rr[i*(size-1)],b=rr[(i+3)*(size-1)];if(place(a,'tunnel')&&place(b,'tunnel'))tunnels.push([a,b])}
  }
  // New maps reuse the same terrain rules, with rotationally symmetric obstacles.
  if(map==='desert'){
    // Dunes/rock ridges break direct paths between the six oases.
    const rr=ring(3);for(let i=0;i<6;i++)place(rr[i*3+1],'mountain');
  }
  if(map==='ice'){
    // Ice peaks and three pairs of passages divide the central routes.
    const rr=ring(3);for(let i=0;i<6;i++)place(rr[i*3+2],'mountain');
    const outer=ring(size-1);for(let i=0;i<3;i++){const a=outer[i*(size-1)],b=outer[(i+3)*(size-1)];if(free(a)&&free(b)){place(a,'tunnel');place(b,'tunnel');tunnels.push([a,b])}}
  }
  if(map==='forest'){
    // Short fenced woodland lanes force detours, without isolating tiles.
    const rr=ring(3);for(let i=0;i<6;i++)walls.push(edge(rr[i*3],rr[i*3+1]));
    if(size>=6){const outer=ring(4);for(let i=0;i<6;i++)walls.push(edge(outer[i*4+2],outer[i*4+3]))}
  }
  // Two mirrored, publicly marked neutral patrols; they stay on neutral land.
  if(size>=4){for(const i of [1,4]){const rr=ring(3),a=rr[i*3+1],b=rr[i*3+2];if(free(a)&&free(b)&&!walls.includes(edge(a,b))){cells[a].troops=1;patrols.push({path:[a,b],at:0,alive:true})}}}
  // Pick seats after terrain. Group candidate starting cells by total and empty
  // legal opening options; choose an evenly spaced group and maximize separation.
  const groups=new Map(),tmp={cells,walls,tunnels};
  border.forEach((id,i)=>{const ns=neighbors(tmp,id),empty=ns.filter(n=>cells[n].troops===0).length;
    const k=ns.length+':'+empty;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(i)});
  let choice=null;
  const length=border.length,ideal=length/count;
  for(let minGap=Math.floor(ideal);minGap>=2&&!choice;minGap--){
    for(const [sig,pool] of groups){if(pool.length<count)continue;
      for(let offset=0;offset<pool.length;offset++){
        const origin=pool[offset],seq=Array.from({length:pool.length},(_,i)=>(pool[(offset+i)%pool.length]-origin+length)%length);
        // Dynamic programming finds a feasible cyclic spacing while minimizing
        // squared deviations from equal arcs, without privileging any seat.
        let prev=new Map([[0,{cost:0,path:[0]}]]);
        for(let k=1;k<count;k++){
          const next=new Map();
          for(let j=1;j<seq.length;j++){
            if(length-seq[j]<minGap*(count-k))continue;
            for(const [i,v] of prev){const gap=seq[j]-seq[i];if(gap<minGap)continue;const cost=v.cost+(gap-ideal)**2;
              if(!next.has(j)||next.get(j).cost>cost)next.set(j,{cost,path:[...v.path,j]})}
          }
          prev=next;if(!prev.size)break;
        }
        for(const [j,v] of prev){if(v.path.length!==count||length-seq[j]<minGap)continue;
          const cost=v.cost+(length-seq[j]-ideal)**2,[degree,empty]=sig.split(':').map(Number),score=[empty,degree,-cost];
          if(!choice||score.some((x,i)=>score.slice(0,i).every((a,k)=>a===choice.score[k])&&x>choice.score[i])){
            choice={indices:v.path.map(i=>(origin+seq[i])%length).sort((a,b)=>a-b),score}
          }
        }
      }
    }
  }
  const seats=choice?.indices??Array.from({length:count},(_,i)=>Math.round(i*border.length/count)%border.length);
  players.forEach((p,i)=>{const c=cells[border[seats[i]]];c.owner=i;c.base=i;c.type='base';c.troops=settings.start??5});
  const colors=factionColors(players);
  return {version:1,players:players.map((p,i)=>({...p,id:i,color:colors[i],team:Number(p.team)||0,race:raceId(p.race)})),settings:{map,size,goal:settings.goal==='bases'?'bases':'rounds',rounds:Math.max(3,Math.min(50,Number(settings.rounds)||12)),limit:Math.max(0,Math.min(300,Number(settings.limit)||0)),start:settings.start??5,...(settings.pace!=='live'&&(Number(settings.raceLevel)===2||Number(settings.raceLevel)===1&&settings.goal!=='bases')?{raceLevel:Number(settings.raceLevel)}:{})},cells,walls,tunnels,patrols,round:1,finished:false};
}
export function neighbors(s,id){const c=s.cells[id];if(!c||c.type==='mountain')return [];const result=DIRS.map(([q,r])=>key(c.q+q,c.r+r)).filter(n=>s.cells[n]&&s.cells[n].type!=='mountain'&&!s.walls.includes(edge(id,n)));for(const [a,b] of s.tunnels){if(a===id)result.push(b);else if(b===id)result.push(a)}return [...new Set(result)]}
export function ownArea(s,id,p){if(s.cells[id]?.owner!==p)return new Set();const seen=new Set([id]),q=[id];for(let i=0;i<q.length;i++)for(const n of neighbors(s,q[i]))if(s.cells[n].owner===p&&!seen.has(n)){seen.add(n);q.push(n)}return seen}
export function validDest(s,p,from,to,n){if(s.players[p]?.eliminated||!s.cells[from]||s.cells[from].owner!==p||!s.cells[to]||from===to||s.cells[to].type==='mountain')return false;const t=s.cells[to];if(t.owner===p)return ownArea(s,from,p).has(to);if(t.base!==null&&!baseGoal(s)||allied(s,p,t.owner))return false;return sourceCanAttack(s,p,from,to)&&(n===undefined||n>=minimumOrderTroops(s,p,from,to))}
export function validateOrders(s,p,orders){return withSupply(s,()=>validateOrdersInner(s,p,orders))}
function validateOrdersInner(s,p,orders){if(!Array.isArray(orders)||orders.length>1500||!s.players[p]||s.finished)return false;if(s.players[p].eliminated)return orders.length===0;const used={};for(const o of orders){if(!o||!Number.isSafeInteger(o.n)||o.n<=0||typeof o.from!=='string'||typeof o.to!=='string'||!validDest(s,p,o.from,o.to,o.n))return false;used[o.from]=(used[o.from]||0)+o.n;if(used[o.from]>s.cells[o.from].troops)return false}return true}
const allocate=(entries,total)=>{const sum=entries.reduce((a,e)=>a+e.n,0);if(!sum)return entries.map(e=>({...e,n:0}));const out=entries.map((e,i)=>({...e,n:Math.floor(e.n*total/sum),frac:e.n*total%sum,i}));let rest=total-out.reduce((a,e)=>a+e.n,0);for(const v of [...out].sort((a,b)=>b.frac-a.frac||a.i-b.i)){if(rest<=0)break;if(v.n<entries[v.i].n){v.n++;rest--}}return out.map(({frac,i,...e})=>e)};
const playerRep=()=>({won:[],lost:[],attacks:[],battles:[],casualties:{},stranded:0});
function addLoss(reports,p,other,side,n){if(p<0||!n)return;const r=reports[p];const row=r.casualties[other]??=( {killed:0,lost:0} );row[side]+=n}
export function resolve(s,byPlayer={}){
  if(s.finished)throw new Error('Hra skončila.');
  for(const p of s.players)if(!validateOrders(s,p.id,byPlayer[p.id]||[]))throw new Error('Neplatný tah: '+p.name);
  const departed=cp(s),inbound={};
  // All departures first; units are available at their destination only after combat.
  for(const p of s.players)for(const o of byPlayer[p.id]||[]){departed.cells[o.from].troops-=o.n;(inbound[o.to]??=[]).push({...o,p:p.id})}
  const {state:next,reports}=resolveInbound(departed,inbound,{recordOriginGarrisons:true});
  const played=next.round;
  if(!baseGoal(next)&&played>=next.settings.rounds)next.finished=true;
  if(raceLevel(next))next.roundRecruitment={round:played,counts:next.players.map(()=>0)};
  if(!next.finished){
    next.round++;
    // Test all recruitment against the identical post-combat garrison.
    withSupply(next,()=>{for(const c of Object.values(next.cells))if(c.owner>=0){const n=recruitAmount(next,c,played);c.troops+=n;if(next.roundRecruitment)next.roundRecruitment.counts[c.owner]+=n}})
  }
  return {state:next,reports,played};
}
// Resolve already-departed groups together against the current garrison.
// No recruitment or time advancement: both modes reuse the same combat.
export function resolveInbound(s,inbound,opts={}){return withSupply(s,()=>resolveInboundInner(s,inbound,opts))}
// Two mutually opposed hostile orders on the very same traversable edge
// meet before the destinations are defended. Aggregate repeated orders on
// that edge; never match separate paths or attacks from other origins.
function crossOrders(s,next,inbound,reports,lv,cfg){
  const directions=new Map();
  for(const [to,arr] of Object.entries(inbound))for(const o of arr){
    const from=s.cells[o.from],dest=s.cells[to];
    if(!from||!dest||from.owner!==o.p||dest.owner<0||allied(s,o.p,dest.owner)||!neighbors(s,o.from).includes(to))continue;
    const k=o.from+'|'+to;
    if(!directions.has(k))directions.set(k,[]);
    directions.get(k).push(o);
  }
  for(const k of [...directions.keys()].sort()){
    const [a,b]=k.split('|');if(a>=b)continue;
    const forward=directions.get(k),back=directions.get(b+'|'+a);if(!back)continue;
    const pk=forward[0].p,qk=back[0].p;
    const ga=forward.reduce((n,o)=>n+o.n,0),gb=back.reduce((n,o)=>n+o.n,0),clash=Math.min(ga,gb);
    const before=[next.cells[a].troops,next.cells[b].troops];
    const sides=[[forward,pk,a,b,ga,gb],[back,qk,b,a,gb,ga]];
    const groups=[];
    for(const [arr,p,from,to,n,enemy] of sides){
      // Armour can save a real casualty on the edge; it cannot turn defeat
      // or a tie into a winning assault. The saved unit stays at its source.
      const saved=lv===2&&n>=cfg.golemMin&&clash>0&&perk(s,p,from,'golem')?1:0;
      const left=n-clash+saved,continues=n>enemy&&left>=2?left:0,returned=left-continues;
      const nLost=n-left,opponent=p===pk?qk:pk;
      addLoss(reports,p,opponent,'lost',nLost);
      addLoss(reports,opponent,p,'killed',nLost);
      const allocated=allocate(arr,continues);arr.forEach((o,i)=>{o.n=allocated[i].n});
      next.cells[from].troops+=returned;
      groups.push({key:group(s.players[p]),n,left,continued:continues,returned,origins:[{p,from,to,n,left}],...(saved?{saved}:{} )});
      reports[p].attacks.push({kind:'crossing',id:'edge:'+a+'|'+b,edge:[a,b],against:opponent,own:n,remaining:left,continued:continues,returned});
    }
    const event={kind:'crossing',id:'edge:'+a+'|'+b,edge:[a,b],groups,
      // Both stationary garrisons are disclosed only to the armies that met.
      owners:[pk,qk],before,after:[next.cells[a].troops,next.cells[b].troops]};
    reports[pk].battles.push(event);reports[qk].battles.push(event);
  }
}
function resolveInboundInner(s,inbound,{patrol=true,returning=[],recordOriginGarrisons=false}={}){
  const next=cp(s),reports=s.players.map(playerRep),retreat=[...returning],lv=raceLevel(s),cfg=config(s);const demonUsed=new Set(),goblinRaised=new Map();
  // Work on copies: callers' committed orders / live flights remain immutable.
  inbound=Object.fromEntries(Object.entries(inbound).map(([id,arr])=>[id,arr.map(o=>({...o}))]));
  for(const [id,arr] of Object.entries(inbound))for(const o of arr)if(s.cells[id].owner===o.p)next.cells[id].troops+=o.n;
  crossOrders(s,next,inbound,reports,lv,cfg);
  // Neutral patrols follow a fixed route before combat, if both cells remain neutral.
  if(patrol)for(const pt of next.patrols){if(!pt.alive)continue;const a=pt.path[pt.at],j=(pt.at+1)%pt.path.length,b=pt.path[j];if(next.cells[a].owner!==-1||next.cells[a].troops<=0){pt.alive=false;continue}if(next.cells[b].owner===-1&&neighbors(s,a).includes(b)){next.cells[a].troops--;next.cells[b].troops++;pt.at=j}}
  // Snapshot after all departures and friendly arrivals, before any battle.
  // Only disclose counts at origins already included in the personal report.
  const originSnapshot=recordOriginGarrisons?Object.fromEntries(Object.values(next.cells).map(c=>[c.id,c.troops])):null;
  for(const id of Object.keys(inbound).sort()){
    const c=next.cells[id],owner=s.cells[id].owner,attacks=inbound[id].filter(o=>o.n>0&&o.p!==owner);
    if(!attacks.length)continue;
    const def=c.troops,base=tileDefense(s,{...c,owner}),teams=new Map();
    for(const o of attacks){const g=group(s.players[o.p]);if(!teams.has(g))teams.set(g,[]);teams.get(g).push(o)}
    const sides=[{key:'def',entries:[{p:owner,from:id,n:def}],n:def,def:true},...Array.from(teams,([key,entries])=>({key,entries,n:entries.reduce((a,o)=>a+o.n,0),def:false}))];
    // Two-sided battle: actual troops cancel one for one. Multiple factions:
    // each side loses up to the combined opposing troops; only a majority can survive.
    for(const side of sides){
      const eligible=new Map();
      for(const o of side.entries)if(perk(s,o.p,o.from,'orc'))eligible.set(o.p,(eligible.get(o.p)||0)+o.n);
      side.boost=side.def?defenderPower(s,{...c,owner}):Math.max(0,...[...eligible.entries()].map(([p,n])=>attackerPower(s,p,c,side.entries.filter(o=>o.p===p).map(o=>o.from),n)));
      side.power=side.n+side.boost;side.saved=0;
    }
    const all=sides.reduce((a,side)=>a+side.power,0);
    for(const side of sides){
      side.loss=Math.min(side.n,Math.max(0,all-side.power-side.boost));
      side.survivors=allocate(side.entries,side.n-side.loss);
      if(lv===2){
        // Armour saves an actual casualty of a qualifying supplied group.
        // Cut-off or allied non-golems cannot receive the extra body.
        const eligible=new Map();
        for(const [i,o] of side.entries.entries())if(perk(s,o.p,o.from,'golem')){
          const a=eligible.get(o.p)||{n:0,losses:[]};a.n+=o.n;if(side.survivors[i].n<o.n)a.losses.push(i);eligible.set(o.p,a);
        }
        const g=[...eligible.values()].find(x=>x.n>=cfg.golemMin&&x.losses.length);
        if(g){side.survivors[g.losses[0]].n++;side.loss--;side.saved=1}
      }
      side.lossEntries=side.entries.map((o,i)=>({...o,n:o.n-side.survivors[i].n}))
    }
    // Attribution is proportional to hostile forces, with a stable largest-remainder tie break.
    for(const side of sides)for(const l of side.lossEntries){
      const others=sides.filter(x=>x!==side).flatMap(x=>x.entries).filter(e=>e.n>0);
      for(const credit of allocate(others,l.n)){addLoss(reports,l.p,credit.p,'lost',credit.n);addLoss(reports,credit.p,l.p,'killed',credit.n)}
    }
    for(const side of sides)side.passiveReduction=side.def?0:Math.max(0,...side.entries.map(o=>attackBonus(s,o.p,c,[o.from])));
    const winner=sides.find(x=>!x.def&&x.n>x.loss&&x.power>all-x.power&&x.power+x.passiveReduction>all-x.power+base);
    let captor=-1,raised=0;
    if(winner){
      const totals={};for(const o of winner.entries)totals[o.p]=(totals[o.p]||0)+o.n;
      const rank=Object.entries(totals).sort((a,b)=>b[1]-a[1]||Number(a[0])-Number(b[0]));
      // Allied attackers cooperate; equal contributions assign land to lowest seat index.
      captor=Number(rank[0][0]);if(sides[0].survivors[0].n>0)retreat.push(...sides[0].survivors);c.owner=captor;c.troops=winner.survivors.filter(o=>o.p===captor).reduce((a,o)=>a+o.n,0);retreat.push(...winner.survivors.filter(o=>o.p!==captor&&o.n>0));
      if(winner.entries.some(o=>o.p===captor&&raceSupplied(s,captor,o.from))){
        if(lv===2&&powerOf(s,captor)==='goblin'&&owner<0){
          if(def>0)raised=Math.min(cfg.goblin,def);else if((!cfg.goblinEmptyEvery||s.round%cfg.goblinEmptyEvery===0)&&(goblinRaised.get(captor)||0)<(cfg.goblinEmptyCap||0)&&winner.entries.filter(o=>o.p===captor).reduce((n,o)=>n+o.n,0)>=(cfg.goblinEmptyMin||1)){raised=cfg.goblinEmpty||0;goblinRaised.set(captor,(goblinRaised.get(captor)||0)+raised)}
        }
        if(powerOf(s,captor)==='demon'&&owner>=0&&(lv===2||['base','barracks','village'].includes(c.type)&&!demonUsed.has(captor))){
          raised=lv===2?(def>0?cfg.demon:cfg.demonEmpty):1;if(raised)demonUsed.add(captor)
        }
      }
      c.troops+=raised;
      if(owner>=0)reports[owner].lost.push({id,to:captor});
      reports[captor].won.push({id,from:owner});
      if(baseGoal(s)&&c.base!==null){const defeated=c.base;next.players[defeated].eliminated=true;c.base=null;c.type='ruins';reports[defeated].eliminated=true;(reports[captor].basesDestroyed??=[]).push(defeated)}
    }else c.troops=sides[0].survivors[0].n;
    for(const side of sides.filter(x=>!x.def)){
      const players=[...new Set(side.entries.map(o=>o.p))];for(const p of players){
        reports[p].attacks.push({id,against:owner,won:side===winner,own:side.entries.filter(o=>o.p===p).reduce((a,o)=>a+o.n,0),remaining:side.survivors.filter(o=>o.p===p).reduce((a,o)=>a+o.n,0),captor});
      }
      if(side!==winner)retreat.push(...side.survivors.filter(o=>o.n>0));
    }
    if(owner>=0)reports[owner].attacks.push({id,defending:true,against:[...new Set(attacks.map(a=>a.p))],won:captor===-1,own:def,remaining:captor===-1?c.troops:0,captor});
    // A replay contains only events in which this recipient attacked or defended.
    // The figures are the combat's real numbers, not final post-recruitment totals.
    const attackGroups=sides.filter(side=>!side.def).map(side=>{
      const origins=new Map();side.entries.forEach((o,i)=>{
        const k=o.p+'|'+o.from,entry=origins.get(k)||{p:o.p,from:o.from,n:0,left:0};
        entry.n+=o.n;entry.left+=side.survivors[i].n;origins.set(k,entry);
      });
      return {key:side.key,n:side.n,left:side.n-side.loss,origins:[...origins.values()],...(lv?{boost:side.boost,saved:side.saved,passiveReduction:side.passiveReduction}:{})};
    });
    const event={id,owner,type:s.cells[id].type,def,defLeft:sides[0].survivors[0].n,defense:base,groups:attackGroups,captor,ownerAfter:c.owner,troopsAfter:c.troops,typeAfter:c.type};
    if(lv)event.raceBonuses={defenderBoost:sides[0].boost,defenderSaved:sides[0].saved,passiveDefenseBonus:base-defense(s.cells[id]),raised};
    if(originSnapshot)event.originGarrisons=Object.fromEntries(attackGroups.flatMap(g=>g.origins.map(o=>[o.from,originSnapshot[o.from]])));
    const involved=new Set([owner,...attacks.map(a=>a.p)]);for(const p of involved)if(p>=0)reports[p].battles.push(event);
  }
  for(const p of s.players.filter(p=>powerOf(s,p.id)==='skeleton')){
    const b=Object.values(next.cells).find(c=>c.base===p.id&&c.owner===p.id);if(!b)continue;let recovered=0;
    for(const ev of reports[p.id].battles){
      let losses=ev.owner===p.id&&raceSupplied(s,p.id,ev.id)?ev.def-ev.defLeft:0;
      if(ev.owner!==p.id)losses+=ev.groups.flatMap(g=>g.origins).filter(o=>o.p===p.id&&raceSupplied(s,p.id,o.from)).reduce((n,o)=>n+o.n-o.left,0);
      if(losses>=(lv===1?3:1))recovered++;
    }
    const made=Math.min(recovered,cfg.skeletonCap+Number(cfg.skeletonExtraEvery>0&&s.round%cfg.skeletonExtraEvery===0));b.troops+=made;if(made)reports[p.id].resurrected=made;
  }
  // Survivors return to origin if held. If captured, retreat to a surviving adjacent
  // owned cell, otherwise lost (never teleport to base).
  for(const o of retreat){const c=next.cells[o.from];if(c.owner===o.p)c.troops+=o.n;else {const dest=neighbors(next,o.from).sort().find(id=>next.cells[id].owner===o.p);if(dest)next.cells[dest].troops+=o.n;else reports[o.p].stranded+=o.n}}
  for(const pt of next.patrols){const c=next.cells[pt.path[pt.at]];if(c.owner!==-1||c.troops<=0)pt.alive=false}
  // Resolve every battle before elimination: opposing bases may fall in the
  // same simultaneous round. Remaining territory of defeated players is neutral.
  if(baseGoal(next)){
    for(const c of Object.values(next.cells))if(c.owner>=0&&next.players[c.owner].eliminated){(reports[c.owner].neutralized??=[]).push(c.id);c.owner=-1;c.troops=0}
    const living=[...new Set(next.players.filter(p=>!p.eliminated).map(group))];
    if(living.length<=1){next.finished=true;next.winnerGroups=living;}
  }
  return {state:next,reports};
}
// Keep seat IDs stable for in-flight packets and archived personal reports.
// A disconnected player has no units, production or territory, in either goal.
export function disconnectPlayer(s,p){
 if(!s.players[p]||s.players[p].disconnected||s.finished)return s;
 const next=cp(s);next.players[p].disconnected=true;next.players[p].eliminated=true;
 for(const c of Object.values(next.cells)){
   if(c.owner===p){c.owner=-1;c.troops=0}
   if(c.base===p){c.base=null;c.type='plain';c.owner=-1;c.troops=0}
 }
 const living=[...new Set(next.players.filter(x=>!x.eliminated).map(group))];
 if(living.length<=1){next.finished=true;next.winnerGroups=living;}
 return next;
}
export function ranking(s){
  const rows=s.players.map(p=>({id:p.id,name:p.name,team:p.team,color:p.color,tiles:0,points:0,troops:0}));
  for(const c of Object.values(s.cells))if(c.owner>=0){const r=rows[c.owner];r.tiles++;r.points+=dist(c.q,c.r)<=1?2:1;r.troops+=c.troops}
  const teams=new Map();for(const r of rows){const g=group(s.players[r.id]);if(!teams.has(g))teams.set(g,{key:g,team:r.team,points:0,tiles:0,members:[],alive:0});const t=teams.get(g);t.points+=r.points;t.tiles+=r.tiles;t.members.push(r);if(!s.players[r.id].eliminated)t.alive++}
  return [...teams.values()].sort((a,b)=>(baseGoal(s)?Number(b.alive>0)-Number(a.alive>0):0)||b.points-a.points||b.tiles-a.tiles||a.key.localeCompare(b.key));
}
// Beginner opponent: fewer decisions, single-source actions and a learning window.
// All difficulties have the same production, movement and combat rules.
export const EASY_BOT={roundsEvery:2,liveEvery:24,enemyRound:5,enemySeconds:90,baseRound:9,baseSeconds:180,earlyRound:9,earlySeconds:180};
function easyBotOrders(s,p,elapsed){
  const live=s.settings.pace==='live',age=live?elapsed:s.round;
  if(!live&&(s.round-1)%EASY_BOT.roundsEvery!==0)return [];
  const enemyAllowed=age>=(live?EASY_BOT.enemySeconds:EASY_BOT.enemyRound);
  const baseAllowed=age>=(live?EASY_BOT.baseSeconds:EASY_BOT.baseRound);
  const early=age<(live?EASY_BOT.earlySeconds:EASY_BOT.earlyRound);
  const cap=early?5:10,moveCap=early?5:10;
  const cells=Object.values(s.cells).filter(c=>c.owner===p).sort((a,b)=>a.id.localeCompare(b.id));
  const targets=c=>neighbors(s,c.id).map(id=>s.cells[id]).filter(t=>t.owner!==p&&!allied(s,p,t.owner)&&
    (t.owner<0||enemyAllowed)&&(t.base===null||baseGoal(s)&&baseAllowed));
  const avail=c=>Math.max(0,c.troops-(c.type==='base'?1:0));
  const attacks=[];
  for(const c of cells)for(const t of targets(c)){
    const need=raceLevel(s)?Math.max(1,t.troops+tileDefense(s,t)+defenderPower(s,t)+1-attackBonus(s,p,t,[c.id])-attackerPower(s,p,t,[c.id])):t.troops+defense(t)+1;
    if(need>Math.min(avail(c),cap))continue;
    // Learnable expansion: neutral, lightly defended tiles first; no sophisticated
    // building/base rush, no combining forces from several origins.
    const n=Math.min(avail(c),cap,need+(t.owner<0&&c.troops>=need+2?1:0));
    attacks.push({from:c.id,to:t.id,n,neutral:t.owner<0,need});
  }
  attacks.sort((a,b)=>Number(b.neutral)-Number(a.neutral)||a.need-b.need||a.to.localeCompare(b.to)||a.from.localeCompare(b.from));
  if(attacks.length){const {from,to,n}=attacks[0];return [{from,to,n}]}
  // If a border lacks units, slowly transfer one group from a safe interior.
  // Never mobilize every garrison in one decision or send a whole reserve.
  const moves=[];
  for(const c of cells){
    const n=Math.min(avail(c),moveCap);if(n<2)continue;
    const reachable=ownArea(s,c.id,p);
    for(const id of reachable){
      if(id===c.id)continue;
      const front=s.cells[id],near=targets(front);
      if(!near.length)continue;
      const need=Math.min(...near.map(t=>t.troops+tileDefense(s,t)+1));
      if(front.troops>=Math.min(cap,need)||front.troops>=c.troops)continue;
      moves.push({from:c.id,to:id,n,shortage:Math.max(0,need-front.troops),neutral:near.some(t=>t.owner<0),size:c.troops});
    }
  }
  moves.sort((a,b)=>Number(b.neutral)-Number(a.neutral)||a.shortage-b.shortage||b.size-a.size||a.to.localeCompare(b.to)||a.from.localeCompare(b.from));
  if(moves.length){const {from,to,n}=moves[0];return [{from,to,n}]}
  return [];
}
export function botOrders(s,p,level='medium',opts={}){return withSupply(s,()=>botOrdersInner(s,p,level,opts))}
function botOrdersInner(s,p,level='medium',{elapsed=s.live?.elapsed||0}={}){
  if(level==='easy'){if(s.players[p]?.eliminated||s.finished)return [];return easyBotOrders(s,p,elapsed);}

  if(s.players[p]?.eliminated)return [];
  if(raceLevel(s))return raceBotOrders(s,p,level);
  const orders=[],cells=Object.values(s.cells).filter(c=>c.owner===p),remaining=Object.fromEntries(cells.map(c=>[c.id,c.troops]));
  const priority=c=>({base:baseGoal(s)?40:0,barracks:7,village:6,fort:3,tunnel:2,plain:0,ruins:0}[c.type]||0)+(s.settings.size-dist(c.q,c.r))*.3;
  const targets=Object.values(s.cells).filter(c=>c.owner!==p&&(c.base===null||baseGoal(s))&&c.type!=='mountain'&&!allied(s,p,c.owner));
  if(level==='hard'){
    for(const c of cells){const threat=neighbors(s,c.id).filter(n=>s.cells[n].owner>=0&&!allied(s,p,s.cells[n].owner)).reduce((a,n)=>a+s.cells[n].troops,0);
      remaining[c.id]=Math.max(0,c.troops-Math.min(c.troops,Math.ceil(threat*.35)))}
  }
  const candidates=targets.map(t=>{const src=neighbors(s,t.id).filter(n=>s.cells[n].owner===p),need=t.troops+defense(t)+1;return {t,src,need,score:priority(t)+ (t.owner>=0?2:0)-need*.55}}).filter(x=>x.src.length);
  candidates.sort((a,b)=>b.score-a.score||a.t.id.localeCompare(b.t.id));
  for(const a of candidates){let need=a.need;if(a.src.reduce((n,id)=>n+remaining[id],0)<need)continue;for(const id of a.src.sort((x,y)=>remaining[y]-remaining[x]||x.localeCompare(y))){const n=Math.min(need,remaining[id]);if(n){orders.push({from:id,to:a.t.id,n});remaining[id]-=n;need-=n}if(!need)break}}
  for(const c of cells){if(remaining[c.id]<1)continue;const reachable=ownArea(s,c.id,p);const fronts=[...reachable].map(id=>({id,score:Math.max(-100,...neighbors(s,id).filter(n=>targets.some(t=>t.id===n)).map(n=>priority(s.cells[n])-s.cells[n].troops*.6))})).filter(x=>x.id!==c.id&&x.score>-100).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    if(fronts.length&&(!neighbors(s,c.id).some(id=>targets.some(t=>t.id===id))||s.cells[c.id].type==='base')){orders.push({from:c.id,to:fronts[0].id,n:remaining[c.id]});remaining[c.id]=0}
  }
  return orders;
}

function raceBotOrders(s,p,level){
  const orders=[],cells=Object.values(s.cells).filter(c=>c.owner===p),remaining=Object.fromEntries(cells.map(c=>[c.id,c.troops]));
  const priority=c=>({base:baseGoal(s)?40:0,barracks:7,village:6,fort:3,tunnel:2,plain:0,ruins:0}[c.type]||0)+(s.settings.size-dist(c.q,c.r))*.3+(powerOf(s,p)==='frost'&&c.type==='fort'?3:0)+(powerOf(s,p)==='lizard'&&c.type==='village'?3:0)+(powerOf(s,p)==='goblin'&&c.type==='plain'&&c.owner<0&&c.troops===0?1:0)+(powerOf(s,p)==='demon'&&c.owner>=0&&c.troops>0?1:0);
  const targets=Object.values(s.cells).filter(c=>c.owner!==p&&(c.base===null||baseGoal(s))&&c.type!=='mountain'&&!allied(s,p,c.owner));
  if(level==='hard'){
    for(const c of cells){const threat=neighbors(s,c.id).filter(n=>s.cells[n].owner>=0&&!allied(s,p,s.cells[n].owner)).reduce((a,n)=>a+s.cells[n].troops,0);
      remaining[c.id]=Math.max(0,c.troops-Math.min(c.troops,Math.ceil(threat*.35)))}
  }
  for(const c of cells){const reserve=perk(s,p,c.id,'lizard')&&c.type==='village'?config(s).lizardGarrison:perk(s,p,c.id,'frost')&&c.type==='fort'?config(s).frostGarrison:0;if(reserve)remaining[c.id]=Math.max(0,Math.min(remaining[c.id],c.troops-reserve))}
  const candidates=targets.map(t=>{const src=powerOf(s,p)==='elf'?cells.filter(c=>c.troops>0&&sourceCanAttack(s,p,c.id,t.id)&&(neighbors(s,c.id).includes(t.id)||remaining[c.id]>=config(s).elfMin)).map(c=>c.id):neighbors(s,t.id).filter(n=>s.cells[n].owner===p&&s.cells[n].troops>0),normalNeed=t.troops+defenderPower(s,t)+tileDefense(s,t)+1-attackBonus(s,p,t,src),power=attackerPower(s,p,t,src),need=power?Math.max(1,Math.min(normalNeed,Math.max(orcMinFor(s,t),normalNeed-power))):Math.max(1,normalNeed);return {t,src,need,score:priority(t)+ (t.owner>=0?2:0)-need*.55}}).filter(x=>x.src.length);
  candidates.sort((a,b)=>b.score-a.score||a.t.id.localeCompare(b.t.id));
  for(const a of candidates){let need=a.need;
   const minimum=id=>powerOf(s,p)==='elf'&&!neighbors(s,id).includes(a.t.id)?config(s).elfMin:1;
   const src=a.src.filter(id=>remaining[id]>=minimum(id));
   if(src.reduce((n,id)=>n+remaining[id],0)<need)continue;
   for(const id of src.sort((x,y)=>Number(neighbors(s,y).includes(a.t.id))-Number(neighbors(s,x).includes(a.t.id))||remaining[y]-remaining[x]||x.localeCompare(y))){const n=Math.min(Math.max(need,minimum(id)),remaining[id]);if(n){orders.push({from:id,to:a.t.id,n});remaining[id]-=n;need=Math.max(0,need-n)}if(!need)break}
  }
  for(const c of cells){if(remaining[c.id]<1)continue;const reachable=ownArea(s,c.id,p);const fronts=[...reachable].map(id=>({id,score:Math.max(-100,...neighbors(s,id).filter(n=>targets.some(t=>t.id===n)).map(n=>priority(s.cells[n])-s.cells[n].troops*.6))})).filter(x=>x.id!==c.id&&x.score>-100).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
    if(fronts.length&&(!neighbors(s,c.id).some(id=>targets.some(t=>t.id===id))||s.cells[c.id].type==='base')){orders.push({from:c.id,to:fronts[0].id,n:remaining[c.id]});remaining[c.id]=0}
  }
  return orders;
}
