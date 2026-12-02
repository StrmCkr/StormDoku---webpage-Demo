const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'app-toy-math', 'exocet-core', 'app-exocet-search']) {
  require('../src/' + file);
}

const core = global.StormDoku;
const ui = global.StormDokuApp.exocetSearch;
const rows = [
  '124579 124689 124569 1267 1289 1269 45789 45789 3',
  '4579 4689 4569 367 389 369 45789 1 2',
  '1279 1289 3 127 4 5 789 789 6',
  '12459 3 12459 125 6 7 1459 2459 8',
  '6 1249 124579 8 125 124 3 24579 1479',
  '8 124 12457 9 1235 1234 14567 24567 147',
  '129 5 12689 4 129 1269 16789 3 179',
  '149 7 14689 1356 1359 1369 2 4689 149',
  '3 12469 12469 126 7 8 1469 469 5',
];
const candidates = rows.join(' ').split(' ').map(value => Array.from(value, Number));
const grid = candidates.map(values => values.length === 1 ? values[0] : 0);
const report = core.exocet.find(candidates, grid, { mode: 'Plain', maxResults: 240 });
const record = report.results.find(item => item.proofKind === 'plain-double'
  && item.components.some(component => component.base.join(',') === '37,46')
  && item.components.some(component => component.base.join(',') === '54,63'));
if (!record) throw new Error('reciprocal Double Exocet was not found');
if (record.coverProof) throw new Error('fixture must exercise the reciprocal fallback renderer');
const doubleDesc = ui.format(record, core);
assert.match(doubleDesc, /each chosen base digit must appear in its own target pair/);
assert.match(doubleDesc, /r3c1,r9c3 see every cell of r78c1; r3c2,r4c3 see every cell of r56c2/);
assert.match(doubleDesc, /8 assignments pass house matching and joint digit-template checks/);
assert.match(doubleDesc, /surviving target tuples \(r3c1,r9c3 \/ r3c2,r4c3\) \{14\/29, 24\/19, 19\/24, 29\/14\}/);
assert.match(doubleDesc, /r4c1,r9c2 see all four base cells, excluding \{1249\} used by the bases in every assignment/);
assert.equal(doubleDesc.split(' => ')[1], core.formatRemovals(record.eliminations));
const step = ui.stepFromRecord(record, candidates, grid, doubleDesc);
const preview = step.exocetPreview;
for (const cell of [37, 46, 54, 63]) {
  if (!preview.base.has(cell) || !preview.linkedAls.has(cell)) throw new Error('missing ALS base overlay at ' + cell);
}
for (const cell of [18, 74, 19, 29]) {
  if (!preview.targets.has(cell)) throw new Error('missing target overlay at ' + cell);
}
for (const cell of record.plainDoubleProof.sharedControlCells) {
  if (!preview.cross.has(cell) && !preview.placements.has(cell)) {
    throw new Error('missing shared-control overlay at ' + cell);
  }
}
if (![...preview.alsBaseShade.values()].length) throw new Error('missing separate ALS base shades');
console.log('Reciprocal Double Exocet graphics verified: bases, targets, shared controls, and placements are drawable.');

const linked = core.exocet.find(candidates, grid, {
  mode: 'Plain', includeLinkedTemplateNetworks: true, includeLinkedTemplateFootprint: true,
}).results.filter(item => item.proofKind === 'reciprocal-als-cover');
const double = linked.find(item => item.base.join() === '37,46,54,63');
assert.ok(double, 'The reciprocal Double must also have a verified ALS/AHS form');
assert.deepEqual(double.coverProof.covers.map(node => node.sector), [2, 3, 8]);
for (const cell of [27, 43, 52, 73]) {
  assert.ok(double.eliminations.some(item => item.cell === cell && item.digit === 4));
}
const quad = linked.find(item => [...item.base].sort((a, b) => a - b).join() === '37,44,46,53,54,62,63,71');
assert.ok(quad, 'Both extra column-nine ALSs must be tested together');
assert.match(quad.name, /^Quad Exocet/);
assert.ok(quad.eliminations.length > double.eliminations.length);
assert.ok(quad.eliminations.some(item => item.cell === 44 && item.digit === 7));
assert.ok(!linked.some(item => item.base.join() === '37,46,54,63,62'),
  'The lone r7c9 base supplies no new eliminations for these covers');
const quadDesc = ui.format(quad, core);
const quadStep = require('./exocet-render-harness').checkRendering(quad, candidates, grid);
const quadPreview = quadStep.exocetPreview;
assert.match(quadPreview.marks.get('53:7'), /^base-/);
assert.equal(quadPreview.alsBaseShade.size, 6);
assert.ok(quadPreview.linkedAhs.has(21), 'r3c4 is part of the AHS cover');
assert.equal(quadPreview.marks.get('21:7'), 'placement');
assert.ok(quadPreview.placements.has(21));
const quadRemovals = new Set(quadStep.elim.items.map(item => item.cell + ':' + item.digit));
for (const peer of core.peersOf(21)) if (!grid[peer] && candidates[peer].includes(7)) {
  assert.ok(quadRemovals.has(peer + ':7'), 'r3c4=7 must clear its peers');
}
assert.ok(quad.promotionPeerRemovals.some(item => item.cell === 3 && item.digit === 7));
assert.ok(quadDesc.includes(core.formatRemovals([...quad.eliminations, ...quad.promotionPeerRemovals])));
require('../src/app-promotion-controller');
const state = { puzzle: [...grid], cand: core.cloneCandidates(candidates), promotionQueue: [], promotedValues: Array(81).fill(0) };
const promotion = global.StormDokuApp.promotionController.create({ core, state });
const removed = core.applyEliminations(state.cand, quadStep.elim);
assert.deepEqual(state.cand[21], [7]);
assert.ok(promotion.queuePromotions(quadStep, removed).some(item => item.cell === 21 && item.digit === 7));
const appliedPreview = ui.stepFromRecord(quad, state.cand, grid, quadDesc, false);
assert.equal(appliedPreview.exocetPreview.marks.get('21:7'), 'placement');
assert.equal(appliedPreview.exocetApplicable, false);
assert.deepEqual(appliedPreview.elim.items, []);
assert.deepEqual(appliedPreview.placements, []);
console.log('Reciprocal ALS/AHS Double and Quad verified against the supplied candidate grid.');
