import assert from 'node:assert/strict';
import {RACES,raceArt,raceId,raceName,unitArt,baseArt} from './races.mjs';
import {raceFor,uniformColor} from './map-art.mjs';
import {generateMap,resolve,botOrders} from './engine.mjs';
const ids=Object.keys(RACES);assert.equal(ids.length,10);
assert.equal(new Set(ids.map(unitArt)).size,10);assert.equal(new Set(ids.map(baseArt)).size,10);
for(const id of ids.slice(1)){
 assert(raceArt[unitArt(id)].includes('var(--uniform'),id+' tunic');
 assert(raceArt[baseArt(id)].includes('var(--uniform'),id+' building flag');
}
assert.equal(raceId('__proto__'),'human');assert.equal(raceId('unknown'),'human');assert.equal(raceId(null),'human');
assert.equal(raceFor({kind:'free'},'skeleton','elf'),'skeleton');assert.equal(raceFor({kind:'move'},'skeleton','elf'),'elf');assert.equal(raceFor({kind:'attack'},'skeleton','elf'),'elf');assert.equal(raceFor({kind:'free'},undefined,'elf'),'human');
const humans=ids.map((_,i)=>({name:'P'+i,kind:'bot',level:'medium',team:i%2+1,race:'human'}));
const mixed=humans.map((p,i)=>({...p,race:ids[i]}));
const strip=s=>{const c=structuredClone(s);for(const p of c.players)delete p.race;return c};
for(const goal of ['rounds','bases']){
 let a=generateMap(humans,{size:6,map:'ice',goal,rounds:6}),b=generateMap(mixed,{size:6,map:'ice',goal,rounds:6});assert.deepEqual(strip(a),strip(b));assert.deepEqual(b.players.map(p=>p.race),ids);
 for(let i=0;i<6&&!a.finished;i++){
  const orders=Object.fromEntries(a.players.map(p=>[p.id,botOrders(a,p.id,p.level)]));
  const other=Object.fromEntries(b.players.map(p=>[p.id,botOrders(b,p.id,p.level)]));
  assert.deepEqual(orders,other);const ar=resolve(a,orders),br=resolve(b,other);
  assert.deepEqual(ar.reports,br.reports);assert.deepEqual(strip(ar.state),strip(br.state));a=ar.state;b=br.state;
 }
}
console.log('PASS all ten cosmetic races and base sprites; invalid IDs default to humans; units retain origin faction; identical maps, bot orders, reports and resolutions across races in both goals.');
