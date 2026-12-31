// Original, locally rendered arcade art. All scenery lies within existing map footprints.
import {MAPS,WIDTH,HEIGHT} from './engine-v4.mjs';
export const PROJECTION_Y=.77;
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
 // Faster terrain is exactly the simulation's ground rectangle. A varied, cached
 // leaf texture visually distinguishes these from decorative plants and solid walls.
 const grass=m.grass||[];
 for(let n=0;n<grass.length;n++){
  const [x,y,w,h]=grass[n],r=seed(4720+n*178+key.length*37);
  const colors=key==='dunes'?['#527646','#78994d','#b2b966','#364e35']:key==='works'?['#356957','#588a63','#92b86d','#254a43']:['#3c7040','#5b974c','#a0c568','#2a573a'];
  rr(c,x,y,w,h,7,colors[0],colors[3],2);
  c.save();c.beginPath();c.roundRect(x+1,y+1,w-2,h-2,6);c.clip();
  // Contiguous low bushes form the inner rectangle; a thin light edge makes it
  // immediately clear that the whole patch (not individual blades) is passable.
  for(let i=0;i<Math.ceil(w*h/140);i++){
   const gx=x+r()*w,gy=y+r()*h,s=3+r()*7;
   ellipse(c,gx+1,gy+4,s+2,s*.6+2,'#183c2b45');
   for(let j=0;j<3;j++){const a=r()*TAU; ellipse(c,gx+Math.cos(a)*s*.45,gy+Math.sin(a)*s*.5,2+r()*s*.8,2+r()*s*.55,colors[(i+j)%3])}
   line(c,gx,gy+2,gx-1.6,gy-3-r()*4,colors[2]+'90',1.25);
  }
  c.restore();
  c.save();c.setLineDash([6,8]);line(c,x+8,y+h-5,x+w-8,y+h-5,colors[2]+'b0',1.5);c.restore();
 }
 for(const [x,y,w,h] of m.walls) rr(c,x+4,y+6,w+4,h+5,7,'#142a3242');
 c.restore();
 const rim=c.createRadialGradient(WIDTH/2,HEIGHT/2,190,WIDTH/2,HEIGHT/2,690);rim.addColorStop(0,'#00000000');rim.addColorStop(1,'#0b202e2c');c.fillStyle=rim;c.fillRect(0,0,WIDTH,HEIGHT);
 maps.set(key,can);return can;
}
function metal(c,x,y,w,h,body,edge,rad=4){rr(c,x,y,w,h,rad,grad(c,x,y,x+w,y+h,[[0,'#f1ffff'],[.18,body],[.75,body],[1,edge]]),'#132337',1.6)}
// Upright, orthographic three-quarter geometry in projected world coordinates.
// Ground rectangles are never moved; only the tops have a cosmetic elevation.
const walls=new Map();
export function wallSprite(theme,w,h){
 const key=theme+':'+w+':'+h;
 if(walls.has(key))return walls.get(key);
 const d=h*PROJECTION_Y,e=theme==='works'?22:theme==='garden'?25:20,o=8,[can,c]=surface(Math.ceil(w+o*2),Math.ceil(d+e+o*2),1.6);
 const t=THEMES[theme],r=seed(Math.floor(w*13+h*17));
 c.translate(o,o);
 // The near face ends precisely at its projected collision footprint.
 rr(c,0,d,w,e,4,grad(c,0,d,0,d+e,[[0,t.front],[.85,t.front],[1,'#24333b']]),'#21353b',1.8);
 for(let x=14;x<w-5;x+=28)line(c,x,d+3,x,d+e-5,'#162a324a',1.4);
 line(c,5,d+e-3,w-5,d+e-3,'#152d36a0',2);
 rr(c,0,0,w,d,7,grad(c,0,0,w,d,[[0,t.rim],[.4,t.wall],[1,t.wall]]),'#293f43',2.2);
 rr(c,3,3,w-6,d-6,5,null,'#ffffff3d',1.4);
 if(theme==='works'){
  rr(c,7,7,w-14,d-14,4,'#45566b','#b9ced56a',1.2);
  for(let y=13;y<d-8;y+=8)line(c,12,y,w-12,y,'#1c344b86',2);
  for(const x of [7,w-7])for(const y of [8,d-8])dot(c,x,y,2.4,'#f1cb83','#27323e');
  for(let x=7;x<w-7;x+=11)line(c,x,d+e-7,x+5,d+e-12,'#e1ba67',2);
 }else{
  const seams=theme==='garden'?'#34524fa0':'#89684aa0';
  for(let y=19;y<d-6;y+=21){line(c,4,y,w-4,y,seams,1.65);for(let x=18+((Math.floor(y/21)%2)*13);x<w-4;x+=33)line(c,x,y-19,x,y,seams,1.5)}
  for(let i=0;i<Math.ceil((w+d)/22);i++){let xx=6+r()*(w-12),yy=6+r()*(d-12);ellipse(c,xx,yy,3+r()*5,2+r()*3,theme==='garden'?'#5c985869':'#9b795549')}
 }
 line(c,7,5,w-7,5,t.rim+'c0',2);
 walls.set(key,{can,offsetX:o,offsetY:e+o,w:Math.ceil(w+o*2),h:Math.ceil(d+e+o*2)});
 return walls.get(key);
}

// Paint continuous world-angle orientations directly into the game canvas.
// Portraits use a cached canvas, while rotating actors have no direction bins.
function robotFigure(c,hero,team,angle){
 c.save();const a=angle,dx=Math.cos(a),dy=Math.sin(a),color=TEAM[team],dark=DARK[team],light=LIGHT[team];c.lineJoin='round';
 const back=dy<-.5,faceY=dy>0?1:dy<0?-1:0,heavy=hero==='kovak',blade=hero==='spektrum';
 const w=heavy?43:blade?26:31;
 // Foot/leg silhouettes, offset front/back for a three-quarter view.
 const foot=(x,y)=>{metal(c,x-6,y-12,12,17,'#89aebd','#324f62',4);metal(c,x-8,y-1,16,8,'#516b80','#203746',3);rr(c,x-6,y+1,12,2,1,light+'95')};
 if(heavy){
  for(const sign of [-1,1]){const xx=sign*18;rr(c,xx-7,-11,14,20,5,'#1b2c39','#12222b',2);for(let y=-7;y<9;y+=4)line(c,xx-4,y,xx+4,y,'#78929f',2)}
 }else{foot(-9,-1-dx*2);foot(9,1+dx*2)}
 // Back equipment is behind the torso and can be seen as the robot turns.
 if(back){metal(c,-w/2,-31,w,21,dark,'#152e43',5);for(let y=-24;y<=-14;y+=5)rr(c,-w*.31,y,w*.62,3,1,'#254759');dot(c,0,-18,4,light)}
 const shoulders=heavy?23:blade?16:18;
 const arm=(sign,front)=>{
  const x=sign*shoulders,y=-21+sign*dx*2;metal(c,x-7,y-7,14,20,front?color:dark,dark,5);dot(c,x,y+10,5,'#47677d','#192f43',1.2);
 };
 arm(dx>0?-1:1,false);
 metal(c,-w/2,-30,w,32,color,dark,heavy?7:blade?5:9);
 if(back){
  rr(c,-w*.29,-22,w*.58,17,4,'#173b4c','#a4cbd2',1.2);
  line(c,-w*.2,-10,w*.2,-10,color,2);
 }else if(blade){
  poly(c,[[-w*.4,-25],[0,-19],[w*.4,-25],[w*.34,-9],[0,-3],[-w*.34,-9]],'#284b61','#112e46',1.4);
  poly(c,[[0,-19],[6,-12],[0,-5],[-6,-12]],light,color,1.4);
 }else{
  rr(c,-w*.28,-22,w*.56,15,4,'#25445c','#c9edf68a');
  dot(c,0,-15,heavy?6:4,light,color,2);
 }
 if(heavy){for(const x of [-w*.39,w*.39])dot(c,x,-5,2.5,'#d7e5df','#2f4d5b',1)}
 arm(dx>0?1:-1,true);
 // Helmet: angular duelist, massive tank, or compact scout. Visor is a lit
 // directional band, not a fully rotated overhead head.
 const hx=dx*3,hy=-39+dy;
 metal(c,hx-5,-34,10,8,'#c7dee5','#38576a',3);
 if(blade){
  poly(c,[[hx-15,hy-8],[hx-9,hy-16],[hx,hy-12],[hx+9,hy-16],[hx+15,hy-8],[hx+12,hy+11],[hx,hy+15],[hx-12,hy+11]],grad(c,hx-13,hy-12,hx+12,hy+12,[[0,light],[.3,color],[1,dark]]),'#213548',2);
 }else if(heavy){
  metal(c,hx-18,hy-12,36,26,dark,'#132b44',5);metal(c,hx-14,hy-11,28,21,color,dark,5);rr(c,hx-15,hy-15,30,5,2,'#b3c9cf','#365363');
 }else{
  dot(c,hx,hy,16,grad(c,hx-15,hy-14,hx+13,hy+14,[[0,light],[.22,color],[.8,color],[1,dark]]),'#1a3549',2);
  line(c,hx-7,hy-10,hx+2,hy-13,'#fff9e9d8',2);
  for(let sign of [-1,1])dot(c,hx+sign*14,hy+3,4,dark,'#16354a',1)
 }
 if(back){
  rr(c,hx-7,hy-4,14,11,3,'#244353','#f1f8f443');line(c,hx-4,hy+1,hx+4,hy+1,light,2);
 }else{
  const vx=hx+dx*6,y=hy+4,ww=22-8*Math.abs(dx);
  rr(c,vx-ww/2,y-6,ww,10,4,'#122c40','#93c7d7a0',1);
  const eyeSep=4.5*(1-Math.abs(dx));rr(c,vx-eyeSep-2.5,y-3,5,5,2,light);rr(c,vx+eyeSep-2.5,y-3,5,5,2,light)
 }
 // Weapon silhouette communicates role. Energy emitter, heavy pulse launcher
 // and luminous blade all have a distinct outline. Only in-game fictional art.
 const vx=dx,vy=dy*PROJECTION_Y,displayA=Math.atan2(vy,vx);
 c.save();c.translate(dx*(heavy?19:16),-15+dy*5);c.rotate(displayA);
 if(blade){
  rr(c,-3,-5,16,10,3,'#274458','#15293b',1.5);rr(c,9,-9,4,18,2,'#b9d1da','#294b5b');
  poly(c,[[13,-4],[36,-5],[45,0],[36,5],[13,4]],'#d5ffff',color,2.5);line(c,15,0,41,0,light,2);
 }else if(heavy){
  metal(c,-5,-9,32,18,'#8ea8ba','#41576d',4);rr(c,7,-7,7,14,1,color);rr(c,23,-8,6,16,3,dark,'#203d56');rr(c,28,-5,3,10,1,light);
 }else{
  metal(c,-3,-5,25,10,'#b9d2de','#415b73',3);rr(c,17,-6,5,12,2,dark);line(c,8,0,24,0,light,2.5);dot(c,25,0,3,color,light,1.4);
 }
 c.restore();c.restore();
}
export function drawRobot(c,hero,team,angle,x,y,scale=1){c.save();c.translate(x,y);c.scale(scale,scale);robotFigure(c,hero,team,angle);c.restore()}
export function robotSprite(hero,team,angle=Math.PI/2){const key=hero+team+':'+angle;if(sprites.has(key))return sprites.get(key);const [can,c]=surface(92,92,3);c.translate(46,65);robotFigure(c,hero,team,angle);sprites.set(key,can);return can;}
export function portrait(hero){
 if(portraits.has(hero))return portraits.get(hero);
 const [can,c]=surface(180,112,2);
 const bg=c.createRadialGradient(90,63,12,90,58,98);bg.addColorStop(0,'#2c6277');bg.addColorStop(1,'#13283a');c.fillStyle=bg;c.fillRect(0,0,180,112);
 for(let x=-90;x<220;x+=26)line(c,x,112,x+100,0,'#c9eeff0b',10);
 ellipse(c,89,87,35,12,'#09192585');c.save();c.translate(90,84);c.scale(1.47,1.47);c.drawImage(robotSprite(hero,0,Math.PI*.25),-46,-65,92,92);c.restore();
 const data=can.toDataURL();portraits.set(hero,data);return data;
}
export function mapPreview(key){
 const label='map:'+key;if(portraits.has(label))return portraits.get(label);
 const [can,c]=surface(280,122,1),p=280/WIDTH,top=(122-HEIGHT*PROJECTION_Y*p)/2;
 c.translate(0,top);c.scale(p,p);
 c.drawImage(arenaArt(key),-16,-16*PROJECTION_Y,WIDTH+32,(HEIGHT+32)*PROJECTION_Y);
 for(const [x,y,w,h] of MAPS[key].walls){const s=wallSprite(key,w,h);c.drawImage(s.can,x-s.offsetX,y*PROJECTION_Y-s.offsetY,s.w,s.h)}
 const data=can.toDataURL();portraits.set(label,data);return data;
}
