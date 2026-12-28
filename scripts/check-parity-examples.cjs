require('../src/permutation-sign-core.js');
const assert=require('node:assert/strict');
require('../src/browser-core.js');
require('../src/parity-cross-core.js');
require('../src/parity-template-core.js');
const {fixtures}=require('./parity-example-fixtures.cjs');
const [first,second]=fixtures;
const t=StormDokuApp.parityTemplates.find(first);
assert.ok(t.records.some(r=>r.digits.join('')==='789' && r.eliminations.some(e=>e.cell===2&&e.digit===9)
 && r.eliminations.some(e=>e.cell===24&&e.digit===9)));
const c=StormDokuApp.parityCross.find(second,StormDoku);
const record=c.records.find(r=>r.cell===72&&r.digit===5&&r.center===4&&r.digits.join('')==='123');
assert.ok(record,'five-box cross must exclude 5 at r9c1');
const forced=second.map((v,i)=>i===72?[5]:StormDoku.peersOf(72).includes(i)?v.filter(d=>d!==5):v);
assert.ok(StormDokuApp.parityCross.cross(forced,4,[1,2,3],[[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]])?.possible===false);
for(const grid of fixtures) assert.equal(grid.length,81);
console.log('Both Parity examples passed. Cross r9c1<>5; joint templates r1c3<>9, r3c7<>9.');

require('../src/parity-orientation-core.js');
const orientations=StormDokuApp.parityOrientations.find(first,StormDoku);
const explicit=orientations.records.find(r=>r.anchor===13 && r.digits.join('')==='789' &&
 r.external===5 && r.remote===6 && r.eliminations.some(e=>e.cell===2&&e.digit===9) &&
 r.eliminations.some(e=>e.cell===24&&e.digit===9));
assert.ok(explicit,'explicit 789 orientation proof');
assert.ok(explicit.branches.every(b=>b.orientations.length===1));
assert.ok(explicit.branches.every(b=>b.orientations[0].sign===1));
assert.ok(explicit.branches.every(b=>b.orientations[0].seats.every(s=>s.l===2&&s.r===24)));
console.log('Explicit permutation orientation proof passed.');
