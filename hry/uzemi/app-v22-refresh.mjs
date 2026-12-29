import {RealTime,RT,recruitmentInterval} from './realtime-v22.mjs';
import {factionColors,biomeFor,MAPS,generateMap,neighbors,ownArea,validDest,validateOrders,resolve,ranking,botOrders,dist,baseGoal,disconnectPlayer,raceLevel,raceSupplied,minimumOrderTroops,tileDefense,recruitAmount} from './engine-v22.mjs';
import {Network,roomCode,FIVE} from './net-v22.mjs';
import {HostHandoff} from './host-handoff-v22.mjs';
import {drawCode,QRCamera} from './qr.mjs';
import {orderKind,draftTotals,orderLimit,changeOrderAmount} from './order-planning-v21.mjs';
import {roundStats,standings,renderStatistics} from './stats-v21.mjs';
import {replayEvents} from './replay.mjs';
import {renderReplayMap,replayTiming,replayView,cancelReplayCamera,previewBudget} from './replay-map-v22.mjs';
import {RACES,raceId,raceName,baseArt} from './races.mjs';
import {RACE_LEVEL_NAMES,powerText} from './race-powers-v21.mjs';
import {addMapArt,artTypes,sprite,mapLegend,troops,troopGroups,racePreview} from './map-art.mjs';
const $=id=>document.getElementById(id), E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e},SVG='http://www.w3.org/2000/svg',S=(tag,attrs={})=>{const el=document.createElementNS(SVG,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const str=(id)=>$(id).value, trimName=v=>String(v||'Hráč').trim().slice(0,24)||'Hráč', safeStore=(k,v)=>{try{localStorage.setItem(k,v)}catch{}}, getStore=k=>{try{return localStorage.getItem(k)}catch{return null}};
let mode='home',role='local',net=null,code='',roster=[],state=null,me=0,draft=[],orders={},readySet=new Set(),deadline=0,roundStart=0,locked=false,selected=null,zoom=1,screen='home',remoteId=null,localPlayers=[],localIndex=0,localReports={},camera=null,qrOutput='',qrStage='',qrGeneratedId=0,animationTimer=null,settling=false,theme=getStore('bernio-uzemi-theme')==='light'?'light':'dark';
let syncPending=new Map(),syncRound=0,syncStarted=0,syncLast=0,guestSync=0,waitingSync=false;
const PRESENCE_INTERVAL=2000,PRESENCE_TIMEOUT=15000,SYNC_TIMEOUT=18000,RETURN_GRACE=90000;
const absent=new Map(),autoReady=new Set();
let guestToken=null,resuming=false,resumeSince=0,lastResumeAttempt=0,guestOnline=false,leaving=false;
const validToken=t=>typeof t==='string'&&/^[0-9a-f-]{36}$/i.test(t);
const activeGame=()=>!!state&&!state.finished&&screen==='game';
function connectionMsg(t=''){$('connectionMessage').textContent=t;$('connectionMessage').hidden=!t}
function updateConnectionMsg(){if(hostTransfer.active){connectionMsg('Předávám řízení hry…');return}if(role==='host')connectionMsg(absent.size?[...absent.keys()].map(i=>roster[i]?.name).filter(Boolean).join(', ')+' · čeká na návrat': '');else if(role==='guest')connectionMsg(resuming?'Obnovuji spojení s hrou…':'')}
function beginResume(){
 if(!resuming){resuming=true;resumeSince=performance.now();lastResumeAttempt=0}
 if(state){locked=true;resetOrderEditor();renderGame()}updateConnectionMsg();
}
function requestResume(){
 if(hostTransfer.active||role!=='guest'||!guestToken||hostVersion<22||!net||!activeGame())return;
 beginResume();
 if(remoteId)net.send(remoteId,{type:'resume',token:guestToken});
 else if(guestOnline)recoverOnline();
 lastResumeAttempt=performance.now();
}
function suspendSignal(){if(activeGame()&&role!=='local'&&net){const ids=role==='host'?roster.filter(p=>p.link&&!p.offline).map(p=>p.link):remoteId?[remoteId]:[];for(const id of ids)net.send(id,{type:'presence',away:document.hidden})}}
function wakeGame(){
 if(!activeGame()||hostTransfer.active)return;
 // A return is not a departure. Give sleeping peers time to answer and
 // request the authoritative view, without resetting a live round.
 const now=performance.now(),gap=netTickLast?Math.max(0,now-netTickLast-6000):0;for(const id of peerSeen.keys())peerSeen.set(id,now);for(const [i,t] of absent)absent.set(i,t+gap);if(resuming)resumeSince+=gap;
 netTickLast=now;presenceLast=0;if(waitingSync&&role==='host')syncStarted=now;
 suspendSignal();
 if(role==='guest'&&hostVersion>=22)requestResume();
 if(role==='local')renderGame();
}
function guardUnload(e){if(!activeGame())return;saveCheckpoint();e.preventDefault();e.returnValue=''}
function protectGame(on){document.documentElement.classList.toggle('game-active',on);if(on){window.addEventListener('beforeunload',guardUnload);if(!history.state?.uzemiGame)history.pushState({...(history.state||{}),uzemiGame:true},'',location.href)}else{window.removeEventListener('beforeunload',guardUnload);if(history.state?.uzemiGame){const h={...history.state};delete h.uzemiGame;history.replaceState(h,'',location.href)}}}
window.addEventListener('keydown',e=>{if(activeGame()&&(e.key==='F5'||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='r'))){e.preventDefault();gameMsg('Rozehraná hra. Ukončení najdeš v nabídce ☰.')}});
window.addEventListener('popstate',()=>{if(activeGame()){protectGame(true);openDialog('gameMenuDialog')}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspendSignal();else wakeGame()});
window.addEventListener('pageshow',e=>{if(e.persisted)wakeGame()});
window.addEventListener('online',()=>{if(!document.hidden)wakeGame()});
let departureTimer=null;
let peerSeen=new Map(),presenceLast=0,netTickLast=0,hostVersion=0,lastSync=null,departureRevision=0,departureSeen=0;
let readyToggleSupported=false,readyPending=null,readySeq=0,readyReceived={};
let suppressTapUntil=0,boardPointer=false,boardRefresh=false;
let live=null,liveFlights=[],liveNext=0,liveSeq=0,liveAck=0,livePending=false,liveVersion=0,liveSeen=0,liveUnread=0,liveFlashes=new Map();
const isLive=()=>state?.settings.pace==='live';
function resetLive(){live=null;liveFlights=[];liveNext=0;liveSeq=liveAck=liveVersion=liveSeen=0;livePending=false;liveUnread=0;liveFlashes.clear()}
const timeLabel=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
function recordLiveStats(force=false){
 const elapsed=state.live.elapsed,old=statsHistory.at(-1);
 if(old?.round===elapsed||!force&&elapsed%RT.history!==0)return;
 const snapshot=roundStats(state,elapsed);
 snapshot.live=true;snapshot.players.forEach((p,i)=>{p.made=state.live.production[i]-(old?.players[i]?.cumulativeMade||0);p.cumulativeMade=state.live.production[i]});
 statsHistory.push(snapshot);
}
function reportLive(r,played){
 if(!r||!(r.battles?.length||r.neutralized?.length||r.stranded||r.eliminated))return;
 archiveReport(r,played,me,JSON.parse(JSON.stringify(state)));updateReportPicker();liveUnread++;for(const b of r.battles||[])liveFlashes.set(b.id,state.live.elapsed+3);
 gameMsg(r.lost.length?'Ztráta území: '+r.lost.length+' · Střety v nabídce':r.won.length?'Dobytá území: '+r.won.length+' · Střety v nabídce':'Střet · Podrobnosti v nabídce');
}
function applyLiveUpdate(flights,report,played,ack){
 liveFlights=flights||[];
 if(ack!==undefined&&ack>=liveSeq){liveAck=ack;livePending=false}
 locked=state.finished||!!state.players[me]?.eliminated;
 if(selected){const b=selectedBatch();if(!b)selected=null;else selected.n=Math.min(selected.n,b.max)}
 recordLiveStats(state.finished);reportLive(report,played);renderGame();
 if(state.finished&&!$('reportDialog').open&&!replayActive())showRank(true);
}
function broadcastLive(reports=null,played=state.live.elapsed,notice=null){
 const version=++liveVersion;state=live.state;
 applyLiveUpdate(live.personal(me),reports?.[me],played,live.seq[me]);
 if(role==='host')for(const [i,p] of roster.entries())if(p.link&&!p.offline)net.send(p.link,{type:'liveUpdate',version,state,flights:live.personal(i),report:reports?.[i],played,ack:live.seq[i],notice});
}
function launchLive(from,to,n){
 if(hostTransfer.active||locked||resuming||livePending)return;
 selected=null;const order={from,to,n};
 if(role==='guest'){
  const seq=liveSeq+1;if(!net.send(remoteId,{type:'liveCommand',seq,orders:[order]})){gameMsg('Rozkaz se nepodařilo odeslat.');renderGame();return}
  liveSeq=seq;livePending=true;renderGame();
 }else {const ok=live.command(me,++liveSeq,[order]);broadcastLive();gameMsg(ok?'Jednotky vyrazily.':'Rozkaz už není platný nebo je na cestě příliš mnoho skupin.')}
}
function tickLive(){
 if(hostTransfer.active||role==='guest'||!live||waitingSync||state.finished)return;
 // One shared monotonic host clock, integral-second arrival buckets.
 const now=performance.now();if(now<liveNext)return;
 // No burst of skipped gameplay after a suspended host tab.
 liveNext=now-liveNext>1500?now+1000:liveNext+1000;
 const r=live.advance();if(r)broadcastLive(r.reports,r.played);
}

let draftHistory=[],editingOrder=null,toastTimer=null,orderListLength=0,boardAspect=1;
let lastReport=null,replay=null,reportArchive=new Map(),statsHistory=[];
function forgetReport(){stopReplay();hideBattleReplay();lastReport=null;replay=null;$('replayBtn').hidden=true}
function resetRecords(){forgetReport();reportArchive.clear();statsHistory=[]}
function recordStats(snapshot,round){if(!snapshot||!Number.isInteger(round)||round<0||statsHistory.some(s=>s.round===round))return;statsHistory.push(roundStats(snapshot,round))}
function archiveReport(r,played,player,snapshot){
 if(!r||!Number.isInteger(played))return null;
 const history=reportArchive.get(player)||[];
 const existing=history.find(e=>e.played===played);if(existing)return existing;
 const entry={report:r,played,player,state:snapshot};history.push(entry);if(history.length>20)history.shift();reportArchive.set(player,history);return entry;
}
function updateReportPicker(){
 const entries=[...(reportArchive.get(me)||[])];if(lastReport?.player===me&&!entries.some(e=>e.played===lastReport.played))entries.unshift(lastReport);
 for(const [id,label] of [['reportRound','reportRoundLabel'],['summaryRound','summaryRoundLabel']]){
  const select=$(id);select.replaceChildren();
  for(const entry of [...entries].reverse()){const option=E('option',isLive()?'Čas '+timeLabel(entry.played):'Kolo '+entry.played);option.value=entry.played;select.append(option)}
  if(lastReport?.player===me)select.value=String(lastReport.played);
  $(label).hidden=entries.length<=1;
 }
 $('replayBtn').hidden=!entries.length;
}

function rememberDraft(){draftHistory.push(draft.map(o=>({...o})));if(draftHistory.length>100)draftHistory.shift()}
function undoDraft(){if(locked||!state||state.finished||!draftHistory.length)return;draft=draftHistory.pop();selected=null;gameMsg('Poslední úprava vrácena.');changeDraft()}
const types=new Set(artTypes), labels={base:'Základna',barracks:'Kasárna',village:'Osada',fort:'Pevnost',mountain:'Hory',tunnel:'Tunel',plain:'Políčko',ruins:'Zničená základna'};
const coord=id=>{const c=state?.cells[id];return c?String.fromCharCode(65+c.q+state.settings.size)+(c.r+state.settings.size+1):id};
const pname=p=>p<0?'Neutrální':state?.players[p]?.name||roster[p]?.name||'Hráč';
const profile=trimName(getStore('bernio-uzemi-name')||'Hráč');$('name').value=profile;
let preferredRace=raceId(getStore('bernio-uzemi-race')),racePickerTarget=null;
function raceChip(el,race,color,label){
 el.replaceChildren(racePreview(race,color),racePreview(race,color,'base'),E('span',label||raceName(race)));el.dataset.race=raceId(race);
}
function setPreferredRace(race){preferredRace=raceId(race);safeStore('bernio-uzemi-race',preferredRace);raceChip($('raceHome'),preferredRace,'#2dd4bf','Rasa: '+raceName(preferredRace))}
setPreferredRace(preferredRace);
$('raceHome').onclick=()=>openRacePicker(null);
const lobbyRaceLevel=()=>str('pace')==='live'||(str('goal')==='bases'&&str('raceLevel')==='1')?0:Number(str('raceLevel'))||0;
const raceLimits={
 human:'Bonus jen v základně; žádný zvláštní bonus v boji.',
 elf:'Jen vlastní průchozí pole a dostatečně velká skupina.',
 skeleton:'Obnova v základně, ne na bojišti; platí limit.',
 orc:'Bonus síly není další skutečný voják.',
 goblin:'Bonus dobytí platí jen pro uvedené typy polí.',
 dwarf:'Obranný bonus na vlastních polích, ne při útoku.',
 golem:'Záchrana jednotky sama nezmění porážku na vítězství.',
 lizard:'Bonus jen v osadě se stanovenou posádkou.',
 frost:'Bonus jen v pevnosti se stanovenou posádkou.',
 demon:'Bez zvláštního bonusu při obraně nebo běžném přesunu.'
};
function raceDetails(id,lvl,goal){return lvl?{advantage:powerText(id,lvl,goal),limit:raceLimits[id]||'Bonus pouze při spojení se základnou.'}:{advantage:'Všechny rasy mají stejná pravidla.',limit:'Bez zvláštních schopností a nevýhod.'}}
function fillRaceHelp(lvl,goal='rounds'){
 const list=$('raceHelpList');list.replaceChildren();if(!lvl)return;
 for(const [id,r] of Object.entries(RACES)){const el=E('article',null,'race-help-row');el.append(racePreview(id,'#69e0c3'),E('strong',r.name),E('span',raceDetails(id,lvl,goal).advantage+' Omezení: '+raceDetails(id,lvl,goal).limit));list.append(el)}
}
function openRacePicker(i){
 const p=i===null?null:roster[i];if(i!==null&&!p)return;racePickerTarget=i===null?null:p;
 const lvl=p?lobbyRaceLevel():2; $('raceIntro').textContent=lvl?(p?'Úroveň '+lvl+' · schopnosti platí pouze na zásobovaném území.':'Ukázka silných schopností (úroveň 2). Zakladatel hry je může zapnout pouze ve hře na kola.'):'Schopnosti vypnuté. Rasy se liší jen vzhledem.';const selectedRace=p?raceId(p.race):preferredRace,color=p?factionColors(roster,str('teamMode')==='team')[i]:'#2dd4bf';
 $('raceTitle').textContent=p?'Rasa · '+p.name:'Vyber rasu';const grid=$('raceGrid');grid.replaceChildren();
 for(const [id,r] of Object.entries(RACES)){
   const btn=E('button',null,'race-option'+(id===selectedRace?' chosen':''));btn.dataset.race=id;btn.setAttribute('aria-pressed',String(id===selectedRace));btn.setAttribute('aria-label',r.name);
   const art=E('div',null,'race-option-art');art.append(racePreview(id,color),racePreview(id,color,'base'));
   btn.append(art,E('strong',r.name),E('small',r.unit+' · '+r.base));const details=raceDetails(id,lvl,p?str('goal'):'rounds');btn.append(E('small','Výhoda: '+details.advantage,'race-power'),E('small','Omezení: '+details.limit,'race-limit'));
   btn.onclick=()=>chooseRace(id);grid.append(btn);
 }
 openDialog('raceDialog');
}
function chooseRace(id){
 const race=raceId(id),p=racePickerTarget;closeDialog('raceDialog');racePickerTarget=null;
 if(p===null){setPreferredRace(race);return}
 // The lobby is rendered from fresh host snapshots. Resolve the index at
 // selection time; only the person's own seat or a local/bot seat is editable.
 let i=roster.indexOf(p);if(i<0){if(role==='guest'&&roster[me]?.name===p.name)i=me;else return}
 if(state)return;
 if(role==='guest'){if(i!==me||!remoteId)return;setPreferredRace(race);roster[i].race=race;if(!net.send(remoteId,{type:'race',race})){status('Výběr rasy se nepodařilo odeslat. Zkus to znovu.')}renderLobby()}
 else{if(roster[i]?.link)return;roster[i].race=race;if(i===0)setPreferredRace(race);renderLobby();publishLobby()}
}

function setTheme(){document.documentElement.dataset.theme=theme;$('theme').textContent=theme==='dark'?'☀':'☾';safeStore('bernio-uzemi-theme',theme)}
setTheme();$('theme').onclick=()=>{theme=theme==='dark'?'light':'dark';setTheme();if(state)renderBoard()};
function show(name){screen=name;protectGame(name==='game'&&!!state&&!state.finished);document.body.classList.toggle('playing',name==='game');for(const id of ['home','lobby','game'])$(id).hidden=id!==name}
function openDialog(id){const el=$(id);if(!el.open)el.showModal()}
function closeDialog(id){if($(id).open)$(id).close()}
document.querySelectorAll('[data-close]').forEach(e=>e.onclick=()=>closeDialog(e.dataset.close));
function helpMetric(node,kind,n,tail=''){
 const row=E('span',null,'help-metric '+kind);
 row.setAttribute('aria-label',(kind==='defense'?'Obrana '+n:'Posily: plus '+n+' vojáků')+(tail?' '+tail:''));
 const icons=E('span',null,'metric-icons');icons.setAttribute('aria-hidden','true');
 if(kind==='recruits')icons.append(E('strong','+','metric-plus'));
 for(let i=0;i<n;i++){
  if(kind==='defense'){const svg=S('svg',{viewBox:'0 0 24 24',class:'shield-icon','aria-hidden':'true'});svg.append(S('path',{d:'M12 2.5 21 6v6.2C21 17 16.4 20.3 12 22 7.6 20.3 3 17 3 12.2V6Z',fill:'#e5b967',stroke:'#674d2a','stroke-width':'1.4'}),S('path',{d:'M12 4.5v15.3',stroke:'#fff3ce','stroke-width':'1.5','stroke-linecap':'round'}));icons.append(svg)}
  else icons.append(racePreview('human','#6bd4b6'))
 }
 row.append(icons,E('span',kind==='defense'?'obrana '+n:tail,'metric-label'));node.append(row)
}
function renderTileMetrics(c){
 const node=$('tileMetrics');node.replaceChildren();
 if(!c||c.type==='mountain'){node.append(E('small','Neprůchodné pole'));return}
 helpMetric(node,'defense',tileDefense(state,c));
 if(c.type==='base'&&!baseGoal(state))node.append(E('small','Nedobytná na body','tile-metric-note'));
 const interval=isLive()?recruitmentInterval(state,c):0,amount=isLive()?Number(interval>0):c.owner>=0?recruitAmount(state,c):c.type==='base'?3:['barracks','village'].includes(c.type)?1:0;
 if(amount>0){helpMetric(node,'recruits',amount,isLive()?'/ '+interval+' s':'/ kolo');if(c.owner<0)node.append(E('small','Po dobytí','tile-metric-note'))}
 else node.append(E('small','Bez posil','tile-metric-note'));
}
function renderBuildingMetrics(settings){
 const liveMode=settings?.pace==='live';
 for(const [id,n] of [['baseDefenseIcons',3],['barracksDefenseIcons',1],['villageDefenseIcons',1],['fortDefenseIcons',2],['plainDefenseIcons',1]]){
  const node=$(id);node.replaceChildren();helpMetric(node,'defense',n)
 }
 for(const [id,n,seconds] of [['baseEffect',3,8],['barracksEffect',1,24],['villageEffect',1,24]]){
  const node=$(id);node.replaceChildren();
  if(!settings||!liveMode)helpMetric(node,'recruits',n,'/ kolo');
  if(!settings)node.append(E('span','nebo','metric-or'));
  if(!settings||liveMode)helpMetric(node,'recruits',1,'/ '+seconds+' s')
 }
}
function openHelp(){
 const settings=state?.settings||(screen==='lobby'?readSettings():null),liveMode=settings?.pace==='live',bases=settings?.goal==='bases';
 mapLegend(document.querySelector('.legend'));
 const lvl=settings?raceLevel({settings}):2;$('raceHelp').hidden=!!settings&&!lvl;$('raceHelpTitle').textContent=settings?'Rasové schopnosti – úroveň '+lvl+(bases?' · základny':' · body'):'Rasové schopnosti (volitelné v kolové hře)';fillRaceHelp(lvl,settings?.goal||'rounds');const own=$('myRaceHelp');own.hidden=!state||!lvl;if(state&&lvl){own.textContent=raceName(state.players[me]?.race)+': '+powerText(raceId(state.players[me]?.race),lvl,state.settings.goal)}
 $('legacyEasyProduction').hidden=!state?.settings.easyTraining;
 $('turnRules').hidden=!!liveMode;$('liveRules').hidden=!!settings&&!liveMode;
 renderBuildingMetrics(settings);$('baseDefenseLegend').hidden=false;
 $('baseDefenseLegend').textContent=!settings?'Při hře na body je nedobytná.':bases?'Zničením hradu vypadává jeho hráč.':'Při hře na body je nedobytná.';
 $('ruinsLegend').hidden=!!settings&&!bases;
 const goal=settings?(bases?'Dobytí základen':liveMode?'Body po '+settings.minutes+' min':'Body po '+settings.rounds+' kolech'):'';
 const sizes={4:'Malá',5:'Střední',6:'Velká',8:'Obrovská'},team=state?state.players.some(p=>p.team>0):settings?.teamMode==='team';
 $('helpGoal').hidden=!settings;
 if(settings)$('helpGoal').textContent=(liveMode?'Reálný čas':'Na kola')+' · '+goal+' · '+(team?'Týmy':'Všichni proti všem')+' · '+MAPS[settings.map]+' ('+(sizes[settings.size]||settings.size)+') · '+(state?.players.length||roster.length)+' hráčů · Start: '+settings.start+' vojáků'+(!liveMode?' · '+(settings.limit?'Limit '+settings.limit+' s/kolo':'Bez časového limitu'):'');
 openDialog('rulesDialog');$('rulesDialog').scrollTop=0;
}
$('rulesBtn').onclick=openHelp;
$('gameMenu').onclick=()=>{if(state)openDialog('gameMenuDialog')};
$('gameHelp').onclick=()=>{closeDialog('gameMenuDialog');openHelp()};
$('gameTheme').onclick=()=>{$('theme').click();closeDialog('gameMenuDialog')};
function goalText(){if(isLive())return baseGoal(state)?'Cíl: zničit soupeřovy základny.':'Cíl: nejvíce bodů po '+state.settings.minutes+' minutách.';return baseGoal(state)?'Cíl: zničit soupeřovy základny.':'Cíl: získat nejvíc bodů po '+state.settings.rounds+' kolech (střed 2, jiná pole 1).'}

function error(t){$('lobbyError').textContent=t||''}
function status(t){$('networkStatus').textContent=t||''}
function gameMsg(t){const el=$('gameMessage');clearTimeout(toastTimer);el.textContent=t||'';el.hidden=!t;toastTimer=setTimeout(()=>{el.hidden=true},3800)}
function departureMsg(t){const el=$('departureMessage');clearTimeout(departureTimer);el.textContent=t;el.hidden=!t;departureTimer=setTimeout(()=>{el.hidden=true},7000)}
function currentName(){const n=trimName(str('name'));safeStore('bernio-uzemi-name',n);return n}
function cleanUp(){forgetCheckpoint();leaving=true;hostTransfer.reset();absent.clear();autoReady.clear();guestToken=null;resuming=false;resumeSince=lastResumeAttempt=0;guestOnline=false;connectionMsg();closeDialog('leaveDialog');clearTimeout(departureTimer);$('departureMessage').hidden=true;peerSeen.clear();presenceLast=netTickLast=hostVersion=departureRevision=departureSeen=0;lastSync=null;boardPointer=boardRefresh=false;resetLive();editingOrder=null;orderListLength=0;closeDialog('orderDialog');closeDialog('gameMenuDialog');closeDialog('rulesDialog');clearTimeout(toastTimer);$('gameMessage').hidden=true;resetRecords();syncPending.clear();syncRound=guestSync=0;waitingSync=false;readyToggleSupported=false;readyPending=null;readySeq=0;readyReceived={};net?.stop();net=null;stopCamera();closeDialog('qrDialog');closeDialog('raceDialog');racePickerTarget=null;closeDialog('reportDialog');closeDialog('rankDialog');closeDialog('handoffDialog');clearInterval(animationTimer);state=null;draft=[];draftHistory=[];orders={};readySet.clear();deadline=0;settling=false;locked=false;selected=null;remoteId=null;roster=[];mode='home';show('home');leaving=false}
function readSettings(){return {pace:str('pace'),minutes:+str('liveMinutes'),goal:str('goal'),map:str('map'),size:+str('size'),rounds:Math.max(3,Math.min(50,+str('rounds')||12)),limit:+str('limit'),start:Math.max(2,Math.min(20,+str('start')||5)),teamMode:str('teamMode'),raceLevel:lobbyRaceLevel()}}
function applySettings(s){$('pace').value=s.pace||'rounds';$('liveMinutes').value=String(s.minutes||15);$('goal').value=s.goal||'rounds';$('raceLevel').value=String(s.raceLevel===1||s.raceLevel===2?s.raceLevel:0);for(const k of ['goal','map','size','rounds','limit','start','teamMode'])if(s[k]!==undefined)$(k).value=String(s[k])}
function rosterPublic(){return roster.map(({name,kind,level,team,race,offline,link,rulesVersion},id)=>({id,name,kind,level,team,race:raceId(race),offline:!!offline,rulesVersion:kind==='human'?(link?(Number(rulesVersion)||0):22):null}))}
function publishLobby(){if(role==='host')for(const [id,p] of roster.entries())if(p.link)net.send(p.link,{type:'lobby',code,roster:rosterPublic(),settings:readSettings(),me:id,hostVersion:22})}
function renderLobby(){
  const realtime=str('pace')==='live',byBases=str('goal')==='bases';$('goal').options[0].textContent=realtime?'Časový limit hry':'Počet kol';$('roundCountLabel').hidden=byBases||realtime;$('turnLimitLabel').hidden=realtime;$('liveDurationLabel').hidden=byBases||!realtime;$('raceLevelLabel').hidden=realtime;$('raceBaseNote').hidden=realtime||!byBases;$('raceLevel').querySelector('[value="1"]').disabled=byBases;if(byBases&&str('raceLevel')==='1')$('raceLevel').value='0';$('lobbyGoal').textContent=(realtime?'Reálný čas · ':'Na kola · ')+(byBases?'Cíl: zničit soupeřovy základny':realtime?'Cíl: nejvíc bodů po '+str('liveMinutes')+' min':'Cíl: získat nejvíce bodů po stanoveném počtu kol');
  if(!realtime)$('lobbyGoal').textContent+=' · Rasy: '+RACE_LEVEL_NAMES[lobbyRaceLevel()];
  show('lobby');$('lobbyKind').textContent=role==='local'?'MÍSTNÍ HRA':'MÍSTNOST';$('lobbyTitle').textContent=role==='guest'?'Čekání na zakladatele':'Příprava hry';$('hostSettings').hidden=role==='guest';$('codeBox').hidden=role==='local'||!code;
  $('roomCode').textContent=code;$('offerQR').hidden=role!=='host';$('copyCode').hidden=role==='guest';$('guestQR').hidden=role!=='guest'||!!remoteId||resuming;$('addHuman').hidden=role!=='local'||realtime;
  $('addBot').disabled=roster.length>=12;$('addHuman').disabled=roster.length>=12;$('startGame').disabled=roster.length<2;
  const list=$('playersList');list.replaceChildren();const colors=factionColors(roster,str('teamMode')==='team');
  roster.forEach((p,i)=>{
    const row=E('div',null,'player'),dot=E('span',null,'dot');dot.style.background=colors[i];row.append(dot);
    const n=E('div',(str('teamMode')==='team'?(i+1)+'. ':'')+p.name,'player-name');const version=role==='guest'?Number(p.rulesVersion)||(i===0?hostVersion:0):p.link?Number(p.rulesVersion)||0:22;
    n.append(E('small',p.kind==='bot'?'Počítač':p.offline?'Odpojen':'Hráč'+(i===0?' • zakladatel':'')+(version?' • v'+version:'')+(version>0&&version<22?' – aktualizovat':'')));row.append(n);
    const opts=E('div',null,'row');
    if(role!=='guest'&&p.kind==='bot'){const sel=E('select');sel.setAttribute('aria-label','Obtížnost '+p.name);for(const [v,t] of [['easy','Lehká'],['medium','Střední'],['hard','Těžká']]){const o=E('option',t);o.value=v;if(v==='easy')o.title='Začátečník: jednodušší strategie, stejné posily';sel.append(o)}sel.value=p.level;sel.onchange=()=>{p.level=sel.value;publishLobby()};opts.append(sel)}
    if(str('teamMode')==='team'){if(role==='guest'){opts.append(E('small',p.team?'Tým '+p.team:'Samostatně'))}else{const sel=E('select');sel.setAttribute('aria-label','Tým '+p.name);for(let t=0;t<=6;t++){const o=E('option',t?'Tým '+t:'Samostatně');o.value=t;sel.append(o)}sel.value=String(p.team||0);sel.onchange=()=>{p.team=+sel.value;renderLobby();publishLobby()};opts.append(sel)}}
    row.append(opts);if(role!=='guest'&&i>0){const del=E('button','×');del.title='Odebrat '+p.name;del.onclick=()=>{const p=roster[i];if(p.link){net.send(p.link,{type:'error',message:'Zakladatel tě odebral.'});net.links.get(p.link)?.stop();net.links.delete(p.link)}roster.splice(i,1);renderLobby();publishLobby()};row.append(del)}else row.append(E('span'));
    const canChoose=role==='guest'?i===me:!p.link;
    const chip=E(canChoose?'button':'div',null,'race-chip'+(canChoose?' editable':''));raceChip(chip,p.race,colors[i]);if(lobbyRaceLevel())chip.title=powerText(raceId(p.race),lobbyRaceLevel(),str('goal'));
    if(canChoose){chip.setAttribute('aria-label','Rasa '+p.name);chip.onclick=()=>openRacePicker(i)}else chip.setAttribute('aria-label',raceName(p.race));
    row.append(chip);
    const lvl=lobbyRaceLevel();if(lvl){const details=raceDetails(raceId(p.race),lvl,str('goal')),note=E('div',null,'roster-race-details');note.append(E('span','+ '+details.advantage),E('small','Omezení: '+details.limit));row.append(note)}
    list.append(row);
  })
}
function addBot(){if(roster.length>=12)return;roster.push({name:'Počítač '+(roster.filter(p=>p.kind==='bot').length+1),kind:'bot',level:'medium',team:0,race:Object.keys(RACES)[roster.length%Object.keys(RACES).length]});renderLobby();publishLobby()}
function stopForLostHost(){
 forgetCheckpoint();resuming=false;connectionMsg();remoteId=null;hostVersion=0;status('Zakladatel se odpojil.');
 if(!state){$('guestQR').hidden=false;return}
 if(state.finished)return;
 state={...state,finished:true,aborted:true};locked=true;waitingSync=false;readyPending=null;livePending=false;deadline=0;selected=null;resetOrderEditor();stopReplay();hideBattleReplay();closeDialog('reportDialog');closeDialog('gameMenuDialog');closeDialog('rulesDialog');
 departureMsg('Zakladatel se odpojil. Hra byla ukončena bez vítěze.');renderGame();showRank(true);
}
function validOrderSubset(player,plan){
 const out=[];for(const o of plan||[])if(validateOrders(state,player,[...out,o]))out.push({...o});return out;
}
function repairPersonalPlan(){draftHistory=draftHistory.map(plan=>validateOrders(state,me,plan)?plan:validOrderSubset(me,plan));if(validateOrders(state,me,draft))return false;
 draft=validOrderSubset(me,draft);selected=null;resetOrderEditor();return true
}
function removeLostGuest(id){
 const i=roster.findIndex(p=>p.link===id);if(i<0||i===me)return;const player=roster[i];
 if(!state){roster.splice(i,1);renderLobby();publishLobby();return}
 if(player.offline||state.finished)return;
 player.offline=true;absent.delete(i);autoReady.delete(i);updateConnectionMsg();const notice=player.name+' se odpojil(a) a byl(a) vyřazen(a) ze hry.';
 departureMsg(notice);readySet.add(i);orders[i]=[];syncPending.delete(id);
 if(isLive()){live.disconnect(i);state=live.state}else{state=disconnectPlayer(state,i);if(state.finished)recordStats(state,state.round)}
 // The map and draft remain intact for other participants. Only the removed
 // player's orders are discarded, and the original timer is not restarted.
 if(!state.finished&&!isLive()){for(const p of state.players){if(p.eliminated)continue;if(!validateOrders(state,p.id,orders[p.id]||[])){orders[p.id]=validOrderSubset(p.id,orders[p.id]);readySet.delete(p.id)}}if(repairPersonalPlan()){orders[me]=draft;readySet.delete(me);locked=false}}
 if(waitingSync&&lastSync){sendState(lastSync.type,lastSync.report,lastSync.played,notice);return}
 if(isLive())broadcastLive(null,state.live.elapsed,notice);
 else{
   const msg={type:'playerLeft',sync:syncRound,round:state.round,revision:++departureRevision,state,ready:[...readySet],notice};
   for(const p of roster)if(p.link&&!p.offline)net.send(p.link,msg);
   if(state.finished){locked=true;deadline=0;resetOrderEditor();recordStats(state,state.round);if(!replayActive())showRank(true)}
   renderGame();if(!state.finished)maybeResolve();
 }
 gameMsg(notice);
}
// A silent/closed channel is provisional, not an instant surrender. A
// missing seat uses its last valid plan until it returns or its grace expires.
// Explicit leave still removes it immediately.
function markAbsent(i,skip=false){
 if(!state||state.finished||i<0||i===me||roster[i]?.offline)return;
 const fresh=!absent.has(i);if(fresh){absent.set(i,performance.now());updateConnectionMsg()}
 // A short closure during app switching never submits the turn.
 if(!skip){if(fresh)renderGame();return}
 const pending=syncPending.has(roster[i].link),notReady=!isLive()&&!readySet.has(i);if(isLive()&&!pending){if(fresh)renderGame();return}
 if(!pending&&!notReady)return;
 if(!isLive()&&!state.players[i].eliminated&&!readySet.has(i)){readySet.add(i);autoReady.add(i);orders[i]=orders[i]||[]}
 syncPending.delete(roster[i].link);updateConnectionMsg();renderGame();
 if(waitingSync)finishSync();else if(!isLive()){broadcastReady();maybeResolve()}
}
function resumeSeat(id,p){
 if(!state||!validToken(p.token))return false;
 const i=roster.findIndex((r,j)=>j!==me&&!r.offline&&r.resumeToken===p.token);
 if(i<0||i===me)return false;
 const old=roster[i].link;roster[i].link=id;
 if(old!==id){peerSeen.delete(old);syncPending.delete(old);net.disconnect(old)}
 absent.delete(i);
 if(autoReady.delete(i)&&!state.finished&&!state.players[i].eliminated)readySet.delete(i);
 peerSeen.set(id,performance.now());updateConnectionMsg();
 const packet={type:'resumeState',state,me:i,sync:syncRound,ready:[...readySet],waiting:waitingSync,remainingMs:deadline?Math.max(0,deadline-performance.now()):0,readySeq:readyReceived[i]||0,revision:departureRevision,version:liveVersion,orders:orders[i]||[],flights:isLive()?live.personal(i):[],ack:isLive()?live.seq[i]:0,report:lastSync?.report?.[i],played:lastSync?.played};
 net.send(id,packet);
 if(waitingSync)finishSync();else if(!isLive())broadcastReady();
 return true;
}
function applyResume(p){
 if(!p.state?.players?.[p.me]||!Number.isSafeInteger(p.sync)||p.sync<guestSync||(!resuming&&state&&p.sync===guestSync&&isLive()&&p.version<liveSeen))return;
 const first=!state,same=!!state&&state.round===p.state.round&&guestSync===p.sync,oldDraft=draft,oldHistory=draftHistory;
 state=p.state;me=p.me;guestSync=p.sync;departureSeen=p.revision||0;readyToggleSupported=true;readyPending=null;readySeq=same?Math.max(readySeq,p.readySeq||0):p.readySeq||0;
 readySet=new Set(p.ready||[]);waitingSync=!!p.waiting;syncLast=performance.now();deadline=state.settings.limit&&!state.finished?performance.now()+Math.max(0,p.remainingMs||0):0;
 resuming=false;resumeSince=0;updateConnectionMsg();locked=waitingSync||state.finished||!!state.players[me]?.eliminated||(!isLive()&&readySet.has(me));
 if(isLive()){draft=[];draftHistory=[];liveSeen=p.version||0;liveSeq=liveAck=p.ack||0;livePending=false;liveFlights=p.flights||[];recordLiveStats(state.finished)}
 else{
  // Same round: preserve the user's local draft, including undo history. On
  // a new round or after a confirmed submission, use only the host's plan.
  const keep=same&&!locked&&validateOrders(state,me,oldDraft);
  draft=keep?oldDraft:validOrderSubset(me,p.orders||[]);draftHistory=keep?oldHistory.filter(x=>validateOrders(state,me,x)):[];
  recordStats(state,state.finished?state.round:Math.max(0,state.round-1));
  if(!keep)selected=null;
  if(keep)net.send(remoteId,{type:'draft',round:state.round,orders:draft});
 }
 if(first)zoom=initialZoom(state.settings.size);mode='game';show('game');renderGame();if(first)requestAnimationFrame(focusOwnBase);
 if(waitingSync)net.send(remoteId,{type:'stateAck',sync:guestSync,round:state.round});
 if(p.report&&Number.isInteger(p.played)&&!(reportArchive.get(me)||[]).some(e=>e.played===p.played))showReport(p.report,p.played);
 else if(state.finished&&!replayActive())showRank(true);
 if(p.notice)departureMsg(p.notice);if(!state.finished)gameMsg(p.notice||'Jsi zpět ve hře.');
}
function makeNet(){return new Network({receive:receivePacket,status,handoff:c=>hostTransfer.acceptPeer(c),joined:id=>{
 peerSeen.set(id,performance.now());
 if(role==='guest'){
  remoteId=id;$('guestQR').hidden=true;
  if(resuming){net.send(id,{type:'resume',token:guestToken});lastResumeAttempt=performance.now()}
  else{net.send(id,{type:'hello',name:currentName(),protocol:4,rulesVersion:22,race:preferredRace,resumeToken:guestToken});status('Připojeno. Čekám na místnost.')}
 }else if(state){const current=net;setTimeout(()=>{if(net===current&&!roster.some(x=>x.link===id))net.disconnect(id)},6000)}
 else status('Hráč se připojuje…');
 closeDialog('qrDialog')
},left:id=>{
 if(leaving||hostTransfer.left(id))return;
 if(role==='guest'&&id===remoteId){
  remoteId=null;
  if((resuming||state&&!state.finished)&&hostVersion>=22){beginResume();if(guestOnline){recoverOnline();lastResumeAttempt=performance.now()}}
  else stopForLostHost()
 }else if(role==='host'){
  const i=roster.findIndex(x=>x.link===id);
  if(state&&!state.finished&&i>=0&&i!==me&&roster[i].rulesVersion>=22&&validToken(roster[i].resumeToken)){markAbsent(i)}
  else{peerSeen.delete(id);removeLostGuest(id)}
 }
}})}
function recoverOnline(){
 if(!guestOnline||!code||leaving||!resuming)return;
 if(net?.recoverGuest())return;
 // PeerJS may destroy the broker object after an OS/network transition.
 // Recreate only the signaling client, not the game or player.
 if(net?.peer&&!net.peer.destroyed)return;
 net?.stop();net=makeNet();try{net.online('guest',code,{resume:true})}catch{}
}
function dropPeer(id,permanent=false){
 if(permanent){if(role==='host')removeLostGuest(id);else if(id===remoteId||resuming)stopForLostHost()}
 if(net?.links.has(id))net.disconnect(id);
 else if(!permanent&&role==='host'){const i=roster.findIndex(p=>p.link===id);if(i>=0&&i!==me&&roster[i].rulesVersion>=22)markAbsent(i);else removeLostGuest(id)}
 else if(!permanent&&id===remoteId)stopForLostHost()
}
function checkPresence(){
 if(hostTransfer.active||!net||!state||state.finished||role==='local')return;
 const now=performance.now(),ids=role==='host'?roster.filter(p=>p.link&&!p.offline&&Number(p.rulesVersion)>=20).map(p=>p.link):hostVersion>=20&&remoteId?[remoteId]:[];
 // Sleeping host / guest tabs must not interpret their own suspension as
 // disappearance of every remote player.
 if(netTickLast&&now-netTickLast>6000){const gap=now-netTickLast;for(const id of ids)peerSeen.set(id,now);for(const [i,t] of absent)absent.set(i,t+gap);if(resuming)resumeSince+=gap;if(waitingSync)syncStarted=now}
 netTickLast=now;
 if(now-presenceLast>=PRESENCE_INTERVAL){presenceLast=now;for(const id of ids){if(!peerSeen.has(id))peerSeen.set(id,now);net.send(id,{type:'presence',away:document.hidden})}}
 if(role==='host'){
  for(const id of ids){
   const i=roster.findIndex(p=>p.link===id);if(i<0||i===me||roster[i].offline)continue;
   if(now-(peerSeen.get(id)??now)>PRESENCE_TIMEOUT){if(roster[i].rulesVersion>=22)markAbsent(i,true);else dropPeer(id,true)}
   if(absent.has(i)){const elapsed=now-absent.get(i);if(elapsed>RETURN_GRACE)dropPeer(id,true);else if(elapsed>PRESENCE_TIMEOUT)markAbsent(i,true)}
  }
 }else{
  if(remoteId&&now-(peerSeen.get(remoteId)??now)>PRESENCE_TIMEOUT){
   if(hostVersion<22){dropPeer(remoteId,true);return}
   beginResume();
   // Keep the existing direct channel during OS suspension, even if it
   // has not yet answered. A real close triggers automatic re-pairing.
  }
  if(resuming&&now-resumeSince>RETURN_GRACE){stopForLostHost();return}
  if(resuming&&!document.hidden&&now-lastResumeAttempt>=3000){
   if(remoteId)net.send(remoteId,{type:'resume',token:guestToken});
   else if(guestOnline)recoverOnline();
   lastResumeAttempt=now
  }
 }
}

function beginLobby(r){cleanUp();role=r;guestToken=r==='guest'?crypto.randomUUID():null;mode='lobby';error('');status('');code=r==='host'?roomCode():'';roster=r==='guest'?[]:[{name:currentName(),kind:'human',team:0,race:preferredRace}];if(r==='local')roster.push({name:'Počítač 1',kind:'bot',level:'medium',team:0,race:'elf'});renderLobby()}
$('newLocal').onclick=()=>beginLobby('local');
$('newOnline').onclick=()=>{beginLobby('host');net=makeNet();try{net.online('host',code)}catch(e){status(e.message)}};
$('joinOnline').onclick=()=>{const v=str('joinCode').trim();if(!FIVE.test(v)){$('joinCode').focus();return}beginLobby('guest');code=v;renderLobby();net=makeNet();try{guestOnline=true;net.online('guest',code)}catch(e){status(e.message)}};
$('joinCode').oninput=e=>e.target.value=e.target.value.replace(/\D/g,'').slice(0,5);
$('joinCode').onkeydown=e=>{if(e.key==='Enter')$('joinOnline').click()};
$('backHome').onclick=()=>{if(resuming&&remoteId)net?.send(remoteId,{type:'leave'});cleanUp()};
$('copyCode').onclick=async()=>{try{await navigator.clipboard.writeText(code);status('Kód zkopírován.')}catch{status('Kód: '+code)}};
$('addBot').onclick=addBot;$('addHuman').onclick=()=>{if(roster.length<12){const n=prompt('Jméno dalšího hráče','Hráč '+(roster.length+1));if(n!==null){roster.push({name:trimName(n),kind:'human',team:0,race:'human'});renderLobby()}}};
$('pace').onchange=()=>{if(str('pace')==='live')$('goal').value='bases';renderLobby();publishLobby()};
for(const id of ['goal','map','size','rounds','limit','start','teamMode','liveMinutes','raceLevel'])$(id).onchange=()=>{renderLobby();publishLobby()};
$('startGame').onclick=()=>{if(role==='guest'||roster.length<2)return;const s=readSettings();if(roster.some(p=>p.link&&!(Number(p.rulesVersion)>=22))){error('Starší verze: '+roster.filter(p=>p.link&&!(Number(p.rulesVersion)>=22)).map(p=>p.name+' (v'+(Number(p.rulesVersion)||'?')+')').join(', ')+'. Tito hráči musí otevřít bernio.cz/hry/uzemi/aktualizace.html a znovu se připojit.');return}if(s.raceLevel&&roster.some(p=>p.link&&!(Number(p.rulesVersion)>=21))){error('Pro rasové schopnosti obnov Území na všech zařízeních na verzi 21.');return}if(s.pace==='live'&&role==='local'&&roster.filter(p=>p.kind==='human').length>1){error('Pro hru v reálném čase použij jedno zařízení na hráče. Odeber další místní hráče.');return}if(roster.some(p=>p.kind==='bot'&&p.level==='easy')&&roster.some(p=>p.link&&!(Number(p.rulesVersion)>=15))){error('Pro novou lehkou obtížnost musí všichni otevřít verzi 15 nebo novější.');return}if(s.pace==='live'&&roster.some(p=>p.link&&!(Number(p.rulesVersion)>=13))){error('Pro reálný čas musí všichni otevřít verzi 13 nebo novější.');return}if(roster.some(p=>raceId(p.race)!=='human')&&roster.some(p=>p.link&&!(Number(p.rulesVersion)>=9))){error('Pro fantasy rasy musí všichni otevřít verzi 9.');return}if((!['open','mountain','tunnel'].includes(s.map)||s.teamMode==='team')&&roster.some(p=>p.link&&!(Number(p.rulesVersion)>=7))){error('Pro nové mapy a týmové barvy musí všichni otevřít verzi 7.');return}if(s.goal==='bases'&&roster.some(p=>p.link&&!(Number(p.rulesVersion)>=6))){error('Pro dobývání základen musí všichni otevřít verzi 6 nebo novější.');return}const participants=roster.map(p=>({name:p.name,kind:p.kind,level:p.level,race:raceId(p.race),team:s.teamMode==='team'?p.team:0}));if(s.teamMode==='team'&&new Set(participants.map((p,i)=>p.team?'T'+p.team:'P'+i)).size<2){error('Musí hrát alespoň dva různé týmy nebo samostatní hráči.');return}try{state=generateMap(participants,s);if(s.pace==='live'){live=new RealTime(state,{duration:s.minutes});state=live.state}net?.seal();zoom=initialZoom(s.size);mode='game';me=0;startRound(true)}catch(e){error(e.message)}};
function receivePacket(id,p){
  if(hostTransfer.handle(id,p))return;hostTransfer.completedGuest(id,p);
  peerSeen.set(id,performance.now());
  if(p.type==='leave'){if(hostTransfer.active)hostTransfer.fail('Hráč během předání opustil hru.');if(role==='host'&&roster.some(x=>x.link===id)||role==='guest'&&id===remoteId)dropPeer(id,true);return}
  if(role==='host'&&p.type==='resume'){
   if(hostTransfer.active)return;
   if(!resumeSeat(id,p)){const current=net;net.send(id,{type:'resumeDenied'});if(!roster.some(x=>x.link===id))setTimeout(()=>{if(net===current)net.disconnect(id)},300)}return
  }
  if(p.type==='presence'){
   if(role==='host'&&state&&!p.away&&!hostTransfer.active){const i=roster.findIndex(r=>r.link===id);if(absent.has(i))resumeSeat(id,{token:roster[i].resumeToken})}
   return
  }
  if(role==='host'){
    if(p.type==='hello'&&!state&&roster.length<12&&!roster.some(x=>x.link===id)){
      if(p.protocol!==4){net.send(id,{type:'error',message:'Obnov Území na obou telefonech na verzi 4.'});return}
      roster.push({name:trimName(p.name),kind:'human',team:0,race:raceId(p.race),link:id,rulesVersion:p.rulesVersion,resumeToken:validToken(p.resumeToken)?p.resumeToken:null});renderLobby();publishLobby();return
    }
    const idx=roster.findIndex(x=>x.link===id);if(!state&&idx>=1&&p.type==='race'){roster[idx].race=raceId(p.race);renderLobby();publishLobby();return}if(!state||idx<0||idx===me||roster[idx].offline||absent.has(idx))return;
    if(isLive()&&p.type==='liveCommand'){
      if(!waitingSync&&!state.finished&&!state.players[idx].eliminated){const ok=live.command(idx,p.seq,p.orders);broadcastLive();if(ok===false)net.send(id,{type:'error',message:'Rozkaz už není platný nebo je na cestě příliš mnoho skupin.'})}return;
    }
    if(p.round!==state.round)return;
    if(p.type==='stateAck'&&p.sync===syncRound){if(waitingSync){syncPending.delete(id);finishSync()}else sendSyncReady(id);return}
    if(isLive()||state.finished||state.players[idx].eliminated||roster[idx].offline||waitingSync||settling)return;
    // The host's deadline is decisive, even between timer ticks.
    if(!hostTransfer.active&&deadline&&performance.now()>=deadline){expireRound();return}
    if(p.type==='ready'&&Number(roster[idx].rulesVersion)>=17&&typeof p.confirmed==='boolean'&&Number.isSafeInteger(p.seq)&&p.seq>0){
      if(p.seq<=(readyReceived[idx]||0)){broadcastReady(id,p.seq);return}
      readyReceived[idx]=p.seq;
      if(p.confirmed){
        if(!validateOrders(state,idx,p.orders)){broadcastReady(id,p.seq,'Tah nebyl platný. Oprav plán.');return}
        orders[idx]=p.orders;readySet.add(idx);
      }else readySet.delete(idx); // Keep the most recent valid plan for expiry.
      broadcastReady(id,p.seq);maybeResolve();return
    }
    if(readySet.has(idx))return;
    if((p.type==='draft'||p.type==='ready')&&validateOrders(state,idx,p.orders)){orders[idx]=p.orders;if(p.type==='ready'){readySet.add(idx);broadcastReady();maybeResolve()}}else if(p.type==='ready'){net.send(id,{type:'error',message:'Tah nebyl platný. Oprav plán.'})}
  }else if(role==='guest'&&id===remoteId){
    if(p.type==='resumeState'&&hostVersion>=22){applyResume(p);return}
    if(p.type==='resumeDenied'&&resuming){if(!state){forgetCheckpoint();cleanUp();$('restoreNotice').textContent='Původní hra už není dostupná.';$('restoreNotice').hidden=false;return}stopForLostHost();departureMsg('Návrat se nepodařil. Tvoje místo už není dostupné.');return}
    if(resuming&&p.type!=='state'&&p.type!=='round')return;
    if(p.type==='lobby'&&!state&&!resuming){hostVersion=Number(p.hostVersion)||0;code=p.code;roster=p.roster;me=p.me;applySettings(p.settings);renderLobby();status('Připojeno. Čekám na začátek hry.')}
    if(p.type==='liveUpdate'&&isLive()&&Number.isSafeInteger(p.version)&&p.version>liveSeen&&p.state?.live){liveSeen=p.version;state=p.state;applyLiveUpdate(p.flights,p.report,p.played,p.ack);if(p.notice)departureMsg(p.notice);return}
    if(p.type==='playerLeft'&&state&&!isLive()&&p.sync===guestSync&&p.round===state.round&&Number.isSafeInteger(p.revision)&&p.revision>departureSeen&&p.state?.players?.[me]){
      departureSeen=p.revision;state=p.state;readySet=new Set(p.ready||[]);
      if(state.finished){locked=true;deadline=0;readyPending=null;resetOrderEditor();recordStats(state,state.round);if(!replayActive())showRank(true)}
      else{locked=waitingSync||!!state.players[me]?.eliminated||!!readyPending||readySet.has(me);repairPersonalPlan()}
      renderGame();departureMsg(p.notice||'Hráč se odpojil.');return
    }
    if(p.type==='state'||p.type==='round'){
      if(!p.state||!Array.isArray(p.state.players)||!p.state.players[p.me]||!Number.isSafeInteger(p.sync)||p.sync<guestSync)return;
      if(p.sync===guestSync){net.send(remoteId,{type:'stateAck',sync:p.sync,round:p.state.round});return}
      const firstState=!state;resetOrderEditor();closeDialog('gameMenuDialog');closeDialog('rulesDialog');state=p.state;me=p.me;if(isLive())recordLiveStats(true);else recordStats(state,firstState?0:p.played??(state.finished?state.round:state.round-1));if(firstState)zoom=initialZoom(state.settings.size);guestSync=p.sync;hostVersion=Number(p.hostVersion)||hostVersion;departureSeen=0;readyToggleSupported=p.readyToggle===true;readyPending=null;readySeq=0;syncLast=performance.now();draft=[];draftHistory=[];selected=null;locked=true;waitingSync=true;deadline=0;readySet=new Set(p.ready||[]);mode='game';show('game');renderGame();if(firstState)requestAnimationFrame(focusOwnBase);gameMsg('Mapa přijata. Čekám na ostatní hráče.');if(p.notice)departureMsg(p.notice);if(p.report&&!(reportArchive.get(me)||[]).some(e=>e.played===p.played))showReport(p.report,p.played);else if(state.finished&&!replayActive())showRank(true);net.send(remoteId,{type:'stateAck',sync:guestSync,round:state.round});
    }
    if(p.type==='syncReady'&&!resuming&&state&&p.sync===guestSync&&p.round===state.round&&waitingSync){waitingSync=false;readySet=new Set(p.ready||[]);locked=state.finished||!!state.players[me]?.eliminated||(!isLive()&&readySet.has(me));deadline=state.settings.limit&&!state.finished?performance.now()+Math.max(0,p.remainingMs||0):0;renderGame();gameMsg(p.notice|| (state.finished?'Hra skončila.':state.players[me]?.eliminated?'Tvoje základna padla. Sleduješ zbytek hry.':(isLive()?'Vyber jednotky a cíl. Rozkaz vyrazí ihned.':'Vyber jednotky a naplánuj tah.')))}
    if(p.type==='ready'&&state&&!isLive()&&!state.finished&&p.round===state.round){
      readySet=new Set(p.ready||[]);
      if(readyPending&&p.ack===readyPending.seq){readyPending=null;if(p.notice)gameMsg(p.notice)}
      locked=waitingSync||state.finished||!!state.players[me]?.eliminated||!!readyPending||readySet.has(me);renderGame()
    }
    if(p.type==='error'){if(state){if(isLive())livePending=false;else {readyPending=null;if(!readyToggleSupported)readySet.delete(me)}locked=state.finished||!!state.players[me]?.eliminated||waitingSync||!remoteId||(!isLive()&&readySet.has(me));gameMsg(p.message);renderGame()}else error(p.message)}
  }
}
function broadcastReady(ackFor=null,ack=null,notice=null){if(role==='host'&&state){const msg={type:'ready',round:state.round,ready:[...readySet]};for(const p of roster)if(p.link)net.send(p.link,p.link===ackFor?{...msg,ack,notice}:msg)}renderGame()}
function sendState(type,report,played,notice=null){
 if(role!=='host')return;
 if(syncRound===0){peerSeen.clear();presenceLast=netTickLast=0}lastSync={type,report,played,notice};syncPending.clear();syncRound++;syncStarted=syncLast=performance.now();
 roster.forEach((p,i)=>{if(p.link&&!p.offline&&!absent.has(i))syncPending.set(p.link,{type,state,me:i,ready:[...readySet],readyToggle:true,hostVersion:22,sync:syncRound,report:report?.[i],played,notice})});
 waitingSync=true;locked=true;deadline=0;renderGame();
 for(const [id,p] of syncPending){if(!peerSeen.has(id))peerSeen.set(id,performance.now());net.send(id,p)}
 if(syncPending.size)gameMsg(notice||'Čekám na potvrzení mapy od ostatních hráčů…');
 finishSync();
}
function sendSyncReady(id){net.send(id,{type:'syncReady',sync:syncRound,round:state.round,ready:[...readySet],remainingMs:deadline?Math.max(0,deadline-performance.now()):0,notice:lastSync?.notice})}
function finishSync(){
 if(hostTransfer.active||role!=='host'||!waitingSync||syncPending.size)return;
 waitingSync=false;locked=state.finished||!!state.players[me]?.eliminated||(!isLive()&&readySet.has(me));roundStart=performance.now();deadline=state.settings.limit&&!state.finished?roundStart+state.settings.limit*1000:0;
 for(const p of roster)if(p.link&&!p.offline)sendSyncReady(p.link);
 net.closeSignaling();if(isLive())liveNext=performance.now()+1000;renderGame();gameMsg(lastSync?.notice|| (state.finished?'Hra skončila.':state.players[me]?.eliminated?'Tvoje základna padla. Sleduješ zbytek hry.':(isLive()?'Vyber jednotky a cíl. Rozkaz vyrazí ihned.':'Vyber jednotky a naplánuj tah.')));if(state.finished&&!replayActive())showRank(true);if(!state.finished&&readySet.size===state.players.length){const snapshot=state;setTimeout(()=>{if(state===snapshot)maybeResolve()},600)};
}
function startRound(first=false,report=null,played=null){
  if(isLive()){recordLiveStats(true);orders={};readySet=new Set();selected=null;draft=[];draftHistory=[];locked=false;liveNext=performance.now()+1000;show('game');renderGame();requestAnimationFrame(focusOwnBase);if(role==='host')sendState('state',null,0);else gameMsg('Vyber jednotky a cíl. Rozkaz vyrazí ihned.');return}

  resetOrderEditor();closeDialog('gameMenuDialog');closeDialog('rulesDialog');
  autoReady.clear();recordStats(state,first?0:played??(state.finished?state.round:state.round-1));orders={};readySet=new Set();readyReceived={};settling=false;selected=null;draft=[];draftHistory=[];locked=state.finished;roundStart=performance.now();deadline=state.settings.limit&&!state.finished?roundStart+state.settings.limit*1000:0;
  if(!state.finished){for(const p of state.players){if(p.eliminated){orders[p.id]=[];readySet.add(p.id)}else if(p.kind==='bot'){orders[p.id]=botOrders(state,p.id,p.level);readySet.add(p.id)}else if(roster[p.id]?.offline||absent.has(p.id)){orders[p.id]=[];readySet.add(p.id);if(absent.has(p.id))autoReady.add(p.id)}}}
  localPlayers=state.players.filter(p=>p.kind!=='bot'&&!p.eliminated&&!roster[p.id]?.offline).map(p=>p.id);
  if(role==='local'){
    const nextMe=localPlayers[0]??0;if(nextMe!==me){forgetReport();closeDialog('reportDialog')}localIndex=0;me=nextMe;localReports=report||{};
    if(report)for(const p of state.players)if(p.kind!=='bot')archiveReport(report[p.id],played,p.id,state);locked=state.finished||state.players[me]?.eliminated||!localPlayers.length;if(!state.finished&&!localPlayers.length){const snapshot=state;setTimeout(()=>{if(state===snapshot)maybeResolve()},650)}if(localPlayers.length>1&&state.settings.limit)deadline=performance.now()+state.settings.limit*1000}
  show('game');renderGame();if(first)requestAnimationFrame(focusOwnBase);sendState(first?'state':'round',report,played);
  if(report?.[me])showReport(report[me],played);
  else if(state.finished&&!replayActive())showRank(true);
  if(first&&!state.finished&&!waitingSync)gameMsg('Vyber vlastní jednotky a naplánuj tah.');
}
function maybeResolve(){if(hostTransfer.active||role==='guest'||!state||isLive()||state.finished||settling||waitingSync)return;if(readySet.size!==state.players.length)return;settling=true;try{const result=resolve(state,orders);state=result.state;startRound(false,result.reports,result.played)}catch(e){settling=false;gameMsg(e.message)}}
function changeDraft(){if(!state)return;if(!validateOrders(state,me,draft))throw new Error('Neplatný plán.');if(role==='guest')net.send(remoteId,{type:'draft',round:state.round,orders:draft});else orders[me]=draft.map(x=>({...x}));renderGame()}
function canReopen(){
  return !hostTransfer.active&&!!state&&!isLive()&&!state.finished&&!state.players[me]?.eliminated&&!waitingSync&&!settling&&!readyPending&&readySet.has(me)
    &&(role==='host'||(role==='guest'&&readyToggleSupported&&!!remoteId))
    &&!resuming&&(!deadline||performance.now()<deadline)&&readySet.size<state.players.length;
}
function toggleGuestReady(confirmed){
  if(readyPending||!remoteId)return;
  const seq=++readySeq;readyPending={seq,confirmed};locked=true;
  const packet={type:'ready',round:state.round,confirmed,seq,...(confirmed?{orders:draft}:{})};
  if(!net.send(remoteId,packet)){readyPending=null;locked=readySet.has(me);gameMsg('Příkaz se neodeslal. Zkontroluj spojení.')}
  renderGame()
}
function submit(){
  if(hostTransfer.active||!state||isLive()||state.finished||resuming||waitingSync||settling||state.players[me]?.eliminated||readyPending)return;
  if(deadline&&performance.now()>=deadline&&role!=='local'){if(role==='host')expireRound();return}
  if(canReopen()){
    if(role==='guest'){toggleGuestReady(false);return}
    readySet.delete(me);locked=false;broadcastReady();gameMsg('Tah můžeš znovu upravovat.');return
  }
  if(locked||!validateOrders(state,me,draft))return;
  locked=true;selected=null;resetOrderEditor();closeDialog('gameMenuDialog');
  if(role==='guest'){if(readyToggleSupported){toggleGuestReady(true);return}if(!net.send(remoteId,{type:'ready',round:state.round,orders:draft})){locked=false;gameMsg('Příkaz se neodeslal. Zkontroluj spojení.')}else readySet.add(me);renderGame();return}
  orders[me]=draft.map(x=>({...x}));readySet.add(me);broadcastReady();
  if(role==='local'&&localPlayers.length>1&&localIndex<localPlayers.length-1){localIndex++;forgetReport();me=localPlayers[localIndex];draft=[];draftHistory=[];selected=null;locked=true;$('nextPlayer').textContent='Na řadě: '+pname(me);closeDialog('reportDialog');openDialog('handoffDialog');renderGame();return}
  maybeResolve()
}
function expireRound(){
  if(hostTransfer.active||role==='guest'||!state||state.finished||isLive()||waitingSync||settling)return;
  if(role==='local'&&localPlayers.length>1){if(!locked&&!$('handoffDialog').open)submit();return}
  for(const p of state.players)if(!readySet.has(p.id)){readySet.add(p.id);orders[p.id]=orders[p.id]||[]}
  maybeResolve()
}
$('handoffOK').onclick=()=>{closeDialog('handoffDialog');locked=false;deadline=state.settings.limit?performance.now()+state.settings.limit*1000:0;renderGame();if(localReports[me]&&state.round>1)showReport(localReports[me],state.round-1)};
setInterval(()=>{
  if(resuming&&!state&&role==='guest'){
   const now=performance.now();if(now-resumeSince>RETURN_GRACE){forgetCheckpoint();cleanUp();$('restoreNotice').textContent='Původní hra už není dostupná.';$('restoreNotice').hidden=false;return}
   if(now-lastResumeAttempt>=3000&&!document.hidden){if(remoteId)net?.send(remoteId,{type:'resume',token:guestToken});else recoverOnline();lastResumeAttempt=now}return
  }
  if(!state||screen!=='game'||hostTransfer.active)return;
  checkPresence();
  if(role==='host'&&waitingSync){const now=performance.now();if(now-syncLast>1400){syncLast=now;for(const [id,p] of syncPending)net.send(id,p);if(now-syncStarted>SYNC_TIMEOUT){for(const id of [...syncPending.keys()]){const i=roster.findIndex(p=>p.link===id);if(i>=0&&i!==me&&roster[i].rulesVersion>=22)markAbsent(i,true);else dropPeer(id,true)}}else if(now-syncStarted>8000)gameMsg('Čekám na potvrzení mapy…')}return}
  if(role==='guest'&&waitingSync){const now=performance.now();if(now-syncLast>1400){syncLast=now;net.send(remoteId,{type:'stateAck',sync:guestSync,round:state.round})}return}
  if(state.finished)return;
  if(isLive()){tickLive();return}
  updateTimer();$('replayClock').textContent=deadline&&!state.finished?'Další kolo: '+Math.max(0,Math.ceil((deadline-performance.now())/1000))+' s':'';
  if(deadline&&performance.now()>=deadline&&!settling){if(role!=='guest')expireRound();else renderReadyButton()}
},200);
$('readyBtn').onclick=submit;if($('undoFloat'))$('undoFloat').onclick=undoDraft;$('undoOrder').onclick=()=>{closeDialog('gameMenuDialog');undoDraft()};$('clearOrders').onclick=()=>{if(!locked&&draft.length){rememberDraft();draft=[];selected=null;changeDraft();closeDialog('gameMenuDialog')}};
let transferClock=0;
function freezeTransfer(){
 transferClock=deadline?Math.max(1,deadline-performance.now()):0;deadline=0;locked=true;resetOrderEditor();closeDialog('gameMenuDialog');closeDialog('leaveDialog');
 connectionMsg('Předávám řízení hry…');renderGame();gameMsg('Předávám řízení hry. Chvilku počkej.');
}
function thawTransfer(reason,authority){
 deadline=transferClock&&!state?.finished?performance.now()+transferClock:0;liveNext=performance.now()+1000;
 locked=!!(state?.finished||state?.players[me]?.eliminated||waitingSync||resuming||readyPending||(!isLive()&&readySet.has(me)));
 connectionMsg();if(state){renderGame();gameMsg(reason||'Předání bylo zrušeno. Hra pokračuje.')}
 if(authority){if(waitingSync)finishSync();else maybeResolve()}else if(activeGame())requestResume()
}
function handoffSnapshot(successor,members){
 return {state,oldHost:me,successor,roster:roster.map(({link,...p})=>p),members,orders,ready:[...readySet],readyReceived,
   absent:[...absent].map(([i,since])=>[i,Math.max(0,performance.now()-since)]),autoReady:[...autoReady],waitingSync,syncRound,departureRevision,
   remaining:transferClock,liveVersion,lastSync,statsHistory,
   liveData:isLive()&&live?Object.fromEntries(Object.entries(live).filter(([k])=>k!=='state')):null};
}
function validHandoffSnapshot(s,oldHost,successor){
 return !!(s?.state?.players?.[successor]&&s.state.players[oldHost]&&s.oldHost===oldHost&&s.successor===successor&&
  s.state.round===state.round&&s.state.settings.pace===state.settings.pace&&Array.isArray(s.roster)&&s.roster.length===s.state.players.length&&
  Array.isArray(s.ready)&&Array.isArray(s.members)&&s.members.includes(successor)&&Number.isSafeInteger(s.syncRound)&&s.syncRound>=guestSync&&
  s.roster.every((p,i)=>p.name===s.state.players[i].name)&&(!isLive()||s.liveData&&Array.isArray(s.liveData.flights)&&Array.isArray(s.liveData.seq)));
}
function promoteHost(s,links,oldLink,newCode){
 const oldHost=s.oldHost,oldDraft=draft,oldHistory=draftHistory,oldRound=state.round,oldSync=guestSync;
 role='host';remoteId=null;code=newCode;guestToken=null;guestOnline=false;resuming=false;readyPending=null;readyToggleSupported=true;
 net.role='host';net.code=code;net.onlineLink=null;net.seal();
 roster=s.roster.map((p,i)=>({...p,link:links.get(i)||(i!==me&&i!==oldHost&&p.kind!=='bot'&&!p.offline?'away-'+i:null)}));
 roster[oldHost].offline=true;roster[oldHost].link=null;roster[oldHost].resumeToken=null;
 const now=performance.now();peerSeen.clear();absent.clear();autoReady.clear();for(const id of links.values())peerSeen.set(id,now);
 for(const [i,since] of s.absent||[])if(i!==me&&i!==oldHost&&!links.has(i)&&!roster[i]?.offline)absent.set(i,now-Math.min(RETURN_GRACE,since));
 for(const [i,p] of roster.entries())if(i!==me&&i!==oldHost&&p.link&&!links.has(i)&&!p.offline&&!absent.has(i))absent.set(i,now);
 for(const i of s.autoReady||[])if(absent.has(i))autoReady.add(i);
 syncPending.clear();syncRound=s.syncRound;guestSync=s.syncRound;guestOnline=false;waitingSync=false;syncStarted=syncLast=now;netTickLast=presenceLast=now;
 readySet=new Set(s.ready);readySet.add(oldHost);readyReceived=s.readyReceived||{};
 orders=s.orders||{};orders[oldHost]=[];lastSync=s.lastSync;departureRevision=(s.departureRevision||0)+1;departureSeen=departureRevision;statsHistory=s.statsHistory||[];
 state=s.state;liveVersion=s.liveVersion||0;liveSeen=liveVersion;livePending=false;
 if(isLive()){
  live=Object.assign(new RealTime(state,{duration:state.settings.minutes}),s.liveData);live.state=state;live.disconnect(oldHost);state=live.state;liveFlights=live.personal(me);
  liveSeq=liveAck=live.seq[me];liveNext=now+1000;draft=[];draftHistory=[];recordLiveStats(state.finished)
 }else{
  state=disconnectPlayer(state,oldHost);
  for(const p of state.players){
   if(p.eliminated){readySet.add(p.id);orders[p.id]=[];continue}
   if(!validateOrders(state,p.id,orders[p.id]||[])){orders[p.id]=validOrderSubset(p.id,orders[p.id]);readySet.delete(p.id);if(absent.has(p.id)){readySet.add(p.id);autoReady.add(p.id)}}
  }
  const same=oldRound===state.round&&oldSync===syncRound,keep=same&&!readySet.has(me)&&validateOrders(state,me,oldDraft);
  draft=keep?oldDraft:validOrderSubset(me,orders[me]||[]);orders[me]=draft.map(o=>({...o}));
  draftHistory=same?oldHistory.filter(plan=>validateOrders(state,me,plan)):[];
  if(state.finished)recordStats(state,state.round)
 }
 selected=null;settling=false;locked=state.finished||!!state.players[me]?.eliminated||(!isLive()&&readySet.has(me));
 deadline=!state.finished&&state.settings.limit?now+(s.waitingSync?state.settings.limit*1000:Math.max(1,s.remaining||0)):0;
 forgetCheckpoint();updateConnectionMsg();const notice=pname(oldHost)+' opustil(a) hru. Řízení převzal(a) '+pname(me)+'.';
 // Use the ordinary authenticated, private resume packet on the new direct
 // link. No peer receives any other participant's hidden orders.
 for(const [i,id] of links)net.send(id,{type:'resumeState',state,me:i,sync:syncRound,ready:[...readySet],waiting:false,remainingMs:deadline?Math.max(0,deadline-performance.now()):0,readySeq:readyReceived[i]||0,revision:departureRevision,version:liveVersion,orders:orders[i]||[],flights:isLive()?live.personal(i):[],ack:isLive()?live.seq[i]:0,report:lastSync?.report?.[i],played:lastSync?.played,notice});
 updateConnectionMsg();renderGame();departureMsg(notice);gameMsg('Převzal(a) jsi řízení hry.');if(state.finished&&!replayActive())showRank(true);
 if(!state.finished&&!isLive())setTimeout(()=>{if(role==='host'&&!hostTransfer.active)maybeResolve()},250);
}
const hostTransfer=new HostHandoff({
 context:()=>({role,me,state,remoteId}),net:()=>net,freeze:freezeTransfer,thaw:thawTransfer,
 snapshot:handoffSnapshot,validateSnapshot:validHandoffSnapshot,
 switchGuest:(id,newCode)=>{remoteId=id;code=newCode;net.onlineLink=id;net.paired=true;peerSeen.set(id,performance.now());guestOnline=true},
 rollback:(id,oldOnlineLink)=>{remoteId=net.links.get(id)?.open?id:null;net.onlineLink=remoteId?oldOnlineLink:null;net.paired=!!net.onlineLink;if(remoteId)peerSeen.set(id,performance.now())},
 releaseBroker:()=>net?.releaseBroker(),reclaimBroker:()=>net?.reclaimBroker(),
 promote:promoteHost,
 afterPromote:oldLink=>{const current=net;setTimeout(()=>{if(net===current&&role==='host'){net.disconnect(oldLink);net.promoteBroker(code)}},300)},
 resumeAfterTransfer:()=>{resuming=true;updateConnectionMsg()},
 releasedFailure:()=>{beginResume();if(remoteId)requestResume()},
 depart:cleanUp
});
function leaveMatch(){
 if(hostTransfer.active)return;
 if(role==='host'&&state&&!state.finished){
  const humans=roster.map((p,i)=>({p,i})).filter(({p,i})=>i!==me&&p.kind!=='bot'&&!p.offline&&!state.players[i]?.disconnected);
  const connected=humans.filter(({p,i})=>p.link&&net?.links.get(p.link)?.open&&!absent.has(i));
  if(!connected.length&&humans.length){closeDialog('leaveDialog');gameMsg('Počkej na návrat alespoň jednoho hráče, aby mohl převzít řízení.');return}
  if(connected.length){
   if(connected.some(({p})=>Number(p.rulesVersion)<22||!validToken(p.resumeToken))){closeDialog('leaveDialog');gameMsg('Pro předání řízení musí všichni připojení hráči otevřít novou verzi.');return}
   const next=connected.find(({i})=>!state.players[i].eliminated)||connected[0];
   hostTransfer.begin({me,successor:next.i,members:new Map(connected.map(({p,i})=>[i,p.link])),code});return
  }
 }
 if(role==='host'){for(const p of roster)if(p.link&&!p.offline)net?.send(p.link,{type:'leave'})}
 else if(role==='guest'&&remoteId)net?.send(remoteId,{type:'leave'});
 cleanUp()
}
$('leaveGame').onclick=()=>{
 if(hostTransfer.active)return;
 if(!state||state.finished){leaveMatch();return}
 $('leaveText').textContent=role==='host'?'Tvoje jednotky budou odstraněny. Řízení převezme další připojený hráč a ostatní mohou pokračovat.':role==='guest'?'Tvoje jednotky budou odstraněny. Ostatní hráči mohou pokračovat.':'Rozehraný zápas se ukončí.';
 closeDialog('gameMenuDialog');openDialog('leaveDialog')
};
$('leaveConfirm').onclick=leaveMatch;
$('leaveCancel').onclick=()=>{closeDialog('leaveDialog');if(activeGame())openDialog('gameMenuDialog')};
function getBatches(id){
  const c=state.cells[id];if(!c)return [];
  const out=[];const used=draft.filter(o=>o.from===id).reduce((a,o)=>a+o.n,0);if(c.owner===me&&c.troops-used>0)out.push({kind:'stay',from:id,max:c.troops-used,label:'Původní jednotky'});
  draft.forEach((o,i)=>{if(o.to===id)out.push({kind:'plan',from:o.from,index:i,max:o.n,label:'Plán z '+coord(o.from)})});return out;
}
function selectedBatch(){if(!selected)return null;return getBatches(selected.id)[selected.batch||0]||null}
function selectCell(id){const batches=getBatches(id);if(batches.length){selected={id,batch:0,n:batches[0].max};gameMsg('Vyber cíl přesunu nebo útoku.')}else{selected=null;const c=state.cells[id];gameMsg(labels[c.type]+' '+coord(id)+' · '+pname(c.owner)+' · '+c.troops+' vojáků'+(c.type==='mountain'?' · Neprůchodné':' · Obrana '+tileDefense(state,c)) )}renderGame();if(selected)revealSelection()}
function targetAllowed(batch,id,n){
 if(!batch)return false;if(batch.kind==='plan'&&batch.from===id)return true;
 const previous=draft.find((o,i)=>o.from===batch.from&&o.to===id&&!(batch.kind==='plan'&&i===batch.index));
 return validDest(state,me,batch.from,id,n+(previous?.n||0))
}
function tapCell(id){
  if(hostTransfer.active||locked||resuming||livePending||state.finished||performance.now()<suppressTapUntil)return;
  if(!selected){selectCell(id);return}
  if(selected.id===id){selected=null;renderGame();return}
  const batch=selectedBatch(),n=batch?Math.max(1,Math.min(batch.max,selected.n)):0;
  if(targetAllowed(batch,id,n)){
    if(isLive()){launchLive(batch.from,id,n);return}
    const next=draft.map(o=>({...o}));
    if(batch.kind==='plan'){const old=next[batch.index];old.n-=n;if(!old.n)next.splice(batch.index,1)}
    if(id!==batch.from){const old=next.find(o=>o.from===batch.from&&o.to===id);if(old)old.n+=n;else next.push({from:batch.from,to:id,n})}
    if(!validateOrders(state,me,next)){gameMsg('Tento počet neodpovídá podmínkám schopnosti. Změň počet nebo uprav celý rozkaz.');return}
    rememberDraft();draft=next;selected=null;gameMsg('Tah naplánován.');changeDraft();return
  }
  if(batch&&validDest(state,me,batch.from,id)&&!targetAllowed(batch,id,n)){gameMsg('Pro tento cíl je potřeba jiný počet vojáků.');return}
  selectCell(id);
}
function setQty(n){const b=selectedBatch();if(locked||!b)return;selected.n=Math.max(1,Math.min(b.max,Math.round(n)));$('qty').value=selected.n;$('qtyValue').textContent=selected.n;renderBoard()}
$('qty').oninput=e=>setQty(+e.target.value);$('less').onclick=()=>selected&&setQty(selected.n-1);$('more').onclick=()=>selected&&setQty(selected.n+1);$('allQty').onclick=()=>selected&&setQty(selectedBatch().max);$('cancelSelection').onclick=()=>{selected=null;renderGame()};$('batch').onchange=e=>{selected.batch=+e.target.value;selected.n=selectedBatch().max;renderGame();revealSelection()};
function updateTimer(){
 const t=$('timer');if(isLive()){let sec=baseGoal(state)?state.live.elapsed:Math.max(0,state.settings.minutes*60-state.live.elapsed);t.hidden=state.finished;t.textContent=timeLabel(sec);t.title=baseGoal(state)?'Uplynulý čas':'Zbývající čas';t.classList.toggle('urgent',!baseGoal(state)&&sec<=10);return}t.title='Zbývající čas kola';const seconds=deadline?Math.max(0,Math.ceil((deadline-performance.now())/1000)):0;
 t.hidden=!deadline||!state||state.finished||!state.settings.limit;
 t.textContent=seconds>=60?Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):seconds+' s';
 t.classList.toggle('urgent',seconds<=10);t.style.setProperty('--remaining',state?.settings.limit?Math.min(1,seconds/state.settings.limit):0);
}
function iconFor(kind){
 const svg=S('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});
 if(kind==='move'){svg.append(S('path',{d:'M5 3h7v7l5 4v3H4v-4l1-2V3Zm10 11 4 3v3h-9v-1M7 6h3M7 9h3',fill:'none'}))}
 else svg.append(S('path',{d:'m4 3 2 5 10 10m-3 1 4-4M20 3l-2 5L8 18m-1-3 4 4M3 21l3-3m15 3-3-3',fill:'none'}));
 return svg;
}
function resetOrderEditor(){editingOrder=null;closeDialog('orderDialog');orderListLength=0}
function sameOrder(o){return !!(editingOrder&&o&&o.from===editingOrder.from&&o.to===editingOrder.to)}
function editorIndex(){
 if(!state||!editingOrder||locked||state.finished||editingOrder.round!==state.round||editingOrder.me!==me)return -1;
 return draft.findIndex(sameOrder);
}
function updateOrderQty(value){
 const i=editorIndex();if(i<0){resetOrderEditor();return}
 const order=draft[i],min=minimumOrderTroops(state,me,order.from,order.to);let max=orderLimit(state,me,draft,i);while(max>min&&!validDest(state,me,order.from,order.to,max))max--;const n=Math.max(min,Math.min(max,Math.round(Number(value)||min)));$('orderQty').min=min;
 $('orderQty').max=max;$('orderQty').value=n;$('orderQtyValue').textContent=n;
 $('orderLess').disabled=n<=min;$('orderMore').disabled=n>=max;
 $('orderDescription').textContent=n+' '+(n===1?'voják':n<5?'vojáci':'vojáků')+(orderKind(state,me,draft[i])==='move'?' se přesouvá.':' útočí.');
 $('orderAvailable').textContent='Z výchozího políčka může tento rozkaz použít nejvýše '+max+' vojáků.'+(min>1?' Rasová schopnost vyžaduje nejméně '+min+'.':'');
}
function openOrder(i){
 if(locked||!state||state.finished||!draft[i]||performance.now()<suppressTapUntil)return;
 const o=draft[i],kind=orderKind(state,me,o);selected=null;editingOrder={from:o.from,to:o.to,round:state.round,me};renderGame();
 $('orderTitle').textContent=(kind==='move'?'Přesun ':'Útok ')+(i+1);
 $('orderRoute').replaceChildren(iconFor(kind),E('strong',coord(o.from)+' → '+coord(o.to)));$('orderRoute').className='order-route '+kind;
 updateOrderQty(o.n);
 const row=$('planList').querySelector('[data-order-index="'+i+'"]');row?.scrollIntoView({block:'nearest'});
 const mark=$('board').querySelector('[data-order-index="'+i+'"] .order-number');if(mark){
   const b=mark.getBoundingClientRect(),p=$('mapScroll').getBoundingClientRect();
   if(b.left<p.left+54||b.right>p.right-54||b.top<p.top+40||b.bottom>p.bottom-40){$('mapScroll').scrollLeft+=(b.left+b.right-p.left-p.right)/2;$('mapScroll').scrollTop+=(b.top+b.bottom-p.top-p.bottom)/2;}
 }
 openDialog('orderDialog');
}
function saveOrder(n){
 const i=editorIndex();if(i<0)return resetOrderEditor();
 const next=changeOrderAmount(state,me,draft,i,n);if(!next){gameMsg('Počet vojáků už není dostupný.');updateOrderQty(draft[i].n);return}
 if(n!==draft[i].n){rememberDraft();draft=next;selected=null;editingOrder=null;closeDialog('orderDialog');gameMsg(n?'Rozkaz upraven.':'Rozkaz zrušen.');changeDraft()}
 else {editingOrder=null;closeDialog('orderDialog');renderGame()}
}
$('orderQty').oninput=e=>updateOrderQty(e.target.value);
$('orderLess').onclick=()=>updateOrderQty(+$('orderQty').value-1);
$('orderMore').onclick=()=>updateOrderQty(+$('orderQty').value+1);
$('orderSave').onclick=()=>saveOrder(+$('orderQty').value);
$('orderDelete').onclick=()=>saveOrder(0);
$('orderDialog').addEventListener('close',()=>{if(!$('orderDialog').open&&editingOrder){editingOrder=null;renderGame()}});
function renderReadyButton(){
  if(hostTransfer.active)locked=true;
  const btn=$('readyBtn'),checked=readySet.has(me)&&!state.finished,reopen=canReopen(),elapsed=role!=='local'&&deadline&&performance.now()>=deadline;
  const label=state.finished?'Hra skončila':state.players[me]?.eliminated?'Vyřazen – sleduješ hru':readyPending?'Čekám na potvrzení…':reopen?'Odškrtnout a upravit tah':locked||elapsed?'Čekám na ostatní…':'Ukončit tah';
  btn.setAttribute('aria-label',label);btn.title=label;btn.setAttribute('aria-pressed',String(checked));btn.disabled=!!(state.finished||state.players[me]?.eliminated||waitingSync||settling||readyPending||resuming||elapsed||(role==='guest'&&!remoteId)||(locked&&!reopen));btn.classList.toggle('submitted',checked);btn.classList.toggle('reopenable',reopen);
}
function renderGame(){
  if(hostTransfer.active)locked=true;
  if(!state||screen!=='game')return;
  if(state.finished){protectGame(false);forgetCheckpoint()}else scheduleCheckpoint();
  if(editingOrder&&editorIndex()<0)resetOrderEditor();
  $('leaveGame').textContent=state.finished?'Hlavní nabídka':'Opustit hru · hlavní nabídka';$('replayBtn').hidden=!(reportArchive.get(me)||[]).length;
  $('roundLabel').textContent=isLive()?(state.finished?'Konec hry':'Živě · '+timeLabel(state.live.elapsed)):state.finished?'Konec hry':baseGoal(state)?'Kolo '+state.round:'Kolo '+state.round+' / '+state.settings.rounds;
  $('baseDefenseLegend').hidden=false;$('ruinsLegend').hidden=!baseGoal(state);
  $('who').textContent=pname(me);$('who').style.color=state.players[me]?.color||'';$('readyState').textContent=isLive()?'Rozkazy se provádějí ihned.':state.players.filter(p=>!p.eliminated&&readySet.has(p.id)).length+' / '+state.players.filter(p=>!p.eliminated).length+' hotovo';
  updateTimer();$('replayClock').textContent=deadline&&!state.finished?'Další kolo: '+Math.max(0,Math.ceil((deadline-performance.now())/1000))+' s':'';
  $('mapLabel').textContent=MAPS[state.settings.map]+' · '+Object.keys(state.cells).length+' políček';
  $('gameGoal').textContent=goalText();if($('gameModeInfo'))$('gameModeInfo').textContent=(isLive()?'Reálný čas':'Na kola')+' · '+(state.players.some(p=>p.team>0)?'Týmy':'Všichni proti všem')+' · '+state.players.length+' hráčů · Start: '+state.settings.start+' vojáků'+(raceLevel(state)?' · Rasy '+raceLevel(state):'');
  $('gameLimit').textContent=isLive()?'Posily: 8 s / 24 s · cesta 4 s za políčko':state.settings.limit?'Čas na kolo: '+state.settings.limit+' s':'Bez časového limitu';
  $('liveBattleBtn').hidden=!isLive()||!(reportArchive.get(me)||[]).length;$('liveBattleBtn').querySelector('b').textContent=liveUnread||'•';$('readyBtn').hidden=isLive();$('undoOrder').hidden=isLive();$('clearOrders').hidden=isLive();renderReadyButton();
  $('clearOrders').disabled=locked||!draft.length;$('undoOrder').disabled=locked||state.finished||!draftHistory.length;
  if($('turnActions')){$('turnActions').hidden=isLive();$('undoFloat').disabled=$('undoOrder').disabled;$('game').classList.toggle('round-controls',!isLive())}
  const totals=draftTotals(state,me,draft);if(isLive()){for(const o of liveFlights)totals[o.kind]+=o.n}
  for(const [id,k,label] of [['totalFree','free','Volní vojáci'],['totalMove','move','Přesouvaní vojáci'],['totalAttack','attack','Útočící vojáci']]){const e=$(id);e.querySelector('strong').textContent=totals[k];e.setAttribute('aria-label',label+': '+totals[k])}
  const batch=selectedBatch();$('sourceControls').hidden=!batch||locked;$('selectionPanel').hidden=!batch||locked;
  if(batch&&!locked){renderTileMetrics(state.cells[selected.id]);$('selectionTitle').textContent=labels[state.cells[selected.id].type]+' '+coord(selected.id);$('tileInfo').textContent='Vyber počet vojáků a cíl'+(isLive()&&state.live.recruits?.[selected.id]!==undefined?' · posila za '+Math.max(0,state.live.recruits[selected.id]-state.live.elapsed)+' s':'');if(raceLevel(state))$('tileInfo').textContent+=' · '+(raceSupplied(state,me,batch.from)?'Spojeno se základnou':'Odříznuto – bez rasové schopnosti');const sel=$('batch');sel.replaceChildren();getBatches(selected.id).forEach((a,i)=>{const o=E('option',a.label+' ('+a.max+')');o.value=i;sel.append(o)});sel.value=selected.batch||0;$('batchLabel').hidden=sel.options.length<=1;$('qty').max=batch.max;$('qty').value=selected.n;$('qtyValue').value=selected.n;$('qtyValue').textContent=selected.n}
  $('planCount').textContent=isLive()?liveFlights.length:draft.length;const list=$('planList'),scroll=list.scrollTop,previous=orderListLength;list.replaceChildren();
  draft.forEach((o,i)=>{const kind=orderKind(state,me,o),btn=E('button',null,'float-button order-button '+kind+(sameOrder(o)?' chosen':''));btn.dataset.orderIndex=i;btn.disabled=locked;btn.title=(kind==='move'?'Přesun ':'Útok ')+(i+1)+': '+coord(o.from)+' → '+coord(o.to)+' · '+o.n+' vojáků';btn.setAttribute('aria-label',btn.title);btn.append(iconFor(kind),E('b',String(i+1),'order-index'));btn.onclick=()=>openOrder(i);list.append(btn)});
  if(isLive())for(const [i,o] of liveFlights.entries()){const btn=E('button',null,'float-button order-button '+o.kind);btn.dataset.liveOrder=o.id;btn.title=coord(o.from)+' → '+coord(o.to)+' · '+o.n+' vojáků';btn.setAttribute('aria-label',btn.title+' · '+(o.arrive-state.live.elapsed)+' s');btn.append(iconFor(o.kind),E('b',String(o.arrive-state.live.elapsed)+'s','order-index'));btn.onclick=()=>gameMsg(btn.title+' · '+(o.arrive-state.live.elapsed)+' s do cíle');list.append(btn)}
  const len=isLive()?liveFlights.length:draft.length;orderListLength=len;list.scrollTop=len>previous?list.scrollHeight:scroll;
  renderBoard()
}
const R=22;const center=c=>[R*Math.sqrt(3)*(c.q+c.r/2),R*1.5*c.r];
const vertices=c=>{const [x,y]=center(c);return Array.from({length:6},(_,i)=>{const a=(60*i-30)*Math.PI/180;return [x+R*Math.cos(a),y+R*Math.sin(a)]})};
function renderBoard(){
  if(!state)return;if(isLive()&&boardPointer){boardRefresh=true;return}boardRefresh=false;const svg=$('board'),cells=Object.values(state.cells);const all=cells.flatMap(vertices),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),minX=Math.min(...xs)-6,minY=Math.min(...ys)-6,w=Math.max(...xs)-minX+6,h=Math.max(...ys)-minY+6;
  svg.setAttribute('viewBox',[minX,minY,w,h].join(' '));boardAspect=w/h;sizeBoard();zoomButtons();svg.setAttribute('aria-label','Mapa '+MAPS[state.settings.map]);svg.replaceChildren();
  const defs=S('defs');for(const [kind,color] of [['move','#89c7ff'],['attack','#ff697d']]){const m=S('marker',{id:'arrow-'+kind,viewBox:'0 0 10 10',refX:'9',refY:'5',markerWidth:'5',markerHeight:'5',markerUnits:'userSpaceOnUse',orient:'auto-start-reverse'});m.append(S('path',{d:'M0 0L10 5 0 10Z',fill:color}));defs.append(m)}addMapArt(defs);svg.append(defs);
  const artLayer=S('g',{'pointer-events':'none','aria-hidden':'true'});
  const batch=selectedBatch(),eligible=id=>batch&&targetAllowed(batch,id,selected.n);
  for(const c of cells){
    const groups=troopGroups(c,draft,me),planned=groups.filter(g=>g.kind!=='free').reduce((n,g)=>n+g.n,0);
    const [x,y]=center(c),points=vertices(c).map(p=>p.join(',')).join(' '),fill=c.type==='mountain'?'url(#uz-terrain-'+biomeFor(state.settings.map)+')':c.owner>=0?state.players[c.owner].color:'url(#uz-terrain-'+biomeFor(state.settings.map)+')';
    const poly=S('polygon',{points,fill,class:'hex'+(eligible(c.id)?' valid':'')+(selected?.id===c.id?' selected':'')+(isLive()&&liveFlashes.get(c.id)>state.live.elapsed?' flash':''),'data-cell':c.id,tabindex:c.type==='mountain'?-1:0,role:'button','aria-label':labels[c.type]+' '+coord(c.id)+', '+pname(c.owner)+', '+c.troops+' vojáků'+(c.owner===me?', volných '+(groups.find(g=>g.kind==='free')?.n||0):'')+(planned?', '+(c.owner===me?'přesun ':'útok ')+planned:'')});
    poly.addEventListener('click',()=>tapCell(c.id));poly.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tapCell(c.id)}});svg.append(poly);
    const neutral=c.owner<0,building=types.has(c.type);
    // Allies have exactly the same faction color, but a small seat number
    // distinguishes their individually owned land from one's own.
    if(!neutral&&state.players[c.owner].team>0){
      const mark=S('text',{x:x-10,y:y-9,class:'owner-mark','data-owner':c.owner});mark.textContent=c.owner+1;artLayer.append(mark);
    }
    if(building){const size=c.type==='mountain'?31:groups.length>1?17:groups.length?22:27;const art=sprite(c.type==='base'?baseArt(state.players[c.owner]?.race):c.type,x-size/2,y-(c.type==='mountain'||!groups.length?size/2:20),size,size,'map-art art-'+c.type);if(c.type==='base'){art.dataset.race=raceId(state.players[c.owner]?.race);art.style.setProperty('--uniform',state.players[c.owner]?.color||'#a7a48c')}artLayer.append(art)}
    if(isLive()&&!state.finished&&state.live.recruits?.[c.id]!==undefined){
      const gap=recruitmentInterval(state,c),remain=state.live.recruits[c.id]-state.live.elapsed,fraction=Math.max(0,Math.min(1,1-remain/gap)),r=5.1,circ=2*Math.PI*r;
      const progress=S('g',{'data-recruit':c.id,'aria-label':'Další voják za '+remain+' s'});progress.append(S('circle',{cx:x+12,cy:y-11,r,fill:'#20342e',stroke:'#c2d4bd','stroke-width':'.65'}),S('circle',{cx:x+12,cy:y-11,r:r-1,fill:'none',stroke:'#baf6c5','stroke-width':2,'stroke-dasharray':(circ*.8*fraction)+' '+circ,transform:'rotate(-90 '+(x+12)+' '+(y-11)+')'}));artLayer.append(progress);
    }
    if(c.type!=='mountain'){
      if(groups.length)troops(artLayer,{x,y,groups,building,neutral,cellId:c.id,ownerColor:state.players[c.owner]?.color,ownColor:state.players[me]?.color,ownerRace:state.players[c.owner]?.race,ownRace:state.players[me]?.race});
      if(planned){const p=S('circle',{cx:x+12,cy:y-12,r:2.6,fill:c.owner===me?'#75b9ff':'#ff657b',class:'map-plan-mark'});artLayer.append(p)}
      if(dist(c.q,c.r)<=1){const p=S('circle',{cx:x-10,cy:y-11,r:2.4,class:'map-center-mark'});artLayer.append(p)}
    }
  }
  for(const [a,b] of state.tunnels){const [x1,y1]=center(state.cells[a]),[x2,y2]=center(state.cells[b]);svg.append(S('line',{x1,y1,x2,y2,class:'hex-tunnel'}))}
  for(const e of state.walls){const [a,b]=e.split('|'),ca=state.cells[a],cb=state.cells[b];const [x1,y1]=center(ca),[x2,y2]=center(cb),mx=(x1+x2)/2,my=(y1+y2)/2,dx=x2-x1,dy=y2-y1,n=Math.hypot(dx,dy);svg.append(S('line',{x1:mx-dy/n*R*.46,y1:my+dx/n*R*.46,x2:mx+dy/n*R*.46,y2:my-dx/n*R*.46,class:'hex-wall'}))}
  for(const pt of state.patrols.filter(p=>p.alive)){const [a,b]=pt.path.map(id=>center(state.cells[id]));svg.append(S('line',{x1:a[0],y1:a[1],x2:b[0],y2:b[1],stroke:'#bba4e9','stroke-width':2,'stroke-dasharray':'2 4','pointer-events':'none'}))}
  svg.append(artLayer);
  if(isLive())for(const o of liveFlights){
    const path=o.path.map(id=>center(state.cells[id])),color=o.kind==='move'?'#89c7ff':'#ff697d';
    const elapsed=Math.max(0,state.live.elapsed-o.start),edgeIndex=Math.min(path.length-2,Math.floor(elapsed/RT.edge)),fraction=Math.min(1,(elapsed-edgeIndex*RT.edge)/RT.edge),a=path[edgeIndex],b=path[edgeIndex+1],x=a[0]+(b[0]-a[0])*fraction,y=a[1]+(b[1]-a[1])*fraction;
    const g=S('g',{'pointer-events':'none','data-flight':o.id});g.append(S('polyline',{points:path.map(z=>z.join(',')).join(' '),fill:'none',stroke:color,'stroke-width':1.2,'stroke-dasharray':'4 3','marker-end':'url(#arrow-'+o.kind+')'}),S('circle',{cx:x,cy:y,r:7,fill:color,stroke:'#293e44','stroke-width':1}));const t=S('text',{x,y:y+.5,class:'order-number-text'});t.textContent=o.n;g.append(t);svg.append(g);
  }
  for(const [i,o] of draft.entries()){
   const [x1,y1]=center(state.cells[o.from]),[x2,y2]=center(state.cells[o.to]),dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy),kind=orderKind(state,me,o),color=kind==='move'?'#89c7ff':'#ff697d';
   // Parallel, opposite orders get distinct parallel tracks. Keep ends clear of cell centres.
   const reverse=draft.some(x=>x.from===o.to&&x.to===o.from),shift=reverse?5:0,ox=-dy/len*shift,oy=dx/len*shift;
   const a={x1:x1+dx/len*11+ox,y1:y1+dy/len*11+oy,x2:x2-dx/len*11+ox,y2:y2-dy/len*11+oy},mx=(a.x1+a.x2)/2,my=(a.y1+a.y2)/2;
   const g=S('g',{'data-order-index':i,class:'map-order '+kind+(sameOrder(o)?' chosen':''),'pointer-events':'none'});
   g.append(S('line',{...a,class:'order-outline'}));
   g.append(S('line',{...a,class:'order-arrow '+kind+'-arrow','marker-end':'url(#arrow-'+kind+')'}));
   const number=S('g',{class:'order-number',role:'button',tabindex:locked?-1:0,'aria-label':(kind==='move'?'Přesun ':'Útok ')+(i+1)+', '+o.n+' vojáků','pointer-events':locked?'none':'auto',transform:'translate('+(mx-dy/len*8)+' '+(my+dx/len*8)+')'});
   number.append(S('circle',{r:i<9?5.8:i<99?7:9,fill:color,stroke:'#132a31','stroke-width':'.9'}));
   const t=S('text',{class:'order-number-text',y:'.35'});t.textContent=i+1;number.append(t);g.append(number);
   if(!locked){number.addEventListener('click',e=>{e.stopPropagation();openOrder(i)});number.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openOrder(i)}})}
   svg.append(g);
  }

}
const MIN_ZOOM=1,MAX_ZOOM=6;
function initialZoom(size){return innerWidth<=760?Math.min(3.2,Math.max(1.45,(size*2+1)/7.5,innerHeight/innerWidth*1.1)):1}
function sizeBoard(){
 const pane=$('mapScroll'),board=$('board'),stage=$('mapStage');if(!pane.clientWidth||!pane.clientHeight)return;
 const w=Math.max(1,Math.min(pane.clientWidth,pane.clientHeight*boardAspect))*zoom,h=w/boardAspect;
 // Reserve half a viewport of free panning beyond each edge. Even the
 // extreme corner hex can reach the centre and clear floating controls.
 board.style.width=w+'px';stage.style.width=Math.ceil(w+pane.clientWidth)+'px';stage.style.height=Math.ceil(h+pane.clientHeight)+'px';
}
function centerBoard(){
 const pane=$('mapScroll');pane.scrollLeft=(pane.scrollWidth-pane.clientWidth)/2;pane.scrollTop=(pane.scrollHeight-pane.clientHeight)/2;
}
window.addEventListener('resize',()=>{if(state&&screen==='game'){adjustZoom(zoom);if(selected)revealSelection()}});
function zoomButtons(){ $('zoomOut').disabled=zoom<=MIN_ZOOM+.001;$('zoomIn').disabled=zoom>=MAX_ZOOM-.001 }
function focusOwnBase(){
 if(!state)return;
 if(zoom<=1){centerBoard();return}
 const pane=$('mapScroll'),base=Object.values(state.cells).find(c=>c.type==='base'&&c.owner===me),el=base&&$('board').querySelector('polygon[data-cell="'+base.id+'"]');
 if(!el){centerBoard();return}const a=el.getBoundingClientRect(),b=pane.getBoundingClientRect(),map=$('board').getBoundingClientRect();
 // Start with the map filling as much of the viewport as possible. The
 // extra panning area remains available when a player needs the edge.
 const clamp=(n,lo,hi)=>hi<lo?(lo+hi)/2:Math.min(hi,Math.max(lo,n));
 const x0=pane.scrollLeft+map.left-b.left,y0=pane.scrollTop+map.top-b.top;
 pane.scrollLeft=clamp(pane.scrollLeft+(a.left+a.right-b.left-b.right)/2,x0,x0+map.width-pane.clientWidth);
 pane.scrollTop=clamp(pane.scrollTop+(a.top+a.bottom-b.top-b.bottom)/2,y0,y0+map.height-pane.clientHeight);
}
function revealSelection(){
 if(!selected||!state||locked||$('selectionPanel').hidden)return;
 const origin=state.cells[selected.id];if(!origin)return;
 const pane=$('mapScroll'),p=pane.getBoundingClientRect(),panel=$('selectionPanel').getBoundingClientRect(),left=document.querySelector('.float-left').getBoundingClientRect(),right=$('planList').getBoundingClientRect(),ctx=document.querySelector('.game-context').getBoundingClientRect();
 const safe={left:Math.max(p.left+8,left.right+6),right:Math.min(p.right-8,right.left-6),top:Math.max(p.top+8,ctx.bottom+6),bottom:Math.min(p.bottom-8,panel.top-25)};
 // Only geometrically adjacent cells (not distant tunnel exits) must fit
 // together. If magnified too far to fit all, keep the source centred in
 // the clear area; the user can still pan to any neighbour or tunnel.
 const boxes=Object.values(state.cells).filter(c=>dist(c.q-origin.q,c.r-origin.r)<=1).map(c=>$('board').querySelector('polygon[data-cell="'+c.id+'"]')?.getBoundingClientRect()).filter(Boolean);
 if(!boxes.length)return;
 const bounds={left:Math.min(...boxes.map(b=>b.left)),right:Math.max(...boxes.map(b=>b.right)),top:Math.min(...boxes.map(b=>b.top)),bottom:Math.max(...boxes.map(b=>b.bottom))};
 const src=$('board').querySelector('polygon[data-cell="'+origin.id+'"]').getBoundingClientRect();
 function shift(lo,hi,slo,shi,sourceLo,sourceHi){
  if(shi<=slo)return 0;
  if(hi-lo>shi-slo)return (sourceLo+sourceHi-slo-shi)/2;
  if(lo<slo)return lo-slo;
  if(hi>shi)return hi-shi;
  return 0;
 }
 pane.scrollLeft+=shift(bounds.left,bounds.right,safe.left,safe.right,src.left,src.right);
 pane.scrollTop+=shift(bounds.top,bounds.bottom,safe.top,safe.bottom,src.top,src.bottom);
}
function zoomAnchor(clientX,clientY){
 const b=$('board').getBoundingClientRect();return {x:(clientX-b.left)/Math.max(1,b.width),y:(clientY-b.top)/Math.max(1,b.height)};
}
function scaleBoard(z,anchor,clientX,clientY){
 const pane=$('mapScroll'),board=$('board');zoom=Math.min(MAX_ZOOM,Math.max(MIN_ZOOM,z));sizeBoard();
 const r=board.getBoundingClientRect();pane.scrollLeft+=r.left+r.width*anchor.x-clientX;pane.scrollTop+=r.top+r.height*anchor.y-clientY;zoomButtons();
}
function adjustZoom(z,point=null){
 if(!state)return;const pane=$('mapScroll'),r=pane.getBoundingClientRect(),cx=point?.x??r.left+pane.clientWidth/2,cy=point?.y??r.top+pane.clientHeight/2;
 scaleBoard(z,zoomAnchor(cx,cy),cx,cy);
}
$('zoomIn').onclick=()=>{closeDialog('gameMenuDialog');adjustZoom(zoom*1.3)};$('zoomOut').onclick=()=>{closeDialog('gameMenuDialog');adjustZoom(zoom/1.3)};$('zoomReset').onclick=()=>{closeDialog('gameMenuDialog');adjustZoom(1);centerBoard()};
const pane=$('mapScroll');let pinch=null;
pane.addEventListener('pointerdown',()=>{if(isLive())boardPointer=true});
function releaseBoard(){if(!boardPointer)return;boardPointer=false;if(boardRefresh)setTimeout(()=>{if(boardRefresh&&!boardPointer&&state&&screen==='game')renderBoard()},40)}
window.addEventListener('pointerup',releaseBoard);window.addEventListener('pointercancel',releaseBoard);

function touchPoint(t){const [a,b]=t;return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,d:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)}}
pane.addEventListener('touchstart',e=>{
 if(e.touches.length!==2)return;const t=touchPoint(e.touches);if(t.d<1)return;
 e.preventDefault();pinch={base:zoom,d:t.d,anchor:zoomAnchor(t.x,t.y)};suppressTapUntil=performance.now()+350;
},{passive:false});
pane.addEventListener('touchmove',e=>{
 if(e.touches.length!==2)return;
 const t=touchPoint(e.touches);if(t.d<1)return;e.preventDefault();
 if(!pinch){pinch={base:zoom,d:t.d,anchor:zoomAnchor(t.x,t.y)};}
 scaleBoard(pinch.base*t.d/pinch.d,pinch.anchor,t.x,t.y);suppressTapUntil=performance.now()+350;
},{passive:false});
for(const event of ['touchend','touchcancel'])pane.addEventListener(event,e=>{if(pinch){if(e.cancelable)e.preventDefault();pinch=null;suppressTapUntil=performance.now()+350;}},{passive:false});
pane.addEventListener('wheel',e=>{if(!e.ctrlKey)return;e.preventDefault();adjustZoom(zoom*Math.exp(-e.deltaY*.004),{x:e.clientX,y:e.clientY})},{passive:false});
function replayName(group){
 const names=[...new Set(group.origins.map(o=>o.p))].map(pname);
 return group.key.startsWith('T')?'Tým '+group.key.slice(1)+' · '+names.join(', '):names.join(', ');
}
function replayActive(){return !$('battleReplay').hidden}
function showBattleReplay(){
 const overlay=$('battleReplay');overlay.hidden=false;
 for(const el of $('game').children)if(el!==overlay)el.inert=true;
}
function hideBattleReplay(){
 const overlay=$('battleReplay');overlay.hidden=true;cancelReplayCamera($('replayMap'));$('replayMap').removeAttribute('viewBox');
 for(const el of $('game').children)if(el!==overlay)el.inert=false;
}
function closeBattleReplay(auto=false){
 const next=auto===true&&replay?.chain&&(reportArchive.get(me)||[]).find(e=>e.played>lastReport.played&&replayEvents(e.report,me).length);
 stopReplay();if(next){showReport(next.report,next.played,next.state,true,true);return}hideBattleReplay();if(state?.finished)showRank(true);else if(state)renderGame();
}
function paintReplayPlay(){const b=$('replayPlay'),label=replay.playing?'Pozastavit':'Přehrát';b.replaceChildren();const icon=S('svg',{viewBox:'0 0 24 24','aria-hidden':'true'});icon.append(S('path',{d:replay.playing?'M8 5v14M16 5v14':'M8 5l12 7-12 7Z',fill:replay.playing?'none':'currentColor',stroke:'currentColor','stroke-width':replay.playing?'3':'1.4','stroke-linecap':'round','stroke-linejoin':'round'}));b.append(icon);b.setAttribute('aria-label',label);b.title=label}
function drawReplay(animateCamera=true){
 if(!replay||!lastReport?.state)return;const event=replay.events[replay.index],neutral=event.kind==='neutralized',crossing=event.kind==='crossing';
 const kind=crossing?'Střet na hranici '+event.edge.map(coord).join(' ↔ '):neutral?'Ztráta zbývajícího území':event.owner===me&&event.captor>=0?'Ztráta '+coord(event.id):event.captor===me?'Dobytí '+coord(event.id):event.owner===me?'Obrana '+coord(event.id):'Útok '+coord(event.id);
 $('replayStep').textContent=(isLive()?'Čas '+timeLabel(lastReport.played):'Kolo '+lastReport.played)+' · '+(replay.index+1)+'/'+replay.events.length+' · '+kind;
 $('replayPrev').disabled=replay.index===0;$('replayNext').disabled=replay.index>=replay.events.length-1;
 paintReplayPlay();
 $('replayFit').setAttribute('aria-label',replay.whole?'Přiblížit střet':'Celá mapa');$('replayFit').title=replay.whole?'Přiblížit střet':'Celá mapa';$('replayFit').setAttribute('aria-pressed',String(replay.whole));
 renderReplayMap($('replayMap'),lastReport.state,replay.events,replay.index,replay.phase,replay.whole,replay.timing,{animateCamera});if(!replay.playing)$('replayMap').pauseAnimations?.();
 const result=$('replayResult');result.className='battle-status';
 if(neutral){result.textContent=replay.phase<2?'Základna zničena · '+event.ids.length+' políček bez majitele':event.ids.length+' políček ztraceno';result.classList.add('negative');return}
 if(crossing){result.textContent=event.groups.map(g=>replayName(g)+': '+(replay.phase===0?g.n:replay.phase===1?g.n+' → '+g.left:g.continued?g.continued+' pokračuje do útoku':g.returned?g.returned+' se vrací':'bez přeživších')).join(' · ');return}
 if(replay.phase===0){
   result.textContent=event.groups.map(g=>replayName(g)+': '+g.n).join(' · ')+' → '+(event.def?'obrana '+event.def+' (+'+event.defense+')':'prázdné pole (obrana '+event.defense+')')+(event.raceBonuses?.defenderBoost?' · rasová obranná síla +'+event.raceBonuses.defenderBoost:'')+(event.groups.some(g=>g.boost)?' · rasový útočný bonus':'')+(event.groups.some(g=>g.passiveReduction)?' · nižší obrana pro gobliny':'');
 }else if(replay.phase===1){
   result.textContent=event.groups.map(g=>replayName(g)+': '+g.n+' → '+g.left+(g.saved?' (zachráněn '+g.saved+')':'')).join(' · ')+(event.def?' · Obrana '+event.def+' → '+event.defLeft+(event.raceBonuses?.defenderSaved?' (zachráněn '+event.raceBonuses.defenderSaved+')':''):'');
 }else{
   const mineLost=event.owner===me&&event.captor>=0,mineWon=event.captor===me;
   const label=event.captor>=0?(mineWon?'Dobyl jsi '+coord(event.id):mineLost?'Ztratil jsi '+coord(event.id):pname(event.captor)+' dobývá '+coord(event.id)):(event.owner===me?'Ubránil jsi '+coord(event.id):'Území nebylo dobyto');
   result.textContent=label+' · '+event.troopsAfter+' vojáků'+(event.raceBonuses?.raised?' · rasová posila +'+event.raceBonuses.raised:'')+(event.typeAfter==='ruins'&&event.type==='base'?' · Základna zničena':'');
   result.classList.toggle('positive',mineWon||event.owner===me&&event.captor<0);result.classList.toggle('negative',mineLost);
 }
}
function stopReplay(){clearTimeout(animationTimer);animationTimer=null;if(replay)replay.playing=false}
function queueReplay(){
 clearTimeout(animationTimer);if(!replay?.playing||!replayActive()||$('reportDialog').open)return;
 const current=replay;
 animationTimer=setTimeout(()=>{
   if(replay!==current||!replay.playing||!replayActive()||$('reportDialog').open)return;
   if(replay.phase<2){replay.phase++;drawReplay(false)}
   else if(replay.index+1<replay.events.length){
     const now=performance.now(),nextDuration=replay.timing.reduce((a,b)=>a+b,0);
     const cutoff=Math.min(replay.autoUntil,deadline&&Number.isFinite(replay.autoUntil)?deadline-state.settings.limit*1000*2/3:Infinity);
     if(now+nextDuration>cutoff){closeBattleReplay();gameMsg('Další střety jsou v nabídce Střety. Čas na tah běží.');return}
     replay.index++;replay.phase=0;drawReplay()
   }
   else{closeBattleReplay(true);return}
   queueReplay();
 },replay.timing[replay.phase]+(replay.phase===2&&replay.index===replay.events.length-1?300:0));
}
function jumpReplay(index){if(!replay||index<0)return;stopReplay();replay.autoUntil=Infinity;replay.chain=false;$('replayMap').unpauseAnimations?.();replay.index=Math.min(replay.events.length-1,Math.max(0,index));replay.phase=0;replay.playing=true;drawReplay();queueReplay()}
$('replayPrev').onclick=()=>jumpReplay(replay.index-1);$('replayNext').onclick=()=>jumpReplay(replay.index+1);
$('replayFit').onclick=()=>{if(replay){replay.whole=!replay.whole;drawReplay()}};
$('replayPlay').onclick=()=>{if(!replay)return;if(replay.playing){stopReplay();replay.autoUntil=Infinity;replay.chain=false;$('replayMap').pauseAnimations?.()}else{replay.playing=true;$('replayMap').unpauseAnimations?.()}paintReplayPlay();queueReplay()};
$('replaySkip').onclick=$('replayContinue').onclick=closeBattleReplay;
$('replaySummary').onclick=()=>{stopReplay();replay.autoUntil=Infinity;replay.chain=false;$('replayMap').pauseAnimations?.();paintReplayPlay();openDialog('reportDialog')};
$('liveBattleBtn').onclick=()=>{$('replayBtn').click()};
$('replayBtn').onclick=()=>{if(isLive()){liveUnread=0;renderGame()}closeDialog('gameMenuDialog');const entry=(reportArchive.get(me)||[]).at(-1);if(entry)showReport(entry.report,entry.played,entry.state,true)};
for(const id of ['reportRound','summaryRound'])$(id).onchange=()=>{const entry=(reportArchive.get(me)||[]).find(e=>e.played===Number($(id).value));if(entry)showReport(entry.report,entry.played,entry.state,true)};
window.addEventListener('resize',()=>{if(replayActive()&&replay)drawReplay(false)});
function showReport(r,played,snapshot=state,force=false,chain=!force){
  if(!r)return;const entry=archiveReport(r,played,me,snapshot);if(!entry)return;
  // A later actual round may finish while a previous personal replay is
  // paused. Archive it without replacing the historical view.
  if(!force&&(replayActive()||$('reportDialog').open)&&lastReport?.player===me){updateReportPicker();return}
  stopReplay();lastReport=entry;updateReportPicker();
  const body=$('reportBody');body.replaceChildren();$('reportTitle').textContent=(isLive()?'Střety · '+timeLabel(played):'Kolo '+played)+' – '+pname(me);
  const counts=E('div',null,'summary-counts');for(const [title,count,cls] of [['Získané území',r.won.length,'positive'],['Ztracené území',r.lost.length+(r.neutralized?.length||0),'negative']]){const x=E('div',null,'summary-count');x.append(E('span',title,'tiny'),E('strong',String(count),cls));counts.append(x)}body.append(counts);
  for(const [other,row] of Object.entries(r.casualties)){const el=E('div',null,'summary-row');el.append(E('span',pname(+other)),E('span','+ '+row.killed+' poražených','positive'),E('span','− '+row.lost+' vlastních','negative'));body.append(el)}
  if(r.eliminated)body.append(E('strong','Tvoje základna byla zničena.','negative'));if(r.basesDestroyed?.length)body.append(E('strong','Dobyté základny: '+r.basesDestroyed.map(pname).join(', '),'positive'));
  if(r.resurrected)body.append(E('p','Kostlivci: obnoveno '+r.resurrected+' jednotek v základně.','positive'));
  if(r.stranded)body.append(E('p',r.stranded+' jednotek nemělo kam ustoupit.','negative'));
  for(const a of r.attacks){const who=a.defending?'Útok od '+a.against.map(pname).join(', '):'Útok na '+pname(a.against);const text=a.kind==='crossing'?'Střet s '+pname(a.against)+' · '+a.edge.map(coord).join(' ↔ ')+' · '+a.own+' → '+a.remaining+(a.continued?' · pokračuje '+a.continued:a.returned?' · zpět '+a.returned:''):who+' · '+coord(a.id)+' · '+(a.won?(a.defending?'ubráněno':'dobytí'):(a.defending?'ztraceno':'neúspěch'))+' · '+a.own+' → '+a.remaining;const line=E('div',text,'event-line');const index=(r.battles||[]).findIndex(e=>e.id===a.id);if(index>=0){const jump=()=>{if(!replay)return;closeDialog('reportDialog');showBattleReplay();jumpReplay(replay.events.findIndex(e=>e.id===a.id))};line.tabIndex=0;line.setAttribute('role','button');line.onclick=jump;line.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();jump()}}}body.append(line)}
  if(!r.attacks.length)body.append(E('p','Žádný souboj se tě netýkal.'));
  // Combat is simultaneous; show losses first, then captures/defences, and
  // neutralization last so captured tiles retain their successive colors.
  const events=replayEvents(r,me).sort((a,b)=>a.kind==='crossing'&&b.kind!=='crossing'?-1:b.kind==='crossing'&&a.kind!=='crossing'?1:a.kind==='neutralized'?1:b.kind==='neutralized'?-1:Number(b.owner===me&&b.captor>=0)-Number(a.owner===me&&a.captor>=0));
  replay=events.length?{events,index:0,phase:0,whole:false,playing:true,chain,autoUntil:performance.now()+(!isLive()&&!state.finished&&chain?previewBudget(state.settings.limit):Infinity),timing:replayTiming(events.length)}:null;
  if(!replay){hideBattleReplay();if(force)openDialog('reportDialog');else if(state?.finished)showRank(true);else gameMsg('Žádné střety v tomto kole.');return}
  if(Number.isFinite(replay.autoUntil)&&deadline&&performance.now()+replay.timing.reduce((a,b)=>a+b,0)>deadline-state.settings.limit*1000*2/3){hideBattleReplay();gameMsg('Střety najdeš v nabídce Střety. Čas na tah běží.');return}
  closeDialog('rankDialog');closeDialog('reportDialog');showBattleReplay();
  const svg=$('replayMap');svg.unpauseAnimations?.();const rect=svg.getBoundingClientRect();svg.setAttribute('viewBox',replayView(entry.state,events[0],rect.width,rect.height,true).join(' '));drawReplay();queueReplay();
}
$('reportDialog').addEventListener('close',()=>{if($('reportDialog').open)return;if(state?.finished&&!replayActive())showRank(true)});
function drawStats(rebuildFilter=false){
 if(!statsHistory.length)return;const byTeam=$('statsTeam').value==='teams',rows=standings(statsHistory.at(-1),byTeam),sel=$('statsPlayer');
 if(rebuildFilter){const prev=sel.value;sel.replaceChildren();const all=E('option','Všichni');all.value='all';sel.append(all);for(const r of rows){const o=E('option',r.name);o.value=r.key;sel.append(o)}sel.value=rows.some(r=>r.key===prev)?prev:'all'}
 renderStatistics($('statsBody'),statsHistory,{byTeam,selected:sel.value||'all'});
}
$('statsJump').onclick=()=>document.querySelector('#statsBody .stat-chart')?.scrollIntoView({block:'start'});$('statsTeam').onchange=()=>drawStats(true);$('statsPlayer').onchange=()=>drawStats(false);
function showRank(final=false){
 if(!state)return;if(isLive())recordLiveStats(true);$('rankTitle').textContent=final?'Konečné pořadí':'Průběžné pořadí';$('newGameRank').hidden=!final;const b=$('rankBody');b.replaceChildren();const ranked=ranking(state);
 if(final){
  const winners=state.aborted?[]:(baseGoal(state)||Array.isArray(state.winnerGroups))?ranked.filter(r=>state.winnerGroups?.includes(r.key)):ranked.filter(r=>r.points===ranked[0]?.points);
  const names=winners.map(w=>w.team?'Tým '+w.team:w.members[0].name);
  b.append(E('h3',state.aborted?'Zakladatel se odpojil – hra bez vítěze':names.length===1?'Vítěz: '+names[0]:names.length?'Remíza: '+names.join(' / '):'Remíza – všechny základny zničeny','positive'));
 }
 let last=null,place=0;ranked.forEach((r,i)=>{const signature=(baseGoal(state)?Number(r.alive>0)+':':'')+r.points;if(last!==signature){place=i+1;last=signature}const row=E('div',null,'rank-row');const member=x=>x.name+(state.players[x.id]?.disconnected?' (odpojen)':'');const name=r.team?'Tým '+r.team+': '+r.members.map(member).join(', '):member(r.members[0]);const label=E('span',place+'. '+name);const dot=E('i',null,'rank-dot');dot.style.background=r.members[0].color;label.prepend(dot);row.append(label,E('strong',r.points+' b.'),E('small',baseGoal(state)?(r.alive?r.alive+' základen':'Vyřazen'):r.tiles+' polí','tiny'));b.append(row)});
 $('statsTeamLabel').hidden=!state.players.some(p=>p.team>0);$('statsTeam').value='players';$('statsPlayer').value='all';$('rankStats').open=final;drawStats(true);openDialog('rankDialog');
}
$('rankingBtn').onclick=()=>{closeDialog('gameMenuDialog');showRank(state?.finished)};$('newGameRank').onclick=cleanUp;
// Offline QR: host creates one invitation per guest, ordered local data channel.
function stopCamera(){camera?.stop();camera=null;$('qrVideo').hidden=true}
function qrSetOutput(desc,msg){qrOutput=desc.qr||desc.text;$('qrValue').value=desc.text;$('qrValue').hidden=true;$('qrCanvas').hidden=false;drawCode($('qrCanvas'),qrOutput);$('qrText').textContent=msg;$('qrCopy').hidden=false}
function qrStart(stage){stopCamera();qrStage=stage;qrOutput='';$('qrCanvas').hidden=true;$('qrValue').hidden=true;$('qrUse').hidden=true;$('qrCopy').hidden=true;$('qrScan').hidden=false;$('qrPaste').hidden=false;openDialog('qrDialog')}
$('offerQR').onclick=async()=>{if(!net)net=makeNet();qrStart('host');$('qrText').textContent='Připravuji pozvánku…';try{const desc=await net.offer(code);qrSetOutput(desc,'Hostitel: nech dalšího hráče naskenovat tento QR. Poté naskenuj jeho odpověď.')}catch(e){$('qrText').textContent=e.message}};
function openGuestScan(fromHome){
  beginLobby('guest');net=makeNet();if(fromHome)show('home');qrStart('guest');$('qrText').textContent='Namiř fotoaparát na QR pozvánku hostitele.';scanQR();
}
$('joinQR').onclick=()=>openGuestScan(true);
$('guestQR').onclick=()=>openGuestScan(false);
async function scanQR(){
  stopCamera();$('qrCanvas').hidden=true;$('qrScan').hidden=true;$('qrVideo').hidden=false;
  $('qrText').textContent=qrStage==='host'?'Namiř fotoaparát na odpověď dalšího hráče.':'Namiř fotoaparát na QR pozvánku hostitele.';
  const mine=new QRCamera($('qrVideo'));camera=mine;
  try{await mine.open();if(camera!==mine||!$('qrDialog').open)return;await mine.scan(token=>{if(camera!==mine)return;stopCamera();useToken(token)})}
  catch(e){if(camera!==mine)return;stopCamera();$('qrScan').hidden=false;$('qrCanvas').hidden=!qrOutput;$('qrText').textContent='Fotoaparát není dostupný. Můžeš vložit textový kód.'}
}
$('qrScan').onclick=scanQR;
$('qrPaste').onclick=()=>{stopCamera();$('qrScan').hidden=false;$('qrCanvas').hidden=!qrOutput;$('qrValue').hidden=false;$('qrValue').value='';$('qrUse').hidden=false;$('qrValue').focus()};
$('qrUse').onclick=()=>useToken(str('qrValue').trim());
$('qrCopy').onclick=async()=>{try{const value=$('qrValue').value;await navigator.clipboard.writeText(value);$('qrText').textContent='Kód zkopírován.'}catch{$('qrValue').hidden=false}};
async function useToken(token){try{if(qrStage==='host'){await net.finish(token);$('qrText').textContent='Čekám na přímé spojení…'}else if(qrStage==='guest'){const desc=await net.answer(token);code=net.code;renderLobby();qrSetOutput(desc,'Ukaž odpověď hostiteli, aby ji naskenoval.');qrStage='answer';$('qrScan').hidden=true;$('qrPaste').hidden=true;$('qrUse').hidden=true}}catch(e){$('qrText').textContent=e.message;$('qrScan').hidden=false;$('qrCanvas').hidden=!qrOutput}}
$('qrDialog').addEventListener('close',stopCamera);
const SAVE_KEY='bernio-uzemi-session-v22';
let checkpointTimer=null;
function forgetCheckpoint(){clearTimeout(checkpointTimer);checkpointTimer=null;try{sessionStorage.removeItem(SAVE_KEY)}catch{}}
function saveCheckpoint(){
 clearTimeout(checkpointTimer);checkpointTimer=null;
 if(!activeGame())return;
 try{
  if(role==='guest'&&guestOnline&&validToken(guestToken)&&hostVersion>=22){
   sessionStorage.setItem(SAVE_KEY,JSON.stringify({role:'guest',code,token:guestToken,at:Date.now()}));return
  }
  if(role!=='local')return;
  const liveData=live?Object.fromEntries(Object.entries(live).filter(([k])=>k!=='state')):null;
  const data={role:'local',at:Date.now(),state,me,roster,draft,draftHistory,orders,ready:[...readySet],selected,zoom,localPlayers,localIndex,localReports,
   handoff:$('handoffDialog').open,locked,remaining:deadline?Math.max(0,deadline-performance.now()):0,statsHistory,
   reports:[...reportArchive].map(([i,v])=>[i,v.slice(-3)]),liveData,liveSeq};
  sessionStorage.setItem(SAVE_KEY,JSON.stringify(data))
 }catch{}
}
function scheduleCheckpoint(){if(role==='host'||checkpointTimer)return;checkpointTimer=setTimeout(saveCheckpoint,250)}
document.addEventListener('visibilitychange',()=>{if(document.hidden)saveCheckpoint()});
window.addEventListener('pagehide',()=>{saveCheckpoint();if(activeGame()&&role!=='local'&&net){const ids=role==='host'?roster.filter(p=>p.link&&!p.offline).map(p=>p.link):remoteId?[remoteId]:[];for(const id of ids)net.send(id,{type:'presence',away:true})}});
function restoreCheckpoint(){
 let saved;try{saved=JSON.parse(sessionStorage.getItem(SAVE_KEY)||'null')}catch{}
 if(!saved||!Number.isFinite(saved.at)||Date.now()-saved.at>86400000){forgetCheckpoint();return}
 if(saved.role==='guest'&&FIVE.test(saved.code)&&validToken(saved.token)&&Date.now()-saved.at<RETURN_GRACE){
  role='guest';code=saved.code;guestToken=saved.token;guestOnline=true;hostVersion=22;resuming=true;resumeSince=performance.now();lastResumeAttempt=0;
  renderLobby();status('Obnovuji rozehranou hru…');updateConnectionMsg();net=makeNet();try{net.online('guest',code,{resume:true})}catch{status('Spojení se nepodařilo. Zkus se připojit znovu.')}
  return
 }
 if(saved.role==='local'&&saved.state?.players?.[saved.me]&&!saved.state.finished){
  try{
   role='local';state=saved.state;me=saved.me;roster=saved.roster;draft=saved.draft;draftHistory=saved.draftHistory;orders=saved.orders;readySet=new Set(saved.ready);selected=saved.selected;zoom=saved.zoom;localPlayers=saved.localPlayers;localIndex=saved.localIndex;localReports=saved.localReports;locked=!!saved.locked;deadline=state.settings.limit?performance.now()+Math.max(1,saved.remaining):0;
   statsHistory=saved.statsHistory||[];reportArchive=new Map(saved.reports||[]);
   if(isLive()){live=Object.assign(new RealTime(state,{duration:state.settings.minutes}),saved.liveData||{});live.state=state;liveFlights=live.personal(me);liveSeq=saved.liveSeq||0;liveNext=performance.now()+1000}
   mode='game';show('game');renderGame();requestAnimationFrame(focusOwnBase);if(saved.handoff){$('nextPlayer').textContent='Na řadě: '+pname(me);openDialog('handoffDialog')}gameMsg('Rozehraná hra obnovena.');return
  }catch{cleanUp()}
 }
 forgetCheckpoint()
}
restoreCheckpoint();
const join=new URLSearchParams(location.search).get('join');if(FIVE.test(join||''))$('joinCode').value=join;
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js?v=22.1',{updateViaCache:'none'}).catch(()=>{});
