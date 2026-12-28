require('../src/permutation-sign-core.js');
const assert=require('node:assert/strict');
require('../src/browser-core');require('../src/parity-large-core');require('../src/permutation-parity-core');
const c=StormDoku, sol=Array.from({length:81},(_,i)=>(Math.floor(i/9)*3+Math.floor(i/27)+i%9)%9+1);
let seed=721;function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let cleanup=0, triple=0, grouped=0;
for(let n=0;n<30 && (!cleanup||!triple||!grouped);n++){
 const g=sol.map(()=>[1,2,3,4,5,6,7,8,9]), ds=[1,2,3,4];
 for(const box of [0,1,2]){
  const cells=ds.map(d=>Array.from({length:9},(_,i)=>(Math.floor(box/3)*3+Math.floor(i/3))*9+box%3*3+i%3).find(x=>sol[x]===d));
  for(let x=0;x<81;x++){
   const b=Math.floor(x/27)*3+Math.floor(x%9/3);
   if(b===box&&!cells.includes(x))g[x]=g[x].filter(d=>!ds.includes(d));
  }
  for(const x of cells)g[x]=[...new Set([sol[x],...ds.filter(()=>rand()<.4),9])].sort((a,b)=>a-b);
 }
 const r=StormDokuApp.largeParity.find(g,c,{minSize:4,maxSize:4,maxNodesPerSize:80000,maxResults:30,collectLinks:true});
 for(const p of r.records){
  for(const e of p.eliminations)assert.notEqual(sol[e.cell],e.digit);
  if(p.eliminations.some(e=>!p.digits.includes(e.digit)))cleanup++;
  if(p.groups.length===3)triple++;
 }
 for(const p of r.links){
  assert.notEqual(p.left.cells.some(x=>sol[x]===p.left.digit),p.right.cells.some(x=>sol[x]===p.right.digit));
  if(p.left.cells.length>1||p.right.cells.length>1)grouped++;
 }
}
assert(cleanup&&triple,'Expected positive hidden cleanup and three-box examples');
console.log({cleanup,triple,grouped});
