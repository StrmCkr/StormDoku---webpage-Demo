require('../src/permutation-sign-core.js');
const assert = require('node:assert/strict');
require('../src/browser-core.js');
require('../src/permutation-parity-core.js');
const core=globalThis.StormDoku, find=globalThis.StormDokuApp.permutationParity.find;
const solution=Array.from({length:81},(_,i)=>{let r=Math.floor(i/9),c=i%9;return (r*3+Math.floor(r/3)+c)%9+1});
let seed=1729;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
let fixture, result;
for(let attempt=0;attempt<1000&&!fixture;attempt++){
 const grid=solution.map(()=>[1,2,3,4,5,6,7,8,9]);
 const band=attempt%3, ds=[1,4,7]; let groups=[];
 for(let box=0;box<3;box++){
  let cells=Array.from({length:3},(_,r)=>Array.from({length:3},(_,c)=>(band*3+r)*9+box*3+c).find(i=>ds.includes(solution[i])));
  if(cells.some(c=>c===undefined))continue;
  groups.push(cells);
 }
 if(groups.length<2)continue;
 for(const cells of groups.slice(0,2))for(const cell of cells){
   grid[cell]=ds.filter(d=>d===solution[cell]||rand()<0.6);
 }
 const report=find(grid,core,{maxChecks:1000,maxResults:30});
 if(report.records.length){fixture=grid;result=report.records[0]}
}
assert.ok(fixture,'positive linked triple fixture');
for(const {cell,digit} of result.eliminations)assert.notEqual(solution[cell],digit);
assert.ok(result.groups.length>=2);
assert.ok(fixture.every((ds,i)=>ds.includes(solution[i])), 'fixture contains a complete valid grid');
console.log('Proof:',JSON.stringify(result));
function transpose(grid){return Array.from({length:81},(_,i)=>grid[(i%9)*9+Math.floor(i/9)])}
const trans=find(transpose(fixture),core,{maxChecks:30000,maxResults:150});
assert.ok(trans.records.length);
const target=result.eliminations[0];
const tc=(target.cell%9)*9+Math.floor(target.cell/9);
assert.ok(trans.records.some(r=>r.eliminations.some(e=>e.cell===tc&&e.digit===target.digit)),'transpose preserves target');
assert.equal(find(Array.from({length:81},()=>[1,2,3,4,5,6,7,8,9]),core).records.length,0);


