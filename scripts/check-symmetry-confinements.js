const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-compatibility', 'app-symmetrical-placement']) {
  require('../src/' + file);
}
const core = global.StormDoku;
const { toyMath, symmetricalPlacement: symmetry } = global.StormDokuApp;
const proofCore = { ...core, solveDlx() { throw new Error('Confinement cannot read a solution'); } };
const digits = Array.from({ length: 9 }, (_, index) => index + 1);
const identity = Array.from({ length: 81 }, (_, index) => index);
const layouts = [identity,
  toyMath.structuralPermutation([1, 0, 2, 3, 5, 4, 8, 7, 6], [2, 1, 0, 5, 4, 3, 6, 8, 7], true),
  toyMath.structuralPermutation([6, 7, 8, 3, 4, 5, 2, 0, 1], [3, 4, 5, 6, 7, 8, 1, 2, 0], false),
];
const relabel = digit => digit ? 10 - digit : 0;
const atomKeys = items => [...new Set(items.map(item => item.cell + ':' + item.digit))].sort();
// Digit 1 occurs both inside and outside the row in every orbit tuple. The old
// whole-orbit common-peer check cannot see the local row/box lock at r1c12.
const grid = Array(81).fill(0);
const marks = Array.from({ length: 81 }, () => []);
for (let cell = 0; cell < 9; cell++) marks[cell] = [...digits];
marks[9] = [1, 2, 3]; marks[40] = [1];
const source = { cells: [0, 1, 40], alternatives: [
  [{ cell: 0, digit: 1 }, { cell: 1, digit: 2 }, { cell: 40, digit: 1 }],
  [{ cell: 0, digit: 2 }, { cell: 1, digit: 1 }, { cell: 40, digit: 1 }],
] };
const groups = [source, ...Array.from({ length: 7 }, (_, index) => index + 2).map(cell => ({ cells: [cell],
  alternatives: digits.map(digit => [{ cell, digit }]) }))];
const oldLocks = symmetry.tupleDigitLocks(source.alternatives, grid, marks, proofCore);
assert.ok(!oldLocks.some(lock => lock.digit === 1 && lock.eliminations.some(item => item.cell === 9)));
for (const layout of layouts) {
  const mappedMarks = toyMath.mapCandidates(marks.map(ds => ds.map(relabel)), layout);
  const mappedGroups = groups.map(group => ({ cells: group.cells.map(cell => layout[cell]),
    alternatives: group.alternatives.map(tuple => tuple.map(item => ({ cell: layout[item.cell], digit: relabel(item.digit) }))) }));
  const snapshot = JSON.stringify([mappedMarks, mappedGroups]);
  const result = symmetry.tupleHouseConfinements(mappedGroups, grid, mappedMarks, proofCore);
  const lock = result.intersections.find(lock => lock.digit === relabel(1)
    && lock.eliminations.some(item => item.cell === layout[9]));
  assert.ok(lock, 'Find the local intersection despite another copy outside the house');
  assert.deepEqual(new Set(lock.cells), new Set([layout[0], layout[1]]));
  assert.ok(lock.cells.length > 1, 'No individual source cell needs to be solved');
  assert.ok(lock.eliminations.every(item => lock.cells.every(source => core.peersOf(source).includes(item.cell))));
  const complement = result.complements.find(record => record.reservedCells.length === 2
    && record.reservedCells.includes(layout[0]) && record.reservedCells.includes(layout[1]));
  assert.ok(complement);
  assert.deepEqual(new Set(complement.reservedDigits), new Set([relabel(1), relabel(2)]));
  assert.deepEqual(new Set(complement.digits), new Set(digits.slice(2).map(relabel)));
  assert.ok(complement.eliminations.some(item => item.cell === layout[2] && item.digit === relabel(1)));
  assert.ok(complement.eliminations.some(item => item.cell === layout[0] && item.digit === relabel(3)));
  assert.equal(JSON.stringify([mappedMarks, mappedGroups]), snapshot);
}
assert.deepEqual(symmetry.tupleHouseConfinements([], grid, marks, proofCore), { intersections: [], complements: [] });
const ordinaryMarks = marks.map((ds, cell) => cell < 2 ? [1, 2] : cell < 9 ? digits.slice(2) : ds);
assert.deepEqual(symmetry.tupleHouseConfinements(groups, grid, ordinaryMarks, proofCore), { intersections: [], complements: [] },
  'An ordinary visible lock or complement must not be credited to symmetry');
const impossible = groups.map(group => ({ ...group, alternatives: group.cells[0] === 2 ? [[{ cell: 2, digit: 1 }]] : group.alternatives }));
assert.deepEqual(symmetry.tupleHouseConfinements(impossible, grid, marks, proofCore), { intersections: [], complements: [] },
  'No legal house tuple gives no proof, rather than vacuous eliminations');

const givensBase = core.decode(['9....3..6', '.6...1.5.', '..46..2..', '.7..1.9.8', '.........',
  '3.2....7.', '..82..5..', '.5.1...6.', '4....5..3'].join(''));
const oracleBase = core.solveDlx(givensBase, 2).solution;
const names = new Set(['Symmetric Tuple-Locked Intersection', 'Symmetric Complement Confinement']);
for (const layout of layouts) {
  const givens = toyMath.mapValues(givensBase.map(relabel), layout);
  const candidates = core.allCandidates(givens);
  const before = JSON.stringify([givens, candidates]);
  const report = symmetry.find(givens, givens, candidates, proofCore);
  const moves = report.results.filter(move => names.has(move.name));
  assert.ok(moves.some(move => move.visual.tupleIntersections?.length));
  assert.ok(moves.some(move => move.visual.complementConfinements?.length));
  const oldEffects = new Set(atomKeys(report.results.filter(move => !names.has(move.name)).flatMap(move => move.eliminations)));
  const seen = new Set();
  const oracle = toyMath.mapValues(oracleBase.map(relabel), layout);
  for (const move of moves) {
    assert.deepEqual(move.placements, []);
    assert.deepEqual(move.placementPeerEliminations, []);
    for (const mapping of move.visual.jointSymmetries) {
      assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, mapping.permutation), givens, mapping.mapping));
      assert.ok(!move.reason.includes('Class '), 'Class information belongs in the folder');
      assert.ok(move.reason.includes(toyMath.formatDigitMap(mapping.mapping)));
    }
    for (const item of move.eliminations) {
      const atom = item.cell + ':' + item.digit;
      assert.ok(!oldEffects.has(atom) && !seen.has(atom), 'New effects are not duplicated');
      seen.add(atom);
      assert.notEqual(oracle[item.cell], item.digit);
    }
    for (const lock of move.visual.tupleIntersections || []) {
      assert.ok(lock.cells.every(cell => core.UNITS[lock.sector].includes(cell)
        && core.UNITS[lock.targetSector].includes(cell)));
      assert.ok(lock.eliminations.every(item => lock.cells.every(source => core.peersOf(source).includes(item.cell))));
    }
    for (const lock of move.visual.complementConfinements || []) {
      assert.equal(lock.reservedCells.length, lock.reservedDigits.length);
      assert.equal(lock.cells.length, lock.digits.length);
      assert.equal(new Set([...lock.reservedCells, ...lock.cells]).size, core.UNITS[lock.sector].length);
      assert.equal(new Set([...lock.reservedDigits, ...lock.digits]).size, 9);
    }
    const preview = symmetry.previewStep(move, candidates, move.name).symmetryPreview;
    assert.deepEqual(atomKeys(preview.removed), atomKeys(move.eliminations));
    assert.deepEqual(preview.placed, []);
    for (const item of move.visual.support) if (!givens[item.cell]
      && !move.eliminations.some(other => other.cell === item.cell && other.digit === item.digit)) {
      assert.ok(preview.retained.includes(item.cell + ':' + item.digit));
    }
  }
  for (const [cell, digit] of [[39, 8], [41, 8], [39, 9], [41, 9], [4, 2], [2, 5], [58, 3], [54, 6]]) {
    assert.ok(seen.has(layout[cell] + ':' + relabel(digit)), 'Missing transformed confinement elimination');
  }
  assert.equal(JSON.stringify([givens, candidates]), before, 'No cascading or input mutation');
  const combined = symmetry.combineMoves(moves);
  assert.ok(combined.some(move => move.visual.tupleIntersections.length));
  assert.ok(combined.some(move => move.visual.complementConfinements.length));
  const nodes = [];
  const doc = { createElement(tag) {
    const node = { ownerDocument: doc, textContent: '', tag, children: [], classList: { add() {}, remove() {} },
      append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); },
      setAttribute() {}, addEventListener(type, fn) { this[type] = fn; } };
    nodes.push(node); return node;
  } };
  let selected;
  symmetry.renderResults(doc.createElement('div'), moves, core, move => { selected = move; });
  assert.ok(nodes.some(node => node.tag === 'strong' && node.textContent.includes('Class 134')));
  for (const button of nodes.filter(node => node.tag === 'button')) {
    assert.ok(!button.textContent.includes('Class '));
    assert.ok(button.textContent.includes(toyMath.formatDigitMap(moves[0].symmetry.mapping)));
    button.click(); assert.ok(selected && names.has(selected.name));
  }
}
console.log('Tuple intersections and complements verified: local locks, complementary cells, distinct additional effects, transformed layouts, proofs and highlights, no solution access or cascading.');
