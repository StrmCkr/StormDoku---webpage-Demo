const assert=require('node:assert/strict');
for(const f of ['browser-core','permutation-sign-core','parity-report-core','parity-polarity-core','parity-orientation-core'])
 require('../src/'+f+'.js');
const rows=['1 2 789 378 36789 36789 4 5 789','3 89 4 5 789 2 6 79 1','789 5 6 1478 1789 4789 789 2 3','24689 4689 2589 12378 123789 3789 13579 1679 5679','269 7 259 123 4 39 1359 8 569','89 3 1 6 789 5 2 4 79','5 1 789 478 678 4678 789 3 2','246789 4689 23789 2378 5 378 1789 1679 46789','24678 468 2378 9 2378 1 578 67 45678'];
const g=rows.flatMap(r=>r.split(' ').map(s=>[...s].map(Number)));
const a=StormDokuApp.parityPolarity.find(g,StormDoku).records;
const b=StormDokuApp.parityOrientations.find(g,StormDoku).records;
const grouped=StormDokuApp.parityReports.combine([...a,...b]);
const record=grouped.find(r=>r.kind==='combined'&&r.digits.join('')==='789');
assert.ok(record);
for(const [cell,digit] of [[49,7],[49,8],[45,9],[53,9],[18,8],[2,9],[13,9],[24,9],[8,7],[58,7],[58,8]]){
 const e=record.eliminations.find(e=>e.cell===cell&&e.digit===digit);
 assert.ok(e,'missing '+cell+':'+digit);
 assert.ok(e.proofIndexes.every(i=>record.proofs[i].eliminations.some(x=>x.cell===cell&&x.digit===digit)));
}
console.log('Combined',record.proofs.length,'proofs with',record.eliminations.length,'unique eliminations.');
