const assert = require('node:assert/strict');
global.window = global;
require('../src/browser-core');
require('../src/app-toy-math');
require('../src/exocet-core');
const core = global.StormDoku, math = global.StormDokuApp.toyMath;
const fixtures = require('./exocet-fixtures');
const identity = Array.from({ length: 9 }, (_, i) => i);
const rowMaps = [identity, [8, 7, 6, 5, 4, 3, 2, 1, 0], [3, 5, 4, 7, 6, 8, 2, 0, 1]];
const colMaps = [identity, [2, 0, 1, 8, 7, 6, 4, 5, 3], [6, 8, 7, 3, 4, 5, 1, 2, 0]];
const same = (a, b) => [...a].sort((a, b) => a - b).join(',') === [...b].sort((a, b) => a - b).join(',');
assert.deepEqual(core.exocet.coverHouses([]), []);
assert.equal(core.exocet.coverHouses([29, 39, 69]), null, 'Three independent row/column occurrences require three covers');
assert.deepEqual(core.exocet.coverHouses([29, 30]), [3]);
assert.ok(core.exocet.coverHouses([29, 39, 66]), 'Mixed row/column cover houses must be recognized');
let searches = 0;
for (const fixture of fixtures) {
  const marksBase = fixture.rows.join(' ').split(' ').map(value => Array.from(value, Number));
  const gridBase = marksBase.map(values => values.length === 1 ? values[0] : 0);
  const solved = core.solveDlx(core.decode(fixture.givens), 2);
  assert.equal(solved.count, 1, fixture.mode + ' source puzzle must be unique for the test oracle');
  gridBase.forEach((digit, cell) => { if (digit) assert.equal(digit, solved.solution[cell]); });
  for (const rows of rowMaps) for (const cols of colMaps) for (const transpose of [false, true]) {
    const layout = math.structuralPermutation(rows, cols, transpose);
    const relabel = digit => 10 - digit;
    const marks = math.mapCandidates(marksBase.map(values => values.map(relabel).sort((a, b) => a - b)), layout);
    const grid = math.mapValues(gridBase.map(digit => digit ? relabel(digit) : 0), layout);
    const oracle = math.mapValues(solved.solution.map(relabel), layout);
    const before = JSON.stringify([grid, marks]);
    // The engine must never call a completion or uniqueness checker.
    const oldSolve = core.solveDlx, oldCount = core.countSolutionsDlx;
    core.solveDlx = core.countSolutionsDlx = () => { throw new Error('Exocet proof used a solution'); };
    let report;
    try { report = core.exocet.find(marks, grid, { mode: fixture.mode }); }
    finally { core.solveDlx = oldSolve; core.countSolutionsDlx = oldCount; }
    const match = report.results.find(record => same(record.base, fixture.base.map(cell => layout[cell]))
      && same(record.targets, fixture.targets.map(cell => layout[cell])));
    assert.ok(match, fixture.mode + ' published construct missing after a Sudoku transformation');
    for (const expected of fixture.expected) assert.ok(match.eliminations.some(item => item.cell === layout[expected.cell]
      && item.digit === relabel(expected.digit)), fixture.mode + ' published elimination missing');
    for (const record of report.results) {
      for (const item of record.eliminations) assert.notEqual(oracle[item.cell], item.digit, fixture.mode + ' deletes a solution');
      if (fixture.mode === 'Almost') {
        assert.ok(record.spoiledAssignments > 0);
        if(record.condition4Proofs.length)assert.equal(record.goodAssignments,0);
        else assert.ok(record.goodAssignments > 0);
        assert.equal(record.covers.filter(item => item.houses === null).length, 1);
      } else for (const component of record.components || [record]) for (const cover of component.covers) {
        if(component.generalizedCross) {
          const allocation=core.exocet.crossHouseAssignments(core.exocet.createContext(marks,grid),component.crossLines
            .map(line=>cover.cells.filter(cell=>core.UNITS[line].includes(cell))),cover.digit);
          assert.ok(cover.capacityProof && allocation.complete && !allocation.assignments.length);
        } else {
          assert.ok(cover.houses && cover.houses.length <= 2);
          assert.ok(cover.cells.every(cell => cover.houses.some(sector => core.UNITS[sector].includes(cell))));
        }
      }
      for (const component of record.components || [record]) for (const item of component.covers) assert.deepEqual(new Set(item.cells), new Set(component.sCells
        .filter(cell => grid[cell] ? grid[cell] === item.digit : marks[cell].includes(item.digit))),
      'Cover checks must include solved and given S-cell digits');
    }
    assert.equal(JSON.stringify([grid, marks]), before, 'No mutation or cascading');
    searches++;
  }
  const budgeted = core.exocet.find(marksBase, gridBase, { mode: fixture.mode, maxAssignments: 1 });
  assert.ok(!budgeted.results.some(record => same(record.base, fixture.base) && same(record.targets, fixture.targets)),
    'Partial enumeration must never be reported as a proof');
}
// A broken Junior cover must not quietly inherit the ordinary JE eliminations.
const junior = fixtures[0], badMarks = junior.rows.join(' ').split(' ').map(value => Array.from(value, Number));
const badGrid = badMarks.map(values => values.length === 1 ? values[0] : 0);
for (const cell of [29, 39, 69]) if (!badMarks[cell].includes(1)) badMarks[cell].push(1);
const broken = core.exocet.find(badMarks, badGrid, { mode: 'JR' });
assert.ok(!broken.results.some(record => same(record.base, junior.base) && same(record.targets, junior.targets)));
assert.equal(core.exocet.find(Array.from({ length: 81 }, () => [1,2,3,4,5,6,7,8,9]), Array(81).fill(0)).results.length, 0);
console.log('Exocet verified: all three published examples, ' + searches + ' transformed searches, failed covers, no partial proofs, no solution access and no cascading.');
