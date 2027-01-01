const assert=require('node:assert/strict'), V=require('./voice.js'), fs=require('node:fs'),vm=require('node:vm');
const env={window:{}};vm.createContext(env);
for(const f of ['flags.js','cards.js','flags-extra.js','cards-extra.js','legacy-v5.js','legacy-v6.js','shapes.js','cards-shapes.js','legacy-v7.js','legacy-v8.js','cards-250.js','cards-yesno.js','cards-actors.js','cards-social.js','cards-variety.js','cards-challenge.js','cards-clean.js','cards-clarity.js','cards-grouped.js','cards-literature.js'])vm.runInContext(fs.readFileSync(f,'utf8'),env);
const cards=env.window.QUIZ_CARDS;let n=0;
for(const c of cards)for(const item of c.items){
 const spoken=c.kind==='Řazení'?String(item.rank):c.kind==='Ano/ne'?item.answer.split(/\s*[–—-]\s*/)[0]:item.answer;
 assert.equal(V.grade(c,item,spoken).status,'right',JSON.stringify({kind:c.kind,q:c.question,a:item.answer,spoken}));n++;
}
const test=(kind,answer,spoken,expected,extra={})=>{const item={answer,...extra};const card={kind,question:kind==='Odhad'?'Rok (±5 let)':kind==='Řazení'?'Seřaď':kind==='Otevřená'?'Kdo napsal toto dílo?':'Rok?',items:[item]};assert.equal(V.grade(card,item,spoken).status,expected,JSON.stringify({kind,answer,spoken}));n++};
test('Ano/ne','Ano – Česko','JO','right');
test('Ano/ne','Ne – Norsko','ano','wrong');
test('Ano/ne','Ano – Česko','ano ne','uncertain');
test('Řazení','7. · 1938','sedm','right',{rank:7});
test('Řazení','7. · 1938','sedmé místo','right',{rank:7});
test('Řazení','7. · 1938','osmé','wrong',{rank:7});
test('Řazení','7. · 1938','1989','uncertain',{rank:7});
test('Rok','1989','tisíc devět set osmdesát devět','right');
test('Rok','1989','devatenáct osmdesát devět','right');
test('Rok','1989','v roce 1 989','right');
test('Odhad','1989','1994','right');
test('Odhad','1989','1995','wrong');
test('Otevřená','11','jedenáct','right');
test('Otevřená','Česko','Česká republika','right');
test('Otevřená','Tomáš Garrigue Masaryk','Masaryk','right');
test('Otevřená','J. R. R. Tolkien','Tolkien','right');
test('Otevřená','The Rolling Stones','Rolling Stones','right');
test('Otevřená','AC/DC','AC','wrong');
test('Otevřená','Berlín','Berlin','right');
test('Otevřená','Berlín','Berlím','uncertain');
test('Otevřená','Berlín','Praha','wrong');
test('Otevřená','8. května','osmého května','right');
test('Otevřená','28. října','dvacátého osmého října','right');
test('Otevřená','28. října','dvacátého devátého října','wrong');
test('Otevřená','15','1.5','uncertain');
test('Otevřená','Karel Čapek','','empty');
for(const [id,slot,good,bad] of [
 ['v2-014',3,['Iberský poloostrov','Pyrenejský poloostrov'],['Balkánský poloostrov','Iberský']],
 ['v2-082',5,['virtuální obraz','zdánlivý obraz'],['skutečný obraz','virtuální']],
 ['v15-281',3,['sedimentární horniny','usazené horniny'],['vyvřelé horniny','sedimentární']],
 ['v15-281',4,['metamorfované horniny','přeměněné horniny'],['usazené horniny','metamorfované']],
 ['v5-141',7,['Bolek Polívka','Boleslav Polívka','Polívka'],['Bolek','Jiří Polívka']],
 ['v5-174',2,['Pluto'],['Kuiperův pás','a Kuiperův pás','Arrokoth']]
]){
 const c=cards.find(c=>c.id===id),item=c.items[slot];
 for(const x of good){assert.equal(V.grade(c,item,x).status,'right',id+' '+x);n++;}
 for(const x of bad){assert.notEqual(V.grade(c,item,x).status,'right',id+' '+x);n++;}
}
const oldNH=env.window.QUIZ_LEGACY_V21[173];assert.equal(V.grade(oldNH,oldNH.items[2],'Pluto').status,'right');assert.notEqual(V.grade(oldNH,oldNH.items[2],'a Kuiperův pás').status,'right');n+=2;
for(const [i,j,answers] of [[270,2,['O dvanácti měsíčkách','Dvanáct měsíčků']],[271,1,['Švejk','Osudy dobrého vojáka Švejka za světové války']],[270,4,['Pinocchio','Pinocchiova dobrodružství']],[270,6,['Petr Pan','Peter Pan']],[271,3,['Zlatý kolovrat','Kytice']],[271,7,['RUR','R. U. R.']]]){const c=cards[i],it=c.items[j];for(const x of answers){assert.equal(V.grade(c,it,x).status,'right',x);n++;}}
console.log(n+' hlasových testů prošlo');
