import assert from 'node:assert/strict';
import {Network} from './net-v22.mjs';
class Events {
  constructor(){this.handlers=new Map()}
  on(k,f){const a=this.handlers.get(k)||[];a.push(f);this.handlers.set(k,a)}
  emit(k,v){for(const f of this.handlers.get(k)||[])f(v)}
}
class Clock {
  constructor(){this.now=0;this.next=0;this.jobs=new Map()}
  setTimeout(f,ms){const id=++this.next;this.jobs.set(id,{f,t:this.now+ms});return id}
  clearTimeout(id){this.jobs.delete(id)}
  tick(ms){const end=this.now+ms;while(true){const sorted=[...this.jobs.entries()].sort((a,b)=>a[1].t-b[1].t);if(!sorted.length||sorted[0][1].t>end)break;const [id,j]=sorted[0];this.jobs.delete(id);this.now=j.t;j.f()}this.now=end}
}
const clock=new Clock(),peers=new Map(),initiallyDrop=new Set();
let dropped=0,attempts=0;
class Conn extends Events {
  constructor(opt){super();Object.assign(this,opt);this.open=false;this.closed=false}
  send(data){if(!this.open||this.closed)throw Error('not open');if(new TextEncoder().encode(JSON.stringify(data)).length>=16300)throw Error('Message too big for JSON channel');clock.setTimeout(()=>{if(!this.other?.closed)this.other?.emit('data',data)},10)}
  close(){if(this.closed)return;this.closed=true;this.open=false;this.emit('close');if(this.other&&!this.other.closed)this.other.close()}
}
class Peer extends Events {
  constructor(id,opt){super();this.id=id;this.opt=opt;this.disconnected=false;this.destroyed=false;this.connections=[];clock.setTimeout(()=>{peers.set(id,this);this.emit('open',id)},40)}
  connect(target,opt){attempts++;const c=new Conn(opt);this.connections.push(c);
    clock.setTimeout(()=>{const h=peers.get(target);if(!h){this.emit('error',{type:'peer-unavailable'});return}
      if(initiallyDrop.has(target)){initiallyDrop.delete(target);dropped++;return}
      const rc=new Conn(opt);c.other=rc;rc.other=c;h.connections.push(rc);h.emit('connection',rc);
      clock.setTimeout(()=>{if(rc.closed||c.closed)return;c.open=rc.open=true;c.emit('open');clock.setTimeout(()=>rc.emit('open'),30)},20);
    },20);return c}
  disconnect(){this.disconnected=true;peers.delete(this.id);this.emit('disconnected')}
  destroy(){this.destroyed=true;this.disconnect();for(const c of this.connections)c.close()}
}
const logs=[],hostRead=[],guestRead=[],hostJoins=[],guestJoins=[];
let host,guest;
host=new Network({PeerClass:Peer,clock,status:x=>logs.push(x),joined:id=>hostJoins.push(id),receive:(id,msg)=>{hostRead.push(msg);if(msg.type==='hello')host.send(id,{type:'lobby'})}});
guest=new Network({PeerClass:Peer,clock,status:x=>logs.push(x),joined:id=>{guestJoins.push(id);guest.send(id,{type:'hello',name:'Guest'})},receive:(id,msg)=>guestRead.push(msg)});
guest.online('guest','12345');clock.tick(200); // Guest enters before host's broker registration.
assert(logs.some(x=>x.includes('zkouším')||x.includes('Zkouším')));
host.online('host','12345');initiallyDrop.add('bernio-uzemi-v1-12345');clock.tick(14500);
assert.equal(attempts,3);assert.equal(dropped,1);assert.equal(hostJoins.length,1);assert.equal(guestJoins.length,1);
assert.deepEqual(hostRead,[{type:'hello',name:'Guest'}]);assert.deepEqual(guestRead,[{type:'lobby'}]);
assert.equal(guest.peer.disconnected,false);assert.equal(host.peer.disconnected,false);
assert.equal(guest.links.size,1);assert.equal(host.links.size,1);
assert.equal(host.peer.opt.config.iceServers.length,0);
const thirdRead=[];let third;
third=new Network({PeerClass:Peer,clock,joined:id=>third.send(id,{type:'hello',name:'Third'}),receive:(id,msg)=>thirdRead.push(msg)});
third.online('guest','12345');clock.tick(500);assert.deepEqual(thirdRead,[{type:'lobby'}]);assert.equal(hostJoins.length,2);
assert.equal(host.links.size,2);
host.seal();assert.equal(host.peer.disconnected,false);const large={type:'state',state:'žluťoučký kůň 🐎'.repeat(3500)};assert.equal(host.send(hostJoins[0],large),true);clock.tick(25);assert.deepEqual(guestRead.at(-1),large);host.closeSignaling();assert.equal(host.peer.disconnected,false);
// A sealed room only accepts a channel flagged as a rejoin; the app
// authenticates the seat token before sending any game data.
let restarted;
restarted=new Network({PeerClass:Peer,clock,joined:id=>restarted.send(id,{type:'resume',token:'test-token'}),receive:()=>{}});
restarted.online('guest','12345',{resume:true});clock.tick(500);assert.equal(hostRead.at(-1).type,'resume');assert.equal(hostRead.at(-1).token,'test-token');
restarted.stop();
guest.stop();third.stop();host.stop();clock.tick(100000);assert.equal(peers.size,0);
console.log('PASS guest before host registration, missing room auto-retry, first ICE timeout auto-retry, delayed host open, verified bidirectional handshake, second guest, live channel and signaling preserved, resume channel accepted, cleanup.');
