// Czech digital adaptation of Secret Hitler; CC BY-NC-SA 4.0.
// https://www.secrethitler.com/ — Mike Boxleiter, Tommy Maranges, Max Temkin, Mac Schubert.
export const roles={L:'Liberál',F:'Fašista',H:'Hitler'};
export const powers={peek:'Nahlédnutí do balíčku',investigate:'Prověření příslušnosti',special:'Mimořádná volba prezidenta',execute:'Vyřazení hráče'};
export function distribution(n){if(!Number.isInteger(n)||n<5||n>10)throw Error('Je potřeba 5–10 hráčů.');const f=n<=6?1:n<=8?2:3;return {L:n-f-1,F:f,H:1}}
export function track(n){return n<=6?[null,null,'peek','execute','execute',null]:n<=8?[null,'investigate','special','execute','execute',null]:['investigate','investigate','special','execute','execute',null]}
const secureIndex=n=>{const a=new Uint32Array(1),limit=Math.floor(2**32/n)*n;do{crypto.getRandomValues(a)}while(a[0]>=limit);return a[0]%n};
const shuffle=(arr,rng)=>{for(let i=arr.length-1;i>0;i--){const j=rng(i+1);[arr[i],arr[j]]=[arr[j],arr[i]]}return arr};
export function createGame(players,rng=secureIndex){
 const d=distribution(players.length);
 if(new Set(players.map(p=>p.id)).size!==players.length)throw Error('Duplicitní hráči.');
 const cards=shuffle([...Array(d.L).fill('L'),...Array(d.F).fill('F'),'H'],rng);
 const s={players:players.map((p,i)=>({id:p.id,name:p.name,role:cards[i],alive:true})),deck:shuffle([...Array(6).fill('L'),...Array(11).fill('F')],rng),discard:[],L:0,F:0,tracker:0,round:1,phase:'roles',phaseId:1,ready:[],votes:{},lastVotes:null,president:rng(players.length),chancellor:null,lastP:null,lastC:null,specialReturn:null,investigated:[],hand:[],power:null,privateResult:null,vetoUsed:false,history:[],winner:null,reason:'',rng};
 return s;
}
const player=(s,id)=>s.players.find(p=>p.id===id);
const alive=s=>s.players.filter(p=>p.alive);
const active=(s,id)=>player(s,id)?.alive;
const add=(s,text)=>{s.history.push({round:s.round,text});if(s.history.length>120)s.history.shift()};
const phase=(s,p)=>{s.phase=p;s.phaseId++};
const pres=s=>s.players[s.president].id;
const nextIndex=(s,i)=>{for(let t=1;t<=s.players.length;t++){const k=(i+t)%s.players.length;if(s.players[k].alive)return k}throw Error('Nejsou hráči.')};
const name=(s,id)=>player(s,id)?.name||'–';
export function eligible(s){return alive(s).filter(p=>p.id!==pres(s)&&p.id!==s.lastC&&(alive(s).length<=5||p.id!==s.lastP)).map(p=>p.id)}
function refill(s){if(s.deck.length<3){s.deck=shuffle(s.deck.concat(s.discard),s.rng);s.discard=[]}}
function finish(s,w,why){s.winner=w;s.reason=why;s.hand=[];s.privateResult=null;phase(s,'end');add(s,why)}
function next(s,special=null){s.hand=[];s.power=null;s.privateResult=null;s.chancellor=null;s.votes={};s.vetoUsed=false;
 if(special!==null){s.specialReturn=s.specialReturn??s.president;s.president=s.players.findIndex(p=>p.id===special)}
 else {s.president=nextIndex(s,s.specialReturn??s.president);s.specialReturn=null}
 s.round++;phase(s,'nominate')
}
function enact(s,card,chaos=false){s[card]++;s.tracker=0;add(s,(chaos?'Automaticky přijat':'Přijat')+(card==='L'?' liberální':' fašistický')+' zákon.');
 if(s.L===5){finish(s,'L','Bylo přijato pět liberálních zákonů.');return}
 if(s.F===6){finish(s,'F','Bylo přijato šest fašistických zákonů.');return}
 refill(s);
 if(!chaos&&card==='F'&&track(s.players.length)[s.F-1]){s.power=track(s.players.length)[s.F-1];phase(s,'power')}
 else next(s)
}
function failure(s){s.tracker++;if(s.tracker===3){add(s,'Tři neúspěšné vlády: automatický zákon bez prezidentské pravomoci.');s.lastP=null;s.lastC=null;refill(s);enact(s,s.deck.shift(),true)}else next(s)}
const check=(condition,msg='Tento krok teď nelze provést.')=>{if(!condition)throw Error(msg)};
export function command(s,id,c){
 check(c&&c.phaseId===s.phaseId,'Tento krok už skončil.');check(active(s,id),'Vyřazený hráč nemůže hrát.');
 const p=pres(s),isP=id===p,isC=id===s.chancellor;
 switch(s.phase){
 case 'roles':
  check(c.action==='ready'&&!s.ready.includes(id));s.ready.push(id);if(s.ready.length===s.players.length){add(s,'Role byly tajně rozdány.');phase(s,'nominate')}break;
 case 'nominate':
  check(isP&&c.action==='nominate'&&eligible(s).includes(c.target));s.chancellor=c.target;s.votes={};add(s,name(s,p)+' navrhuje '+name(s,c.target)+' na kancléře.');phase(s,'vote');break;
 case 'vote':
  check(c.action==='vote'&&typeof c.yes==='boolean'&&!Object.hasOwn(s.votes,id));s.votes[id]=c.yes;
  if(Object.keys(s.votes).length===alive(s).length){
   const yes=Object.values(s.votes).filter(Boolean).length;
   const accepted=yes>alive(s).length/2;
   s.lastVotes={president:p,chancellor:s.chancellor,accepted,ballots:{...s.votes},yes,total:alive(s).length};
   add(s,'Hlasování: '+yes+'/'+alive(s).length+' ano. '+(accepted?'Vláda zvolena.':'Vláda odmítnuta.'));
   phase(s,'result');
  }break;
 case 'result':
  check(isP&&c.action==='continue');
  if(!s.lastVotes.accepted){failure(s);break}
  s.lastP=p;s.lastC=s.chancellor;
  if(s.F>=3&&player(s,s.chancellor).role==='H'){finish(s,'F','Hitler byl zvolen kancléřem po třetím fašistickém zákonu.');break}
  refill(s);s.hand=s.deck.splice(0,3);phase(s,'president');break;
 case 'president':
  check(isP&&c.action==='discard'&&Number.isInteger(c.index)&&c.index>=0&&c.index<3);s.discard.push(s.hand.splice(c.index,1)[0]);phase(s,'chancellor');break;
 case 'chancellor':
  check(isC);
  if(c.action==='veto'){check(s.F>=5&&!s.vetoUsed);s.vetoUsed=true;phase(s,'veto');break}
  check(c.action==='enact'&&Number.isInteger(c.index)&&c.index>=0&&c.index<2);
  {const card=s.hand.splice(c.index,1)[0];s.discard.push(...s.hand);s.hand=[];enact(s,card)}break;
 case 'veto':
  check(isP&&c.action==='vetoReply'&&typeof c.yes==='boolean');
  if(c.yes){s.discard.push(...s.hand);s.hand=[];refill(s);add(s,'Vláda schválila veto.');failure(s)}
  else{add(s,'Prezident veto odmítl.');phase(s,'chancellor')}break;
 case 'power':
  check(isP);
  if(s.power==='peek'){check(c.action==='peek');s.privateResult={cards:s.deck.slice(0,3)};phase(s,'private');break}
  check(c.action==='target'&&active(s,c.target)&&c.target!==id);
  if(s.power==='investigate'){check(!s.investigated.includes(c.target));s.investigated.push(c.target);s.privateResult={target:c.target,party:player(s,c.target).role==='L'?'L':'F'};add(s,name(s,p)+' prověřil hráče '+name(s,c.target)+'.');phase(s,'private')}
  else if(s.power==='special'){add(s,'Mimořádná volba: '+name(s,c.target)+'.');next(s,c.target)}
  else if(s.power==='execute'){player(s,c.target).alive=false;add(s,name(s,c.target)+' byl vyřazen ze hry.');if(player(s,c.target).role==='H')finish(s,'L','Hitler byl vyřazen.');else next(s)}
  else throw Error('Neznámá pravomoc.');break;
 case 'private':check(isP&&c.action==='continue');next(s);break;
 default:throw Error('Hra skončila.')
 }
 return s
}
// Only pass this projection to a participant, never the authoritative state.
// The host's own browser necessarily remains trusted to hold the shuffled game.
export function view(s,id){
 const me=player(s,id);check(me,'Neznámý hráč.');
 const p=pres(s),isP=id===p,isC=id===s.chancellor;
 const known=me.role==='F'||(me.role==='H'&&s.players.length<=6)?s.players.filter(x=>x.id!==id&&x.role!=='L').map(x=>({id:x.id,role:x.role})): [];
 const out={players:s.players.map(({id,name,alive})=>({id,name,alive})),me:id,role:me.role,known,phase:s.phase,phaseId:s.phaseId,L:s.L,F:s.F,tracker:s.tracker,round:s.round,president:p,chancellor:s.chancellor,lastP:s.lastP,lastC:s.lastC,deckCount:s.deck.length,discardCount:s.discard.length,readyCount:s.ready.length,ready:s.ready.includes(id),voted:Object.hasOwn(s.votes,id),voteCount:Object.keys(s.votes).length,lastVotes:s.lastVotes,power:s.power,eligible:s.phase==='nominate'?eligible(s):[],targets:s.phase==='power'?alive(s).filter(x=>x.id!==p&&(s.power!=='investigate'||!s.investigated.includes(x.id))).map(x=>x.id):[],canVeto:s.F>=5&&!s.vetoUsed,history:s.history.slice(-60),winner:s.winner,reason:s.reason};
 if(isP&&s.phase==='president'||isC&&s.phase==='chancellor')out.hand=s.hand.slice();
 if(isP&&s.phase==='private')out.privateResult=structuredClone(s.privateResult);
 if(s.phase==='end')out.finalRoles=s.players.map(x=>({id:x.id,role:x.role}));
 return out
}
