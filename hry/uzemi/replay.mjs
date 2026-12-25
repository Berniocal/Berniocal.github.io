/* A replay draws the actual combat snapshot, with no simulation or mutation.
   It deliberately uses only events that the authoritative engine reports to
   the current participant. Coordinates are the same as the live hex map. */
import {biomeFor} from './engine.mjs';
const NS='http://www.w3.org/2000/svg';
const S=(name,attrs={})=>{const el=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const R=22,center=c=>[R*Math.sqrt(3)*(c.q+c.r/2),R*1.5*c.r];
const vertices=c=>{const [x,y]=center(c);return Array.from({length:6},(_,i)=>{const a=(60*i-30)*Math.PI/180;return [x+R*Math.cos(a),y+R*Math.sin(a)]})};
const neutralColors={grass:'#91ad68',forest:'#7c9a60',sand:'#dfc18a',snow:'#d6e5e9'};
const color=(state,p)=>state.players[p]?.color||neutralColors[biomeFor(state.settings.map)];
const bounds=(cells,pad=6)=>{const all=cells.flatMap(vertices),xs=all.map(p=>p[0]),ys=all.map(p=>p[1]),x=Math.min(...xs)-pad,y=Math.min(...ys)-pad;return [x,y,Math.max(...xs)-x+pad,Math.max(...ys)-y+pad]};
const addText=(svg,x,y,text,cls,attrs={})=>{const t=S('text',{x,y,class:cls,...attrs});t.textContent=text;svg.append(t);return t};
function badge(svg,x,y,n,ink,kind,loss=0){
 const num=String(n),w=Math.max(16,Math.min(31,num.length*6+7)),g=S('g',{'data-replay-badge':kind,'data-count':num});
 g.append(S('rect',{x:x-w/2,y:y-8,width:w,height:16,rx:7,fill:'#fff8eb',stroke:ink,'stroke-width':1.7}));
 const t=addText(g,x,y+.5,num,'battle-number',{fill:'#17242b'});if(num.length>3){t.setAttribute('textLength',w-4);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
 if(loss>0)addText(g,x,y+14,'−'+loss,'battle-loss');
 svg.append(g);
}
export function eventTerritory(event,phase){
 if(event.kind==='neutralized')return phase<2?event.owner:-1;
 return phase<2?event.owner:event.ownerAfter;
}
export function replayEvents(report,player){
 const events=[...(report.battles||[])];
 if(report.neutralized?.length)events.push({kind:'neutralized',ids:report.neutralized,owner:player});
 return events;
}
export function renderReplay(svg,state,event,phase=0,whole=false){
 svg.replaceChildren();
 const all=Object.values(state.cells);
 const neutralized=event.kind==='neutralized',target=neutralized?null:state.cells[event.id];
 const origins=neutralized?[]:event.groups.flatMap(g=>g.origins);
 const ids=new Set(neutralized?event.ids:[event.id,...origins.map(o=>o.from)]);
 const focus=all.filter(c=>ids.has(c.id));
 if(!focus.length)return;
 const [x,y,w,h]=bounds(whole||neutralized?all:focus,whole?5:12);
 // Give labels breathing room even for a single battle on adjacent hexes.
 svg.setAttribute('viewBox',[x,y,w,h].join(' '));
 svg.setAttribute('data-phase',phase);svg.setAttribute('data-event',neutralized?'neutralized':event.id);
 const defs=S('defs');
 const m=S('marker',{id:'replay-arrowhead',viewBox:'0 0 10 10',refX:'8',refY:'5',markerWidth:'4',markerHeight:'4',orient:'auto'});
 m.append(S('path',{d:'M0 0L10 5 0 10Z',fill:'#fff2d6',stroke:'#273139','stroke-width':.5}));defs.append(m);svg.append(defs);
 const originById=new Map(origins.map(o=>[o.from,o]));
 for(const c of all){
  const active=ids.has(c.id);let owner=c.owner;
  if(neutralized&&active)owner=eventTerritory(event,phase);
  else if(target?.id===c.id)owner=eventTerritory(event,phase);
  else if(originById.has(c.id))owner=originById.get(c.id).p;
  const poly=S('polygon',{points:vertices(c).map(p=>p.join(',')).join(' '),fill:c.type==='mountain'?'#87929b':color(state,owner),stroke:active?'#fff5d5':'#3e4c4a','stroke-width':active?2.2:1.2,opacity:active?1:.64,'data-replay-cell':c.id,'data-owner':owner});
  svg.append(poly);
  // Only terrain symbols outside the focus, no misleading post-round unit counts.
  if(!active&&c.type!=='plain'&&c.type!=='ruins'){const [cx,cy]=center(c);addText(svg,cx,cy,({base:'♜',fort:'♜',village:'⌂',barracks:'⌂',mountain:'▲',tunnel:'◈'})[c.type]||'','battle-landmark')}
 }
 // Walls and links help locate the battle in the actual map.
 for(const e of state.walls){const [a,b]=e.split('|'),[x1,y1]=center(state.cells[a]),[x2,y2]=center(state.cells[b]),dx=x2-x1,dy=y2-y1,n=Math.hypot(dx,dy),mx=(x1+x2)/2,my=(y1+y2)/2;svg.append(S('line',{x1:mx-dy/n*10,y1:my+dx/n*10,x2:mx+dy/n*10,y2:my-dx/n*10,stroke:'#ede0b0','stroke-width':3,'stroke-linecap':'round'}))}
 for(const [a,b] of state.tunnels){const [x1,y1]=center(state.cells[a]),[x2,y2]=center(state.cells[b]);svg.append(S('line',{x1,y1,x2,y2,stroke:'#ad99e7','stroke-width':1.5,'stroke-dasharray':'3 3',opacity:.65}))}
 if(neutralized)return;
 const [cx,cy]=center(target);
 for(const o of origins){
  const [ox,oy]=center(state.cells[o.from]),dx=cx-ox,dy=cy-oy,n=Math.hypot(dx,dy)||1;
  const attrs={x1:ox+dx/n*10,y1:oy+dy/n*10,x2:cx-dx/n*12,y2:cy-dy/n*12,'stroke-linecap':'round','data-origin':o.from,'data-attacker':o.p,'data-sent':o.n};
  svg.append(S('line',{...attrs,stroke:'#26343a','stroke-width':4.5,opacity:.8}));
  svg.append(S('line',{...attrs,stroke:'#fff2d6','stroke-width':2.4,'marker-end':'url(#replay-arrowhead)',class:phase===0?'battle-arrow battle-arrow-moving':'battle-arrow',opacity:phase===2?.45:1}));
  if(phase===0&&!(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)){
   const moving=S('g',{'pointer-events':'none','aria-hidden':'true','data-moving-attack':o.from});
   moving.append(S('circle',{r:5.2,fill:color(state,o.p),stroke:'#fff5dd','stroke-width':1.2}));
   const anim=S('animateMotion',{dur:'.95s',fill:'freeze',path:'M'+attrs.x1+' '+attrs.y1+' L'+attrs.x2+' '+attrs.y2,repeatCount:'1'});moving.append(anim);svg.append(moving);
  }
 }
 for(const o of origins){
  const [ox,oy]=center(state.cells[o.from]);
  if(phase<2)badge(svg,ox,oy,phase===0?o.n:o.left,color(state,o.p),'attacker',phase===1?o.n-o.left:0);
  else addText(svg,ox,oy,'vysláno '+o.n,'battle-origin-note');
 }
 const remaining=phase===0?event.def:phase===1?event.defLeft:event.troopsAfter;
 badge(svg,cx,cy,remaining,color(state,eventTerritory(event,phase)),'defender',phase===1?event.def-event.defLeft:0);
 if(phase<2)addText(svg,cx,cy-14,'+'+event.defense+' obr.','battle-defense');
 else addText(svg,cx,cy-14,event.captor>=0?'DOBYTO':'UBRÁNĚNO','battle-defense');
}
