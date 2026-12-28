const assert=require('node:assert/strict');
require('../src/browser-core.js'); require('../src/memory-chains-core.js');
const rows=['235 235 6 1239 139 7 125 4 8','2357 8 9 123 13 4 12567 1256 1257','27 4 1 5 6 8 9 3 27','6 9 2345 13 7 15 12458 1258 12345','8 135 7 4 2 1569 156 156 1359','2345 1235 2345 8 139 1569 12456 7 123459','1 6 245 7 8 3 245 9 245','259 7 8 19 4 129 3 125 6','2349 23 234 6 5 129 12478 128 1247'];
const marks=rows.flatMap(r=>r.split(' ').map(s=>[...s].map(Number)));
const grid=marks.map(v=>v.length===1?v[0]:0), candidates=marks.map(v=>v.length===1?[]:v);
const report=StormDokuMemory.find('z-chain',candidates,grid,StormDoku,{targets:[531],maxDepth:5,maxStates:50000,maxResults:3});
assert(report.results.some(r=>r.target===531),'Expected r6c9<>1');
const model=StormDokuMemory.model(candidates,grid,StormDoku);
for(const r of report.results) {
 let previous=r.target;
 for(const s of r.steps) {
  const v=model.variables.find(v=>v.name===s.variable);
  assert(v.values.includes(s.left) && v.values.includes(s.right[0]));
  assert(model.conflicts.get(previous).has(s.left));
  assert(v.values.filter(a=>a!==s.left && a!==s.right[0]).every(a=>model.conflicts.get(r.target).has(a)));
  previous=s.right[0];
 }
 assert(model.conflicts.get(r.target).has(previous));
}
console.log('Z-Chain r6c9<>1 verified from pencilmarks.');
