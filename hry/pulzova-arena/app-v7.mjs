import {Network,roomCode,FIVE} from './net-v22.mjs';import {QRCamera,drawCode} from './qr.mjs';import {STEP,HEROES,MAPS,WIDTH,HEIGHT,createMatch,config,tick,snapshot,setInput,setAssisted,neutral,grassAt} from './engine-v4.mjs';import {Renderer} from './render-v6.mjs';import {portrait,mapPreview} from './art-v6.mjs';
const $=id=>document.getElementById(id),root=$('root'),field=$('field'),hud=$('hud'),renderer=new Renderer(field);const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function load(k,f){try{return localStorage.getItem('pulse-arena-'+k)||f}catch{return f}}function save(k,v){try{localStorage.setItem('pulse-arena-'+k,v)}catch{}}function session(k,v){try{if(v===undefined)return sessionStorage.getItem('pulse-arena-'+k)||'';sessionStorage.setItem('pulse-arena-'+k,v)}catch{return ''}}const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-');
let nick=load('name',''),hero=load('hero','iskra'),cfg;try{cfg=config(JSON.parse(load('cfg','{}')))}catch{cfg=config()};if(!Object.hasOwn(HEROES,hero))hero='iskra';
let mode='home',roster=[],net=null,code='',me='',hostLink=null,token='',game=null,screen=null,matchId='',status='',error='',lastServer=0,lastSent=0,sendSeq=0,paused=false,joinValue='',qrStep='',qrDesc=null,camera=null,phase='home',qrGuestPending=false;
const btn=(a,t,cl='',attrs='')=>`<button data-act="${a}" class="${cl}" ${attrs}>${t}</button>`;
const opts=(a,v)=>Object.entries(a).map(([k,t])=>`<option value="${k}" ${String(k)===String(v)?'selected':''}>${esc(t)}</option>`).join('');
const heroIcons={iskra:'⚡',kovak:'⬢',spektrum:'✦'},attackNames={laser:'Laser',rocket:'Raketa',blade:'Čepel'};
function heroes(selected){return `<div class="heroes">${Object.entries(HEROES).map(([k,h])=>btn('hero',`<img class="hero-portrait" src="${portrait(k)}" alt=""><b>${h.name}</b><small>${h.hp} HP · ${attackNames[h.attack]}<br>✦ ${h.ability}</small>`,`hero-pick ${selected===k?'active':''}`,`data-hero="${k}" aria-pressed="${selected===k}"`)).join('')}</div><small>${esc(HEROES[selected]?.desc||'')}</small>`}
function settings(){return `<div class="map-preview"><img src="${mapPreview(cfg.map)}" alt=""><div><span>ARÉNA</span><strong>${esc(MAPS[cfg.map].name)}</strong></div></div><div class="grid"><div><label for="map">Mapa</label><select id="map">${opts(Object.fromEntries(Object.entries(MAPS).map(([k,v])=>[k,v.name])),cfg.map)}</select></div><div><label for="mode">Režim</label><select id="mode">${opts({duel:'Pulzový souboj',zone:'Energetická zóna'},cfg.mode)}</select></div><div><label for="difficulty">Obtížnost botů</label><select id="difficulty">${opts({easy:'Lehká',normal:'Střední',hard:'Těžká'},cfg.difficulty)}</select></div><div><label for="size">Velikost týmů</label><select id="size">${opts({2:'2 na 2',3:'3 na 3',4:'4 na 4'},cfg.size)}</select></div><div><label for="duration">Čas zápasu</label><select id="duration">${opts({60:'1 minuta',120:'2 minuty',180:'3 minuty'},cfg.duration)}</select></div></div>`}
function homeUI(){return `<div class="cover cover-home"><div class="eyebrow"><span class="live-dot"></span> BERNIO GAMES · ARCADE</div><div class="wordmark"><img src="icon.svg" width="64" height="64" alt=""><h1>Pulzová<br>aréna</h1></div><p class="muted">Rychlé týmové souboje · až 8 robotů</p><div class="cover-tags"><span>3 ROBOTI</span><span>3 MAPY</span><span>2 REŽIMY</span></div></div><div class="card stack setup-card"><div class="section-title"><span>01</span><h2>Vstup do arény</h2></div><div><label for="nick">Tvoje jméno</label><input id="nick" maxlength="24" autocomplete="nickname" placeholder="Hráč" value="${esc(nick)}"></div><div><label>Vyber robota</label>${heroes(hero)}</div>${settings()}${btn('local','Hrát proti počítači','primary')}</div><div class="card stack wifi-card"><div class="section-title"><span>02</span><h2>Společná Wi-Fi</h2></div>${btn('host','Založit hru') }<div><label for="joinCode">Pětimístný kód</label><input id="joinCode" inputmode="numeric" maxlength="5" pattern="[0-9]{5}" autocomplete="off" placeholder="00000" value="${esc(joinValue)}"></div><div class="row">${btn('join','Připojit se')}${btn('scanjoin','Naskenovat QR','subtle')}</div></div>${error?`<p class="warning">${esc(error)}</p>`:''}<div class="row">${btn('help','Pravidla','subtle')}<a href="/">Zpět na Bernio</a></div>`}
const pub=()=>roster.map(({id,name,hero,team,connected})=>({id,name,hero,team,connected}));const own=()=>roster.find(p=>p.id===me);function teamCount(t){return roster.filter(p=>p.team===t).length}
function lobbyUI(){const hosting=mode==='host',mine=own();return `<div class="back">${btn('exit','‹ Zpět','subtle')}<strong>Společná aréna</strong>${btn('help','?','subtle')}</div><div class="card"><p class="muted" style="text-align:center">Kód místnosti</p><div class="code">${esc(code||'…')}</div><p class="network" style="text-align:center">${esc(status)}</p>${hosting?btn('offer','Přidat hráče přes QR','subtle'):(!hostLink?btn('retry','Zkusit znovu'):'')}</div><div class="card"><h2>Týmy · ${cfg.size} na ${cfg.size}</h2><div class="teams">${[0,1].map(t=>`<div class="team ${t?'red':'blue'}"><strong>${t?'Růžoví':'Modří'}</strong>${roster.filter(p=>p.team===t).map(p=>`<div class="person"><span>${p.id===me?'◆ ':''}${esc(p.name)}</span><small>${p.connected?esc(HEROES[p.hero]?.name||'Jiskra'):'odpojen'}</small>${hosting&&!p.connected?btn('remove','×','subtle',`data-id="${esc(p.id)}" aria-label="Odebrat odpojeného hráče"`):''}</div>`).join('')}${Array.from({length:Math.max(0,cfg.size-teamCount(t))},()=>'<div class="person muted"><span>🤖 Počítač</span></div>').join('')}</div>`).join('')}</div>${mine?`<div class="row" style="margin-top:10px">${[0,1].map(t=>btn('team',t?'Růžový tým':'Modrý tým',mine.team===t?'primary':'subtle',`data-team="${t}" ${mine.team!==t&&teamCount(t)>=cfg.size?'disabled':''}`)).join('')}</div>`:''}</div><div class="card"><label>Tvůj robot</label>${heroes(mine?.hero||hero)}</div>${hosting?`<div class="card">${settings()}</div>${btn('start','Spustit zápas','primary','style="width:100%" '+(!roster.every(p=>p.connected)?'disabled':''))}`:`<p class="network">${esc(MAPS[cfg.map].name)} · ${cfg.mode==='zone'?'Energetická zóna':'Pulzový souboj'} · ${cfg.duration/60} min. Čekám na zakladatele…</p>`}${error?`<p class="warning">${esc(error)}</p>`:''}`}
function resultUI(){const p=screen.players.find(p=>p.id===me),win=screen.winner,txt=win===-1?'Remíza':p&&p.team===win?'Vítězství!':'Tentokrát prohra';return `<div class="cover"><div class="eyebrow">Zápas skončil</div><h1>${txt}</h1><p class="result"><span class="blue">${screen.scores[0]}</span> : <span class="red">${screen.scores[1]}</span></p></div><div class="card"><div class="result-row muted"><span>Hráč</span><b>V</b><b>P</b><small>Pulzy</small></div>${[0,1].map(t=>`<h3 class="${t?'red':'blue'}" style="margin:12px 0 3px">${t?'Růžoví':'Modří'}</h3>${screen.players.filter(p=>p.team===t).sort((a,b)=>b.kos-a.kos||b.damage-a.damage).map(p=>`<div class="result-row"><span>${p.id===me?'◆ ':''}${esc(p.name)}${p.bot?' 🤖':''}</span><b>${p.kos}</b><b>${p.downs}</b><small>${p.damage}</small></div>`).join('')}`).join('')}<small>V = vyřazení, P = pády, Pulzy = body zásahů.</small></div><div class="stack">${mode==='local'?btn('again','Hrát znovu','primary'):mode==='host'?btn('lobby','Zpět do místnosti','primary'):'<p class="network">Zakladatel může zahájit další zápas.</p>'}${btn('exit','Hlavní nabídka','subtle')}</div>`}
function render(){const p=screen&&!screen.ended?'game':screen?.ended?'result':mode==='home'?'home':'lobby';if(p==='game'){if(phase!=='game'){root.hidden=true;field.hidden=false;hud.hidden=false;document.body.classList.add('playing');renderer.reset();renderer.resize();requestWake();clearControls()}phase=p;return}if(phase==='game'){field.hidden=true;hud.hidden=true;document.body.classList.remove('playing');if($('pause').open)$('pause').close();clearControls();releaseWake()}phase=p;root.hidden=false;root.classList.toggle('screen-home',p==='home');root.innerHTML=p==='home'?homeUI():p==='result'?resultUI():lobbyUI()}
function showError(s){error=s;render();if(phase==='game')alertNotice(s)}function setStatus(s){status=s;if(phase==='game')return;render()}
function updateCfg(){const v={};for(const k of ['map','mode','difficulty','size','duration'])if($(k))v[k]=$(k).value;const next=config({...cfg,...v});if(mode==='host'&&[0,1].some(t=>teamCount(t)>next.size)){error='V týmu je více hráčů, než povoluje vybraná velikost.';render();return false}cfg=next;save('cfg',JSON.stringify(cfg));error='';return true}
function readName(){nick=($('nick')?.value||nick).trim().slice(0,24)||'Hráč';save('name',nick);return nick}
function tokenFor(c){let o={};try{o=JSON.parse(session('room'))}catch{}const t=o?.code===c&&o?.token?o.token:uid();session('room',JSON.stringify({code:c,token:t}));return t}
function setupNet(){return new Network({receive:incoming,status:setStatus,joined:id=>{if(mode==='guest'){hostLink=id;net.send(id,{type:'hello',version:4,token,name:nick,hero});setStatus('Čekám na místnost…')}},left:id=>{if(mode==='host'){const p=roster.find(p=>p.link===id);if(p){p.connected=false;p.link=null;if(game)setAssisted(game,p.id,true);else broadcastLobby()}}else if(mode==='guest'&&id===hostLink){hostLink=null;status='Spojení vypadlo. Obnovuji…';if(phase==='game')alertNotice(status);else render();net.recoverGuest()}}})}
function host(){readName();updateCfg();mode='host';me=uid();code=roomCode();roster=[{id:me,token:uid(),name:nick,hero,team:0,connected:true,link:null,last:Date.now()}];game=null;screen=null;net=setupNet();net.setup('host',code);setStatus('Připravuji místnost…');try{net.online('host',code)}catch(e){setStatus(e.message)}}
function join(c){readName();if(!FIVE.test(c)){showError('Zadej pět číslic.');return}mode='guest';code=c;joinValue=c;token=tokenFor(code);me='';screen=null;roster=[];hostLink=null;lastServer=Date.now();net=setupNet();setStatus('Připojuji…');try{net.online('guest',c,{resume:true})}catch(e){setStatus(e.message)}}
function sendLobby(p){if(p.link&&p.connected)net.send(p.link,{type:'lobby',version:4,me:p.id,code,roster:pub(),cfg})}function broadcastLobby(){if(mode!=='host')return;for(const p of roster)sendLobby(p);render()}
function sendState(p){if(p.link&&p.connected)net.send(p.link,{type:'state',version:4,me:p.id,code,matchId,screen,roster:pub()})}
function incoming(link,msg){if(mode==='host'){if(msg.type==='hello'){
 if(msg.version!==4){net.send(link,{type:'error',message:'Různé verze hry. Obnovte aplikaci na všech telefonech.'});setTimeout(()=>net?.disconnect(link),250);return}if(typeof msg.token!=='string'||msg.token.length<10||msg.token.length>100)return;let p=roster.find(p=>p.token===msg.token);if(p?.id===me)return;if(!p){if(game||roster.length>=cfg.size*2){net.send(link,{type:'error',message:game?'Zápas už začal.':'Místnost je plná.'});net.disconnect(link);return}const name=typeof msg.name==='string'?msg.name.trim().slice(0,24):'';if(!name){net.disconnect(link);return}const team=teamCount(0)<=teamCount(1)?0:1;p={id:uid(),name,token:msg.token,hero:Object.hasOwn(HEROES,msg.hero)?msg.hero:'iskra',team,connected:true,link,last:Date.now()};roster.push(p)}else if(p.link&&p.link!==link){const old=p.link;p.link=null;net.disconnect(old)}p.link=link;p.connected=true;p.last=Date.now();if(link.startsWith('q')&&$('qrDialog').open)$('qrDialog').close();if(game){setAssisted(game,p.id,false);screen=snapshot(game);sendState(p)}else broadcastLobby();return}
 const p=roster.find(p=>p.link===link);if(!p)return;p.last=Date.now();if(!p.connected){p.connected=true;if(game)setAssisted(game,p.id,false);else broadcastLobby()}
 if(msg.type==='leave'){p.connected=false;p.link=null;net.disconnect(link);if(game)setAssisted(game,p.id,true);else{roster=roster.filter(r=>r!==p);broadcastLobby()}return}
 if(msg.type==='presence'){net.send(link,{type:'presence'});return}
 if(msg.type==='race'&&!game){if(Object.hasOwn(HEROES,msg.hero))p.hero=msg.hero;if((msg.team===0||msg.team===1)&&teamCount(msg.team)<cfg.size)p.team=msg.team;broadcastLobby();return}
 if(msg.type==='draft'&&game&&msg.matchId===matchId){setInput(game,p.id,msg.input,msg.seq);return}
 }else if(mode==='guest'&&link===hostLink){lastServer=Date.now();if(['state','lobby','liveUpdate'].includes(msg.type)&&msg.version!==4){exit();showError('Různé verze hry. Obnovte aplikaci na všech telefonech.');return}if(msg.type==='error'){if(msg.message==='Zakladatel ukončil hru.'||String(msg.message).startsWith('Různé verze hry.')){exit();showError(msg.message)}else showError(msg.message||'Spojení se nepodařilo.');return}if(msg.type==='presence')return;if(msg.type==='lobby'&&msg.code===code&&Array.isArray(msg.roster)){me=msg.me;roster=msg.roster;cfg=config(msg.cfg);screen=null;matchId='';status='Připojeno';if($('qrDialog').open)$('qrDialog').close();render();return}if((msg.type==='state'||msg.type==='liveUpdate')&&msg.code===code&&msg.screen&&Array.isArray(msg.screen.players)){if(msg.type==='state'){me=msg.me;roster=msg.roster||roster;if(matchId!==msg.matchId){matchId=msg.matchId;sendSeq=0;renderer.reset()}}else if(matchId!==msg.matchId){return}if(screen&&screen.tick>msg.screen.tick&&msg.type==='liveUpdate')return;screen=msg.screen;cfg=config(screen.cfg);status='Připojeno';if($('qrDialog').open)$('qrDialog').close();renderIfNeeded()}}}
function renderIfNeeded(){if(phase!==(screen?.ended?'result':screen?'game':mode==='home'?'home':'lobby'))render()}
function newMatch(local=false){if(!local){if(mode!=='host'||!roster.every(p=>p.connected)||game)return;updateCfg();if(teamCount(0)>cfg.size||teamCount(1)>cfg.size)return}else{readName();updateCfg();mode='local';me=uid();roster=[{id:me,name:nick,hero,team:0,connected:true}]}
 try{game=createMatch(pub(),cfg);screen=snapshot(game);matchId=uid();sendSeq=0;lastSent=0;paused=false;clearControls();render();if(net){net.seal();for(const p of roster)sendState(p)}}catch(e){showError(e.message)}}
function returnLobby(){if(mode!=='host')return;game=null;screen=null;matchId='';roster=roster.filter(p=>p.connected);net.sealed=false;broadcastLobby()}
function exit(){if(mode==='guest'&&hostLink)net.send(hostLink,{type:'leave'});if(mode==='host'&&net)for(const p of roster)if(p.link)net.send(p.link,{type:'error',message:'Zakladatel ukončil hru.'});net?.stop();net=null;camera?.stop();camera=null;if($('qrDialog').open)$('qrDialog').close();if($('pause').open)$('pause').close();mode='home';game=null;screen=null;code='';roster=[];hostLink=null;me='';error='';status='';paused=false;clearControls();render()}
function choice(k){if(!Object.hasOwn(HEROES,k))return;hero=k;save('hero',hero);if(mode==='home')render();else if(mode==='host'){own().hero=hero;broadcastLobby()}else if(mode==='guest'&&hostLink)net.send(hostLink,{type:'race',hero})}
root.addEventListener('input',e=>{if(e.target.id==='nick'){nick=e.target.value;save('name',nick)}if(e.target.id==='joinCode')joinValue=e.target.value.replace(/\D/g,'').slice(0,5)});
root.addEventListener('change',e=>{if(['map','mode','size','duration','difficulty'].includes(e.target.id)){updateCfg();if(mode==='host')broadcastLobby();else if(e.target.id==='map'){const preview=root.querySelector('.map-preview');if(preview){preview.querySelector('img').src=mapPreview(cfg.map);preview.querySelector('strong').textContent=MAPS[cfg.map].name}}}});
root.addEventListener('click',e=>{const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;const a=b.dataset.act;if(a==='help')return $('help').showModal();if(a==='local')return newMatch(true);if(a==='host')return host();if(a==='join')return join($('joinCode').value.trim());if(a==='scanjoin'){readName();scanning('guest-start');return}if(a==='hero')return choice(b.dataset.hero);if(a==='team'){const t=+b.dataset.team;if(mode==='host'&&own()&&teamCount(t)<cfg.size){own().team=t;broadcastLobby()}else if(mode==='guest'&&hostLink)net.send(hostLink,{type:'race',team:t});return}if(a==='remove'&&mode==='host'&&!game){roster=roster.filter(p=>p.id!==b.dataset.id||p.connected);broadcastLobby();return}if(a==='offer')return offer();if(a==='start')return newMatch();if(a==='again'){game=null;screen=null;return newMatch(true)}if(a==='lobby')return returnLobby();if(a==='exit')return exit();if(a==='retry'){if(!net?.recoverGuest()){net?.stop();net=setupNet();try{net.online('guest',code,{resume:true})}catch(e){setStatus(e.message)}}}});
// QR pairing, separate prefix from all other Bernio games.
function qrReset(){camera?.stop();camera=null;$('qrCanvas').hidden=true;$('qrVideo').hidden=true;$('qrValue').hidden=true;$('qrUse').hidden=true;$('qrValue').value='';qrDesc=null}
function qrShow(desc,text){qrReset();qrDesc=desc;$('qrText').textContent=text;try{drawCode($('qrCanvas'),desc.qr||desc.text);$('qrCanvas').hidden=false}catch{}if(!$('qrDialog').open)$('qrDialog').showModal()}
async function offer(){if(!net||mode!=='host'||game)return;qrStep='host-wait';qrReset();$('qrText').textContent='Připravuji místní spojení…';$('qrDialog').showModal();try{const desc=await net.offer(code);qrShow(desc,'Hráč naskenuje tento QR kód, potom ty naskenuj jeho odpověď.')}catch(e){$('qrText').textContent=e.message}}
function scanning(step){qrReset();qrStep=step;$('qrText').textContent='Naskenuj QR kód ze zařízení zakladatele.';if(!$('qrDialog').open)$('qrDialog').showModal();scan()}
async function scan(){camera?.stop();$('qrCanvas').hidden=true;$('qrVideo').hidden=false;try{const cam=camera=new QRCamera($('qrVideo'));await cam.open();if(camera!==cam)return;await cam.scan(t=>acceptQR(t))}catch(e){$('qrText').textContent=e.message+' Můžeš také vložit textový kód.';$('qrVideo').hidden=true}}
async function acceptQR(t){camera?.stop();camera=null;$('qrVideo').hidden=true;try{if(qrStep==='host-wait'){await net.finish(t);$('qrText').textContent='Čekám na přímé spojení…';return}if(qrStep==='guest-start'){net?.stop();mode='guest';hostLink=null;net=setupNet();const desc=await net.answer(t);code=net.code;token=tokenFor(code);lastServer=Date.now();qrStep='guest-answer';qrShow(desc,'Ukaž tento QR zakladateli hry. Po jeho naskenování se připojíš.');render()}}catch(e){$('qrText').textContent=e.message;showError(e.message)}}
document.querySelectorAll('[data-close]').forEach(x=>x.onclick=()=>$(x.dataset.close).close());$('qrDialog').addEventListener('close',()=>{camera?.stop();camera=null});$('qrScan').onclick=scan;$('qrCopy').onclick=async()=>{if(!qrDesc)return;try{await navigator.clipboard.writeText(qrDesc.text);$('qrText').textContent='Kód zkopírován.'}catch{$('qrValue').hidden=false;$('qrValue').value=qrDesc.text;$('qrValue').select()}};$('qrPaste').onclick=()=>{$('qrValue').hidden=false;$('qrUse').hidden=false;$('qrValue').focus()};$('qrUse').onclick=()=>acceptQR($('qrValue').value.trim());
// Two independent touch contacts. The movement origin follows the thumb, so
// crossing the old visual ring never loses control or creates a new gesture.
const keys=new Set();let move={x:0,y:0,id:null,ox:0,oy:0,homeX:0,homeY:0,target:null},aim={x:0,y:0,id:null},mouse={x:0,y:0,valid:false},special=false,noticeUntil=0,wake=null;
const moveEl=$('moveStick'),aimEl=$('aimStick'),aimLabel=aimEl.querySelector('small');
function ownPlayer(){return screen?.players.find(p=>p.id===me)}
function moveUpdate(e){
 const rad=Math.max(1,moveEl.offsetWidth*.32);
 let dx=e.clientX-move.ox,dy=e.clientY-move.oy,d=Math.hypot(dx,dy);
 if(d>rad){const excess=1-rad/d;move.ox+=dx*excess;move.oy+=dy*excess;dx=e.clientX-move.ox;dy=e.clientY-move.oy;}
 move.x=dx/rad;move.y=dy/rad;
 moveEl.style.setProperty('--base-x',(move.ox-move.homeX)+'px');moveEl.style.setProperty('--base-y',(move.oy-move.homeY)+'px');
 moveEl.style.setProperty('--dx',dx+'px');moveEl.style.setProperty('--dy',dy+'px');
}
function moveReset(){
 const id=move.id,target=move.target;if(id!==null&&aim.id!==null&&!aim.manual){const v=movementVector();if(Math.hypot(v.x,v.y)>.12)aim.tapMove=v;}move.id=null;move.target=null;move.x=move.y=0;
 for(const key of ['--base-x','--base-y','--dx','--dy'])moveEl.style.setProperty(key,'0px');
 moveEl.classList.remove('moving');
 if(id!==null&&target?.hasPointerCapture(id))try{target.releasePointerCapture(id)}catch{}
}
function beginMove(e){
 if(move.id!==null||phase!=='game'||$('pause').open||e.pointerType==='mouse'&&e.currentTarget===field)return;
 if(e.currentTarget===field&&e.clientX>=innerWidth/2)return;
 if(e.button!==0)return;e.preventDefault();
 const b=moveEl.getBoundingClientRect();move.homeX=b.left+b.width/2;move.homeY=b.top+b.height/2;
 move.ox=e.clientX;move.oy=e.clientY;move.id=e.pointerId;move.target=e.currentTarget;
 moveEl.classList.add('moving');e.currentTarget.setPointerCapture(e.pointerId);moveUpdate(e);
}
for(const el of [field,moveEl]){
 el.addEventListener('pointerdown',beginMove);
 el.addEventListener('pointermove',e=>{if(move.id===e.pointerId)moveUpdate(e)});
 for(const t of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(t,e=>{if(move.id===e.pointerId)moveReset()});
}
// A quick mobile tap uses the current movement/facing, not the tapped place.
// Holding or dragging changes to manual preview and releases exactly one attack.
// Mouse controls retain directed clicks. No enemy auto targeting.
let attackFlashTimer=0,holdTimer=0;const HOLD_MS=160,AIM_DRAG=11;
function movementVector(){const mv=renderer.screenVector(move.x,move.y);return {x:mv.x+(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0),y:mv.y+(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)}}
function tapDirection(p){const v=movementVector();if(Math.hypot(v.x,v.y)>.12)return v;if(aim.tapMove&&Math.hypot(aim.tapMove.x,aim.tapMove.y)>.12)return aim.tapMove;return {x:Math.cos(p.angle),y:Math.sin(p.angle)}}
function aimReset(){
 const id=aim.id,target=aim.target;aim.x=aim.y=0;aim.id=null;aim.target=null;aim.cancelled=false;aim.directed=false;aim.manual=false;aim.tapMove=null;clearTimeout(attackFlashTimer);clearTimeout(holdTimer);
 for(const key of ['--base-x','--base-y','--dx','--dy'])aimEl.style.setProperty(key,'0px');
 aimEl.classList.remove('aiming','cancel-aim','firing');aimLabel.textContent='ÚTOK';
 if(id!==null&&target?.hasPointerCapture(id))try{target.releasePointerCapture(id)}catch{}
}
function setAimDirection(ax,ay){
 const d=Math.hypot(ax,ay);if(d<1e-6){aim.x=aim.y=0;return false}aim.x=ax/d;aim.y=ay/d;return true;
}
function aimUpdate(e){
 aim.last={clientX:e.clientX,clientY:e.clientY};
 if(!aim.manual){if(Math.hypot(e.clientX-aim.startX,e.clientY-aim.startY)>=AIM_DRAG||performance.now()-aim.startAt>=HOLD_MS){aim.manual=true;clearTimeout(holdTimer)}else return}
 const p=ownPlayer();if(!p||p.hp<=0){aim.cancelled=true;return}
 if(aim.mode==='pad'){
   const width=aimEl.offsetWidth,rad=Math.max(1,width*.32),dead=Math.max(8,width*.08);
   let dx=e.clientX-aim.ox,dy=e.clientY-aim.oy,d=Math.hypot(dx,dy);
   // Follow the captured thumb using the same moving origin as the movement stick.
   if(d>rad){const excess=1-rad/d;aim.ox+=dx*excess;aim.oy+=dy*excess;dx=e.clientX-aim.ox;dy=e.clientY-aim.oy;d=Math.hypot(dx,dy);}
   aimEl.style.setProperty('--base-x',(aim.ox-aim.homeX)+'px');aimEl.style.setProperty('--base-y',(aim.oy-aim.homeY)+'px');
   if(d>=dead){aim.directed=true;aim.cancelled=false;const q=renderer.screenVector(dx,dy);setAimDirection(q.x,q.y);aimEl.style.setProperty('--dx',dx+'px');aimEl.style.setProperty('--dy',dy+'px')}
   else{aim.cancelled=aim.directed;aimEl.style.setProperty('--dx','0px');aimEl.style.setProperty('--dy','0px')}
 }else{
   const q=renderer.world(e.clientX,e.clientY);aim.cancelled=!setAimDirection(q.x-p.x,q.y-p.y);
 }
 aimEl.classList.toggle('aiming',!aim.cancelled);aimEl.classList.toggle('cancel-aim',aim.cancelled);aimLabel.textContent=aim.cancelled?'ZRUŠIT':'PUSTIT';
}
function beginAim(e,mode){
 if(aim.id!==null||e.button!==0||phase!=='game'||$('pause').open||document.hidden||e.pointerId===move.id)return;
 if(mode==='map'&&e.pointerType!=='mouse'&&e.clientX<innerWidth/2)return;
 const p=ownPlayer();if(!p||p.hp<=0)return;e.preventDefault();aimReset();aim.id=e.pointerId;aim.mode=e.pointerType==='mouse'?mode:'pad';aim.target=e.currentTarget;
 const b=aimEl.getBoundingClientRect();aim.homeX=b.left+b.width/2;aim.homeY=b.top+b.height/2;
 aim.ox=e.clientX;aim.oy=e.clientY;
 if(e.pointerType==='mouse'&&mode==='map'){mouse.x=e.clientX;mouse.y=e.clientY;mouse.valid=true}else mouse.valid=false;
 const mv=movementVector();aim.tapMove=Math.hypot(mv.x,mv.y)>.12?mv:null;const q=tapDirection(p);setAimDirection(q.x,q.y);
 aim.manual=e.pointerType==='mouse';aim.startAt=performance.now();aim.startX=e.clientX;aim.startY=e.clientY;aim.last={clientX:e.clientX,clientY:e.clientY};
 e.currentTarget.setPointerCapture(e.pointerId);if(aim.manual)aimUpdate(e);else{const id=aim.id;holdTimer=setTimeout(()=>{if(aim.id===id&&!aim.manual){aim.manual=true;aimUpdate(aim.last)}},HOLD_MS)}
}
function releaseAim(e){
 if(aim.id!==e.pointerId)return;aimUpdate(e);const p=ownPlayer();if(p&&!aim.manual){const q=tapDirection(p);setAimDirection(q.x,q.y);aim.cancelled=false}
 const fire=p&&p.hp>0&&!aim.cancelled&&Math.hypot(aim.x,aim.y)>.1&&phase==='game'&&!$('pause').open&&!document.hidden;
 const shot=fire?{ax:aim.x,ay:aim.y}:null;aimReset();
 if(shot){
   // Submit directly from pointerup; don't wait for the next input interval.
   // In local/host play the engine latches the attack for the next simulation tick.
   // For a guest the single attack is sent immediately to the authoritative host.
   const i={...input(),ax:shot.ax,ay:shot.ay,fire:true,fireOnce:true,single:true,preview:false};
   displayInput=i;
   if(mode==='guest'){if(hostLink)net.send(hostLink,{type:'draft',matchId,seq:++sendSeq,input:i});}
   else if(game&&!paused)setInput(game,me,i,++sendSeq);
   aimEl.classList.add('firing');attackFlashTimer=setTimeout(()=>aimEl.classList.remove('firing'),100);
 }
}
aimEl.addEventListener('pointerdown',e=>beginAim(e,'pad'));field.addEventListener('pointerdown',e=>beginAim(e,'map'));
for(const target of [aimEl,field]){
 target.addEventListener('pointermove',e=>{if(aim.id===e.pointerId)aimUpdate(e)});
 target.addEventListener('pointerup',releaseAim);
 for(const event of ['pointercancel','lostpointercapture'])target.addEventListener(event,e=>{if(aim.id===e.pointerId)aimReset()});
}
function clearControls(){keys.clear();moveReset();aimReset();mouse.valid=false;special=false}
window.addEventListener('keydown',e=>{if(phase!=='game'||$('pause').open)return;const k=e.key.toLowerCase();if(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright',' '].includes(k)){e.preventDefault();keys.add(k);if(k===' '&&!e.repeat)special=true}if(k==='escape')openMenu()});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
field.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){mouse.x=e.clientX;mouse.y=e.clientY;mouse.valid=true}});
field.addEventListener('contextmenu',e=>e.preventDefault());$('ability').addEventListener('pointerdown',e=>{e.preventDefault();special=true});$('ability').addEventListener('click',e=>{if(e.detail===0)special=true});
function input(){
 if($('pause').open||document.hidden||!screen)return neutral()
 const mv=movementVector();let mx=mv.x,my=mv.y;if(aim.id!==null&&!aim.manual&&Math.hypot(mx,my)>.12)aim.tapMove={x:mx,y:my};
 const p=ownPlayer(),manualAim=aim.id!==null&&aim.manual&&!aim.cancelled;let ax=manualAim?aim.x:0,ay=manualAim?aim.y:0,fire=false,preview=manualAim;
 if(p&&mouse.valid&&aim.id===null){const q=renderer.world(mouse.x,mouse.y);ax=q.x-p.x;ay=q.y-p.y;preview=true}
 let d=Math.hypot(ax,ay);if(d){ax/=d;ay/=d}d=Math.hypot(mx,my);if(d>1){mx/=d;my/=d}
 const i={mx,my,ax,ay,fire,special,preview};special=false;return i;
}
let displayInput=neutral(),lastSimClock=performance.now(),carry=0,lastPaint=0;function alertNotice(t,ms=2500){$('notice').textContent=t;$('notice').hidden=false;noticeUntil=performance.now()+ms}
function openMenu(){clearControls();paused=mode==='local';$('pauseInfo').textContent=paused?'Zápas proti počítači je pozastaven.':'Ostatní hráči pokračují. Pokud odejde zakladatel, zápas skončí.';$('pause').showModal()}
$('menu').onclick=openMenu;$('continue').onclick=()=>{$('pause').close();paused=false};$('pause').addEventListener('close',()=>{paused=false;clearControls()});$('quit').onclick=()=>{if(confirm('Opravdu opustit zápas?'))exit()};
async function requestWake(){try{if(!wake&&navigator.wakeLock&&!document.hidden)wake=await navigator.wakeLock.request('screen')}catch{}}
function releaseWake(){wake?.release().catch(()=>{});wake=null}
window.addEventListener('blur',clearControls);document.addEventListener('visibilitychange',()=>{if(document.hidden){clearControls();releaseWake();if(mode==='local'&&phase==='game'){paused=true;if(!$('pause').open)openMenu()}}else if(phase==='game'){requestWake();if(mode==='guest'&&!hostLink)net?.recoverGuest()}});
window.addEventListener('beforeunload',e=>{if(phase==='game'){e.preventDefault();e.returnValue=''}});
setInterval(()=>{const now=performance.now(),elapsed=Math.min(.35,Math.max(0,(now-lastSimClock)/1000));lastSimClock=now;if(phase!=='game'||!screen){carry=0;return}const i=input();displayInput=i;if(mode==='guest'){if(hostLink)net.send(hostLink,{type:'draft',matchId,seq:++sendSeq,input:i});return}if(!game||paused){carry=0;return}setInput(game,me,i,++sendSeq);carry=Math.min(.35,carry+elapsed);let n=0;while(carry>=STEP&&n++<11&&!game.ended){tick(game,STEP);carry-=STEP}screen=snapshot(game);if(mode==='host'&&(game.time-lastSent>=.08||game.ended)){lastSent=game.time;for(const p of roster)if(p.link&&p.connected)net.send(p.link,{type:'liveUpdate',version:4,code,matchId,screen})}renderIfNeeded()},1000/30);
setInterval(()=>{if(!net)return;if(mode==='host'){let changed=false;for(const p of roster){if(p.id!==me&&p.connected&&Date.now()-p.last>6000){p.connected=false;changed=true;if(game)setAssisted(game,p.id,true)}}if(changed&&!game)broadcastLobby()}else if(mode==='guest'){if(hostLink){net.send(hostLink,{type:'presence'});if(Date.now()-lastServer>6500){status='Zakladatel neodpovídá.';if(phase==='game')alertNotice(status,3000);else render()}}else net.recoverGuest()}},2000);
function frame(now){if(phase==='game'&&screen&&now-lastPaint>=24){lastPaint=now;renderer.draw(screen,me,aim.id!==null?{...displayInput,ax:aim.x,ay:aim.y,preview:aim.manual&&!aim.cancelled}:{...displayInput,preview:mouse.valid&&displayInput.preview},now);const p=screen.players.find(p=>p.id===me);$('blueScore').textContent=screen.scores[0];$('redScore').textContent=screen.scores[1];$('time').textContent=`${Math.floor(screen.left/60)}:${String(screen.left%60).padStart(2,'0')}`;$('goal').textContent=(screen.cfg.mode==='zone'?'Zóna · ':'Cíl: ')+screen.goal;$('connect').classList.toggle('bad',mode==='guest'&&(!hostLink||Date.now()-lastServer>4500));$('connect').title=mode==='local'?'Místní hra':status;if(p){$('heroName').textContent=HEROES[p.hero].name+' · '+attackNames[HEROES[p.hero].attack];$('heroName').classList.toggle('on-grass',grassAt(MAPS[screen.cfg.map],p.x,p.y));$('health').style.width=(p.hp/HEROES[p.hero].hp*100)+'%';$('ammo').textContent='●'.repeat(p.ammo)+'○'.repeat(3-p.ammo)+'  '+Math.ceil(p.hp)+' HP';$('charge').textContent=p.charge>=100?HEROES[p.hero].ability:Math.floor(p.charge)+' %';$('ability').classList.toggle('ready',p.charge>=100);$('ability').disabled=p.charge<100||p.hp<=0;$('respawn').hidden=p.hp>0;$('respawn').textContent=p.hp<=0?'Návrat za '+Math.ceil(p.respawn)+' s':''}if(noticeUntil<now)$('notice').hidden=true}requestAnimationFrame(frame)}requestAnimationFrame(frame);
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js?v=7',{updateViaCache:'none'}).catch(()=>{});render();
