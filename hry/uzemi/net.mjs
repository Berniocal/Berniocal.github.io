import {Lan} from './lan.mjs';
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
    const id=role==='host'?PREFIX+code:PREFIX+'guest-'+crypto.randomUUID();
    this.peer=new this.PeerClass(id,{secure:true,config:{iceServers:[],iceTransportPolicy:'all',iceCandidatePoolSize:0},debug:0});
    this.brokerTimer=this.clock.setTimeout(()=>this.alive&&this.status?.('Párovací server neodpovídá. Zkus QR bez internetu.'),10000);
    this.peer.on('open',()=>{if(!this.alive)return;this.clock.clearTimeout(this.brokerTimer);if(role==='host')this.status?.('Místnost je dostupná.');else {this.status?.('Připojuji se…');this.wire(this.peer.connect(PREFIX+code,{reliable:true,serialization:'json',label:LABEL,metadata:{v:1}}))}});
    this.peer.on('connection',conn=>{if(role!=='host'||!this.alive||this.sealed||this.links.size>=11||conn.label!==LABEL||conn.metadata?.v!==1){conn.close();return}this.wire(conn)});
    this.peer.on('error',e=>{this.clock.clearTimeout(this.brokerTimer);if(!this.alive)return;this.status?.(e?.type==='unavailable-id'?'Kód je obsazený. Založ novou hru.':e?.type==='peer-unavailable'?'Taková místnost nebyla nalezena.':'Párování se nezdařilo. Zkus stejnou Wi-Fi nebo QR.')});
    this.peer.on('disconnected',()=>{if(this.alive&&!this.sealed&&this.role==='host')this.status?.('Párovací server odpojen. Již připojení hráči mohou pokračovat.')});
  }
  wire(c){
    const id='p'+(++this.seq),link={send:m=>{if(c.open){c.send(m);return true}return false},stop:()=>c.close()};
    this.links.set(id,link);
    const timer=this.clock.setTimeout(()=>{if(!c.open&&this.alive){this.status?.('Přímé Wi-Fi spojení se nepodařilo.');c.close()}},16000);
    c.on('open',()=>{this.clock.clearTimeout(timer);if(this.alive){link.open=true;this.joined?.(id)}});
    c.on('data',p=>this.incoming(id,p));c.on('error',()=>this.status?.('Chyba přímého spojení.'));
    c.on('close',()=>{this.clock.clearTimeout(timer);this.drop(id)});
  }
  incoming(id,p){if(!this.alive||!p||typeof p!=='object'||!['hello','lobby','state','draft','ready','round','leave','error'].includes(p.type))return;let size;try{size=JSON.stringify(p).length}catch{return}if(size<=230000)this.receive?.(id,p)}
  drop(id){const l=this.links.get(id);if(l){this.links.delete(id);if(this.alive&&l.open)this.left?.(id)}}
  send(id,p){try{return !!this.links.get(id)?.send(p)}catch{return false}}
  seal(){this.sealed=true;try{this.peer?.disconnect()}catch{}}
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
    this.links.set(id,{send:p=>lan.send(p),stop:()=>lan.stop()});this.pending={id,lan};
    try{const desc=role==='host'?await lan.host(this.code,nonce()):await lan.guest(token,nonce());if(role==='guest')this.code=lan.code;return desc}catch(e){lan.stop();this.links.delete(id);this.pending=null;throw e}
  }
  async finish(token){if(!this.pending)throw new Error('Nejdřív vytvoř pozvánku.');return this.pending.lan.finish(token)}
  stop(){this.alive=false;this.clock.clearTimeout(this.brokerTimer);for(const l of this.links.values())try{l.stop()}catch{}this.links.clear();try{this.peer?.destroy()}catch{}}
}
