import {strict as assert} from 'node:assert';
import {EventEmitter} from 'node:events';
import {CodePair} from './code-pair.mjs';

const delay=()=>new Promise(r=>setImmediate(r));
async function until(test){for(let n=0;n<40&&!test();n++)await new Promise(r=>setTimeout(r,5));assert.ok(test());}
const hostRegistry=new Map();
class Connection extends EventEmitter{
  constructor(){super();this.open=false;}
  close(){
    if(!this.open)return;
    this.open=false;this.other.open=false;
    queueMicrotask(()=>{this.emit('close');this.other.emit('close');});
  }
  send(data){
    assert.ok(this.open);queueMicrotask(()=>{if(this.other.open)this.other.emit('data',JSON.parse(JSON.stringify(data)));});
  }
}
class Peer extends EventEmitter{
  constructor(id,options){
    super();this.id=id;this.options=options;
    const duplicate=hostRegistry.has(id);
    if(!duplicate)hostRegistry.set(id,this);
    queueMicrotask(()=>duplicate?this.emit('error',{type:'unavailable-id'}):this.emit('open'));
  }
  connect(id,opts){
    assert.equal(opts.reliable,true);assert.equal(opts.serialization,'json');
    const remote=hostRegistry.get(id),conn=Object.assign(new Connection(),opts),other=Object.assign(new Connection(),opts);
    conn.other=other;other.other=conn;
    if(!remote){queueMicrotask(()=>this.emit('error',{type:'peer-unavailable'}));return conn;}
    queueMicrotask(()=>{remote.emit('connection',other);conn.open=other.open=true;other.emit('open');conn.emit('open');});
    return conn;
  }
  disconnect(){
    this.disconnected=true;
    if(hostRegistry.get(this.id)===this)hostRegistry.delete(this.id);
    this.emit('disconnected');
  }
  destroy(){this.disconnect();}
}
const host=[],guest=[],ph=[],pg=[];
let a=new CodePair({PeerClass:Peer,state:(s,w)=>host.push(s+(w?':'+w:'')),packet:p=>ph.push(p)});
let b=new CodePair({PeerClass:Peer,state:(s,w)=>guest.push(s+(w?':'+w:'')),packet:p=>pg.push(p)});
a.start('host','05223');await delay();
const collision=[];const x=new CodePair({PeerClass:Peer,state:(s,e)=>collision.push([s,e])});
x.start('host','05223');await delay();assert.deepEqual(collision,[['code-error','taken']]);
const absent=[];const y=new CodePair({PeerClass:Peer,state:(s,e)=>absent.push([s,e])});
y.start('guest','05224');await delay();assert.deepEqual(absent,[['joining-code',undefined],['code-error','missing']]);
b.start('guest','05223');await until(()=>a.ready&&b.ready);
assert.deepEqual(host,['waiting-code','ready']);assert.deepEqual(guest,['joining-code','ready']);assert.equal(hostRegistry.size,0);
assert.deepEqual(a.peer.options.config.iceServers,[]);assert.deepEqual(b.peer.options.config.iceServers,[]);
assert(a.send({type:'hello',profile:{id:'host',name:'A'}}));assert(b.send({type:'move',seq:0,cell:112,id:'match'}));await until(()=>ph.length===1&&pg.length===1);assert.equal(ph[0].cell,112);assert.equal(pg[0].profile.name,'A');
b.conn.send({type:'move',h:0,g:123,cell:113});await delay();assert.equal(ph.length,1);b.stop();await delay();assert.equal(host.at(-1),'closed');a.stop();
const clock={setTimeout(fn,ms){assert.equal(ms,7500);this.fn=fn;return 0;},clearTimeout(){this.fn=null;}};
class Silent extends EventEmitter{destroy(){}}
const timeout=[];new CodePair({PeerClass:Silent,clock,state:(s,e)=>timeout.push([s,e])}).start('guest','05223');
clock.fn();assert.deepEqual(timeout,[['code-error','broker']]);
console.log('Pětimístný kód s úvodní nulou, kolize, nenalezený kód, výpadek služby, uzavření signálního serveru a dva místní tahy: OK.');
