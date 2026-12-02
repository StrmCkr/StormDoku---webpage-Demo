const assert=require('node:assert/strict');
global.window=global;
for(const file of ['browser-core','exocet-core','app-exocet-search'])require('../src/'+file);
const core=global.StormDoku,f=require('./exocet-senior-missing-fixture');
const marks=f.rows.join(' ').split(' ').map(v=>[...v].map(Number)),grid=marks.map(v=>v.length===1?v[0]:0);
const report=options=>core.exocet.find(marks,grid,{mode:'SR',includeDouble:false,...options});
const match=results=>results.find(item=>f.base.every(c=>item.base.includes(c))&&f.targets.every(c=>item.targets.includes(c)));
assert.equal(match(report({includeMixedSenior:false}).results),undefined,'Legacy parallel search must reproduce the missing result');
assert.equal(match(report({maxCrossHouseStates:1}).results),undefined,'Incomplete capacity proofs must be skipped');
for(const includePom of [false,true]) {
  const result=match(report({includePom}).results);
  assert.ok(result);
  for(const expected of f.expected)assert.ok(result.eliminations.some(item=>item.cell===expected.cell&&item.digit===expected.digit));
  const lock=result.conditionalLocks.find(item=>item.house===12&&item.digit===3);
  assert.deepEqual(lock.cells,[12,21]);
  assert.ok(lock.eliminations.some(item=>item.cell===13&&item.digit===3));
  const step=global.StormDokuApp.exocetSearch.stepFromRecord(result,marks,grid,'mixed Senior');
  assert.equal(step.exocetPreview.marks.get('12:3'),'cross');
  assert.equal(step.exocetPreview.marks.get('21:3'),'cross');
  const ctx=core.exocet.createContext(marks,grid,{includePom});
  const analyzed=core.exocet.analyze(ctx,result,'SR',grid);
  assert.ok(analyzed.models.length);
  for(const model of analyzed.models)for(const cell of f.base) {
    const digit=model.find(item=>item.cell===cell).digit;
    const occurrences=model.filter(item=>item.digit===digit&&!f.base.includes(item.cell));
    for(const line of result.crossLines)assert.equal(occurrences.filter(item=>core.UNITS[line].includes(item.cell)).length,1);
    assert.equal(occurrences.length,model.find(item=>item.cell===11).digit===digit?3:4,
      'The target at r2c3 covers two cross-houses with one placement');
  }
}
assert.deepEqual(report({includeUniqueness:true}).results.filter(item=>!item.requiresUnique),report({}).results,
  'Ordinary mixed Senior proofs must be independent of the uniqueness control');
// Restore a base candidate at a row/column intersection. It can now cover
// two cross-houses by itself; treating it as two independent cells is wrong.
{
  const changed=marks.map(v=>[...v]),fixed=[...grid];changed[16]=[1,8];fixed[16]=0;
  const ctx=core.exocet.createContext(changed,fixed),allocation=core.exocet.crossHouseAssignments(ctx,
    f.crossLines.map(line=>f.sCells.filter(cell=>core.UNITS[line].includes(cell)&&changed[cell].includes(1))),1);
  assert.ok(allocation.complete&&allocation.assignments.length);
  assert.ok(allocation.assignments.some(values=>values.length===3&&values.some(item=>item.cell===16)));
  assert.equal(match(core.exocet.find(changed,fixed,{mode:'SR',includeDouble:false}).results),undefined,
    'Once S alone can supply all cross-house truths, the target restriction is unproved');
}
console.log('Mixed Senior passed: exact quoted removals with/without POM, complete capacity checks, intersection reuse, failed capacity and budget guards.');
