(()=>{'use strict';
const $=id=>document.getElementById(id), E=window.QuizEngine,builtinCards=window.QUIZ_CARDS,flags=window.QUIZ_FLAGS||{}, shapes=window.QUIZ_SHAPES||{}, legacyShapes=window.QUIZ_LEGACY_SHAPES||{}, legacy=window.QUIZ_LEGACY_FLAGS||{};
const builtinKey='bernio-deset-v3',customModeKey='bernio-deset-custom-mode',customOrderKey='bernio-deset-custom-order';let cards=builtinCards,key=builtinKey,pack=null,custom=false,workBusy=false;
const cells=[[1,1],[1,2],[1,3],[2,1],[2,3],[3,1],[3,3],[4,1],[4,2],[4,3]];
let state=null,history=[],selected=null,revealed=false,lastRound=-1,lastScoreRound=null,flashTimer=null;
let seen=E.normalizeSeen(null),shownThrough=-1,ledgerDirty=false;
const currentCard=()=>state.cardOverride?.index===state.index?state.cardOverride.card:cards[state.order[state.index]];
// Other open tabs use the same local game store; do not overwrite a newer
// exposure ledger just because this tab's score/undo snapshot was older.
function syncSeen(useDiskLast=true){try{const disk=E.normalizeSeen(JSON.parse(localStorage.getItem(key))?.seen);for(const [id,n] of Object.entries(disk.counts))seen.counts[id]=Math.max(seen.counts[id]||0,n);if(useDiskLast&&disk.last)seen.last=disk.last;}catch{}}
function store(){try{syncSeen(!ledgerDirty);localStorage.setItem(key,JSON.stringify({state,history,release:25,seen,shownThrough}));ledgerDirty=false;}catch{}}
function valid(data){return data?.state?.v===1&&data.state.order.every(i=>Number.isInteger(i)&&cards[i]);}
function migrate(s){const c=legacy[String(s.order[s.index])];if(c&&s.results.some(Boolean))s.cardOverride={index:s.index,card:c};return s;}
function preserveV5(state,history,legacyCards){const snapshots=[state,...history],played=new Set(snapshots.filter(s=>s.results.some(Boolean)).map(s=>s.index));for(const s of snapshots){const old=legacyCards?.[s.order[s.index]];if(old&&played.has(s.index)&&s.cardOverride?.index!==s.index)s.cardOverride={index:s.index,card:old};}}
// Record only displayed cards, never an entire shuffled/queued deck. The
// session high-water mark is deliberately not rolled back with the undo stack.
function recordShown(){if(!state||state.index<=shownThrough)return;syncSeen();const through=state.index;for(let i=shownThrough+1;i<=through;i++)E.recordSeen(seen,cards[state.order[i]]?.id);shownThrough=through;ledgerDirty=true;}
function restoreSeen(data){seen=E.normalizeSeen(data?.seen);if(!state){shownThrough=-1;return false;}const hasLedger=data?.seen?.counts&&typeof data.seen.counts==='object'&&Number.isInteger(data.shownThrough)&&data.shownThrough>=state.index&&data.shownThrough<state.order.length;if(hasLedger){shownThrough=data.shownThrough;return false;}shownThrough=-1;const through=Math.min(state.order.length-1,Math.max(state.index,...history.map(h=>Number.isInteger(h.index)?h.index:0)));for(let i=0;i<=through;i++)E.recordSeen(seen,cards[state.order[i]]?.id);shownThrough=through;ledgerDirty=true;return true;}
function restoreCustom(){try{const data=JSON.parse(localStorage.getItem(key));if(valid(data)){state=data.state;history=(data.history||[]).filter(s=>s?.order?.every(i=>Number.isInteger(i)&&cards[i]));restoreSeen(data);return true;}if(data)restoreSeen(data);}catch{}return false;}
function restore(){try{const data=JSON.parse(localStorage.getItem(key));if(valid(data)){state=data.state;history=data.history||[];const migratedSeen=restoreSeen(data);if(data.release!==25){if(!data.release||data.release<6)preserveV5(state,history,window.QUIZ_LEGACY_V5);if(!data.release||data.release<7)preserveV5(state,history,window.QUIZ_LEGACY_V6);if(!data.release||data.release<8)preserveV5(state,history,window.QUIZ_LEGACY_V7);if(!data.release||data.release<9)preserveV5(state,history,window.QUIZ_LEGACY_V8);if(!data.release||data.release<13)preserveV5(state,history,window.QUIZ_LEGACY_V12);if(!data.release||data.release<14){preserveV5(state,history,window.QUIZ_LEGACY_V13);}if(!data.release||data.release<15){preserveV5(state,history,window.QUIZ_LEGACY_V14);}if(!data.release||data.release<16){preserveV5(state,history,window.QUIZ_LEGACY_V15);E.reconcileCategories(state,history,cards,seen,shownThrough);}else E.refreshSeenDeck(state,history,cards,seen,shownThrough,migratedSeen);if(!data.release||data.release<21)preserveV5(state,history,window.QUIZ_LEGACY_V20);if(!data.release||data.release<22)preserveV5(state,history,window.QUIZ_LEGACY_V21);if(!data.release||data.release<23)preserveV5(state,history,window.QUIZ_LEGACY_V22);if(!data.release||data.release<24)preserveV5(state,history,window.QUIZ_LEGACY_V23);store();}else if(E.refreshSeenDeck(state,history,cards,seen,shownThrough,migratedSeen)||migratedSeen)store();return true;}if(data!==null){restoreSeen(data);return false;}const prev=JSON.parse(localStorage.getItem('bernio-deset-v2'));if(valid(prev)){state=migrate(prev.state);history=(prev.history||[]).map(migrate);restoreSeen(prev);preserveV5(state,history,window.QUIZ_LEGACY_V5);preserveV5(state,history,window.QUIZ_LEGACY_V6);preserveV5(state,history,window.QUIZ_LEGACY_V7);preserveV5(state,history,window.QUIZ_LEGACY_V12);preserveV5(state,history,window.QUIZ_LEGACY_V13);preserveV5(state,history,window.QUIZ_LEGACY_V14);preserveV5(state,history,window.QUIZ_LEGACY_V15);preserveV5(state,history,window.QUIZ_LEGACY_V20);preserveV5(state,history,window.QUIZ_LEGACY_V21);preserveV5(state,history,window.QUIZ_LEGACY_V22);preserveV5(state,history,window.QUIZ_LEGACY_V23);E.reconcileCategories(state,history,cards,seen,shownThrough);store();return true;}}catch{}return false;}
function flash(){if(state.phase!=='play')return;const f=$('turnFlash');clearTimeout(flashTimer);f.textContent='Na tahu: '+state.players[state.active].name;f.classList.remove('show');void f.offsetWidth;f.classList.add('show');flashTimer=setTimeout(()=>f.classList.remove('show'),1050);}
function changedTurn(before){return state.phase==='play'&&(before.phase!=='play'||state.active!==before.active||state.round!==before.round);}
function change(fn,...args){const before=state;history.push(JSON.parse(JSON.stringify(state)));if(history.length>35)history.shift();state=fn(state,...args);recordShown();store();render();if(changedTurn(before))flash();}
function showSetup(){$('setup').hidden=false;$('play').hidden=true;$('turnFlash').classList.remove('show');updateNames();updateWorkbookUI();}
function updateNames(){const before=[...$('names').querySelectorAll('input')].map(e=>e.value);$('names').replaceChildren();for(let i=0;i<Number($('count').value);i++){const el=document.createElement('input');el.maxLength=24;el.placeholder='Hráč '+(i+1);el.setAttribute('aria-label','Jméno hráče '+(i+1));el.value=before[i]||'';$('names').append(el);}}
function topicInputs(){return [...$('topicChoices').querySelectorAll('input[type=checkbox]')];}
function syncTopics(){if(custom){$('start').disabled=workBusy||!pack?.cards.length;return;}const inputs=topicInputs(),count=inputs.filter(x=>x.checked).length,all=$('allTopics');all.checked=count===inputs.length;all.indeterminate=count>0&&count<inputs.length;$('start').disabled=workBusy||count===0;$('topicStatus').textContent=count===0?'Vyber alespoň jedno téma.':'';}
function setupTopics(){for(const category of [...new Set(builtinCards.map(c=>c.category))].sort((a,b)=>a.localeCompare(b,'cs'))){const label=el('label','topic-choice'),input=document.createElement('input');input.type='checkbox';input.value=category;input.checked=true;input.addEventListener('change',syncTopics);label.append(input,document.createTextNode(category));$('topicChoices').append(label);}$('allTopics').addEventListener('change',()=>{for(const t of topicInputs())t.checked=$('allTopics').checked;syncTopics();});syncTopics();}
function start(){if(workBusy)return;syncSeen();const chosen=topicInputs().filter(x=>x.checked).map(x=>x.value);if(!custom&&!chosen.length)return;const cat=custom?'all':chosen.length===topicInputs().length?'all':chosen,baseOrder=cards.map((_,i)=>i),order=custom?($('customOrder').value==='random'?E.shuffle(baseOrder):baseOrder):E.seenOrder(cards,cat,seen);if(!order.length)return;const names=[...$('names').querySelectorAll('input')].map((e,i)=>e.value.trim()||'Hráč '+(i+1));state=E.newGame(names,Number($('target').value),order,cat);history=[];shownThrough=-1;lastRound=-1;lastScoreRound=null;recordShown();store();render();flash();}
const W=window.QuizWorkbook,M=window.QuizMath;
function status(text,bad=false){$('importStatus').textContent=text||'';$('importStatus').hidden=!text;$('importStatus').classList.toggle('workbook-error',bad);}
function updateWorkbookUI(){
 $('category').hidden=custom;$('customOptions').hidden=!custom;$('useLastImport').hidden=custom||!pack;
 $('customPackTitle').textContent=custom&&pack?pack.name+' · '+pack.cards.length+' desítek':'';
 $('workbookImport').disabled=workBusy;$('templateDownload').disabled=workBusy;$('exportWorkbook').disabled=workBusy;$('useLastImport').disabled=workBusy;$('useBuiltin').disabled=workBusy;
 const opt=$('exportTopic').querySelector('option[value="__custom__"]');if(pack&&!opt){const o=el('option','','Vlastní načtená sada');o.value='__custom__';$('exportTopic').append(o);}syncTopics();
}
function selectDeck(useImported){
 custom=!!useImported&&!!pack;cards=custom?pack.cards:builtinCards;key=custom?'bernio-deset-v3-import-'+pack.id:builtinKey;
 try{localStorage.setItem(customModeKey,custom?'yes':'no');}catch{}
 state=null;history=[];shownThrough=-1;lastRound=-1;lastScoreRound=null;seen=E.normalizeSeen(null);ledgerDirty=false;
 try{const d=JSON.parse(localStorage.getItem(key));if(d?.seen)seen=E.normalizeSeen(d.seen);}catch{}
 if(custom)M.prepare(pack,false).catch(e=>status(e.message,true));
 updateWorkbookUI();
}
function setBusy(on){workBusy=on;updateWorkbookUI();}
$('templateDownload').onclick=async()=>{if(workBusy)return;setBusy(true);try{W.download(await W.write(W.template()),'Deset-na-tahu-sablona.xlsx');status('Šablona byla připravena ke stažení.');}catch(e){status(e.message||'Šablonu se nepodařilo vytvořit.',true);}finally{setBusy(false);}};
$('workbookImport').onclick=()=>{$('workbookFile').value='';$('workbookFile').click();};
$('workbookFile').onchange=async()=>{const f=$('workbookFile').files?.[0];if(!f||workBusy)return;setBusy(true);status('Načítám Excel…');try{
 const next=await W.read(f);status('Kontroluji otázky a vzorce…');await M.prepare(next);await W.save(next);pack=next;selectDeck(true);status('Načteno '+next.cards.length+' desítek. Nastav hráče a začni hru.');
 }catch(e){status(e.message||'Import se nepodařil. Původní sada zůstala zachována.',true);}finally{setBusy(false);}
};
$('useLastImport').onclick=()=>{if(workBusy||!pack)return;selectDeck(true);status('');};
$('useBuiltin').onclick=()=>{if(workBusy)return;selectDeck(false);status('');};
$('customOrder').onchange=()=>{try{localStorage.setItem(customOrderKey,$('customOrder').value);}catch{}};
for(const name of ['Všechna témata',...[...new Set(builtinCards.map(c=>c.category))].sort((a,b)=>a.localeCompare(b,'cs'))]){const o=el('option','',name);o.value=name==='Všechna témata'?'__all__':name;$('exportTopic').append(o);}
$('exportWorkbook').onclick=async()=>{if(workBusy)return;setBusy(true);status('Připravuji Excel…');try{const value=$('exportTopic').value,selected=value==='__custom__'?pack?.cards:value==='__all__'?builtinCards:builtinCards.filter(c=>c.category===value);if(!selected?.length)throw Error('Není co exportovat.');const file=await W.write(selected);W.download(file,'Deset-na-tahu-'+(value==='__all__'?'vse':value==='__custom__'?'vlastni':value.replace(/[^\p{L}\p{N}]+/gu,'-'))+'.xlsx');status('Exportováno '+selected.length+' desítek.');}catch(e){status(e.message||'Export se nepodařil.',true);}finally{setBusy(false);}};
function fillText(node,text){if(custom)M.fill(node,text);else node.textContent=text;}
function picture(d,alt,cls){const img=el('img',cls);img.src=d;img.alt=alt;img.draggable=false;return img;}
function setPicture(node,d){node.hidden=!d;if(d)node.src=d;else node.removeAttribute('src');}
function answerContent(node,item){fillText(node,item.answer);if(item.answerImage)node.append(picture(item.answerImage,'Obrázek správné odpovědi','custom-answer-picture'));}
function addClue(node,item){if(item.clueImage){node.append(flagImage(item,'flag-picture custom-clue-picture'));if(item.clue)node.append(clueLabel(item));}else node.append(imageUrl(item)?flagImage(item,'flag-picture'):clueLabel(item));}
function compact(s){return String(s).replaceAll('Deklarace nezávislosti Spojených států amerických','Nezávislost USA').replaceAll('Osudy dobrého vojáka Švejka za světové války','Dobrý voják Švejk').replaceAll('Vznik Československa','Vznik ČSR').replaceAll('Mistrovství světa ve fotbale ','MS ve fotbale ').replaceAll('Letní olympijské hry ','LOH ').replaceAll('Zimní olympijské hry ','ZOH ').replaceAll('Pulp Fiction: Historky z podsvětí','Pulp Fiction').replaceAll('Hobit aneb Cesta tam a zase zpátky','Hobit');}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function clueLabel(item){const span=el('span','clue',item.role?undefined:custom?undefined:compact(item.clue));if(custom)fillText(span,item.clue);if(item.role&&item.film){span.append(el('span','cast-role',item.role),el('span','cast-film',item.film));}return span;}
function imageUrl(item){return item.clueImage||(item.shape?(shapes[item.shape]||legacyShapes[item.shape]):flags[item.flag]);}
function imageAlt(item){if(item.clueImage)return 'Obrázek k otázce';return item.shape?'Hádaný obrys státu':'Hádaná vlajka';}
function flagImage(item,cls){const img=el('img',cls);img.src=imageUrl(item);img.alt=imageAlt(item);img.draggable=false;return img;}
function renderTurn(play){const p=state.players[state.active];$('turnLabel').textContent=play?'Na tahu':'';$('turnName').textContent=play?p.name:state.phase==='won'?'Konec hry':'Konec kola';$('turnPoints').textContent=play?p.bank+' b.':'';$('turnPending').textContent=play&&p.pending?' +'+p.pending:'';$('turnBar').classList.toggle('round-end',!play);if(!play){clearTimeout(flashTimer);$('turnFlash').classList.remove('show');}}
function render(){if(!state){showSetup();return;}$('setup').hidden=true;$('play').hidden=false;const c=currentCard(),play=state.phase==='play';$('round').textContent='KOLO '+state.round;$('deck').textContent=(state.index+1)+' / '+state.order.length+' karet • cíl '+state.target;renderTurn(play);$('topic').textContent=c.category+' · '+(c.kind||'OTÁZKA');fillText($('question'),c.question);setPicture($('questionPicture'),c.questionImage);$('board').classList.toggle('custom-board',custom);$('remaining').textContent=play?state.results.filter(x=>!x).length+'/10':'10/10';$('chips').replaceChildren();c.items.forEach((item,i)=>{const b=el('button','chip');b.style.gridArea=cells[i].join('/');b.type='button';b.dataset.slot=i;b.setAttribute('aria-label',`Žeton ${i+1}: ${item.clue}`);const r=state.results[i],shown=r||!play,image=!!imageUrl(item);if(image)b.classList.add('flag-chip');if(item.clueImage||item.answerImage)b.classList.add('custom-image-chip');if(item.shape)b.classList.add('shape-chip');if(item.role&&item.film)b.classList.add('cast-chip');if(shown){b.dataset.result=r?r.result:'shown';b.disabled=true;addClue(b,item);const answer=el('span','exposed');if(custom)answerContent(answer,item);else answer.textContent=compact(item.answer);b.append(answer);if(r)b.setAttribute('aria-label',item.clue+': '+item.answer+', '+(r.result==='right'?'správně':'špatně'));}else{b.append(el('span','token',c.kind==='Řazení'?'?':String(i+1)));addClue(b,item);wireVoiceTile(b,i);}$('chips').append(b);});
$('pass').hidden=!play;$('next').hidden=state.phase!=='round';$('sources').hidden=custom||play&&!state.results.some(Boolean);$('undo').disabled=!history.length;$('status').textContent=state.message;
if(lastRound!==state.round){lastRound=state.round;$('board').classList.remove('new');void $('board').offsetWidth;$('board').classList.add('new');}
if(play){lastScoreRound=null;}else{const mark=state.round+':'+state.phase;if(lastScoreRound!==mark){lastScoreRound=mark;showScores();}}}
function chooseFlip(i){const b=$('chips').querySelector(`[data-slot="${i}"]`);if(b)b.classList.add('flip');}
function select(i,voice=false){if(state.phase!=='play'||state.results[i])return;const c=currentCard(),item=c.items[i];selected=i;revealed=false;$('answerPlayer').textContent=state.players[state.active].name+' · ŽETON '+(i+1);const picture=imageUrl(item);fillText($('clue'),picture&&!item.clueImage?'':item.clue);$('clue').hidden=!!picture&&(!item.clueImage||!item.clue);setPicture($('answerQuestionPicture'),c.questionImage);$('answerFlag').hidden=!picture;$('answerFlag').classList.toggle('answer-shape',!!item.shape);$('answerFlag').classList.toggle('custom-answer-picture',!!item.clueImage);$('answerFlag').alt=picture?imageAlt(item):'';if(picture)$('answerFlag').src=picture;else $('answerFlag').removeAttribute('src');fillText($('answerInstruction'),c.question);$('voiceReview').hidden=!voice;$('answerValue').hidden=true;$('itemSource').hidden=true;$('answerValue').textContent='';$('reveal').hidden=voice;$('judge').hidden=true;$('continueAnswer').hidden=true;$('cancelAnswer').hidden=false;$('answerDialog').showModal();if(!voice)reveal();}
function reveal(){if(selected===null||revealed)return;$('voiceReview').hidden=true;revealed=true;const item=currentCard().items[selected];answerContent($('answerValue'),item);$('itemSource').hidden=!item.source;if(item.source)$('itemSource').href=item.source;$('answerValue').hidden=false;$('reveal').hidden=true;$('judge').hidden=false;$('continueAnswer').hidden=true;$('cancelAnswer').hidden=true;$('answerInstruction').textContent='';$('right').focus();}
function judge(correct){if(!revealed||selected===null)return;const slot=selected;endVoice();selected=null;revealed=false;$('answerDialog').close();change(E.answer,slot,correct);chooseFlip(slot);}
function showScores(){if(!state)return;const list=$('scoreRows'),play=state.phase==='play',won=state.phase==='won';list.replaceChildren();$('scoreRound').textContent=won?'KONEC HRY':play?'KOLO '+state.round:'PO '+state.round+'. KOLE';$('scoreTitle').textContent=won?'Konečné pořadí':'Celkové skóre';$('scoreWinner').hidden=!won;$('scoreWinner').textContent=won?'★ '+state.winner.map(i=>state.players[i].name).join(' a '):'';for(const p of E.rank(state.players)){const row=el('div','score-row'+(play&&state.active===p.i?' active':'')+(p.rank===1?' leader':''));const rank=el('span','score-rank',p.rank+'.'),name=el('span','score-name',p.name),score=el('span','score-value',String(p.bank)+' b.');if(p.pending)score.append(el('small','pending',' +'+p.pending));if(p.out&&play)name.append(el('small','score-out',' · konec tahu'));row.append(rank,name,score);list.append(row);}$('scoreNext').hidden=play||won;$('scoreNew').hidden=!won;$('closeScore').textContent=play?'Zavřít':'Zobrazit kartu';if(!$('scoreDialog').open)$('scoreDialog').showModal();}

// A normal tap still reveals the answer. A held tile captures speech before
// revealing it. Audio is handled by the browser's recognizer, never saved here.
const V=window.QuizVoice,Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const voiceConsentKey='bernio-deset-voice-online-v1';
let voiceConsent=false,localSpeech=false,hold=null,speech=null,ignoreClickUntil=0;
try{voiceConsent=localStorage.getItem(voiceConsentKey)==='yes';}catch{}
if(Recognition?.available){Promise.resolve().then(()=>Recognition.available({langs:['cs-CZ'],processLocally:true})).then(x=>{localSpeech=x==='available';}).catch(()=>{});}
// Optional one-time microphone permission before the first question; holding
// a tile still offers the existing first-use consent if this is skipped.
const micOfferKey='bernio-deset-mic-offer-v1';let micOffered=false,micReady=false,micChecking=false,micPending=false;
const micDialog=$('micDialog');
function deferMic(){micOffered=true;try{localStorage.setItem(micOfferKey,String(Date.now()+86400000))}catch{}if(micDialog.open)micDialog.close();}
async function maybeMic(){
 if(!micReady||micOffered||micChecking||micPending||!Recognition||!navigator.mediaDevices?.getUserMedia||voiceConsent||speech||hold||document.hidden||document.querySelector('dialog[open]'))return;
 try{if(Number(localStorage.getItem(micOfferKey))>Date.now())return;}catch{}
 micChecking=true;
 let permission='prompt';try{permission=(await navigator.permissions.query({name:'microphone'})).state;}catch{}
 micChecking=false;
 if(micOffered||voiceConsent||speech||hold||document.hidden||document.querySelector('dialog[open]'))return;
 if(permission==='denied'||localSpeech&&permission==='granted')return;
 micOffered=true;
 $('micNotice').textContent=localSpeech?'Pro hlasové odpovědi. Rozpoznávání poběží místně, bez odesílání zvuku.':'Pro hlasové odpovědi. Prohlížeč může při rozpoznávání odeslat zvuk své službě; hra nahrávky neukládá.';
 micDialog.showModal();
}
window.addEventListener('bernio-install-settled',()=>{micReady=true;setTimeout(maybeMic,250);});
document.addEventListener('close',()=>{if(!micOffered&&micReady)setTimeout(maybeMic,250);},true);
$('micLater').addEventListener('click',deferMic);
micDialog.addEventListener('cancel',e=>{e.preventDefault();deferMic();});
$('micAllow').addEventListener('click',async()=>{
 if(micPending)return;micPending=true;$('micAllow').disabled=true;
 $('micStatus').hidden=false;$('micStatus').textContent='Čekám na povolení…';
 if(!localSpeech){voiceConsent=true;try{localStorage.setItem(voiceConsentKey,'yes')}catch{}}
 try{
  // Ask the browser only after the user deliberately taps Allow. Do not retain
  // a stream or send audio; release every track immediately after permission.
  const stream=await navigator.mediaDevices.getUserMedia({audio:true});for(const track of stream.getTracks())track.stop();
  deferMic();
 }catch{
  $('micStatus').textContent='Mikrofon není povolený. Můžeš hrát ručně nebo ho zkusit povolit při diktování.';
  $('micAllow').disabled=false;
 }finally{micPending=false;}
});
const errors={'not-allowed':'Mikrofon nebyl povolen. Zkus diktování znovu nebo odpověď napiš.','service-not-allowed':'Rozpoznávání v tomto prohlížeči není dostupné. Zkus jiný způsob nebo odpověď napiš.','network':'Rozpoznávání potřebuje funkční internet. Odpověď můžeš napsat.','no-speech':'Nepodařilo se zachytit řeč. Zkus to znovu.','audio-capture':'Mikrofon není dostupný. Odpověď můžeš napsat.','language-not-supported':'Čeština není v tomto rozpoznávači dostupná. Odpověď napiš.'};
function speechValid(s){return !!s&&speech===s&&state?.phase==='play'&&state.index===s.index&&state.active===s.player&&!state.results[s.slot];}
function newSpeech(i){return {slot:i,index:state.index,player:state.active,recognizer:null,phase:'idle',status:'Připravuji mikrofon…',tone:'',transcript:'',final:false,confidence:null,edited:false,released:false,stopRequested:false,timer:null,limit:null};}
function voiceDisplay(s){
 if(!speechValid(s))return;
 const live=$('voiceLive'),panel=$('voicePanelStatus'),tone=s.tone;
 for(const n of [live,panel]){n.classList.toggle('listening',tone==='listening');n.classList.toggle('hearing',tone==='hearing');}
 $('voiceLiveStatus').textContent=s.status;$('voiceLiveText').textContent=s.transcript;
 $('voiceStatus').textContent=s.status;
 if(!s.released)return;
 $('voiceNotice').hidden=!!(localSpeech||voiceConsent||!Recognition);
 $('voiceStart').hidden=!Recognition||['starting','recording','processing'].includes(s.phase);
 $('voiceStart').textContent=!localSpeech&&!voiceConsent?'🎙 Povolit diktování':'🎙 Diktovat znovu';
 $('voiceStop').hidden=!['starting','recording'].includes(s.phase);
 $('voiceInput').disabled=['starting','recording','processing'].includes(s.phase);
 if(!s.edited)$('voiceInput').value=s.transcript;
 updateVoiceGrade();
}
function updateVoiceGrade(){
 const s=speech;if(!speechValid(s)||!s.released||$('voiceReview').hidden||s.manual)return;
 const input=$('voiceInput').value.trim(),v=$('voiceVerdict'),busy=['starting','recording','processing'].includes(s.phase);
 // A spoken answer is complete when the recognizer finishes. For typed input
 // the player must submit once before seeing the correct answer.
 if(!busy&&s.phase==='done'&&s.transcript&&!s.edited)s.compact=true;
 const compact=!!s.compact;
 // Keep focus order aligned with the visible button order.
 const manual=$('voiceManual'),buttons=$('voiceButtons');
 if(compact&&manual.nextElementSibling!==buttons)buttons.before(manual);
 if(!compact&&buttons.nextElementSibling!==manual)buttons.after(manual);
 $('answerDialog').classList.toggle('compact-voice',compact);
 $('voiceCorrect').hidden=!compact;
 if(compact){revealed=true;answerContent($('voiceCorrectValue'),currentCard().items[s.slot]);$('cancelAnswer').hidden=true;}
 $('voiceStart').hidden=compact||!Recognition||busy;
 $('voiceStop').hidden=compact||!['starting','recording'].includes(s.phase);
 $('voiceManual').hidden=false;
 const item=currentCard().items[s.slot],manualMath=custom&&(item.answerImage||M.has(item.answer)||/[-+*/=^<>−×÷\\]/.test(item.answer)&&/\d/.test(item.answer));let g=input&&!busy?(manualMath?{status:'uncertain'}:V.grade(currentCard(),item,input)):{status:'empty'};
 if(!s.edited&&(!s.final||s.confidence!==null&&s.confidence>0&&s.confidence<.45)&&g.status!=='empty')g={status:'uncertain'};
 s.grade=g;
 v.hidden=!compact||g.status==='empty';
 v.dataset.grade=g.status;
 v.textContent=g.status==='right'?'✓ Správně':g.status==='wrong'?'✕ Špatně':'? Nevím';
 $('voiceInput').dataset.grade=compact?g.status:'';
 const manualOnly=compact&&g.status==='uncertain';
 $('voiceReview').classList.toggle('manual-only',manualOnly);
 $('voiceConfirm').hidden=manualOnly;
 $('voiceButtons').hidden=manualOnly;
 $('voiceConfirm').disabled=busy||!input;
 $('voiceConfirm').textContent=compact?'Potvrdit':'Vyhodnotit';
}
function finishSpeech(s,status){
 if(!speechValid(s))return;
 clearTimeout(s.timer);clearTimeout(s.limit);s.timer=s.limit=null;
 s.phase='done';s.tone='';s.status=status||(s.transcript?'Přepis je připravený.':'Nic jsem neslyšel. Zkus diktovat znovu nebo odpověď napiš.');
 voiceDisplay(s);
}
function startSpeech(s){
 if(!speechValid(s)||!Recognition||s.recognizer)return;
 if(!localSpeech&&!voiceConsent){s.status='Nejdřív povol diktování.';voiceDisplay(s);return;}
 s.transcript='';s.final=false;s.confidence=null;s.edited=false;s.grade=null;
 let r;try{r=new Recognition()}catch{finishSpeech(s,'Rozpoznávání řeči není dostupné. Odpověď můžeš napsat.');return;}s.recognizer=r;s.phase='starting';s.tone='';s.status='Připravuji mikrofon…';s.stopRequested=false;
 r.lang='cs-CZ';r.interimResults=true;r.continuous=false;r.maxAlternatives=1;
 if(localSpeech&&'processLocally' in r)r.processLocally=true;
 const alive=()=>speechValid(s)&&s.recognizer===r;
 const status=(text,tone)=>{if(!alive())return;s.status=text;s.tone=tone;voiceDisplay(s);};
 r.onstart=()=>{if(!alive())return;s.phase='recording';status('Mluv, poslouchám…','listening');if(s.stopRequested)stopSpeech(s);};
 r.onaudiostart=()=>status('Mikrofon je zapnutý','listening');
 r.onsoundstart=()=>status('Slyším zvuk','hearing');
 r.onspeechstart=()=>status('Slyším tě…','hearing');
 r.onsoundend=()=>{if(alive()&&s.phase==='recording')status('Poslouchám…','listening');};
 r.onspeechend=()=>{if(alive()&&s.phase==='recording')status('Zpracovávám řeč…','listening');};
 r.onresult=e=>{
   if(!alive())return;
   const chunks=[];let allFinal=true,lastConfidence=null;
   for(let i=0;i<e.results.length;i++){const res=e.results[i];if(!res[0])continue;chunks.push(res[0].transcript);allFinal=allFinal&&!!res.isFinal;if(Number.isFinite(res[0].confidence))lastConfidence=res[0].confidence;}
   s.transcript=chunks.join(' ').trim().slice(0,160);s.final=allFinal&&!!s.transcript;s.confidence=lastConfidence;
   status(s.final?'Odpověď zachycena.':'Slyším tě…',s.final?'listening':'hearing');
 };
 r.onerror=e=>{
   if(!alive())return;
   s.recognizer=null;
   if(localSpeech&&['service-not-allowed','language-not-supported'].includes(e.error)){localSpeech=false;s.status='Místní čeština není dostupná. Můžeš povolit online diktování.';finishSpeech(s,s.status);}
   else finishSpeech(s,errors[e.error]||'Diktování se nepodařilo. Odpověď můžeš napsat.');
 };
 r.onend=()=>{if(!alive())return;s.recognizer=null;finishSpeech(s);};
 try{r.start();s.limit=setTimeout(()=>{if(alive())stopSpeech(s);},15000);voiceDisplay(s);}
 catch{ s.recognizer=null;finishSpeech(s,'Mikrofon se nepodařilo spustit. Zkus diktování tlačítkem nebo napiš odpověď.'); }
}
function stopSpeech(s){
 if(!speechValid(s)||!s.recognizer)return;
 s.stopRequested=true;
 if(s.phase==='starting'){if(!s.timer)s.timer=setTimeout(()=>{if(s.recognizer){const r=s.recognizer;s.recognizer=null;try{r.abort()}catch{}finishSpeech(s,'Mikrofon se nepodařilo spustit včas. Zkus diktovat znovu.');}},6000);return;}
 if(s.phase==='processing')return;
 clearTimeout(s.limit);clearTimeout(s.timer);s.phase='processing';s.status='Rozpoznávám odpověď…';s.tone='';voiceDisplay(s);
 try{s.recognizer.stop();}catch{}
 s.timer=setTimeout(()=>{if(!speechValid(s)||!s.recognizer)return;const r=s.recognizer;s.recognizer=null;try{r.abort()}catch{}finishSpeech(s,s.transcript?'Zkontroluj zachycený přepis.':'Rozpoznávání nereaguje. Zkus to znovu nebo odpověď napiš.');},8000);
}
function endVoice(){
 const s=speech;speech=null;if(hold){clearTimeout(hold.timer);hold.button.classList.remove('voice-held');hold=null;}
 if(s){clearTimeout(s.timer);clearTimeout(s.limit);const r=s.recognizer;s.recognizer=null;if(r)try{r.abort()}catch{}}
 $('voiceLive').hidden=true;$('voiceReview').hidden=true;$('answerDialog').classList.remove('compact-voice');$('voiceReview').classList.remove('manual-only');$('voiceInput').value='';$('voiceInput').dataset.grade='';$('voiceInput').disabled=false;$('voiceVerdict').hidden=true;$('voiceCorrect').hidden=true;$('voiceConfirm').hidden=false;$('voiceManual').hidden=false;$('voiceButtons').hidden=false;
}
function showVoiceReview(s){
 if(!speechValid(s))return;
 s.released=true;$('voiceLive').hidden=true;
 select(s.slot,true);
 if(!Recognition){s.phase='done';s.status='Tento prohlížeč nepodporuje diktování. Odpověď můžeš napsat.';}
 else if(!localSpeech&&!voiceConsent&&s.phase==='idle')s.status='Před prvním použitím povol diktování.';
 voiceDisplay(s);
}
function heldVoice(h){
 if(hold!==h||state.phase!=='play'||state.results[h.i]||$('answerDialog').open)return;
 h.started=true;h.button.classList.add('voice-held');speech=newSpeech(h.i);$('voiceLive').hidden=false;
 if(!Recognition)speech.status='Diktování není dostupné. Pusť a napiš odpověď.';
 else if(!localSpeech&&!voiceConsent)speech.status='Poprvé je potřeba povolit diktování.';
 else startSpeech(speech);
 voiceDisplay(speech);
}
function wireVoiceTile(b,i){
 b.setAttribute('aria-description','Klepni pro odkrytí, podrž pro diktování.');
 b.addEventListener('pointerdown',e=>{
   if(!e.isPrimary||e.button!==0||hold||speech||state.phase!=='play'||state.results[i])return;
   const h={id:e.pointerId,x:e.clientX,y:e.clientY,i,button:b,started:false,timer:null};
   hold=h;h.timer=setTimeout(()=>heldVoice(h),420);
   try{b.setPointerCapture(e.pointerId)}catch{}
 });
 b.addEventListener('pointermove',e=>{if(hold?.id!==e.pointerId||hold.started)return;if(Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>15){clearTimeout(hold.timer);hold=null;ignoreClickUntil=performance.now()+500;}});
 b.addEventListener('pointerup',e=>{
   if(hold?.id!==e.pointerId)return;const h=hold;hold=null;clearTimeout(h.timer);b.classList.remove('voice-held');
   if(!h.started)return;e.preventDefault();ignoreClickUntil=performance.now()+600;
   const s=speech;if(!speechValid(s))return;showVoiceReview(s);if(s.recognizer)stopSpeech(s);
 });
 const cancel=e=>{if(hold?.id!==e.pointerId)return;const h=hold;hold=null;clearTimeout(h.timer);b.classList.remove('voice-held');if(h.started){ignoreClickUntil=performance.now()+600;endVoice();}};
 b.addEventListener('pointercancel',cancel);b.addEventListener('lostpointercapture',cancel);
 b.addEventListener('contextmenu',e=>e.preventDefault());
 b.addEventListener('click',e=>{if(performance.now()<ignoreClickUntil||speech||hold?.started){e.preventDefault();return;}select(i);});
 // Accessible alternative for keyboard users; a short normal Enter remains manual.
 b.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.shiftKey&&!speech){e.preventDefault();speech=newSpeech(i);showVoiceReview(speech);}});
}
$('voiceInput').addEventListener('input',()=>{if(!speech)return;speech.edited=true;speech.transcript=$('voiceInput').value;updateVoiceGrade();});
$('voiceInput').addEventListener('keydown',e=>{if(e.key==='Enter'&&!$('voiceConfirm').disabled){e.preventDefault();$('voiceConfirm').click();}});
$('voiceStart').onclick=()=>{
 const s=speech;if(!speechValid(s)||!Recognition)return;
 if(!localSpeech&&!voiceConsent){voiceConsent=true;try{localStorage.setItem(voiceConsentKey,'yes')}catch{}}
 startSpeech(s);
};
$('voiceStop').onclick=()=>{if(speech)stopSpeech(speech);};
$('voiceConfirm').onclick=()=>{
 const s=speech;if(!speechValid(s)||!s.grade||$('voiceConfirm').disabled)return;
 if(!s.compact){s.compact=true;updateVoiceGrade();return;}
 const g=s.grade.status;if(g==='right'||g==='wrong')judge(g==='right');
};
$('voiceManual').onclick=()=>{
 const s=speech;if(!speechValid(s))return;
 if(s.compact){
   s.manual=true;revealed=true;$('voiceInput').disabled=true;$('voiceButtons').hidden=true;$('voiceManual').hidden=true;$('voiceReview').classList.remove('manual-only');$('judge').hidden=false;$('right').focus();
 }else{endVoice();reveal();}
};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&speech&&!speech.compact){const hadReview=$('answerDialog').open&&!revealed;endVoice();if(hadReview){selected=null;$('answerDialog').close();}}});
window.addEventListener('pagehide',endVoice);

$('answerDialog').addEventListener('cancel',e=>{if(revealed)e.preventDefault();else{endVoice();selected=null;}});$('cancelAnswer').onclick=()=>{if(!revealed){endVoice();selected=null;$('answerDialog').close();}};$('reveal').onclick=reveal;$('right').onclick=()=>judge(true);$('wrong').onclick=()=>judge(false);$('count').onchange=updateNames;$('start').onclick=start;$('pass').onclick=()=>change(E.pass);$('next').onclick=()=>change(E.next);$('undo').onclick=()=>{if(!history.length)return;if($('winDialog').open)$('winDialog').close();if($('scoreDialog').open)$('scoreDialog').close();const before=state;state=history.pop();store();render();if(changedTurn(before))flash();};$('score').onclick=showScores;$('closeScore').onclick=()=>$('scoreDialog').close();$('scoreNext').onclick=()=>{$('scoreDialog').close();change(E.next);};$('scoreNew').onclick=reset;$('rules').onclick=()=>$('rulesDialog').showModal();$('closeRules').onclick=()=>$('rulesDialog').close();$('sources').onclick=()=>{const c=currentCard(),list=$('answerSources');$('cardSource').textContent=c.source+' · '+(c.note||'Ověřeno 24. 12. 2026.');list.replaceChildren();c.items.forEach((x,i)=>{if(state.phase==='play'&&!state.results[i])return;const li=el('li','',x.clue+': '+x.answer);if(x.source){const a=el('a','',' zdroj');a.href=x.source;a.target='_blank';a.rel='noopener noreferrer';li.append(a);}if(x.source2){const a=el('a','',' · druhý zdroj');a.href=x.source2;a.target='_blank';a.rel='noopener noreferrer';li.append(a);}list.append(li);});$('sourcesDialog').showModal();};$('closeSources').onclick=()=>$('sourcesDialog').close();$('newGame').onclick=()=>{if(state)$('confirmDialog').showModal();else showSetup();};$('keep').onclick=()=>$('confirmDialog').close();function reset(){for(const id of ['confirmDialog','winDialog','scoreDialog'])if($(id).open)$(id).close();clearTimeout(flashTimer);$('turnFlash').classList.remove('show');state=null;history=[];shownThrough=-1;lastScoreRound=null;store();showSetup();}$('reset').onclick=reset;$('winNew').onclick=reset;$('closeWin').onclick=()=>$('winDialog').close();setupTopics();(async()=>{try{pack=await W.load();}catch{}let desired=false;try{desired=localStorage.getItem(customModeKey)==='yes';$('customOrder').value=localStorage.getItem(customOrderKey)==='random'?'random':'excel';}catch{}selectDeck(desired);if(custom?restoreCustom():restore())render();else showSetup();})();
})();
