const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-compatibility',
  'app-symmetrical-placement', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const fixtures = require('./exocet-plus-fixtures');
const identity = Array.from({ length: 9 }, (_, i) => i);
const rows = [identity, [...identity].reverse(), [3, 5, 4, 7, 6, 8, 2, 0, 1]];
const cols = [identity, [2, 0, 1, 8, 7, 6, 4, 5, 3], [6, 8, 7, 3, 4, 5, 1, 2, 0]];
const same = (a, b) => [...a].sort((a, b) => a - b).join(',') === [...b].sort((a, b) => a - b).join(',');
let checked = 0;
for (const fixture of fixtures) {
  const sourceMarks = fixture.rows.join(' ').split(' ').map(value => Array.from(value, Number));
  const sourceGrid = sourceMarks.map(values => values.length === 1 ? values[0] : 0);
  const solved = core.solveDlx(core.decode(fixture.givens), 2);
  assert.equal(solved.count, 1);
  sourceGrid.forEach((digit, cell) => { if (digit) assert.equal(digit, solved.solution[cell]); });
  for (const r of rows) for (const c of cols) for (const transpose of [false, true]) {
    const layout = app.toyMath.structuralPermutation(r, c, transpose);
    const label = digit => 10 - digit;
    const marks = app.toyMath.mapCandidates(sourceMarks.map(values => values.map(label)), layout);
    const grid = app.toyMath.mapValues(sourceGrid.map(digit => digit ? label(digit) : 0), layout);
    const oracle = app.toyMath.mapValues(solved.solution.map(label), layout);
    const before = JSON.stringify([marks, grid]);
    const oldSolve = core.solveDlx, oldCount = core.countSolutionsDlx;
    core.solveDlx = core.countSolutionsDlx = () => { throw new Error('JE+ cannot use a solution or uniqueness oracle'); };
    let normal, withUniqueness;
    try {
      normal = core.exocet.find(marks, grid, { mode: 'JE' });
      withUniqueness = core.exocet.find(marks, grid, { mode: 'JE', includeUniqueness: true });
    } finally { core.solveDlx = oldSolve; core.countSolutionsDlx = oldCount; }
    assert.deepEqual(withUniqueness.results.filter(record => !record.requiresUnique), normal.results,
      'Uniqueness must remain separate from the ordinary JE+ proof');
    const match = normal.results.find(record => record.name === 'JE+' && same(record.base, fixture.base.map(cell => layout[cell]))
      && same(record.targets, fixture.targets.map(cell => layout[cell])));
    assert.ok(match, 'JE+ missing after a Sudoku transformation');
    assert.equal(match.mode, 'JE');
    for (const lock of fixture.locks) {
      const group = match.targetGroups.find(group => same(group.cells, lock.cells.map(cell => layout[cell])));
      assert.ok(group && group.lockedDigit === label(lock.digit));
      const locations = core.UNITS[group.lockedSector].filter(cell => grid[cell] ? grid[cell] === group.lockedDigit : marks[cell].includes(group.lockedDigit));
      assert.deepEqual(new Set(locations), new Set(group.cells), 'The non-base digit really is locked in its pair');
      assert.ok(!match.digits.includes(group.lockedDigit));
      for (const cell of group.cells) assert.ok(match.support.some(item => item.cell === cell && item.digit === group.lockedDigit));
    }
    for (const item of [...fixture.expected, ...(fixture.mirrorExpected || [])]) assert.ok(match.eliminations
      .some(actual => actual.cell === layout[item.cell] && actual.digit === label(item.digit)), 'Published JE+ elimination missing');
    for (const record of withUniqueness.results) for (const item of record.eliminations) assert.notEqual(oracle[item.cell], item.digit);
    if (fixture.uniqueExpected) {
      const unique = withUniqueness.results.find(record => record.requiresUnique && same(record.base, match.base) && same(record.targets, match.targets));
      assert.ok(unique);
      assert.equal(unique.name, 'JE+ · Base-pair compatibility · Uniqueness argument');
      for (const item of fixture.uniqueExpected) assert.ok(unique.eliminations.some(actual => actual.cell === layout[item.cell] && actual.digit === label(item.digit)));
      assert.ok(app.exocetSearch.format(unique, core).includes('assuming a unique solution'));
    }
    const text = app.exocetSearch.format(match, core);
    assert.ok(text.startsWith('JE+:') && text.includes('Target groups') && text.includes('locked non-base'));
    assert.ok(!text.includes('Uniqueness argument'));
    const step = app.exocetSearch.stepFromRecord(match, marks, grid, text);
    assert.deepEqual(step.elim.items, match.eliminations);
    for (const group of match.targetGroups.filter(group => group.lockedDigit)) for (const cell of group.cells) {
      assert.equal(step.exocetPreview.marks.get(cell + ':' + group.lockedDigit), 'locked');
    }
    assert.equal(JSON.stringify([marks, grid]), before);
    checked++;
  }
}
// A candidate merely present in both object cells is not a locked digit.
const fixture = fixtures[1], marks = fixture.rows.join(' ').split(' ').map(value => Array.from(value, Number));
const grid = marks.map(values => values.length === 1 ? values[0] : 0);
const pair = [15, 24], baseDigits = [1, 2, 3];
assert.ok(core.exocet.lockedTargetPairs(core.exocet.createContext(marks, grid), pair, baseDigits, grid).some(lock => lock.lockedDigit === 7));
const broken = marks.map(values => [...values]); broken[6].push(7);
assert.deepEqual(core.exocet.lockedTargetPairs(core.exocet.createContext(broken, grid), pair, baseDigits, grid), []);
assert.ok(!core.exocet.find(broken, grid, { mode: 'JR' }).results.some(record => record.targetGroups
  && same(record.base, fixture.base) && same(record.targets, fixture.targets)), 'Do not use an unlocked target pair');
const given = [...grid]; given[6] = 7;
assert.deepEqual(core.exocet.lockedTargetPairs(core.exocet.createContext(marks, given), pair, baseDigits, given), [],
  'Given digits outside the pair prevent a false lock');
const resolved = marks.map(values => [...values]); resolved[24] = resolved[24].filter(digit => digit !== 7);
assert.deepEqual(core.exocet.lockedTargetPairs(core.exocet.createContext(resolved, grid), pair, baseDigits, grid), []);
const overlocked = marks.map(values => [...values]);
for (const cell of core.UNITS[15]) if (!pair.includes(cell)) overlocked[cell] = overlocked[cell].filter(digit => digit !== 8);
overlocked[24].push(8);
assert.ok(!core.exocet.find(overlocked, grid, { mode: 'JR' }).results.some(record => record.targetGroups
  && same(record.base, fixture.base) && same(record.targets, fixture.targets)), 'Two locked non-base digits leave no room for a base digit');
assert.ok(!core.exocet.find(marks, grid, { mode: 'JR', maxMirrorChecks: 1 }).results.some(record => record.targetGroups
  && same(record.base, fixture.base) && same(record.targets, fixture.targets)), 'An incomplete mirror check cannot produce a proof');
assert.ok(core.exocet.find(marks, grid, { mode: 'JR', includeJePlus: false }).results.every(record => !record.targetGroups));
console.log('JE+ verified: ' + checked + ' transformed published cases, one/two locked target pairs, mirror reductions, separate uniqueness, failed-lock controls and no solution access or cascading.');
