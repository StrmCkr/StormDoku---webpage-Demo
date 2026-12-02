const assert = require('node:assert/strict');
global.window = global;
for (const file of ['browser-core', 'set-tools-core', 'ahs-core', 'app-toy-math', 'exocet-core',
  'app-exocet-search']) require(`../src/${file}`);
const core = global.StormDoku;
const rows = [
  '2569 159 125 4 12357 3567 127 12367 8',
  '7 1458 12458 12358 1235 3568 124 12346 9',
  '2468 148 3 1278 9 678 5 12467 12467',
  '2348 348 9 1378 6 378 12478 12478 5',
  '1 6 458 5789 457 2 3 4789 47',
  '23458 7 2458 13589 1345 3589 6 12489 124',
  '349 1349 6 2379 8 379 12479 5 12347',
  '34589 34589 4578 235679 2357 1 24789 24678 23467',
  '3589 2 1578 35679 357 4 1789 1678 1367',
];
const candidateGrid = rows.join(' ').split(' ').map(value => Array.from(value, Number));
const fixedGrid = candidateGrid.map(values => values.length === 1 ? values[0] : 0);
const report = core.exocet.find(candidateGrid, fixedGrid,
  { mode: 'Plain', maxResults: 120, includeLinkedTemplateFootprint: true,
    includeLinkedTemplateNetworks: true, maxLinkedAls: 3, maxLinkedTemplateNetworks: 12 });
const linked = report.results.find(record => record.proofKind === 'plain-double'
  && record.components.length === 2
  && record.eliminations.some(item => item.cell === 26 && item.digit === 1)
  && record.eliminations.some(item => item.cell === 33 && item.digit === 1));
assert.ok(linked, 'Double Exocet must include the shared reciprocal-control eliminations');
assert.equal(linked.plainDoubleProof.additionalEliminations.length, 43);
assert.ok(linked.plainDoubleProof.closedAhsNetwork);
assert.equal(linked.eliminations.length, 47);
assert.equal(linked.coverProof.houseCheckedRemovals.length, 13);
assert.deepEqual(linked.coverProof.covers.map(cover => cover.sector), [2, 3, 6]);
assert.ok(linked.components.every(component => !component.linkedNetwork),
  'a Double must keep its joint covers off its component records');
const { exocetPreview } = global.StormDokuApp.exocetSearch
  .stepFromRecord(linked, candidateGrid, fixedGrid, 'Double Exocet');
assert.deepEqual([...exocetPreview.linkedAls].sort((a, b) => a - b), [6, 15, 44, 53]);
assert.equal(exocetPreview.linkedAhs.size, 18);
assert.equal(exocetPreview.targets.size, 0);
assert.equal(exocetPreview.marks.get('18:2'), 'ahs');
assert.ok([...exocetPreview.marks.values()].every(role => ['base', 'base-1', 'ahs', 'placement'].includes(role)));
assert.equal(exocetPreview.alsBaseShade.size, 2);
const { coverProof, ...reciprocalDouble } = linked;
const { exocetPreview: reciprocalPreview } = require('./exocet-render-harness')
  .checkRendering(reciprocalDouble, candidateGrid, fixedGrid);
assert.deepEqual(reciprocalPreview.alsBaseShade, exocetPreview.alsBaseShade);
assert.ok([...reciprocalPreview.marks.values()].includes('base-1'));
// Exercise a closed-network preview where a cover includes two ALS cells.
const overlapNode = { atoms: [{ cell: 6, digit: 1 }] };
const overlapRecord = { ...linked, coverProof: { ...linked.coverProof,
  covers: [...linked.coverProof.covers, overlapNode] } };
const ui = global.StormDokuApp.exocetSearch;
const overlap = ui.stepFromRecord(overlapRecord, candidateGrid, fixedGrid, 'Double Exocet').exocetPreview;
assert.ok(overlap.base.has(6) && overlap.linkedAhs.has(6));
const shade = overlap.alsBaseShade.get(6);
const baseRole = shade ? 'base-' + shade : 'base';
assert.equal(overlap.marks.get('6:1'), baseRole);
assert.ok(overlap.coverMarks.has('6:1'));
const classes = new Set();
const mark = { classList: { add: name => classes.add(name) } };
assert.equal(ui.markPreview(mark, overlap, '6:1', true), false);
ui.markPreview(mark, overlap, '6:1', false);
assert.deepEqual([...classes], ['exocet-' + baseRole + '-digit', 'exocet-base-cover-digit']);

const rows1689 = [
  '367 3467 3678 12678 9 12478 168 5 12468',
  '5679 1 6789 2678 24578 2478 689 3 24689',
  '569 456 2 3 458 148 7 14689 14689',
  '12369 236 4 5 238 12389 13689 7 13689',
  '8 3567 13679 179 347 13479 2 169 13569',
  '123579 2357 1379 12789 2378 6 4 189 13589',
  '23467 9 367 278 1 23578 3568 2468 3468',
  '12347 8 137 279 6 23579 1359 1249 1349',
  '1236 236 5 4 238 2389 13689 12689 7',
];
const candidates1689 = rows1689.join(' ').split(' ').map(value => Array.from(value, Number));
const grid1689 = candidates1689.map(values => values.length === 1 ? values[0] : 0);
const report1689 = core.exocet.find(candidates1689, grid1689, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true });
const singles1689 = report1689.results.filter(record => record.base.join() === '6,15');
assert.equal(singles1689.length, 1, 'only the independently verified single should appear');
const single1689 = singles1689[0];
assert.deepEqual(single1689.coverProof.covers.map(cover => cover.sector), [2, 3, 8]);
assert.deepEqual(single1689.eliminations, [{ cell: 35, digit: 3 }, { cell: 79, digit: 2 }]);
assert.match(ui.format(single1689, core), /r3c125689 \+ r4c125679 \+ r9c125678/);
const double1689 = report1689.results.find(record => record.plainDoubleProof?.closedAhsNetwork
  && record.components.some(component => component.base.join() === '6,15'));
assert.ok(double1689, 'the closed Double should still appear');
assert.deepEqual(double1689.plainDoubleProof.closedAhsNetwork.nodes.map(node => node.sector), [2, 3, 15]);
assert.ok(double1689.components.every(component => !component.linkedNetwork));
assert.equal(double1689.eliminations.length, 49);
assert.equal(double1689.coverProof.houseCheckedRemovals.length, 49);
assert.match(ui.format(double1689, core), /AHS covers \{1689\}: r3c125689 \+ r4c125679 \+ r124789c7; house matching/);
const { checkRendering } = require('./exocet-render-harness');
checkRendering(linked, candidateGrid, fixedGrid);
checkRendering(double1689, candidates1689, grid1689);

const rows1234 = [
  '9 8 12345 7 1234 234 6 1234 145',
  '7 1235 12345 1234 123468 23468 1348 9 1458',
  '1234 123 6 12349 5 23489 13478 12348 1478',
  '12568 4 125 129 12679 25679 1789 18 3',
  '135 1359 7 8 1349 3459 2 6 149',
  '12368 12369 123 12349 1234679 234679 5 148 14789',
  '134 137 9 6 3478 3478 1348 5 2',
  '12346 1236 8 5 2349 2349 1349 7 1469',
  '23456 23567 2345 2349 234789 1 3489 348 4689',
];
const candidates1234 = rows1234.join(' ').split(' ').map(value => Array.from(value, Number));
const grid1234 = candidates1234.map(values => values.length === 1 ? values[0] : 0);
const report1234 = core.exocet.find(candidates1234, grid1234, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true });
const doubles1234 = report1234.results.filter(record => record.base.slice().sort((a, b) => a - b).join() === '4,5,18,19');
assert.equal(doubles1234.length, 1);
const double1234 = doubles1234[0];
assert.equal(double1234.proofKind, 'two-als-cover-double');
assert.equal(double1234.legalAssignments, 20);
assert.deepEqual(double1234.coverProof.covers.map(cover => cover.sector), [11, 12, 16]);
for (const [cell, digit] of [[2,5],[21,9],[23,8]]) {
  assert.ok(double1234.placements.some(item => item.cell === cell && item.digit === digit));
}
const double1234Text = ui.format(double1234, core);
assert.match(double1234Text, /Double Exocet · ALS\/AHS DOF: ALS DOF 2: r3c12 \{1234\} \+ ALS DOF 2: r1c56 \{1234\}/);
assert.match(double1234Text, /r12469c3 \+ r23469c4 \+ r13469c8; house matching for r3c8<>4, r3c6<>9/);
assert.doesNotMatch(double1234Text, /Twin|Targets|Bi Bi/);
const double1234Preview = checkRendering(double1234, candidates1234, grid1234);
assert.equal(double1234Preview.exocetPreview.base.size, 4);
assert.equal(double1234Preview.exocetPreview.linkedAhs.size, 15);
console.log(JSON.stringify({
  reproduced: true,
  componentCount: linked.components.length,
  componentEliminations: linked.components.flatMap(component => component.eliminations),
  linkedNetworkCount: report.results.filter(record => record.proofKind === 'linked-network').length,
  sharedLinkedEliminations: linked.plainDoubleProof.additionalEliminations,
}, null, 2));
