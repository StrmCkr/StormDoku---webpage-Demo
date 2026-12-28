require('../src/permutation-sign-core.js');
const assert=require('node:assert/strict');
require('../src/browser-core');require('../src/parity-large-core');
const c=StormDoku, f=StormDokuApp.largeParity.find;
const sol=Array.from({length:81},(_,i)=>(Math.floor(i/9)*3+Math.floor(i/27)+i%9)%9+1);
let seed=712;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let hit;
for(let attempt=0;attempt<100&&!hit;attempt++){
 const g=sol.map(()=>[1,2,3,4,5,6,7,8,9]), ds=[1,2,3,4], boxes=[0,1,4,7];
 for(const box of boxes){
  const all=Array.from({length:9},(_,i)=>(Math.floor(box/3)*3+Math.floor(i/3))*9+box%3*3+i%3);
  const seats=ds.map(d=>all.find(x=>sol[x]===d));
  for(const x of all)g[x]=seats.includes(x)?ds.filter(d=>d===sol[x]||rand()<.35):g[x].filter(d=>!ds.includes(d));
 }
 const r=f(g,c,{minSize:4,maxSize:4,maxNetworkBoxes:4,maxNodesPerSize:200000,maxResults:50});
 hit=r.records.find(x=>x.networkBoxes?.length===4);
 if(hit)for(const e of hit.eliminations)assert.notEqual(sol[e.cell],e.digit);
}
assert(hit,'Expected a connected four-box parity deduction');
assert.equal(new Set(hit.networkBoxes).size,4);
console.log('Four-box network:',hit.networkBoxes,'eliminations',hit.eliminations.length);
