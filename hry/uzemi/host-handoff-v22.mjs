import {Lan} from './lan-v22.mjs';

// The current host is the authenticated signaling relay. No public broker is
// necessary: direct channels to the successor are prepared before the old
// authoritative connection is released. Only the successor sees the snapshot.
const nonce=()=>((crypto.getRandomValues(new Uint32Array(1))[0]&0xffffff)||1);
const validToken=t=>typeof t==='string'&&/^[0-9a-f-]{36}$/i.test(t);
const validBroker=id=>typeof id==='string'&&/^bernio-uzemi-v1-guest-[0-9a-f]+-[0-9a-f]+$/i.test(id);
const CHARS=24000,MAX_PARTS=128,TIMEOUT=35000;
export class HostHandoff {
 constructor(api,{LanClass=Lan,timeout=TIMEOUT}={}){
  this.api=api;this.LanClass=LanClass;this.timeout=timeout;this.current=null;
 }
 get active(){return !!this.current}
 post(id,kind,fields={}){const t=this.current;return !!t&&this.api.net().send(id,{type:'hostTransfer',token:t.token,kind,...fields})}
 time(t,ms=this.timeout){clearTimeout(t.timer);t.timer=setTimeout(()=>{
   if(this.current!==t)return;
   if(t.phase==='go'&&t.authority){this.detach(t);this.api.depart();return}
   if(t.phase==='released'){this.detach(t);this.api.releasedFailure();return}
   if(t.authority)this.fail('Předání řízení trvalo příliš dlouho. Hra zůstává otevřená.');
   else this.fail('Předání řízení nedokončeno.');
 },ms)}
 detach(t){if(this.current===t)this.current=null;clearTimeout(t.timer)}
 closePairs(t){for(const pair of t.pairs.values()){clearTimeout(pair.timer);if(pair.link)this.api.net()?.disconnect(pair.link);else if(pair.conn)pair.conn.close();else pair.lan.stop()}}
 // Called on normal app teardown, never during the completed departure.
 reset(){const t=this.current;if(!t)return;this.detach(t);this.closePairs(t)}
 begin({me,successor,members,code}){
  if(this.active||!members.has(successor))return false;
  const t={authority:true,token:crypto.randomUUID(),oldHost:me,successor,code,members:new Map(members),pairs:new Map(),phase:'prepare',prepared:new Set(),ready:new Set(),committed:new Set(),brokers:new Map(),keys:new Map([...members.keys()].filter(i=>i!==successor).map(i=>[i,crypto.randomUUID()])),planSent:false};
  this.current=t;this.api.freeze();this.time(t);
  const seats=[...members.keys()];
  for(const [seat,id] of members)if(!this.post(id,'prepare',{oldHost:me,successor,members:seats,code,keys:seat===successor?Object.fromEntries(t.keys):{[seat]:t.keys.get(seat)}})){this.fail('Některý hráč není dostupný.');return false}
  return true
 }
 fail(reason){
  const t=this.current;if(!t)return;
  if(t.authority){
   if(t.phase==='go'){this.detach(t);this.api.depart();return}
   for(const id of t.members.values())this.post(id,'abort',{reason});
  }else if(t.phase!=='released')this.post(t.oldLink,'failed',{reason:String(reason).slice(0,200)});
  else{this.detach(t);this.api.releasedFailure();return}
  this.detach(t);
  if(!t.authority&&t.switched)this.api.rollback(t.oldLink,t.oldOnlineLink);
  this.closePairs(t);
  this.api.thaw(reason,t.authority);
 }
 left(id){
  const t=this.current;if(!t)return false;
  if(t.authority&&[...t.members.values()].includes(id)){
   if(t.phase!=='go')this.fail('Hráč se během předání odpojil. Zkus předání znovu.');
   return t.phase==='go'
  }
  if(!t.authority&&id===t.oldLink){
   // After go/release the old channel is intentionally gone. If this races
   // before release, wait for the direct successor to confirm its authority.
   if(t.switched&&id!==this.api.context().remoteId)return true;
   this.fail('Původní spojení se přerušilo.');return false
  }
  if(!t.authority&&[...t.pairs.values()].some(p=>p.link===id)){
   if(t.phase==='released'){
    this.detach(t);return false
   }
   this.fail('Nové přímé spojení se přerušilo.');return true
  }
  return false
 }
 handle(id,p){
  if(p?.type!=='hostTransfer')return false;
  const ctx=this.api.context();
  if(p.kind==='prepare'&&!this.active){
   if(ctx.role!=='guest'||ctx.remoteId!==id||!ctx.state||ctx.state.finished||!validToken(p.token)||
    !Number.isInteger(p.successor)||!Number.isInteger(p.oldHost)||!Array.isArray(p.members)||
    p.members.length>11||new Set(p.members).size!==p.members.length||p.members.some(i=>!Number.isInteger(i)||!ctx.state.players[i]||i===p.oldHost)||
    !p.members.includes(ctx.me)||!p.members.includes(p.successor)||!/^\d{5}$/.test(p.code)||!p.keys||!Object.values(p.keys).every(validToken)||
    (ctx.me===p.successor?p.members.some(i=>i!==ctx.me&&!validToken(p.keys[i])):!validToken(p.keys[ctx.me])))return true;
   const t={authority:false,token:p.token,oldHost:p.oldHost,successor:p.successor,code:p.code,members:p.members,oldLink:id,oldOnlineLink:this.api.net().onlineLink,pairs:new Map(),phase:'prepare',parts:new Map(),snapshot:null,switched:false,keys:p.keys,brokers:{}};
   this.current=t;this.api.freeze();this.time(t);
   this.post(id,'prepared',{broker:this.api.net().handoffBrokerId()});
   return true
  }
  const t=this.current;if(!t||p.token!==t.token)return true;
  if(t.authority)this.fromGuest(t,id,p);
  else if(id===t.oldLink)this.fromOldHost(t,p);
  return true
 }
 fromGuest(t,id,p){
  const seat=[...t.members].find(([,link])=>link===id)?.[0];
  if(seat===undefined)return;
  if(p.kind==='failed'&&t.phase!=='go'){this.fail('Přímé spojení pro předání se nepodařilo. Zkus to znovu.');return}
  if(p.kind==='prepared'&&t.phase==='prepare'){
   t.prepared.add(seat);if(validBroker(p.broker))t.brokers.set(seat,p.broker);
   if(t.prepared.size===t.members.size&&!t.planSent){
    t.planSent=true;const brokers=Object.fromEntries(t.brokers);
    for(const [i,link] of t.members)if(i!==t.successor)this.post(link,'pairPlan',{brokers});
    this.post(t.members.get(t.successor),'pairPlan',{brokers});this.maybeSnapshot(t)
   }
   return
  }
  if(p.kind==='signal'&&t.phase==='prepare'&&typeof p.signal==='string'&&p.signal.length<=2100&&
    t.members.has(p.to)&&p.to!==seat&&(p.signalKind==='offer'&&seat===t.successor||p.signalKind==='answer'&&p.to===t.successor)){
    if(!this.post(t.members.get(p.to),'signal',{from:seat,signal:p.signal,signalKind:p.signalKind}))this.fail('Předání spojení se nezdařilo.');
    return
  }
  if(p.kind==='linkReady'&&t.phase==='prepare'&&t.members.has(p.peer)&&p.peer!==seat&&(seat===t.successor||p.peer===t.successor)){
    t.ready.add(seat+':'+p.peer);this.maybeSnapshot(t);return
  }
  if(p.kind==='snapshotAck'&&seat===t.successor&&t.phase==='snapshot'){
   t.phase='commit';
   for(const link of t.members.values())if(!this.post(link,'commit')){this.fail('Nové spojení nelze potvrdit.');break}
   return
  }
  if(p.kind==='commitAck'&&t.phase==='commit'){
   t.committed.add(seat);
   if(t.committed.size===t.members.size){
    const target=t.members.get(t.successor);
    // Keep old authority until every participant has switched its incoming
    // link. Releasing only the signaling socket leaves the old channels open.
    this.api.releaseBroker();
    if(!this.post(target,'go')){this.api.reclaimBroker();this.fail('Předání řízení se nezdařilo.');return}
    t.phase='go';this.time(t,8000);
    for(const [n,link] of t.members)if(n!==t.successor)this.post(link,'released');
   }
   return
  }
  if(p.kind==='goAck'&&seat===t.successor&&t.phase==='go'){
   this.detach(t);this.api.depart()
  }
 }
 maybeSnapshot(t){
  if(t.phase!=='prepare'||t.prepared.size!==t.members.size||!t.planSent)return;
  for(const seat of t.members.keys())if(seat!==t.successor&&(!t.ready.has(seat+':'+t.successor)||!t.ready.has(t.successor+':'+seat)))return;
  try{
   const json=JSON.stringify(this.api.snapshot(t.successor,[...t.members.keys()])),count=Math.ceil(json.length/CHARS);
   if(count<1||count>MAX_PARTS)throw Error('state too large');
   t.phase='snapshot';
   for(let index=0;index<count;index++)if(!this.post(t.members.get(t.successor),'snapshot',{index,count,data:json.slice(index*CHARS,(index+1)*CHARS)}))throw Error('snapshot send');
  }catch{this.fail('Předání rozehrané hry se nepodařilo. Hra je zachována.')}
 }
 // A room joined by code already has authenticated PeerJS signaling.
 // Use it for the direct channel when both brokers are available; QR-only
 // participants and unavailable brokers use the old host's SDP relay.
 peerPair(t,peer,conn){
  if(!conn)throw Error('Přímé spojení chybí.');
  const pair={conn,ready:false,link:null};t.pairs.set(peer,pair);
  const ready=()=>{if(this.current===t&&t.pairs.get(peer)===pair&&!pair.ready){clearTimeout(pair.timer);pair.ready=true;this.post(t.oldLink,'linkReady',{peer})}};
  const failed=()=>{
   if(this.current!==t||t.pairs.get(peer)!==pair)return;
   if(pair.ready){this.fail('Nové přímé spojení se přerušilo.');return}
   clearTimeout(pair.timer);t.pairs.delete(peer);try{conn.close()}catch{}
   if(this.api.context().me===t.successor)this.offer(t,peer);
  };
  conn.on('open',ready);conn.on('error',failed);conn.on('close',failed);
  pair.timer=setTimeout(failed,6000);if(conn.open)ready()
 }
 acceptPeer(conn){
  const t=this.current,meta=conn.metadata?.handoff,me=this.api.context().me;
  if(!t||t.authority||t.phase!=='prepare'||me===t.successor||meta?.token!==t.token||meta.from!==t.successor||meta.to!==me||meta.key!==t.keys[me]||t.pairs.has(t.successor))return false;
  const expected=t.brokers[t.successor],actual=conn.peer||conn.remote;
  if(expected&&expected!==actual)return false;
  try{this.peerPair(t,t.successor,conn);return true}catch{return false}
 }
 dial(t,peer){
  const id=t.brokers[peer],self=t.brokers[t.successor];
  if(validBroker(id)&&validBroker(self)&&this.api.net().handoffBrokerId()===self){
   try{this.peerPair(t,peer,this.api.net().connectHandoff(id,{token:t.token,key:t.keys[peer],from:t.successor,to:peer}));return}catch{}
  }
  this.offer(t,peer)
 }
 pair(t,peer){
  const lan=new this.LanClass({state:status=>{
   if(this.current!==t||t.pairs.get(peer)?.lan!==lan)return;
   if(status==='ready'){const pair=t.pairs.get(peer);if(pair&&!pair.ready){pair.ready=true;this.post(t.oldLink,'linkReady',{peer})}}
   if(['failed','slow','closed'].includes(status))this.fail('Nelze vytvořit nové přímé spojení.');
  },packet:()=>{}});
  const pair={lan,ready:false,link:null};t.pairs.set(peer,pair);return pair
 }
 async offer(t,peer){
  try{const pair=this.pair(t,peer),desc=await pair.lan.host(t.code,nonce());
   if(this.current===t&&!this.post(t.oldLink,'signal',{to:peer,signal:desc.text,signalKind:'offer'}))this.fail('Pozvánka nedoručena.');
  }catch{if(this.current===t)this.fail('Nové přímé připojení není dostupné.')}
 }
 async answer(t,peer,signal){
  try{
   const old=t.pairs.get(peer);if(old){if(old.lan||old.ready)return;clearTimeout(old.timer);t.pairs.delete(peer);old.conn.close()}
   const pair=this.pair(t,peer),desc=await pair.lan.guest(signal,nonce());
   if(this.current===t&&!this.post(t.oldLink,'signal',{to:peer,signal:desc.text,signalKind:'answer'}))this.fail('Odpověď nedoručena.');
  }catch{if(this.current===t)this.fail('Nové přímé připojení není dostupné.')}
 }
 fromOldHost(t,p){
  const me=this.api.context().me;
  if(p.kind==='abort'&&t.phase!=='released'){
   this.detach(t);if(t.switched)this.api.rollback(t.oldLink,t.oldOnlineLink);this.closePairs(t);this.api.thaw(p.reason||'Předání zrušeno.',false);return
  }
  if(p.kind==='pairPlan'&&t.phase==='prepare'&&!t.planReceived){
   t.planReceived=true;t.brokers=p.brokers||{};if(me===t.successor)for(const peer of t.members)if(peer!==me)this.dial(t,peer);return
  }
  if(p.kind==='signal'&&t.phase==='prepare'&&typeof p.signal==='string'&&p.signal.length<=2100){
   if(p.signalKind==='offer'&&me!==t.successor&&p.from===t.successor)this.answer(t,p.from,p.signal);
   if(p.signalKind==='answer'&&me===t.successor&&t.pairs.has(p.from)){
    t.pairs.get(p.from).lan.finish(p.signal).catch(()=>{if(this.current===t)this.fail('Nové přímé spojení se nezdařilo.')})
   }
   return
  }
  if(p.kind==='snapshot'&&me===t.successor&&t.phase==='prepare'){
   if(!Number.isInteger(p.index)||!Number.isInteger(p.count)||p.count<1||p.count>MAX_PARTS||p.index<0||p.index>=p.count||typeof p.data!=='string'||p.data.length>CHARS||
    (t.count!==undefined&&t.count!==p.count))return;
   t.count=p.count;t.parts.set(p.index,p.data);
   if(t.parts.size===t.count){
    try{
     const json=Array.from({length:t.count},(_,i)=>t.parts.get(i)).join('');t.snapshot=JSON.parse(json);t.parts.clear();
     if(!this.api.validateSnapshot(t.snapshot,t.oldHost,me))throw Error('snapshot');
     t.phase='snapshot';this.post(t.oldLink,'snapshotAck')
    }catch{this.fail('Nelze převzít uložený stav hry.')}
   }
   return
  }
  if(p.kind==='commit'&&(me===t.successor?t.phase==='snapshot':t.phase==='prepare')){
   try{
    if(t.pairs.size!==(me===t.successor?t.members.length-1:1)||[...t.pairs.values()].some(pair=>!pair.ready))throw Error('links');
    for(const pair of t.pairs.values())pair.link=pair.conn?this.api.net().adoptHandoffPeer(pair.conn):this.api.net().adoptLan(pair.lan);
    if(me!==t.successor){this.api.switchGuest(t.pairs.get(t.successor).link,t.code);t.switched=true}
    t.phase='commit';this.post(t.oldLink,'commitAck')
   }catch{this.fail('Přímé spojení nešlo převzít.')}
   return
  }
  if(p.kind==='released'&&me!==t.successor&&t.phase==='commit'){
   t.phase='released';this.time(t,12000);return
  }
  if(p.kind==='go'&&me===t.successor&&t.phase==='commit'){
   // Every guest has already switched to direct channels. Drop the transfer
   // state before promoting to avoid interpreting normal packets as staging.
   this.detach(t);
   this.api.promote(t.snapshot,new Map([...t.pairs].map(([seat,pair])=>[seat,pair.link])),t.oldLink,t.code);
   this.api.net().send(t.oldLink,{type:'hostTransfer',token:t.token,kind:'goAck'});
   this.api.afterPromote(t.oldLink);
  }
 }
 // The new authority sends its ordinary private resumeState over the new
 // channel. It may arrive just before the old host's released notice.
 completedGuest(id,p){
  const t=this.current;
  if(!t||t.authority||!t.switched||!['commit','released'].includes(t.phase)||id!==t.pairs.get(t.successor)?.link||p?.type!=='resumeState')return false;
  this.detach(t);this.api.resumeAfterTransfer();return true
 }
}
