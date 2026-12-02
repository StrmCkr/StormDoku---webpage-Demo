const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-compatibility',
  'app-symmetrical-placement', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const identity = Array.from({ length: 9 }, (_, i) => i);
const layouts = [app.toyMath.structuralPermutation(identity, identity, false),
  app.toyMath.structuralPermutation([3, 5, 4, 7, 6, 8, 2, 0, 1], [2, 0, 1, 8, 7, 6, 4, 5, 3], true),
  app.toyMath.structuralPermutation([...identity].reverse(), [...identity].reverse(), false)];
const same = (a, b) => [...a].sort((a, b) => a - b).join(',') === [...b].sort((a, b) => a - b).join(',');
const sourceFixtures = require('./exocet-fixtures');
const examples = [
  { ...sourceFixtures[0], incompatible: [[1, 5], [1, 8]], extra: [{ cell: 0, digit: 1 }, { cell: 1, digit: 1 }] },
  { ...sourceFixtures[1], incompatible: [[1, 4]], extra: [{ cell: 0, digit: 4 }] },
  { mode: 'JR', alreadyOrdinary: true, givens: '..1.38...49.2...3..2....1....21..4.........15....6....789.5..6...43..8.......7...',
    rows: ['56 567 1 5679 3 8 25679 24579 24679', '4 9 5678 2 17 156 567 3 678',
      '3568 2 35678 5679 479 4569 1 5789 6789', '35689 3567 2 1 789 359 4 789 36789',
      '3689 3467 3678 789 24789 2349 23679 1 5', '13589 13457 3578 5789 6 23459 2379 2789 23789',
      '7 8 9 4 5 12 23 6 123', '1256 156 4 3 129 1269 8 2579 1279', '12356 1356 356 689 1289 7 259 2459 1249'],
    base: [0, 1], targets: [21, 15], incompatible: [[5, 6]], extra: [{ cell: 1, digit: 5 }, { cell: 1, digit: 6 }] },
];
let checked = 0;
for (const fixture of examples) for (const layout of layouts) {
  const relabel = digit => 10 - digit;
  const marksBase = fixture.rows.join(' ').split(' ').map(value => Array.from(value, Number));
  const gridBase = marksBase.map(values => values.length === 1 ? values[0] : 0);
  const marks = app.toyMath.mapCandidates(marksBase.map(values => values.map(relabel)), layout);
  const grid = app.toyMath.mapValues(gridBase.map(digit => digit ? relabel(digit) : 0), layout);
  const sourceText = JSON.stringify([marks, grid]);
  const solved = core.solveDlx(core.decode(fixture.givens), 2);
  assert.equal(solved.count, 1);
  const oracle = app.toyMath.mapValues(solved.solution.map(relabel), layout);
  const plain = core.exocet.find(marks, grid, { mode: fixture.mode });
  const oldSolve = core.solveDlx, oldCount = core.countSolutionsDlx;
  core.solveDlx = core.countSolutionsDlx = () => { throw new Error('Uniqueness is an explicit assumption, not a solution lookup'); };
  let report;
  try { report = core.exocet.find(marks, grid, { mode: fixture.mode, includeUniqueness: true }); }
  finally { core.solveDlx = oldSolve; core.countSolutionsDlx = oldCount; }
  assert.deepEqual(report.results.filter(record => !record.requiresUnique), plain.results,
    'The ordinary Exocet proof must remain unchanged');
  const records = report.results.filter(record => record.requiresUnique
    && same(record.base, fixture.base.map(cell => layout[cell])) && same(record.targets, fixture.targets.map(cell => layout[cell])));
  assert.ok(records.length || fixture.alreadyOrdinary, 'Missing incompatible-base-pair proof in case ' + checked + ': ' + fixture.mode + ' ' + JSON.stringify(fixture.incompatible));
  if (!records.length) for (const item of fixture.extra) assert.ok(plain.results.some(record => record.eliminations
    .some(actual => actual.cell === layout[item.cell] && actual.digit === relabel(item.digit))),
  'Do not relabel an already ordinary deduction as a uniqueness deduction');
  for (const record of report.results) for (const item of record.eliminations) assert.notEqual(oracle[item.cell], item.digit);
  for (const record of records) {
    assert.equal(record.proofKind, 'uniqueness');
    assert.equal(record.uniquenessArgument.label, 'Uniqueness argument');
    assert.ok(record.uniquenessArgument.compatibleAssignments > 0);
    for (const pair of fixture.incompatible) assert.ok(record.uniquenessArgument.incompatiblePairs.some(actual => same(actual, pair.map(relabel))));
    for (const item of fixture.extra) assert.ok(record.eliminations.some(actual => actual.cell === layout[item.cell] && actual.digit === relabel(item.digit)));
    const oldItems = new Set(plain.results.filter(other => same(other.base, record.base) && same(other.targets, record.targets))
      .flatMap(other => other.eliminations).map(item => item.cell + ':' + item.digit));
    for (const item of record.uniquenessOnlyEliminations || record.eliminations) {
      assert.notEqual(oracle[item.cell], item.digit);
      assert.ok(!oldItems.has(item.cell + ':' + item.digit), 'Keep uniqueness-only removals separate');
    }
    for (const pair of record.uniquenessArgument.restrictedPairs) {
      assert.ok(pair.threats.length);
      for (const threat of pair.threats) {
        assert.equal(threat.cells.length, 4);
        assert.ok(threat.cells.every(cell => !grid[cell] && threat.digits.every(digit => marks[cell].includes(digit))));
        // Both alternating assignments have identical footprints in every house.
        const first = [threat.digits[0], threat.digits[1], threat.digits[1], threat.digits[0]];
        const second = first.map(digit => threat.digits.find(other => other !== digit));
        for (const house of core.UNITS) {
          const values = assignment => threat.cells.flatMap((cell, index) => house.includes(cell) ? [assignment[index]] : []).sort();
          assert.deepEqual(values(first), values(second));
        }
      }
    }
    const proof = app.exocetSearch.format(record, core);
    assert.ok(proof.includes('Uniqueness argument') && proof.includes('assuming a unique solution') && proof.includes('UR '));
    const step = app.exocetSearch.stepFromRecord(record, marks, grid, proof);
    assert.deepEqual(step.elim.items, record.eliminations);
    assert.ok(step.exocetPreview.uniqueness.size);
    assert.ok([...step.exocetPreview.marks.values()].includes('uniqueness'));
  }
  const variantsOff = core.exocet.find(marks, grid, { mode: fixture.mode, includeUniqueness: true, variantSettings: { windoku: true } });
  assert.ok(variantsOff.results.every(record => !record.requiresUnique));
  assert.equal(JSON.stringify([marks, grid]), sourceText);
  checked++;
}
// A real swappable rectangle is required; a geometric diagonal-box shortcut is
// insufficient when a corner is given, lacks the alternate digit, or the box
// contains another possible location for a base digit.
const marks = Array.from({ length: 81 }, () => [1,2,3,4,5,6,7,8,9]);
const grid = Array(81).fill(0), base = [0, 1], truths = [{ cell: 0, digit: 1 }, { cell: 1, digit: 2 }];
for (const cell of core.UNITS[21]) marks[cell] = [3,4,5,6,7,8,9];
marks[27] = marks[28] = [1, 2, 3];
assert.ok(core.exocet.deadlyRectangle(core.exocet.createContext(marks, grid), base, truths, grid));
const removedAlternate = marks.map(values => [...values]); removedAlternate[27] = [2, 3];
assert.equal(core.exocet.deadlyRectangle(core.exocet.createContext(removedAlternate, grid), base, truths, grid), null);
const given = [...grid]; given[27] = 2;
assert.equal(core.exocet.deadlyRectangle(core.exocet.createContext(marks, given), base, truths, given), null);
const disrupted = marks.map(values => [...values]); disrupted[29].push(1);
assert.equal(core.exocet.deadlyRectangle(core.exocet.createContext(disrupted, grid), base, truths, grid), null);
core.configureVariants({ diagonal: true });
const fixture = sourceFixtures[0], variantMarks = fixture.rows.join(' ').split(' ').map(value => Array.from(value, Number));
assert.ok(core.exocet.find(variantMarks, variantMarks.map(values => values.length === 1 ? values[0] : 0),
  { mode: 'JR', includeUniqueness: true }).results.every(record => !record.requiresUnique));
core.configureVariants({});
console.log('Exocet uniqueness verified: ' + checked + ' published/transformed searches, unchanged ordinary proofs, intact swappable rectangles, separate additional effects, assumption labels and variant guards.');
