// Original arcade simulation. All values are fictional game units.
export const STEP=1/30,WIDTH=1180,HEIGHT=740,R=20;
export const HEROES={
 iskra:{name:'Jiskra',hp:100,speed:210,damage:16,cool:.36,range:290,spread:0,attack:'laser',attackName:'Laser',shotSpeed:760,ability:'Výpad',desc:'Rychlý úzký laser na dálku. Speciál: krátký elektrický výpad, který zasáhne soupeře v cestě.'},
 kovak:{name:'Kovák',hp:160,speed:147,damage:30,cool:.72,range:245,spread:0,attack:'rocket',attackName:'Raketa',shotSpeed:400,ability:'Štít',desc:'Pomalejší energetické rakety zasáhnou i nepřátele těsně vedle cíle. Speciál: štít na 3 s a krátká tlaková vlna.'},
 spektrum:{name:'Spektrum',hp:128,speed:198,damage:35,cool:.56,range:118,spread:0,attack:'blade',attackName:'Čepel',arc:.72,ability:'Vlna',desc:'Energetickou čepelí seká více soupeřů nablízko najednou. Speciál: kruhová vlna.'}
};
const mirrored=(items)=>items.flatMap(([x,y,w,h])=>[[x,y,w,h],[WIDTH-x-w,HEIGHT-y-h,w,h]]);
export const MAPS={garden:{name:'Zelený okruh',floor:'#344e4a',walls:mirrored([[250,100,95,160],[450,90,90,44],[165,390,110,45],[400,510,95,130]]),decor:[[590,370,76],[160,180,52],[1020,560,52]],grass:mirrored([[375,170,220,75],[120,270,100,93],[300,305,120,115],[490,425,105,66]])},works:{name:'Strojovna',floor:'#3c4353',walls:mirrored([[285,85,48,180],[420,220,92,60],[200,480,135,55],[480,570,95,62]]),decor:[[590,370,80],[180,300,42],[1000,440,42]],grass:mirrored([[140,180,112,90],[355,110,110,80],[355,345,165,83],[525,458,90,72]])},dunes:{name:'Pískové údolí',floor:'#665341',walls:mirrored([[240,155,130,50],[425,70,50,175],[180,460,50,125],[425,465,128,45]]),decor:[[590,370,75],[110,270,45],[1070,470,45]],grass:mirrored([[120,240,120,100],[300,280,148,82],[345,390,65,112],[487,100,115,110]])}};
export const GRASS_SPEED=1.15;
export const grassAt=(map,x,y)=>(map.grass||[]).some(([a,b,w,h])=>x>=a&&x<a+w&&y>=b&&y<b+h);
export const neutral=()=>({mx:0,my:0,ax:0,ay:0,fire:false,special:false});
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)), finite=x=>typeof x==='number'&&Number.isFinite(x)?x:0;
const magnitude=(x,y)=>Math.hypot(x,y),unit=(x,y)=>{const d=magnitude(x,y);return d?[x/d,y/d]:[0,0]};
export function sanitize(o){let mx=clamp(finite(o?.mx),-1,1),my=clamp(finite(o?.my),-1,1),d=magnitude(mx,my);if(d>1){mx/=d;my/=d}const [ax,ay]=unit(clamp(finite(o?.ax),-1,1),clamp(finite(o?.ay),-1,1));return {mx,my,ax,ay,fire:o?.fire===true,special:o?.special===true}}
export function blocked(map,x,y,r=R){if(x<r||y<r||x>WIDTH-r||y>HEIGHT-r)return true;return map.walls.some(([a,b,w,h])=>Math.hypot(x-clamp(x,a,a+w),y-clamp(y,b,b+h))<r)}
function canSee(map,x,y,xx,yy,r=4){const d=magnitude(xx-x,yy-y),steps=Math.ceil(d/12);for(let i=1;i<=steps;i++){const f=i/steps;if(blocked(map,x+(xx-x)*f,y+(yy-y)*f,r))return false}return true}
const round=x=>Math.round(x*10)/10;
export function config(raw={}){return {map:Object.hasOwn(MAPS,raw.map)?raw.map:'garden',difficulty:['easy','normal','hard'].includes(raw.difficulty)?raw.difficulty:'normal',size:[2,3,4].includes(+raw.size)?+raw.size:3,mode:raw.mode==='zone'?'zone':'duel',duration:[60,120,180].includes(+raw.duration)?+raw.duration:120}}
const keys=Object.keys(HEROES);
function spawn(state,p){const allies=state.players.filter(q=>q.team===p.team),i=allies.indexOf(p);p.x=p.team===0?94:WIDTH-94;p.y=120+(i+1)*(HEIGHT-240)/(allies.length+1);p.hp=HEROES[p.hero].hp;p.ammo=3;p.reload=0;p.cooldown=0;p.respawn=0;p.invuln=1.6;p.shield=0;p.dash=0;p.dashHits=new Set();p.lastHit=state.time;p.specialCharge=clamp(p.specialCharge||0,0,1);p.angle=p.team===0?0:Math.PI;p.input=neutral();p.pendingSpecial=false;p.pendingShot=null;p.botThink=0;p.botInput=neutral()}
export function createMatch(players,raw={},rng=Math.random){const cfg=config(raw),s={cfg,map:MAPS[cfg.map],players:[],shots:[],effects:[],scores:[0,0],time:0,left:cfg.duration,winner:null,ended:false,idCounter:0,zone:[0,0],zoneOwner:-1,goal:cfg.mode==='zone'?25:12,rng};if(players.length>cfg.size*2)throw Error('Příliš mnoho hráčů.');for(let i=0;i<players.length;i++){const a=players[i];let team=a.team===1?1:a.team===0?0:i%2;if(s.players.filter(p=>p.team===team).length>=cfg.size)team=1-team;if(s.players.filter(p=>p.team===team).length>=cfg.size)throw Error('Tým je plný.');s.players.push({id:String(a.id),name:String(a.name).slice(0,24),hero:Object.hasOwn(HEROES,a.hero)?a.hero:'iskra',team,bot:false,assisted:false,kos:0,downs:0,damage:0,specialCharge:.15,seq:-1,lastInput:0})}
for(let team=0;team<=1;team++)while(s.players.filter(p=>p.team===team).length<cfg.size){let i=s.players.filter(p=>p.team===team).length;let hero=keys[(i+team)%keys.length];s.players.push({id:`bot-${team}-${i}`,name:['Nox','Kubo','Luma','Riko','Mira','Orbit','Zeno','Piko'][team*4+i],hero,team,bot:true,assisted:false,kos:0,downs:0,damage:0,specialCharge:.15,seq:-1,lastInput:0})}s.players.forEach(p=>spawn(s,p));return s}
export function setInput(s,id,o,seq){const p=s.players.find(q=>q.id===id&&!q.bot);if(!p||!Number.isSafeInteger(seq)||seq<=p.seq||s.ended)return false;p.seq=seq;p.input=sanitize(o);if(o?.single===true)p.input.fire=false;if(o?.fireOnce===true&&p.hp>0&&!p.assisted&&magnitude(p.input.ax,p.input.ay)>.1)p.pendingShot={ax:p.input.ax,ay:p.input.ay};if(p.input.special)p.pendingSpecial=true;p.lastInput=s.time;return true}
export function setAssisted(s,id,value){const p=s.players.find(q=>q.id===id&&!q.bot);if(p){p.assisted=!!value;p.input=neutral();p.pendingSpecial=false;p.pendingShot=null;if(!value)p.seq=-1}}
// Coarse route graph around walls, recalculated only on a bot's decision tick.
const cell=42,cols=Math.floor(WIDTH/cell),rows=Math.floor(HEIGHT/cell);
const passCache=new WeakMap();function grid(map){let a=passCache.get(map);if(!a){a=Array.from({length:cols*rows},(_,i)=>!blocked(map,(i%cols+.5)*cell,(Math.floor(i/cols)+.5)*cell,R+3));passCache.set(map,a)}return a}
function pathVector(map,p,tx,ty){if(canSee(map,p.x,p.y,tx,ty,R+1))return unit(tx-p.x,ty-p.y);const a=grid(map),near=(x,y)=>{let best=-1,dist=Infinity;for(let i=0;i<a.length;i++)if(a[i]){let dx=(i%cols+.5)*cell-x,dy=(Math.floor(i/cols)+.5)*cell-y,d=dx*dx+dy*dy;if(d<dist){dist=d;best=i}}return best};const st=near(p.x,p.y),goal=near(tx,ty);if(st<0||goal<0)return [0,0];let prev=new Int32Array(a.length).fill(-1),q=[st];prev[st]=st;for(let k=0;k<q.length&&prev[goal]<0;k++){let i=q[k],x=i%cols,y=Math.floor(i/cols);for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){let nx=x+dx,ny=y+dy,j=ny*cols+nx;if(nx>=0&&nx<cols&&ny>=0&&ny<rows&&a[j]&&prev[j]<0){prev[j]=i;q.push(j)}}}if(prev[goal]<0)return unit(tx-p.x,ty-p.y);let i=goal;while(i!==st&&prev[i]!==st)i=prev[i];if(i===st)return unit(tx-p.x,ty-p.y);return unit((i%cols+.5)*cell-p.x,(Math.floor(i/cols)+.5)*cell-p.y)}
function bot(s,p){const diff=s.cfg.difficulty;const q=s.players.filter(q=>q.team!==p.team&&q.hp>0).sort((a,b)=>magnitude(a.x-p.x,a.y-p.y)-magnitude(b.x-p.x,b.y-p.y))[0];if(!q)return neutral();const h=HEROES[p.hero],dx=q.x-p.x,dy=q.y-p.y,d=magnitude(dx,dy),seen=canSee(s.map,p.x,p.y,q.x,q.y),[ux,uy]=unit(dx,dy);let [mx,my]=pathVector(s.map,p,q.x,q.y);if(s.cfg.mode==='zone'&&(!seen||d>h.range*.85)&&magnitude(p.x-WIDTH/2,p.y-HEIGHT/2)>55)[mx,my]=pathVector(s.map,p,WIDTH/2,HEIGHT/2);else if(h.attack==='blade'&&seen){let advance=d>h.range*.68?1:d<h.range*.40?-.2:.10;let side=diff==='easy'?.12:.35;if(Math.sin(s.time*1.6+p.name.charCodeAt(0))<0)side=-side;mx=ux*advance-uy*side;my=uy*advance+ux*side;}else if(seen&&d<h.range*.72){let retreat=d<h.range*.36?-.85:0,side=diff==='easy'?.12:diff==='hard'?.75:.45;if(Math.sin(s.time*1.6+p.team*2+p.name.charCodeAt(0))<0)side=-side;mx=ux*retreat-uy*side;my=uy*retreat+ux*side;if(blocked(s.map,p.x+mx*48,p.y+my*48)) {mx=ux*.4;my=uy*.4}}
const jitter=(s.rng()-.5)*(diff==='easy'?.73:diff==='normal'?.29:.11),angle=Math.atan2(dy,dx)+jitter;return sanitize({mx:mx*(diff==='easy'?.76:1),my:my*(diff==='easy'?.76:1),ax:Math.cos(angle),ay:Math.sin(angle),fire:seen&&d<(h.attack==='blade'?h.range:h.range+8)&&s.rng()>(diff==='easy'?.42:diff==='normal'?.12:.025),special:p.specialCharge>=1&&d<160&&seen&&diff!=='easy'})}
function move(s,p,dx,dy){const x=p.x+dx,y=p.y+dy;if(!blocked(s.map,x,p.y))p.x=x;if(!blocked(s.map,p.x,y))p.y=y;for(const q of s.players){if(q===p||q.hp<=0)continue;const d=magnitude(p.x-q.x,p.y-q.y);if(d>0&&d<2*R){const [ux,uy]=unit(p.x-q.x,p.y-q.y),a=(2*R-d)*.55;if(!blocked(s.map,p.x+ux*a,p.y+uy*a)){p.x+=ux*a;p.y+=uy*a}}}}
const EFFECT_TIME={down:.55,slash:.33,burst:.38,special:.45,hit:.25,fire:.25};
function effect(s,x,y,t,team,kind='',angle=0){const duration=EFFECT_TIME[t]??.25;s.effects.push({id:++s.idCounter,x,y,t,team,life:duration,kind,angle,duration});if(s.effects.length>60)s.effects.shift()}
function shot(s,p,angle,damage,range,speed,kind){const cos=Math.cos(angle),sin=Math.sin(angle);s.shots.push({id:++s.idCounter,owner:p.id,team:p.team,x:p.x+cos*(R+4),y:p.y+sin*(R+4),vx:cos*speed,vy:sin*speed,life:range/speed,damage,kind})}
function strike(s,p,h){
 if(h.attack==='blade'){
  effect(s,p.x,p.y,'slash',p.team,'blade',p.angle);
  for(const q of s.players){if(q.hp<=0||q.team===p.team||q.invuln>0)continue;const dx=q.x-p.x,dy=q.y-p.y,d=magnitude(dx,dy),off=Math.atan2(Math.sin(Math.atan2(dy,dx)-p.angle),Math.cos(Math.atan2(dy,dx)-p.angle));if(d<=h.range&&Math.abs(off)<=h.arc&&canSee(s.map,p.x,p.y,q.x,q.y))hit(s,q,p,h.damage,'blade')}
 }else{
  shot(s,p,p.angle,h.damage,h.range,h.shotSpeed,h.attack);
  effect(s,p.x+Math.cos(p.angle)*R,p.y+Math.sin(p.angle)*R,'fire',p.team,h.attack,p.angle)
 }
}
function rocketBurst(s,b,primary){
 effect(s,b.x,b.y,'burst',b.team,'rocket',Math.atan2(b.vy,b.vx));
 const owner=s.players.find(p=>p.id===b.owner);if(!owner)return;
 for(const p of s.players){if(p===primary||p.hp<=0||p.team===b.team||p.invuln>0)continue;if(magnitude(p.x-b.x,p.y-b.y)<61&&canSee(s.map,b.x,b.y,p.x,p.y))hit(s,p,owner,13,'rocket')}
}
function hit(s,p,owner,damage,kind=''){if(p.invuln>0||p.hp<=0)return;const d=Math.min(p.hp,damage*(p.shield>0?.37:1));p.hp-=d;p.lastHit=s.time;owner.damage+=d;owner.specialCharge=clamp(owner.specialCharge+d/140,0,1);p.specialCharge=clamp(p.specialCharge+d/300,0,1);effect(s,p.x,p.y,'hit',owner.team,kind);if(p.hp<=0){p.hp=0;p.respawn=3;owner.kos++;p.downs++;if(s.cfg.mode==='duel')s.scores[owner.team]++;effect(s,p.x,p.y,'down',owner.team,kind)}}
export function tick(s,dt=STEP){if(s.ended)return;dt=clamp(dt,0,.05);s.time+=dt;s.left=Math.max(0,s.cfg.duration-s.time);
for(const p of s.players){const h=HEROES[p.hero];if(p.hp<=0){p.respawn-=dt;if(p.respawn<=0)spawn(s,p);continue}p.invuln=Math.max(0,p.invuln-dt);p.shield=Math.max(0,p.shield-dt);p.cooldown=Math.max(0,p.cooldown-dt);p.dash=Math.max(0,p.dash-dt);if(p.ammo<3){p.reload+=dt;if(p.reload>=1.15){p.ammo++;p.reload-=1.15}}else p.reload=0;if(s.time-p.lastHit>3.4)p.hp=Math.min(h.hp,p.hp+dt*13);p.specialCharge=clamp(p.specialCharge+dt*.012,0,1);
let i=p.input;if(p.bot||p.assisted){p.botThink-=dt;if(p.botThink<=0){p.botInput=bot(s,p);p.botThink=s.cfg.difficulty==='easy'?.23:s.cfg.difficulty==='hard'?.10:.16}i=p.botInput}else if(s.time-p.lastInput>.50)i=neutral();
const aimedShot=!p.bot&&!p.assisted?p.pendingShot:null;p.pendingShot=null;const moving=magnitude(i.mx,i.my)>.05,aim=magnitude(i.ax,i.ay)>.1;if(aim)p.angle=Math.atan2(i.ay,i.ax);else if(moving&&!i.fire)p.angle=Math.atan2(i.my,i.mx);
const wantsSpecial=p.bot||p.assisted?i.special:p.pendingSpecial;p.pendingSpecial=false;
if(wantsSpecial&&p.specialCharge>=1){p.specialCharge=0;effect(s,p.x,p.y,'special',p.team,p.hero,p.angle);if(p.hero==='iskra'){p.dash=.24;p.dashAngle=moving?Math.atan2(i.my,i.mx):p.angle;p.dashHits.clear()}
else if(p.hero==='kovak'){p.shield=3;for(const q of s.players)if(q.team!==p.team&&q.hp>0&&q.invuln<=0&&magnitude(q.x-p.x,q.y-p.y)<=86&&canSee(s.map,p.x,p.y,q.x,q.y))hit(s,q,p,14,'kovak')}
else for(let j=0;j<10;j++)shot(s,p,j*Math.PI/5,14,230,470,'wave')}
const sp=h.speed*dt*(grassAt(s.map,p.x,p.y)?GRASS_SPEED:1);if(p.dash>0){
 move(s,p,Math.cos(p.dashAngle)*sp*3.1,Math.sin(p.dashAngle)*sp*3.1);
 for(const q of s.players)if(q.team!==p.team&&q.hp>0&&q.invuln<=0&&!p.dashHits.has(q.id)&&magnitude(q.x-p.x,q.y-p.y)<=49&&canSee(s.map,p.x,p.y,q.x,q.y)){p.dashHits.add(q.id);hit(s,q,p,23,'iskra')}
}else move(s,p,i.mx*sp,i.my*sp);
if(((i.fire&&aim)||aimedShot)&&p.cooldown===0&&p.ammo>0){if(aimedShot)p.angle=Math.atan2(aimedShot.ay,aimedShot.ax);p.ammo--;p.cooldown=h.cool;strike(s,p,h)}}
for(const b of s.shots){
 if(b.life<=0)continue;
 const d=Math.min(dt,b.life),steps=Math.ceil(magnitude(b.vx*d,b.vy*d)/7);
 let finished=false;
 for(let i=0;i<steps;i++){
  const nx=b.x+b.vx*d/steps,ny=b.y+b.vy*d/steps;
  if(blocked(s.map,nx,ny,4)){finished=true;break}
  b.x=nx;b.y=ny;
  const p=s.players.find(p=>p.hp>0&&p.invuln<=0&&p.team!==b.team&&magnitude(p.x-b.x,p.y-b.y)<R+4);
  if(p){const owner=s.players.find(p=>p.id===b.owner);if(owner)hit(s,p,owner,b.damage,b.kind);if(b.kind==='rocket')rocketBurst(s,b,p);b.life=0;break}
 }
 if(b.life>0){b.life-=d;if(finished||b.life<=0){if(b.kind==='rocket')rocketBurst(s,b,null);b.life=0}}
}
s.shots=s.shots.filter(b=>b.life>0);s.effects=s.effects.filter(e=>(e.life-=dt)>0);
if(s.cfg.mode==='zone'){let present=[0,0];for(const p of s.players)if(p.hp>0&&magnitude(p.x-WIDTH/2,p.y-HEIGHT/2)<82)present[p.team]++;s.zoneOwner=present[0]>0&&!present[1]?0:present[1]>0&&!present[0]?1:-1;if(s.zoneOwner>=0){let a=s.zoneOwner;s.zone[a]+=dt;if(s.zone[a]>=1.4){s.scores[a]++;s.zone[a]-=1.4}}}
if(s.left<=.00001||Math.max(...s.scores)>=s.goal){s.ended=true;s.left=Math.max(0,s.left);s.winner=s.scores[0]===s.scores[1]?-1:s.scores[0]>s.scores[1]?0:1}}
export function snapshot(s){return {cfg:s.cfg,tick:Math.floor(s.time/STEP),time:round(s.time),left:Math.ceil(s.left),scores:[...s.scores],goal:s.goal,ended:s.ended,winner:s.winner,zoneOwner:s.zoneOwner,zone:s.zone.map(round),players:s.players.map(p=>({id:p.id,name:p.name,hero:p.hero,team:p.team,bot:p.bot,assisted:p.assisted,x:round(p.x),y:round(p.y),hp:round(p.hp),ammo:p.ammo,reload:round(p.reload),angle:Math.round(p.angle*1000)/1000,charge:round(p.specialCharge*100),invuln:round(p.invuln),shield:round(p.shield),dash:round(p.dash),respawn:round(Math.max(0,p.respawn)),kos:p.kos,downs:p.downs,damage:Math.round(p.damage),seq:p.seq})),shots:s.shots.map(b=>[b.id,b.team,round(b.x),round(b.y),round(b.vx),round(b.vy),b.kind]),effects:s.effects.map(e=>[e.id,e.t,e.team,round(e.x),round(e.y),round(e.life),e.kind,Math.round(e.angle*1000)/1000,e.duration])}}
