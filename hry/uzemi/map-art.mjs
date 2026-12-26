import {raceArt,raceId,baseArt,unitArt} from './races.mjs';
/* Original miniature map illustrations. Vector artwork stays sharp when zoomed
   and is part of the offline bundle; no network images or emoji fonts. */
const NS='http://www.w3.org/2000/svg';
const create=(name,attrs={})=>{const el=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const symbols={
 base:`<ellipse cx="16" cy="27.3" rx="13" ry="3" fill="#15242a" opacity=".34" stroke="none"/>
 <path d="M4 13 16 6l12 7v11L16 30 4 24Z" fill="#b9a17c"/>
 <path d="M4 13 16 19v11L4 24Z" fill="#8a755e"/>
 <path d="M16 19l12-6v11l-12 6Z" fill="#d7bb8e"/>
 <path d="M3 13 16 5l13 8-13 8Z" fill="#e9d8b6"/>
 <path d="M4 13v-3l4 2V9l4 2V7l4 2v3l4-2V7l4-2v4l4-2v5l-12 8Z" fill="#f3e5c4"/>
 <path d="M13 28v-6l3-1.6 3 1.5v6.2L16 29Z" fill="#39484c"/>
 <path d="M16 13V0.8" stroke="#29363c" stroke-width="1.7"/>
 <path d="M17 1.4 27 3l-2.9 3.2L17 7Z" fill="var(--uniform,#d95d40)"/>`,
 barracks:`<ellipse cx="16" cy="27.8" rx="14" ry="3" fill="#12242a" opacity=".32" stroke="none"/>
 <path d="M4 12 16 6l12 6v13l-12 6-12-6Z" fill="#c1b19a"/>
 <path d="M4 12 16 19v12L4 25Z" fill="#9d927a"/>
 <path d="M16 19l12-7v13l-12 6Z" fill="#d9cfb0"/>
 <path d="M1 12 12 3 23 7l8 6-15 9Z" fill="#7e8d55"/>
 <path d="M12 3 16 20 1 12Z" fill="#56683b"/>
 <path d="M16 20 23 7 31 13Z" fill="#a5ad67"/>
 <path d="M8 18 12 20v5l-4-2Z" fill="#354a48"/>
 <path d="m19 23 5-2.5v6L19 29Z" fill="#52613d"/>
 <path d="M14 4V1h8v4h-8" fill="#ede7cb"/>
 <path d="M17.9 1.5v3M16.4 3h3" stroke="#52613d" stroke-width="1.1"/>`,
 fort:`<ellipse cx="16" cy="28.4" rx="14" ry="2.8" fill="#14242a" opacity=".34" stroke="none"/>
 <path d="M3 12 9 9l7 4 7-4 6 3v13L16 31 3 25Z" fill="#c8c0aa"/>
 <path d="M3 12v13l6 3V15Z" fill="#939183"/>
 <path d="M23 15v13l6-3V12Z" fill="#d9d3be"/>
 <path d="M9 15 16 19l7-4v12l-7 4-7-3Z" fill="#b4ab96"/>
 <path d="M3 13V7l2-1 2 2 2-1v-3l3 2 2-1v7l-6 4Z" fill="#eee7d2"/>
 <path d="M18 9V4l3 1.5 2-1v3l2 1 2-2 2 1v6l-6 3Z" fill="#eee7d2"/>
 <path d="M12 28v-6q4-6 8 0v6l-4 2Z" fill="#283a42"/>
 <path d="M6 17v4l2 1v-4M24 18l2-1v4l-2 1" stroke="#35454b" stroke-width="1.3" fill="none"/>
 <path d="M10 19 16 22l6-3" fill="none" stroke="#e9dfc8"/>`,
 village:`<ellipse cx="16" cy="28" rx="14" ry="2.6" fill="#14242a" opacity=".28" stroke="none"/>
 <path d="M3 15v11l8 4 8-4V15l-8-4Z" fill="#ead0a5"/>
 <path d="M1 16 10 5 21 16l-10 5Z" fill="#a9573f"/>
 <path d="m10 5 1 16 10-5Z" fill="#d97d54"/>
 <path d="M11 21v9l8-4V17Z" fill="#bd986f"/>
 <path d="M6 21 9 22.5V27l-3-1.5Z" fill="#524841"/>
 <path d="m16 13 7-4 7 4v11l-7 4-7-4Z" fill="#e3c9a1"/>
 <path d="m14 14 9-10 9 10-9 5Z" fill="#b16a3b"/>
 <path d="m23 4 9 10-9 5Z" fill="#db995c"/>
 <path d="M23 19v9l7-4V15Z" fill="#b38e69"/>
 <path d="m20 20 3 1.5V26l-3-1.5Z" fill="#51443c"/>`,
 ruins:`<ellipse cx="16" cy="27.7" rx="14" ry="3" fill="#14242a" opacity=".3" stroke="none"/><path d="M3 25V10l4 2V7l4 3v15l5 3V18l5-3v-4l4 2v13l-9 5Z" fill="#a99d88"/><path d="M3 25 11 29l5 2-1-6-4-3-3 3-3-3Zm13 5 7-5 5 2-2 3Z" fill="#766f62"/><path d="M4 17 10 20M16 21l8-5M4 12l5 2" stroke="#d4c7a8" fill="none"/>`,
 mountain:`<path d="M1 27 12 5l7 12 5-10 8 20Z" fill="#89979c"/>
 <path d="M1 27 12 5l1 22Z" fill="#65797e"/>
 <path d="M13 27 24 7l8 20Z" fill="#5b717a"/>
 <path d="m8 13 4-8 5 9-4-2-2 3Z" fill="#e1e9e7"/>
 <path d="m21 13 3-6 4 8-4-2-2 2Z" fill="#e1e9e7"/>`,
 tunnel:`<ellipse cx="16" cy="27" rx="14" ry="3" fill="#14242a" opacity=".3" stroke="none"/>
 <path d="M2 25V17C2 4 30 4 30 17v8Z" fill="#a99e91"/>
 <path d="M7 25V17c0-10 18-10 18 0v8Z" fill="#29313b"/>
 <path d="M2 18 7 17M4 12l5 3M9 8l3 4M16 7v5M23 8l-3 4M28 12l-5 3M30 18l-5-1" fill="none" stroke="#7b7066"/>
 <path d="m11 30 3-13M21 30l-3-13M12 25h8M13 21h6M10 29h12" stroke="#d7c8a9" stroke-width="1.8" fill="none"/>`,
 soldier:`<ellipse cx="16" cy="29" rx="11" ry="2.4" fill="#15242a" opacity=".34" stroke="none"/>
 <path d="M10 19h6v9H9Zm7 0h6l1 9h-7Z" fill="#66676a"/>
 <path d="M7 27h9v3H7Zm10 0h9v3h-9Z" fill="#4a3729"/>
 <path d="M9 12q7-4 14 0l4 7-5 2-1-3v7H11v-7l-4 3-3-5Z" fill="var(--uniform,#a7a48c)"/>
 <path d="M10 20h12v2.8H10Z" fill="#604330"/><path d="M14 20h4v3h-4Z" fill="#dfb95d"/>
 <path d="M11 7h10v5q-5 5-10 0Z" fill="#eac49c"/>
 <path d="M8 8Q8 .7 16 1q8 0 8 7l-2 2H10Z" fill="#a5afb5"/>
 <path d="M8 8h16v2H8Z" fill="#697981"/><path d="M16 1v7" stroke="#e9eef0" stroke-width="1.3"/>
 <path d="M12.5 11h1m5 0h1" fill="none" stroke="#29363d" stroke-width="1.1"/>
 <path d="M4.6 20 1.5 5.2 3.2 1.7 6.1 4.4 8.4 19.1Z" fill="#e2ecef"/><path d="M3.3 5.4 6.6 19" stroke="#8eabb7"/>
 <path d="M2.5 19.2 10.1 17.4M6.5 19l1.2 5" stroke="#76502d" stroke-width="2.1"/><circle cx="7.5" cy="21" r="1.7" fill="#eed0a6"/>
 <path d="M20 14q5 2 11 0v9q-1 5-5.5 8Q21 27 20 23Z" fill="var(--uniform,#a7a48c)" stroke="#4d3e2e" stroke-width="1.3"/>
 <path d="M22 16.4q4 1 7 0v6q-1 4-3.5 6-2.5-2-3.5-6Z" fill="none" stroke="#f4e3b2" stroke-width=".8"/>
 <path d="M25.5 17v9M22.8 21h5.4" stroke="#f4e3b2" stroke-width="1.3"/>`
};
export const artTypes=Object.freeze(Object.keys(symbols).filter(k=>k!=='soldier'));
// Tileable illustrated terrain, anchored in board coordinates. All vector and offline.
const terrain={
 grass:{base:'#91ad68',detail:`<path d="M3 8l-1-3m1 3 2-4m9 12-1-3m1 3 2-4m12-11 0-3m0 3 3-3M20 28l-2-3m2 3 2-4" stroke="#527b43" stroke-width=".8" fill="none"/><path d="M7 23q4-3 9-1m6-11q4-2 8-1" stroke="#c0cb86" opacity=".65" fill="none"/><circle cx="9" cy="2" r=".7" fill="#d0d39a"/><circle cx="25" cy="19" r="1" fill="#7c9657"/>`},
 sand:{base:'#dfc18a',detail:`<path d="M-5 7Q5 1 16 7T37 7M-9 25Q2 19 14 25T36 25" stroke="#b69560" opacity=".65" stroke-width=".85" fill="none"/><path d="M1 10q8-2 16 2m4 15 9 2" stroke="#f3dda9" fill="none"/><path d="M7 16h1m12 2h1m6-15h1m-23 27h1" stroke="#a98652" stroke-width=".9"/>`},
 snow:{base:'#d6e5e9',detail:`<path d="M-3 14 6 10l6 3 9-5 11 4M9 33l4-9 8-3 4-8" stroke="#9bbac6" opacity=".65" stroke-width=".85" fill="none"/><path d="M4 23h3m12-20h3m7 22h2" stroke="#f9fcff" stroke-width="2" stroke-linecap="round"/>`},
 forest:{base:'#7c9a60',detail:`<path d="M4 12 8 3l4 9H9v2H7v-2Zm15 13 4-9 4 9h-3v2h-2v-2Z" fill="#476e46" stroke="#647f4e" stroke-width=".6"/><path d="M14 6l2 3m-12 17 2-4m24-15-2-3" stroke="#b7c58a" stroke-width=".9"/><circle cx="12" cy="20" r="1" fill="#a3b87c"/>`}
};
export function addTerrainArt(defs){
 for(const [name,{base,detail}] of Object.entries(terrain)){
  const pat=create('pattern',{id:'uz-terrain-'+name,width:32,height:32,patternUnits:'userSpaceOnUse'});
  pat.append(create('rect',{width:32,height:32,fill:base}));const g=create('g');g.innerHTML=detail;pat.append(g);defs.append(pat);
 }
}
export function addMapArt(defs){
 addTerrainArt(defs);
 for(const [name,markup] of Object.entries({...symbols,...raceArt})){
  const symbol=create('symbol',{id:'uz-art-'+name,viewBox:'0 0 32 32',overflow:'visible'});
  symbol.innerHTML='<g stroke="#29383a" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round">'+markup+'</g>';
  defs.append(symbol);
 }
}
// Standalone previews work before the main game SVG (and its defs) exists.
export function racePreview(race,color='#2dd4bf',type='unit'){
 const id=type==='base'?baseArt(race):unitArt(race),icon=create('svg',{viewBox:'0 0 32 32','aria-hidden':'true',class:'race-icon','data-race':raceId(race),'data-art':id});
 icon.style.setProperty('--uniform',color);icon.innerHTML='<g stroke="#29383a" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round">'+(symbols[id]||raceArt[id])+'</g>';
 return icon;
}
export function raceFor(group,ownerRace,ownRace){return raceId(group.kind==='free'?ownerRace:ownRace)}
export function sprite(name,x,y,width,height=width,cls='map-art'){
 return create('use',{href:'#uz-art-'+name,x,y,width,height,class:cls,'aria-hidden':'true','pointer-events':'none'});
}
export function mapLegend(container){
 for(const span of container.querySelectorAll('[data-map-art]')){
  if(span.querySelector('.legend-art'))continue;
  const icon=create('svg',{viewBox:'0 0 32 32','aria-hidden':'true',class:'legend-art'});
  icon.innerHTML='<g stroke="#29383a" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round">'+symbols[span.dataset.mapArt]+'</g>';span.prepend(icon);
 }
}
// These are display-only batches. Incoming planned units never become new
// orders from the destination; the order editor still refers to original origins.
export function troopGroups(cell,draft,me){
 const own=cell.owner===me;
 const outgoing=own?draft.reduce((n,o)=>n+(o.from===cell.id?o.n:0),0):0;
 const incoming=draft.reduce((n,o)=>n+(o.to===cell.id?o.n:0),0);
 return [{kind:'free',n:Math.max(0,cell.troops-outgoing)},{kind:own?'move':'attack',n:incoming}].filter(g=>g.n>0);
}
const tones={free:{ink:'#161c1d',paper:'#f8f6eb',edge:'#26363a'},move:{ink:'#084cb7',paper:'#e8f3ff',edge:'#1e64cb'},attack:{ink:'#ad152a',paper:'#ffebee',edge:'#c2293b'}};
function badge(group,x,y,w,h,kind){
 const color=tones[kind.kind],text=String(kind.n);
 const g=create('g',{class:'troop-badge troop-'+kind.kind,'data-kind':kind.kind,'data-count':text});
 g.append(create('rect',{x,y:y-h/2,width:w,height:h,rx:h/2,fill:color.paper,stroke:color.edge,'stroke-width':'1.1'}));
 const t=create('text',{x:x+w/2,y:y+.3,class:'troop-count',fill:color.ink});if(text.length>2){t.setAttribute('textLength',w-3);t.setAttribute('lengthAdjust','spacingAndGlyphs')}t.textContent=text;g.append(t);
 group.append(g);
}
export const uniformColor=(group,ownerColor,ownColor)=>group.kind==='free'?(ownerColor||'#a7a48c'):(ownColor||'#a7a48c');
export function troops(svg,{x,y,groups,building,neutral,cellId,ownerColor,ownColor,ownerRace,ownRace}){
 if(!groups.length)return;
 const g=create('g',{class:'troop-group','data-unit-cell':cellId,'pointer-events':'none','aria-hidden':'true'});
 const multiple=groups.length>1;
 if(!multiple){
  const k=groups[0],text=String(k.n),size=building?13:(text.length>2?17:20),cy=y+(building?10:1);
  const badgeW=Math.min(21,Math.max(11,text.length*6.1+5)),height=building?12:14,total=size+badgeW-1,left=x-total/2;
  const race=raceFor(k,ownerRace,ownRace),soldier=sprite(unitArt(race),left,cy-size/2,size,size,'unit-figure');soldier.dataset.race=race;
  soldier.style.setProperty('--uniform',uniformColor(k,ownerColor,ownColor));soldier.dataset.kind=k.kind;
  g.append(soldier);badge(g,left+size-1,cy,badgeW,height,k);
 }else{
  // Each faction has its own figure, even when your planned attack and an
  // enemy garrison share a tile. Badge color still describes the order only.
  const widths=groups.map(k=>Math.min(16,Math.max(11,String(k.n).length*5.2+4))),total=widths.reduce((a,b)=>a+b,0)+2;
  const size=building?12:15,cy=y+12;let left=x-total/2;
  groups.forEach((k,i)=>{
    const race=raceFor(k,ownerRace,ownRace),soldier=sprite(unitArt(race),left+widths[i]/2-size/2,cy-7-size,size,size,'unit-figure');soldier.dataset.race=race;
    soldier.style.setProperty('--uniform',uniformColor(k,ownerColor,ownColor));soldier.dataset.kind=k.kind;
    g.append(soldier);badge(g,left,cy,widths[i],11,k);left+=widths[i]+2;
  });
 }
 svg.append(g);
}
