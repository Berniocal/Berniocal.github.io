// Original, locally rendered arcade art. All scenery lies within existing map footprints.
import {MAPS,WIDTH,HEIGHT} from './engine.mjs';
export const TEAM=['#39c9f7','#ff647c'],DARK=['#176486','#a32f55'],LIGHT=['#dcfaff','#fff0e8'];
const TAU=Math.PI*2;
export const rr=(c,x,y,w,h,r,fill,stroke,width=1)=>{c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}};
export const dot=(c,x,y,r,fill,stroke,width=1)=>{c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}};
function poly(c,pts,fill,stroke,width=1){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}}
function grad(c,x,y,xx,yy,stops){const g=c.createLinearGradient(x,y,xx,yy);stops.forEach(([s,v])=>g.addColorStop(s,v));return g}
function line(c,x,y,xx,yy,color,w=1){c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke()}
function ellipse(c,x,y,rx,ry,fill){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fillStyle=fill;c.fill()}
function seed(n){return()=>{n=(Math.imul(n,1664525)+1013904223)|0;return(n>>>0)/4294967296}}
function surface(w,h,d=1){const can=document.createElement('canvas');can.width=w*d;can.height=h*d;const c=can.getContext('2d');c.scale(d,d);return [can,c]}
const THEMES={
 garden:{base:'#557e65',edge:'#285047',tile:'#699275',light:'#93b287',low:'#416a58',wall:'#536b68',front:'#304b4c',rim:'#92b6a0',accent:'#e1da96'},
 works:{base:'#475568',edge:'#29313f',tile:'#59687c',light:'#7a889b',low:'#374351',wall:'#6e7c91',front:'#303c51',rim:'#a9bacd',accent:'#efbe65'},
 dunes:{base:'#b68b61',edge:'#78533f',tile:'#c99f70',light:'#dfbd88',low:'#9b704f',wall:'#c0a47c',front:'#735744',rim:'#e6c796',accent:'#ffe0a2'}
};
const maps=new Map(),sprites=new Map(),portraits=new Map();
export function arenaArt(key){
 if(maps.has(key))return maps.get(key);
 const m=MAPS[key],t=THEMES[key],rand=seed(250+key.length*112),[can,c]=surface(WIDTH+32,HEIGHT+32,1);
 c.translate(16,16);
 rr(c,-15,-15,WIDTH+30,HEIGHT+30,20,'#142d37','#719097',2);
 rr(c,-8,-8,WIDTH+16,HEIGHT+16,14,t.edge,'#122c35',3);
 c.save();c.beginPath();c.roundRect(0,0,WIDTH,HEIGHT,9);c.clip();
 c.fillStyle=grad(c,0,0,WIDTH,HEIGHT,[[0,t.light],[.5,t.base],[1,t.low]]);c.fillRect(0,0,WIDTH,HEIGHT);
 // Low-contrast ground texture with themed paving, sand ripples or grass.
 for(let y=0;y<HEIGHT;y+=44)for(let x=0;x<WIDTH;x+=44){
  if(key==='works'){
   rr(c,x+1,y+1,42,42,3,rand()>.42?t.tile+'44':t.low+'44');
   line(c,x+4,y+2,x+39,y+2,'#d7e4f518');line(c,x+2,y+5,x+2,y+39,'#d7e4f512');
   if(rand()>.82){dot(c,x+7,y+7,1.4,'#c4cbd16b');dot(c,x+36,y+36,1.4,'#171f2980')}
  }else if(key==='garden'){
   const gx=x+rand()*44,gy=y+rand()*44,gr=18+rand()*30;const patch=c.createRadialGradient(gx,gy,0,gx,gy,gr);patch.addColorStop(0,rand()>.5?'#c2daa326':'#153e332e');patch.addColorStop(1,'#789b7000');c.fillStyle=patch;c.fillRect(gx-gr,gy-gr,gr*2,gr*2);
   for(let j=0;j<2;j++){let xx=x+5+rand()*32,yy=y+5+rand()*30;for(let i=0;i<3;i++)line(c,xx+i*3,yy,xx+i*3-2+rand()*5,yy-3-rand()*5,j?'#a7c58c32':'#31564738',1.3)}if(rand()>.9){const xx=x+10+rand()*25,yy=y+10+rand()*25;dot(c,xx,yy,1.4,'#e7d19b8a');dot(c,xx+5,yy-2,1.8,'#eaddaa6d')}
  }else{
   const yy=y+5+rand()*34;c.beginPath();c.moveTo(x,yy);c.quadraticCurveTo(x+20,yy-5,x+40,yy);c.strokeStyle='#e7c79b42';c.lineWidth=1.5;c.stroke();
   if(rand()>.72)ellipse(c,x+16,y+16,2+rand()*3,1.3,'#76513958')
  }
 }
 // Tiny terrain grain; never changes the map or represents collision.
 for(let i=0;i<6000;i++){const x=rand()*WIDTH,y=rand()*HEIGHT;c.fillStyle=rand()>.5?'#ffffff0d':'#142b3012';c.fillRect(x,y,1+rand()*2,1+rand()*1.5)}
 // Clearly flat paths, playfield boundary trim and non-blocking launch pads.
 c.fillStyle=key==='works'?'#9ca8b014':key==='garden'?'#ddde9c13':'#f9dbab22';c.fillRect(0,HEIGHT/2-48,WIDTH,96);
 for(const y of [HEIGHT/2-50,HEIGHT/2+50]){c.setLineDash([14,15]);line(c,0,y,WIDTH,y,t.light+'67',1.5);c.setLineDash([])}
 for(let team=0;team<2;team++){
  const x=team?WIDTH-94:94;
  c.fillStyle=grad(c,team?WIDTH:0,0,team?WIDTH-180:180,0,[[0,TEAM[team]+'38'],[1,TEAM[team]+'00']]);c.fillRect(team?WIDTH-180:0,0,180,HEIGHT);
  rr(c,team?WIDTH-25:8,18,17,HEIGHT-36,6,'#233c4590');
  for(let yy=36;yy<HEIGHT-24;yy+=42)rr(c,team?WIDTH-20:13,yy,7,23,2,TEAM[team]+'ac');
  for(let y=220;y<HEIGHT-130;y+=150){
   dot(c,x+2,y+4,37,'#192e3555');dot(c,x,y,36,'#213d47a8',TEAM[team]+'bc',2);
   dot(c,x,y,29,t.base+'a0','#b8ced293',1.5);dot(c,x,y,19,'#153f4550',TEAM[team]+'70',2);
   for(let j=0;j<4;j++){c.save();c.translate(x,y);c.rotate(j*Math.PI/2);rr(c,-3,-34,6,9,2,TEAM[team]);c.restore()}
  }
 }
 const cx=WIDTH/2,cy=HEIGHT/2;dot(c,cx+3,cy+4,91,'#12313c45');dot(c,cx,cy,88,t.edge+'88','#d9e3ce72',2);dot(c,cx,cy,82,t.base,'#e1e9d26a',2);
 for(let j=0;j<8;j++){c.save();c.translate(cx,cy);c.rotate(j*TAU/8);rr(c,-4,-86,8,11,2,t.accent+'b0');c.restore()}
 dot(c,cx,cy,66,null,'#ffffff2b',1.5);
 // The obstacle tops exactly follow their solid collision rectangles.
 for(const [x,y,w,h] of m.walls){
  rr(c,x+5,y+7,w+4,h+5,9,'#142a324e');rr(c,x,y,w,h,7,t.front,'#263941',2.4);
  const hh=h-8;rr(c,x+2,y+2,w-4,hh,5,grad(c,x,y,x+w,y+h,[[0,t.rim],[.5,t.wall],[1,t.wall]]),'#e0e9e15a',1.1);
  line(c,x+8,y+hh+2,x+w-8,y+hh+2,'#20313c',2);
  if(key==='garden'){
   // Moss-covered stone masonry.
   for(let yy=y+22;yy<y+hh-5;yy+=30){line(c,x+4,yy,x+w-4,yy,'#273b3b64',2);for(let xx=x+22+(Math.round((yy-y)/30)%2)*15;xx<x+w-5;xx+=42)line(c,xx,yy-18,xx,yy,'#2c41416a',1.8)}
   for(let i=0;i<Math.floor((w+h)/27);i++){let xx=x+8+rand()*(w-16),yy=y+7+rand()*Math.max(1,hh-15);ellipse(c,xx,yy,4+rand()*7,2+rand()*4,'#337a557d')}
   for(const [xx,yy] of [[x+12,y+11],[x+w-12,y+hh-9]]){dot(c,xx,yy,6,'#375f54');dot(c,xx-2,yy-2,4.5,'#7fa878')}
  }else if(key==='works'){
   rr(c,x+6,y+6,w-12,hh-10,3,'#384a5c','#d0dae88a');rr(c,x+9,y+8,w-18,hh-14,2,'#56677c');
   for(let yy=y+13;yy<y+hh-7;yy+=8)line(c,x+11,yy,x+w-11,yy,'#1b2b426e',2);
   for(const xx of [x+7,x+w-7])for(const yy of [y+8,y+hh-4])dot(c,xx,yy,2.7,'#ebd28b','#303847');
   rr(c,x+w/2-9,y+hh-5,18,4,2,'#ffd77d');
  }else{
   for(let yy=y+19;yy<y+hh-4;yy+=25){line(c,x+4,yy,x+w-4,yy,'#73543f80',2);for(let xx=x+18+(Math.round((yy-y)/25)%2)*11;xx<x+w-5;xx+=34)line(c,xx,yy-14,xx,yy,'#79584163',1.6)}
   line(c,x+7,y+6,x+w-7,y+6,'#fff0c8a0',2);
   for(let i=0;i<5;i++){let xx=x+8+rand()*(w-16),yy=y+8+rand()*Math.max(1,hh-16);ellipse(c,xx,yy,3+rand()*5,1.5,'#9b79554a')}
  }
 }
 c.restore();
 const rim=c.createRadialGradient(WIDTH/2,HEIGHT/2,190,WIDTH/2,HEIGHT/2,690);rim.addColorStop(0,'#00000000');rim.addColorStop(1,'#0b202e2c');c.fillStyle=rim;c.fillRect(0,0,WIDTH,HEIGHT);
 maps.set(key,can);return can;
}
function metal(c,x,y,w,h,body,edge,rad=4){rr(c,x,y,w,h,rad,grad(c,x,y,x+w,y+h,[[0,'#f1ffff'],[.18,body],[.75,body],[1,edge]]),'#132337',1.6)}
export function robotSprite(hero,team){
 const key=hero+team;if(sprites.has(key))return sprites.get(key);
 const [can,c]=surface(92,92,3);c.translate(46,46);
 const color=TEAM[team],dark=DARK[team],light=LIGHT[team];c.lineJoin='round';
 if(hero==='kovak'){
  // Heavy tracked chassis, reinforced plates and powered central core.
  for(const yy of [-19,9]){rr(c,-23,yy,39,12,4,'#192c3b','#0e1e2c',1.8);for(let xx=-20;xx<16;xx+=6)rr(c,xx,yy+2,3.8,8,1,'#516579');rr(c,-20,yy+2,36,2,1,'#9eb1c5')}
  metal(c,-20,-16,39,32,dark,'#153e56',6);
  metal(c,-14,-13,28,26,color,dark,5);rr(c,-11,-10,20,20,4,'#152c42','#e2f1f59a',1.3);
  dot(c,-1,0,7,'#263e50',color,2);dot(c,-1,0,4,light);
  for(const yy of [-12,12]){dot(c,-15,yy,2.8,'#b8cbd3','#293843');dot(c,14,yy,2.8,'#b8cbd3','#293843')}
  metal(c,10,-10,23,20,'#afc3d6','#52657d',5);rr(c,25,-7,8,14,2,dark,'#1b2c3b');rr(c,30,-5,4,10,1,light);
  for(let i=0;i<3;i++)rr(c,12+i*4,-7,2,14,1,'#273e54');
 }else if(hero==='spektrum'){
  poly(c,[[-25,0],[-13,-22],[5,-17],[22,0],[5,17],[-13,22]],'#253b50','#152637',2);
  for(const sig of [-1,1]){poly(c,[[-22,sig*4],[-14,sig*21],[9,sig*16],[17,sig*8]],grad(c,-20,sig*20,15,0,[[0,light],[.4,color],[1,dark]]),'#243b4b',1.4);rr(c,-12,sig>0?12:-16,12,4,1,'#e9ffff');metal(c,4,sig>0?7:-15,24,8,'#b4cddb','#536a80',3);rr(c,24,sig>0?8:-14,5,6,1,color)}
  poly(c,[[-15,-8],[0,-13],[14,0],[0,13],[-15,8]],color,'#1a2c3b',2);
  dot(c,-1,0,10,'#183b51',light,1.5);poly(c,[[6,0],[-1,-6],[-8,0],[-1,6]],light);dot(c,-1,0,2.5,color);
  rr(c,-23,-5,9,10,3,'#293943',dark);rr(c,-24,-3,3,6,1,light);
 }else{
  // Agile rounded scout, articulated feet, swept shoulder guards.
  for(const yy of [-15,8]){metal(c,-18,yy,24,8,'#698ba2','#304658',4);rr(c,-15,yy+2,7,4,2,dark)}
  dot(c,-3,0,20,'#203a50','#142739',2);
  dot(c,-3,0,17,grad(c,-16,-16,13,16,[[0,light],[.24,color],[.8,color],[1,dark]]),'#558ea4',1.3);
  for(const yy of [-12,12]){metal(c,-9,yy-5,19,10,dark,'#193648',5);rr(c,-5,yy-3,10,2,1,color)}
  metal(c,9,-7,24,14,'#adc7d9','#526c86',4);rr(c,23,-5,9,10,2,dark);rr(c,31,-4,4,8,1,light);
  rr(c,-15,-6,9,12,3,dark,'#d6f6ff70');line(c,-14,0,-8,0,light,2);
  dot(c,-2,0,10,'#16364c','#d8f6ffb0',1.5);
  rr(c,-5,-5,12,10,4,'#0b202f');rr(c,-1,-4,5,8,2,light);dot(c,-8,0,2,color);
 }
 // Distinct specular accents and luminous team identification.
 line(c,-14,-7,-13,-10,'#ffffffb0',2);sprites.set(key,can);return can;
}
export function portrait(hero){
 if(portraits.has(hero))return portraits.get(hero);
 const [can,c]=surface(180,112,2);
 const bg=c.createRadialGradient(90,63,12,90,58,98);bg.addColorStop(0,'#255771');bg.addColorStop(1,'#13283a');c.fillStyle=bg;c.fillRect(0,0,180,112);
 for(let x=-90;x<220;x+=26){line(c,x,112,x+100,0,'#c9eeff0b',10)}
 ellipse(c,89,80,40,13,'#09192585');c.save();c.translate(90,55);c.rotate(-.27);c.scale(1.63,1.63);c.drawImage(robotSprite(hero,0),-46,-46,92,92);c.restore();
 const data=can.toDataURL();portraits.set(hero,data);return data;
}
export function mapPreview(key){const label='map:'+key;if(portraits.has(label))return portraits.get(label);const [can,c]=surface(280,122,1);c.drawImage(arenaArt(key),0,-20,280,172);const data=can.toDataURL();portraits.set(label,data);return data}
