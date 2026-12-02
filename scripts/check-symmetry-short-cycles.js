const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-compatibility', 'app-symmetrical-placement']) {
  require('../src/' + file);
}
const core = global.StormDoku;
const { toyMath, toyCatalog, symmetricalPlacement: symmetry } = global.StormDokuApp;
const digits = Array.from({ length: 9 }, (_, index) => index + 1);
const identity = Array.from({ length: 81 }, (_, index) => index);
const layouts = [identity,
  toyMath.structuralPermutation([1, 0, 2, 3, 5, 4, 8, 7, 6], [2, 1, 0, 5, 4, 3, 6, 8, 7], true),
  toyMath.structuralPermutation([6, 7, 8, 3, 4, 5, 2, 0, 1], [3, 4, 5, 6, 7, 8, 1, 2, 0], false),
];
const maps = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [0, 2, 1, 4, 3, 6, 5, 8, 7, 9],
  [0, 2, 3, 1, 5, 6, 4, 8, 9, 7],
  [0, 2, 3, 4, 5, 6, 1, 8, 9, 7],
  [0, 2, 3, 4, 1, 6, 7, 8, 9, 5],
  [0, 2, 3, 4, 5, 6, 7, 8, 9, 1],
];
const relabel = digit => digit ? 10 - digit : 0;
const proofCore = { ...core, solveDlx() { throw new Error('Cycle restrictions must not read a solution'); } };
function reference(permutation, mapping) {
  const remaining = new Set(identity);
  const restrictions = [];
  while (remaining.size) {
    const [start] = remaining;
    const cells = [];
    let cell = start;
    do { cells.push(cell); remaining.delete(cell); cell = permutation[cell]; } while (cell !== start);
    const returning = [];
    const allowed = [];
    for (const first of digits) {
      let digit = first;
      const tuple = cells.map(cell => {
        const item = { cell, digit }; digit = mapping[digit]; return item;
      });
      if (digit !== first) continue;
      returning.push(first);
      if (!tuple.some((item, index) => tuple.slice(index + 1).some(other =>
        item.digit === other.digit && core.peersOf(item.cell).includes(other.cell)))) allowed.push(first);
    }
    restrictions.push({ cells, returning, allowed });
  }
  return restrictions;
}
const records = Object.values(toyCatalog.getRecords()).flat().filter(record => record.testedSequence === record.sequence);
const classes = new Set();
let cases = 0;
let shortNonfixed = 0;
for (const record of records) for (const layout of layouts) for (const originalMap of maps) {
  const permutation = [];
  record.permutation.forEach((next, cell) => { permutation[layout[cell]] = layout[next]; });
  const mapping = [0];
  digits.forEach(digit => { mapping[relabel(digit)] = relabel(originalMap[digit]); });
  assert.equal(toyCatalog.classify(permutation)?.M, record.M);
  classes.add(record.M);
  const actual = symmetry.cycleDigitRestrictions(permutation, mapping, proofCore);
  const expected = reference(permutation, mapping);
  assert.equal(actual.length, expected.length);
  let power = [...identity];
  let order = 0;
  do { power = power.map(cell => permutation[cell]); order++; assert.ok(order < 100); }
  while (power.some((cell, index) => cell !== index));
  for (const result of actual) {
    const other = expected.find(item => item.cells[0] === result.cells[0]);
    assert.deepEqual(result.cells, other.cells);
    assert.equal(result.order, order);
    assert.equal(order % result.length, 0);
    assert.deepEqual(result.returnDigits, other.returning);
    assert.deepEqual(result.allowedDigits, other.allowed);
    assert.deepEqual(result.peerRejected, other.returning.filter(digit => !other.allowed.includes(digit)));
    if (result.length > 1 && result.length < result.order) shortNonfixed++;
  }
  cases++;
}
assert.ok(shortNonfixed > 0, 'Exercise nonfixed cycles shorter than their whole symmetry');
// Do not silently treat orders above the catalog math helper's old bound as 1.
const order18 = toyMath.structuralPermutation([3, 4, 5, 0, 1, 2, 6, 7, 8], [3, 4, 5, 6, 7, 8, 1, 2, 0], false);
const highOrder = symmetry.cycleDigitRestrictions(order18, maps[5], proofCore);
assert.ok(highOrder.every(item => item.order === 18));
assert.deepEqual([...new Set(highOrder.map(item => item.length))].sort((a, b) => a - b), [9, 18]);
for (const item of highOrder) {
  const other = reference(order18, maps[5]).find(other => other.cells[0] === item.cells[0]);
  assert.deepEqual(item.allowedDigits, other.allowed);
}
// Integration: the class-40 order-six automorphism has length-three cycles.
const givensBase = core.decode(['.....2158', '...1..437', '....3.962', '.1.3....5', '..3.2.7..',
  '2....1.9.', '176.4....', '839..6...', '5428.....'].join(''));
const oracle = core.solveDlx(givensBase, 2).solution;
for (const layout of layouts) {
  const givens = toyMath.mapValues(givensBase.map(relabel), layout);
  const marks = core.allCandidates(givens);
  const snapshot = JSON.stringify([givens, marks]);
  const report = symmetry.find(givens, givens, marks, proofCore);
  const moves = report.results.filter(move => move.visual.cycleRestrictions?.some(item => item.length === 3 && item.order === 6));
  assert.ok(moves.length);
  const seen = new Set();
  for (const move of moves) {
    assert.equal(move.symmetry.classId, 40);
    assert.ok(move.reason.includes('cell cycle length 3 within symmetry order 6'));
    assert.ok(move.reason.includes('digit cycle length must divide 3'));
    const restriction = move.visual.cycleRestrictions[0];
    assert.deepEqual(restriction.returnDigits, [7, 8, 9]);
    const orbitAtoms = new Set(move.cells.flatMap(cell => marks[cell].filter(digit =>
      !restriction.allowedDigits.includes(digit)).map(digit => cell + ':' + digit)));
    const removed = new Set(move.eliminations.map(item => item.cell + ':' + item.digit));
    for (const atom of orbitAtoms) assert.ok(removed.has(atom));
    for (const item of move.eliminations) {
      assert.notEqual(toyMath.mapValues(oracle.map(relabel), layout)[item.cell], item.digit);
    }
    const key = JSON.stringify([move.symmetry.permutation, move.symmetry.mapping, move.cells]);
    assert.ok(!seen.has(key), 'Reuse the existing cycle move instead of adding a duplicate rule');
    seen.add(key);
    const preview = symmetry.previewStep(move, marks, move.name).symmetryPreview;
    assert.deepEqual(preview.removed, move.eliminations.filter(item => marks[item.cell].includes(item.digit)));
    assert.ok(symmetry.combineMoves([move])[0].visual.cycleRestrictions.length);
  }
  assert.equal(JSON.stringify([givens, marks]), snapshot, 'No cascading or input mutation');
}
console.log('Short-cycle restrictions verified: ' + classes.size + ' classified classes, ' + cases
  + ' layout/mapping combinations, independent digit-return and peer checks, order 18, and transformed integration.');
