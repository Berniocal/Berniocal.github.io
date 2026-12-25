import assert from 'node:assert/strict';
import {troopGroups} from './map-art.mjs';
let cells=[{id:'a',owner:0,troops:8},{id:'b',owner:0,troops:2},{id:'c',owner:1,troops:4},{id:'d',owner:-1,troops:0}];
const draft=[{from:'a',to:'b',n:3},{from:'a',to:'c',n:2},{from:'a',to:'d',n:1},{from:'b',to:'c',n:2}];
const kinds=Object.fromEntries(cells.map(c=>[c.id,troopGroups(c,draft,0)]));
assert.deepEqual(kinds.a,[{kind:'free',n:2}]);assert.deepEqual(kinds.b,[{kind:'move',n:3}]);assert.deepEqual(kinds.c,[{kind:'free',n:4},{kind:'attack',n:4}]);assert.deepEqual(kinds.d,[{kind:'attack',n:1}]);
assert.equal(kinds.a[0].n+kinds.b[0].n+kinds.c[1].n+kinds.d[0].n,10);
assert.deepEqual(troopGroups(cells[1],[{from:'a',to:'b',n:3}],0),[{kind:'free',n:2},{kind:'move',n:3}]);
assert.deepEqual(troopGroups(cells[0],[],0),[{kind:'free',n:8}]);
assert.deepEqual(troopGroups(cells[2],[],0),[{kind:'free',n:4}]);
assert.deepEqual(troopGroups(cells[3],[],0),[]);
console.log('PASS private free/move/attack display groups, conservation, defending troops, empty target, reroute/clear restores counts.');
const {uniformColor}=await import('./map-art.mjs');
assert.equal(uniformColor({kind:'free'},'#f00','#00f'),'#f00');
assert.equal(uniformColor({kind:'attack'},'#f00','#00f'),'#00f');
assert.equal(uniformColor({kind:'move'},'#f00','#00f'),'#00f');
const {generateMap,factionColors,biomeFor,MAPS,neighbors}=await import('./engine.mjs');
const participants=[{name:'a',team:1},{name:'b',team:2},{name:'c',team:1},{name:'d',team:0}];
const colors=factionColors(participants);
assert.equal(colors[0],colors[2]);assert.equal(new Set(colors).size,3);
assert.equal(new Set(factionColors(participants,false)).size,4);
for(const map of Object.keys(MAPS)){
 const s=generateMap(participants,{map,size:5});
 assert.deepEqual(s.players.map(p=>p.color),colors);
 const connected=Object.values(s.cells).filter(c=>c.type!=='mountain');
 const visited=new Set([connected[0].id]),q=[connected[0].id];
 for(let i=0;i<q.length;i++)for(const n of neighbors(s,q[i]))if(!visited.has(n)){visited.add(n);q.push(n)}
 assert.equal(visited.size,connected.length,map+' connectivity');
}
assert.equal(biomeFor('desert'),'sand');assert.equal(biomeFor('ice'),'snow');assert.equal(biomeFor('forest'),'forest');
console.log('PASS team colors, defender/attacker uniforms, all maps connected, distinct terrain biomes.');
