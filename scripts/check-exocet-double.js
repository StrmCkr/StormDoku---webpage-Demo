const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, math = global.StormDokuApp.toyMath;
const fixtures = require('./exocet-double-fixtures');
const identity = Array.from({ length: 9 }, (_, i) => i);
const rowMaps = [identity, [8,7,6,5,4,3,2,1,0], [3,5,4,7,6,8,2,0,1]];
const colMaps = [identity, [2,0,1,8,7,6,4,5,3], [6,8,7,3,4,5,1,2,0]];
// A rogue 5 can cover c2, c5, and c9 without either target of the r9c46 base.
{
  const pencilmarks = `
    1468 2 3 48 5 46 7 1468 9
    4568 568 7 1 468 9 2 3 468
    1468 9 148 3 2 7 168 1468 5
    12 17 9 245 1467 8 3 14567 1467
    1378 4 5 67 9 13 168 168 2
    1238 178 6 245 147 1345 9 14578 1478
    1568 1568 2 9 14678 14 168 1678 3
    14678 3 148 678 18 2 5 9 168
    9 678 18 568 3 156 4 2 1678
  `.trim().split(/\s+/).map(value => Array.from(value, Number));
  const grid = pencilmarks.map(values => values.length === 1 ? values[0] : 0);
  const { count, solution } = core.solveDlx(grid, 2);
  assert.equal(count, 1);
  assert.ok(solution.every((digit, cell) => pencilmarks[cell].includes(digit)));
  assert.deepEqual([4, 10, 26, 77].map(cell => solution[cell]), [5, 5, 5, 5]);
  assert.deepEqual([55, 71].map(cell => solution[cell]), [8, 8]);
  // Allow a genuine JE+ lock on 3 at r78c9 while 5 still bypasses the targets.
  const plusMarks = pencilmarks.map((values, cell) => cell === 62 ? [1, 3]
    : cell === 71 ? [...values, 3] : cell === 64 ? [3, 4] : values);
  const plusGrid = plusMarks.map(values => values.length === 1 ? values[0] : 0);
  assert.ok(core.exocet.lockedTargetPairs(core.exocet.createContext(plusMarks, plusGrid),
    [62, 71], [1, 5, 6, 8], plusGrid).some(pair => pair.lockedDigit === 3));
  const cases = [
    { pencilmarks, grid, mode: 'JR', targets: [55, 71] },
    { pencilmarks, grid, mode: 'SR', targets: [55, 71] },
    { pencilmarks: plusMarks, grid: plusGrid, mode: 'JR', targets: [55, 62, 71] },
  ];
  for (const transpose of [false, true]) {
    const layout = math.structuralPermutation(identity, identity, transpose);
    const witness = math.mapValues(solution, layout);
    for (const example of cases) {
      const marks = math.mapCandidates(example.pencilmarks, layout);
      const placed = math.mapValues(example.grid, layout);
      const faulty = record => [75, 77].every(cell => record.base.includes(layout[cell]))
        && example.targets.every(cell => record.targets.includes(layout[cell]));
      for (const includePom of [false, true]) {
        const { results } = core.exocet.find(marks, placed, { mode: example.mode, includePom });
        const valid = results.find(record => record.base.length === 2
          && [60, 61].every(cell => record.base.includes(layout[cell])));
        assert.ok(valid, 'Keep the independently proved Exocet');
        for (const cell of [73, 66]) assert.ok(valid.eliminations.some(item =>
          item.cell === layout[cell] && item.digit === 8), 'Keep the valid target and mirror eliminations');
        assert.ok(results.every(record => ![record, ...(record.components || [])].some(faulty)),
          'A digit with a target-avoiding template cannot seed an Exocet or a Double');
        assert.ok(results.every(record => record.eliminations.every(item => witness[item.cell] !== item.digit)));
      }
    }
    const almost = core.exocet.find(math.mapCandidates(pencilmarks, layout), math.mapValues(grid, layout),
      { mode: 'Almost' }).results.find(record => [75, 77].every(cell => record.base.includes(layout[cell]))
        && [55, 71].every(cell => record.targets.includes(layout[cell])));
    assert.ok(almost.goodAssignments > 0 && almost.spoiledAssignments > 0,
      'Almost must keep the branch where 5 bypasses both targets');
    assert.deepEqual(almost.lockedMembers, []);
    assert.deepEqual(almost.eliminations, [{ cell: layout[77], digit: 6 }]);
    assert.ok(almost.eliminations.every(item => witness[item.cell] !== item.digit));
  }
}
const seed = Array.from({ length: 81 }, (_, cell) => (Math.floor(cell / 9) * 3 + Math.floor(cell / 27) + cell % 9) % 9 + 1);
// A constructed Senior case: expanded S-cells and transferred targets outside
// the base band. The seed is solely a test witness, never passed to the engine.
const seniorMarks = seed.map(digit => [1,2,3,4,5,6,7,8,9].filter(value => ![1,2,5,6].includes(value) || value === digit));
for (const cell of [0,1,25,26]) seniorMarks[cell] = [1,2,5,6];
fixtures.push({ mode: 'SR', rows: Array.from({ length: 9 }, (_, r) => seniorMarks.slice(r * 9, r * 9 + 9).map(values => values.join('')).join(' ')), seed });
let searches = 0;
for (const fixture of fixtures) {
  const original = fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
  const originalGrid = original.map(values => values.length === 1 ? values[0] : 0);
  const solved = fixture.seed ? { count: 1, solution: fixture.seed } : core.solveDlx(originalGrid, 2);
  assert.equal(solved.count, 1);
  for (const rows of rowMaps) for (const cols of colMaps) for (const transpose of [false, true]) {
    const layout = math.structuralPermutation(rows, cols, transpose), relabel = digit => 10 - digit;
    const marks = math.mapCandidates(original.map(values => values.map(relabel)), layout);
    const grid = math.mapValues(originalGrid.map(digit => digit ? relabel(digit) : 0), layout);
    const witness = math.mapValues(solved.solution.map(relabel), layout);
    const before = JSON.stringify([marks, grid]);
    const solve = core.solveDlx, count = core.countSolutionsDlx;
    core.solveDlx = core.countSolutionsDlx = () => { throw new Error('Double Exocet used a solution'); };
    let report;
    try { report = core.exocet.find(marks, grid, { mode: fixture.mode }); }
    finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
    const doubles = report.results.filter(record => record.proofKind === 'double');
    assert.ok(doubles.length, fixture.mode + ' combined construct missing');
    assert.ok(doubles.some(record => record.targets.length === (fixture.document === 704 ? 3 : 4)));
    if (fixture.expected) {
      const expected = doubles.find(record => fixture.basePairs.every(pair => record.components.some(component =>
        pair.every(cell => component.base.includes(layout[cell])))));
      assert.ok(expected, 'The quoted Double JR base pairs must be found');
      for (const item of fixture.expected) assert.ok(expected.eliminations.some(actual =>
        actual.cell === layout[item.cell] && actual.digit === relabel(item.digit)),
      'Missing quoted Double JR removal at ' + item.cell + ':' + item.digit);
    }
    for (const record of doubles) {
      assert.equal(record.name, fixture.mode === 'SR' ? 'Double SR' : 'Double JR');
      assert.equal(record.requiresUnique, undefined);
      assert.equal(record.components.length, 2);
      assert.ok(record.legalAssignments > 0 && record.eliminations.length > 0);
      const effects = new Set(record.eliminations.map(item => item.cell + ':' + item.digit));
      assert.ok(record.additionalEliminations.length, 'A Double must add a proved joint effect');
      for (const component of record.components) for (const item of component.eliminations) {
        assert.ok(effects.has(item.cell + ':' + item.digit), 'Double report must include its component eliminations');
      }
      for (const rule of record.directRules) for (const item of rule.eliminations) {
        assert.ok(effects.has(item.cell + ':' + item.digit), 'Double report must include its structural rule effects');
      }
      assert.ok(!JSON.stringify(record).includes('"models"'), 'Private models must not reach UI/worker reports');
      const proof = global.StormDokuApp.exocetSearch.format(record, core);
      assert.ok(proof.includes(' & ') && proof.includes('compatible joint assignments'));
      const step = global.StormDokuApp.exocetSearch.stepFromRecord(record, marks, grid, proof);
      assert.deepEqual(step.elim.items, record.eliminations);
      if (fixture.mode === 'SR') for (const component of record.components) {
        assert.equal(component.targetLayout.transferred,component.targets.filter(cell =>
          Math.floor((component.transpose ? cell % 9 : Math.floor(cell / 9)) / 3)
            !== Math.floor((component.transpose ? component.base[0] % 9 : Math.floor(component.base[0] / 9)) / 3)).length);
        if(component.targetLayout.transferred) assert.equal(component.mirrorCells?.length||0,0);
      }
    }
    for (const record of report.results) for (const item of record.eliminations) {
      assert.notEqual(witness[item.cell], item.digit, 'Double search removes a valid completion');
    }
    assert.equal(JSON.stringify([marks, grid]), before, 'No mutation or cascading');
    searches++;
  }
  for (const budget of [{ includeDouble: false }, { maxDoubleAssignments: 1 }, { maxDoubleChecks: 1 }]) {
    const report = core.exocet.find(original, originalGrid, { mode: fixture.mode, ...budget });
    const combined = report.results.filter(record => record.proofKind === 'double');
    if (budget.maxDoubleAssignments === 1) assert.ok(combined.every(record => record.legalAssignments === 1),
      'A one-assignment budget may only report a fully checked one-model intersection');
    else assert.equal(combined.length, 0, 'Disabled or incomplete proof must not be reported');
  }
}
console.log('Double Exocet verified: ' + searches + ' transformed JE3/JE4 and transferred-target SR searches, complete joint proofs, no solution access or cascading.');
