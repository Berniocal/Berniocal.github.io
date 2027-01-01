/* XLSX import/export for Deset na tahu. Workbook data stays in this browser.
   OOXML only, no Excel formula execution, external references, macros or HTML. */
(()=>{'use strict';
const enc=new TextEncoder(),dec=new TextDecoder('utf-8'),NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main',REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships',PKG='http://schemas.openxmlformats.org/package/2006/relationships',XDR='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing',DRAW='http://schemas.openxmlformats.org/drawingml/2006/main';
const MAX_FILE=35*1024*1024,MAX_TOTAL=100*1024*1024,MAX_ENTRY=24*1024*1024,MAX_CARDS=500,MAX_IMAGE_SIZE=1200,MAX_IMAGES=2000;
const cols=['Téma / otázka',...Array.from({length:10},(_,i)=>['Políčko '+(i+1),'Odpověď '+(i+1)]).flat(),'Typ','Kategorie'];
const norm=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/\s+/g,' ').trim();
const get=(n,k)=>n.getAttribute(k),list=(n,k)=>[...n.getElementsByTagNameNS('*',k)],child=(n,k)=>[...n.children].find(x=>x.localName===k),txt=(n,k)=>child(n,k)?.textContent||'',rid=n=>n.getAttributeNS(REL,'id')||n.getAttribute('r:id')||[...n.attributes].find(a=>a.localName==='id')?.value;
const fail=s=>{throw new Error(s);};
const addr=(col,row)=>{let a='';for(let n=col+1;n>0;n=Math.floor((n-1)/26))a=String.fromCharCode(65+(n-1)%26)+a;return a+(row+1)};
function coord(a){const m=String(a).match(/^([A-Z]+)([1-9]\d*)$/i);if(!m)return null;let col=0;for(const x of m[1].toUpperCase())col=col*26+x.charCodeAt(0)-64;return [col-1,+m[2]-1]}
function target(base,t){if(!t||/^[a-z]+:|^\/\//i.test(t)||t.includes('\\'))fail('Neplatný odkaz uvnitř sešitu.');const p=t.startsWith('/')?[]:base.split('/').slice(0,-1);for(const s of t.replace(/^\//,'').split('/')){if(!s||s==='.')continue;if(s==='..'){if(!p.length)fail('Neplatný odkaz uvnitř sešitu.');p.pop()}else p.push(s)}return p.join('/')}
const relpath=p=>p.replace(/([^/]+)$/,'_rels/$1.rels');
function parseXml(bytes){const s=dec.decode(bytes);if(/<!DOCTYPE|<!ENTITY/i.test(s))fail('Nepodporovaný XML obsah.');const d=new DOMParser().parseFromString(s,'application/xml');if(d.querySelector('parsererror'))fail('Soubor obsahuje neplatné XML.');return d;}
async function unzip(buffer){
 const a=new Uint8Array(buffer),v=new DataView(buffer);if(a.length>MAX_FILE||a.length<22)fail('Soubor je prázdný nebo přesahuje 35 MB.');
 let end=-1;for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===a.length){end=i;break}
 if(end<0||v.getUint16(end+4,true)||v.getUint16(end+6,true))fail('Neplatný soubor XLSX.');const n=v.getUint16(end+10,true),start=v.getUint32(end+16,true),size=v.getUint32(end+12,true);
 if(n>12000||start+size>end||n===65535)fail('Sešit je příliš složitý.');let p=start,total=0;const m=new Map(),cache=new Map();
 for(let i=0;i<n;i++){if(p+46>end||v.getUint32(p,true)!==0x02014b50)fail('Poškozený sešit.');const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),compressed=v.getUint32(p+20,true),uncompressed=v.getUint32(p+24,true),nl=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),offset=v.getUint32(p+42,true);
 if(p+46+nl+extra+comment>end||flags&1||![0,8].includes(method)||uncompressed>MAX_ENTRY||(total+=uncompressed)>MAX_TOTAL)fail('Sešit je příliš velký, poškozený nebo zašifrovaný.');
 const name=dec.decode(a.subarray(p+46,p+46+nl));if(name.includes('\\')||name.startsWith('/')||name.split('/').includes('..')||m.has(name))fail('Neplatná struktura sešitu.');
 if(offset+30>end||v.getUint32(offset,true)!==0x04034b50)fail('Poškozená položka sešitu.');const local=offset+30+v.getUint16(offset+26,true)+v.getUint16(offset+28,true);if(local+compressed>start)fail('Poškozená položka sešitu.');m.set(name,{local,compressed,uncompressed,method});p+=46+nl+extra+comment;}
 async function bytes(name){if(cache.has(name))return cache.get(name);const x=m.get(name);if(!x)fail('V sešitu chybí '+name+'.');const part=a.subarray(x.local,x.local+x.compressed);let result;
 if(x.method===0)result=part.slice();else {if(!globalThis.DecompressionStream)fail('Tento prohlížeč neumí otevřít XLSX. Použij novější prohlížeč.');let stream;try{stream=new Blob([part]).stream().pipeThrough(new DecompressionStream('deflate-raw'))}catch{fail('Prohlížeč nepodporuje kompresi XLSX.')}const reader=stream.getReader(),out=new Uint8Array(x.uncompressed);let pos=0;try{while(true){const {value,done}=await reader.read();if(done)break;if(pos+value.length>out.length){await reader.cancel();fail('Poškozený nebo příliš velký sešit.')}out.set(value,pos);pos+=value.length}}finally{reader.releaseLock()}if(pos!==out.length)fail('Poškozený sešit.');result=out}
 if(result.length!==x.uncompressed)fail('Poškozená položka sešitu.');cache.set(name,result);return result;}
 return {has:name=>m.has(name),bytes,xml:async n=>parseXml(await bytes(n))};
}
async function rels(z,base){const f=relpath(base),m=new Map();if(!z.has(f))return m;for(const r of list(await z.xml(f),'Relationship')){if(get(r,'TargetMode')==='External')continue;m.set(get(r,'Id'),{path:target(base,get(r,'Target')),type:get(r,'Type')||''});}return m;}
const allowedImage=(p)=>/\.(png|jpe?g|gif|webp|bmp)$/i.test(p);
function dataurl(bytes,type){return new Promise((ok,no)=>{const fr=new FileReader();fr.onload=()=>ok(fr.result);fr.onerror=no;fr.readAsDataURL(new Blob([bytes],{type}));});}
function rasterType(a){if(a[0]===137&&a[1]===80&&a[2]===78&&a[3]===71)return'image/png';if(a[0]===255&&a[1]===216)return'image/jpeg';if(a[0]===71&&a[1]===73&&a[2]===70)return'image/gif';if(a[0]===82&&a[1]===73&&a[8]===87&&a[9]===69)return'image/webp';if(a[0]===66&&a[1]===77)return'image/bmp';return null}
async function raster(a){const type=rasterType(a);if(!type)fail('Obrázek musí být PNG, JPG, GIF, WEBP nebo BMP.');const u=URL.createObjectURL(new Blob([a],{type}));try{const img=new Image();img.src=u;await img.decode();if(!img.width||!img.height||img.width*img.height>45e6)fail('Obrázek má příliš velké rozměry.');
 if(type==='image/png'&&a.length<350000&&Math.max(img.width,img.height)<=MAX_IMAGE_SIZE)return await dataurl(a,type);
 if(type==='image/jpeg'&&a.length<350000&&Math.max(img.width,img.height)<=MAX_IMAGE_SIZE)return await dataurl(a,type);
 const scale=Math.min(1,MAX_IMAGE_SIZE/Math.max(img.width,img.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0,canvas.width,canvas.height);let d=canvas.toDataURL('image/png');if(d.length>600000){ctx.globalCompositeOperation='destination-over';ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);d=canvas.toDataURL('image/jpeg',.84)}return d;
 }catch(e){if(e.message?.includes('Obrázek'))throw e;fail('Obrázek nelze načíst.')}finally{URL.revokeObjectURL(u)}}
async function imagesByDrawing(z,doc,sheet,decodeImage){
 const map=new Map(),rs=await rels(z,sheet);
 for(const drawing of list(doc,'drawing')){const dr=rs.get(rid(drawing));if(!dr)continue;const d=await z.xml(dr.path),drs=await rels(z,dr.path);
 for(const a of [...list(d,'oneCellAnchor'),...list(d,'twoCellAnchor')]){const from=child(a,'from'),p=child(a,'pic');if(!from||!p)continue;const row=Number(txt(from,'row')),col=Number(txt(from,'col')),blip=list(p,'blip')[0],id=blip?.getAttributeNS(REL,'embed')||blip?.getAttribute('r:embed');if(!id)continue;const link=drs.get(id);if(!link||!allowedImage(link.path))fail('Vložený obrázek se nepodařilo načíst. Použij PNG nebo JPG.');if(row<1||col<0||col>20)continue;const k=addr(col,row);if(map.has(k))fail('U buňky '+k+' je více obrázků. Nech v ní jen jeden.');map.set(k,await decodeImage(link.path));}}
 return map;
}
async function richImages(z,workbookRels,decodeImage){
 // Excel 365 "Place in cell" saves a local image as a rich value, referenced
 // by a cell's 1-based vm and the metadata XLRICHVALUE chain.
 const paths=[...workbookRels.values()].map(x=>x.path);
 const pick=(pattern,defaultPath)=>paths.find(x=>pattern.test(x))||(z.has(defaultPath)?defaultPath:null);
 const meta=pick(/\/metadata\.xml$/i,'xl/metadata.xml'),values=pick(/\/rdrichvalue\.xml$/i,'xl/richData/rdrichvalue.xml'),structures=pick(/\/rdrichvaluestructure\.xml$/i,'xl/richData/rdrichvaluestructure.xml'),relations=pick(/\/richvaluerel\.xml$/i,'xl/richData/richValueRel.xml');
 if(!meta||!values||!structures||!relations)return async()=>null;
 const md=await z.xml(meta),future=list(md,'futureMetadata').find(x=>get(x,'name')==='XLRICHVALUE'),types=list(md,'metadataType'),typeIndex=types.findIndex(x=>get(x,'name')==='XLRICHVALUE')+1,valueMeta=list(md,'valueMetadata')[0];if(!future||!valueMeta||!typeIndex)return async()=>null;
 const blocks=[...future.children].filter(x=>x.localName==='bk'),vm=[...valueMeta.children].filter(x=>x.localName==='bk'),v=list(await z.xml(values),'rv'),st=list(await z.xml(structures),'s'),ids=list(await z.xml(relations),'rel'),rs=await rels(z,relations);
 return async index=>{const rc=list(vm[index-1]||document.createElement('none'),'rc').find(x=>+get(x,'t')===typeIndex);if(!rc)return null;const rvb=list(blocks[+get(rc,'v')]||document.createElement('none'),'rvb')[0];if(!rvb)return null;const r=v[+get(rvb,'i')];if(!r)return null;const structure=st[+get(r,'s')];if(!structure||get(structure,'t')!=='_localImage')return null;const keys=[...structure.children],slot=keys.findIndex(x=>get(x,'n')==='_rvRel:LocalImageIdentifier'),j=+([...r.children][slot]?.textContent??NaN),entry=rs.get(rid(ids[j]||document.createElement('none')));if(!entry||!allowedImage(entry.path))return null;return await decodeImage(entry.path);};
}
async function read(file){
 if(file.size>MAX_FILE)fail('Soubor přesahuje 35 MB. Rozděl ho do více souborů.');
 const buffer=await file.arrayBuffer(),z=await unzip(buffer);if(!z.has('xl/workbook.xml'))fail('Očekávám soubor Excel .xlsx.');
 const book=await z.xml('xl/workbook.xml'),wr=await rels(z,'xl/workbook.xml'),sheets=list(book,'sheet'),sheet=sheets.find(x=>norm(get(x,'name'))==='otazky')||sheets[0],filePath=sheet&&wr.get(rid(sheet))?.path;if(!filePath)fail('Sešit nemá list s otázkami.');
 const doc=await z.xml(filePath),sharedPath=[...wr.values()].find(x=>x.type.endsWith('/sharedStrings'))?.path||'xl/sharedStrings.xml',shared=z.has(sharedPath)?list(await z.xml(sharedPath),'si').map(x=>list(x,'t').map(t=>t.textContent).join('')):[];
 const imageCache=new Map();let totalImages=0,imageBytes=0;
 const decodeImage=async p=>{if(imageCache.has(p))return imageCache.get(p);if(++totalImages>MAX_IMAGES)fail('Příliš mnoho obrázků.');const d=await raster(await z.bytes(p));imageBytes+=d.length;if(imageBytes>30*1024*1024)fail('Obrázky jsou příliš velké. Zmenši je nebo rozděl sešit.');imageCache.set(p,d);return d;};
 const rich=await richImages(z,wr,decodeImage),anchored=await imagesByDrawing(z,doc,filePath,decodeImage);
 const rows=new Map();
 function cell(r,c){if(!rows.has(r))rows.set(r,new Map());const row=rows.get(r);if(!row.has(c))row.set(c,{text:'',image:null});return row.get(c);}
 for(const c of list(doc,'c')){const co=coord(get(c,'r'));if(!co)continue;const [col,row]=co;if(col>22||row>100000)continue;const v=txt(c,'v'),t=get(c,'t'),vm=get(c,'vm'),x=cell(row,col);
 if(vm&&row>0&&col<=20){x.image=await rich(+vm);if(x.image&&t==='e')continue;if(t==='e'&&!x.image)fail('Nepodporovaný obrázek nebo chybová hodnota v buňce '+addr(col,row)+'.');}
 if(t==='s'){if(v!==''&&shared[+v]===undefined)fail('Poškozený text v '+addr(col,row));x.text=shared[+v]||'';}
 else if(t==='inlineStr')x.text=list(child(c,'is')||c,'t').map(n=>n.textContent).join('');
 else if(t==='e'){if(row>0)fail('Buňka '+addr(col,row)+' obsahuje chybu Excelu.');}
 else if(t==='b')x.text=v==='1'?'ANO':'NE';
 else x.text=v;
 if(child(c,'f')&&v==='')fail('Buňka '+addr(col,row)+' obsahuje nevyhodnocený excelový vzorec. Zadej text nebo výsledek.');
 x.text=x.text.trim();if(x.text.length>700)fail('Text v '+addr(col,row)+' je příliš dlouhý (max. 700 znaků).');}
 for(const [a,d] of anchored){const [col,row]=coord(a),x=cell(row,col);if(x.image)fail('V buňce '+a+' je více obrázků.');x.image=d;}
 const header=rows.get(0),h=norm(header?.get(0)?.text);if(!h||!/(tema|otazka)/.test(h))fail('První řádek musí být záhlaví šablony: Téma / otázka, Políčko 1, Odpověď 1 …');
 for(let i=0;i<10;i++){if(!/polick|otazk|zadani/.test(norm(header?.get(i*2+1)?.text))||!/odpoved|vysledek/.test(norm(header?.get(i*2+2)?.text)))fail('Zkontroluj záhlaví sloupců '+addr(i*2+1,0)+' a '+addr(i*2+2,0)+'.');}
 const cards=[];let errors=[];
 for(const [r,row] of [...rows.entries()].sort((a,b)=>a[0]-b[0])){if(r===0||![...row.values()].some(x=>x.text||x.image))continue;const read=c=>row.get(c)||{text:'',image:null},required=c=>{const x=read(c);if(!x.text&&!x.image)errors.push(addr(c,r));return x};const q=required(0),kindRaw=norm(read(21).text),kind={'ano/ne':'Ano/ne','razeni':'Řazení','odhad':'Odhad','rok':'Rok','obrazek':'Obrázek','hadanka':'Hádanka','usudek':'Úsudek','otevrena':'Otevřená','':'Otevřená'}[kindRaw];if(!kind)fail('Neznámý typ hry v řádku '+(r+1)+'.');
 const items=[];for(let i=0;i<10;i++){const a=required(i*2+1),b=required(i*2+2),item={clue:a.text,answer:b.text};if(a.image)item.clueImage=a.image;if(b.image)item.answerImage=b.image;if(kind==='Řazení'){const rank=Number(b.text.match(/^\s*(10|[1-9])(?=\s|\.|$)/)?.[0]);if(!rank)fail('Řazení: odpověď v '+addr(i*2+2,r)+' musí začínat číslem 1–10.');item.rank=rank;}if(kind==='Ano/ne'&&!/^(ano|ne)\s*(?:$|[–—-])/i.test(b.text))fail('Ano/ne: odpověď v '+addr(i*2+2,r)+' musí začínat Ano nebo Ne.');items.push(item);}
 if(kind==='Řazení'&&new Set(items.map(x=>x.rank)).size!==10)fail('Řádek '+(r+1)+': pořadí musí obsahovat všechna čísla 1–10 bez opakování.');
 const card={id:'import-'+cards.length,category:read(22).text||'Vlastní otázky',question:q.text,kind,mode:'oral',items,custom:true};if(q.image)card.questionImage=q.image;cards.push(card);if(cards.length>MAX_CARDS)fail('Nejvýše 500 desítek v jednom souboru.');}
 if(errors.length)fail('Chybí zadání nebo odpověď v buňkách: '+errors.slice(0,10).join(', ')+(errors.length>10?' a další.':'.'));
 if(!cards.length)fail('V listu Otázky nejsou žádné vyplněné desítky.');
 const storedImageBytes=cards.reduce((n,c)=>n+(c.questionImage?.length||0)+c.items.reduce((z,x)=>z+(x.clueImage?.length||0)+(x.answerImage?.length||0),0),0);if(storedImageBytes>35*1024*1024)fail('Sada má příliš mnoho obrázků. Rozděl ji do více souborů.');
 const digest=await crypto.subtle.digest('SHA-256',buffer),id=[...new Uint8Array(digest)].slice(0,12).map(x=>x.toString(16).padStart(2,'0')).join('');return{id,name:file.name.replace(/\.xlsx$/i,''),cards};
}
// Persist one imported workbook atomically, independent of the built-in game.
function db(){return new Promise((yes,no)=>{const r=indexedDB.open('bernio-deset-vlastni-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('packs');r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);r.onblocked=()=>no(new Error('Úložiště je zablokované.'));});}
async function load(){let d;try{d=await db();return await new Promise((yes,no)=>{const req=d.transaction('packs','readonly').objectStore('packs').get('current');req.onsuccess=()=>yes(req.result||null);req.onerror=()=>no(req.error);});}finally{d?.close()}}
async function save(pack){let d;try{d=await db();await new Promise((yes,no)=>{const t=d.transaction('packs','readwrite');t.objectStore('packs').put(pack,'current');t.oncomplete=yes;t.onabort=()=>no(t.error||new Error('Úložiště je plné.'));t.onerror=()=>no(t.error);});}finally{d?.close()}}
const esc=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const xml=s=>'<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+s;
const rowXml=(r,values,height)=>'<row r="'+(r+1)+'"'+(height?' ht="'+height+'" customHeight="1"':'')+'>'+values.map((v,c)=>'<c r="'+addr(c,r)+'" t="inlineStr" s="'+(r===0?1:2)+'"><is><t xml:space="preserve">'+esc(v)+'</t></is></c>').join('')+'</row>';
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let b=0;b<8;b++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0});
function crc(a){let c=0xffffffff;for(let i=0;i<a.length;i++)c=(c>>>8)^crcTable[(c^a[i])&255];return(c^0xffffffff)>>>0}
function zip(parts){let offset=0,local=[],central=[],centralSize=0;for(const [name,raw] of parts){const data=typeof raw==='string'?enc.encode(raw):raw,n=enc.encode(name),c=crc(data),h=new Uint8Array(30+n.length),v=new DataView(h.buffer),ce=new Uint8Array(46+n.length),w=new DataView(ce.buffer);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint32(14,c,true);v.setUint32(18,data.length,true);v.setUint32(22,data.length,true);v.setUint16(26,n.length,true);h.set(n,30);w.setUint32(0,0x02014b50,true);w.setUint16(4,20,true);w.setUint16(6,20,true);w.setUint16(8,0x800,true);w.setUint32(16,c,true);w.setUint32(20,data.length,true);w.setUint32(24,data.length,true);w.setUint16(28,n.length,true);w.setUint32(42,offset,true);ce.set(n,46);local.push(h,data);central.push(ce);offset+=h.length+data.length;centralSize+=ce.length;}const e=new Uint8Array(22),v=new DataView(e.buffer);v.setUint32(0,0x06054b50,true);v.setUint16(8,parts.length,true);v.setUint16(10,parts.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);return new Blob([...local,...central,e],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});}
const rxml=rs=>xml('<Relationships xmlns="'+PKG+'">'+rs.map(([id,type,t])=>'<Relationship Id="'+id+'" Type="'+type+'" Target="'+esc(t)+'"/>').join('')+'</Relationships>');
const formats={png:'image/png',jpeg:'image/jpeg'};
function fromData(d){const m=String(d).match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/);if(!m)return null;return {ext:m[1],data:Uint8Array.from(atob(m[2]),x=>x.charCodeAt(0))};}
async function natural(d){const img=new Image();img.src=d;await img.decode();return [img.naturalWidth,img.naturalHeight]}
const styles=xml('<styleSheet xmlns="'+NS+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1B3D42"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="49" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="49" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
async function write(cards){
 const parts=[],add=(n,d)=>parts.push([n,d]),drawings=[],drels=[],media=new Map(),rowStrings=[rowXml(0,cols,34)];
 const imageFor=x=>x.clueImage||window.QUIZ_SHAPES?.[x.shape]||window.QUIZ_FLAGS?.[x.flag]||null;
 async function putImage(d,c,r,text){if(!d)return;let m=media.get(d);if(!m){const raw=fromData(d);if(!raw)fail('Nepodporovaný formát obrázku v exportu.');const [w,h]=await natural(d);m={...raw,w,h,name:'image'+(media.size+1)+'.'+raw.ext};media.set(d,m);add('xl/media/'+m.name,m.data);}const j=drawings.length+1,scale=Math.min(122/m.w,65/m.h,1),cx=Math.max(1,Math.round(m.w*scale*9525)),cy=Math.max(1,Math.round(m.h*scale*9525)),id='rId'+j;drels.push([id,REL+'/image','../media/'+m.name]);drawings.push('<xdr:oneCellAnchor><xdr:from><xdr:col>'+c+'</xdr:col><xdr:colOff>19050</xdr:colOff><xdr:row>'+r+'</xdr:row><xdr:rowOff>'+(text?'285750':'19050')+'</xdr:rowOff></xdr:from><xdr:ext cx="'+cx+'" cy="'+cy+'"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="'+j+'" name="Obrázek '+j+'"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="'+id+'"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>');}
 for(let i=0;i<cards.length;i++){const c=cards[i],r=i+1,row=[c.question],images=[];if(c.questionImage)images.push([c.questionImage,0,c.question]);for(let k=0;k<10;k++){const x=c.items[k],img=imageFor(x),clue=img&&(x.flag||x.shape)?'':x.clue;row.push(clue,x.answer);if(img)images.push([img,1+2*k,clue]);if(x.answerImage)images.push([x.answerImage,2+2*k,x.answer]);}row.push(c.kind,c.category);rowStrings.push(rowXml(r,row,images.length?88:52));for(const [d,c,t] of images)await putImage(d,c,r,t);}
 const overrides=[['/xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'],['/xl/worksheets/sheet1.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'],['/xl/worksheets/sheet2.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'],['/xl/styles.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml']];if(drawings.length)overrides.push(['/xl/drawings/drawing1.xml','application/vnd.openxmlformats-officedocument.drawing+xml']);
 add('[Content_Types].xml',xml('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpeg" ContentType="image/jpeg"/>'+overrides.map(([p,t])=>'<Override PartName="'+p+'" ContentType="'+t+'"/>').join('')+'</Types>'));
 add('_rels/.rels',rxml([['rId1',REL+'/officeDocument','xl/workbook.xml']]));
 add('xl/workbook.xml',xml('<workbook xmlns="'+NS+'" xmlns:r="'+REL+'"><sheets><sheet name="Otázky" sheetId="1" r:id="rId1"/><sheet name="Návod" sheetId="2" r:id="rId2"/></sheets></workbook>'));
 add('xl/_rels/workbook.xml.rels',rxml([['rId1',REL+'/worksheet','worksheets/sheet1.xml'],['rId2',REL+'/worksheet','worksheets/sheet2.xml'],['rId3',REL+'/styles','styles.xml']]));
 add('xl/styles.xml',styles);
 add('xl/worksheets/sheet1.xml',xml('<worksheet xmlns="'+NS+'" xmlns:r="'+REL+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="36" customWidth="1"/><col min="2" max="21" width="22" customWidth="1"/><col min="22" max="23" width="20" customWidth="1"/></cols><sheetData>'+rowStrings.join('')+'</sheetData>'+(drawings.length?'<drawing r:id="rId1"/>':'')+'</worksheet>'));
 const guide=[
 ['Jak vyplnit Deset na tahu'],['Každý řádek na listu Otázky je jedna celá desítka. Řádek 2 v prázdné šabloně je ukázka: nahraď ho nebo smaž.'],
 ['A: společná otázka uprostřed. B: políčko 1, C: odpověď 1, D: políčko 2, E: odpověď 2 … T: políčko 10, U: odpověď 10.'],
 ['Vyplň všechny desítky úplně: každá otázka i odpověď potřebuje text nebo vložený obrázek.'],
 ['Matematika: piš TeX jako text mezi $…$ nebo \\(…\\), např. $\\frac{3}{4}$, $x^2+2x+1$, $\\sqrt{25}$. Nejde o vzorec Excelu.'],
 ['Obrázky PNG/JPG: Vložení → Obrázky → do buňky nebo nad buňky. Když je obrázek nad buňkami, musí levý horní roh ležet v příslušné buňce. Bez odkazů na web.'],
 ['Volitelné V: Typ (Otevřená, Ano/ne, Řazení, Odhad, …). Pro Ano/ne začni odpověď Ano nebo Ne; pro Řazení musí odpovědi začínat různými čísly 1–10. W: Kategorie (neovlivňuje výběr/importovaná hra hraje všechny řádky).'],
 ['Ulož jako .xlsx, v lobby vyber Importovat Excel, nastav hráče a pořadí. Vše zůstává na tomto zařízení.'],
 ['Obrázky v odpovědích a matematické výrazy se hodnotí ručně. Hra automaticky neupravuje význam matematických ekvivalentů.']
 ];add('xl/worksheets/sheet2.xml',xml('<worksheet xmlns="'+NS+'"><cols><col min="1" max="1" width="114" customWidth="1"/></cols><sheetData>'+guide.map((r,i)=>rowXml(i,r,i===0?30:42)).join('')+'</sheetData></worksheet>'));
 if(drawings.length){add('xl/worksheets/_rels/sheet1.xml.rels',rxml([['rId1',REL+'/drawing','../drawings/drawing1.xml']]));add('xl/drawings/drawing1.xml',xml('<xdr:wsDr xmlns:xdr="'+XDR+'" xmlns:a="'+DRAW+'" xmlns:r="'+REL+'">'+drawings.join('')+'</xdr:wsDr>'));add('xl/drawings/_rels/drawing1.xml.rels',rxml(drels));}
 return zip(parts);
}
function download(blob,name){const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),60000);}
function template(){const items=Array.from({length:10},(_,i)=>({clue:'$'+(i+1)+'+'+(i+2)+'$',answer:String(2*i+3)}));items[0]={clue:'$\\frac{1}{2}+\\frac{1}{2}$',answer:'1'};items[1]={clue:'$\\sqrt{25}$',answer:'5'};const can=document.createElement('canvas');can.width=180;can.height=110;const c=can.getContext('2d');c.fillStyle='#fff';c.fillRect(0,0,180,110);c.strokeStyle='#152e31';c.lineWidth=3;c.beginPath();c.moveTo(28,85);c.lineTo(150,85);c.lineTo(28,12);c.closePath();c.stroke();c.strokeRect(28,73,12,12);c.fillStyle='#152e31';c.font='19px sans-serif';c.fillText('3',6,52);c.fillText('4',84,105);c.fillText('?',95,43);items[2]={clue:'Přepona',answer:'5',clueImage:can.toDataURL('image/png')};return[{question:'Ukázka: vypočítej',category:'Matematika',kind:'Otevřená',items}]}
window.QuizWorkbook={read,write,save,load,download,template};
})();
