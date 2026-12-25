const E=require('./engine.js'),assert=require('node:assert/strict');
let s=E.newGame(['Anna','Honza'],20,[1,2,3]);s=E.answer(s,0,true);assert.equal(s.players[0].pending,1);assert.equal(s.active,1);s=E.answer(s,1,true);assert.equal(s.players[1].pending,1);assert.equal(s.active,0);s=E.answer(s,2,false);assert.equal(s.players[0].pending,0);assert.equal(s.players[0].out,true);assert.equal(s.active,1);s=E.pass(s);assert.equal(s.phase,'round');assert.equal(s.players[0].bank,0);assert.equal(s.players[1].bank,1);let copy=JSON.stringify(s);assert.equal(JSON.stringify(E.answer(s,3,true)),copy);s=E.next(s);assert.equal(s.active,1);assert.equal(s.results.filter(Boolean).length,0);assert.equal(s.players.every(p=>!p.out),true);assert.equal(s.round,2);s=E.answer(s,0,true);assert.equal(s.active,0);assert.equal(E.answer(s,0,true).active,0);
let p=E.newGame(['Solo'],10,[0,1]);for(let i=0;i<10;i++)p=E.answer(p,i,i%2===0);assert.equal(p.players[0].bank,5);assert.equal(p.phase,'round');p=E.next(p);for(let i=0;i<10;i++)p=E.answer(p,i,true);assert.equal(p.players[0].bank,15);assert.equal(p.phase,'won');assert.deepEqual(p.winner,[0]);
let t=E.newGame(['A','B'],5,[1,2]);for(let i=0;i<10;i++)t=E.answer(t,i,true);assert.equal(t.phase,'round');assert.equal(t.players[0].bank,5);assert.equal(t.players[1].bank,5);t=E.next(t);t=E.answer(t,0,true);t=E.pass(t);t=E.pass(t);assert.equal(t.phase,'won');assert.deepEqual(t.winner,[1]);
let deck=E.shuffle(Array.from({length:100},(_,i)=>i));assert.equal(new Set(deck).size,100);for(let n=1;n<=12;n++){let a=E.newGame(Array.from({length:n},(_,i)=>'P'+i),100,[0,1]);for(let i=0;i<n;i++)a=E.pass(a);assert.equal(a.phase,'round');assert.equal(a.players.every(p=>p.bank===0),true);}
console.log('Engine: correct, wrong, risk, pass, round, rotation, tie, win, solo, deck, all players 1–12 OK.');

const cards=Array.from({length:200},(_,i)=>({category:i%2?'A':'B'})),initial=E.newGame(['A','B'],20,Array.from({length:100},(_,i)=>i));initial.index=3;initial.players[0].pending=2;initial.results[0]={result:'right',player:0};let hist=[JSON.parse(JSON.stringify(initial))];assert.ok(E.expandDeck(initial,hist,cards,()=>.5));assert.equal(initial.order.length,200);assert.deepEqual(initial.order.slice(0,4),[0,1,2,3]);assert.equal(initial.players[0].pending,2);assert.equal(initial.results[0].result,'right');assert.deepEqual(hist[0].order,initial.order);assert.equal(E.expandDeck(initial,hist,cards),false);
const cat=E.newGame(['A'],10,[1,3,5],'A');assert.ok(E.expandDeck(cat,[],cards,()=>.5));assert.equal(cat.order.length,53);assert.ok(cat.order.every(i=>i%2===1));cat.phase='won';assert.equal(E.expandDeck(cat,[],cards),false);console.log('Release 5: expanded deck retains previous rounds, active card, points, undo and category.');
const ranked=E.rank([{name:'A',bank:3,pending:8},{name:'B',bank:11,pending:0},{name:'C',bank:11,pending:1},{name:'D',bank:0,pending:0}]);assert.deepEqual(ranked.map(p=>[p.name,p.rank,p.bank]),[['B',1,11],['C',1,11],['A',3,3],['D',4,0]]);
assert.equal(E.inCategory('all','Sport'),true);assert.equal(E.inCategory('Sport','Příroda'),false);assert.equal(E.inCategory(['Sport','Příroda'],'Příroda'),true);assert.equal(E.inCategory([],'Sport'),false);
const multi=E.newGame(['A','B'],20,[1,3],['A']);assert.ok(E.expandDeck(multi,[],cards,()=>.5));assert.ok(multi.order.every(i=>i%2===1));
const m2=E.newGame(['A','B'],20,[1,3],['A','B']);assert.ok(E.expandDeck(m2,[],cards,()=>.5));assert.ok(m2.order.includes(102));console.log('Release 7: category multi-select filter, legacy category filter, ties and ranked bank scores OK.');

// A complete cycle of short independent games must draw each stable ID once.
// Only the displayed round is counted, not the pre-shuffled future deck.
const repeatCards=Array.from({length:250},(_,i)=>({id:'stable-'+i,category:i%2?'A':'B'}));
const stat=E.normalizeSeen(null);const firstCycle=new Set();let last=null;
let seed=1789;const rng=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/2**32;};
for(let i=0;i<repeatCards.length;i++){const order=E.seenOrder(repeatCards,'all',stat,rng);const id=repeatCards[order[0]].id;assert.equal(firstCycle.has(id),false);assert.equal(order.length,250);firstCycle.add(id);E.recordSeen(stat,id);assert.equal(Object.values(stat.counts).reduce((a,b)=>a+b,0),i+1);last=id;}
assert.equal(firstCycle.size,250);const secondCycle=new Set();
for(let i=0;i<repeatCards.length;i++){const order=E.seenOrder(repeatCards,'all',stat,rng);const id=repeatCards[order[0]].id;assert.notEqual(id,last);assert.equal(secondCycle.has(id),false);secondCycle.add(id);E.recordSeen(stat,id);last=id;}
assert.equal(secondCycle.size,250);assert.equal(Object.values(stat.counts).every(n=>n===2),true);
// A category can cycle independently, but previously shown cards from that
// category never get ahead of still-unseen cards after switching to all.
const small=repeatCards.slice(0,8),s2=E.normalizeSeen(null),idsA=new Set();
for(let i=0;i<4;i++){const ix=E.seenOrder(small,['A'],s2,rng)[0];assert.equal(small[ix].category,'A');idsA.add(ix);E.recordSeen(s2,small[ix].id);}
assert.equal(idsA.size,4);for(let i=0;i<2;i++){const ix=E.seenOrder(small,'A',s2,rng)[0];assert.equal(small[ix].category,'A');E.recordSeen(s2,small[ix].id);}
const allThen=E.seenOrder(small,'all',s2,rng);assert.ok(allThen.slice(0,4).every(i=>small[i].category==='B'));assert.ok(allThen.slice(4).every(i=>small[i].category==='A'));
// Read invalid or old ledgers safely; count by stable ID independent of index.
const roundtrip=E.normalizeSeen(JSON.parse(JSON.stringify(s2)));assert.deepEqual(roundtrip,s2);
assert.deepEqual(Object.keys(E.normalizeSeen({counts:{bad:-1,also:1.5,ok:2}}).counts),['ok']);
const swapped=[...small].reverse();assert.ok(E.seenOrder(swapped,['A','B'],s2,rng).slice(0,4).every(i=>swapped[i].category==='B'));
// New card release appended to the future deck; no changing earlier or
// undone-but-already-seen rounds, nor score/pending/history.
const releaseCards=Array.from({length:250},(_,i)=>({id:'release-'+i,category:'test'}));
const saved=E.newGame(['A','B'],20,[1,2,3,4,5],'test');saved.index=1;saved.players[0].bank=6;saved.players[1].pending=2;
const releaseSeen=E.normalizeSeen({counts:{'release-4':3,'release-5':1}}),savedHistory=[JSON.parse(JSON.stringify(saved))];
assert.ok(E.refreshSeenDeck(saved,savedHistory,releaseCards,releaseSeen,2,true,rng));
assert.deepEqual(saved.order.slice(0,3),[1,2,3]);assert.equal(saved.order[saved.order.length-1],4);assert.equal(saved.order[saved.order.length-2],5);
assert.ok(saved.order.includes(249));assert.equal(saved.players[0].bank,6);assert.equal(saved.players[1].pending,2);assert.deepEqual(savedHistory[0].order,saved.order);
assert.equal(E.refreshSeenDeck(saved,savedHistory,releaseCards,releaseSeen,2,false,rng),false);
console.log('Exposure memory: 2 × 250 unique short-game draws, category switches, stable IDs, added cards and undo prefix OK.');
const moved=E.newGame(['A','B'],20,[1,3,5],['A']);moved.index=1;
const beforeMove=JSON.parse(JSON.stringify(moved)),moveHistory=[beforeMove];
const movedCards=Array.from({length:8},(_,i)=>({id:'m'+i,category:[0,1,7].includes(i)?'A':'B'}));
E.reconcileCategories(moved,moveHistory,movedCards,E.normalizeSeen(null),1,()=>.5);
assert.deepEqual(moved.order.slice(0,2),[1,3]);assert.deepEqual(moved.order.slice(2).sort(),[0,7]);assert.deepEqual(moveHistory[0].order,moved.order);
console.log('Topic migration preserves played prefix and undo; unseen tail contains only current eligible cards.');
