require('../src/permutation-sign-core.js');
const assert=require('node:assert/strict');
require('../src/browser-core.js');require('../src/parity-large-core.js');
const {largeParity}=globalThis.StormDokuApp, core=globalThis.StormDoku;
assert.equal(largeParity.sign([1,2,3,4]),1);
assert.equal(largeParity.sign([2,1,3,4]),-1);
assert.equal(largeParity.sign([2,3,1,4]),1);
const sol=Array.from({length:81},(_,i)=>(Math.floor(i/9)*3+Math.floor(i/27)+i%9)%9+1);
let seed=721;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let found=null;
for(let attempt=0;attempt<150&&!found;attempt++){
 const grid=sol.map(()=>[1,2,3,4,5,6,7,8,9]);
 const ds=[1,2,3,4], groups=[];
 for(const box of [0,1]){
  let seats=ds.map(d=>Array.from({length:9},(_,i)=>(Math.floor(box/3)*3+Math.floor(i/3))*9+box%3*3+i%3)
   .find(c=>sol[c]===d));
  groups.push(seats);
  for(const c of seats)grid[c]=ds.filter(d=>d===sol[c]||rand()<0.40);
 }
 const result=largeParity.find(grid,core,{minSize:4,maxSize:4,maxNodesPerSize:20000,maxResults:10});
 if(result.records.length)found={grid,result};
}
assert.ok(found,'positive size-four parity fixture');
for(const r of found.result.records)for(const e of r.eliminations)assert.notEqual(sol[e.cell],e.digit);
assert.ok(found.result.records.every(r=>r.size===4&&r.relativeSign));
const trans=Array.from({length:81},(_,i)=>found.grid[(i%9)*9+Math.floor(i/9)]);
assert.ok(largeParity.find(trans,core,{minSize:4,maxSize:4,maxNodesPerSize:20000}).records.length);
console.log('Size 4 parity:',found.result.records.length,'records; signs',found.result.records[0].signCounts);
