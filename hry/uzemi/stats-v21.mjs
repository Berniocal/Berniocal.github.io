/* Public end-of-round statistics; no private orders or opponent reports. */
import {dist,easyTraining,raceLevel,recruitAmount} from './engine-v21.mjs';
import {raceName} from './races.mjs';
export const statsFields=['tiles','center','points','troops','bases','villages','forts','barracks','production','made','strategy'];
export function roundStats(state,round){
 const players=state.players.map(p=>({id:p.id,name:p.name,team:p.team,color:p.color,race:p.race,eliminated:!!p.eliminated,...Object.fromEntries(statsFields.map(k=>[k,0]))}));
 for(const c of Object.values(state.cells)){
  if(c.owner<0||!players[c.owner])continue;const p=players[c.owner];
  p.tiles++;p.troops+=c.troops;const central=dist(c.q,c.r)<=1;p.center+=Number(central);p.points+=central?2:1;
  if(raceLevel(state))p.production+=recruitAmount(state,c,state.round);if(c.type==='base')p.bases++;else if(c.type==='village')p.villages++;else if(c.type==='fort')p.forts++;else if(c.type==='barracks')p.barracks++;
 }
 for(const p of players){
  if(!raceLevel(state))p.production=(easyTraining(state,p.id)?1:3)*p.bases+p.villages+p.barracks;if(state.live)p.troops+=state.live.inTransit[p.id]||0;
  // Engine makes new units only after a nonterminal completed round.
  p.made=state.roundRecruitment?.round===round?state.roundRecruitment.counts[p.id]||0:round>0&&!state.finished?p.production:0;
  // Explicit, non-binding estimate of current strength and 3 rounds of
  // potential production; does not determine the winner or alter any rules.
  p.strategy=p.points+p.troops+3*p.production+p.forts;
 }
 return {round,players};
}
export function standings(snapshot,byTeam=false){
 if(!byTeam)return snapshot.players.map(p=>({...p,key:'P'+p.id}));
 const groups=new Map();
 for(const p of snapshot.players){
  const k=p.team?'T'+p.team:'P'+p.id;
  if(!groups.has(k))groups.set(k,{key:k,name:p.team?'Tým '+p.team:p.name,color:p.color,team:p.team,eliminated:true,members:[],...Object.fromEntries(statsFields.map(f=>[f,0]))});
  const g=groups.get(k);g.eliminated &&=p.eliminated;g.members.push(p.name);for(const field of statsFields)g[field]+=p[field];
 }
 return [...groups.values()];
}
const NS='http://www.w3.org/2000/svg',E=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e},S=(tag,attrs={})=>{const el=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,v);return el};
const num=n=>new Intl.NumberFormat('cs-CZ',{maximumFractionDigits:0}).format(n);
function addText(svg,x,y,txt,cls,attrs={}){const t=S('text',{x,y,class:cls,...attrs});t.textContent=txt;svg.append(t)}
const charts=[['troops','Počet vojáků','Aktuální počet po každém kole, včetně posil.'],['made','Nově vyrobení vojáci','Skutečné přírůstky. Na začátku a po posledním kole se posily nevyrábějí.'],['points','Body za území','Středová políčka za dva body, ostatní za jeden.']];
const dash=['','6 3','2 3','9 3 2 3','4 2','1 3'];
export function renderHistoryChart(container,history,field,title,desc,byTeam,selected='all'){
 const data=history.map(s=>({round:s.round,rows:standings(s,byTeam)})),last=data.at(-1),rows=last.rows.filter(p=>selected==='all'||p.key===selected);
 const live=!!history.at(-1).live;const box=E('section',null,'stat-chart');box.append(E('h4',title),E('p',live?(field==='made'?'Skutečné posily od předchozího měření.':field==='troops'?'Včetně jednotek na cestě.':desc):desc,'tiny'));
 const width=globalThis.innerWidth<=600?360:640;const svg=S('svg',{viewBox:'0 0 '+width+' 230',class:'stats-graph',role:'img','aria-label':title+(live?' v čase':' podle dokončeného kola'),'data-metric':field});const left=width===360?44:56,right=width-20,top=17,bottom=188;
 const max=Math.max(1,...data.flatMap(s=>s.rows.filter(p=>rows.some(r=>r.key===p.key)).map(p=>p[field])));
 const magnitude=10**Math.floor(Math.log10(Math.max(1,max/4))),step=[1,2,5,10].map(v=>v*magnitude).find(v=>v>=max/4)||magnitude*10,cap=Math.ceil(max/step)*step;
 const end=Math.max(1,last.round),X=r=>left+(right-left)*r/end,Y=v=>bottom-(bottom-top)*v/cap;
 for(let v=0;v<=cap;v+=step){const y=Y(v);svg.append(S('line',{x1:left,y1:y,x2:right,y2:y,class:'stats-gridline'}));addText(svg,left-8,y+4,num(v),'stats-axis',{'text-anchor':'end'})}
 const rounds=new Set([0,last.round]);const interval=Math.max(1,Math.ceil(last.round/6));for(let r=interval;r<last.round;r+=interval)rounds.add(r);
 for(const r of [...rounds].sort((a,b)=>a-b))addText(svg,X(r),bottom+18,live?Math.floor(r/60)+':'+String(r%60).padStart(2,'0'):String(r),'stats-axis',{'text-anchor':'middle'});
 addText(svg,(left+right)/2,223,live?'Čas hry':'Dokončené kolo','stats-axis',{'text-anchor':'middle'});
 rows.forEach((p,i)=>{
  const points=data.map(s=>[X(s.round),Y(s.rows.find(q=>q.key===p.key)?.[field]||0)]);
  const line=S('polyline',{points:points.map(a=>a.join(',')).join(' '),fill:'none',stroke:p.color,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round','stroke-dasharray':dash[i%dash.length],class:'stats-series','data-series':p.key});
  svg.append(line);const [x,y]=points.at(-1);svg.append(S('circle',{cx:x,cy:y,r:3.3,fill:p.color,stroke:'var(--ink)','stroke-width':.7}));
 });
 box.append(svg);
 const legend=E('div',null,'stats-chart-legend');rows.forEach((p,i)=>{const item=E('span'),line=S('svg',{viewBox:'0 0 24 8','aria-hidden':'true'});line.append(S('line',{x1:1,y1:4,x2:23,y2:4,stroke:p.color,'stroke-width':3,'stroke-dasharray':dash[i%dash.length]}));item.append(line,E('span',p.name+' '+num(p[field])));legend.append(item)});box.append(legend);container.append(box);
}
export function renderStatistics(container,history,{byTeam=false,selected='all'}={}){
 container.replaceChildren();if(!history.length)return;
 const snapshot=history.at(-1),rows=standings(snapshot,byTeam),active=rows.filter(p=>!p.eliminated),leader=Math.max(0,...active.map(r=>r.strategy)),leaders=active.filter(r=>r.strategy===leader);
 const forecast=E('section',null,'strategy-card');forecast.append(E('h4','Strategická síla pozice'));
 forecast.append(E('strong',leaders.length?leaders.map(r=>r.name).join(' / ')+' · '+num(leader)+' b.':'Bez přeživšího hráče'));
 forecast.append(E('p','Orientační výhled, pokud by hra pokračovala: body území + vojáci + posily za '+(snapshot.live?'72 s':'3 kola')+' + pevnosti. Není to zaručená výhra.','tiny'));container.append(forecast);
 const list=E('div',null,'stats-cards');
 const totalMade=key=>history.reduce((a,s)=>a+(standings(s,byTeam).find(r=>r.key===key)?.made||0),0);
 for(const p of [...rows].sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||b.points-a.points||b.strategy-a.strategy||a.name.localeCompare(b.name))){
  const card=E('article',null,'stats-card');card.dataset.statsPlayer=p.key;card.style.setProperty('--faction',p.color);
  const title=E('div',null,'stats-card-title');title.append(E('strong',p.name),E('small',p.eliminated?'Vyřazen':p.members?p.members.join(', '):raceName(p.race)));card.append(title);
  const metrics=E('div',null,'stats-metrics');
  for(const [label,key,v] of [['Vojáci','troops',p.troops],['Políčka','tiles',p.tiles],['Hrady','bases',p.bases],['Osady / města','villages',p.villages],['Pevnosti','forts',p.forts],['Kasárna','barracks',p.barracks],['Body území','points',p.points],['Středová pole','center',p.center],[snapshot.live?'Posily / 24 s':'Posily / kolo','production',p.production],['Vyrobeno celkem','made',totalMade(p.key)],['Strategická síla','strategy',p.strategy]]){
    const metric=E('div',null,'stat-metric');metric.dataset.metric=key;metric.append(E('small',label),E('strong',num(v)));metrics.append(metric);
  }card.append(metrics);list.append(card);
 }
 container.append(list);
 for(const [key,title,desc] of charts)renderHistoryChart(container,history,key,title,desc,byTeam,selected);
}
