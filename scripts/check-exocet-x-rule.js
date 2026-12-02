const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) require('../src/' + file);
const core = global.StormDoku, app = global.StormDokuApp;
const { checkRendering } = require('./exocet-render-harness'), fixture = require('./exocet-x-rule-fixture');
const original = fixture.rows.join(' ').split(' ').map(value => [...value].map(Number));
const originalGrid = original.map(values => values.length === 1 ? values[0] : 0), originalGivens = core.decode(fixture.givens);
assert.deepEqual(originalGrid, originalGivens);
original.forEach((values, cell) => {
  if (!originalGrid[cell]) assert.deepEqual(values, [1,2,3,4,5,6,7,8,9].filter(digit => !core.peersOf(cell).some(peer => originalGivens[peer] === digit)),
    'Published example transcription must match its original clue grid');
});
const solved = core.solveDlx(originalGivens, 2); assert.equal(solved.count, 1);
const identity = Array.from({ length: 9 }, (_, index) => index);
const rows = [identity, [8,7,6,5,4,3,2,1,0], [3,5,4,7,6,8,2,0,1]];
const cols = [identity, [2,0,1,8,7,6,4,5,3], [6,8,7,3,4,5,1,2,0]];
const same = (a,b) => [...a].sort((x,y) => x-y).join(',') === [...b].sort((x,y) => x-y).join(',');
let searches = 0;
for (const rowMap of rows) for (const colMap of cols) for (const transpose of [false,true]) {
  const layout = app.toyMath.structuralPermutation(rowMap, colMap, transpose), relabel = digit => 10-digit;
  const marks = app.toyMath.mapCandidates(original.map(values => values.map(relabel)), layout);
  const grid = app.toyMath.mapValues(originalGrid.map(digit => digit ? relabel(digit) : 0), layout);
  const givens = app.toyMath.mapValues(originalGivens.map(digit => digit ? relabel(digit) : 0), layout);
  const witness = app.toyMath.mapValues(solved.solution.map(relabel), layout), before = JSON.stringify([marks,grid,givens]);
  const plain = core.exocet.find(marks, grid, { mode: 'JR', givens });
  const solve = core.solveDlx, count = core.countSolutionsDlx;
  core.solveDlx = core.countSolutionsDlx = () => { throw new Error('X-rule must not look up a solution'); };
  let report;
  try { report = core.exocet.find(marks, grid, { mode: 'JR', givens, includeUniqueness: true }); }
  finally { core.solveDlx = solve; core.countSolutionsDlx = count; }
  assert.deepEqual(report.results.filter(record => !record.requiresUnique), plain.results);
  const record = report.results.find(item => item.proofKind === 'x-rule' && same(item.base, fixture.base.map(cell => layout[cell])));
  assert.ok(record && record.requiresUnique && record.uniquenessArgument.compatibleAssignments > 0);
  const argument = record.uniquenessArgument;
  assert.equal(argument.xRegions.length, 2);
  for (const pair of fixture.pairs) assert.ok(argument.incompatiblePairs.some(actual => same(actual, pair.map(relabel))));
  for (const proof of argument.xRegions) {
    assert.ok(same(proof.region, fixture.region.map(cell => layout[cell])));
    assert.equal(proof.region.length, 16); assert.equal(proof.boxes.length, 4);
    assert.equal(proof.scaffold.length, 12); assert.equal(proof.scaffoldNodes.length, 6);
    assert.ok(proof.scaffoldNodes.every(cells => cells.length === 2));
    assert.equal(proof.clearCrossings.length, 6);
    assert.ok(proof.clearCrossings.every(cell => !marks[cell].some(digit => record.digits.includes(digit))));
    assert.equal(proof.givens.length, 4);
    assert.ok(proof.givens.every(item => givens[item.cell] === item.digit && proof.region.includes(item.cell)));
    for (const digit of proof.digits) {
      const cells = proof.givens.filter(item => item.digit === digit).map(item => item.cell);
      assert.equal(cells.length, 2);
      assert.notEqual(Math.floor(cells[0] / 27), Math.floor(cells[1] / 27));
      assert.notEqual(Math.floor(cells[0] % 9 / 3), Math.floor(cells[1] % 9 / 3));
    }
  }
  for (const expected of fixture.expected) assert.ok(record.eliminations.some(item => item.cell === layout[expected.cell] && item.digit === relabel(expected.digit)));
  for (const item of record.uniquenessOnlyEliminations || record.eliminations) {
    assert.notEqual(witness[item.cell], item.digit);
    assert.ok(!plain.results.some(other => other.eliminations.some(atom => atom.cell === item.cell && atom.digit === item.digit)));
  }
  assert.ok(record.ordinaryEliminations?.length, 'X-Rule proof must retain ordinary Exocet effects');
  const text = app.exocetSearch.format(record, core);
  assert.ok(text.includes('X-Rule') && text.includes('16-cell X-region') && text.includes('original givens') && text.includes('assuming a unique solution'));
  assert.equal((text.match(/16-cell X-region/g) || []).length, 1, 'Collate pair proofs using the same region');
  const step = checkRendering(record, marks, grid);
  assert.equal(step.exocetPreview.xRegion.size, 16); assert.equal(step.exocetPreview.xGivens.size, 6);
  for (const generic of report.results.filter(item => item.proofKind === 'uniqueness')) {
    const text = app.exocetSearch.format(generic, core);
    assert.ok(text.includes('Base-pair compatibility') && !text.includes('X-Rule'));
  }
  assert.equal(JSON.stringify([marks,grid,givens]), before);
  searches++;
}
const find = (givens, options = {}) => core.exocet.find(original, originalGrid, { mode: 'JR', includeUniqueness: true, givens, ...options });
assert.ok(!find(undefined).results.some(record => record.proofKind === 'x-rule'), 'No original givens means no X-rule fallback to solved values');
assert.ok(!find(Array(81).fill(0)).results.some(record => record.proofKind === 'x-rule'));
for (const clue of fixture.xGivens) {
  const givens = [...originalGivens]; givens[clue] = 0;
  const report = find(givens);
  for (const record of report.results.filter(item => item.proofKind === 'x-rule')) {
    assert.ok(!record.uniquenessArgument.xRegions.some(proof => proof.givens.some(item => item.cell === clue)));
    assert.ok(!record.eliminations.some(item => item.cell === 6 && item.digit === 7), 'A still-solved non-given must not restore the lost X proof');
  }
}
for (const variantSettings of [{ windoku: true }, { diagonal: true }]) {
  assert.ok(!find(originalGivens, { variantSettings }).results.some(record => record.requiresUnique));
}
assert.ok(!find(originalGivens, { includeUniqueness: false }).results.some(record => record.requiresUnique));
const normal = find(originalGivens).results.find(record => !record.requiresUnique);
const ctx = core.exocet.createContext(original, originalGrid), proofs = core.exocet.xRegionProofs(ctx, normal, originalGrid, originalGivens);
assert.equal(proofs.length, 2);
// Restoring a base candidate in an excluded crossing invalidates the 2x3 layout.
{
  const marks = original.map(values => [...values]), grid = [...originalGrid], givens = [...originalGivens];
  const cell = proofs[0].clearCrossings[0];
  marks[cell].push(1); grid[cell] = 0; givens[cell] = 0;
  assert.equal(core.exocet.xRegionProofs(core.exocet.createContext(marks, grid), normal, grid, givens).length, 0);
}
// Same-stack placements do not form opposite box diagonals, even with four clues.
{
  const givens = [...originalGivens], grid = [...originalGrid];
  for (const values of [givens,grid]) { values[64] = 0; values[63] = 7; values[75] = 2; }
  assert.equal(core.exocet.xRegionProofs(ctx, normal, grid, givens).length, 0);
}
assert.ok(find(originalGivens, { includePom: false }).results.some(record => record.proofKind === 'x-rule'), 'X-rule geometry is independent of POM');
console.log('X-rule verified: ' + searches + ' transformed published examples, original-given provenance, exact 16-cell regions and six two-cell nodes, negative controls, separate compatibility reports and four-view highlights.');
