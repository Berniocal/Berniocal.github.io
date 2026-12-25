(()=>{'use strict';const RELEASE=10,button=document.getElementById('install');let prompt=null;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;button.hidden=false;});
window.addEventListener('appinstalled',()=>{prompt=null;button.hidden=true;});
button.addEventListener('click',async()=>{if(!prompt)return;const p=prompt;prompt=null;button.hidden=true;await p.prompt();await p.userChoice;});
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
