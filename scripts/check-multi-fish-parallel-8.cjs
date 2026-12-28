const assert = require('node:assert/strict');
global.window = global;
require('../src/browser-core');
require('../src/multi-fish-core');
const core = global.StormDoku, search = global.StormDokuMultiFish;
const rows = [
 '1369 2 346 148 468 5 7 369 1689',
 '8 1367 367 9 2 16 136 4 5',
 '5 1469 46 7 3 1468 1689 69 2',
 '4 36789 1 258 689 3689 2369 235679 679',
 '23679 36789 235678 2458 4689 34689 123469 235679 14679',
 '2369 369 2356 245 1 7 23469 8 469',
 '167 14678 4678 3 489 2 5 679 46789',
 '237 3478 9 6 5 48 248 1 478',
 '26 5 2468 148 7 1489 24689 269 3'
];
const cand = rows.join(' ').split(' ').map(s=>[...s].map(Number));
const grid = cand.map(v=>v.length===1?v[0]:0);
const expected = ['2,3,6','4,8,6','4,8,9','5,3,6','5,3,8','5,8,6','5,8,9',
 '6,3,6','1,1,3','7,1,7','7,2,7','7,9,7','9,1,2','9,7,2'];
const report=search.find(cand,grid,core,{mixedOnly:true,withStats:true});
for (const result of report.reports) assert.ok(search.verify(result,cand,grid,core));
const match=report.reports.find(r=>expected.every(s=>r.eliminations.some(e=>
  [Math.floor(e.cell/9)+1,e.cell%9+1,e.digit].join(',')===s)));
assert.ok(match, 'Expected the complete 14-elimination certificate: '+JSON.stringify(report.stats));
assert.ok(search.verify(match,cand,grid,core), 'Certificate must balance on live pencilmarks');
const all = new Set(report.reports.flatMap(r => r.eliminations.map(e => core.cellName(e.cell)+'<> '+e.digit)));
for (const key of ['r4c2<> 3','r4c2<> 7','r5c2<> 3','r5c2<> 7','r6c2<> 3'])
  assert.ok(all.has(key), 'Missing mixed-house elimination '+key);
console.log(search.describe(match,core), 'eliminations:',match.eliminations.length,report.stats);
