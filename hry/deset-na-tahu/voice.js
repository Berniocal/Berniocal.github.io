/* Czech voice-answer matching and browser speech recognition. No audio stored by the game. */
(function(root){'use strict';
const normalize=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/['’]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
const units={nula:0,jeden:1,jedna:1,jedno:1,jednicka:1,prvni:1,dva:2,dve:2,dvojka:2,druhy:2,druha:2,druhe:2,tri:3,trojka:3,treti:3,ctyri:4,ctyrka:4,ctvrty:4,ctvrta:4,ctvrte:4,pet:5,petka:5,paty:5,pata:5,pate:5,sest:6,sestka:6,sesty:6,sesta:6,seste:6,sedm:7,sedmicka:7,sedmy:7,sedma:7,sedme:7,osm:8,osmicka:8,osmy:8,osma:8,osme:8,devet:9,devitka:9,devaty:9,devata:9,devate:9,deset:10,desitka:10,desaty:10,desata:10,desate:10,jedenact:11,dvanact:12,trinact:13,ctrnact:14,patnact:15,sestnact:16,sedmnact:17,osmnact:18,devatenact:19,dvacet:20,tricet:30,ctyricet:40,padesat:50,sedesat:60,sedmdesat:70,osmdesat:80,devadesat:90};
Object.assign(units,{prvniho:1,druheho:2,tretiho:3,ctvrteho:4,pateho:5,sesteho:6,sedmeho:7,osmeho:8,devateho:9,desateho:10,jedenacteho:11,dvanacteho:12,trinacteho:13,ctrnacteho:14,patnacteho:15,sestnacteho:16,sedmnacteho:17,osmnacteho:18,devatenacteho:19,dvacateho:20,tricateho:30});
function number(s){
 if(/\d[.,]\d/.test(String(s)))return null;
 let t=normalize(s).replace(/^(?:je to|je|rok|v roce|letopocet|cislo|poradi|pozice|na pozici|na miste|misto)\s+/,'').replace(/\s+(?:let|rok|roku|misto|pozice|v poradi)$/,'');
 if(/^\d+$/.test(t)||/^\d{1,3}( \d{3})+$/.test(t)||/^\d{2} \d{2}$/.test(t))return Number(t.replaceAll(' ',''));
 let ts=t.split(' ');if(!t||ts.some(w=>!Object.hasOwn(units,w)&&!['sto','ste','sta','set','tisic','tisice','tisicu'].includes(w)))return null;
 // Spoken years can be split as "devatenáct osmdesát devět" or "osmnáct set ...".
 let all=0,part=0;
 if(ts.length>1&&units[ts[0]]>=10&&units[ts[0]]<=19&&!['sto','ste','sta','set','tisic','tisice','tisicu'].includes(ts[1])){all=100*units[ts.shift()];}
 let previous=null;
 for(const w of ts){
  if(Object.hasOwn(units,w)){const n=units[w];if(previous!==null&&(previous<20||n>=10))return null;part+=n;previous=n;}
  else if(['sto','ste','sta','set'].includes(w)){part=(part||1)*100;previous=null;}
  else {all+=(part||1)*1000;part=0;previous=null;}
 }
 return all+part;
}
const groups=[
 ['cesko','ceska republika','cr','c r'],['spojene staty americke','spojene staty','usa','u s a','amerika'],
 ['spojene kralovstvi','velka britanie','britanie','uk','u k'],['sjednocene arabske emiraty','spojene arabske emiraty','sae','s a e'],
 ['nizozemsko','holandsko'],['jizni korea','korejska republika'],['severni korea','kldr','k l d r'],
 ['nato','severoatlanticka aliance','n a t o'],['osn','organizace spojenych narodu','o s n'],
 ['eu','evropska unie','e u'],['sci fi','science fiction','vedecka fantastika'],
 ['praha','prague'],['viden','wien','vienna'],['rim','roma','rome'],
 ['pyongyang','pchjongjang'],['kyjev','kyiv','kiev'],['peking','beijing'],
 ['tomáš garrigue masaryk','t g masaryk','tg masaryk','masaryk'],
 ['u2','u 2','u dva','ju tu'],['ac dc','a c d c','ej si di si'],
].map(a=>a.map(normalize));
function equivalents(s){const out=new Set([s]);for(const group of groups)if(group.includes(s))for(const v of group)out.add(v);return out;}
function variants(answer){
 const source=String(answer), out=new Set();
 const add=x=>{let a=normalize(x);if(a)for(const y of equivalents(a))out.add(y);};
 add(source);add(source.replace(/\([^)]*\)/g,''));if(/^the\s/i.test(source))add(source.replace(/^the\s+/i,''));
 for(const piece of source.split(/\s+\/\s+|\s*;\s*|\s+nebo\s+/i))add(piece);
 // Parentheses can contain an explicit alternative or an explanatory detail.
 // Only compact named alternatives are accepted, not dates or full descriptions.
 for(const m of source.matchAll(/\(([^)]+)\)/g)){const v=m[1];if(!/\d|±|\b(?:nebo|například|počet|přibližně|druh|část|místo)\b/i.test(v)&&v.split(/\s+/).length<=3)add(v);}
 return out;
}
function personCard(card,item){const q=normalize(card.question);return !!item.role||(/^kdo\b/.test(q)&&!q.includes('ci co')&&!q.includes('nebo co'))||/\b(?:herec|herecka|herecka|herce|hral|hrala|herci|spisovatel|skladatel|zpev[aá]k|autor|autorka|vedec|vedkyne|vynalezce|malir|sportovec|reziser|basnik|politik|prezident|osobnost|kdo napsal|kdo namaloval|kdo slozil|kdo objevil|kdo vynalezl|kdo reziroval)\b/.test(normalize(card.question));}
function lastName(answer){const a=String(answer).replace(/\([^)]*\)/g,'').trim();const parts=a.split(/\s+/);if(parts.length<2||parts.length>5||!parts.every(p=>/^\p{Lu}[\p{L}.'’-]*$/u.test(p)))return null;return normalize(parts.at(-1));}
// Explicit complete alternatives, keyed to the displayed answer so existing
// saved rounds also benefit. Never accept a fragment just because it is in parentheses.
const fullAliases=new Map([
 ['Pyrenejský (Iberský) poloostrov',['Pyrenejský poloostrov','Iberský poloostrov']],
 ['zdánlivý (virtuální) obraz',['zdánlivý obraz','virtuální obraz']],
 ['Usazené (sedimentární) horniny',['usazené horniny','sedimentární horniny']],
 ['Přeměněné (metamorfované) horniny',['přeměněné horniny','metamorfované horniny']],
 ['Boleslav (Bolek) Polívka',['Boleslav Polívka','Bolek Polívka']],
 ['Pluto (a Kuiperův pás)',['Pluto']],
].map(([answer,values])=>[normalize(answer),[answer,...values].map(normalize)]));
function candidates(card,item){
 const exact=fullAliases.get(normalize(item.answer));
 const a=exact?new Set(exact):variants(item.answer);
 if(personCard(card,item)){const last=lastName(item.answer);if(last&&last.length>=3&&!card.items.some(other=>other!==item&&lastName(other.answer)===last))a.add(last);}
 // Czech initials frequently appear with or without spaces. A one-word answer can
 // also be heard after a short phrase "je to ..."; handled on transcript side.
 for(const v of [...a])if(/^(?:[a-z] ){1,6}[a-z]$/.test(v))a.add(v.replaceAll(' ',''));
 return a;
}
function yesNo(s){let t=normalize(s).split(' ');if(!t[0])return null;const yes=['ano','jo','jj','jojo','jasne'],no=['ne','nikoliv','nikoli','nene'];const values=t.filter(x=>yes.includes(x)||no.includes(x)).map(x=>yes.includes(x));if(values.length&&(values.includes(true)&&values.includes(false)))return null;if(yes.includes(t[0]))return true;if(no.includes(t[0]))return false;return null;}
function distance(a,b){const row=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){let p=row[0];row[0]=i;for(let j=1;j<=b.length;j++){let old=row[j];row[j]=Math.min(row[j]+1,row[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=old;}}return row[b.length];}
function result(status,reason){return {status,reason};}
function grade(card,item,spoken){
 const n=normalize(spoken);if(!n)return result('empty','Řekni nebo napiš odpověď.');
 const cleaned=n.replace(/^(?:myslim ze je to|myslim ze|odpoved je|je to|to je|tipuji|tipuju|asi)\s+/,'').trim();
 if(card.kind==='Ano/ne'||/^(Ano|Ne)\s*[–—-]/i.test(item.answer)){
   const v=yesNo(cleaned);if(v===null)return result('uncertain','Řekni jednoznačně ano nebo ne.');
   return result(v===/^ano\b/i.test(item.answer)?'right':'wrong','Odpověď ano/ne.');
 }
 if(card.kind==='Řazení'||Number.isInteger(item.rank)){
   const v=number(cleaned),expected=item.rank??Number(String(item.answer).match(/^\d+/)?.[0]);
   if(v===null||v<1||v>10)return result('uncertain','U řazení zadej pořadí od 1 do 10.');
   return result(v===expected?'right':'wrong','Pořadí 1–10.');
 }
 if(/^\d+$/.test(item.answer)){
   const v=number(cleaned);if(v===null)return result('uncertain','Číselnou odpověď se nepodařilo jednoznačně přečíst.');
   const allowance=card.kind==='Odhad'?Number(card.question.match(/±\s*(\d+)/)?.[1]||0):0;
   return result(Math.abs(v-Number(item.answer))<=allowance?'right':'wrong',allowance?'Započítána povolená odchylka.':'Číselná odpověď.');
 }
 const vals=candidates(card,item);if(vals.has(cleaned)||vals.has(n))return result('right','Shoda s odpovědí.');
 // Match Czech month names and spoken ordinal days for dates. Other numerical
 // answers with a unit require review instead of inventing a conversion.
 const date=normalize(item.answer).match(/^(\d+) (ledna|unora|brezna|dubna|kvetna|cervna|cervence|srpna|zari|rijna|listopadu|prosince)$/);
 if(date){const got=cleaned.match(/^(.*?) (ledna|unora|brezna|dubna|kvetna|cervna|cervence|srpna|zari|rijna|listopadu|prosince)$/);if(got){const d=number(got[1]);if(d!==null)return result(d===Number(date[1])&&date[2]===got[2]?'right':'wrong','Datum.');}return result('uncertain','Datum zkontroluj ručně.');}
 if(/[0-9]/.test(item.answer))return result('uncertain','Číselný údaj s jednotkou nebo doplňkem ověř ručně.');
 // Near spellings must not automatically award or remove points. Similar but
 // distinct answers (e.g. Chile/China or Mars/Merkur) require a person.
 if([...vals].some(v=>v.length>=5&&cleaned.length>=4&&distance(v,cleaned)<=Math.max(1,Math.floor(v.length/9))&&distance(v,cleaned)<=2))return result('uncertain','Podobná výslovnost nebo zápis. Zkontroluj odpověď.');
 return result('wrong','Neshoda s očekávanou odpovědí. Jinou platnou odpověď můžeš uznat ručně.');
}
const api={normalize,number,grade};
if(typeof module==='object')module.exports=api;else root.QuizVoice=api;
})(globalThis);
