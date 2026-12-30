import assert from 'node:assert/strict';import {STEP,HEROES,MAPS,WIDTH,HEIGHT,createMatch,config,tick,snapshot,setInput,setAssisted,neutral,blocked,sanitize} from './engine-v3.mjs';import {frames,FrameReader} from './transport.mjs';
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};const eq=(a,b,m)=>{assert.deepEqual(a,b,m);checks++};let seed=1;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/2**32}
const human={id:'a',name:'A',hero:'iskra',team:0};function make(cfg){return createMatch([human],cfg,rand)}
let s=make({size:2});eq(s.players.length,4);eq(s.players.filter(p=>p.team===0).length,2);eq(s.players.filter(p=>p.bot).length,3);ok(s.players.every(p=>!blocked(s.map,p.x,p.y)));eq(sanitize({mx:Infinity,my:NaN,ax:NaN,ay:5,fire:1}),{mx:0,my:0,ax:0,ay:1,fire:false,special:false});ok(setInput(s,'a',{mx:1},0));ok(!setInput(s,'a',{mx:1},0));ok(!setInput(s,'bot-0-1',{mx:1},1));let x=s.players[0].x;for(let i=0;i<10;i++)tick(s);ok(s.players[0].x>x);let before=s.players[0].x;for(let i=0;i<30;i++)tick(s);ok(s.players[0].x-before<115,'stale input stops');
s=make({size:2});let p=s.players[0],q=s.players.find(q=>q.team===1);p.x=550;p.y=370;q.x=660;q.y=370;q.bot=false;q.input=neutral();q.invuln=0;p.invuln=0;setInput(s,'a',{ax:1,fire:true},0);let hp=q.hp;for(let i=0;i<15;i++)tick(s);ok(q.hp<hp,'pulse hits enemy');ok(p.ammo<3);p.specialCharge=1;setInput(s,'a',{mx:1,ax:1,special:true},1);tick(s);ok(p.dash>0&&p.specialCharge<.02,'special consumes charge');p.specialCharge=1;setInput(s,'a',{special:true},2);setInput(s,'a',neutral(),3);tick(s);ok(p.specialCharge<.02,'single special input survives later input before tick');
s=make({size:2,mode:'zone'});s.players.forEach(p=>{p.bot=false;p.assisted=false;p.invuln=0});p=s.players[0];p.x=WIDTH/2;p.y=HEIGHT/2;for(let i=0;i<45;i++)tick(s);ok(s.scores[0]>=1);q=s.players.find(p=>p.team===1);q.x=WIDTH/2+45;q.y=HEIGHT/2;const score=s.scores[0];for(let i=0;i<70;i++)tick(s);eq(s.scores[0],score,'contested zone not scored');setAssisted(s,'a',true);ok(p.assisted);setAssisted(s,'a',false);ok(!p.assisted&&setInput(s,'a',{mx:1},0));
s=make({size:2});p=s.players[0];p.x=229;p.y=180;setInput(s,'a',{mx:1},0);for(let i=0;i<15;i++)tick(s);ok(p.x<=230.01,'wall blocks movement');
let total=0,maxPacket=0;for(const map of Object.keys(MAPS))for(const mode of ['duel','zone'])for(const difficulty of ['easy','normal','hard'])for(const size of [2,3,4]){s=make({map,mode,difficulty,size,duration:60});setAssisted(s,'a',true);let steps=0;while(!s.ended&&steps++<1805){tick(s);if(steps%60===0){ok(s.players.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)&&!blocked(s.map,p.x,p.y)&&p.hp>=0&&p.hp<=HEROES[p.hero].hp+.01));const snap=snapshot(s);let packet={type:'liveUpdate',screen:snap};let data=JSON.stringify(packet);maxPacket=Math.max(maxPacket,data.length);let reader=new FrameReader(),out;for(const f of frames(packet)){ok(JSON.stringify(f).length<16300);out=reader.receive(f)}eq(out,packet)}}ok(s.ended);ok(s.scores[0]+s.scores[1]>0,'bots actively score '+map+' '+mode+' '+difficulty+' '+size);total++}
console.log(`${checks} checks, ${total} full games; largest snapshot ${maxPacket} chars`)

// Fast press/release, cancellation, single release under later neutral/aim packets.
function releaseFixture(hero='iskra'){
 const s=createMatch([{id:'a',name:'A',hero,team:0}],{size:2},rand);
 for(const p of s.players){p.bot=false;p.assisted=false;p.invuln=0;p.input=neutral()}
 const p=s.players[0];p.x=550;p.y=370;for(const q of s.players.slice(1)){q.x=q.team?1080:94;q.y+=80}
 return {s,p}
}
let f=releaseFixture(),k=f.p;
for(let i=0;i<60;i++){setInput(f.s,'a',{ax:1,ay:0},i);tick(f.s)}eq(k.ammo,3,'aiming for 2 seconds does not shoot');eq(f.s.shots.length,0);
ok(setInput(f.s,'a',{ax:0,ay:1,fire:true,fireOnce:true,single:true},60));ok(setInput(f.s,'a',{ax:1,ay:0},61));tick(f.s);
eq(k.ammo,2,'a newer input does not swallow release');eq(f.s.shots.length,1);ok(f.s.shots[0].vy>500&&Math.abs(f.s.shots[0].vx)<1,'released direction survives later aim');
for(let i=0;i<20;i++)tick(f.s);eq(k.ammo,2,'single release does not repeat');ok(!setInput(f.s,'a',{ax:0,ay:1,fireOnce:true,single:true},60),'duplicate sequence rejected');
f=releaseFixture();k=f.p;setInput(f.s,'a',{ax:1,fireOnce:true,fire:true,single:true},1);tick(f.s);eq(k.ammo,2);setInput(f.s,'a',{ax:1,fireOnce:true,fire:true,single:true},2);tick(f.s);eq(k.ammo,2,'cooldown respects single release');for(let i=0;i<20;i++)tick(f.s);eq(k.ammo,2,'no queued burst after cooldown');
f=releaseFixture();k=f.p;setInput(f.s,'a',{ax:1,fireOnce:true,fire:true,single:true},1);setAssisted(f.s,'a',true);setAssisted(f.s,'a',false);tick(f.s);eq(k.ammo,3,'reconnection clears pending release');
f=releaseFixture('spektrum');k=f.p;setInput(f.s,'a',{ax:1,fire:true,fireOnce:true,single:true},1);tick(f.s);eq(k.ammo,2);eq(f.s.shots.length,3,'spread still costs exactly one ammo');
f=releaseFixture();k=f.p;k.hp=0;k.respawn=1;setInput(f.s,'a',{ax:1,fireOnce:true,single:true},1);for(let i=0;i<35;i++)tick(f.s);eq(k.ammo,3,'dead input does not shoot upon respawn');
console.log('Release-aim regression: '+checks+' total checks passed.');
