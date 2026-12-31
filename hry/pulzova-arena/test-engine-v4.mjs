import assert from 'node:assert/strict';import {STEP,HEROES,MAPS,WIDTH,HEIGHT,createMatch,config,tick,snapshot,setInput,setAssisted,neutral,blocked,sanitize,grassAt,GRASS_SPEED} from './engine-v4.mjs';import {frames,FrameReader} from './transport.mjs';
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
f=releaseFixture('spektrum');k=f.p;setInput(f.s,'a',{ax:1,fire:true,fireOnce:true,single:true},1);tick(f.s);eq(k.ammo,2);eq(f.s.shots.length,0,'blade creates no projectile');ok(f.s.effects.some(e=>e.t==='slash'&&e.kind==='blade'),'one slash effect');
f=releaseFixture();k=f.p;k.hp=0;k.respawn=1;setInput(f.s,'a',{ax:1,fireOnce:true,single:true},1);for(let i=0;i<35;i++)tick(f.s);eq(k.ammo,3,'dead input does not shoot upon respawn');
console.log('Release-aim regression: '+checks+' total checks passed.');


// v4 grass, hero-specific attacks, genuinely manual fire.
for(const map of Object.values(MAPS)){
 ok(map.grass.length>=4,'grass exists on all maps');
 for(const [x,y,w,h] of map.grass){
  ok(grassAt(map,x+w/2,y+h/2),'rect center is grass');
  ok(!blocked(map,x+w/2,y+h/2),'grass center is traversable');
  ok(map.grass.some(([a,b,c,d])=>a===WIDTH-x-w&&b===HEIGHT-y-h&&c===w&&d===h),'symmetric cover');
  ok(!map.walls.some(([a,b,c,d])=>x<a+c&&a<x+w&&y<b+d&&b<y+h),'grass does not overlap walls');
 }
}
f=releaseFixture();let plain=f.p;plain.x=500;plain.y=370;setInput(f.s,'a',{mx:1},0);let from=plain.x;tick(f.s);let dist=plain.x-from;
f=releaseFixture();let grassy=f.p;grassy.x=160;grassy.y=300;ok(grassAt(f.s.map,grassy.x,grassy.y));setInput(f.s,'a',{mx:1},0);from=grassy.x;tick(f.s);ok(Math.abs((grassy.x-from)/dist-GRASS_SPEED)<1e-8,'15% grass speed exactly');
f=releaseFixture();setInput(f.s,'a',{fire:true},0);tick(f.s);eq(f.p.ammo,3,'continuous fire without valid manual aim does not fire');
setInput(f.s,'a',{fireOnce:true,single:true},1);tick(f.s);eq(f.p.ammo,3,'release without valid manual aim does not fire');
function foe(s,x,y,id){let p=s.players.find(q=>q.id===id);p.x=x;p.y=y;p.invuln=0;return p}
f=releaseFixture('iskra');setInput(f.s,'a',{ax:1,fireOnce:true,single:true},0);tick(f.s);eq(f.s.shots[0].kind,'laser');eq(snapshot(f.s).shots[0][6],'laser');ok(f.s.shots[0].vx>700);
f=releaseFixture('kovak');let e=f.s.players.filter(q=>q.team===1);e[0].x=625;e[0].y=370;e[1].x=645;e[1].y=410;let h0=e[0].hp,h1=e[1].hp;
setInput(f.s,'a',{ax:1,fireOnce:true,single:true},0);tick(f.s);eq(f.s.shots[0].kind,'rocket');for(let i=0;i<8;i++)tick(f.s);eq(e[0].hp,h0-HEROES.kovak.damage,'direct rocket attack');eq(e[1].hp,h1-13,'nearby enemy receives smaller splash');ok(snapshot(f.s).effects.some(e=>e[1]==='burst'&&e[6]==='rocket'&&e[8]===.38));
f=releaseFixture('spektrum');e=f.s.players.filter(q=>q.team===1);e[0].x=625;e[0].y=370;e[1].x=640;e[1].y=420;h0=e[0].hp;h1=e[1].hp;setInput(f.s,'a',{ax:1,fireOnce:true,single:true},0);tick(f.s);eq(e[0].hp,h0-HEROES.spektrum.damage,'blade hits one in cone');eq(e[1].hp,h1-HEROES.spektrum.damage,'blade hits another in cone');eq(f.s.shots.length,0);ok(snapshot(f.s).effects.some(e=>e[1]==='slash'&&e[6]==='blade'&&e[7]===0&&e[8]===.33));
f=releaseFixture('spektrum');e=f.s.players.filter(q=>q.team===1);e[0].x=550;e[0].y=460;e[1].x=700;e[1].y=370;h0=e[0].hp;h1=e[1].hp;setInput(f.s,'a',{ax:1,fireOnce:true,single:true},0);tick(f.s);eq(e[0].hp,h0,'blade cannot hit sideways');eq(e[1].hp,h1,'blade cannot hit out of range');
f=releaseFixture('spektrum');f.s.map=MAPS.works;f.p.x=265;f.p.y=155;e=f.s.players.filter(q=>q.team===1);e[0].x=353;e[0].y=155;h0=e[0].hp;ok(Math.hypot(e[0].x-f.p.x,e[0].y-f.p.y)<HEROES.spektrum.range,'wall test target is within blade range');setInput(f.s,'a',{ax:1,fireOnce:true,single:true},0);tick(f.s);eq(e[0].hp,h0,'blade cannot hit through wall');
for(const hero of Object.keys(HEROES)){
 f=releaseFixture(hero);f.p.specialCharge=1;setInput(f.s,'a',{special:true,ax:1},0);tick(f.s);
 ok(f.p.specialCharge===0);ok(snapshot(f.s).effects.some(e=>e[1]==='special'&&e[6]===hero&&e[8]===.45));
 if(hero==='iskra')ok(f.p.dash>0);
 if(hero==='kovak')ok(f.p.shield>2.9);
 if(hero==='spektrum')eq(f.s.shots.filter(e=>e.kind==='wave').length,10)
}
f=releaseFixture('iskra');e=f.s.players.filter(q=>q.team===1);e[0].x=610;e[0].y=370;h0=e[0].hp;f.p.specialCharge=1;setInput(f.s,'a',{special:true,ax:1},0);for(let i=0;i<10;i++)tick(f.s);eq(e[0].hp,h0-23,'dash attack hits only once per enemy');
f=releaseFixture('kovak');e=f.s.players.filter(q=>q.team===1);e[0].x=620;e[0].y=370;h0=e[0].hp;f.p.specialCharge=1;setInput(f.s,'a',{special:true,ax:1},0);tick(f.s);eq(e[0].hp,h0-14,'shield pulse hits nearby enemy');ok(f.p.shield>=2.9);
console.log('Version 4 terrain and attack regressions: '+checks+' total checks passed.');
