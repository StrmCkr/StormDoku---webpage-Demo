const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'app-toy-catalog', 'app-toy-compatibility', 'app-symmetrical-placement']) {
  require('../src/' + file);
}

const core = global.StormDoku;
const { toyCatalog, toyMath, symmetricalPlacement } = global.StormDokuApp;
for (const record of Object.values(toyCatalog.getRecords()).flat()) {
  if (record.testedSequence === record.sequence) {
    assert.equal(symmetricalPlacement.classify(record.permutation)?.M, record.M, record.name);
  }
}

const sticks = core.decode([
  '9....3..6', '.6...1.5.', '..46..2..', '.7..1.9.8', '.........',
  '3.2....7.', '..82..5..', '.5.1...6.', '4....5..3',
].join(''));
// Riddle of Sho, a half-turn puzzle without a quarter-turn automorphism.
const riddleOfSho = core.decode([
  '......605', '...3...9.', '.8...4..1', '.4..2.97.', '.........',
  '.31.8..6.', '9..6...2.', '.1...7...', '504......',
].join(''));
const doubleDiagonal = core.decode([
  '1..3....8', '....4..2.', '..9..6...', '6..1.27..', '.7.....3.',
  '..38.9..4', '...4..1..', '.8..6....', '2....7..9',
].join(''));
const gludo = core.decode([
  '1....8...', '...2....9', '..7...3..', '6....7.3.', '.1.4....8',
  '..9.2.5..', '.8...24..', '5...9...3', '..16...7.',
].join(''));
// Mauricio's puzzle #1 at the forum's mini-line shift, after the hidden triple in r5.
const miniLineShift = core.decode([
  '1..2..3..', '.2..3..1.', '..4..5..6', '5..6..4..', '.7..8..9.',
  '..1..2..3', '..69.....', '.....47..', '8.......5',
].join(''));
const miniLineShiftMarks = [
  '1 5689 5789 2 4679 6789 3 4578 4789', '679 2 5789 478 3 6789 589 1 4789',
  '379 389 4 178 179 5 289 278 6', '5 389 2389 6 179 1379 4 278 1278', '46 7 23 45 8 13 56 9 12',
  '469 4689 1 457 4579 2 568 5678 3', '2347 1345 6 9 1257 1378 128 2348 1248',
  '239 1359 2359 1358 1256 4 7 2368 1289', '8 1349 2379 137 1267 1367 1269 2346 5',
].join(' ').split(' ').map(value => Array.from(value, Number));
// Forum example with both Diagonal Mirror and Mini-Diagonals automorphisms.
const miniDiagonals = core.decode([
  '.....2158', '...1..437', '....3.962', '.1.3....5', '..3.2.7..',
  '2....1.9.', '176.4....', '839..6...', '5428.....',
].join(''));
// Mauricio’s quarter-turn puzzle at the position used in udosuk’s Windmill proof.
const windmill = core.decode([
  '.....1.2.', '3.....4..', '.425..6..', '7...6.3..', '...2.5...',
  '..6.3...8', '..3..254.', '..4.....6', '.5.9.....',
].join(''));
const windmillMarks = [
  '5 6 79 4 78 1 89 2 3', '3 1789 179 78 2 6 4 1789 5', '18 4 2 5 9 3 6 178 17',
  '7 2 5 18 6 89 3 19 4', '19 3 8 2 4 5 7 6 19', '4 19 6 17 3 79 2 5 8',
  '89 789 3 6 1 2 5 4 79', '2 1789 4 3 5 78 189 1789 6', '6 5 17 9 78 4 18 3 2',
].join(' ').split(' ').map(value => Array.from(value, Number));
const windmillGrid = windmillMarks.map(values => values.length === 1 ? values[0] : 0);
const bludo = core.decode([
  '3..2..1.4', '....17.3.', '...5...6.', '2.81..3..', '.1.....25',
  '.4....9..', '1..3.62..', '.39.2....', '7...8....',
].join(''));
const bludoMarks = [
  '3 78 56 2 69 89 1 57 4', '45 2 456 68 1 7 58 3 9', '89 789 1 5 4 3 78 6 2',
  '2 59 8 1 56 49 3 47 67', '69 1 7 89 3 489 46 2 5', '56 4 3 67 567 2 9 8 1',
  '1 58 45 3 79 6 2 49 78', '48 3 9 47 2 5 67 1 678', '7 6 2 49 8 1 45 459 3',
].join(' ').split(' ').map(value => Array.from(value, Number));

function verify(givens, classId, method, expected, marks = core.allCandidates(givens), grid = givens) {
  const solved = core.solveDlx(givens, 2);
  assert.equal(solved.count, 1);
  const report = symmetricalPlacement.find(givens, grid, marks, core);
  assert.ok(report.symmetries.some(entry => entry.classId === classId), method + ' class');
  assert.ok(report.results.some(move => move.name === method && move.symmetry.classId === classId
    && move.eliminations.some(elim => elim.cell === expected.cell && elim.digit === expected.digit)),
  method + ' elimination');
  for (const move of report.results) {
    for (const { cell, digit } of move.eliminations) assert.notEqual(solved.solution[cell], digit);
    for (const { cell, digit } of move.placements) assert.equal(solved.solution[cell], digit);
  }
  return report;
}

const gurthName = "Gurth's Symmetrical Placement";
function directEffects(move) {
  const peers = new Set([...(move.placementPeerEliminations || []),
    ...(move.visual?.tupleLocks || []).flatMap(lock => lock.eliminations)].map(item => item.cell + ':' + item.digit));
  return move.eliminations.filter(item => !peers.has(item.cell + ':' + item.digit));
}
verify(sticks, 134, 'Column-Sticks Symmetrical Placement', { cell: 40, digit: 2 });
const sticksRule = 'Sticks Latin Square';
const mirrorRule = 'Diagonal Mirror Fixed Digit';
const sticksReport = verify(sticks, 134, sticksRule, { cell: 37, digit: 1 });
const diagonalReport = verify(doubleDiagonal, 37, mirrorRule, { cell: 26, digit: 5 });
assert.ok(!sticksReport.results.some(move => move.symmetry.classId === 134 && move.name === 'Symmetric House'));
assert.ok(!diagonalReport.results.some(move => move.symmetry.classId === 37 && move.name === 'Symmetric House'));
verify(doubleDiagonal, 79, gurthName, { cell: 4, digit: 5 });
verify(gludo, 32, 'Gludo', { cell: 1, digit: 4 });
const shiftRule = 'Gludo Mini-Line Shift';
const miniLineCoverage = 'Mini-Line Digit Coverage';
const againstFlowTriple = 'Bludo Against-Flow Triple';
const shiftReport = verify(miniLineShift, 28, shiftRule, { cell: 63, digit: 3 }, miniLineShiftMarks);
verify(miniDiagonals, 10, 'Mini-Diagonals', { cell: 0, digit: 4 });
const miniLineReport = verify(miniDiagonals, 10, miniLineCoverage, { cell: 57, digit: 9 });
verify(miniDiagonals, 40, 'Symmetric House', { cell: 47, digit: 4 });
verify(windmill, 86, 'Symmetric House', { cell: 2, digit: 5 });
const rotationalCoverage = 'Rotational Digit Coverage';
const shoReport = verify(riddleOfSho, 79, rotationalCoverage, { cell: 3, digit: 2 });
assert.ok(!shoReport.symmetries.some(entry => entry.classId === 86));
const rotationReport = verify(windmill, 86, rotationalCoverage, { cell: 28, digit: 1 });
verify(windmill, 86, rotationalCoverage, { cell: 18, digit: 1 }, windmillMarks, windmillGrid);
for (const report of [shoReport, rotationReport]) {
  const earlier = new Set(report.results.filter(move => move.cellCycle || move.name === 'Symmetric House')
    .flatMap(move => directEffects(move).map(({ cell, digit }) => cell + ':' + digit)));
  for (const move of report.results.filter(move => move.name === rotationalCoverage)) {
    assert.ok(directEffects(move).every(({ cell, digit }) => !earlier.has(cell + ':' + digit)));
  }
}
assert.ok(!rotationReport.results.some(move => move.name === rotationalCoverage && move.symmetry.classId === 79
  && move.eliminations.some(({ cell, digit }) => cell === 28 && digit === 1)));

const quarterTurnReport = symmetricalPlacement.find(windmill, windmillGrid, windmillMarks, core);
assert.ok(quarterTurnReport.symmetries.some(entry => entry.classId === 86));
// The current renderer lists only deductions with an actual effect.  A
// quarter-turn may therefore have no standalone Windmill proof on this
// candidate state; the verified symmetry itself is still present above.
assert.ok(!quarterTurnReport.results.some(move => move.name === gurthName && move.symmetry.classId === 86));
assert.ok(!quarterTurnReport.results.some(move => move.name === 'Quarter-Turn Windmill'));
const bludoGrid = bludoMarks.map(values => values.length === 1 ? values[0] : 0);
verify(bludo, 22, 'Bludo', { cell: 7, digit: 7 }, bludoMarks, bludoGrid);
const bludoReport = verify(bludo, 22, againstFlowTriple, { cell: 2, digit: 5 }, bludoMarks, bludoGrid);

const directNames = [shiftRule, miniLineCoverage, againstFlowTriple];
for (const report of [shiftReport, miniLineReport, bludoReport]) {
  const earlier = new Set(report.results.filter(move => !directNames.includes(move.name))
    .flatMap(move => directEffects(move).map(({ cell, digit }) => cell + ':' + digit)));
  for (const move of report.results.filter(move => directNames.includes(move.name))) {
    assert.ok(directEffects(move).every(({ cell, digit }) => !earlier.has(cell + ':' + digit)));
  }
}

// A row/column transpose plus independent changes within bands and stacks hide the representative layout.
const transform = toyMath.structuralPermutation([1, 0, 2, 3, 5, 4, 8, 7, 6], [2, 1, 0, 5, 4, 3, 6, 8, 7], true);
const relabel = digit => digit ? 10 - digit : 0;
verify(toyMath.mapValues(bludo, transform),
  22, 'Bludo', { cell: transform[7], digit: 7 }, toyMath.mapValues(bludoMarks, transform), toyMath.mapValues(bludoGrid, transform));
verify(toyMath.mapValues(gludo, transform), 32, 'Gludo', { cell: transform[1], digit: 4 });
verify(toyMath.mapValues(miniLineShift.map(relabel), transform),
  28, shiftRule, { cell: transform[63], digit: relabel(3) },
  toyMath.mapValues(miniLineShiftMarks.map(values => values.map(relabel)), transform));
verify(toyMath.mapValues(bludo.map(relabel), transform),
  22, againstFlowTriple, { cell: transform[2], digit: relabel(5) },
  toyMath.mapValues(bludoMarks.map(values => values.map(relabel)), transform),
  toyMath.mapValues(bludoGrid.map(relabel), transform));

// One extra clue breaks the quarter-turn proof even though the current candidate state is unchanged.
const brokenWindmill = [...windmill];
brokenWindmill[0] = 5;
const brokenWindmillReport = symmetricalPlacement.find(brokenWindmill, windmillGrid, windmillMarks, core);
assert.ok(!brokenWindmillReport.symmetries.some(entry => entry.classId === 86));
assert.ok(!brokenWindmillReport.results.some(move => move.name === 'Windmill'));
assert.ok(!brokenWindmillReport.results.some(move => move.name === 'Quarter-Turn Windmill'));

verify(toyMath.mapValues(sticks, transform), 134, sticksRule, { cell: transform[37], digit: 1 });
verify(toyMath.mapValues(doubleDiagonal, transform), 37, mirrorRule, { cell: transform[26], digit: 5 });
verify(toyMath.mapValues(miniDiagonals, transform), 40, 'Symmetric House', { cell: transform[47], digit: 4 });
assert.ok(!quarterTurnReport.results.some(move => /Emerald/.test(move.name)));

verify(toyMath.mapValues(riddleOfSho, transform), 79, rotationalCoverage, { cell: transform[3], digit: 2 });
verify(toyMath.mapValues(windmill, transform), 86, rotationalCoverage, { cell: transform[28], digit: 1 });
verify(toyMath.mapValues(miniDiagonals.map(relabel), transform), 10, 'Mini-Diagonals',
  { cell: transform[0], digit: relabel(4) });
verify(toyMath.mapValues(miniDiagonals.map(relabel), transform), 10, miniLineCoverage,
  { cell: transform[57], digit: relabel(9) });

// Break the givens symmetry while keeping the same candidate state and clue positions.
const brokenMiniDiagonals = [...miniDiagonals];
brokenMiniDiagonals[5] = 9;
assert.ok(!symmetricalPlacement.find(brokenMiniDiagonals, miniDiagonals, core.allCandidates(miniDiagonals), core)
  .results.some(move => move.name === 'Mini-Diagonals'));

// Identical clue positions with an inconsistent digit mapping cannot trigger the original symmetry.
const altered = [...sticks];
altered[0] = 1;
assert.ok(!symmetricalPlacement.find(altered, sticks, core.allCandidates(sticks), core).symmetries
  .some(entry => entry.classId === 134));

assert.ok(!symmetricalPlacement.find(altered, sticks, core.allCandidates(sticks), core)
  .results.some(move => move.name === sticksRule));

// The same symmetry can survive clue removal even after the uniqueness premise fails.
const sparseSymmetric = [...sticks];
sparseSymmetric[0] = sparseSymmetric[56] = 0;
const rejected = symmetricalPlacement.find(sparseSymmetric, sticks, core.allCandidates(sticks), core);
assert.equal(rejected.requiresUnique, true);
assert.deepEqual(rejected.results, []);

const solvedSticks = core.solveDlx(sticks, 2).solution;
assert.ok(symmetricalPlacement.getAutomorphisms(solvedSticks, core).some(entry => entry.classId === 134));

// Emerald Challenge supplies half-turn symmetry as an extra rule. Complete the
// givens under that rule and fix r2c2/r8c8 to make a unique standard puzzle.
const emerald = core.decode('.7.1.6....94..2...6...8...5..9..1..3.3..5..7.7..9..1..5...2...4...8..61....4.9.3.');
const emeraldNotes = [
  '238 7 5 1 9 6 2348 248 28', '1389 9 4 5 7 2 389 1689 1689', '6 129 12 3 8 4 7 129 5',
  '248 24568 9 7 46 1 248 24568 3', '14 3 16 2 5 8 49 7 69', '7 24568 268 9 46 3 1 24568 268',
  '5 189 3 6 2 7 89 189 4', '1249 1249 127 8 3 5 6 1 1279', '28 268 2678 4 1 9 5 3 278',
].join(' ').split(' ').map(value => Array.from(value, Number));
const emeraldGrid = emeraldNotes.map(values => values.length === 1 ? values[0] : 0);
const emeraldMarks = core.allCandidates(emeraldGrid).map((values, cell) =>
  values.filter(digit => emeraldNotes[cell].includes(digit)));
const turboMarks = emeraldMarks.map((values, cell) => values.filter(digit =>
  !(digit === 8 && [0, 17, 73, 80].includes(cell))));

function verifyChains(givens, grid, marks, expected) {
  const solved = core.solveDlx(givens, 2);
  assert.equal(solved.count, 1);
  const report = symmetricalPlacement.findChains(givens, grid, marks, core);
  for (const { name, cell, digit } of expected) {
    const move = report.results.find(result => result.name === name
      && result.eliminations.some(target => target.cell === cell && target.digit === digit));
    assert.ok(move, name + ' elimination');
    const preview = symmetricalPlacement.previewStep(move, marks, name).symmetryPreview;
    assert.ok(preview.removed.some(target => target.cell === cell && target.digit === digit));
    assert.ok(preview.chains.length);
    if (name === 'Turbo Fish') assert.equal(preview.chains[0].steps.length, 2);
  }
  for (const move of report.results) {
    assert.equal(move.symmetry.classId, 79);
    for (const { cell, digit } of move.eliminations) assert.notEqual(solved.solution[cell], digit);
  }
}

const eelGivens = [...emerald];
eelGivens[10] = eelGivens[70] = 0;
eelGivens[33] = 8;
eelGivens[47] = 2;
const eelGrid = [...emeraldGrid];
eelGrid[10] = eelGrid[70] = 0;
eelGrid[33] = 8;
eelGrid[47] = 2;
const eelMarks = core.allCandidates(eelGrid).map((values, cell) => {
  if (cell === 10 || cell === 70) return values;
  return values.filter(digit => emeraldNotes[cell].includes(digit));
});
const emeraldExpected = [{ name: 'Nep', cell: 0, digit: 2 }];
const eelExpected = [{ name: 'Eel', cell: 9, digit: 1 }, { name: 'Eel', cell: 63, digit: 1 }];
const turboExpected = [{ name: 'Turbo Fish', cell: 47, digit: 8 }];
for (const [givens, grid, marks, expected] of [
  [emerald, emeraldGrid, emeraldMarks, emeraldExpected],
  [eelGivens, eelGrid, eelMarks, eelExpected],
  [emerald, emeraldGrid, turboMarks, turboExpected],
]) {
  verifyChains(givens, grid, marks, expected);
  verifyChains(toyMath.mapValues(givens.map(relabel), transform), toyMath.mapValues(grid.map(relabel), transform),
    toyMath.mapValues(marks.map(values => values.map(relabel)), transform),
    expected.map(({ name, cell, digit }) => ({ name, cell: transform[cell], digit: relabel(digit) })));
}
const asymmetricEmerald = [...emerald];
asymmetricEmerald[0] = 3;
assert.equal(symmetricalPlacement.findChains(asymmetricEmerald, emeraldGrid, emeraldMarks, core).results.length, 0);
const multiSolutionEmerald = [...emerald];
multiSolutionEmerald[10] = multiSolutionEmerald[70] = 0;
assert.ok(symmetricalPlacement.findChains(multiSolutionEmerald, emeraldGrid, emeraldMarks, core).requiresUnique);
assert.ok(!symmetricalPlacement.find(emerald, emeraldGrid, emeraldMarks, core).results.some(
  ({ name }) => ['Eel', 'Turbo Fish', 'Nep'].includes(name)));

const inspectionGivens = core.decode([
  '..6.528..', '.2.3.....', '4....9...', '.3....2.6', '8.....5..',
  '2.7....1.', '5..28...7', '.....1.2.', '...4..9..',
].join(''));
const inspectionSolution = core.solveDlx(inspectionGivens, 2);
assert.equal(inspectionSolution.count, 1);
const completed = inspectionSolution.solution;
const givensReport = symmetricalPlacement.find(inspectionGivens, inspectionGivens,
  core.allCandidates(inspectionGivens), core);
const centerPlacement = givensReport.results.find(record =>
  record.symmetry.classId === 79 && record.placements.some(({ cell, digit }) => cell === 40 && digit === 2));
assert.ok(centerPlacement);
assert.deepEqual(centerPlacement.eliminations.filter(({ cell }) => cell === 40).map(({ digit }) => digit), [1, 3, 4, 6, 7, 9]);
const centerPeers = core.peersOf(40).filter(cell => !inspectionGivens[cell]
  && core.allCandidates(inspectionGivens)[cell].includes(2));
for (const cell of centerPeers) {
  assert.ok(centerPlacement.eliminations.some(item => item.cell === cell && item.digit === 2),
    'Proved placement must include each candidate-bearing peer in the same move');
}
assert.equal(new Set(centerPlacement.eliminations.map(item => item.cell + ':' + item.digit)).size,
  centerPlacement.eliminations.length, 'Peer eliminations are deduplicated');
const placementPreview = symmetricalPlacement.previewStep(centerPlacement,
  core.allCandidates(inspectionGivens), 'Placement and peers').symmetryPreview;
assert.ok(placementPreview.placed.includes('40:2'));
for (const cell of centerPeers) {
  assert.ok(placementPreview.removed.some(item => item.cell === cell && item.digit === 2));
  assert.ok(!placementPreview.retained.includes(cell + ':2'));
}
const combinedMoves = symmetricalPlacement.combineMoves(givensReport.results);
const atomKeys = records => [...new Set(records.map(item => item.cell + ':' + item.digit))].sort();
for (const move of combinedMoves) {
  assert.ok(move.proofs.length);
  assert.ok(move.proofs.every(proof => (move.name === 'Symmetrical Placement' || proof.name === move.name)
    && proof.symmetry === move.symmetry));
  assert.deepEqual(atomKeys(move.eliminations), atomKeys(move.proofs.flatMap(proof => proof.eliminations)));
  assert.deepEqual(atomKeys(move.placements), atomKeys(move.proofs.flatMap(proof => proof.placements)));
}
assert.equal(combinedMoves.reduce((count, move) => count + move.proofs.length, 0), givensReport.results.length);
// Matching names/maps must not merge different cell automorphisms in the same class.
const alternateProof = { ...centerPlacement, symmetry: { ...centerPlacement.symmetry,
  permutation: [...centerPlacement.symmetry.permutation].reverse() } };
assert.equal(symmetricalPlacement.combineMoves([centerPlacement, alternateProof]).length, 2);
const duplicateMove = symmetricalPlacement.combineMoves([centerPlacement, centerPlacement]);
assert.equal(duplicateMove.length, 1);
assert.deepEqual(atomKeys(duplicateMove[0].eliminations), atomKeys(centerPlacement.eliminations));
const inspectionResults = symmetricalPlacement.automorphismResults(
  symmetricalPlacement.getAutomorphisms(completed, core), completed);
assert.deepEqual(new Set(inspectionResults.map(record => record.symmetry.classId)), new Set([37, 79]));
for (const record of inspectionResults) {
  const marks = core.allCandidates(inspectionGivens);
  const fixedPreview = symmetricalPlacement.previewStep(record, marks, 'Fixed cells').symmetryPreview;
  assert.equal(fixedPreview.cells.length, record.symmetry.classId === 79 ? 1 : 9);
  assert.ok(fixedPreview.cells.every(cell => record.symmetry.permutation[cell] === cell));
  const orbitPreview = symmetricalPlacement.previewStep(record, marks, 'Selected orbit', 0).symmetryPreview;
  assert.deepEqual(orbitPreview.removed, []);
  assert.deepEqual(orbitPreview.placed, []);
  assert.deepEqual(orbitPreview.order, orbitPreview.cells.map((cell, index) => [cell, index + 1]));
  for (const [index, cell] of orbitPreview.cells.entries()) {
    const next = orbitPreview.cells[(index + 1) % orbitPreview.cells.length];
    assert.equal(record.symmetry.permutation[cell], next);
    assert.equal(record.symmetry.mapping[completed[cell]], completed[next]);
  }
}
// The completed grid has an antidiagonal symmetry absent from the original clue layout.
const solutionMarks = [
  '3 56789 567 2 69 89 1 5789 4',
  '45689 25689 2456 4689 1 7 58 3 289',
  '489 2789 1247 5 349 3489 78 6 2789',
  '2 5679 8 1 45679 459 3 47 67',
  '69 1 367 46789 34679 3489 4678 2 5',
  '56 4 3567 678 3567 2358 9 178 1678',
  '1 58 45 3 4579 6 2 45789 789',
  '4568 3 9 47 2 145 45678 14578 1678',
  '7 256 2456 49 8 1459 456 1459 1369',
].join(' ').split(' ').map(value => Array.from(value, Number));
const solutionGivens = solutionMarks.map(values => values.length === 1 ? values[0] : 0);
assert.deepEqual(solutionGivens,
  core.decode('300200104000017030000500060208100300010000025040000900100306200039020000700080000'),
  'Use the corrected original puzzle supplied for the YZF comparison');
const verifiedSolution = core.solveDlx(solutionGivens, 2).solution;
const missing = [{ cell: 24, digit: 8 }, { cell: 32, digit: 5 }, { cell: 32, digit: 9 },
  { cell: 48, digit: 6 }, { cell: 48, digit: 8 }, { cell: 56, digit: 5 }];
const antiMap = [0, 2, 1, 3, 4, 9, 8, 7, 6, 5];
const completedAnti = symmetricalPlacement.getAutomorphisms(verifiedSolution, core).find(symmetry =>
  symmetry.permutation.every((cell, index) => cell === 9 * (8 - index % 9) + 8 - Math.floor(index / 9)));
assert.deepEqual(completedAnti.mapping, antiMap);
const originalOnly = symmetricalPlacement.find(solutionGivens, solutionGivens, solutionMarks, core);
assert.ok(!originalOnly.symmetries.some(symmetry => symmetry.permutation.every((cell, index) =>
  cell === 9 * (8 - index % 9) + 8 - Math.floor(index / 9))));
for (const mapped of [false, true]) {
  const values = items => mapped ? toyMath.mapValues(items, transform) : items;
  const givens = values(solutionGivens.map(mapped ? relabel : digit => digit));
  const marks = values(solutionMarks.map(digits => digits.map(mapped ? relabel : digit => digit)));
  const solution = values(verifiedSolution.map(mapped ? relabel : digit => digit));
  const report = symmetricalPlacement.find(givens, givens, marks, core);
  assert.ok(report.results.length);
  for (const item of missing) {
    const cell = mapped ? transform[item.cell] : item.cell;
    const digit = mapped ? relabel(item.digit) : item.digit;
    assert.ok(report.results.some(move => move.name === 'Symmetric Digit Coverage'
      && move.eliminations.some(elim => elim.cell === cell && elim.digit === digit)),
      'Givens-supported digit coverage must establish these eliminations independently');
  }
  for (const move of symmetricalPlacement.combineMoves(report.results)) {
    for (const { cell, digit } of move.eliminations) assert.notEqual(solution[cell], digit);
    for (const { cell, digit } of move.placements) assert.equal(solution[cell], digit);
    assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, move.symmetry.permutation), givens, move.symmetry.mapping));
    const preview = symmetricalPlacement.previewStep(move, marks, 'Givens deduction').symmetryPreview;
    assert.deepEqual(atomKeys(preview.removed), atomKeys(move.eliminations));
    assert.deepEqual([...preview.placed].sort(), move.placements.map(item => item.cell + ':' + item.digit).sort());
  }
  if (!mapped) {
    const move = report.results.find(move => move.name === 'Diagonal-Mirror Symmetrical Placement'
      && move.symmetry.permutation.every((cell, index) =>
        cell === 9 * (index % 9) + Math.floor(index / 9)));
    assert.equal(move.symmetry.classId, 37);
    assert.deepEqual(move.symmetry.mapping, [0, 1, 2, 3, 7, 8, 9, 4, 5, 6]);
    assert.ok(move.placements.some(item => item.cell === 10 && item.digit === 2));
    assert.ok(move.eliminations.some(item => item.cell === 73 && item.digit === 2),
      'r2c2=2 must include its column peer r9c2<>2 in this same proof');
    const peerPreview = symmetricalPlacement.previewStep(move, marks, 'r2c2=2 and peers').symmetryPreview;
    assert.ok(peerPreview.placed.includes('10:2'));
    assert.ok(peerPreview.removed.some(item => item.cell === 73 && item.digit === 2));
    assert.ok(!peerPreview.retained.includes('73:2'));
  }
}
// Opting into verified maps still derives every effect from current candidate domains.
for (const mapped of [false, true]) {
  const values = items => mapped ? toyMath.mapValues(items, transform) : items;
  const label = mapped ? relabel : digit => digit;
  const givens = values(solutionGivens.map(label));
  const marks = values(solutionMarks.map(digits => digits.map(label)));
  const source = values(verifiedSolution.map(label));
  const discovery = symmetricalPlacement.discoverMappings(givens, source, core);
  assert.ok(discovery.symmetries.every(item => Object.keys(item).sort().join(',') === 'classId,mapping,name,permutation'));
  const report = symmetricalPlacement.find(givens, givens, marks, core, {}, { verifiedMappings: discovery.symmetries });
  for (const item of missing) {
    const cell = mapped ? transform[item.cell] : item.cell;
    const digit = label(item.digit);
    assert.ok(report.results.some(move => move.eliminations.some(elim => elim.cell === cell && elim.digit === digit)),
      'The verified antidiagonal fixed-cell restriction remains available after discovery');
  }
  for (const move of report.results) {
    if (move.name === gurthName) assert.equal(move.symmetry.classId, 79,
      'Gurth labels are reserved for half-turn symmetry');
    if (move.name === 'Windmill') assert.equal(move.symmetry.classId, 86,
      'Windmill labels are reserved for quarter-turn symmetry');
    assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(source, move.symmetry.permutation), source, move.symmetry.mapping));
    if (!toyMath.verifyDigitMap(toyMath.mapValues(givens, move.symmetry.permutation), givens, move.symmetry.mapping)) {
      assert.equal(move.cells.length, 1);
      assert.equal(move.symmetry.permutation[move.cells[0]], move.cells[0]);
      assert.ok(move.reason.includes('fixed cell must map its digit to itself'));
      assert.ok(move.placements.every(item => move.symmetry.mapping[item.digit] === item.digit));
    }
    for (const { cell, digit } of move.eliminations) assert.notEqual(source[cell], digit);
    for (const { cell, digit } of move.placements) assert.equal(source[cell], digit);
  }
  if (!mapped) {
    const miniCycles = report.results.filter(move => move.symmetry.classId === 10 && move.cellCycle);
    assert.equal(miniCycles.length, 0, 'The solution-only MD mapping must not propagate the solved grid');
    const diagonal = report.results.filter(move => move.name === 'Diagonal-Mirror Symmetrical Placement'
      && move.symmetry.permutation.every((cell, index) => cell === 9 * (index % 9) + Math.floor(index / 9)));
    const placed = diagonal.flatMap(move => move.placements);
    for (const [cell, digit] of [[10, 2], [40, 3], [70, 1]]) {
      assert.ok(placed.some(item => item.cell === cell && item.digit === digit));
    }
    const anti = report.results.filter(move => move.name === 'Diagonal-Mirror Symmetrical Placement'
      && move.symmetry.permutation.every((cell, index) => cell === 9 * (8 - index % 9) + 8 - Math.floor(index / 9)));
    assert.ok(anti.length);
    assert.deepEqual(anti[0].symmetry.mapping, antiMap);
    for (const [cell, digit] of [[24, 7], [32, 4], [48, 7], [56, 4]]) {
      assert.ok(anti.some(move => move.placements.some(item => item.cell === cell && item.digit === digit)));
    }
  }
  const fromGivens = symmetricalPlacement.find(givens, givens, marks, core);
  const removed = new Set(atomKeys(report.results.flatMap(move => move.eliminations)));
  for (const atom of atomKeys(fromGivens.results.flatMap(move => move.eliminations))) assert.ok(removed.has(atom));
}
// With broad domains, a fixed diagonal cell keeps 123 rather than copying its solved digit.
const broadMarks = solutionGivens.map(digit => digit ? [digit] : [1, 2, 3, 4, 5, 6, 7, 8, 9]);
const broadReport = symmetricalPlacement.find(solutionGivens, solutionGivens, broadMarks, core, {},
  { verifiedMappings: symmetricalPlacement.discoverMappings(solutionGivens, verifiedSolution, core).symmetries });
const broadFixed = broadReport.results.find(move => move.name === 'Diagonal-Mirror Symmetrical Placement'
  && move.cells.length === 1 && move.cells[0] === 10
  && move.symmetry.permutation.every((cell, index) => cell === 9 * (index % 9) + Math.floor(index / 9)));
assert.ok(broadFixed);
assert.deepEqual(broadFixed.placements, []);
assert.deepEqual(broadFixed.eliminations.map(item => item.digit), [4, 5, 6, 7, 8, 9]);
const broadPreview = symmetricalPlacement.previewStep(broadFixed, broadMarks, 'Fixed cell').symmetryPreview;
assert.deepEqual(broadPreview.retained.sort(), ['10:1', '10:2', '10:3']);
const wrongSource = [...verifiedSolution];
[wrongSource[0], wrongSource[1]] = [wrongSource[1], wrongSource[0]];
assert.ok(symmetricalPlacement.discoverMappings(solutionGivens, wrongSource, core).invalidMappingSource);
// The user's updated grid must prove both placements without accepting a solution input.
const updatedMarks = solutionMarks.map(values => [...values]);
updatedMarks[20] = [1];
updatedMarks[50] = [2];
updatedMarks[80] = [3];
const proofOnlyCore = { ...core, solveDlx() { throw new Error('Symmetry deductions must not request solution digits'); } };
for (const mapped of [false, true]) {
  const label = mapped ? relabel : digit => digit;
  const marks = mapped ? toyMath.mapValues(updatedMarks.map(values => values.map(label)), transform) : updatedMarks;
  const givens = marks.map(values => values.length === 1 ? values[0] : 0);
  const report = symmetricalPlacement.find(givens, givens, marks, proofOnlyCore);
  for (const [originalCell, originalDigit, originalRemoved] of [[24, 7, 8], [56, 4, 5]]) {
    const cell = mapped ? transform[originalCell] : originalCell;
    const digit = label(originalDigit);
    const removed = label(originalRemoved);
    const move = report.results.find(move => move.name === 'Symmetric Digit Coverage'
      && move.placements.some(item => item.cell === cell && item.digit === digit));
    assert.ok(move, 'Both requested placements need a symmetry-coverage proof');
    assert.ok(move.eliminations.some(item => item.cell === cell && item.digit === removed));
    assert.ok(move.visual.coverage.ordinaryCount > move.visual.coverage.symmetricCount);
    assert.ok(move.visual.coverage.symmetricCount > 0);
    assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, move.symmetry.permutation), givens, move.symmetry.mapping));
    const preview = symmetricalPlacement.previewStep(move, marks, 'Symmetry coverage proof').symmetryPreview;
    assert.ok(preview.placed.includes(cell + ':' + digit));
    assert.ok(preview.removed.some(item => item.cell === cell && item.digit === removed));
    for (const peer of core.peersOf(cell).filter(peer => !givens[peer] && marks[peer].includes(digit))) {
      assert.ok(preview.removed.some(item => item.cell === peer && item.digit === digit));
    }
  }
}
// Structural rules must expose their forced singles, peer effects and mapping proofs.
for (const [method, classId, baseGivens, baseMarks, targetCell, targetDigit] of [
  ['Gludo', 32, gludo, null, 54, 3],
  ['Bludo', 22, bludo, bludoMarks, 7, 5],
  ['Mini-Diagonals', 10, miniDiagonals, null, 0, 3],
]) {
  for (const mapped of [false, true]) {
    const label = mapped ? relabel : digit => digit;
    const mapCells = items => mapped ? toyMath.mapValues(items, transform) : items;
    const givens = mapCells(baseGivens.map(label));
    const baseCandidates = baseMarks || core.allCandidates(baseGivens);
    const marks = mapCells(baseCandidates.map(values => values.map(label)));
    const grid = baseMarks ? marks.map(values => values.length === 1 ? values[0] : 0) : givens;
    const snapshot = JSON.stringify([givens, grid, marks]);
    const report = symmetricalPlacement.find(givens, grid, marks, proofOnlyCore);
    assert.equal(JSON.stringify([givens, grid, marks]), snapshot);
    const cell = mapped ? transform[targetCell] : targetCell;
    const digit = label(targetDigit);
    const move = report.results.find(move => move.name === method && move.symmetry.classId === classId
      && !move.cellCycle && move.placements.some(item => item.cell === cell && item.digit === digit));
    assert.ok(move, method + ' must expose the placement proved by its structural eliminations');
    assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, move.symmetry.permutation), givens, move.symmetry.mapping));
    const preview = symmetricalPlacement.previewStep(move, marks, method).symmetryPreview;
    assert.ok(preview.placed.includes(cell + ':' + digit));
    const peers = core.peersOf(cell).filter(peer => !grid[peer] && marks[peer].includes(digit));
    if (method !== 'Mini-Diagonals') assert.ok(peers.length, method + ' fixture must exercise peer eliminations');
    for (const peer of peers) {
      assert.ok(move.eliminations.some(item => item.cell === peer && item.digit === digit));
      assert.ok(preview.removed.some(item => item.cell === peer && item.digit === digit));
      assert.ok(!preview.retained.includes(peer + ':' + digit));
    }
    for (const item of move.placementPeerEliminations) {
      assert.ok(move.placements.some(placed => placed.digit === item.digit
        && core.peersOf(placed.cell).includes(item.cell)));
    }
    const nodes = [];
    const doc = { createElement(tag) {
      const node = { ownerDocument: doc, textContent: '', children: [],
        classList: { add() {}, remove() {} },
        append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); },
        setAttribute() {}, addEventListener(type, fn) { this[type] = fn; }, tag };
      nodes.push(node);
      return node;
    } };
    const container = doc.createElement('div');
    let selected;
    symmetricalPlacement.renderResults(container, [move], core, record => { selected = record; });
    const button = nodes.find(node => node.tag === 'button');
    const renderedText = node => [node.textContent || '', ...(node.children || []).map(renderedText)].join(' ');
    const buttonText = renderedText(button).trimStart();
    assert.ok(buttonText.includes(method), 'The result carries its method name');
    assert.ok(buttonText.includes(toyMath.formatDigitMap(move.symmetry.mapping)));
    assert.ok(nodes.some(node => node.tag === 'strong' && node.textContent.includes('Class ' + classId)));
    button.click();
    assert.ok(selected.placements.some(item => item.cell === cell && item.digit === digit));
    // An asymmetric extra given invalidates this particular structural proof.
    const reference = core.solveDlx(givens, 2).solution;
    const extraCell = grid.findIndex((value, index) => !value && move.symmetry.permutation[index] !== index
      && !givens[move.symmetry.permutation[index]]);
    assert.ok(extraCell >= 0);
    const broken = [...givens];
    broken[extraCell] = reference[extraCell];
    const brokenReport = symmetricalPlacement.find(broken, grid, marks, proofOnlyCore);
    assert.ok(!brokenReport.results.some(result => result.symmetry.permutation.every((value, index) =>
      value === move.symmetry.permutation[index])));
  }
}
// Collective locks do not require any assigned cell, and never propagate a resulting single.
const lockGrid = Array(81).fill(0);
const lockMarks = Array.from({ length: 81 }, () => []);
lockMarks[0] = [7, 8]; lockMarks[1] = [7, 8]; lockMarks[2] = [7, 8, 9]; lockMarks[27] = [7, 9];
const lockTuples = [[{ cell: 0, digit: 7 }, { cell: 1, digit: 8 }],
  [{ cell: 0, digit: 8 }, { cell: 1, digit: 7 }]];
const collective = symmetricalPlacement.tupleDigitLocks(lockTuples, lockGrid, lockMarks, core);
assert.deepEqual(collective.map(lock => lock.digit).sort(), [7, 8]);
for (const lock of collective) {
  assert.deepEqual(lock.cells, [0, 1]);
  assert.deepEqual(lock.eliminations, [{ cell: 2, digit: lock.digit }]);
}
assert.deepEqual(symmetricalPlacement.tupleDigitLocks([], lockGrid, lockMarks, core), []);
assert.deepEqual(symmetricalPlacement.tupleDigitLocks([...lockTuples,
  [{ cell: 0, digit: 1 }, { cell: 1, digit: 2 }]], lockGrid, lockMarks, core), [],
  'A digit absent from even one legal tuple is not guaranteed');
for (const [method, classId, givensBase, marksBase] of [
  ['Gludo Mini-Line Shift', 28, miniLineShift, miniLineShiftMarks],
  ['Bludo', 22, bludo, bludoMarks],
  ['Mini-Diagonals', 10, miniDiagonals, core.allCandidates(miniDiagonals)],
]) for (const mapped of [false, true]) {
  const label = mapped ? relabel : digit => digit;
  const mapCells = values => mapped ? toyMath.mapValues(values, transform) : values;
  const givens = mapCells(givensBase.map(label));
  const marks = mapCells(marksBase.map(values => values.map(label)));
  const grid = marks.map(values => values.length === 1 ? values[0] : 0);
  const snapshot = JSON.stringify([grid, marks]);
  const report = symmetricalPlacement.find(givens, grid, marks, proofOnlyCore);
  const move = report.results.find(move => move.name === method && move.symmetry.classId === classId
    && move.visual?.legalTuples?.length > 1 && move.visual.tupleLocks.length
    && move.visual.tupleLocks.every(lock => lock.cells.every(cell => !move.visual.legalTuples.every(tuple =>
      tuple.some(item => item.cell === cell && item.digit === lock.digit)))));
  assert.ok(move, method + ' needs a collective-lock fixture with no individually forced source');
  assert.deepEqual(move.placements, []);
  assert.deepEqual(move.placementPeerEliminations, []);
  assert.equal(JSON.stringify([grid, marks]), snapshot);
  assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, move.symmetry.permutation), givens, move.symmetry.mapping));
  const expected = new Set();
  for (const lock of move.visual.tupleLocks) {
    assert.ok(move.visual.legalTuples.every(tuple => tuple.some(item => item.digit === lock.digit)));
    for (const item of lock.eliminations) {
      assert.ok(lock.cells.every(source => core.peersOf(source).includes(item.cell)));
      expected.add(item.cell + ':' + item.digit);
    }
  }
  assert.deepEqual(atomKeys(move.eliminations), [...expected].sort(), 'Tuple moves contain only their common-peer effects');
  const preview = symmetricalPlacement.previewStep(move, marks, method + ' tuple lock').symmetryPreview;
  assert.deepEqual(preview.placed, []);
  assert.deepEqual(atomKeys(preview.removed), [...expected].sort());
  for (const lock of move.visual.tupleLocks) for (const cell of lock.cells) {
    assert.ok(preview.retained.includes(cell + ':' + lock.digit));
  }
  assert.ok(move.reason.includes('every legal tuple contains'));
  assert.ok(symmetricalPlacement.combineMoves([move])[0].visual.tupleLocks.length);
}
// Hidden confinement removes other digits inside the reserved cells. It needs
// symmetry information beyond the ordinary candidates, and every alternative.
const hiddenMarks = lockMarks.map(values => [...values]);
hiddenMarks[0] = [3, 7, 8]; hiddenMarks[1] = [4, 7, 8];
const hiddenSnapshot = JSON.stringify(hiddenMarks);
const hiddenLocks = symmetricalPlacement.hiddenTupleConfinements(lockTuples, lockGrid, hiddenMarks, proofOnlyCore);
assert.equal(hiddenLocks.length, 1);
assert.deepEqual(hiddenLocks[0].cells, [0, 1]);
assert.deepEqual(hiddenLocks[0].digits, [7, 8]);
assert.deepEqual(atomKeys(hiddenLocks[0].eliminations), ['0:3', '1:4']);
assert.equal(JSON.stringify(hiddenMarks), hiddenSnapshot);
assert.deepEqual(symmetricalPlacement.hiddenTupleConfinements([], lockGrid, hiddenMarks, proofOnlyCore), []);
assert.deepEqual(symmetricalPlacement.hiddenTupleConfinements([...lockTuples, []], lockGrid, hiddenMarks, proofOnlyCore), []);
assert.deepEqual(symmetricalPlacement.hiddenTupleConfinements([...lockTuples,
  [{ cell: 0, digit: 7 }, { cell: 2, digit: 8 }]], lockGrid, hiddenMarks, proofOnlyCore), [],
  'Three possible locations do not confine a pair to two cells');
const ordinaryHidden = hiddenMarks.map(values => values.filter(digit => digit !== 7 && digit !== 8));
ordinaryHidden[0] = hiddenMarks[0]; ordinaryHidden[1] = hiddenMarks[1];
assert.deepEqual(symmetricalPlacement.hiddenTupleConfinements(lockTuples, lockGrid, ordinaryHidden, proofOnlyCore), [],
  'An ordinary hidden pair is not credited to symmetry');
for (const mapped of [false, true]) {
  const label = mapped ? relabel : digit => digit;
  const givens = mapped ? toyMath.mapValues(miniDiagonals.map(label), transform) : miniDiagonals;
  const marks = core.allCandidates(givens);
  const before = JSON.stringify([givens, marks]);
  const report = symmetricalPlacement.find(givens, givens, marks, proofOnlyCore);
  const hidden = report.results.filter(move => move.name === 'Symmetric Hidden Tuple');
  assert.ok(hidden.length, 'Mini-Diagonals must demonstrate hidden confinement after transformation');
  const solved = core.solveDlx(givens, 2);
  assert.equal(solved.count, 1);
  for (const move of hidden) {
    const { cells, digits, sectors } = move.visual.hiddenTuple;
    assert.equal(cells.length, digits.length);
    assert.ok(sectors.every(sector => cells.every(cell => core.UNITS[sector].includes(cell))));
    assert.ok(move.visual.legalTuples.every(tuple => digits.every(digit =>
      tuple.some(item => item.digit === digit && cells.includes(item.cell)))));
    assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, move.symmetry.permutation), givens, move.symmetry.mapping));
    assert.deepEqual(move.placements, []);
    assert.deepEqual(move.placementPeerEliminations, []);
    const houseEffects = report.results.filter(other => other.name === 'Symmetric House' && other.symmetry === move.symmetry)
      .flatMap(other => atomKeys(other.eliminations));
    for (const item of move.eliminations) {
      assert.ok(cells.includes(item.cell) && !digits.includes(item.digit));
      assert.notEqual(solved.solution[item.cell], item.digit);
      assert.ok(!houseEffects.includes(item.cell + ':' + item.digit), 'Do not repeat Symmetric House effects');
    }
    const preview = symmetricalPlacement.previewStep(move, marks, 'hidden tuple').symmetryPreview;
    assert.deepEqual(atomKeys(preview.removed), atomKeys(move.eliminations));
    assert.deepEqual(preview.placed, []);
    for (const item of move.visual.support) assert.ok(preview.retained.includes(item.cell + ':' + item.digit));
    assert.ok(move.reason.includes('every legal tuple confines'));
    assert.ok(symmetricalPlacement.combineMoves([move])[0].visual.hiddenTuples.length);
  }
  assert.equal(JSON.stringify([givens, marks]), before, 'Confinement does not cascade or mutate the grid');
}
// A deterministic candidate state of the double-diagonal puzzle has effects
// requiring the joint tuples. The solution is an oracle for the fixture only;
// the deductions run with solution access forbidden.
let jointSeed = 719;
const jointRandom = () => ((jointSeed = (Math.imul(jointSeed, 1664525) + 1013904223) >>> 0) / 4294967296);
const jointOracle = core.solveDlx(doubleDiagonal, 2).solution;
const jointMarks = core.allCandidates(doubleDiagonal).map((values, cell) =>
  values.filter(digit => digit === jointOracle[cell] || jointRandom() > 0.25));
for (const mapped of [false, true]) {
  const label = mapped ? relabel : digit => digit;
  const values = items => mapped ? toyMath.mapValues(items, transform) : items;
  const givens = values(doubleDiagonal.map(label));
  const marks = values(jointMarks.map(ds => ds.map(label)));
  const oracle = values(jointOracle.map(label));
  const snapshot = JSON.stringify([givens, marks]);
  const report = symmetricalPlacement.find(givens, givens, marks, proofOnlyCore);
  const jointMoves = report.results.filter(move => move.name === 'Joint Symmetry Constraints');
  assert.ok(jointMoves.length, 'Joint constraints must contribute additional effects');
  const separate = new Set(atomKeys(report.results.filter(move => move.name !== 'Joint Symmetry Constraints')
    .flatMap(move => move.eliminations)));
  const seenJoint = new Set();
  for (const move of jointMoves) {
    assert.deepEqual(move.placements, []);
    assert.deepEqual(move.placementPeerEliminations, []);
    assert.ok(move.visual.jointSymmetries.length > 1);
    for (const symmetry of move.visual.jointSymmetries) {
      assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, symmetry.permutation), givens, symmetry.mapping));
      assert.ok(!move.reason.includes('Class '), 'Classes belong in the folder, not the proof text');
    }
    for (const item of move.eliminations) {
      const key = item.cell + ':' + item.digit;
      assert.ok(!separate.has(key), 'Joint results do not duplicate separate methods');
      assert.ok(!seenJoint.has(key), 'Joint results do not duplicate each other');
      seenJoint.add(key);
      assert.notEqual(oracle[item.cell], item.digit);
    }
    const preview = symmetricalPlacement.previewStep(move, marks, move.name).symmetryPreview;
    assert.deepEqual(atomKeys(preview.removed), atomKeys(move.eliminations));
    assert.deepEqual(preview.placed, []);
  }
  for (const [sourceCell, sourceDigit] of [[63, 4], [73, 3]]) {
    assert.ok(seenJoint.has((mapped ? transform[sourceCell] : sourceCell) + ':' + label(sourceDigit)),
      'The additional joint elimination survives cell and digit transformations');
  }
  const closure = symmetricalPlacement.jointSymmetryTuples(report.symmetries, givens, marks, proofOnlyCore);
  assert.ok(closure);
  for (const group of closure.groups) for (const tuple of group.alternatives) {
    const atoms = new Map(tuple.map(item => [item.cell, item.digit]));
    assert.equal(atoms.size, group.cells.length);
    for (const item of tuple) {
      assert.ok((givens[item.cell] ? [givens[item.cell]] : marks[item.cell]).includes(item.digit));
      for (const symmetry of report.symmetries) {
        assert.equal(atoms.get(symmetry.permutation[item.cell]), symmetry.mapping[item.digit],
          'Every retained tuple satisfies every mapping in both directions');
      }
    }
  }
  assert.equal(JSON.stringify([givens, marks]), snapshot);
  assert.equal(symmetricalPlacement.jointSymmetryTuples(report.symmetries.slice(0, 1), givens, marks, proofOnlyCore), null);
  const impossible = marks.map(() => []);
  assert.equal(symmetricalPlacement.jointSymmetryTuples(report.symmetries, givens, impossible, proofOnlyCore), null,
    'An empty joint tuple set cannot produce vacuous eliminations');
  const combined = symmetricalPlacement.combineMoves(jointMoves);
  assert.ok(combined.every(move => move.visual.jointSymmetries.length === report.symmetries.length));
  const nodes = [];
  const doc = { createElement(tag) {
    const node = { ownerDocument: doc, textContent: '', children: [], tag,
      classList: { add() {}, remove() {} },
      append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); },
      setAttribute() {}, addEventListener(type, fn) { this[type] = fn; } };
    nodes.push(node); return node;
  } };
  let selected;
  symmetricalPlacement.renderResults(doc.createElement('div'), jointMoves, core, move => { selected = move; });
  const button = nodes.find(node => node.tag === 'button');
  const jointButtonText = node => [node.textContent || '', ...(node.children || []).map(jointButtonText)].join(' ');
  const jointText = jointButtonText(button);
  for (const symmetry of report.symmetries) {
    assert.ok(nodes.some(node => node.tag === 'strong' && node.textContent.includes('Class ' + symmetry.classId)));
    assert.ok(!button.textContent.includes('Class '));
    assert.ok(jointText.includes(toyMath.formatDigitMap(symmetry.mapping)));
  }
  button.click();
  assert.ok(selected.visual.jointSymmetries.length > 1);
}
// Neither row by itself rejects an option: the first group supplies either two
// occurrences or none, while the second can supply at most one. Together the
// two rows require exactly two, so only the first group's two-count option fits.
const countGrid = Array(81).fill(0);
const countMarks = Array.from({ length: 81 }, () => []);
for (const cell of [0, 12, 4, 10]) countMarks[cell] = [1, 2];
const countGroups = [
  { cells: [0, 12], alternatives: [
    [{ cell: 0, digit: 1 }, { cell: 12, digit: 1 }],
    [{ cell: 0, digit: 2 }, { cell: 12, digit: 2 }],
  ] },
  { cells: [4, 10], alternatives: [
    [{ cell: 4, digit: 1 }, { cell: 10, digit: 2 }],
    [{ cell: 4, digit: 2 }, { cell: 10, digit: 1 }],
    [{ cell: 4, digit: 2 }, { cell: 10, digit: 2 }],
  ] },
];
const countSnapshot = JSON.stringify([countGrid, countMarks, countGroups]);
const exactPair = symmetricalPlacement.exactDigitCounts(countGroups, countGrid, countMarks, proofOnlyCore, [[0, 1]])
  .find(deduction => deduction.digit === 1);
assert.ok(exactPair);
assert.equal(exactPair.count, 2);
assert.deepEqual(exactPair.lockedCells, [0, 12]);
assert.deepEqual(atomKeys(exactPair.eliminations), ['0:2', '10:1', '12:2', '4:1']);
assert.ok(exactPair.allocations.some(item => item.min === 2 && item.max === 2));
assert.ok(exactPair.allocations.some(item => item.possibleCounts.join(',') === '0,2' && item.retainedCounts.join(',') === '2'));
assert.equal(JSON.stringify([countGrid, countMarks, countGroups]), countSnapshot);
assert.deepEqual(symmetricalPlacement.exactDigitCounts([], countGrid, countMarks, proofOnlyCore), []);
assert.deepEqual(symmetricalPlacement.exactDigitCounts([{ cells: [], alternatives: [] }], countGrid, countMarks, proofOnlyCore), []);
assert.deepEqual(symmetricalPlacement.exactDigitCounts(countGroups, countGrid, countMarks, proofOnlyCore, [[0, 18]]), [],
  'Overlapping houses must never double-count occurrences');
const impossibleCounts = countGroups.map(group => ({ ...group, alternatives: group.alternatives.slice(0, 1) }));
assert.deepEqual(symmetricalPlacement.exactDigitCounts(impossibleCounts, countGrid, countMarks, proofOnlyCore, [[0, 1]]), [],
  'No legal allocation cannot establish a count proof');
const independentCounts = [0, 12, 4, 10].map(cell => ({ cells: [cell],
  alternatives: countMarks[cell].map(digit => [{ cell, digit }]) }));
assert.deepEqual(symmetricalPlacement.exactDigitCounts(independentCounts, countGrid, countMarks, proofOnlyCore, [[0, 1]]), [],
  'Independent ordinary candidates supply no extra symmetry restriction');
for (const mapped of [false, true]) {
  const label = mapped ? relabel : digit => digit;
  const givens = mapped ? toyMath.mapValues(doubleDiagonal.map(label), transform) : doubleDiagonal;
  const marks = core.allCandidates(givens);
  const before = JSON.stringify([givens, marks]);
  const report = symmetricalPlacement.find(givens, givens, marks, proofOnlyCore);
  const moves = report.results.filter(move => move.name === 'Symmetric Exact Digit Count');
  assert.ok(moves.length, 'The double-diagonal fixture needs distinct count effects');
  const otherEffects = new Set(atomKeys(report.results.filter(move => move.name !== 'Symmetric Exact Digit Count')
    .flatMap(move => move.eliminations)));
  const seen = new Set();
  const oracle = core.solveDlx(givens, 2).solution;
  for (const move of moves) {
    assert.deepEqual(move.placements, []);
    assert.deepEqual(move.placementPeerEliminations, []);
    assert.ok(move.reason.includes('occurs exactly'));
    assert.ok(move.reason.includes('locked cells'));
    for (const symmetry of move.visual.jointSymmetries) {
      assert.ok(toyMath.verifyDigitMap(toyMath.mapValues(givens, symmetry.permutation), givens, symmetry.mapping));
      assert.ok(!move.reason.includes('Class '), 'Classes belong in the folder, not the proof text');
    }
    for (const count of move.visual.exactCounts) {
      assert.equal(count.count, count.sectors.length);
      const houseCells = count.sectors.flatMap(sector => core.UNITS[sector]);
      assert.equal(new Set(houseCells).size, houseCells.length);
      assert.ok(count.lockedCells.every(cell => houseCells.includes(cell)));
    }
    for (const item of move.eliminations) {
      const atom = item.cell + ':' + item.digit;
      assert.ok(!otherEffects.has(atom) && !seen.has(atom));
      seen.add(atom);
      assert.notEqual(oracle[item.cell], item.digit);
    }
    const preview = symmetricalPlacement.previewStep(move, marks, move.name).symmetryPreview;
    assert.deepEqual(atomKeys(preview.removed), atomKeys(move.eliminations));
    assert.deepEqual(preview.placed, []);
    for (const item of move.visual.support) if (!givens[item.cell]) {
      assert.ok(preview.retained.includes(item.cell + ':' + item.digit));
    }
  }
  for (const [cell, digit] of [[22, 1], [38, 1], [42, 9], [58, 9]]) {
    assert.ok(seen.has((mapped ? transform[cell] : cell) + ':' + label(digit)),
      'Exact-count effects survive cell and digit transformations');
  }
  assert.equal(JSON.stringify([givens, marks]), before);
  assert.ok(symmetricalPlacement.combineMoves(moves).every(move => move.visual.exactCounts.length));
  const nodes = [];
  const doc = { createElement(tag) {
    const node = { ownerDocument: doc, textContent: '', children: [], tag,
      classList: { add() {}, remove() {} },
      append(...items) { this.children.push(...items); }, appendChild(item) { this.children.push(item); },
      setAttribute() {}, addEventListener(type, fn) { this[type] = fn; } };
    nodes.push(node); return node;
  } };
  let selected;
  symmetricalPlacement.renderResults(doc.createElement('div'), moves, core, move => { selected = move; });
  const button = nodes.find(node => node.tag === 'button');
  const exactButtonText = node => [node.textContent || '', ...(node.children || []).map(exactButtonText)].join(' ');
  const exactText = exactButtonText(button);
  assert.ok(exactText.includes('occurs exactly') && exactText.includes('locked cells'));
  for (const symmetry of moves[0].visual.jointSymmetries) {
    assert.ok(nodes.some(node => node.tag === 'strong' && node.textContent.includes('Class ' + symmetry.classId)));
    assert.ok(!button.textContent.includes('Class '));
  }
  button.click();
  assert.ok(selected.visual.exactCounts.length);
}
console.log('Symmetrical Placement verified: exact multi-house counts, joint constraints, distinct effects, no cascading, and transformed proofs.');
