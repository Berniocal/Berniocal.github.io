import {MAPS,HEROES,WIDTH,HEIGHT,R,blocked} from './engine-v4.mjs';
import {arenaArt,wallSprite,robotSprite,PROJECTION_Y,TEAM,LIGHT,DARK} from './art-v4.mjs';
export {PROJECTION_Y};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t,TAU=Math.PI*2;
export class Renderer{
 constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.visual=new Map();this.effectAge=new Map();this.cx=WIDTH/2;this.cy=HEIGHT/2;this.last=0;this.scale=1;this.sx=0;this.sy=0;this.id=null;window.addEventListener('resize',()=>this.resize());this.resize()}
 reset(){this.visual.clear();this.effectAge.clear();this.last=0;this.cx=WIDTH/2;this.cy=HEIGHT/2;this.id=null}
 resize(){const r=this.canvas.getBoundingClientRect();this.w=r.width||innerWidth;this.h=r.height||innerHeight;const d=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(this.w*d);this.canvas.height=Math.round(this.h*d);this.d=d;this.scale=Math.max(.35,Math.min(1.35,this.w/(this.w<this.h?650:1200),this.h/(this.w<this.h?625:640)))}
 // Camera uses a true orthographic oblique view, not a tilted input surface.
 world(x,y){const r=this.canvas.getBoundingClientRect();return {x:(x-r.left-this.sx)/this.scale,y:(y-r.top-this.sy)/(this.scale*PROJECTION_Y)}}
 // Convert touch direction measured on the screen to the world, retaining
 // joystick magnitude. This makes aiming diagonally match the actual preview.
 screenVector(dx,dy){const m=Math.hypot(dx,dy),n=Math.hypot(dx,dy/PROJECTION_Y);return n?{x:dx*m/n,y:dy*m/(n*PROJECTION_Y)}:{x:0,y:0}}
 round(x,y,w,h,r=8,fill,stroke){const c=this.c;c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.stroke()}}
 circle(x,y,r,fill,stroke,width=1){const c=this.c;c.beginPath();c.arc(x,y,r,0,TAU);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}}
 label(text,x,y,size,color='#fff',weight=750){const c=this.c;c.font=`${weight} ${size}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.lineWidth=2.5;c.strokeStyle='#12232d';c.lineJoin='round';c.strokeText(text,x,y);c.fillText(text,x,y)}
 line(x,y,xx,yy,color,w=1){const c=this.c;c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.stroke()}
 lengthToWall(map,x,y,angle,range,start=0){const ux=Math.cos(angle),uy=Math.sin(angle);let last=start;for(let len=start;len<=range;len+=3){if(blocked(map,x+ux*len,y+uy*len,4))return last;last=len}return range}
 bladePath(map,x,y,angle,range,arc,inner=0){
  const c=this.c,n=28;c.beginPath();if(inner)c.moveTo(x+Math.cos(angle-arc)*inner,y+Math.sin(angle-arc)*inner);else c.moveTo(x,y);
  for(let j=0;j<=n;j++){const a=angle-arc+2*arc*j/n,len=this.lengthToWall(map,x,y,a,range,inner);c.lineTo(x+Math.cos(a)*len,y+Math.sin(a)*len)}
  if(inner){for(let j=n;j>=0;j--){const a=angle-arc+2*arc*j/n;c.lineTo(x+Math.cos(a)*inner,y+Math.sin(a)*inner)}}else c.lineTo(x,y);
  c.closePath();
 }
 drawEffect(s,map,e,now){
  const c=this.c,[id,type,team,x,y,life,kind,angle=0,duration=type==='down'?.55:.25]=e,col=TEAM[team],len=Math.max(.06,duration);
  if(!this.effectAge.has(id))this.effectAge.set(id,now-(len-life)*1000);
  const elapsed=clamp(Math.max(len-life,(now-this.effectAge.get(id))/1000)/len,0,1),alpha=1-elapsed;
  c.save();
  if(type==='slash'){
   // An actual melee sector follows the game range/arc; this is not a projectile.
   const h=HEROES.spektrum,r=h.range,arc=h.arc||.72;
   c.globalAlpha=clamp(alpha*1.9,0,1);
   this.bladePath(map,x,y,angle,r,arc,24);c.fillStyle=col+'65';c.fill();c.strokeStyle=LIGHT[team];c.lineWidth=3.5;c.stroke();
   const a=angle-arc+elapsed*2*arc,ray=this.lengthToWall(map,x,y,a,r,25);
   this.line(x+25*Math.cos(a),y+25*Math.sin(a),x+ray*Math.cos(a),y+ray*Math.sin(a),'#f7ffff',6);
   // Quick sparks marking the advancing edge.
   for(let j=0;j<4;j++){const aa=a-(j*.14),l=this.lengthToWall(map,x,y,aa,r*.9+j*2,30);this.circle(x+Math.cos(aa)*l,y+Math.sin(aa)*l,2+j*.4,'#eaffff')}
  }else if(type==='burst'){
   c.globalAlpha=alpha;const r=10+elapsed*42;this.circle(x,y,r,'#ffd9a34d','#ffefc4',3);
   this.circle(x,y,r*.76,col+'68',col,3);
   for(let j=0;j<9;j++){const a=id*.123+j*TAU/9;this.line(x+Math.cos(a)*r*.63,y+Math.sin(a)*r*.63,x+Math.cos(a)*(r+9),y+Math.sin(a)*(r+9),'#ffdf95',2.8)}
  }else if(type==='special'){
   c.globalAlpha=alpha;
   if(kind==='iskra'){
    const ux=Math.cos(angle),uy=Math.sin(angle);for(let i=0;i<5;i++){const j=8+i*12+elapsed*30;this.line(x-ux*j-uy*8,y-uy*j+ux*8,x-ux*(j+20)-uy*8,y-uy*(j+20)+ux*8,i%2?col:'#ebffff',4-i*.38)}
    this.circle(x,y,18+elapsed*25,col+'35',col,3);
   }else if(kind==='kovak'){
    const r=28+elapsed*58;this.circle(x,y,r,null,'#e6faff',5);for(let i=0;i<6;i++)this.circle(x+Math.cos(i*TAU/6)*r,y+Math.sin(i*TAU/6)*r,5,col,'#efffff',1.8);
   }else{
    const r=25+elapsed*80;this.circle(x,y,r,col+'28',col,5);this.circle(x,y,r*.8,null,'#fff6b8',2);
    for(let i=0;i<12;i++){const a=i*TAU/12+elapsed*.45;this.line(x+Math.cos(a)*r*.78,y+Math.sin(a)*r*.78,x+Math.cos(a)*r,y+Math.sin(a)*r,'#e7ffff',3)}
   }
  }else if(type==='down'){
   c.globalAlpha=alpha;this.circle(x,y,18+elapsed*52,col+'20',col,3);this.circle(x,y,7+elapsed*29,null,'#fff4cf',2);
   for(let i=0;i<9;i++){const a=id*.73+i*2.39996,r=14+elapsed*(30+(i%3)*10);c.save();c.translate(x+Math.cos(a)*r,y+Math.sin(a)*r);c.rotate(a+elapsed*3);this.round(-3,-2,6,4,1,i%2?col:'#fff2ba');c.restore()}
  }else{
   c.globalAlpha=alpha;const r=type==='fire'?5+elapsed*12:6+elapsed*20;
   if(kind==='rocket'&&type==='fire')this.circle(x,y,r,'#ffb6618c','#fff0ad',3);
   else if(kind==='laser'&&type==='fire'){const ux=Math.cos(angle),uy=Math.sin(angle);this.line(x-ux*r*.3,y-uy*r*.3,x+ux*r*2,y+uy*r*2,col,7);this.line(x-ux*r*.3,y-uy*r*.3,x+ux*r*2,y+uy*r*2,'#eeffff',2.4)}
   else {this.circle(x,y,r,col+'45',col,2);for(let i=0;i<5;i++){const a=id*.73+i*1.257,rx=Math.cos(a),ry=Math.sin(a);this.line(x+rx*r*.35,y+ry*r*.35,x+rx*r*1.25,y+ry*r*1.25,i%2?col:'#fff4d3',2.5)}}
  }
  c.restore();
 }
 drawShot(shot,now){
  const c=this.c,[id,team,x,y,vx,vy,kind='laser']=shot,a=Math.atan2(vy,vx),col=TEAM[team],speed=Math.hypot(vx,vy)||1,ux=vx/speed,uy=vy/speed;
  c.save();c.translate(x,y);c.rotate(a);c.lineCap='round';
  if(kind==='rocket'){
   // Recognizably chunky, stylized energy missile with flaring tail.
   for(let i=0;i<4;i++){const r=3+i*1.8,offset=-16-i*8;this.circle(offset,Math.sin(now*.012+i*.9+id)*i*1.7,r,'#f4cb9b'+['ad','81','54','24'][i])}
   c.beginPath();c.moveTo(-15,-6);c.lineTo(1,-6);c.lineTo(10,0);c.lineTo(1,6);c.lineTo(-15,6);c.closePath();c.fillStyle=col;c.fill();c.strokeStyle='#283e50';c.lineWidth=2;c.stroke();
   this.round(-11,-3,13,6,2,'#e8f9ff');this.circle(0,0,2.4,col);this.line(-17,0,-29-Math.sin(now*.021+id)*4,0,'#ffdc84',5);
  }else if(kind==='wave'){
   c.beginPath();c.ellipse(-5,0,9,13,0,-Math.PI/2,Math.PI/2);c.strokeStyle=col+'53';c.lineWidth=12;c.stroke();c.strokeStyle=col;c.lineWidth=6;c.stroke();c.strokeStyle='#ebffff';c.lineWidth=2;c.stroke();
  }else{
   // Bright narrow laser streak with a halo and sharp white core; deliberately
   // no round projectile. All attacks remain fictional game energy.
   const g=c.createLinearGradient(-34,0,5,0);g.addColorStop(0,col+'00');g.addColorStop(.6,col);g.addColorStop(1,'#e9ffff');
   this.line(-37,0,5,0,col+'29',13);this.line(-31,0,5,0,g,6.5);this.line(-16,0,6,0,'#eaffff',2.5);
   this.line(-6,-3,5,0,col,1.3);this.line(-6,3,5,0,col,1.3);
  }
  c.restore();
 }
 draw(s,me,input,now){
  if(!s)return;const c=this.c,map=MAPS[s.cfg.map];if(!map)return;
  const dt=Math.max(.001,Math.min(.06,(now-this.last)/1000||.016));this.last=now;
  const own=s.players.find(p=>p.id===me),ids=new Set(s.players.map(p=>p.id));for(const [id] of this.visual)if(!ids.has(id))this.visual.delete(id);
  for(const p of s.players){let v=this.visual.get(p.id);if(!v||Math.hypot(v.x-p.x,v.y-p.y)>160||p.hp<=0){v={x:p.x,y:p.y,angle:p.angle,walking:0};this.visual.set(p.id,v)}else{let t=1-Math.exp(-dt*(p.id===me?24:16));let ox=v.x,oy=v.y;v.x=mix(v.x,p.x,t);v.y=mix(v.y,p.y,t);v.walking=mix(v.walking,Math.min(1,Math.hypot(v.x-ox,v.y-oy)/(dt*85)),t);const a=Math.atan2(Math.sin(p.angle-v.angle),Math.cos(p.angle-v.angle));v.angle+=a*t}}
  const vw=this.w/this.scale,vh=this.h/(this.scale*PROJECTION_Y);
  if(own){let v=this.visual.get(own.id),x=vw>=WIDTH?WIDTH/2:clamp(v.x,vw/2,WIDTH-vw/2),y=vh>=HEIGHT?HEIGHT/2:clamp(v.y,vh/2,HEIGHT-vh/2);if(this.id!==me){this.cx=x;this.cy=y;this.id=me}else {this.cx=mix(this.cx,x,1-Math.exp(-dt*12));this.cy=mix(this.cy,y,1-Math.exp(-dt*12))}}
  this.sx=this.w/2-this.cx*this.scale;this.sy=this.h/2-this.cy*this.scale*PROJECTION_Y;
  c.setTransform(this.d,0,0,this.d,0,0);c.fillStyle='#142733';c.fillRect(0,0,this.w,this.h);
  c.save();c.translate(this.sx,this.sy);c.scale(this.scale,this.scale*PROJECTION_Y);
  c.drawImage(arenaArt(s.cfg.map),-16,-16,WIDTH+32,HEIGHT+32);
  c.save();c.beginPath();c.rect(0,0,WIDTH,HEIGHT);c.clip();
  const cx=WIDTH/2,cy=HEIGHT/2,zone=s.cfg.mode==='zone',zc=s.zoneOwner<0?'#ffe5aa':TEAM[s.zoneOwner];
  if(zone){
   this.circle(cx,cy,81,zc+'28',zc,3);this.circle(cx,cy,66,null,zc+'70',2);
   c.beginPath();c.arc(cx,cy,77,-Math.PI/2,-Math.PI/2+TAU*clamp(s.zoneOwner<0?0:s.zone[s.zoneOwner]/1.4,0,1));c.strokeStyle=zc;c.lineWidth=7;c.lineCap='round';c.stroke();
   this.label('ENERGETICKÁ',cx,cy-7,13,'#fff5da',900);this.label('ZÓNA',cx,cy+9,13,'#fff5da',900);
  }else{
   c.save();c.translate(cx,cy);c.rotate(Math.PI/4);this.round(-19,-19,38,38,8,'#24494d83','#e2f5df9a');this.round(-10,-10,20,20,4,'#e1f4dd45');c.restore();
  }
  // Ground footprints, shields, and grass movement are visible before sprites.
  for(const p of s.players){if(p.hp<=0)continue;const v=this.visual.get(p.id),x=v.x,y=v.y,col=TEAM[p.team],isMe=p.id===me;
   c.save();c.translate(x,y);c.beginPath();c.ellipse(3,5,25,20,0,0,TAU);c.fillStyle='#12232f65';c.fill();
   this.circle(0,0,25,col+'25',isMe?'#fff5d5':col,isMe?2.9:1.6);
   if(p.invuln>0){this.circle(0,0,30,null,'#ffffffa8',2);this.circle(0,0,32,null,col+'70',1)}
   if(p.charge>=100)this.circle(0,0,29,null,'#ffde81',1.7);
   if(p.shield>0){this.circle(0,0,34,'#c7ffff35','#e3ffff',3);for(let i=0;i<6;i++){let a=i*TAU/6+now*.001;this.circle(Math.cos(a)*34,Math.sin(a)*34,2.9,'#e9ffff')}}
   if((map.grass||[]).some(([a,b,w,h])=>p.x>=a&&p.x<a+w&&p.y>=b&&p.y<b+h)&&v.walking>.25){for(let i=0;i<5;i++){const phase=(now*.003+i*.21)%1,a=v.angle+Math.PI+(i-2)*.24,r=9+phase*29;c.globalAlpha=(1-phase)*.75;this.line(Math.cos(a)*r,Math.sin(a)*r,Math.cos(a)*r-2,Math.sin(a)*r-7,'#c5e88b',2)}}
   c.restore();
  }
  const current=new Set(s.effects.map(e=>e[0]));for(const id of this.effectAge.keys())if(!current.has(id))this.effectAge.delete(id);
  for(const e of s.effects)this.drawEffect(s,map,e,now);
  for(const shot of s.shots)this.drawShot(shot,now);
  // Translucent manual preview exactly reflects the chosen weapon geometry.
  if(own&&own.hp>0&&input?.preview&&Math.hypot(input.ax,input.ay)>.1){
   const v=this.visual.get(own.id),h=HEROES[own.hero],angle=Math.atan2(input.ay,input.ax),col=own.ammo>0?'#f8ffff':'#ffd89c';
   if(h.attack==='blade'){
    this.bladePath(map,v.x,v.y,angle,h.range,h.arc||.72);
    c.fillStyle=col+'26';c.fill();c.strokeStyle=col+'b5';c.lineWidth=2;c.stroke();
    const length=this.lengthToWall(map,v.x,v.y,angle,h.range,0);this.line(v.x+Math.cos(angle)*21,v.y+Math.sin(angle)*21,v.x+Math.cos(angle)*length,v.y+Math.sin(angle)*length,col+'75',1.5);
   }else for(const a of h.spread?[-h.spread,0,h.spread]:[0]){
    const dir=angle+a,ux=Math.cos(dir),uy=Math.sin(dir),length=this.lengthToWall(map,v.x,v.y,dir,h.range+R+4,R+4);
    if(length<R+5)continue;
    this.line(v.x+ux*(R+4),v.y+uy*(R+4),v.x+ux*length,v.y+uy*length,col+'35',h.attack==='rocket'?18:10);
    this.line(v.x+ux*(R+4),v.y+uy*(R+4),v.x+ux*length,v.y+uy*length,col+'bb',2);this.circle(v.x+ux*length,v.y+uy*length,h.attack==='rocket'?7:4,null,col+'b0',1.8);
   }
  }
  c.restore();c.restore();
  // Draw the upright actors and the elevated walls in the same depth order.
  // Their contact point lies in the same world coordinates as collision.
  c.save();c.translate(this.sx,this.sy);c.scale(this.scale,this.scale);
  const drawables=map.walls.map(wall=>({depth:wall[1]+wall[3],wall}));
  for(const p of s.players)if(p.hp>0)drawables.push({depth:this.visual.get(p.id).y,player:p});
  drawables.sort((a,b)=>a.depth-b.depth);
  for(const d of drawables){
   if(d.wall){const [x,y,w,h]=d.wall,sprite=wallSprite(s.cfg.map,w,h);c.drawImage(sprite.can,x-sprite.offsetX,y*PROJECTION_Y-sprite.offsetY,sprite.w,sprite.h);continue}
   const p=d.player,v=this.visual.get(p.id),x=v.x,y=v.y*PROJECTION_Y,isMe=p.id===me;
   const angle=isMe&&input?.preview&&Math.hypot(input.ax,input.ay)>.1?Math.atan2(input.ay,input.ax):v.angle;
   const bob=Math.sin(now*.014+(p.id.length*3.1))*v.walking*1.4;
   c.drawImage(robotSprite(p.hero,p.team,angle),x-42,y-59+bob,84,84);
   if(p.shield>0){c.save();c.globalAlpha=.55;c.beginPath();c.ellipse(x,y-20,31,37,0,-Math.PI,0);c.strokeStyle='#c9ffff';c.lineWidth=2.5;c.stroke();c.restore()}
  }
  // Health, name and ammo indicators remain legible above occluding walls.
  // The actual ground footprint stays in the simulation's projected space.
  for(const p of s.players){
   if(p.hp<=0)continue;const v=this.visual.get(p.id),x=v.x,y=v.y*PROJECTION_Y,team=p.team,h=HEROES[p.hero],isMe=p.id===me,w=48,ratio=clamp(p.hp/h.hp,0,1);
   this.round(x-w/2-1,y-55,w+2,8,3,'#182a36','#0b1c28');
   if(ratio>0)this.round(x-w/2+1,y-53,Math.max(1,w*ratio-2),4,2,ratio<.28?'#ff7b78':team===0?'#9cf0af':'#ffc5a2');
   const name=p.name.length>16?p.name.slice(0,15)+'…':p.name;this.label((isMe?'◆ ':'')+name+(p.assisted?' · PC':''),x,y-63,12.5,LIGHT[team],850);
   if(isMe){for(let i=0;i<3;i++){this.round(x-18+i*13,y+20,11,5,1,'#173345','#213c4c');const f=i<p.ammo?1:i===p.ammo?clamp(p.reload/1.15,0,1):0;if(f>0)this.round(x-18+i*13,y+20,11*f,5,1,i<p.ammo?'#ffe38b':'#a78954')}}
  }
  c.restore();
  if(this.w<this.h){
   const mw=104,mh=mw*HEIGHT/WIDTH,x=this.w-mw-12,y=62;this.round(x-4,y-4,mw+8,mh+8,8,'#102435df','#9cb8c660');c.save();c.translate(x,y);c.scale(mw/WIDTH,mh/HEIGHT);
   c.fillStyle=map.floor;c.fillRect(0,0,WIDTH,HEIGHT);for(const [a,b,w,h] of map.grass||[]){c.fillStyle='#75ad5c';c.fillRect(a,b,w,h)}for(const [a,b,w,h] of map.walls){c.fillStyle='#b9cec2';c.fillRect(a,b,w,h)}
   for(const p of s.players)if(p.hp>0)this.circle(p.x,p.y,25,TEAM[p.team],p.id===me?'#ffffff':null,9);
   let x1=clamp(this.cx-vw/2,0,WIDTH),y1=clamp(this.cy-vh/2,0,HEIGHT),x2=clamp(this.cx+vw/2,0,WIDTH),y2=clamp(this.cy+vh/2,0,HEIGHT);c.lineWidth=9;c.strokeStyle='#ffffffb0';c.strokeRect(x1,y1,x2-x1,y2-y1);c.restore();
  }
 }
}
