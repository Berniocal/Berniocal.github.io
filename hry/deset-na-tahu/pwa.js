(()=>{'use strict';const RELEASE=6,button=document.getElementById('install');let prompt=null;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;button.hidden=false;});
window.addEventListener('appinstalled',()=>{prompt=null;button.hidden=true;});
button.addEventListener('click',async()=>{if(!prompt)return;const p=prompt;prompt=null;button.hidden=true;await p.prompt();await p.userChoice;});
if('serviceWorker' in navigator){let hadController=!!navigator.serviceWorker.controller,reloading=false,registration=null,lastCheck=0,checking=false;
 navigator.serviceWorker.addEventListener('controllerchange',()=>{if(hadController&&!reloading){reloading=true;location.reload();}hadController=true;});
 const update=async(force=false)=>{if(!registration||checking||navigator.onLine===false||(!force&&Date.now()-lastCheck<60_000))return;checking=true;lastCheck=Date.now();try{const u=new URL('./version.json',location.href);u.searchParams.set('check',Date.now());const r=await fetch(u,{cache:'no-store'});const remote=r.ok?Number((await r.json()).version):0;if(Number.isSafeInteger(remote)&&remote>RELEASE){registration=await navigator.serviceWorker.register('./sw.js?v='+remote,{scope:'./',updateViaCache:'none'});}else await registration.update();}catch{}finally{checking=false;}};
 window.addEventListener('load',async()=>{try{registration=await navigator.serviceWorker.register('./sw.js?v='+RELEASE,{scope:'./',updateViaCache:'none'});await update(true);}catch(error){console.warn('Offline režim není dostupný:',error);}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)update();});window.addEventListener('focus',()=>update());window.addEventListener('online',()=>update(true));
}
})();
