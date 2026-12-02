const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core','app-toy-math','exocet-core','app-exocet-search']) require('../src/'+file);
const core = global.StormDoku, app = global.StormDokuApp;
const {checkRendering} = require('./exocet-render-harness');
const fixtures = require('./exocet-senior-fixtures');
const identity = Array.from({length:9}, (_,i) => i);
const rows = [identity,[8,7,6,5,4,3,2,1,0],[3,5,4,7,6,8,2,0,1]];
const cols = [identity,[2,0,1,8,7,6,4,5,3],[6,8,7,3,4,5,1,2,0]];
let searches=0;
for (const fixture of fixtures) {
  const source=fixture.rows.join(' ').split(' ').map(value=>[...value].map(Number));
  const sourceGrid=source.map(values=>values.length===1?values[0]:0);
  const oracle=fixture.seed || core.solveDlx(sourceGrid,2).solution;
  assert.ok(oracle.every((digit,cell)=>source[cell].includes(digit)));
  for (const r of rows) for (const c of cols) for (const transpose of [false,true]) {
    const layout=app.toyMath.structuralPermutation(r,c,transpose), relabel=d=>10-d;
    const marks=app.toyMath.mapCandidates(source.map(values=>values.map(relabel)),layout);
    const grid=app.toyMath.mapValues(sourceGrid.map(d=>d?relabel(d):0),layout);
    const before=JSON.stringify([marks,grid]);
    const solve=core.solveDlx,count=core.countSolutionsDlx;
    core.solveDlx=core.countSolutionsDlx=()=>{throw Error('Senior must not consult a solution');};
    let report;
    try {report=core.exocet.find(marks,grid,{mode:'SR',includeDouble:false});}
    finally {core.solveDlx=solve;core.countSolutionsDlx=count;}
    const sorted=values=>[...values].sort((a,b)=>a-b).join(',');
    const mappedLines=fixture.crossLines?.map(line=>core.UNITS.findIndex(unit=>
      sorted(unit)===sorted(core.UNITS[line].map(cell=>layout[cell]))));
    const find=targets=>report.results.find(item=>fixture.base.every(cell=>item.base.includes(layout[cell]))
      && targets.every(cell=>item.targets.includes(layout[cell]))
      && (!mappedLines || sorted(item.crossLines)===sorted(mappedLines)));
    const record=find(fixture.targets);
    assert.ok(record,fixture.label+' Senior missing after transformation');
    assert.equal(record.name,'Senior Exocet');
    assert.equal(record.targetLayout.transferred,fixture.transferred);
    assert.equal(record.juniorGeometry,fixture.transferred===0);
    if(fixture.crossLines) {
      assert.equal(sorted(record.crossLines),sorted(mappedLines));
      assert.equal(sorted(record.sCells),sorted(fixture.sCells.map(cell=>layout[cell])));
      assert.ok(record.generalizedCross && record.targetLayout.mixed);
      assert.ok(record.covers.every(cover=>cover.capacityProof.targetAvoidingAssignments===0));
      assert.ok(app.exocetSearch.format(record,core).includes('cannot cover all 4 cross-houses'));
    }
    if (!fixture.transferred) {
      const jr=core.exocet.find(marks,grid,{mode:'JR',includeDouble:false}).results.find(item=>fixture.base.every(cell=>item.base.includes(layout[cell]))
        && fixture.targets.every(cell=>item.targets.includes(layout[cell])));
      assert.ok(jr);
      for (const effect of jr.eliminations) assert.ok(record.eliminations.some(item=>item.cell===effect.cell&&item.digit===effect.digit),
        'SR must not suppress effects just because JR can report them');
      assert.ok(record.mirrorCells.length);
    } else assert.equal(record.mirrorCells?.length||0,0,'Do not apply JR mirror rules to transferred targets');
    const expectedRecords=fixture.baseCrossTargets?[record,find(fixture.baseCrossTargets)]:[record];
    assert.ok(expectedRecords.every(Boolean));
    if(fixture.baseCrossTargets) assert.equal(expectedRecords[1].targetLayout.baseCrossLine,2);
    for(const expected of fixture.expected) assert.ok(expectedRecords.some(item=>item.eliminations.some(effect=>
      effect.cell===layout[expected.cell]&&effect.digit===relabel(expected.digit))),'Missing quoted Senior elimination');
    const witnesses=[oracle];
    if(fixture.seed) witnesses.push(oracle.map(d=>d===3?4:d===4?3:d));
    for(const witness of witnesses) {
      const values=app.toyMath.mapValues(witness.map(relabel),layout);
      for(const item of report.results) for(const effect of item.eliminations) assert.notEqual(values[effect.cell],effect.digit);
    }
    for(const item of expectedRecords) {
      assert.ok(item.eliminations.length);
      checkRendering(item,marks,grid);
      assert.ok(app.exocetSearch.format(item,core).includes('Senior Exocet'));
    }
    assert.equal(JSON.stringify([marks,grid]),before);
    searches++;
  }
}
// Document 14 explicitly requires the parallel S-cells beside a transferred
// target to be free of base digits. Restoring one must break this recognition.
{
  const f=fixtures[1],marks=f.rows.join(' ').split(' ').map(v=>[...v].map(Number));
  marks[47].push(1);
  const grid=marks.map(v=>v.length===1?v[0]:0);
  const report=core.exocet.find(marks,grid,{mode:'SR',includeDouble:false});
  assert.ok(!report.results.some(item=>f.base.every(c=>item.base.includes(c))&&f.targets.every(c=>item.targets.includes(c))));
}
// The candidate 8 at r2c6 survives both proposed mixed-house geometries.
{
  const rows = [
    '8 23679 2357 259 3569 12356 1279 2469 24679',
    '2569 269 4 7 1569 158 3 1269 2689',
    '23679 1 237 289 4 2368 2789 5 2679',
    '2357 4 123578 6 158 9 1258 123 235',
    '1235 238 9 12458 7 12458 6 1234 23458',
    '256 268 1258 3 158 12458 12589 7 2459',
    '3479 5 137 149 2 1346 79 8 3679',
    '1239 2389 6 158 3589 7 4 239 2359',
    '23479 2379 2378 4589 3569 3456 2579 2369 1',
  ];
  const marks = rows.join(' ').split(' ').map(value => Array.from(value, Number));
  const grid = marks.map(values => values.length === 1 ? values[0] : 0);
  const witness = Array.from('897531264524768319613942857745689123139275648268314975951423786386157492472896531', Number);
  assert.ok(witness.every((digit, cell) => marks[cell].includes(digit)));
  for (const includePom of [false, true]) for (const includeDouble of [false, true]) {
    const report = core.exocet.find(marks, grid, { mode: 'SR', includePom, includeDouble });
    for (const result of report.results) {
      for (const { cell, digit } of result.eliminations) assert.notEqual(witness[cell], digit);
    }
  }
}
console.log('Senior Exocet: '+searches+' transformed searches passed: in-band overlap, one/two transferred targets, base-cross-line targets, mirror eligibility, exact removals and four-view highlights.');
