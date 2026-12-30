import assert from 'node:assert/strict';
import {createGame,command,view,distribution,track,eligible} from './engine.mjs';
let tests=0;
const go=(s,id,action,extra={})=>command(s,id,{phaseId:s.phaseId,action,...extra});
const players=n=>Array.from({length:n},(_,i)=>({id:'s'+i,name:'Hráč '+i}));
const setup=n=>{const s=createGame(players(n),()=>0);for(const p of s.players)go(s,p.id,'ready');return s};
const president=s=>s.players[s.president].id;
const votes=(s,yes=true,target=eligible(s)[0])=>{go(s,president(s),'nominate',{target});for(const p of s.players.filter(p=>p.alive))go(s,p.id,'vote',{yes});assert.equal(s.phase,'result');go(s,president(s),'continue')};
for(let n=5;n<=10;n++){
 const s=createGame(players(n),()=>0),d=distribution(n);
 for(const r of ['L','F','H'])assert.equal(s.players.filter(p=>p.role===r).length,d[r]);
 for(const p of s.players){const v=view(s,p.id);assert.equal(v.role,p.role);assert.ok(v.players.every(x=>!('role'in x)));assert.equal(v.known.length,p.role==='F'?d.F:p.role==='H'&&n<=6?1:0);assert.ok(!('deck'in v)&&!('discard'in v)&&!('hand'in v)&&!('votes'in v));}
 tests++;
}
{
 const s=setup(6),p=president(s),c=eligible(s)[0];
 go(s,p,'nominate',{target:c});
 go(s,p,'vote',{yes:true});
 assert.throws(()=>go(s,p,'vote',{yes:false}));
 for(const x of s.players)assert.equal(view(s,x.id).lastVotes,null);
 for(const x of s.players.filter(x=>x.id!==p))go(s,x.id,'vote',{yes:true});
 assert.equal(s.lastVotes.yes,6);go(s,p,'continue');
 assert.equal(view(s,p).hand.length,3);assert.ok(!('hand'in view(s,c)));
 assert.throws(()=>go(s,c,'discard',{index:0}));go(s,p,'discard',{index:0});
 assert.equal(view(s,c).hand.length,2);assert.ok(!('hand'in view(s,p)));
 go(s,c,'enact',{index:0});assert.equal(s.L+s.F,1);assert.equal(s.tracker,0);tests++;
}
{
 const s=setup(8);s.lastP='s1';s.lastC='s2';s.deck=['F','L','L',...s.deck.slice(3)];
 votes(s,false);votes(s,false);assert.equal(s.tracker,2);votes(s,false);
 assert.equal(s.F,1);assert.equal(s.tracker,0);assert.equal(s.lastP,null);assert.equal(s.lastC,null);assert.equal(s.phase,'nominate');tests++;
}
{
 const s=setup(9);s.F=1;s.deck=['F','F','F',...s.deck.slice(3)];votes(s,true);
 go(s,president(s),'discard',{index:0});go(s,s.chancellor,'enact',{index:0});assert.equal(s.power,'investigate');
 const p=president(s),h=s.players.find(x=>x.role==='H'&&x.id!==p)||s.players.find(x=>x.role==='F'&&x.id!==p);
 go(s,p,'target',{target:h.id});assert.deepEqual(view(s,p).privateResult,{target:h.id,party:'F'});assert.ok(!('privateResult'in view(s,h.id)));go(s,p,'continue');tests++;
}
{
 const s=setup(7);s.phase='power';s.power='special';const before=s.president;const target=s.players[(before+3)%7].id;go(s,president(s),'target',{target});assert.equal(president(s),target);
 votes(s,false);assert.equal(s.president,(before+1)%7);tests++;
}
{
 const s=setup(5);s.phase='power';s.power='peek';const d=[...s.deck];go(s,president(s),'peek');assert.deepEqual(view(s,president(s)).privateResult.cards,d.slice(0,3));assert.deepEqual(s.deck,d);go(s,president(s),'continue');tests++;
}
{
 const s=setup(7);s.F=3;let h=s.players.find(x=>x.role==='H');if(h.id===president(s))s.president=(s.president+1)%7;
 votes(s,true,h.id);assert.equal(s.winner,'F');assert.equal(s.phase,'end');tests++;
}
{
 const s=setup(7);s.phase='power';s.power='execute';let h=s.players.find(x=>x.role==='H');if(h.id===president(s))s.president=(s.president+1)%7;
 let other=s.players.find(x=>x.id!==h.id&&x.id!==president(s));go(s,president(s),'target',{target:other.id});assert.equal(other.alive,false);assert.ok(!('finalRoles'in view(s,other.id)));assert.throws(()=>go(s,other.id,'nominate',{target:h.id}));s.phase='power';s.power='execute';if(h.id===president(s))s.president=(s.president+1)%7;go(s,president(s),'target',{target:h.id});assert.equal(s.winner,'L');tests++;
}
for(const accepted of [true,false]){
 const s=setup(6);s.F=5;const h=s.players.find(x=>x.role==='H').id;votes(s,true,eligible(s).find(x=>x!==h));go(s,president(s),'discard',{index:0});go(s,s.chancellor,'veto');go(s,president(s),'vetoReply',{yes:accepted});assert.equal(s.phase,accepted?'nominate':'chancellor');if(accepted)assert.equal(s.tracker,1);else assert.throws(()=>go(s,s.chancellor,'veto'));tests++;
}
for(let n=5;n<=10;n++)for(let seed=0;seed<100;seed++){
 let x=seed+1;const rng=n=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x%n};
 const s=createGame(players(n),rng);
 for(let turn=0;turn<1000&&s.phase!=='end';turn++){
  const p=president(s),c=s.chancellor;
  assert.equal(s.deck.length+s.discard.length+s.L+s.F+s.hand.length,17);
  if(s.phase==='roles'){for(const q of s.players.filter(q=>!s.ready.includes(q.id)))go(s,q.id,'ready')}
  else if(s.phase==='nominate'){const a=eligible(s);assert.ok(a.length);go(s,p,'nominate',{target:a[rng(a.length)]})}
  else if(s.phase==='vote'){for(const q of s.players.filter(q=>q.alive&&!Object.hasOwn(s.votes,q.id)))go(s,q.id,'vote',{yes:rng(5)!==0})}
  else if(s.phase==='result'||s.phase==='private')go(s,p,'continue')
  else if(s.phase==='president')go(s,p,'discard',{index:rng(3)})
  else if(s.phase==='chancellor'){if(s.F>=5&&!s.vetoUsed&&rng(3)===0)go(s,c,'veto');else go(s,c,'enact',{index:rng(2)})}
  else if(s.phase==='veto')go(s,p,'vetoReply',{yes:!rng(2)})
  else if(s.phase==='power'){if(s.power==='peek')go(s,p,'peek');else{const a=view(s,p).targets;assert.ok(a.length);go(s,p,'target',{target:a[rng(a.length)]})}}
  else throw Error(s.phase);
 }
 assert.equal(s.phase,'end');assert.ok(s.winner==='L'||s.winner==='F');tests++
}
console.log(tests+' checks and simulations passed');
