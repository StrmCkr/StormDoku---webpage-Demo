const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core','app-toy-math','exocet-core','app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const { checkRendering } = require('./exocet-render-harness');
const identity = Array.from({length:9}, (_,i) => i);
const rows = [identity,[8,7,6,5,4,3,2,1,0],[3,5,4,7,6,8,2,0,1]];
const cols = [identity,[2,0,1,8,7,6,4,5,3],[6,8,7,3,4,5,1,2,0]];
let searches = 0;
for (const fixture of require('./exocet-almost-fixtures')) {
  const source = fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
  const originalGrid = source.map(values => values.length === 1 ? values[0] : 0);
  const solved = core.solveDlx(core.decode(require('./exocet-fixtures')[2].givens),2);
  assert.ok(solved.solution && solved.solution.every((digit,cell) => source[cell].includes(digit)));
  for (const r of rows) for (const c of cols) for (const transpose of [false,true]) {
    const layout = app.toyMath.structuralPermutation(r,c,transpose), relabel = d => 10-d;
    const marks = app.toyMath.mapCandidates(source.map(values => values.map(relabel)),layout);
    const grid = app.toyMath.mapValues(originalGrid.map(d => d ? relabel(d) : 0),layout);
    const before = JSON.stringify([marks,grid]);
    const solve = core.solveDlx, count = core.countSolutionsDlx;
    core.solveDlx = core.countSolutionsDlx = () => { throw Error('Almost proof cannot use a solution'); };
    let report;
    try { report = core.exocet.find(marks,grid,{mode:'Almost'}); }
    finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
    const record = report.results.find(item => fixture.base.every(cell => item.base.includes(layout[cell]))
      && fixture.targets.every(cell => item.targets.includes(layout[cell])));
    assert.ok(record, 'Almost must retain a fully checked proof with a base candidate in a companion');
    assert.ok(record.relaxedCompanions.includes(layout[fixture.companion]));
    assert.ok(record.goodAssignments > 0 && record.spoiledAssignments > 0);
    assert.ok(record.sCells.includes(layout[fixture.companion]), 'Companion occurrences must stay in the cover count');
    assert.ok(record.covers.find(item => item.digit === relabel(fixture.restoredDigit)).cells.includes(layout[fixture.companion]));
    for (const expected of fixture.expected) assert.ok(record.eliminations.some(item => item.cell === layout[expected.cell] && item.digit === relabel(expected.digit)));
    const witness = app.toyMath.mapValues(solved.solution.map(relabel),layout);
    for (const item of report.results) {
      assert.ok(item.eliminations.length && item.goodAssignments && item.spoiledAssignments);
      for (const removal of item.eliminations) assert.notEqual(removal.digit,witness[removal.cell]);
    }
    if (r === identity && c === identity) checkRendering(record,marks,grid);
    const limited = core.exocet.find(marks,grid,{mode:'Almost',maxAssignments:1});
    assert.ok(!limited.results.some(item => fixture.base.every(cell => item.base.includes(layout[cell]))
      && fixture.targets.every(cell => item.targets.includes(layout[cell]))), 'An incomplete branch must not supply a deduction');
    assert.equal(JSON.stringify([marks,grid]),before);
    searches++;
  }
}
console.log('Almost Exocet: ' + searches + ' transformed companion cases passed, including both branches, cover counts, budget rejection and highlights.');
