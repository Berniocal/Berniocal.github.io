/* A full-screen replay of the actual personal combat report. It never mutates
   the live game or calculates hypothetical combat. */
import {biomeFor,dist} from './engine.mjs';
import {addMapArt,sprite,artTypes,troops} from './map-art.mjs';
import {baseArt,unitArt} from './races.mjs';
import {eventTerritory} from './replay.mjs';
export const R=22;
const center=c=>[R*Math.sqrt(3)*(c.q+c.r/2),R*1.5*c.r];
const vertices=c=>{const [x,y]=center(c);return Array.from({length:6},(_,i)=>{const a=(60*i-30)*Math.PI/180;return [x+R*Math.cos(a),y+R*Math.sin(a)]})};
const S=(name,attrs={})=>{const el=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const color=(s,p)=>s.players[p]?.color||'#a7a48c';
const types=new Set(artTypes);
const reduced=()=>globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
// Derive a visual timeline for the disclosed battles from the authoritative
// post-round snapshot and the reports' actual before/after values.
export function replayCells(state,events,index,phase){
 const cells=new Map(Object.values(state.cells).map(c=>[c.id,{...c}]));
 for(let i=0;i<events.length;i++){
  const e=events[i],done=i<index||(i===index&&phase===2);
  if(e.kind==='neutralized'){
   for(const id of e.ids){const c=cells.get(id);if(!c)continue;if(done){c.owner=-1;c.troops=0}else if(!events.some(b=>b.kind!=='neutralized'&&b.id===id)){c.owner=e.owner;c.troops=0}}
  }else{
   const c=cells.get(e.id);if(!c)continue;
   c.owner=done?e.ownerAfter:e.owner;c.type=done?e.typeAfter:e.type;c.troops=done?e.troopsAfter:e.def;
  }
 }
 const e=events[index];
 if(e&&e.kind!=='neutralized'&&phase<2){
  // At a launch cell, show the authoritative stationary garrison, not zero
  // or a post-recruitment count. Other disclosed battles already supply
  // their own historical ownership and combat counts.
  for(const g of e.groups)for(const o of g.origins){if(o.from===e.id)continue;const c=cells.get(o.from);if(!c)continue;if(!events.some(b=>b.kind!=='neutralized'&&b.id===c.id)){c.owner=o.p;const known=e.originGarrisons?.[o.from];c.troops=Number.isSafeInteger(known)&&known>=0?known:null}}
 }
 return cells;
}
export function previewBudget(limit){return Number.isFinite(limit)&&limit>0?Math.min(10000,limit*1000/3):Infinity}
export function replayTiming(count){
 // Speed up long lists, but always show travel, arrival and result separately.
 return count<=12?[620,230,430]:count<=30?[450,180,300]:[340,150,240];
}
const bounds=cells=>{const v=cells.flatMap(vertices),xs=v.map(x=>x[0]),ys=v.map(x=>x[1]);return [Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]};
export function replayView(state,event,width,height,whole=false){
 const all=Object.values(state.cells),neutral=event.kind==='neutralized',ids=new Set(neutral?event.ids:[event.id,...event.groups.flatMap(g=>g.origins.map(o=>o.from))]);
 const focus=all.filter(c=>ids.has(c.id)),area=whole||neutral||!focus.length?all:focus;
 const [x,y,r,b]=bounds(area),aspect=Math.max(.2,width/Math.max(1,height));
 // Keep enough surrounding map visible; reserve breathing room for figures
 // around the target and the small floating controls at the top/bottom.
 const pad=whole||neutral?10:48;
 let w=Math.max(r-x+2*pad,(b-y+2*pad)*aspect,whole||neutral?0:Math.max(150,width/3));
 let h=w/aspect;
 if(whole||neutral){w=Math.max(w,(b-y+2*pad)*aspect);h=w/aspect}
 return [(x+r-w)/2,(y+b-h)/2,w,h];
}
const cameras=new WeakMap();
export function cancelReplayCamera(svg){const id=cameras.get(svg);if(id!=null)cancelAnimationFrame(id);cameras.delete(svg)}
function camera(svg,to,animate){
 cancelReplayCamera(svg);
 const from=(svg.getAttribute('viewBox')||'').trim().split(/\s+/).map(Number);
 if(!animate||reduced()||from.length!==4||!from.every(Number.isFinite)||from[2]<=0){svg.setAttribute('viewBox',to.join(' '));return}
 const start=performance.now(),duration=180;
 const step=now=>{const t=Math.min(1,(now-start)/duration),ease=1-(1-t)**3;svg.setAttribute('viewBox',to.map((v,i)=>from[i]+(v-from[i])*ease).join(' '));if(t<1)cameras.set(svg,requestAnimationFrame(step));else cameras.delete(svg)};
 cameras.set(svg,requestAnimationFrame(step));
}
function soldier(s,p,n,x,y,kind,loss=0){
 const g=S('g',{'data-replay-badge':kind,'data-count':n,'data-player':p,transform:'translate('+x+' '+y+')'});
 const icon=sprite(unitArt(s.players[p]?.race),-16,-11,22,22,'unit-figure');icon.style.setProperty('--uniform',color(s,p));g.append(icon);
 const w=Math.min(28,Math.max(12,String(n).length*6+5)),badge=S('rect',{x:3-w/2,y:-7,width:w,height:14,rx:7,fill:'#fff8eb',stroke:color(s,p),'stroke-width':1.4});
 const t=S('text',{x:3,y:.5,class:'battle-number',fill:'#18242a'});t.textContent=n;if(String(n).length>3){t.setAttribute('textLength',w-3);t.setAttribute('lengthAdjust','spacingAndGlyphs')}
 // Shift badge to the right of the figure.
 badge.setAttribute('x',7);t.setAttribute('x',7+w/2);g.append(badge,t);
 if(loss){const l=S('text',{x:7+w/2,y:14,class:'battle-loss'});l.textContent='−'+loss;g.append(l)}
 return g;
}
export function renderReplayMap(svg,state,events,index,phase,whole,timing,{animateCamera=true}={}){
 const event=events[index];if(!event)return;
 const neutral=event.kind==='neutralized',target=neutral?null:state.cells[event.id],origins=neutral?[]:event.groups.flatMap(g=>g.origins),active=new Set(neutral?event.ids:[event.id,...origins.map(o=>o.from)]);
 const cells=replayCells(state,events,index,phase),rect=svg.getBoundingClientRect();
 const to=replayView(state,event,rect.width||innerWidth,rect.height||innerHeight,whole);
 svg.replaceChildren();svg.setAttribute('data-phase',phase);svg.setAttribute('data-event',neutral?'neutralized':event.id);
 const defs=S('defs');addMapArt(defs);for(const el of defs.querySelectorAll('[id]'))el.id='rp-'+el.id;
 const mark=S('marker',{id:'rp-arrow',viewBox:'0 0 10 10',refX:'9',refY:5,markerWidth:3.2,markerHeight:3.2,orient:'auto'});mark.append(S('path',{d:'M0 0L10 5 0 10Z',fill:'#fff8e4'}));defs.append(mark);svg.append(defs);
 const art=S('g',{'pointer-events':'none'}),units=S('g',{'pointer-events':'none'}),terrain='url(#rp-uz-terrain-'+biomeFor(state.settings.map)+')';
 for(const c of cells.values()){
  const [x,y]=center(c),isTarget=c.id===event.id,affected=active.has(c.id);
  const fill=c.type==='mountain'||c.owner<0?terrain:color(state,c.owner);
  const poly=S('polygon',{points:vertices(c).map(p=>p.join(',')).join(' '),fill,class:'hex replay-hex'+(affected?' replay-active':'')+(isTarget&&phase===2?' replay-resolved':''),'data-replay-cell':c.id,'data-owner':c.owner});
  svg.append(poly);
  if(types.has(c.type)){const n=c.type==='mountain'?31:c.troops>0?22:27,icon=sprite(c.type==='base'?baseArt(state.players[c.owner]?.race):c.type,x-n/2,y-(c.troops>0&&c.type!=='mountain'?20:n/2),n);icon.style.setProperty('--uniform',color(state,c.owner));art.append(icon)}
  if(c.type!=='mountain'&&dist(c.q,c.r)<=1)art.append(S('circle',{cx:x-10,cy:y-11,r:2.4,class:'map-center-mark'}));
  if(c.troops===null&&!isTarget){const unknown=S('text',{x:x-10,y:y+11,class:'battle-defense','data-unknown-garrison':c.id});unknown.textContent='?';art.append(unknown)}
  if(c.troops>0&&!isTarget)troops(units,{x,y,groups:[{kind:'free',n:c.troops}],building:types.has(c.type),neutral:c.owner<0,cellId:c.id,ownerColor:color(state,c.owner),ownerRace:state.players[c.owner]?.race});
 }
 for(const [a,b] of state.tunnels){const [x1,y1]=center(state.cells[a]),[x2,y2]=center(state.cells[b]);svg.append(S('line',{x1,y1,x2,y2,class:'hex-tunnel'}))}
 for(const edge of state.walls){const [a,b]=edge.split('|'),[x1,y1]=center(state.cells[a]),[x2,y2]=center(state.cells[b]),dx=x2-x1,dy=y2-y1,n=Math.hypot(dx,dy),mx=(x1+x2)/2,my=(y1+y2)/2;svg.append(S('line',{x1:mx-dy/n*10,y1:my+dx/n*10,x2:mx+dy/n*10,y2:my-dx/n*10,class:'hex-wall'}))}
 svg.append(art,units);
 if(!neutral&&target){
  const [cx,cy]=center(target);
  if(phase===0){
   if(event.def>0)svg.append(soldier(state,event.owner,event.def,cx,cy,'defender'));
   for(const o of origins){
    const [ox,oy]=center(state.cells[o.from]),dx=cx-ox,dy=cy-oy,n=Math.hypot(dx,dy)||1,end=[cx-dx/n*13,cy-dy/n*13];
    const a={x1:ox,y1:oy,x2:end[0],y2:end[1],'data-origin':o.from,'data-attacker':o.p,'data-sent':o.n};
    svg.append(S('line',{...a,stroke:'#25343a','stroke-width':3.5,opacity:.8}),S('line',{...a,stroke:'#fff8e4','stroke-width':1.5,'marker-end':'url(#rp-arrow)',class:'battle-arrow'}));
    const moving=S('g',{'data-moving-attack':o.from,'pointer-events':'none'}),icon=soldier(state,o.p,o.n,0,0,'attacker');
    if(reduced())moving.setAttribute('transform','translate('+end.join(' ')+')');
    else{moving.setAttribute('transform','translate('+ox+' '+oy+')');const motion=S('animateMotion',{begin:'indefinite',dur:Math.max(.15,(timing[0]-90)/1000)+'s',fill:'freeze',path:'M0 0L'+(end[0]-ox)+' '+(end[1]-oy)});moving.append(motion);requestAnimationFrame(()=>motion.isConnected&&motion.beginElement?.())}
    moving.append(icon);svg.append(moving)
   }
  }else if(phase===1){
   // All armies that actually met at the target are visible together.
   const byPlayer=new Map();for(const o of origins){const a=byPlayer.get(o.p)||{n:0,left:0};a.n+=o.n;a.left+=o.left;byPlayer.set(o.p,a)}
   const a=[...byPlayer.entries()];
   a.forEach(([p,v],i)=>{const angle=(i/a.length)*Math.PI*2-Math.PI/2,radius=a.length>4?34:24;svg.append(soldier(state,p,v.left,cx+Math.cos(angle)*radius,cy+Math.sin(angle)*radius,'attacker',v.n-v.left))});
   if(event.def>0)svg.append(soldier(state,event.owner,event.defLeft,cx,cy,'defender',event.def-event.defLeft));
  }else if(event.troopsAfter>0)svg.append(soldier(state,eventTerritory(event,2),event.troopsAfter,cx,cy,'defender'));
 }
 // Prefix symbol references as well as definitions, so the real map can stay
 // mounted beneath the historical map without duplicate SVG IDs.
 for(const el of svg.querySelectorAll('use[href^="#uz-art-"]'))el.setAttribute('href','#rp-'+el.getAttribute('href').slice(1));
 camera(svg,to,animateCamera);
}
