const assert = require('node:assert/strict');
global.window = global;
require('../src/browser-core');
for (const file of ['set-tools-core','pom-core','als-core','als-dof-core','hydra-core','als-link-core',
  'ahs-core','ahs-link-core','subset-report-core','mini-sectors-core','strong-link-core','chain-core',
  'alc-core','ahs-xy-core','ahs-dof-core']) require(`../src/${file}`);
require('../src/exocet-core');
require('../src/app-exocet-search');

const core = global.StormDoku;
const grid = Array.from('000000003001005600090040070000009050700050008050402000080020090003500100600000000', Number);
const candidates = grid.map((value, cell) => value ? [] : [1, 2, 3, 4, 5, 6, 7, 8, 9]
  .filter(digit => core.UNITS.every(unit => !unit.includes(cell) || unit.every(peer => grid[peer] !== digit))));
const before = JSON.stringify(candidates);
const oldSolve = core.solveDlx;
core.solveDlx = () => { throw new Error('Plain Exocet used a solution'); };
let report;
try {
  report = core.exocet.find(candidates, grid, { mode: 'Plain',
    includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true, maxPlainChecks: 1 });
}
finally { core.solveDlx = oldSolve; }
assert.equal(report.mode, 'Plain');
const record = report.results.find(result => result.base.join() === '39,41' && result.targets.join() === '28,52');
assert.ok(record, 'standalone r5c46 Exocet is missing');
assert.equal(record.proofKind, 'als-ahs-cover', 'search must derive the targets from the covers');
const step = global.StormDokuApp.exocetSearch.stepFromRecord(record, candidates, grid, 'Exocet');
assert.deepEqual(step.elim.items, [{ cell: 28, digit: 2 }, { cell: 28, digit: 4 }]);
assert.deepEqual([...step.exocetPreview.base], [39, 41]);
assert.deepEqual([...step.exocetPreview.targets], [28, 52]);
assert.deepEqual(record.coverProof.covers.map(cover => cover.sector), [10, 13, 16]);
assert.equal(global.StormDokuApp.exocetSearch.format(record, core),
  'Exocet · ALS/AHS DOF: ALS DOF 1: r5c46 {136}; AHS DOF {136}: r12459c2 + r124689c5 + r15689c8 => r4c2<>24');
const expectedCoverCells = [1, 4, 7, 10, 13, 28, 31, 37, 43, 49, 52, 67, 70, 73, 76, 79];
assert.deepEqual([...step.exocetPreview.linkedAhs].sort((a, b) => a - b), expectedCoverCells);
assert.equal(step.exocetPreview.marks.get('1:6'), 'ahs');
assert.equal(step.exocetPreview.marks.get('39:1'), 'base');
assert.ok(![...step.exocetPreview.marks.values()].includes('template'));
const doubles = report.results.filter(result => result.proofKind === 'mixed-base-double');
assert.deepEqual(doubles.map(result => result.coverProof.extraAhs.map(node => node.sector)), [[2], [6]]);
const doubleProofs = [
  ['r3c134679', 'r4c2<>24, r9c467<>3, r5c78<>3, r26c1<>3'],
  ['r7c145679', 'r4c2<>24, r1c346<>6, r5c23<>6, r48c9<>6'],
];
for (const [index, result] of doubles.entries()) {
  const [footprint, removals] = doubleProofs[index];
  const desc = global.StormDokuApp.exocetSearch.format(result, core);
  assert.equal(desc, 'Almost Exocet · ALS/AHS DOF: ALS DOF 1: r5c46 {136}'
    + '; AHS covers {136}: r12459c2 + r124689c5 + r15689c8; Almost cover: AHS DOF 2: '
    + footprint + ' {1236} => ' + removals);
  const preview = global.StormDokuApp.exocetSearch.stepFromRecord(result, candidates, grid, desc);
  assert.equal(preview.elim.items.length, 9);
  assert.equal(result.eliminations.filter(item => result.digits.includes(item.digit)).length, 7);
  assert.equal(result.coverProof.covers, record.coverProof.covers);
  assert.deepEqual(preview.exocetPreview.base, new Set([39, 41]));
  for (const { cell, digit } of result.coverProof.extraAhs[0].atoms) {
    assert.ok(preview.exocetPreview.linkedAhs.has(cell));
    if (!grid[cell]) assert.equal(preview.exocetPreview.marks.get(cell + ':' + digit), 'ahs');
  }
  assert.equal(preview.exocetPreview.marks.get('1:6'), 'ahs');
}
const triples = report.results.filter(result => result.proofKind === 'mixed-base-cover');
assert.equal(triples.length, 1, 'equivalent mixed proofs should appear once');
const triple = triples[0];
assert.equal(triple.legalAssignments, 193);
assert.deepEqual(triple.coverProof.extraAhs.map(node => [node.sector, node.digits.join(''), node.dof]),
  [[2, '1236', 2], [6, '1236', 2]]);
const tripleText = global.StormDokuApp.exocetSearch.format(triple, core);
assert.equal(tripleText,
  'Almost Almost Exocet · ALS/AHS DOF: ALS DOF 1: r5c46 {136}; AHS covers {136}: r12459c2 + r124689c5 + r15689c8'
  + '; Almost cover: AHS DOF 2: r3c134679 {1236}; Almost cover: AHS DOF 2: r7c145679 {1236}'
  + ' => r4c2<>24, r9c467<>3, r5c78<>3, r26c1<>3, r1c346<>6, r5c23<>6, r48c9<>6');
const tripleStep = global.StormDokuApp.exocetSearch.stepFromRecord(triple, candidates, grid, tripleText);
assert.equal(triple.eliminations.length, 16);
const tripleExpectedItems = new Set(triple.eliminations.map(item => item.cell + ':' + item.digit));
for (const { cell, digit } of triple.placements || []) for (const other of candidates[cell]) {
  if (other !== digit) tripleExpectedItems.add(cell + ':' + other);
}
assert.deepEqual(new Set(tripleStep.elim.items.map(item => item.cell + ':' + item.digit)), tripleExpectedItems);
assert.equal(triple.eliminations.filter(item => triple.digits.includes(item.digit)).length, 14);
assert.equal(triple.coverProof.covers, record.coverProof.covers);
assert.equal(tripleStep.exocetPreview.marks.get('1:6'), 'ahs');
assert.deepEqual([...tripleStep.exocetPreview.linkedAls], [39, 41]);
assert.deepEqual(tripleStep.exocetPreview.base, new Set([39, 41]));
for (const node of triple.coverProof.extraAhs) for (const { cell, digit } of node.atoms) {
  assert.ok(tripleStep.exocetPreview.linkedAhs.has(cell));
  if (!grid[cell]) assert.equal(tripleStep.exocetPreview.marks.get(cell + ':' + digit), 'ahs');
}
assert.equal(tripleStep.exocetPreview.marks.get('39:1'), 'base');
assert.equal(tripleStep.exocetPreview.marks.get('1:6'), 'ahs');
assert.equal(JSON.stringify(candidates), before, 'plain search mutated candidates');
console.log('Plain Exocet verified: Champagne-style Bi Bi certificate, eliminations, no solution access and no mutation.');

// Each base-and-target result on this grid is subsumed by a single verified cover proof.
const redundantRows = [
  '679 24 3 69 1 468 78 269 5',
  '1569 8 24 7 4569 3456 2369 12369 1269',
  '15679 16 1579 3569 2 3568 4 1369 78',
  '35678 346 4578 23569 5689 23567 1 2469 24679',
  '13567 9 157 4 56 123567 2567 8 267',
  '2 146 14578 1569 5689 1567 5679 469 3',
  '4 7 6 12 3 12 89 5 89',
  '13 5 12 8 7 9 236 12346 1246',
  '89 123 89 56 456 456 23 7 12',
];
const imported = core.parse729Data(redundantRows.join('\n'));
assert.ok(imported.valid);
const deduped = core.exocet.find(imported.candidates, imported.grid, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true });
assert.ok(deduped.results.length);
assert.ok(deduped.results.every(record => record.coverProof), 'redundant target-only proofs should be hidden');
for (const [base, expected] of [
  ['63,65', ['16:6', '16:9', '41:5', '41:6', '41:7']],
  ['78,80', ['16:2', '16:6', '16:9', '41:5', '41:6', '41:7']],
]) {
  assert.ok(deduped.results.some(record => record.proofKind === 'als-ahs-cover' && record.base.join() === base
    && expected.every(atom => record.eliminations.some(item => item.cell + ':' + item.digit === atom))),
  'one actual cover proof must retain each group of removals');
}
const placingSingle = deduped.results.find(record => record.proofKind === 'als-ahs-cover'
  && record.base.join() === '63,65' && record.coverProof.covers.map(node => node.sector).join() === '1,4,8');
assert.ok(placingSingle);
const expectedPlacements = [114, 161, 172, 412, 591, 631, 652, 733, 782, 801];
const placementKeys = items => items.map(({ cell, digit }) => cell * 10 + digit).sort((a, b) => a - b);
assert.deepEqual(placementKeys(placingSingle.placements), expectedPlacements);
const singleText = global.StormDokuApp.exocetSearch.format(placingSingle, core);
assert.equal(singleText.split(' => ')[1], core.formatRemovals(placingSingle.eliminations));
const { checkRendering } = require('./exocet-render-harness');
const placingStep = checkRendering(placingSingle, imported.candidates, imported.grid);
assert.deepEqual(placementKeys(placingStep.placements), expectedPlacements);
assert.deepEqual([...placingStep.exocetPreview.placements].sort((a, b) => a - b),
  [11,16,17,41,63,65,73,78,80]);
assert.notEqual(placingStep.exocetPreview.marks.get('59:1'), 'placement');
assert.ok(placingStep.elim.items.some(item => item.cell === 59 && item.digit === 2));
require('../src/app-promotion-controller');
const state = { puzzle: imported.grid, cand: core.cloneCandidates(imported.candidates) };
core.applyEliminations(state.cand, placingStep.elim);
const controller = global.StormDokuApp.promotionController.create({ core, state });
assert.deepEqual(placementKeys(controller.queuePromotions(placingStep, [])), expectedPlacements);

// Prefer the verified Almost cover drawing when it proves the same
// r1c1 removal as the bare base/target result.
const coverExample = [
  '689 1 2 469 7 4689 3 5 89',
  '3 589 569 2 69 1 4 89 7',
  '4 789 79 5 3 89 2 1 6',
  '2 59 359 3469 169 4569 589 7 1589',
  '1 6 3579 379 8 579 59 4 2',
  '579 4 8 79 129 2579 6 3 159',
  '5679 3 1 8 269 2679 579 69 4',
  '6789 2 4 1 5 679 789 689 3',
  '56789 5789 5679 679 4 3 1 2 589',
];
const coverMarks = coverExample.join(' ').split(' ').map(values => Array.from(values, Number));
const coverGrid = coverMarks.map(values => values.length === 1 ? values[0] : 0);
const coverReport = core.exocet.find(coverMarks, coverGrid, {
  mode: 'Plain', includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true,
});
const sameMove = coverReport.results.filter(result => result.base.join() === '0,8'
  && result.eliminations.length === 1 && result.eliminations[0].cell === 0 && result.eliminations[0].digit === 9);
assert.equal(sameMove.length, 1);
assert.equal(sameMove[0].name, 'Almost Almost Exocet · ALS/AHS DOF');
assert.ok(!coverReport.results.some(result => result.proofKind === 'als-base-target'
  && result.base.join() === '13,23' && result.targets.join() === '0,8'
  && result.eliminations.length === 1 && result.eliminations[0].cell === 0 && result.eliminations[0].digit === 9),
  'The swapped base/target view duplicates the drawn ALS/AHS move');
assert.deepEqual(sameMove[0].coverProof.covers.map(node => node.sector), [10, 13, 15]);
assert.deepEqual(sameMove[0].coverProof.extraAhs.map(node => node.sector), [1, 2]);
const coverStep = checkRendering(sameMove[0], coverMarks, coverGrid);
assert.deepEqual(coverStep.exocetPreview.linkedAhs, new Set([
  ...sameMove[0].coverProof.covers, ...sameMove[0].coverProof.extraAhs,
].flatMap(node => [...(node.atoms || []), ...(node.fixed || [])].map(item => item.cell))));
assert.equal(coverStep.exocetPreview.marks.get('23:8'), 'ahs');
assert.equal(coverStep.exocetPreview.marks.get('0:6'), 'base');
assert.deepEqual(coverStep.elim.items, [{ cell: 0, digit: 9 }]);
console.log('Almost cover proof retained in place of the duplicate base/target Exocet.');
