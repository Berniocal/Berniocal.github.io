import {Lan} from './lan-v22.mjs';
import {frames,FrameReader} from './transport.mjs';
export const FIVE=/^\d{5}$/;
export const roomCode=()=>String(crypto.getRandomValues(new Uint32Array(1))[0]%100000).padStart(5,'0');
const nonce=()=>((crypto.getRandomValues(new Uint32Array(1))[0]&0xffffff)||1);
const PREFIX='bernio-secret-hitler-v1-',LABEL='bernio-secret-hitler-v1';
export class Network {
  constructor({receive,status,joined,left,handoff,PeerClass=globalThis.peerjs?.Peer??globalThis.Peer,clock=globalThis}={}){
    Object.assign(this,{receive,status,joined,left,handoff,PeerClass,clock});this.retiredPeers=new Set();this.links=new Map();this.alive=true;this.seq=0;this.recovering=false;
  }
  setup(role,code){if(!FIVE.test(code))throw new Error('Zadej pětimístný kód.');this.role=role;this.code=code}
  online(role,code,{resume=false}={}){
    this.setup(role,code);if(!this.PeerClass)throw new Error('Nenačetlo se párování. Zkus QR.');
    this.attempts=0;this.paired=false;this.recovering=resume;this.brokerReady=false;this.hostNonce=nonce();
    const c=crypto.getRandomValues(new Uint32Array(2));
    const id=role==='host'?PREFIX+code:PREFIX+'guest-'+c[0].toString(16)+'-'+c[1].toString(16);
    this.status?.('Připojuji ke službě párování…');
    const peer=this.peer=new this.PeerClass(id,{secure:true,config:{iceServers:[],iceTransportPolicy:'all',iceCandidatePoolSize:0},debug:0});
    this.brokerTimer=this.clock.setTimeout(()=>this.alive&&!this.brokerReady&&this.status?.('Párovací server neodpovídá. Zkus QR bez internetu.'),7500);
    peer.on('open',()=>{if(!this.alive||this.peer!==peer)return;this.clock.clearTimeout(this.brokerTimer);this.brokerReady=true;
      if(role==='host')this.status?.('Místnost je dostupná. Na dalším zařízení zadej kód.');
      else if(!this.paired&&!this.onlineLink)this.connectGuest();
    });
    peer.on('connection',conn=>{
      if(this.peer===peer&&this.alive&&conn.label===LABEL&&conn.metadata?.v===4&&conn.metadata?.handoff){if(!this.handoff?.(conn))conn.close();return}
      if(this.peer!==peer||role!=='host'||!this.alive||this.links.size>=(this.sealed?16:11)||conn.label!==LABEL||conn.metadata?.v!==4||(this.sealed&&!conn.metadata?.resume)){conn.close();return}
      this.wire(conn);
    });
    peer.on('error',e=>{
      if(this.peer!==peer)return;this.clock.clearTimeout(this.brokerTimer);if(!this.alive||role==='guest'&&this.paired)return;
      if(role==='guest'&&this.brokerReady&&['peer-unavailable','webrtc'].includes(e?.type)){this.retryGuest(e.type==='peer-unavailable'?'Taková místnost nebyla nalezena.':'Přímé Wi-Fi spojení se nepodařilo.');return}
      if(role==='host'&&this.promoted&&e?.type==='unavailable-id'&&this.promoteRetries<8){this.promoteRetries++;this.clock.clearTimeout(this.promoteTimer);this.promoteTimer=this.clock.setTimeout(()=>this.promoteBroker(this.code,true),1500);return}
      this.status?.(e?.type==='unavailable-id'?'Kód je obsazený. Založ novou hru.':'Párování se nezdařilo. Zkontroluj internet nebo použij QR.');
    });
    peer.on('disconnected',()=>{
      if(!this.alive||this.peer!==peer||this.brokerSuspended)return;
      this.brokerReady=false;this.status?.('Párovací server se odpojil. Zkouším obnovit připojení…');
      this.clock.clearTimeout(this.reconnectTimer);this.reconnectTimer=this.clock.setTimeout(()=>{
        if(this.alive&&!this.brokerSuspended&&this.peer===peer&&this.peer?.disconnected&&!this.peer.destroyed)try{this.peer.reconnect()}catch{this.status?.('Párovací server není dostupný. Zkus QR.')}
      },1200);
    });
  }
  connectGuest(){
    if(!this.alive||this.paired||this.onlineLink||!this.brokerReady)return;
    this.clock.clearTimeout(this.retryTimer);this.retryTimer=undefined;
    this.attempts++;this.status?.(this.attempts>1?'Zkouším přímé spojení znovu…':'Připojuji se…');
    try{const c=this.peer.connect(PREFIX+this.code,{reliable:true,serialization:'json',label:LABEL,metadata:{v:4,...(this.recovering?{resume:true}:{})}});if(!c)throw Error('direct');this.wire(c)}catch{this.retryGuest('Přímé Wi-Fi spojení se nepodařilo.')}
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
    const link={online:true,reader:new FrameReader(),send:m=>{if(c.open){c.send(m);return true}return false},stop:()=>{this.clock.clearTimeout(timer);c.close()}};
    this.links.set(id,link);if(isGuest)this.onlineLink=id;
    const ready=()=>{
      if(!this.alive||link.open||!this.links.has(id))return;
      this.clock.clearTimeout(timer);link.open=true;
      if(isGuest){this.paired=true;this.recovering=false;this.clock.clearTimeout(this.retryTimer);this.retryTimer=undefined}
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
  incoming(id,p){if(!this.alive)return;const link=this.links.get(id);if(!link)return;p=link.reader.receive(p);if(!p||typeof p!=='object'||!['hello','race','lobby','state','draft','ready','round','leave','error','stateAck','syncReady','liveCommand','liveUpdate','presence','playerLeft','resume','resumeState','resumeDenied','hostTransfer'].includes(p.type))return;let size;try{size=JSON.stringify(p).length}catch{return}if(size<=240000)this.receive?.(id,p)}
  drop(id){const l=this.links.get(id);if(l){this.links.delete(id);if(this.onlineLink===id){this.onlineLink=null;this.paired=false}if(this.alive&&l.open)this.left?.(id)}}
  send(id,p){try{const link=this.links.get(id);if(!link?.open)return false;for(const f of frames(p))if(!link.send(f))return false;return true}catch{return false}}
  disconnect(id){const l=this.links.get(id);if(!l)return;this.drop(id);try{l.stop()}catch{}}
  seal(){this.sealed=true;}
  // Keep signaling available for a returning authenticated seat. The direct
  // channel still works without internet. No new seat can join a sealed match.
  closeSignaling(){}
  handoffBrokerId(){return this.brokerReady&&!this.peer?.disconnected&&!this.peer?.destroyed?this.peer?.id||null:null}
  connectHandoff(peerId,metadata){
    if(!this.handoffBrokerId())throw Error('Signalizace není dostupná.');
    return this.peer.connect(peerId,{reliable:true,serialization:'json',label:LABEL,metadata:{v:4,handoff:metadata}});
  }
  adoptHandoffPeer(conn){
    if(!this.alive||!conn.open)throw Error('Spojení není připravené.');
    const id='h'+(++this.seq),link={reader:new FrameReader(),open:true,online:true,send:m=>{if(conn.open){conn.send(m);return true}return false},stop:()=>conn.close()};
    this.links.set(id,link);conn.on('data',p=>this.incoming(id,p));conn.on('close',()=>this.drop(id));conn.on('error',()=>{this.drop(id);try{conn.close()}catch{}});return id;
  }
  adoptLan(lan){
    if(!this.alive||lan.dc?.readyState!=='open')throw Error('Přímé spojení není připravené.');
    const id='h'+(++this.seq),link={reader:new FrameReader(),open:true,send:p=>lan.send(p),stop:()=>lan.stop()};
    this.links.set(id,link);
    lan.packet=p=>this.incoming(id,p);
    lan.state=status=>{if(status==='closed'||status==='failed'){this.drop(id);try{lan.stop()}catch{}}};
    return id;
  }
  releaseBroker(){this.brokerSuspended=true;this.clock.clearTimeout(this.reconnectTimer);try{this.peer?.disconnect()}catch{}}
  reclaimBroker(){this.brokerSuspended=false;if(this.peer?.disconnected&&!this.peer.destroyed)try{this.peer.reconnect()}catch{}}
  promoteBroker(code,retry=false){
    if(!this.alive||retry&&this.brokerReady)return;
    const previous=this.peer;this.peer=null;this.clock.clearTimeout(this.reconnectTimer);this.clock.clearTimeout(this.brokerTimer);this.clock.clearTimeout(this.retryTimer);this.clock.clearTimeout(this.promoteTimer);
    this.retryTimer=undefined;this.brokerSuspended=false;this.promoted=true;if(!retry)this.promoteRetries=0;
    try{if(previous){if(retry)previous.destroy();else{previous.disconnect();this.retiredPeers.add(previous)}}}catch{}
    this.role='host';this.code=code;this.sealed=true;this.onlineLink=null;
    try{this.online('host',code,{resume:true})}catch{}
  }

  recoverGuest(){
    if(!this.alive||this.role!=='guest'||this.onlineLink||!this.code||!this.peer||this.peer.destroyed)return false;
    this.recovering=true;this.paired=false;
    if(this.retryTimer!==undefined)return true;
    if(this.peer.disconnected){try{this.peer.reconnect()}catch{}return true}
    if(this.brokerReady){this.attempts=0;this.connectGuest()}return true;
  }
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
  stop(){this.alive=false;this.clock.clearTimeout(this.retryTimer);this.clock.clearTimeout(this.reconnectTimer);this.clock.clearTimeout(this.brokerTimer);this.clock.clearTimeout(this.promoteTimer);for(const l of this.links.values())try{l.stop()}catch{}this.links.clear();try{this.peer?.destroy()}catch{}for(const peer of this.retiredPeers)try{peer.destroy()}catch{}this.retiredPeers.clear()}
}
