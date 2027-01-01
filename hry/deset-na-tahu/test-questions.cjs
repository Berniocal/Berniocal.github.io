const fs=require('node:fs'),assert=require('node:assert/strict');const ctx={window:{}};require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/flags.js','utf8'),ctx);const original=JSON.stringify(ctx.window.QUIZ_CARDS);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/flags-extra.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-extra.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/shapes.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-shapes.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-250.js','utf8'),ctx);const cards=ctx.window.QUIZ_CARDS;assert.equal(JSON.stringify(cards.slice(0,100)),original);assert.equal(cards.length,250);assert.equal(new Set(cards.map(c=>c.id)).size,250);assert.equal(cards.flatMap(c=>c.items).length,2500);for(const c of cards){assert.equal(c.items.length,10);assert.equal(new Set(c.items.map(i=>i.clue)).size,10);for(const x of c.items){assert.ok(x.clue&&x.answer);if(c.mode==='select'){assert.equal(typeof x.correct,'boolean');assert.equal(x.correct,x.answer.startsWith('Ano'));}}if(c.mode==='select')assert.ok(c.items.filter(x=>x.correct).length>=2&&c.items.filter(x=>x.correct).length<=8);}console.log('250 cards / 2500 answers; selection and card data OK');

const flagItems=cards.filter(c=>c.category==='Vlajky').flatMap(c=>c.items);assert.equal(flagItems.length,120);assert.equal(new Set(flagItems.map(x=>x.flag)).size,120);for(const x of flagItems){assert.ok(ctx.window.QUIZ_FLAGS[x.flag].startsWith('data:image/png;base64,'));assert.equal(x.source,'https://flagcdn.com/w160/'+x.flag+'.png');assert.ok(!x.correct);assert.ok(x.clue.startsWith('Vlajka '));}console.log('120 unique flag images mapped to country answers');


require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/legacy-v5.js','utf8'),ctx);
const replacements=ctx.window.QUIZ_LEGACY_V5;assert.equal(Object.keys(replacements).length,59);
for(const [i,old] of Object.entries(replacements)){assert.equal(cards[i].id,old.id);assert.equal(cards[i].category,old.category);assert.notEqual(cards[i].question,old.question);assert.ok(old.kind==='Dvojice'||old.kind==='Pořadí'||old.question.includes('stejné čeledi'));}
for(const c of cards){assert.ok(!['Dvojice','Pořadí'].includes(c.kind));assert.ok(!/z dvojice|ze dvojice|stejné čeledi|dříve\?|později\?|pořadí/i.test(c.question));assert.ok(c.items.every(x=>!x.clue.includes('\n· ')));}
console.log('59 replacement cards; no entity-to-entity comparison or ranking in active deck.');
require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/legacy-v6.js','utf8'),ctx);
assert.equal(Object.keys(ctx.window.QUIZ_LEGACY_V6).length,79);
for(const [i,old] of Object.entries(ctx.window.QUIZ_LEGACY_V6)){assert.equal(cards[i].id,old.id);assert.equal(cards[i].category,old.category);assert.ok(old.question.includes('čeledi')||old.items.some(x=>x.clue.includes(' · ')));}
for(const c of cards){assert.ok(!/čeledi|přiřazen|správně přiřazen/i.test(c.question),c.question);if(c.mode==='select')assert.ok(c.items.every(x=>!x.clue.includes(' · ')),c.question);}
console.log('No active paired matching or taxonomic-family cards; 79 replacements verified.');

require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/legacy-v7.js','utf8'),ctx);
assert.equal(Object.keys(ctx.window.QUIZ_LEGACY_V7).length,14);
assert.equal(cards.filter(c=>c.category==='Logika').length,14);
for(const [i,old] of Object.entries(ctx.window.QUIZ_LEGACY_V7)){assert.equal(cards[i].id,old.id);assert.equal(cards[i].category,'Logika');assert.notEqual(cards[i].question,old.question);}
assert.ok(cards.filter(c=>c.category==='Logika').every(c=>!(/procent|sleva|zlomk|úhlopříč|násobek|kolik (korun|minut|hodin)|šance vytáhnout/i.test(c.question))));
const shapes=cards.flatMap(c=>c.items.filter(x=>x.shape).map(x=>[c,x]));assert.equal(shapes.length,40);assert.equal(new Set(shapes.map(([,x])=>x.shape)).size,40);assert.equal(new Set(shapes.map(([,x])=>ctx.window.QUIZ_SHAPES[x.shape])).size,40);
for(const [c,x] of shapes){assert.equal(c.category,'Zeměpis');assert.equal(c.mode,'oral');assert.ok(ctx.window.QUIZ_SHAPES[x.shape].startsWith('data:image/png;base64,'));assert.ok(x.source.includes('naturalearthdata.com'));assert.ok(!x.clue.includes(x.answer));}
console.log('14 rewritten logic cards, 40 distinct geography silhouettes, prior card indexes retained.');

require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/legacy-v8.js','utf8'),ctx);
assert.equal(Object.keys(ctx.window.QUIZ_LEGACY_V8).length,6);
assert.equal(Object.keys(ctx.window.QUIZ_SHAPES).length,40);
const codes=new Set(shapes.map(([,x])=>x.shape));
for(const code of ['USA','CAN','CZE','SVK','POL','DEU','AUT','ITA','GRC','FRA','ESP','GBR'])assert.ok(codes.has(code));
for(const code of ['PRY','KHM','GHA','LAO','BOL'])assert.ok(!codes.has(code));
for(const [i,c] of Object.entries(ctx.window.QUIZ_LEGACY_V8)){assert.equal(cards[i].id,c.id);for(const x of c.items)assert.ok((ctx.window.QUIZ_SHAPES[x.shape]||ctx.window.QUIZ_LEGACY_SHAPES[x.shape]).startsWith('data:image/png;base64,'));}
assert.equal(cards[204].question,'Které státy přímo sousedí s Německem?');assert.equal(cards[205].question,'Které státy nemají moře?');
console.log('Curated 40 shapes, two general geography cards, six legacy cards and corresponding pictures.');

const extra=cards.slice(206);assert.equal(extra.length,44);assert.equal(extra.flatMap(c=>c.items).length,440);assert.ok(extra.every(c=>c.items.every(x=>typeof x.source==='string'&&x.source.startsWith('https://'))));
assert.ok(extra.every(c=>!(/dvojic|pořadí|procent|zlomk|počít/i.test(c.question))));
const counts=Object.fromEntries([...new Set(extra.map(c=>c.category))].map(k=>[k,extra.filter(c=>c.category===k).length]));
assert.deepEqual(counts,{'Česko':10,'Jídlo':8,'Osobnosti':8,'Kultura':8,'Vesmír':4,'Svět kolem nás':4,'Historie':2});
console.log('44 new rounds with 440 sourced entries, categories balanced. Total 250.');

// Release 12: every shared condition is a spoken yes/no question. No true-only
// selection remains. The raw facts (including explanations and sources) stay byte-identical.
const raw=JSON.parse(JSON.stringify(cards));
require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-yesno.js','utf8'),ctx);
const active=ctx.window.QUIZ_CARDS;
assert.equal(active.length,250);
assert.equal(active.filter(c=>c.mode==='yesno').length,104);
assert.equal(active.filter(c=>c.mode==='select').length,0);
for(let i=0;i<active.length;i++){
 const c=active[i],old=raw[i];
 if(old.mode==='select'){
   assert.equal(c.kind,'Ano/ne');
   assert.equal(c.mode,'yesno');
   assert.match(c.question,/\?$/);
   assert.ok(!/^(Kter|Kdo|Komu|Kde|Města|Prezidenti|Naděje)/i.test(c.question),c.question);
   assert.equal(JSON.stringify(c.items),JSON.stringify(old.items));
   assert.equal(c.id,old.id);assert.equal(c.category,old.category);
   for(const x of c.items)assert.equal(x.correct,x.answer.startsWith('Ano'));
   assert.ok(c.items.some(x=>x.correct)&&c.items.some(x=>!x.correct));
 }else assert.equal(JSON.stringify(c),JSON.stringify(old));
}
assert.equal(active[21].question,'Mají tyto hory více než 6 000 m n. m.?');
console.log('104 yes/no questions, 1,040 independently judged truth values; all original facts, sources and IDs unchanged.');

// Release 13: exactly two open actor cards change; every item names a role and film.
// Keep the original questions only for already scored snapshots.
const v12=JSON.parse(JSON.stringify(active));
require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-actors.js','utf8'),ctx);
const v13=ctx.window.QUIZ_CARDS, oldFilm=ctx.window.QUIZ_LEGACY_V12;
assert.equal(Object.keys(oldFilm).length,2);
assert.equal(v13.length,250);assert.equal(v13.filter(c=>c.mode==='yesno').length,104);
assert.equal(v13.flatMap(c=>c.items).length,2500);
assert.equal(JSON.stringify(v13.map(c=>c.id)),JSON.stringify(v12.map(c=>c.id)));
for(let i=0;i<v13.length;i++){
 const c=v13[i];if(oldFilm[i]){
  assert.equal(JSON.stringify(oldFilm[i]),JSON.stringify(v12[i]));
  assert.equal(c.question,'Kdo hrál tuto filmovou postavu?');assert.equal(c.mode,'oral');
  assert.equal(c.items.length,10);assert.equal(new Set(c.items.map(x=>x.answer)).size,10);
  for(const x of c.items){assert.equal(x.clue,x.role+'\n'+x.film);assert.ok(x.role&&x.film&&x.source.startsWith('https://'));assert.ok(!/^Např\./i.test(x.answer));}
 }else assert.equal(JSON.stringify(c),JSON.stringify(v12[i]));
}
assert(!v13.some(c=>/Jmenuj jednoho herce/i.test(c.question)));
assert.equal(v13[139].items[0].answer,'Tom Hanks');assert.equal(v13[140].items[2].answer,'Kate Winslet');
console.log('20 verified film roles, 2 changed cards, 248 unchanged, stable IDs and legacy snapshots.');

// Release 14: eliminate mechanical orientation/letter/pattern drills.
const pre14=JSON.parse(JSON.stringify(v13));
require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-social.js','utf8'),ctx);
const v14=ctx.window.QUIZ_CARDS, oldLogic=ctx.window.QUIZ_LEGACY_V13;
assert.deepEqual(Object.keys(oldLogic).map(Number),[85,192,193,194,195,196,197,198,199]);
assert.equal(v14.length,250);assert.equal(v14.flatMap(c=>c.items).length,2500);
assert.equal(v14.filter(c=>c.category==='Logika').length,5);
assert.equal(JSON.stringify(v14.map(c=>c.id)),JSON.stringify(pre14.map(c=>c.id)));
for(let i=0;i<v14.length;i++){
 const c=v14[i];
 if(oldLogic[i]){
  assert.equal(JSON.stringify(oldLogic[i]),JSON.stringify(pre14[i]));
  assert.notEqual(c.category,'Logika');assert.equal(c.mode,'oral');
  assert.equal(c.items.length,10);assert.ok(c.items.every(x=>x.clue&&x.answer&&x.source.startsWith('https://')));
 }else assert.equal(JSON.stringify(c),JSON.stringify(pre14[i]));
}
assert(!v14.some(c=>/Kam se díváš|Kde skončíš vůči startu|Čtou se tato slova stejně i odzadu/i.test(c.question)));
console.log('90 new sourced items, 9 mechanical rounds removed, 241 unchanged; '+v14.filter(c=>c.mode==='yesno').length+' yes/no cards.');

// Release 15: 50 appended cards and independently scored replacements; older cards preserved.
const pre15=JSON.parse(JSON.stringify(v14));
require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-variety.js','utf8'),ctx);
const v15=ctx.window.QUIZ_CARDS, old15=ctx.window.QUIZ_LEGACY_V14;
assert.equal(v15.length,300);
assert.equal(v15.flatMap(c=>c.items).length,3000);
assert.equal(Object.keys(old15).length,67);
assert.equal(new Set(v15.map(c=>c.id)).size,300);
assert.deepEqual(JSON.stringify(v15.slice(0,250).map(c=>c.id)),JSON.stringify(pre15.map(c=>c.id)));
for(let i=0;i<250;i++){
 if(old15[i]){assert.equal(JSON.stringify(old15[i]),JSON.stringify(pre15[i]));assert.equal(v15[i].category,pre15[i].category);}
 else assert.equal(JSON.stringify(v15[i]),JSON.stringify(pre15[i]));
}
for(const c of v15){assert.equal(c.items.length,10,c.id);assert.equal(new Set(c.items.map(i=>i.clue.toLocaleLowerCase('cs'))).size,10,c.id);assert.ok(['oral','yesno'].includes(c.mode),c.id);if(c.mode==='yesno'){assert.equal(c.kind,'Ano/ne');const n=c.items.filter(x=>x.correct).length;assert.ok(n>=2&&n<=8,c.id);for(const x of c.items)assert.equal(x.correct,x.answer.startsWith('Ano'));}assert.ok(!/ze? dvojice|čeledi|správně přiřazen|kam se díváš|procent|kolik (korun|minut)\b/i.test(c.question),c.question);}
for(const c of [...Object.keys(old15).map(i=>v15[i]),...v15.slice(250)])assert.ok(c.items.every(x=>typeof x.source==='string'&&x.source.startsWith('https://')),c.id);
assert.equal(v15.filter(c=>c.category==='Historie').length,25);
assert.equal(v15.filter(c=>c.category==='Věda').length,25);
assert.equal(v15.filter(c=>c.category==='Věda'&&c.question.includes('Nobel')).length,0);
assert.ok(v15.filter(c=>c.category==='Historie').every(c=>!c.question.includes('firmy')&&!c.question.includes('narodila')));
console.log('Release 15: 300 cards, 3,000 items, 67 replacements, 50 additions, stable IDs, no comparison pairs, source links and correct yes/no structure.');
const pre16=JSON.parse(JSON.stringify(v15));
require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-challenge.js','utf8'),ctx);
const v16=ctx.window.QUIZ_CARDS, old16=ctx.window.QUIZ_LEGACY_V15;
assert.equal(v16.length,300);
assert.equal(v16.flatMap(c=>c.items).length,3000);
assert.deepEqual(JSON.stringify(v16.map(c=>c.id)),JSON.stringify(pre16.map(c=>c.id)));
for(let i=0;i<300;i++){if(old16[i]){assert.equal(JSON.stringify(old16[i]),JSON.stringify(pre16[i]));assert.equal(v16[i].category,pre16[i].category);}else assert.equal(JSON.stringify(v16[i]),JSON.stringify(pre16[i]));}
const ranked=v16.filter(c=>c.kind==='Řazení');assert.equal(ranked.length,10);
for(const c of ranked){assert.equal(c.mode,'oral');assert.deepEqual(Array.from(c.items,x=>x.rank).sort((a,b)=>a-b),[1,2,3,4,5,6,7,8,9,10]);let sorted=Array.from(c.items).sort((a,b)=>a.rankValue-b.rankValue);for(let n=0;n<10;n++){assert.equal(sorted[n].rank,n+1);assert.ok(sorted[n].answer.startsWith((n+1)+'.'));assert.ok(!sorted[n].correct);}}
assert.equal(v16[249].items.find(x=>x.clue==='Tomáš Garrigue Masaryk').rank,1);assert.equal(v16[249].items.find(x=>x.clue==='Petr Pavel').rank,10);
for(let i of [55,149,191,250])assert.ok(v16[i].items.every(x=>x.answer.length<45));
console.log('PASS V16 rank & short answers, 300 cards');

const pre21=JSON.parse(JSON.stringify(v16));require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-clean.js','utf8'),ctx);
const v21=ctx.window.QUIZ_CARDS, old21=ctx.window.QUIZ_LEGACY_V20;
assert.equal(v21.length,300);assert.equal(v21.flatMap(c=>c.items).length,3000);assert.equal(new Set(v21.map(c=>c.id)).size,300);
let n=0;for(let i=0;i<300;i++){assert.equal(v21[i].id,pre21[i].id);assert.equal(v21[i].category,pre21[i].category);assert.equal(v21[i].kind,pre21[i].kind);assert.equal(new Set(v21[i].items.map(x=>x.clue.toLocaleLowerCase('cs'))).size,10);if(old21[i])assert.equal(JSON.stringify(old21[i]),JSON.stringify(pre21[i]));else assert.equal(JSON.stringify(v21[i]),JSON.stringify(pre21[i]));for(let j=0;j<10;j++){const x=v21[i].items[j];if(JSON.stringify(x)!==JSON.stringify(pre21[i].items[j])){n++;assert.ok(x.source.startsWith('https://'));assert.ok(x.clue&&x.answer);}}}
assert.ok(!/kapit[aá]l/i.test(v21[262].items[7].clue));assert.equal(v21[262].items[7].answer,'kapitalismus');
assert.equal(v21[233].items[8].clue,'Richie Sambora');assert.equal(v21[212].items[1].clue,'Domažlice');assert.equal(v21[0].items[4].answer,'Vídeň');
console.log('PASS V21',Object.keys(old21).length,'cards,',n,'updated items; stable IDs and old snapshots');

const pre22=JSON.parse(JSON.stringify(v21));require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-clarity.js','utf8'),ctx);
const v22=ctx.window.QUIZ_CARDS;assert.equal(v22.length,300);assert.equal(v22.flatMap(c=>c.items).length,3000);
assert.deepEqual(Object.keys(ctx.window.QUIZ_LEGACY_V21).sort(),['173','60']);
let changes22=0;for(let i=0;i<300;i++){assert.equal(v22[i].id,pre22[i].id);assert.equal(v22[i].question,pre22[i].question);for(let j=0;j<10;j++)if(JSON.stringify(v22[i].items[j])!==JSON.stringify(pre22[i].items[j]))changes22++;}
assert.equal(changes22,2);assert.equal(v22[60].items[7].answer,'1889');assert.ok(!v22[60].items[7].clue.includes('1889'));assert.equal(v22[173].items[2].answer,'Pluto');
console.log('PASS V22 targeted clue corrections and old snapshots');

const pre23=JSON.parse(JSON.stringify(v22));require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-grouped.js','utf8'),ctx);
const v23=ctx.window.QUIZ_CARDS;assert.equal(v23.length,300);assert.equal(v23.flatMap(c=>c.items).length,3000);
assert.equal(Object.keys(ctx.window.QUIZ_LEGACY_V22).length,50);
for(let i=0;i<300;i++){const a=pre23[i],b=v23[i];assert.equal(a.id,b.id);assert.equal(a.category,b.category);assert.equal(a.kind,b.kind);assert.equal(b.items.length,10);assert.equal(new Set(b.items.map(x=>x.clue.toLocaleLowerCase('cs'))).size,10);if(ctx.window.QUIZ_LEGACY_V22[i])assert.equal(JSON.stringify(a),JSON.stringify(ctx.window.QUIZ_LEGACY_V22[i]));else assert.equal(JSON.stringify(a),JSON.stringify(b));if(a.kind==='Ano/ne'||a.kind==='Řazení'||a.kind==='Obrázek')assert.equal(JSON.stringify(a),JSON.stringify(b));}
assert.ok(v23[59].items.every(x=>['Sámo','Mojmír I.','Rastislav','Bořivoj I.','Přemysl Oráč','Karel Veliký','Marie Terezie','Josef II.','Jindřich VIII.','Ludvík XVI.'].includes(x.answer)));
assert.ok(v23[125].items.every(x=>['Labe','Odra','Morava','Vltava','Mississippi','Svratka'].includes(x.answer)));
console.log('PASS V23 50 coherent rounds, 300 cards, 3000 items, stable IDs and exact old snapshots');

const pre24=JSON.parse(JSON.stringify(v23));require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-literature.js','utf8'),ctx);
const v24=ctx.window.QUIZ_CARDS;assert.equal(v24.length,300);assert.equal(v24.flatMap(c=>c.items).length,3000);
assert.deepEqual(Object.keys(ctx.window.QUIZ_LEGACY_V23),['39','270','271']);
for(let i=0;i<300;i++){const a=pre24[i],b=v24[i];assert.equal(a.id,b.id);assert.equal(a.category,b.category);assert.equal(a.kind,b.kind);if(ctx.window.QUIZ_LEGACY_V23[i])assert.equal(JSON.stringify(a),JSON.stringify(ctx.window.QUIZ_LEGACY_V23[i]));else assert.equal(JSON.stringify(a),JSON.stringify(b));}
for(const i of [39,270,271])assert.ok(v24[i].items.every(x=>x.clue.length<35&&!x.clue.includes(',')&&!x.clue.includes('robot')));
assert.equal(v24[271].items.find(x=>x.answer==='R.U.R.').clue,'Helena Gloryová');
assert.ok(v24[270].items.some(x=>x.answer==='Zlatovláska')&&!v24[271].items.some(x=>x.answer==='Zlatovláska'));
console.log('PASS V24 three literary groups, character names only, 300 cards');
