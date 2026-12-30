import {MAPS,HEROES,WIDTH,HEIGHT,R,blocked} from './engine-v3.mjs';
import {arenaArt,robotSprite,TEAM,LIGHT,DARK} from './art-v2.mjs';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));const mix=(a,b,t)=>a+(b-a)*t;
export class Renderer{
 constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.visual=new Map();this.shotVisual=new Map();this.cx=WIDTH/2;this.cy=HEIGHT/2;this.last=0;this.scale=1;this.tiles=null;this.effectAge=new Map();this.sx=0;this.sy=0;this.id=null;this.onresize=()=>this.resize();window.addEventListener('resize',this.onresize);this.resize()}
 reset(){this.visual.clear();this.shotVisual.clear();this.effectAge.clear();this.last=0;this.cx=WIDTH/2;this.cy=HEIGHT/2;this.id=null}
 resize(){const r=this.canvas.getBoundingClientRect();this.w=r.width||innerWidth;this.h=r.height||innerHeight;const d=Math.min(devicePixelRatio||1,2);this.canvas.width=Math.round(this.w*d);this.canvas.height=Math.round(this.h*d);this.d=d;this.scale=Math.max(.35,Math.min(1.35,this.w/(this.w<this.h?485:970),this.h/(this.w<this.h?625:580)));}
 world(x,y){return {x:(x-this.sx)/this.scale,y:(y-this.sy)/this.scale}}
 round(x,y,w,h,r=8,fill,stroke){const c=this.c;c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.strokeStyle=stroke;c.stroke()}}
 circle(x,y,r,fill,stroke,width=1){const c=this.c;c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}}
 label(text,x,y,size,color='#fff',weight=750){const c=this.c;c.font=`${weight} ${size}px system-ui,sans-serif`;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.lineWidth=2.5;c.strokeStyle='#12232d';c.lineJoin='round';c.strokeText(text,x,y);c.fillText(text,x,y)}
 draw(s,me,input,now){if(!s)return;const c=this.c,map=MAPS[s.cfg.map];if(!map)return;const dt=Math.min(.06,(now-this.last)/1000||.016);this.last=now;let own=s.players.find(p=>p.id===me);const ids=new Set(s.players.map(p=>p.id));for(const [id] of this.visual)if(!ids.has(id))this.visual.delete(id);for(const p of s.players){let v=this.visual.get(p.id);if(!v||Math.hypot(v.x-p.x,v.y-p.y)>160||p.hp<=0){v={x:p.x,y:p.y,angle:p.angle};this.visual.set(p.id,v)}else{let t=1-Math.exp(-dt*(p.id===me?24:16));v.x=mix(v.x,p.x,t);v.y=mix(v.y,p.y,t);const a=Math.atan2(Math.sin(p.angle-v.angle),Math.cos(p.angle-v.angle));v.angle+=a*t}}
 if(own){let v=this.visual.get(own.id),vw=this.w/this.scale,vh=this.h/this.scale;let x=vw>=WIDTH?WIDTH/2:clamp(v.x,vw/2,WIDTH-vw/2),y=vh>=HEIGHT?HEIGHT/2:clamp(v.y,vh/2,HEIGHT-vh/2);if(this.id!==me){this.cx=x;this.cy=y;this.id=me}else {this.cx=mix(this.cx,x,1-Math.exp(-dt*12));this.cy=mix(this.cy,y,1-Math.exp(-dt*12))}}
 this.sx=this.w/2-this.cx*this.scale;this.sy=this.h/2-this.cy*this.scale;c.setTransform(this.d,0,0,this.d,0,0);c.fillStyle='#142733';c.fillRect(0,0,this.w,this.h);c.save();c.translate(this.sx,this.sy);c.scale(this.scale,this.scale);
 // The static illustrated stage is cached once per theme, at full world size.
 c.drawImage(arenaArt(s.cfg.map),-16,-16,WIDTH+32,HEIGHT+32);
 c.save();c.beginPath();c.rect(0,0,WIDTH,HEIGHT);c.clip();
 const cx=WIDTH/2,cy=HEIGHT/2,zone=s.cfg.mode==='zone',zc=s.zoneOwner<0?'#ffe5aa':TEAM[s.zoneOwner];
 if(zone){
   this.circle(cx,cy,81,zc+'28',zc,3);this.circle(cx,cy,66,null,zc+'70',2);
   c.beginPath();c.arc(cx,cy,77,-Math.PI/2,-Math.PI/2+2*Math.PI*clamp(s.zoneOwner<0?0:s.zone[s.zoneOwner]/1.4,0,1));c.strokeStyle=zc;c.lineWidth=7;c.lineCap='round';c.stroke();
   this.label('ENERGETICKÁ',cx,cy-7,13,'#fff5da',900);this.label('ZÓNA',cx,cy+9,13,'#fff5da',900);
 }else{
   c.save();c.translate(cx,cy);c.rotate(Math.PI/4);this.round(-19,-19,38,38,8,'#24494d83','#e2f5df9a');this.round(-10,-10,20,20,4,'#e1f4dd45');c.restore();
 }
 const current=new Set(s.effects.map(e=>e[0]));for(const id of this.effectAge.keys())if(!current.has(id))this.effectAge.delete(id);
 // Shots and animated energy rings: art only, no simulated collision changes.
 for(const e of s.effects){
   const [id,type,team,x,y,life]=e,duration=type==='down'?.55:.25;
   if(!this.effectAge.has(id))this.effectAge.set(id,now-(duration-life)*1000);
   const elapsed=clamp(Math.max(duration-life,(now-this.effectAge.get(id))/1000)/duration,0,1),alpha=1-elapsed,col=TEAM[team];
   c.save();c.globalAlpha=alpha;
   if(type==='special'){
    const r=24+elapsed*58;this.circle(x,y,r,col+'1a',col,4*(1-elapsed)+1);this.circle(x,y,r*.75,null,'#fff6b8',1.8);
    for(let i=0;i<8;i++){const a=i*Math.PI/4+elapsed*.45;this.circle(x+Math.cos(a)*r,y+Math.sin(a)*r,2.4,col)}
   }else if(type==='down'){
    this.circle(x,y,18+elapsed*52,col+'20',col,3);this.circle(x,y,7+elapsed*29,null,'#fff4cf',2);
    for(let i=0;i<9;i++){const a=id*.73+i*2.39996,r=14+elapsed*(30+(i%3)*10);c.save();c.translate(x+Math.cos(a)*r,y+Math.sin(a)*r);c.rotate(a+elapsed*3);this.round(-3,-2,6,4,1,i%2?col:'#fff2ba');c.restore()}
   }else{
    const r=type==='fire'?5+elapsed*14:6+elapsed*20;this.circle(x,y,r,col+'45',col,2);
    for(let i=0;i<5;i++){const a=id*.73+i*1.257,rx=Math.cos(a),ry=Math.sin(a);c.beginPath();c.moveTo(x+rx*r*.35,y+ry*r*.35);c.lineTo(x+rx*r*1.25,y+ry*r*1.25);c.strokeStyle=i%2?col:'#fff4d3';c.lineWidth=2.5;c.lineCap='round';c.stroke()}
   }c.restore()
 }
 for(const shot of s.shots){const [,team,x,y,vx,vy]=shot,len=Math.hypot(vx,vy)||1,ux=vx/len,uy=vy/len;let g=c.createLinearGradient(x-ux*26,y-uy*26,x,y);g.addColorStop(0,TEAM[team]+'00');g.addColorStop(1,TEAM[team]);
  c.lineCap='round';c.lineWidth=10;c.strokeStyle=TEAM[team]+'28';c.beginPath();c.moveTo(x-ux*24,y-uy*24);c.lineTo(x,y);c.stroke();
  c.lineWidth=5;c.strokeStyle=g;c.stroke();this.circle(x,y,8,TEAM[team]+'38');this.circle(x,y,4.7,TEAM[team],'#fff9e8',1.5);
 }
 // The translucent aim preview is local and responds immediately to the thumb.
 if(own&&own.hp>0&&input?.preview&&Math.hypot(input.ax,input.ay)>.1){
   const v=this.visual.get(own.id),h=HEROES[own.hero],angle=Math.atan2(input.ay,input.ax),col=own.ammo>0?'#f8ffff':'#ffd89c';
   for(const a of h.spread?[-h.spread,0,h.spread]:[0]){
     const dir=angle+a,ux=Math.cos(dir),uy=Math.sin(dir);let length=R+4;
     while(length<h.range+R+4&&!blocked(map,v.x+ux*length,v.y+uy*length,4))length+=5;
     length=Math.min(length,h.range+R+4);
     c.save();c.lineCap='round';c.beginPath();c.moveTo(v.x+ux*25,v.y+uy*25);c.lineTo(v.x+ux*length,v.y+uy*length);c.strokeStyle=col+'35';c.lineWidth=12;c.stroke();
     c.strokeStyle=col+'bb';c.lineWidth=2;c.stroke();c.restore();this.circle(v.x+ux*length,v.y+uy*length,5,null,col+'b0',1.8);
   }
 }
 // Depth ordering and detailed original robot sprites. Their footprints and names stay readable.
 for(const p of [...s.players].sort((a,b)=>a.y-b.y)){
  if(p.hp<=0)continue;const v=this.visual.get(p.id),x=v.x,y=v.y,team=p.team,h=HEROES[p.hero],isMe=p.id===me,col=TEAM[team];
  c.save();c.translate(x,y);
  c.beginPath();c.ellipse(3,8,27,17,0,0,Math.PI*2);c.fillStyle='#12232f65';c.fill();
  this.circle(0,0,25,col+'27',isMe?'#fff5d5':col,isMe?2.8:1.6);
  if(isMe){c.beginPath();c.moveTo(-5,-28);c.lineTo(5,-28);c.lineTo(0,-21);c.closePath();c.fillStyle='#fff5d5';c.fill()}
  if(p.invuln>0){this.circle(0,0,30,null,'#ffffffa8',2);this.circle(0,0,32,null,col+'70',1)}
  if(p.shield>0){this.circle(0,0,34,'#c7ffff35','#e3ffff',3);for(let i=0;i<6;i++){let a=i*Math.PI/3+now*.001;this.circle(Math.cos(a)*34,Math.sin(a)*34,2.9,'#e9ffff')}}
  c.save();c.rotate(isMe&&input?.preview&&Math.hypot(input.ax,input.ay)>.1?Math.atan2(input.ay,input.ax):v.angle);c.drawImage(robotSprite(p.hero,team),-46,-46,92,92);c.restore();
  if(p.charge>=100){this.circle(0,0,29,null,'#ffde81',1.5)}
  c.restore();
  const w=48,ratio=clamp(p.hp/h.hp,0,1);this.round(x-w/2-1,y-40,w+2,8,3,'#182a36','#0b1c28');
  if(ratio>0){this.round(x-w/2+1,y-38,w*ratio-2>0?w*ratio-2:1,4,2,ratio<.28?'#ff7b78':team===0?'#9cf0af':'#ffc5a2');}
  const name=p.name.length>16?p.name.slice(0,15)+'…':p.name;this.label((isMe?'◆ ':'')+name+(p.assisted?' · PC':''),x,y-49,11.3,LIGHT[team],850);
  if(isMe){for(let i=0;i<3;i++){
    this.round(x-18+i*13,y+31,11,5,1,'#173345','#213c4c');
    const f=i<p.ammo?1:i===p.ammo?clamp(p.reload/1.15,0,1):0;
    if(f>0)this.round(x-18+i*13,y+31,11*f,5,1,i<p.ammo?'#ffe38b':'#a78954');
  }}
 }
 c.restore();
 c.restore();
 // A small tactical overview on portrait screens: full map plus camera position.
 if(this.w<this.h){const mw=104,mh=mw*HEIGHT/WIDTH,x=this.w-mw-12,y=62;this.round(x-4,y-4,mw+8,mh+8,8,'#102435df','#9cb8c660');c.save();c.translate(x,y);c.scale(mw/WIDTH,mh/HEIGHT);c.fillStyle=map.floor;c.fillRect(0,0,WIDTH,HEIGHT);for(const [a,b,w,h] of map.walls){c.fillStyle='#b9cec2';c.fillRect(a,b,w,h)}for(const p of s.players)if(p.hp>0)this.circle(p.x,p.y,25,TEAM[p.team],p.id===me?'#ffffff':null,9);const vw=this.w/this.scale,vh=this.h/this.scale;let x1=clamp(this.cx-vw/2,0,WIDTH),y1=clamp(this.cy-vh/2,0,HEIGHT),x2=clamp(this.cx+vw/2,0,WIDTH),y2=clamp(this.cy+vh/2,0,HEIGHT);c.lineWidth=9;c.strokeStyle='#ffffffb0';c.strokeRect(x1,y1,x2-x1,y2-y1);c.restore()}
 }
}
