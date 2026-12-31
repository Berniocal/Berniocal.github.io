import {Network,roomCode,FIVE} from './net-v22.mjs';
import {QRCamera,drawCode} from './qr.mjs';
import {createGame,command,view,roles,powers,track,distribution} from './engine.mjs';
const $=id=>document.getElementById(id),root=$('root');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const get=(k,f='')=>{try{return localStorage.getItem('sh-'+k)||f}catch{return f}};
const put=(k,v)=>{try{localStorage.setItem('sh-'+k,v)}catch{}};
const sess=(k,v)=>{try{if(v===undefined)return sessionStorage.getItem('sh-'+k)||'';sessionStorage.setItem('sh-'+k,v)}catch{return ''}};
const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4)),x=>x.toString(16)).join('-');
const btn=(a,t,cls='',attrs='')=>'<button data-act="'+a+'" class="'+cls+'" '+attrs+'>'+t+'</button>';
let net=null,mode='home',code='',nick=get('nick'),roster=[],game=null,screen=null,me=null,token='',status='',error='',lastServer=0,roleOpen=false,busy=false,camera=null,qrStep='',qrDesc=null,qrManual=false,lastPhase=null,hostLink=null;
const playerName=id=>screen?.players?.find(p=>p.id===id)?.name||roster.find(p=>p.id===id)?.name||'–';
const online=p=>p.id===me&&mode==='host'||!!p.connected;
function setStatus(s){status=s;if(mode==='home'||!game&&!screen)render();else updateStatus()}
function updateStatus(){const el=$('networkStatus');if(el)el.textContent=status}
const showError=s=>{error=s;busy=false;render()};
function network(){
 return new Network({
 receive:incoming,status:setStatus,
 joined:id=>{if(mode==='guest'){hostLink=id;net.send(id,{type:'hello',token,name:nick});setStatus('Připojeno, čekám na místnost…')}},
 left:id=>{if(mode==='host'){const p=roster.find(p=>p.link===id);if(p){p.connected=false;p.link=null;p.last=Date.now();broadcast()}}else if(mode==='guest'&&id===hostLink){hostLink=null;busy=false;setStatus('Spojení vypadlo. Zkouším obnovit…');render();net.recoverGuest()}},
 });
}
function home(keep=true){
 camera?.stop();camera=null;if($('qrDialog').open)$('qrDialog').close();
 if(net){net.stop();net=null}mode='home';game=null;screen=null;roster=[];me=null;hostLink=null;code='';roleOpen=false;error='';status='';busy=false;lastPhase=null;if(!keep)sess('room','');render()
}
function readName(){const n=($('nick')?.value||nick).trim().slice(0,30);if(!n){showError('Zadej svoje jméno.');return null}nick=n;put('nick',n);return n}
function newHost(){
 if(!readName())return;
 mode='host';code=roomCode();token=uid();me=uid();roster=[{id:me,name:nick,token,connected:true,link:null,last:Date.now()}];error='';status='Místní hra připravena.';net=network();net.setup('host',code);render();
 try{net.online('host',code)}catch(e){setStatus(e.message+' Použij QR.')}
}
function getToken(c){let old={};try{old=JSON.parse(sess('room'))}catch{}const t=old?.code===c&&old?.token?old.token:uid();sess('room',JSON.stringify({code:c,token:t}));return t}
function join(c){
 if(!readName())return;
 if(!FIVE.test(c)){showError('Zadej přesně pět číslic.');return}
 mode='guest';code=c;token=getToken(c);error='';status='Připojuji…';lastServer=Date.now();screen=null;roster=[];net=network();render();
 try{net.online('guest',c,{resume:true})}catch(e){setStatus(e.message)}
}
const publicRoster=()=>roster.map(({id,name,connected})=>({id,name,connected}));
const paused=()=>!!game&&game.phase!=='end'&&game.players.some(x=>x.alive&&!roster.find(p=>p.id===x.id)?.connected);
function broadcast(){
 if(mode!=='host')return;
 if(game)screen=view(game,me);else screen=null;
 for(const p of roster)if(p.link&&p.connected)net.send(p.link,{type:'state',me:p.id,code,roster:publicRoster(),screen:game?view(game,p.id):null,paused:paused()});
 render()
}
function incoming(link,msg){
 if(mode==='host'){
   if(msg.type==='hello'){
    if(typeof msg.token!=='string'||msg.token.length<10||msg.token.length>100)return;
    let p=roster.find(x=>x.token===msg.token);
    if(p&&p.id===me)return;
    if(!p){
     if(game||roster.length>=10){net.send(link,{type:'error',message:game?'Hra už začala.':'Místnost je plná.'});net.disconnect(link);return}
     const name=typeof msg.name==='string'?msg.name.trim().slice(0,30):'';
     if(!name){net.send(link,{type:'error',message:'Chybí jméno.'});net.disconnect(link);return}
     p={id:uid(),name,token:msg.token,connected:true,link,last:Date.now()};roster.push(p);
    }else if(p.link&&p.link!==link){const old=p.link;p.link=null;net.disconnect(old)}
    p.link=link;p.connected=true;p.last=Date.now();if(link.startsWith('q')&&$('qrDialog').open) $('qrDialog').close();broadcast();return;
   }
   const p=roster.find(x=>x.link===link);if(!p)return;
   if(msg.type==='presence'){p.last=Date.now();if(!p.connected){p.connected=true;broadcast()}else net.send(link,{type:'presence'});return}
   if(msg.type==='leave'){p.connected=false;p.link=null;if(!game)roster=roster.filter(x=>x!==p);net.disconnect(link);broadcast();return}
   if(msg.type==='draft'){
     p.last=Date.now();if(!game||paused()){net.send(link,{type:'error',message:'Čekáme na všechny připojené hráče.'});return}
     try{command(game,p.id,msg.command);broadcast()}catch(e){net.send(link,{type:'error',message:e.message})}
   }
 }else if(mode==='guest'&&link===hostLink){
   lastServer=Date.now();
   if(msg.type==='presence')return;
   if(msg.type==='error'){showError(msg.message||'Spojení není dostupné.');return}
   if(msg.type==='state'&&msg.code===code&&Array.isArray(msg.roster)&&typeof msg.me==='string'){
     me=msg.me;roster=msg.roster;screen=msg.screen;guestPaused=!!msg.paused;error='';busy=false;status='Připojeno';if($('qrDialog').open)$('qrDialog').close();render()
   }
 }
}
let guestPaused=false;
function act(action,extra={}){
 if(!screen||busy)return;
 error='';const c={action,phaseId:screen.phaseId,...extra};
 if(mode==='host'){if(paused()){showError('Čekáme na návrat hráče.');return}try{command(game,me,c);broadcast()}catch(e){showError(e.message)}}
 else if(mode==='guest'){
   if(!hostLink||guestPaused){showError('Čekáme na spojení.');return}
   busy=true;if(!net.send(hostLink,{type:'draft',command:c})){showError('Příkaz neodeslán.');return}render()
 }
}
function start(){if(mode!=='host'||game||roster.length<5||roster.length>10||roster.some(x=>!x.connected))return;game=createGame(roster);roleOpen=false;lastPhase=null;error='';broadcast()}
function rematch(){if(mode!=='host'||game?.phase!=='end')return;game=null;screen=null;roleOpen=false;lastPhase=null;roster=roster.filter(x=>x.connected||x.id===me);broadcast()}
function leave(){if(mode==='host'&&game&&game.phase!=='end'&&!confirm('Opravdu ukončit hru všem hráčům?'))return;
 if(mode==='guest'&&screen&&screen.phase!=='end'&&!confirm('Opravdu opustit hru? Ostatní budou čekat na tvůj návrat.'))return;
 if(mode==='guest'&&hostLink&&(!screen||screen.phase==='end'))net.send(hostLink,{type:'leave'});
 home(true)
}
function top(title){return '<div class="header"><h2>'+esc(title)+'</h2><div class="actions">'+btn('rules','?','subtle','aria-label="Pravidla"')+btn('leave','☰','subtle','aria-label="Opustit hru"')+'</div></div>'}
function footer(){return '<p class="tiny muted center" id="networkStatus">'+esc(status)+'</p>'+(error?'<p class="error center" role="alert">'+esc(error)+'</p>':'')}
function homeUI(){let old={};try{old=JSON.parse(sess('room'))}catch{}return '<section class="screen fade"><div class="eyebrow center">Bernio · společenská hra</div><h1 class="center">Secret Hitler</h1><p class="muted center">5–10 hráčů · tajné role · společná Wi-Fi</p><div class="panel stack"><div><label for="nick">Tvoje jméno</label><input id="nick" autocomplete="nickname" maxlength="30" value="'+esc(nick)+'" placeholder="Jméno nebo přezdívka"></div>'+btn('host','Založit hru','primary')+'<div><label for="joinCode">Kód místnosti</label><input id="joinCode" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" autocomplete="off" placeholder="00000" value="'+esc(old?.code||'')+'"></div>'+btn('join','Připojit se')+btn('scanjoin','Naskenovat QR kód','subtle')+'</div>'+footer()+'<div class="actions">'+btn('rules','Pravidla hry','subtle')+'<a class="print-download" href="secret-hitler-tisk-A4-v2.pdf" download>Export do PDF (A4)</a></div><p><a class="muted tiny" href="/">Zpět na Bernio</a></p><p class="credit">Neoficiální bezplatná adaptace · <a href="https://www.secrethitler.com/">Secret Hitler</a> · <a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a></p></section>'}
function lobbyUI(){
 const d=roster.length>=5&&roster.length<=10?distribution(roster.length):null;
 return top('Místnost')+'<section class="panel"><div class="muted center tiny">Pětimístný kód</div><div class="code">'+esc(code)+'</div><p class="center muted tiny">Všichni na stejné Wi-Fi. Kód využívá internet jen ke spárování.</p>'+(mode==='host'?btn('offer','Přidat hráče přes QR','subtle'):'')+'</section><section class="panel"><h2>Hráči '+roster.length+'/10</h2><div class="grid">'+roster.map(p=>'<div class="person"><span>'+esc(p.name)+(p.id===me?' (ty)':'')+'</span><b class="'+(p.connected?'lib':'fas')+'">'+(p.connected?'●':'○')+'</b>'+(mode==='host'&&p.id!==me&&!p.connected?btn('remove','×','','data-id="'+esc(p.id)+'"'):'')+'</div>').join('')+'</div>'+(d?'<p class="tiny muted" style="margin-top:12px">'+d.L+' liberálů · '+d.F+' fašistů · 1 Hitler</p>':'')+'</section>'+(mode==='host'?btn('start','Rozdat tajné role','primary','style="width:100%" '+(roster.length<5||roster.some(p=>!p.connected)?'disabled':''))+'<p class="tiny muted center">Hra začne při 5–10 připojených hráčích.</p>':'<p class="center muted">Čekáme, až zakladatel spustí hru.</p>'+(!hostLink?btn('retry','Znovu připojit')+btn('scanresume','Připojit přes QR'):''))+footer()
}
// Original line-art marks for the printed-board-inspired visual skin.
const glyph=(name)=>'<svg class="stamp-icon" viewBox="0 0 48 48" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.7" stroke-linecap="round" stroke-linejoin="round">'+({
 law:'<path d="M12 5h20l5 5v33H12z M32 5v9h5 M18 19h13 M18 25h13 M18 31h9"/>',
 peace:'<path d="M6 38c20-5 24-19 35-30M11 33c-8-7-5-13-3-16 7 3 10 8 9 13M21 25c-5-8-1-14 3-17 4 5 5 10 2 14M26 26c8-1 13 0 16 4-5 6-14 5-20-1M30 15c3-8 8-11 13-11 0 7-5 12-10 14"/>',
 investigate:'<circle cx="20" cy="18" r="11"/><path d="m28 26 13 13 M37 35l-3 3"/>',
 peek:'<path d="M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24z"/><circle cx="24" cy="24" r="6"/>',
 special:'<path d="M39 18A16 16 0 1 0 40 31M39 7v12H27"/>',
 execute:'<path d="m12 12 24 24m0-24L12 36"/><circle cx="24" cy="24" r="20"/>',
 warning:'<path d="M24 5 45 42H3z M24 17v12 M24 35h.1"/>',
 vote:'<path d="m10 25 9 9 22-23"/>',
 lock:'<rect x="10" y="21" width="28" height="22" rx="2"/><path d="M16 21v-7a8 8 0 0 1 16 0v7 M24 30v5"/>'
}[name]||'')+'</svg>';
const tile=(c,i,a)=>'<button class="card '+c+'" data-act="'+a+'" data-index="'+i+'"><span class="card-kicker">ZÁKON</span>'+glyph('law')+'<span class="card-name">'+ (c==='L'?'Liberální':'Fašistický')+'</span><small>'+ (a==='discard'?'Odložit':'Přijmout')+'</small></button>';
function boards(v){const shorthand={peek:'Nahlédnout',investigate:'Prověřit',special:'Volba',execute:'Vyřadit'};
 const line=(c,n,p)=>'<div class="board board-'+c+'"><div class="track-label '+(c==='L'?'lib':'fas')+'"><i aria-hidden="true"></i><span>'+(c==='L'?'Liberální zákony':'Fašistické zákony')+'</span><span class="board-count">'+v[c]+'/'+n+'</span><i aria-hidden="true"></i></div><div class="track" style="--n:'+n+'">'+Array.from({length:n},(_,i)=>{const done=i<v[c],last=i===n-1,power=p[i];const label=last?'Vítězství':powers[power]||'Zákon '+(i+1);return '<div class="slot '+(done?'filled '+c:'')+(last?' winning':'')+'" title="'+esc(label)+'" aria-label="'+esc(label+(done?' – přijato':''))+'">'+(done?glyph('law')+'<span class="accepted">✓</span>':last?glyph(c==='L'?'peace':'warning'):power?glyph(power):'<span class="slot-number">'+(i+1)+'</span>')+'<small>'+(last?'Vítězství':i===4&&c==='F'?'Veto'+(power?' · '+shorthand[power]:''):power?shorthand[power]:done?'Přijato':'')+'</small></div>'}).join('')+'</div><div class="board-footer">'+(c==='L'?'<div class="markers"><span>Neúspěchy</span>'+[1,2,3].map(x=>'<span class="marker '+(x<=v.tracker?'on':'')+'">'+x+'</span>').join('')+'</div><span class="board-note">3 → zákon</span>':'<span class="board-note">3 zákony → riziko zvolení Hitlera</span><span class="board-note">5 → veto</span>')+'</div></div>';
 return '<section class="board-table">'+line('L',5,[])+line('F',6,track(v.players.length))+'<div class="deck-info"><span>▤ Balík <b>'+v.deckCount+'</b></span><span>▤ Odloženo <b>'+v.discardCount+'</b></span></div>'+(v.F>=3?'<p class="tiny fas board-warning">Pozor: při zvolení Hitlera kancléřem hra končí.</p>':'')+'</section>'
}
function roleContent(v){
 const known=v.known.map(k=>esc(playerName(k.id))+' ('+roles[k.role]+')').join(', ');
 return '<div class="rolecard '+(v.role==='L'?'lib':'fas')+'"><p class="tiny role-kicker">TVÁ TAJNÁ ROLE</p>'+glyph(v.role==='L'?'peace':'lock')+'<strong>'+roles[v.role]+'</strong>'+(known?'<p class="tiny">Znáš: '+known+'</p>':v.role==='H'?'<p class="tiny">Neznáš své spoluhráče.</p>':'<p class="tiny">Ostatní role neznáš.</p>')+'</div>'
}
function roleUI(v){
 return '<section class="panel"><h2>Prohlédni si tajnou roli</h2>'+(roleOpen?roleContent(v)+btn('toggleRole','Skrýt roli','subtle','style="width:100%;margin-top:8px"'):'<div class="rolecard concealed">'+glyph('lock')+'<strong>?</strong><p class="muted">Ať se nikdo nedívá na tvůj telefon.</p>'+btn('toggleRole','Odhalit roli','primary')+'</div>')+(v.ready?'<p class="center muted" style="margin-top:12px">Potvrzeno. Čekáme na ostatní ('+v.readyCount+'/'+v.players.length+').</p>':btn('ready','Jsem připravený','primary','style="width:100%;margin-top:12px" '+(!roleOpen?'disabled':'')))+'</section>'
}
function selectUI(ids,a){return '<div class="selection">'+ids.map(id=>btn(a,esc(playerName(id)),'','data-id="'+esc(id)+'"')).join('')+'</div>'}
function phaseUI(v){
 const p=v.president===me,c=v.chancellor===me,alive=v.players.find(x=>x.id===me)?.alive;
 if(v.phase==='end')return '<section class="panel center"><h1 style="font-size:2rem" class="'+(v.winner==='L'?'lib':'fas')+'">'+(v.winner==='L'?'Vyhráli liberálové':'Vyhráli fašisté')+'</h1><p>'+esc(v.reason)+'</p><div class="grid">'+v.finalRoles.map(x=>'<div class="person"><span>'+esc(playerName(x.id))+'</span><b class="'+(x.role==='L'?'lib':'fas')+'">'+roles[x.role]+'</b></div>').join('')+'</div>'+(mode==='host'?btn('rematch','Nová hra se stejnou skupinou','primary','style="margin-top:12px;width:100%"'):'')+'</section>';
 if(v.phase==='roles')return roleUI(v);
 if(!alive)return '<section class="panel"><h2>Jsi vyřazený</h2><p class="muted">Sleduj průběh hry. Už nehlasuješ ani nenavrhuješ hráče.</p></section>';
 if(v.phase==='nominate')return '<section class="panel fade"><div class="eyebrow">Volba vlády</div><h2>'+ (p?'Vyber kancléře':esc(playerName(v.president))+' navrhuje kancléře')+'</h2>'+ (p?selectUI(v.eligible,'nominate'):'<p class="muted">Diskutujte, komu důvěřujete.</p>')+'</section>';
 if(v.phase==='vote')return '<section class="panel fade"><div class="eyebrow">Tajné hlasování</div><h2>'+esc(playerName(v.president))+' + '+esc(playerName(v.chancellor))+'</h2><p class="muted">Souhlasíš s touto vládou?</p>'+(v.voted?'<p>Hlas odevzdán ('+v.voteCount+'/'+v.players.filter(x=>x.alive).length+').</p>':'<div class="ballot-cards">'+btn('yes','<span>ANO</span><small>JA!</small>','ballot yes')+btn('no','<span>NE</span><small>NEIN!</small>','ballot no')+'</div>')+'</section>';
 if(v.phase==='result'){const r=v.lastVotes;return '<section class="panel fade"><div class="eyebrow">Výsledek hlasování</div><h2>'+(r.accepted?'Vláda zvolena':'Vláda odmítnuta')+' · '+r.yes+'/'+r.total+' ano</h2><div class="vote-result">'+Object.entries(r.ballots).map(([id,y])=>'<span class="vote-tag '+(y?'lib':'fas')+'">'+esc(playerName(id))+' '+(y?'✓':'×')+'</span>').join('')+'</div>'+(p?btn('continue','Pokračovat','primary','style="width:100%;margin-top:10px"'):'<p class="tiny muted">Čekáme na prezidenta.</p>')+'</section>'}
 if(v.phase==='president')return '<section class="panel fade"><div class="eyebrow">Tajný výběr zákonů</div><h2>'+ (p?'Odlož jeden zákon':esc(playerName(v.president))+' vybírá zákony')+'</h2>'+(p?'<div class="cards">'+v.hand.map((x,i)=>tile(x,i,'discard')).join('')+'</div><p class="tiny muted">Zbývající dva zákony dostane kancléř.</p>':'<p class="muted">Prezident tajně odloží jednu ze tří karet.</p>')+'</section>';
 if(v.phase==='chancellor')return '<section class="panel fade"><div class="eyebrow">Tajný výběr zákona</div><h2>'+(c?'Vyber zákon k přijetí':esc(playerName(v.chancellor))+' přijímá zákon')+'</h2>'+(c?'<div class="cards two">'+v.hand.map((x,i)=>tile(x,i,'enact')).join('')+'</div>'+(v.canVeto?btn('veto','Navrhnout veto','subtle','style="width:100%"'):''):'<p class="muted">Kancléř vybere jeden ze dvou zákonů.</p>')+'</section>';
 if(v.phase==='veto')return '<section class="panel fade"><h2>Kancléř navrhl veto</h2>'+(p?'<div class="actions">'+btn('vetoy','Přijmout veto','good')+btn('veton','Odmítnout','bad')+'</div>':'<p class="muted">Prezident rozhoduje, zda zahodí všechny zákony.</p>')+'</section>';
 if(v.phase==='power')return '<section class="panel fade"><div class="eyebrow">Prezidentská pravomoc</div><h2>'+powers[v.power]+'</h2>'+(p?(v.power==='peek'?btn('peek','Tajně nahlédnout do balíčku','primary'):selectUI(v.targets,'target')):'<p class="muted">Rozhoduje prezident '+esc(playerName(v.president))+'.</p>')+'</section>';
 if(v.phase==='private')return '<section class="panel"><h2>'+powers[v.power]+'</h2>'+(p?(v.privateResult?.cards?'<div class="cards">'+v.privateResult.cards.map(x=>'<div class="card '+x+'"><span class="card-kicker">ZÁKON</span>'+glyph('law')+'<span class="card-name">'+(x==='L'?'Liberální':'Fašistický')+'</span></div>').join('')+'</div>':'<p>'+esc(playerName(v.privateResult.target))+': <b class="'+(v.privateResult.party==='L'?'lib':'fas')+'">'+(v.privateResult.party==='L'?'Liberální':'Fašistická')+' strana</b></p>')+btn('continue','Skrýt a pokračovat','primary','style="width:100%"'):'<p class="muted">Prezident si prohlíží tajnou informaci.</p>')+'</section>';
 return ''
}
function gameUI(v){
 const wait=mode==='host'?paused():guestPaused||!hostLink||Date.now()-lastServer>18000;
 return top('Kolo '+v.round+' · '+code)+boards(v)+(wait&&v.phase!=='end'?'<div class="waiting">Čekáme na návrat připojení. Hra je zachována.'+(mode==='guest'?'<div class="actions" style="margin-top:8px">'+btn('retry','Znovu připojit')+btn('scanresume','QR')+'</div>':btn('offer','Obnovit hráče přes QR','subtle'))+'</div>':'')+'<div id="phase" '+(wait&&v.phase!=='end'?'inert':'')+'>'+phaseUI(v)+'</div><section class="panel"><h3>Hráči</h3><div class="grid">'+v.players.map(x=>'<div class="person '+(x.id===v.president?'current ':'')+(!x.alive?'dead':'')+'"><span>'+esc(x.name)+(x.id===me?' (ty)':'')+'</span>'+(x.id===v.president?'<b class="badge">P</b>':'')+(x.id===v.chancellor?'<b class="badge">K</b>':'')+(!roster.find(p=>p.id===x.id)?.connected?'<b class="fas">○</b>':'')+'</div>').join('')+'</div></section>'+(v.phase!=='roles'&&v.phase!=='end'?'<section class="panel"><div class="role-mini"><span class="tiny muted">Tvoje tajná role</span>'+btn('toggleRole',roleOpen?'Skrýt':'Zobrazit','subtle')+'</div>'+(roleOpen?roleContent(v):'')+'</section>':'')+'<details class="panel" id="history"><summary>Průběh hry</summary><ul class="log">'+v.history.slice().reverse().map(x=>'<li>Kolo '+x.round+': '+esc(x.text)+'</li>').join('')+'</ul></details>'+footer()
}
function render(){
 // Don't steal input focus or reflow the home screen during asynchronous status.
 const open=$('history')?.open;
 if(screen&&screen.phaseId!==lastPhase){roleOpen=false;lastPhase=screen.phaseId}
 root.innerHTML=mode==='home'?homeUI():screen?gameUI(screen):lobbyUI();
 if(open&&$('history'))$('history').open=true;
 if(busy&&$('phase'))$('phase').inert=true;
}
function qrReset(){camera?.stop();camera=null;$('qrCanvas').hidden=true;$('qrVideo').hidden=true;$('qrValue').hidden=true;$('qrUse').hidden=true;$('qrValue').value='';qrDesc=null}
function qrShow(desc,text){qrReset();qrDesc=desc;$('qrText').textContent=text;try{drawCode($('qrCanvas'),desc.qr||desc.text);$('qrCanvas').hidden=false}catch{};if(!$('qrDialog').open)$('qrDialog').showModal()}
async function offer(){
 if(!net||mode!=='host')return;
 qrStep='host-wait';qrReset();$('qrText').textContent='Připravuji místní spojení…';$('qrDialog').showModal();
 try{const desc=await net.offer(code);qrShow(desc,'Hráč naskenuje tento QR kód, potom ty naskenuj jeho odpověď.')}catch(e){$('qrText').textContent=e.message}
}
function scanning(step){
 qrReset();qrStep=step;$('qrText').textContent='Naskenuj QR kód ze zařízení druhého hráče.';if(!$('qrDialog').open)$('qrDialog').showModal();scan()
}
async function scan(){
 camera?.stop();$('qrCanvas').hidden=true;$('qrVideo').hidden=false;
 try{const cam=camera=new QRCamera($('qrVideo'));await cam.open();if(camera!==cam)return;await cam.scan(t=>acceptQR(t))}catch(e){$('qrText').textContent=e.message+' Můžeš také vložit textový kód.';$('qrVideo').hidden=true}
}
async function acceptQR(t){
 camera?.stop();camera=null;$('qrVideo').hidden=true;
 try{
  if(qrStep==='host-wait'){await net.finish(t);$('qrText').textContent='Čekám na přímé spojení…';return}
  if(qrStep==='guest-start'||qrStep==='guest-resume'){
   if(net)net.stop();mode='guest';hostLink=null;net=network();
   const desc=await net.answer(t);code=net.code;token=getToken(code);lastServer=Date.now();qrStep='guest-answer';qrShow(desc,'Ukaž tento QR zakladateli hry. Po jeho naskenování se připojíš.');render();
  }
 }catch(e){$('qrText').textContent=e.message;showError(e.message)}
}
root.addEventListener('input',e=>{if(e.target.id==='nick'){nick=e.target.value;put('nick',nick)}});
root.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');if(!b||b.disabled)return;
 const a=b.dataset.act,id=b.dataset.id;
 if(a==='rules'){$('rules').showModal();return}
 if(a==='host')return newHost();
 if(a==='join')return join($('joinCode').value.trim());
 if(a==='scanjoin'){if(readName())scanning('guest-start');return}
 if(a==='scanresume')return scanning('guest-resume');
 if(a==='offer')return offer();
 if(a==='leave')return leave();
 if(a==='start')return start();
 if(a==='remove'){roster=roster.filter(p=>p.id!==id||p.connected);broadcast();return}
 if(a==='rematch')return rematch();
 if(a==='retry'){if(!hostLink&&!net.recoverGuest()) {net.stop();net=network();try{net.online('guest',code,{resume:true})}catch(e){setStatus(e.message)}}return}
 if(a==='toggleRole'){roleOpen=!roleOpen;render();return}
 if(a==='ready'){roleOpen=false;act('ready');return}
 if(a==='nominate'||a==='target')return act(a,{target:id});
 if(a==='yes'||a==='no')return act('vote',{yes:a==='yes'});
 if(a==='vetoy'||a==='veton')return act('vetoReply',{yes:a==='vetoy'});
 if(a==='discard'||a==='enact')return act(a,{index:Number(b.dataset.index)});
 if(a==='peek'||a==='continue'||a==='veto')return act(a)
});
document.querySelectorAll('[data-close]').forEach(x=>x.onclick=()=>$(x.dataset.close).close());
$('qrDialog').addEventListener('close',()=>{camera?.stop();camera=null});
$('qrScan').onclick=scan;$('qrCopy').onclick=async()=>{if(!qrDesc)return;try{await navigator.clipboard.writeText(qrDesc.text);$('qrText').textContent='Kód zkopírován.'}catch{$('qrValue').hidden=false;$('qrValue').value=qrDesc.text;$('qrValue').select()}};
$('qrPaste').onclick=()=>{$('qrValue').hidden=false;$('qrUse').hidden=false;$('qrValue').focus()};
$('qrUse').onclick=()=>acceptQR($('qrValue').value.trim());
setInterval(()=>{
 if(!net)return;
 if(mode==='host'){
   let changed=false;for(const p of roster){if(p.id!==me&&p.connected&&Date.now()-p.last>20000){p.connected=false;changed=true}}
   if(changed)broadcast();
 }else if(mode==='guest'){
   if(hostLink){net.send(hostLink,{type:'presence'});if(Date.now()-lastServer>18000){busy=false;status='Zakladatel neodpovídá.';render()}}
   else net.recoverGuest()
 }
},4000);
document.addEventListener('visibilitychange',()=>{if(document.hidden){roleOpen=false;camera?.stop();camera=null;render()}else if(net&&mode==='guest'&&!hostLink)net.recoverGuest()});
window.addEventListener('beforeunload',e=>{if(screen&&screen.phase!=='end'){e.preventDefault();e.returnValue=''}});
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).catch(()=>{});
render();
