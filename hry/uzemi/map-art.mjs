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
 <path d="M17 1.4 27 3l-2.9 3.2L17 7Z" fill="#d95d40"/>`,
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
 soldier:`<ellipse cx="16" cy="28.5" rx="9" ry="2.4" fill="#15242a" opacity=".36" stroke="none"/>
 <path d="M9 20h6v8H8Zm8 0h6l1 8h-7Z" fill="#4a5554"/>
 <path d="M6 27h9v3H6Zm11 0h9v3h-9Z" fill="#26353b"/>
 <path d="M7 13q9-5 18 0l3 8-6 2-1-3v5H11v-5l-1 3-6-2Z" fill="var(--uniform,#83905a)"/>
 <path d="M10 20h12v3H10Z" fill="#39473d"/>
 <path d="M14 20h4v3h-4Z" fill="#d2c49b"/>
 <path d="M10 7h12v5q-6 6-12 0Z" fill="#eed0a6"/>
 <path d="M5 8Q5 0 16 0q11 0 11 8l-3 2H8Z" fill="#566847"/>
 <path d="M5 8h22v2H5Z" fill="#334439"/>
 <path d="M10 4q6-4 12 0" fill="none" stroke="#a9b382" stroke-width="1.7"/>
 <path d="M12 11h1m6 0h1" fill="none" stroke="#29363d" stroke-width="1.1"/>`
};
export const artTypes=Object.freeze(Object.keys(symbols).filter(k=>k!=='soldier'));
export function addMapArt(defs){
 for(const [name,markup] of Object.entries(symbols)){
  const symbol=create('symbol',{id:'uz-art-'+name,viewBox:'0 0 32 32',overflow:'visible'});
  symbol.innerHTML='<g stroke="#29383a" stroke-width=".85" stroke-linejoin="round" stroke-linecap="round">'+markup+'</g>';
  defs.append(symbol);
 }
}
export function sprite(name,x,y,width,height=width,cls='map-art'){
 return create('use',{href:'#uz-art-'+name,x,y,width,height,class:cls,'aria-hidden':'true','pointer-events':'none'});
}
export function mapLegend(container){
 for(const span of container.querySelectorAll('[data-map-art]')){
  if(span.querySelector('.legend-art'))continue;
  const icon=create('svg',{viewBox:'0 0 32 32','aria-hidden':'true',class:'legend-art'});
  icon.append(sprite(span.dataset.mapArt,1,1,30));span.prepend(icon);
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
export function troops(svg,{x,y,groups,building,neutral,cellId}){
 if(!groups.length)return;
 const g=create('g',{class:'troop-group','data-unit-cell':cellId,'pointer-events':'none','aria-hidden':'true'});
 const multiple=groups.length>1;
 if(!multiple){
  const k=groups[0],text=String(k.n),size=building?13:(text.length>2?17:20),cy=y+(building?10:1);
  const badgeW=Math.min(21,Math.max(11,text.length*6.1+5)),height=building?12:14,total=size+badgeW-1,left=x-total/2;
  const soldier=sprite('soldier',left,cy-size/2,size,size,'unit-figure');
  soldier.style.setProperty('--uniform',k.kind==='move'?'#557db0':k.kind==='attack'?'#b66a62':neutral?'#89909a':'#8c9c69');
  g.append(soldier);badge(g,left+size-1,cy,badgeW,height,k);
 }else{
  // Two independent counts share a row; keep the figure visible above it.
  const widths=groups.map(k=>Math.min(16,Math.max(10,String(k.n).length*5.2+4))),total=widths.reduce((a,b)=>a+b,0)+2;
  const size=building?12:17,cy=y+(building?10:10);
  const soldier=sprite('soldier',building?x+5:x-size/2,building?y-6:y-15,size,size,'unit-figure');
  soldier.style.setProperty('--uniform',neutral?'#89909a':'#8c9c69');
  g.append(soldier);let left=x-total/2;
  groups.forEach((k,i)=>{badge(g,left,cy,widths[i],12,k);left+=widths[i]+2});
 }
 svg.append(g);
}
