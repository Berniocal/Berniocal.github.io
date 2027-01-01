(()=>{'use strict';const RELEASE=22,button=document.getElementById('install');let prompt=null;
const offer=document.getElementById('installDialog'),choices=document.getElementById('installChoices'),instructions=document.getElementById('installInstructions'),title=document.getElementById('installTitle');
const preferenceKey='bernio-deset-na-tahu-install-preference',day=24*60*60*1000;
let offered=false,installed=false,offerTimer=null,pointerActive=false,nativePending=false;
function installSettled(){if(!offer.open&&!nativePending)window.dispatchEvent(new Event('bernio-install-settled'));}
const standalone=()=>installed||navigator.standalone===true||['standalone','fullscreen','minimal-ui','window-controls-overlay'].some(mode=>matchMedia('(display-mode: '+mode+')').matches);
const appleManual=()=>/iPad|iPhone|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const manualAvailable=()=>appleManual()&&/Safari/i.test(navigator.userAgent)&&!/CriOS|FxiOS|EdgiOS|OPiOS|GSA/i.test(navigator.userAgent);
let preference='';try{preference=localStorage.getItem(preferenceKey)||'';}catch{}
function remember(value){preference=String(value);try{localStorage.setItem(preferenceKey,preference);}catch{}}
function eligible(){return !standalone()&&(!!prompt||manualAvailable());}
function syncButton(){button.hidden=!eligible();}
function showChoices(){title.textContent='Přidat hru na plochu?';choices.hidden=false;instructions.hidden=true;}
function maybeOffer(){
 if(offered||!eligible()||preference==='never'||Number(preference)>Date.now()||document.hidden||pointerActive||document.querySelector('dialog[open]')||!document.getElementById('voiceLive').hidden)return;
 offered=true;showChoices();offer.showModal();
}
function requestOffer(){clearTimeout(offerTimer);offerTimer=setTimeout(maybeOffer,350);}
function postpone(){offered=true;remember(Date.now()+day);if(offer.open)offer.close();}
function never(){offered=true;remember('never');if(offer.open)offer.close();}
function manualHelp(){offered=true;title.textContent='Přidat na plochu';choices.hidden=true;instructions.hidden=false;if(!offer.open)offer.showModal();}
async function install(){
 if(!eligible())return;
 offered=true;
 if(prompt){
  const p=prompt;prompt=null;nativePending=true;if(offer.open)offer.close();syncButton();
  // Native prompt requires the direct click gesture. Do not await before calling it.
  try{await p.prompt();await p.userChoice;}catch{}
  // A dismissed native prompt must not trigger more automatic offers today.
  // Never remains respected if a user later initiates manual installation.
  if(preference!=='never')remember(Date.now()+day);
  nativePending=false;installSettled();
 }else manualHelp();
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();if(standalone())return;prompt=event;syncButton();requestOffer();});
window.addEventListener('appinstalled',()=>{installed=true;prompt=null;clearTimeout(offerTimer);if(offer.open)offer.close();syncButton();});
button.addEventListener('click',install);
document.getElementById('installNow').addEventListener('click',install);
document.getElementById('installLater').addEventListener('click',postpone);
document.getElementById('installNever').addEventListener('click',never);
document.getElementById('installDone').addEventListener('click',()=>{if(preference==='never'){offer.close();}else postpone();});
offer.addEventListener('cancel',e=>{e.preventDefault();if(preference==='never')offer.close();else postpone();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden){syncButton();requestOffer();}});
document.addEventListener('close',()=>{if(!offered)requestOffer();},true);
document.addEventListener('pointerdown',()=>{pointerActive=true;},true);
for(const ev of ['pointerup','pointercancel'])document.addEventListener(ev,()=>{pointerActive=false;if(!offered&&eligible())requestOffer();},true);
offer.addEventListener('close',installSettled);
window.addEventListener('load',()=>{syncButton();requestOffer();setTimeout(installSettled,1200);});
syncButton();
if('serviceWorker' in navigator){let reloading=false,registration=null,lastCheck=0,checking=false;
 const workerVersion=worker=>{if(!worker)return Promise.resolve(null);return new Promise(resolve=>{const c=new MessageChannel(),timer=setTimeout(()=>{c.port1.close();resolve(null);},500);c.port1.onmessage=e=>{clearTimeout(timer);c.port1.close();resolve(Number(e.data?.version)||null);};try{worker.postMessage({type:'BERNIO_VERSION'},[c.port2]);}catch{clearTimeout(timer);c.port1.close();resolve(null);}});};
 // Opening the UI does not depend on these network or worker operations.
 const reloadIfNew=async()=>{const v=await workerVersion(navigator.serviceWorker.controller);if(v>RELEASE&&!reloading){reloading=true;location.reload();}};
 navigator.serviceWorker.addEventListener('controllerchange',reloadIfNew);
 const update=async(force=false)=>{if(checking||navigator.onLine===false||(!force&&Date.now()-lastCheck<60_000))return;checking=true;lastCheck=Date.now();const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),4000);try{
 const u=new URL('./version.json',location.href);u.searchParams.set('check',Date.now());const r=await fetch(u,{cache:'no-store',signal:ctrl.signal});const remote=r.ok?Number((await r.json()).version):0;
 if(Number.isSafeInteger(remote)&&remote>RELEASE){registration=await navigator.serviceWorker.register('./sw.js?v='+remote,{scope:'./',updateViaCache:'none'});}else if(registration)await registration.update();
 }catch{}finally{clearTimeout(timer);checking=false;}};
 window.addEventListener('load',async()=>{try{
 const existing=await navigator.serviceWorker.getRegistration(new URL('./',location.href).href);
 const installed=await workerVersion(existing?.active);
 // A cached older page must not downgrade an already newer active worker.
 if(installed>RELEASE){registration=existing;await reloadIfNew();return;}
 registration=await navigator.serviceWorker.register('./sw.js?v='+RELEASE,{scope:'./',updateViaCache:'none'});await update(true);
 }catch(error){console.warn('Offline režim není dostupný:',error);}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});window.addEventListener('focus',()=>update());window.addEventListener('online',()=>update(true));
}
})();
