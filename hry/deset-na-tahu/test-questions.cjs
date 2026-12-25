const fs=require('node:fs'),assert=require('node:assert/strict');const ctx={window:{}};require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/flags.js','utf8'),ctx);const original=JSON.stringify(ctx.window.QUIZ_CARDS);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/flags-extra.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-extra.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/shapes.js','utf8'),ctx);require('node:vm').runInNewContext(fs.readFileSync(__dirname+'/cards-shapes.js','utf8'),ctx);const cards=ctx.window.QUIZ_CARDS;assert.equal(JSON.stringify(cards.slice(0,100)),original);assert.equal(cards.length,206);assert.equal(new Set(cards.map(c=>c.id)).size,206);assert.equal(cards.flatMap(c=>c.items).length,2060);for(const c of cards){assert.equal(c.items.length,10);assert.equal(new Set(c.items.map(i=>i.clue)).size,10);for(const x of c.items){assert.ok(x.clue&&x.answer);if(c.mode==='select'){assert.equal(typeof x.correct,'boolean');assert.equal(x.correct,x.answer.startsWith('Ano'));}}if(c.mode==='select')assert.ok(c.items.filter(x=>x.correct).length>=2&&c.items.filter(x=>x.correct).length<=8);}console.log('206 cards / 2060 answers; selection and card data OK');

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
