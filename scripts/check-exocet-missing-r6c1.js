const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core','set-tools-core','pom-core','als-core','als-dof-core',
  'hydra-core','als-link-core','ahs-core','ahs-link-core','subset-report-core',
  'mini-sectors-core','strong-link-core','chain-core','alc-core','ahs-xy-core',
  'ahs-dof-core','exocet-alc-dof-test-core','exocet-core']) require('../src/'+file);
const core = global.StormDoku;
// All digits in the annotated cells are the original candidates. Minus signs
// denote proposed removals, which must not be applied before the search.
const rows = [
 '9(16-3) 2 4(36) 148 468 5 7 9(36) 1689',
 '8 137-6 (37-6) 9 2 16 136 4 5',
 '5 149-6 4(6) 7 3 1468 1689 9(6) 2',
 '4 689-37 1 258 689 3689 2369 -9(2357-6) 679',
 '-9(237-6) 689-37 -8(2357-6) 2458 4689 34689 123469 -9(235-67) 1469-7',
 '-9(23-6) 69-3 (235-6) 245 1 7 23469 8 469',
 '(16-7) 148-67 48(67) 3 489 2 5 9(67) 4689-7',
 '(237) 3478 9 6 5 48 248 1 478',
 '(6-2) 5 48(26) 148 7 1489 4689-2 9(26) 3',
];
const candidates = rows.join(' ').split(' ').map(s =>
  [...new Set((s.match(/[1-9]/g)||[]).map(Number))].sort((a,b)=>a-b));
assert.equal(candidates.length, 81);
const grid = candidates.map(ds => ds.length === 1 ? ds[0] : 0);
if (require.main === module) {
  const report = core.exocet.findAlsAhsExocet(candidates,grid,{mode:'Plain'});
  const matching = report.results.filter(r => r.alsProof?.cells?.join() === '11,47'
    && r.digits.join() === '2,3,5,6,7'
    && r.coverProof?.covers.map(n=>n.sector).sort((a,b)=>a-b).join() === '9,11,16');
  assert.ok(matching.length, 'Expected the supplied ALS/AHS proof');
  assert.ok(matching.some(r=>r.eliminations.some(e=>e.cell===45 && e.digit===9)),
    'Expected r6c1<>9 in the matching proof');
  console.log('Verified r6c1<>9 in the matching ALS/AHS Exocet.');
}
module.exports = {core,candidates,grid};
