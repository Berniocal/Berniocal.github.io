import {Lan} from './lan.mjs';
import {frames,FrameReader} from './transport.mjs';
export const FIVE=/^\d{5}$/;
export const roomCode=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%100000).padStart(5,'0');
const nonce=()=>((crypto.getRandomValues(new Uint32Array(1))[0]&0xffffff)||1);
const PREFIX='bernio-uzemi-v1-',LABEL='bernio-uzemi-v1';
export class Network {
  constructor({receive,status,joined,left,PeerClass=globalThis.peerjs?.Peer??globalThis.Peer,clock=globalThis}={}){
    Object.assign(this,{receive,status,joined,left,PeerClass,clock});this.links=new Map();this.alive=true;this.seq=0;
  }
  setup(role,code){if(!FIVE.test(code))throw new Error('Zadej pětimístný kód.');this.role=role;this.code=code}
  online(role,code){
    this.setup(role,code);if(!this.PeerClass)throw new Error('Nenačetlo se párování. Zkus QR.');
    this.attempts=0;this.paired=false;this.brokerReady=false;this.hostNonce=nonce();
    const c=crypto.getRandomValues(new Uint32Array(2));
    const id=role==='host'?PREFIX+code:PREFIX+'guest-'+c[0].toString(16)+'-'+c[1].toString(16);
    this.status?.('Připojuji ke službě párování…');
    this.peer=new this.PeerClass(id,{secure:true,config:{iceServers:[],iceTransportPolicy:'all',iceCandidatePoolSize:0},debug:0});
    this.brokerTimer=this.clock.setTimeout(()=>this.alive&&!this.brokerReady&&this.status?.('Párovací server neodpovídá. Zkus QR bez internetu.'),7500);
    this.peer.on('open',()=>{if(!this.alive)return;this.clock.clearTimeout(this.brokerTimer);this.brokerReady=true;
      if(role==='host')this.status?.('Místnost je dostupná. Na dalším zařízení zadej kód.');
      else if(!this.paired&&!this.onlineLink)this.connectGuest();
    });
    this.peer.on('connection',conn=>{
      if(role!=='host'||!this.alive||this.sealed||this.links.size>=11||conn.label!==LABEL||conn.metadata?.v!==4){conn.close();return}
      this.wire(conn);
    });
    this.peer.on('error',e=>{
      this.clock.clearTimeout(this.brokerTimer);if(!this.alive||this.sealed||role==='guest'&&this.paired)return;
      if(role==='guest'&&this.brokerReady&&['peer-unavailable','webrtc'].includes(e?.type)){this.retryGuest(e.type==='peer-unavailable'?'Taková místnost nebyla nalezena.':'Přímé Wi-Fi spojení se nepodařilo.');return}
      this.status?.(e?.type==='unavailable-id'?'Kód je obsazený. Založ novou hru.':'Párování se nezdařilo. Zkontroluj internet nebo použij QR.');
    });
    this.peer.on('disconnected',()=>{
      if(!this.alive||this.sealed||role==='guest'&&this.paired)return;
      this.brokerReady=false;this.status?.('Párovací server se odpojil. Zkouším obnovit připojení…');
      this.clock.clearTimeout(this.reconnectTimer);this.reconnectTimer=this.clock.setTimeout(()=>{
        if(this.alive&&!this.sealed&&!this.paired&&this.peer?.disconnected&&!this.peer.destroyed)try{this.peer.reconnect()}catch{this.status?.('Párovací server není dostupný. Zkus QR.')}
      },1200);
    });
  }
  connectGuest(){
    if(!this.alive||this.paired||this.onlineLink||!this.brokerReady)return;
    this.clock.clearTimeout(this.retryTimer);this.retryTimer=undefined;
    this.attempts++;this.status?.(this.attempts>1?'Zkouším přímé spojení znovu…':'Připojuji se…');
    try{const c=this.peer.connect(PREFIX+this.code,{reliable:true,serialization:'json',label:LABEL,metadata:{v:4}});if(!c)throw Error('direct');this.wire(c)}catch{this.retryGuest('Přímé Wi-Fi spojení se nepodařilo.')}
  }
  retryGuest(reason){
    if(!this.alive||this.paired||this.role!=='guest')return;
    if(this.onlineLink){const link=this.links.get(this.onlineLink);this.links.delete(this.onlineLink);this.onlineLink=null;link?.stop()}
    if(this.retryTimer!==undefined)return;
    if(this.attempts>=3){this.status?.(reason+' Ověř stejnou Wi-Fi a aktuální verzi na obou zařízeních nebo zkus QR.');return}
    this.status?.('Připojení se zatím nezdařilo. Zkouším znovu…');
    this.retryTimer=this.clock.setTimeout(()=>{this.retryTimer=undefined;this.connectGuest()},400);
  }
  wire(c){
    const id='p'+(++this.seq),isGuest=this.role==='guest',modern=c.metadata?.v===4;
    let timer,guestNonce=isGuest?nonce():0,hostNonce=isGuest?0:this.hostNonce,started=false;
    const validNonce=n=>Number.isInteger(n)&&n>0&&n<=0xffffff;
    const link={reader:new FrameReader(),send:m=>{if(c.open){c.send(m);return true}return false},stop:()=>{this.clock.clearTimeout(timer);c.close()}};
    this.links.set(id,link);if(isGuest)this.onlineLink=id;
    const ready=()=>{
      if(!this.alive||link.open||!this.links.has(id))return;
      this.clock.clearTimeout(timer);link.open=true;
      if(isGuest){this.paired=true;this.clock.clearTimeout(this.retryTimer);try{this.peer.disconnect()}catch{}}
      this.joined?.(id);
    };
    const fail=()=>{
      if(!this.links.has(id))return;
      if(link.open){this.drop(id);try{c.close()}catch{}return}
      this.clock.clearTimeout(timer);this.links.delete(id);if(isGuest)this.onlineLink=null;try{c.close()}catch{}
      if(isGuest)this.retryGuest('Přímé Wi-Fi spojení se nepodařilo.');
    };
    timer=this.clock.setTimeout(()=>{if(!link.open&&this.alive)fail()},8000);
    const begin=()=>{
      if(!this.alive||started||!this.links.has(id))return;
      started=true;
      if(!modern){ready();return}
      if(isGuest){try{link.send({pair:4,g:guestNonce})}catch{fail()}}
    };
    c.on('open',begin);
    c.on('data',p=>{
      if(!this.alive||!this.links.has(id)||!p||typeof p!=='object')return;
      if(link.open){this.incoming(id,p);return}
      if(!modern){ready();this.incoming(id,p);return}
      if(p.pair!==4)return;
      try{
        if(isGuest&&validNonce(p.h)&&p.g===guestNonce&&p.ack===undefined){
          hostNonce=p.h;if(link.send({pair:4,h:hostNonce,g:guestNonce,ack:true}))ready();
        }else if(!isGuest){
          if(!guestNonce&&validNonce(p.g)&&p.h===undefined&&p.ack===undefined){guestNonce=p.g;link.send({pair:4,h:hostNonce,g:guestNonce})}
          else if(p.ack===true&&p.h===hostNonce&&p.g===guestNonce&&validNonce(guestNonce))ready();
        }
      }catch{fail()}
    });
    c.on('error',fail);c.on('close',()=>{this.clock.clearTimeout(timer);fail()});
    // If the event fired before handlers were attached, the channel is already open.
    if(c.open)begin();
  }
  incoming(id,p){if(!this.alive)return;const link=this.links.get(id);if(!link)return;p=link.reader.receive(p);if(!p||typeof p!=='object'||!['hello','race','lobby','state','draft','ready','round','leave','error','stateAck','syncReady','liveCommand','liveUpdate','presence','playerLeft'].includes(p.type))return;let size;try{size=JSON.stringify(p).length}catch{return}if(size<=240000)this.receive?.(id,p)}
  drop(id){const l=this.links.get(id);if(l){this.links.delete(id);if(this.alive&&l.open)this.left?.(id)}}
  send(id,p){try{const link=this.links.get(id);if(!link?.open)return false;for(const f of frames(p))if(!link.send(f))return false;return true}catch{return false}}
  disconnect(id){const l=this.links.get(id);if(!l)return;this.drop(id);try{l.stop()}catch{}}
  seal(){this.sealed=true;}
  closeSignaling(){try{this.peer?.disconnect()}catch{}}
  async offer(code){if(this.role&&this.role!=='host')throw new Error('Pouze zakladatel nabízí spojení.');this.setup('host',code);if(this.sealed||this.links.size>=11)throw new Error('Místnost je plná.');return this.qrStart('host')}
  async answer(token){this.role='guest';return this.qrStart('guest',token)}
  async qrStart(role,token){
    if(this.pending){this.pending.lan.stop();this.links.delete(this.pending.id);this.pending=null}
    const id='q'+(++this.seq),lan=new Lan({state:status=>{
      if(!this.alive)return;
      if(status==='ready'){const l=this.links.get(id);if(l){l.open=true;this.pending=null;this.joined?.(id)}}
      if(status==='closed')this.drop(id);
      if(['slow','failed'].includes(status))this.status?.('QR spojení se nepodařilo, ověř stejnou Wi-Fi.');
    },packet:p=>this.incoming(id,p)});
    this.links.set(id,{reader:new FrameReader(),send:p=>lan.send(p),stop:()=>lan.stop()});this.pending={id,lan};
    try{const desc=role==='host'?await lan.host(this.code,nonce()):await lan.guest(token,nonce());if(role==='guest')this.code=lan.code;return desc}catch(e){lan.stop();this.links.delete(id);this.pending=null;throw e}
  }
  async finish(token){if(!this.pending)throw new Error('Nejdřív vytvoř pozvánku.');return this.pending.lan.finish(token)}
  stop(){this.alive=false;this.clock.clearTimeout(this.retryTimer);this.clock.clearTimeout(this.reconnectTimer);this.clock.clearTimeout(this.brokerTimer);for(const l of this.links.values())try{l.stop()}catch{}this.links.clear();try{this.peer?.destroy()}catch{}}
}
