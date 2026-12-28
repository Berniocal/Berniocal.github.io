import assert from 'node:assert/strict';
import * as e from './engine-v21.mjs';
import * as original from './engine-v20.mjs';
const players=(races,teams=[])=>races.map((race,id)=>({name:'P'+id,race,kind:'human',team:teams[id]||0}));
function setup(races,level=2,props={}){
 const s=e.generateMap(players(races,props.teams),{map:'open',size:4,rounds:12,goal:props.goal||'rounds',raceLevel:level});
 for(const c of Object.values(s.cells))Object.assign(c,{type:'plain',troops:0,owner:-1,base:null});
 s.patrols=[];s.walls=[];s.tunnels=[];
 const bases=['-2,0','3,0','-2,2','2,-2'];
 for(const [i,p] of s.players.entries())Object.assign(s.cells[bases[i]],{type:'base',base:i,owner:i,troops:3});
 return s
}
const fill=(s,id,owner,troops,type='plain')=>Object.assign(s.cells[id],{owner,troops,type});
let baselineGames=0;
for(const map of Object.keys(e.MAPS))for(const level of ['medium','hard'])for(const raceLevel of [0,2]){
 let s=e.generateMap(players(['elf','dwarf']),{map,size:4,rounds:8,goal:'rounds',raceLevel:raceLevel===2?2:0,pace:raceLevel===2?'live':'rounds'});
 let t=original.generateMap(players(['elf','dwarf']),{map,size:4,rounds:8,goal:'rounds'});
 if(raceLevel===2){s.settings.pace='live';t.settings.pace='live'}
 assert.deepEqual(s,t);
 for(let i=0;i<8;i++){const a=s.players.map(p=>e.botOrders(s,p.id,level)),b=t.players.map(p=>original.botOrders(t,p.id,level));assert.deepEqual(a,b);const x=e.resolve(s,a),y=original.resolve(t,b);assert.deepEqual(x,y);s=x.state;t=y.state}
 baselineGames++
}
// Stated human production and genuine actual production metadata.
{
 let s=setup(['human','elf']);let x=e.resolve(s,{});assert.equal(x.state.cells['-2,0'].troops,7);assert.equal(x.state.roundRecruitment.counts[0],4);assert.equal(x.state.roundRecruitment.counts[1],3)
}
// A supplied elf can attack across precisely one owned intermediate cell.
{
 const s=setup(['elf','human']);fill(s,'-1,0',0,8);fill(s,'0,0',0,0);
 const min=e.minimumOrderTroops(s,0,'-1,0','1,0');assert(min>=2&&min<=3);
 assert(e.validDest(s,0,'-1,0','1,0',min));assert(!e.validDest(s,0,'-1,0','1,0',min-1));assert(!e.validDest(s,0,'-1,0','2,0',8));
 assert(!e.validateOrders(s,0,[{from:'-1,0',to:'1,0',n:min-1}]));
 const cut=setup(['elf','human']);fill(cut,'0,0',0,8);fill(cut,'1,0',0,0);assert(!e.raceSupplied(cut,0,'0,0'));assert(!e.validDest(cut,0,'0,0','2,0',8))
}
// Allied path supplies a unit, but does not permit crossing allied territory
// as an ordinary move. Walls break the connection and tunnels restore it.
{
 const s=setup(['dwarf','human','elf'],2,{teams:[1,2,1]});fill(s,'-1,0',2,1);fill(s,'0,0',0,3);assert(e.raceSupplied(s,0,'0,0'));s.cells['-1,0'].owner=-1;assert(!e.raceSupplied(s,0,'0,0'));s.cells['-1,0'].owner=2;assert(e.raceSupplied(s,0,'0,0'));assert(!e.validDest(s,0,'-2,0','0,0',1));
 const t=JSON.parse(JSON.stringify(s));t.walls.push(e.edge('-2,0','-1,0'));assert(!e.raceSupplied(t,0,'0,0'));const u=JSON.parse(JSON.stringify(t));u.tunnels.push(['-2,0','0,0']);assert(e.raceSupplied(u,0,'0,0'))
}
// Goblins' cheaper empty captures and exact recruited guards.
{
 let s=setup(['goblin','elf']);fill(s,'-1,0',0,1);let x=e.resolve(s,{0:[{from:'-1,0',to:'0,0',n:1}]});assert.equal(x.state.cells['0,0'].owner,0);
 s=setup(['goblin','elf']);fill(s,'-1,0',0,5);fill(s,'0,0',-1,2);x=e.resolve(s,{0:[{from:'-1,0',to:'0,0',n:5}]});let ev=x.reports[0].battles[0];assert(ev.raceBonuses.raised>=1&&ev.raceBonuses.raised<=2);assert.equal(ev.troopsAfter,3+ev.raceBonuses.raised);assert.equal(ev.groups[0].passiveReduction,1)
}
// Orc boost reflects real group strength, not extra soldiers.
{
 let s=setup(['orc','elf']);fill(s,'-1,0',0,5);fill(s,'0,0',-1,2);let x=e.resolve(s,{0:[{from:'-1,0',to:'0,0',n:5}]});assert.equal(x.reports[0].battles[0].groups[0].boost,1);assert.equal(x.reports[0].battles[0].groups[0].left,4);assert.equal(x.state.cells['0,0'].troops,4)
}
// A supplied dwarf adds passive and active defence; an isolated dwarf does not.
{
 const s=setup(['dwarf','elf']);fill(s,'-1,0',0,2);assert.equal(e.tileDefense(s,s.cells['-1,0']),2);fill(s,'1,0',0,2);assert.equal(e.tileDefense(s,s.cells['1,0']),1);
 fill(s,'0,0',1,5);let x=e.resolve(s,{1:[{from:'0,0',to:'-1,0',n:5}]});let ev=x.reports[0].battles[0];assert.equal(ev.raceBonuses.defenderBoost,2);assert.equal(ev.raceBonuses.passiveDefenseBonus,1);assert.equal(ev.troopsAfter,0);assert.equal(ev.ownerAfter,0)
}
// Golem armour saves one actual casualty but cannot turn a lost capture into a win.
{
 let s=setup(['golem','elf']);fill(s,'-1,0',0,5);fill(s,'0,0',1,3);let x=e.resolve(s,{0:[{from:'-1,0',to:'0,0',n:5}]});assert.equal(x.reports[0].battles[0].groups[0].saved,1);assert.equal(x.state.cells['0,0'].troops,3);
 s=setup(['golem','elf']);fill(s,'-1,0',0,3);fill(s,'0,0',1,6);x=e.resolve(s,{0:[{from:'-1,0',to:'0,0',n:3}]});assert.equal(x.state.cells['0,0'].owner,1);assert.equal(x.state.cells['-1,0'].troops,1)
}
// Skeleton returns an actual fallen soldier to a still-existing base.
{
 const s=setup(['skeleton','elf']);fill(s,'-1,0',0,5);fill(s,'0,0',1,4);const x=e.resolve(s,{0:[{from:'-1,0',to:'0,0',n:5}]});assert.equal(x.reports[0].resurrected,1);assert.equal(x.state.cells['-2,0'].troops,7)
}
// Demon recruits at an enemy tile, not neutral.
{
 let s=setup(['demon','elf']);fill(s,'-1,0',0,5);fill(s,'0,0',1,2);let x=e.resolve(s,{0:[{from:'-1,0',to:'0,0',n:5}]});assert.equal(x.state.cells['0,0'].troops,5);assert.equal(x.reports[0].battles[0].raceBonuses.raised,2)
}
// Lizard/frost production at occupied supplied buildings; isolated buildings only normal.
{
 let s=setup(['lizard','frost']);fill(s,'-1,0',0,3,'village');fill(s,'1,0',0,3,'village');fill(s,'2,0',1,2,'fort');
 let x=e.resolve(s,{});assert(x.state.cells['-1,0'].troops>=5);assert.equal(x.state.cells['1,0'].troops,4);assert.equal(x.state.cells['2,0'].troops,3)
}
// Disconnected player cannot recruit or receive a perk, and game ends correctly.
{
 let s=setup(['human','goblin','dwarf']);fill(s,'-1,0',0,6);const x=e.disconnectPlayer(s,0);assert.equal(x.cells['-2,0'].base,null);assert.equal(x.cells['-1,0'].troops,0);assert(!e.raceSupplied(x,0,'-1,0'));assert(!x.finished);const y=e.disconnectPlayer(x,1);assert(y.finished&&y.winnerGroups.includes('P2'))
}
{
 const s=setup(['elf','human'],1,{goal:'bases'});assert.equal(e.raceLevel(s),0);
 const b=setup(['elf','human'],2,{goal:'bases'});fill(b,'-1,0',0,8);fill(b,'0,0',0,0);fill(b,'1,0',0,0);
 assert(!e.validDest(b,0,'-1,0','2,0',3));b.round=3;assert(e.validDest(b,0,'-1,0','2,0',3));
}
console.log('PASS',baselineGames,'classic/live baseline games and racial ability/supply/disconnect checks');
// Base-goal elves get extra reach every third round, never bypass obstacles.
{
 const s=e.generateMap(players(['elf','human']),{map:'open',size:4,goal:'bases',raceLevel:2});
 for(const c of Object.values(s.cells))Object.assign(c,{type:'plain',troops:0,owner:-1,base:null});s.patrols=[];s.walls=[];s.tunnels=[];
 Object.assign(s.cells['-2,0'],{type:'base',base:0,owner:0,troops:6});Object.assign(s.cells['3,0'],{type:'base',base:1,owner:1,troops:3});fill(s,'-1,0',0,1);fill(s,'0,0',0,1);
 for(const round of [1,2,4,5]){s.round=round;assert(e.validDest(s,0,'-2,0','0,-1',3));assert(!e.validDest(s,0,'-2,0','1,0',3))}
 s.round=3;assert(e.validDest(s,0,'-2,0','1,0',3));assert(!e.validDest(s,0,'-2,0','1,0',2));s.walls.push(e.edge('-1,0','0,0'));assert(!e.validDest(s,0,'-2,0','1,0',3));
}
console.log('PASS base elf periodic reach, minimum troops, and blocked route');
