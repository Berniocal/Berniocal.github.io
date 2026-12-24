(()=>{'use strict';const button=document.getElementById('install');let prompt=null;
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();prompt=event;button.hidden=false;});
window.addEventListener('appinstalled',()=>{prompt=null;button.hidden=true;});
button.addEventListener('click',async()=>{if(!prompt)return;const p=prompt;prompt=null;button.hidden=true;await p.prompt();await p.userChoice;});
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(error=>console.warn('Offline režim není dostupný:',error)));}
})();
