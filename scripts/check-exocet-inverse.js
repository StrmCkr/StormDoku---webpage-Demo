const assert = require('node:assert/strict');
const vm = require('node:vm');
global.window = global;
for (const file of ['browser-core', 'set-tools-core', 'ahs-core', 'als-core', 'app-toy-math', 'exocet-core', 'app-exocet-search', 'search-worker-source']) require('../src/' + file);
const core = global.StormDoku;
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
const messages = [];
const self = { postMessage: message => messages.push(JSON.parse(JSON.stringify(message))) };
const worker = vm.createContext({ self });
vm.runInContext(global.StormDokuSearchWorkerSource, worker);
worker.StormDoku.solveDlx = worker.StormDoku.countSolutionsDlx = () => {
  throw new Error('Inverse Exocet must use pencilmarks');
};
self.onmessage({ data: { id: 1, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: candidates, grid } } });
const response = messages.find(message => message.id === 1 && message.type !== 'progress');
assert.ok(response?.result, JSON.stringify(response));
const report = response.result;
const digits = [1, 2, 4, 9];
const controllingAhs = [{ sector: 3, cells: [27, 29, 30, 33, 34], digits, dof: 1 }];
const alsCovers = [[37, 46], [54, 63], [37, 41]].map(cells => ({ cells, digits, dof: 2 }));
assert.ok(!report.results.some(item => item.inverseProof.controllingAhs.length === 1
  && item.inverseProof.controllingAhs[0].sector === 3
  && item.inverseProof.alsCovers.length === 3
  && alsCovers.every(node => item.inverseProof.alsCovers.some(other => other.cells.join() === node.cells.join()))),
  'An unrelated ALS must not inherit reciprocal Double eliminations');

// Old records carried support from the forward Double. Preview rendering
// must ignore those atoms even if a caller supplies such a record.
const previewRecord = {
  mode: 'Inverse', name: 'Inverse Exocet', proofKind: 'inverse-exocet', digits,
  base: [37, 46, 54, 63, 41], targets: [], sCells: [], companions: [], spoilers: [],
  legalAssignments: 8, eliminations: [], placements: [],
  support: [{ cell: 18, digit: 1 }, { cell: 19, digit: 2 }, { cell: 73, digit: 4 }, { cell: 73, digit: 9 }],
  inverseProof: { controllingAhs, alsCovers },
};
const ui = global.StormDokuApp.exocetSearch;
const text = ui.format(previewRecord, core);
assert.match(text, /controls \{AHS DOF 1: .*\}; covers \{ALS DOF 2:/);
const { exocetPreview: preview } = ui.stepFromRecord(previewRecord, candidates, grid, text);
for (const atom of ['18:1', '19:2', '73:4', '73:9']) assert.ok(!preview.marks.has(atom), atom);
assert.deepEqual([...preview.linkedAhs], controllingAhs[0].cells);
assert.equal(preview.marks.get('27:1'), 'ahs');
assert.equal(preview.marks.get('41:1'), 'base-2');
assert.equal(preview.alsBaseShade.get(41), 2);
console.log('Inverse Exocet rejects the mislabeled proof and draws only the listed nodes.');

const inverse = report.results.find(record => record.inverseProof.controllingAhs.map(node => node.sector).join() === '2,3,8'
  && record.inverseProof.alsCovers.map(node => node.cells.join()).join('|') === '37,46|54,63|44,53|62,71');
assert.ok(inverse, 'The worker must find the independently certified inverse');
assert.equal(inverse.name, 'Almost Triple Inverse Exocet');
assert.equal(inverse.legalAssignments, 8);
// The current full inverse support footprint certifies 87 removals. The old
// 78-count expectation predated the additional supported peer eliminations.
assert.equal(inverse.eliminations.length, 87);
assert.ok(inverse.eliminations.some(item => item.cell === 44 && item.digit === 7));
assert.ok(inverse.eliminations.some(item => item.cell === 53 && item.digit === 7));
assert.ok(inverse.placements.some(item => item.cell === 62 && item.digit === 7));
const eureka = ui.format(inverse, core);
for (const node of [...inverse.inverseProof.controllingAhs, ...inverse.inverseProof.alsCovers]) {
  assert.ok(eureka.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
}
const drawn = require('./exocet-render-harness').checkRendering(inverse, candidates, grid).exocetPreview;
assert.deepEqual(drawn.linkedAhs, new Set(inverse.inverseProof.controllingAhs.flatMap(node => node.cells)));
assert.deepEqual(drawn.linkedAls, new Set(inverse.inverseProof.alsCovers.flatMap(node => node.cells)));
assert.equal(drawn.marks.get('62:7'), 'placement');
assert.ok(!drawn.marks.has('0:1'), 'An off-network elimination must not inherit a proof colour');
console.log('Almost Triple Inverse Exocet verified through the worker, Eureka and all board views.');

// Synthetic pencilmarks retaining a complete valid Sudoku. The sparse
// restrictions isolate one AHS and three ALSs, without a forward result.
const blank = Array(81).fill(0);
const marks = blank.map(() => [1, 2, 3, 4, 5, 6, 7, 8, 9]);
const layout = {
  0: '12345689', 1: '12356789', 2: '35689', 3: '23456789', 4: '12345689',
  5: '35689', 6: '23456789', 7: '12345689', 8: '35689',
  9: '14', 18: '147', 21: '17', 22: '27', 16: '1247', 24: '247',
};
for (const [cell, values] of Object.entries(layout)) marks[cell] = Array.from(values, Number);
const completion = Array.from('123456789456789123789123456231564897564897231897231564312645978645978312978312645', Number);
assert.ok(completion.every((digit, cell) => marks[cell].includes(digit)));
assert.ok(core.UNITS.every(unit => new Set(unit.map(cell => completion[cell])).size === 9));
const direct = core.exocet.find(marks, blank, { mode: 'Inverse', includeForwardSeeds: false }).results;
assert.equal(direct.length, 1);
const [plainInverse] = direct;
assert.equal(plainInverse.name, 'Inverse Exocet');
assert.deepEqual(plainInverse.eliminations, [{ cell: 7, digit: 4 }]);
assert.equal(plainInverse.legalAssignments, 101);
const { controllingAhs: controls, alsCovers: covers } = plainInverse.inverseProof;
assert.deepEqual(controls.map(node => node.cells), [[0, 1, 3, 4, 6, 7]]);
assert.deepEqual(covers.map(node => node.cells), [[9, 18], [21, 22], [16, 24]]);

// Independently search for a witness with r1c8=4. The assumption is
// impossible with all four nodes and possible with any one node removed.
const shareHouse = (a, b) => core.UNITS.some(unit => unit.includes(a) && unit.includes(b));
function hasWitness(nodes, ahs, domains, assumption) {
  const tasks = nodes.flatMap(node => ahs.includes(node)
    ? node.digits.map(digit => node.cells.filter(cell => domains[cell].includes(digit)).map(cell => ({ cell, digit })))
    : node.cells.map(cell => domains[cell].map(digit => ({ cell, digit }))));
  const placed = [assumption];
  function visit(index) {
    if (index === tasks.length) return true;
    for (const atom of tasks[index]) {
      if (placed.some(other => atom.cell === other.cell ? atom.digit !== other.digit
        : atom.digit === other.digit && shareHouse(atom.cell, other.cell))) continue;
      placed.push(atom);
      if (visit(index + 1)) return true;
      placed.pop();
    }
    return false;
  }
  return visit(0);
}
const nodes = [...controls, ...covers];
const assumption = { cell: 7, digit: 4 };
assert.equal(hasWitness(nodes, controls, marks, assumption), false);
for (const node of nodes) assert.equal(hasWitness(nodes.filter(other => other !== node), controls, marks, assumption), true);
for (const [id, mode] of [[2, 'Plain'], [3, 'Inverse']]) {
  self.onmessage({ data: { id, type: 'exocet', payload: { mode, candidateGrid: marks, grid: blank,
    includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true } } });
}
assert.deepEqual(messages.find(message => message.id === 2 && message.result)?.result.results, []);
const workerPlainInverse = messages.find(message => message.id === 3 && message.result)?.result.results[0];
assert.deepEqual(workerPlainInverse, plainInverse);
const directText = ui.format(workerPlainInverse, core);
for (const node of nodes) assert.ok(directText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.match(directText, /=> r1c8<>4$/);
const directPreview = require('./exocet-render-harness').checkRendering(workerPlainInverse, marks, blank).exocetPreview;
assert.deepEqual([...directPreview.linkedAhs], controls[0].cells);
assert.deepEqual([...directPreview.linkedAls], covers.flatMap(node => node.cells));
assert.equal(directPreview.marks.get('1:7'), 'ahs');
assert.equal(directPreview.marks.get('22:2'), 'base-1');
assert.equal(directPreview.marks.get('24:4'), 'base-2');
console.log('Plain Inverse Exocet verified independently and through the worker, Eureka and all board views.');

// Constructed candidate grid with a compatible completion and two
// parallel AHS controls. The second shares cells with two ALS covers.
const doubleMarks = blank.map(() => [1, 2, 3, 4, 5, 6, 7, 8, 9]);
const doubleRows = [
  '12356789 123456789 35689 345689 12345689 35689 23456789 123456789 35689',
  '147 35689 123456789 23456789 35689 35689 123456789 124 123456789',
];
doubleRows.join(' ').split(' ').forEach((value, cell) => { doubleMarks[cell] = Array.from(value, Number); });
for (const [cell, values] of [[18, '1247'], [21, '14'], [22, '124'], [24, '124']]) {
  doubleMarks[cell] = Array.from(values, Number);
}
assert.ok(completion.every((digit, cell) => doubleMarks[cell].includes(digit)));
const doubleDirect = core.exocet.find(doubleMarks, blank, { mode: 'Inverse', includeForwardSeeds: false }).results;
const double = doubleDirect.find(record => record.name === 'Double Inverse Exocet');
assert.ok(double);
assert.equal(double.legalAssignments, 76);
const doubleControls = double.inverseProof.controllingAhs;
const doubleCovers = double.inverseProof.alsCovers;
assert.deepEqual(doubleControls.map(node => node.cells), [[0, 1, 3, 4, 6, 7], [9, 11, 12, 15, 16, 17]]);
assert.deepEqual(doubleCovers.map(node => node.cells), [[9, 18], [21, 22], [16, 24]]);
const expected = [7, 17, 97, 117, 122, 123, 124, 125, 126, 128, 129, 157, 177, 181, 182, 184];
assert.deepEqual(double.eliminations.map(item => item.cell * 10 + item.digit), expected);
assert.deepEqual(double.placements, [{ cell: 12, digit: 7 }, { cell: 18, digit: 7 }]);
const doubleNodes = [...doubleControls, ...doubleCovers];
for (const elimination of double.eliminations) {
  assert.equal(hasWitness(doubleNodes, doubleControls, doubleMarks, elimination), false);
}
for (const node of doubleNodes) {
  assert.equal(hasWitness(doubleNodes.filter(other => other !== node), doubleControls, doubleMarks,
    { cell: 12, digit: 2 }), true, 'Every node contributes to r2c4<>2');
}
assert.deepEqual(core.exocet.find(doubleMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 4, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: doubleMarks, grid: blank } } });
const workerDouble = messages.find(message => message.id === 4 && message.result)?.result.results
  .find(record => record.name === 'Double Inverse Exocet');
assert.deepEqual(workerDouble, double);
const doubleText = ui.format(workerDouble, core);
for (const node of doubleNodes) assert.ok(doubleText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(doubleText.split(' => ')[1], core.formatRemovals(double.eliminations));
const doublePreview = require('./exocet-render-harness').checkRendering(workerDouble, doubleMarks, blank).exocetPreview;
assert.deepEqual([...doublePreview.linkedAhs], doubleControls.flatMap(node => node.cells));
assert.deepEqual([...doublePreview.linkedAls], doubleCovers.flatMap(node => node.cells));
for (const atom of ['9:1', '16:2']) assert.ok(doublePreview.coverMarks.has(atom) && /^base/.test(doublePreview.marks.get(atom)));
console.log('Double Inverse Exocet verified independently and through the worker, Eureka and all board views.');

// Three AHS controls occupy one band. All three ALS covers share
// cells with the controls, so coincident candidate atoms must agree.
const tripleMarks = blank.map(() => [1, 2, 3, 4, 5, 6, 7, 8, 9]);
const tripleRows = [
  '12356789 12356789 35689 123456789 35689 13456789 2356789 35689 23456789',
  '147 35689 13456789 147 35689 35689 1247 123456789 123456789',
  '147 1345689 35689 1235689 1247 35689 247 35689 13456789',
];
tripleRows.join(' ').split(' ').forEach((value, cell) => { tripleMarks[cell] = Array.from(value, Number); });
assert.ok(completion.every((digit, cell) => tripleMarks[cell].includes(digit)));
const triple = core.exocet.find(tripleMarks, blank, { mode: 'Inverse', includeForwardSeeds: false }).results
  .find(record => record.name === 'Triple Inverse Exocet');
assert.ok(triple);
assert.equal(triple.legalAssignments, 280);
const tripleControls = triple.inverseProof.controllingAhs;
const tripleCovers = triple.inverseProof.alsCovers;
assert.deepEqual(tripleControls.map(node => node.cells), [[0, 1, 3, 5, 6, 8], [9, 11, 12, 15, 16, 17], [18, 19, 21, 22, 24, 26]]);
assert.deepEqual(tripleCovers.map(node => node.cells), [[9, 18], [12, 22], [15, 24]]);
assert.deepEqual(triple.eliminations.map(item => item.cell * 10 + item.digit), [32, 62, 82, 227, 242]);
const tripleNodes = [...tripleControls, ...tripleCovers];
for (const removal of triple.eliminations) {
  assert.equal(hasWitness(tripleNodes, tripleControls, tripleMarks, removal), false);
}
for (const node of tripleNodes) {
  const remaining = tripleNodes.filter(other => other !== node);
  assert.ok(triple.eliminations.some(removal => hasWitness(remaining, tripleControls, tripleMarks, removal)),
    'Each of the six sets is necessary for at least one of the removals');
}
assert.deepEqual(core.exocet.find(tripleMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 5, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: tripleMarks, grid: blank } } });
const workerTriple = messages.find(message => message.id === 5 && message.result)?.result.results
  .find(record => record.name === 'Triple Inverse Exocet');
assert.deepEqual(workerTriple, triple);
const tripleText = ui.format(workerTriple, core);
for (const node of tripleNodes) assert.ok(tripleText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(tripleText.split(' => ')[1], core.formatRemovals(triple.eliminations));
const triplePreview = require('./exocet-render-harness').checkRendering(workerTriple, tripleMarks, blank).exocetPreview;
assert.deepEqual([...triplePreview.linkedAhs], tripleControls.flatMap(node => node.cells));
assert.deepEqual([...triplePreview.linkedAls], tripleCovers.flatMap(node => node.cells));
for (const atom of ['9:1', '12:1', '15:1']) {
  assert.ok(triplePreview.coverMarks.has(atom) && /^base/.test(triplePreview.marks.get(atom)));
}
console.log('Triple Inverse Exocet verified independently and through the worker, Eureka and all board views.');

// A fourth control in another band supplies an additional removal on the
// same three ALS covers. Its footprint has no overlap with the cover cells.
const quadMarks = core.cloneCandidates(tripleMarks);
const fourthRow = '12356789 12356789 12356789 35689 12345689 35689 35689 12356789 123456789';
fourthRow.split(' ').forEach((value, offset) => { quadMarks[54 + offset] = Array.from(value, Number); });
assert.ok(completion.every((digit, cell) => quadMarks[cell].includes(digit)));
const quad = core.exocet.find(quadMarks, blank, { mode: 'Inverse', includeForwardSeeds: false }).results
  .find(record => record.name === 'Quad Inverse Exocet');
assert.ok(quad);
assert.equal(quad.legalAssignments, 8018);
const quadControls = quad.inverseProof.controllingAhs;
const quadCovers = quad.inverseProof.alsCovers;
assert.deepEqual(quadControls.map(node => node.sector), [0, 1, 2, 6]);
assert.deepEqual(quadControls[3].cells, [54, 55, 56, 58, 61, 62]);
assert.deepEqual(quadCovers.map(node => node.cells), [[9, 18], [12, 22], [15, 24]]);
assert.deepEqual(quad.eliminations.map(item => item.cell * 10 + item.digit), [32, 62, 82, 224, 227, 242]);
const quadNodes = [...quadControls, ...quadCovers];
for (const removal of quad.eliminations) {
  assert.equal(hasWitness(quadNodes, quadControls, quadMarks, removal), false);
}
for (const node of quadNodes) {
  const remaining = quadNodes.filter(other => other !== node);
  assert.ok(quad.eliminations.some(removal => hasWitness(remaining, quadControls, quadMarks, removal)),
    'Each of the seven sets contributes to at least one removal');
}
assert.equal(hasWitness(quadNodes.filter(node => node !== quadControls[3]), quadControls, quadMarks,
  { cell: 22, digit: 4 }), true, 'The extra r3c5<>4 requires the fourth control');
assert.deepEqual(core.exocet.find(quadMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 6, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: quadMarks, grid: blank } } });
const workerQuad = messages.find(message => message.id === 6 && message.result)?.result.results
  .find(record => record.name === 'Quad Inverse Exocet');
assert.deepEqual(workerQuad, quad);
const quadText = ui.format(workerQuad, core);
for (const node of quadNodes) assert.ok(quadText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(quadText.split(' => ')[1], core.formatRemovals(quad.eliminations));
const quadPreview = require('./exocet-render-harness').checkRendering(workerQuad, quadMarks, blank).exocetPreview;
assert.deepEqual([...quadPreview.linkedAhs], quadControls.flatMap(node => node.cells));
assert.deepEqual([...quadPreview.linkedAls], quadCovers.flatMap(node => node.cells));
assert.equal(quadPreview.marks.get('62:4'), 'ahs');
for (const atom of ['9:1', '12:1', '15:1']) {
  assert.ok(quadPreview.coverMarks.has(atom) && /^base/.test(quadPreview.marks.get(atom)));
}
console.log('Quad Inverse Exocet verified independently and through the worker, Eureka and all board views.');

// Add a fourth ALS outside the original three boxes without changing the
// AHS. It has no shared cell with the other sets, so its link uses peers.
const almostMarks = core.cloneCandidates(marks);
almostMarks[61] = [1, 4, 7];
almostMarks[70] = [1, 4, 7];
assert.ok(completion.every((digit, cell) => almostMarks[cell].includes(digit)));
const almost = core.exocet.find(almostMarks, blank, { mode: 'Inverse', includeForwardSeeds: false }).results
  .find(record => record.name === 'Almost Inverse Exocet');
assert.ok(almost);
assert.equal(almost.legalAssignments, 166);
const almostControls = almost.inverseProof.controllingAhs;
const almostCovers = almost.inverseProof.alsCovers;
assert.deepEqual(almostControls.map(node => node.cells), [[0, 1, 3, 4, 6, 7]]);
assert.deepEqual(almostCovers.map(node => node.cells), [[9, 18], [21, 22], [16, 24], [61, 70]]);
assert.deepEqual(almostCovers[3].digits, [1, 4, 7]);
assert.deepEqual(almost.eliminations.map(item => item.cell * 10 + item.digit).sort((a, b) => a - b),
  [32, 42, 74, 164, 227, 242]);
const almostNodes = [...almostControls, ...almostCovers];
for (const removal of almost.eliminations) {
  assert.equal(hasWitness(almostNodes, almostControls, almostMarks, removal), false);
}
for (const node of almostNodes) {
  const remaining = almostNodes.filter(other => other !== node);
  assert.equal(hasWitness(remaining, almostControls, almostMarks, { cell: 3, digit: 2 }), true,
    'Each of the five sets contributes to r1c4<>2');
}
assert.deepEqual(core.exocet.find(almostMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 7, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: almostMarks, grid: blank } } });
const workerAlmost = messages.find(message => message.id === 7 && message.result)?.result.results
  .find(record => record.name === 'Almost Inverse Exocet');
assert.deepEqual(workerAlmost, almost);
const almostText = ui.format(workerAlmost, core);
for (const node of almostNodes) assert.ok(almostText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.deepEqual(almost.placements, [{ cell: 22, digit: 2 }]);
assert.equal(almostText.split(' => ')[1], core.formatRemovals(almost.eliminations));
const almostPreview = require('./exocet-render-harness').checkRendering(workerAlmost, almostMarks, blank).exocetPreview;
assert.deepEqual([...almostPreview.linkedAhs], almostControls.flatMap(node => node.cells));
assert.deepEqual([...almostPreview.linkedAls], almostCovers.flatMap(node => node.cells));
assert.equal(almostPreview.marks.get('61:4'), 'base-3');
assert.equal(almostPreview.marks.get('70:7'), 'base-3');
assert.equal(almostPreview.marks.get('22:2'), 'placement');
console.log('Almost Inverse Exocet verified independently and through the worker, Eureka and all board views.');

// The fourth ALS touches the Double's controls and covers through peers.
const almostDoubleMarks = core.cloneCandidates(doubleMarks);
almostDoubleMarks[58] = [2, 4, 7];
almostDoubleMarks[67] = [2, 4, 7];
assert.ok(completion.every((digit, cell) => almostDoubleMarks[cell].includes(digit)));
const almostDouble = core.exocet.find(almostDoubleMarks, blank, { mode: 'Inverse', includeForwardSeeds: false }).results
  .find(record => record.name === 'Almost Double Inverse Exocet'
    && record.inverseProof.alsCovers[3].cells.join() === '58,67');
assert.ok(almostDouble);
assert.equal(almostDouble.legalAssignments, 94);
const adControls = almostDouble.inverseProof.controllingAhs;
const adCovers = almostDouble.inverseProof.alsCovers;
assert.deepEqual(adControls.map(node => node.cells), [[0, 1, 3, 4, 6, 7], [9, 11, 12, 15, 16, 17]]);
assert.deepEqual(adCovers.map(node => node.cells), [[9, 18], [21, 22], [16, 24], [58, 67]]);
assert.deepEqual(adCovers[3].digits, [2, 4, 7]);
assert.deepEqual(almostDouble.eliminations.map(item => item.cell * 10 + item.digit).sort((a, b) => a - b),
  [7, 17, 44, 97, 117, 122, 123, 124, 125, 126, 128, 129, 157, 177, 181, 182, 184, 224, 582, 672]);
assert.deepEqual(almostDouble.placements, [{ cell: 12, digit: 7 }, { cell: 18, digit: 7 }]);
const adNodes = [...adControls, ...adCovers];
for (const removal of almostDouble.eliminations) {
  assert.equal(hasWitness(adNodes, adControls, almostDoubleMarks, removal), false);
}
for (const node of adNodes) {
  const remaining = adNodes.filter(other => other !== node);
  assert.equal(hasWitness(remaining, adControls, almostDoubleMarks, { cell: 22, digit: 4 }), true,
    'Each of the six sets contributes to r3c5<>4');
}
assert.deepEqual(core.exocet.find(almostDoubleMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 8, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: almostDoubleMarks, grid: blank } } });
const workerAlmostDouble = messages.find(message => message.id === 8 && message.result)?.result.results
  .find(record => record.name === 'Almost Double Inverse Exocet'
    && record.inverseProof.alsCovers[3].cells.join() === '58,67');
assert.deepEqual(workerAlmostDouble, almostDouble);
const adText = ui.format(workerAlmostDouble, core);
for (const node of adNodes) assert.ok(adText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(adText.split(' => ')[1], core.formatRemovals(almostDouble.eliminations));
const adPreview = require('./exocet-render-harness').checkRendering(workerAlmostDouble, almostDoubleMarks, blank).exocetPreview;
assert.deepEqual([...adPreview.linkedAhs], adControls.flatMap(node => node.cells));
assert.deepEqual([...adPreview.linkedAls], adCovers.flatMap(node => node.cells));
assert.equal(adPreview.marks.get('58:4'), 'base-3');
assert.equal(adPreview.marks.get('12:7'), 'placement');
assert.ok(adPreview.coverMarks.has('9:1') && /^base/.test(adPreview.marks.get('9:1')));
console.log('Almost Double Inverse Exocet verified independently and through the worker, Eureka and all board views.');

// A fourth cover in another band adds three removals to the Triple.
const almostTripleMarks = core.cloneCandidates(tripleMarks);
almostTripleMarks[35] = [1, 4, 7];
almostTripleMarks[44] = [1, 4, 7];
assert.ok(completion.every((digit, cell) => almostTripleMarks[cell].includes(digit)));
const findAlmostTriple = records => records.find(record => record.name === 'Almost Triple Inverse Exocet'
  && record.inverseProof.alsCovers[3].cells.join() === '35,44');
const almostTriple = findAlmostTriple(core.exocet.find(almostTripleMarks, blank,
  { mode: 'Inverse', includeForwardSeeds: false }).results);
assert.ok(almostTriple);
assert.equal(almostTriple.legalAssignments, 568);
const atControls = almostTriple.inverseProof.controllingAhs;
const atCovers = almostTriple.inverseProof.alsCovers;
assert.deepEqual(atControls.map(node => node.cells), [[0, 1, 3, 5, 6, 8], [9, 11, 12, 15, 16, 17], [18, 19, 21, 22, 24, 26]]);
assert.deepEqual(atCovers.map(node => node.cells), [[9, 18], [12, 22], [15, 24], [35, 44]]);
assert.deepEqual(atCovers[3].digits, [1, 4, 7]);
assert.deepEqual(almostTriple.eliminations.map(item => item.cell * 10 + item.digit), [32, 62, 82, 117, 174, 177, 227, 242]);
const atNodes = [...atControls, ...atCovers];
for (const removal of almostTriple.eliminations) {
  assert.equal(hasWitness(atNodes, atControls, almostTripleMarks, removal), false);
}
for (const node of atNodes) {
  const remaining = atNodes.filter(other => other !== node);
  assert.ok(almostTriple.eliminations.some(removal => hasWitness(remaining, atControls, almostTripleMarks, removal)),
    'Each of the seven sets contributes to at least one removal');
}
assert.ok(hasWitness(atNodes.slice(0, -1), atControls, almostTripleMarks, { cell: 17, digit: 4 }));
assert.deepEqual(core.exocet.find(almostTripleMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 9, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: almostTripleMarks, grid: blank } } });
const workerAlmostTriple = findAlmostTriple(messages.find(message => message.id === 9 && message.result)?.result.results || []);
assert.deepEqual(workerAlmostTriple, almostTriple);
const atText = ui.format(workerAlmostTriple, core);
for (const node of atNodes) assert.ok(atText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(atText.split(' => ')[1], core.formatRemovals(almostTriple.eliminations));
const atPreview = require('./exocet-render-harness').checkRendering(workerAlmostTriple, almostTripleMarks, blank).exocetPreview;
assert.deepEqual([...atPreview.linkedAhs], atControls.flatMap(node => node.cells));
assert.deepEqual([...atPreview.linkedAls], atCovers.flatMap(node => node.cells));
assert.equal(atPreview.marks.get('35:4'), 'base-3');
assert.equal(atPreview.marks.get('44:7'), 'base-3');
assert.ok(atPreview.coverMarks.has('9:1') && /^base/.test(atPreview.marks.get('9:1')));
console.log('Almost Triple Inverse Exocet verified independently and through the worker, Eureka and all board views.');

const almostQuadMarks = core.cloneCandidates(quadMarks);
almostQuadMarks[35] = [1, 4, 7];
almostQuadMarks[44] = [1, 4, 7];
assert.ok(completion.every((digit, cell) => almostQuadMarks[cell].includes(digit)));
const findAlmostQuad = records => records.find(record => record.name === 'Almost Quad Inverse Exocet'
  && record.inverseProof.alsCovers[3].cells.join() === '35,44');
const almostQuad = findAlmostQuad(core.exocet.find(almostQuadMarks, blank,
  { mode: 'Inverse', includeForwardSeeds: false }).results);
assert.ok(almostQuad);
assert.equal(almostQuad.legalAssignments, 8560);
const aqControls = almostQuad.inverseProof.controllingAhs;
const aqCovers = almostQuad.inverseProof.alsCovers;
assert.deepEqual(aqControls.map(node => node.cells),
  [[0, 1, 3, 5, 6, 8], [9, 11, 12, 15, 16, 17], [18, 19, 21, 22, 24, 26], [54, 55, 56, 58, 61, 62]]);
assert.deepEqual(aqCovers.map(node => node.cells), [[9, 18], [12, 22], [15, 24], [35, 44]]);
assert.deepEqual(aqCovers[3].digits, [1, 4, 7]);
assert.deepEqual(almostQuad.eliminations.map(item => item.cell * 10 + item.digit), [32, 62, 82, 117, 174, 177, 224, 227, 242]);
const aqNodes = [...aqControls, ...aqCovers];
for (const removal of almostQuad.eliminations) {
  assert.equal(hasWitness(aqNodes, aqControls, almostQuadMarks, removal), false);
}
for (const node of aqNodes) {
  const remaining = aqNodes.filter(other => other !== node);
  assert.ok(almostQuad.eliminations.some(removal => hasWitness(remaining, aqControls, almostQuadMarks, removal)),
    'Each of the eight sets contributes to at least one removal');
}
assert.ok(hasWitness(aqNodes.filter(node => node !== aqControls[3]), aqControls, almostQuadMarks, { cell: 22, digit: 4 }));
assert.ok(hasWitness(aqNodes.filter(node => node !== aqCovers[3]), aqControls, almostQuadMarks, { cell: 17, digit: 4 }));
assert.deepEqual(core.exocet.find(almostQuadMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 10, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: almostQuadMarks, grid: blank } } });
const workerAlmostQuad = findAlmostQuad(messages.find(message => message.id === 10 && message.result)?.result.results || []);
assert.deepEqual(workerAlmostQuad, almostQuad);
const aqText = ui.format(workerAlmostQuad, core);
for (const node of aqNodes) assert.ok(aqText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(aqText.split(' => ')[1], core.formatRemovals(almostQuad.eliminations));
const aqPreview = require('./exocet-render-harness').checkRendering(workerAlmostQuad, almostQuadMarks, blank).exocetPreview;
assert.deepEqual([...aqPreview.linkedAhs], aqControls.flatMap(node => node.cells));
assert.deepEqual([...aqPreview.linkedAls], aqCovers.flatMap(node => node.cells));
assert.equal(aqPreview.marks.get('62:4'), 'ahs');
assert.equal(aqPreview.marks.get('35:4'), 'base-3');
assert.equal(aqPreview.marks.get('44:7'), 'base-3');
assert.ok(aqPreview.coverMarks.has('9:1') && /^base/.test(aqPreview.marks.get('9:1')));
console.log('Almost Quad Inverse Exocet verified independently and through the worker, Eureka and all board views.');

// Add a second peer-linked ALS to the one-control Almost fixture.
const twiceAlmostMarks = core.cloneCandidates(almostMarks);
twiceAlmostMarks[12] = [1, 2, 4, 7];
twiceAlmostMarks[15] = [1, 2, 4, 7];
assert.ok(completion.every((digit, cell) => twiceAlmostMarks[cell].includes(digit)));
const expectedCovers = '9,18|21,22|16,24|12,15|61,70';
const findTwiceAlmost = records => records.find(record => record.name === 'Almost Almost Inverse Exocet'
  && record.inverseProof.alsCovers.map(node => node.cells.join()).join('|') === expectedCovers);
const twiceAlmost = findTwiceAlmost(core.exocet.find(twiceAlmostMarks, blank,
  { mode: 'Inverse', includeForwardSeeds: false }).results);
assert.ok(twiceAlmost);
assert.equal(twiceAlmost.legalAssignments, 42);
const taControls = twiceAlmost.inverseProof.controllingAhs;
const taCovers = twiceAlmost.inverseProof.alsCovers;
assert.deepEqual(taControls.map(node => node.cells), [[0, 1, 3, 4, 6, 7]]);
assert.deepEqual(taCovers.map(node => node.digits), [[1, 4, 7], [1, 2, 7], [1, 2, 4, 7], [1, 2, 4, 7], [1, 4, 7]]);
assert.deepEqual(twiceAlmost.eliminations.map(item => item.cell * 10 + item.digit).sort((a, b) => a - b),
  [3, 5, 6, 8, 9, 13, 15, 16, 18, 19, 32, 41, 42, 62, 64, 72, 74, 122, 164, 167, 227, 242]);
assert.deepEqual(twiceAlmost.placements, [{ cell: 22, digit: 2 }]);
const taNodes = [...taControls, ...taCovers];
for (const removal of twiceAlmost.eliminations) {
  assert.equal(hasWitness(taNodes, taControls, twiceAlmostMarks, removal), false);
}
for (const node of taNodes) {
  assert.ok(hasWitness(taNodes.filter(other => other !== node), taControls, twiceAlmostMarks, { cell: 16, digit: 7 }),
    'Every set contributes to r2c8<>7');
}
assert.deepEqual(core.exocet.find(twiceAlmostMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 11, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: twiceAlmostMarks, grid: blank } } });
const workerTwiceAlmost = findTwiceAlmost(messages.find(message => message.id === 11 && message.result)?.result.results || []);
assert.deepEqual(workerTwiceAlmost, twiceAlmost);
const taText = ui.format(workerTwiceAlmost, core);
for (const node of taNodes) assert.ok(taText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(taText.split(' => ')[1], core.formatRemovals(twiceAlmost.eliminations));
const taPreview = require('./exocet-render-harness').checkRendering(workerTwiceAlmost, twiceAlmostMarks, blank).exocetPreview;
assert.deepEqual([...taPreview.linkedAhs], taControls.flatMap(node => node.cells));
assert.deepEqual([...taPreview.linkedAls], taCovers.flatMap(node => node.cells));
assert.equal(taPreview.marks.get('12:4'), 'base-3');
assert.equal(taPreview.marks.get('61:4'), 'base-4');
assert.equal(taPreview.marks.get('70:7'), 'base-4');
assert.equal(taPreview.marks.get('22:2'), 'placement');
console.log('Almost Almost Inverse Exocet verified independently and through the worker, Eureka and all board views.');

const twiceDoubleMarks = core.cloneCandidates(almostDoubleMarks);
twiceDoubleMarks[27] = [1, 2, 7];
twiceDoubleMarks[29] = [1, 2, 4, 7];
assert.ok(completion.every((digit, cell) => twiceDoubleMarks[cell].includes(digit)));
const findTwiceDouble = records => records.find(record => record.name === 'Almost Almost Double Inverse Exocet'
  && record.inverseProof.alsCovers.map(node => node.cells.join()).join('|') === '9,18|21,22|16,24|27,29|58,67');
const twiceDouble = findTwiceDouble(core.exocet.find(twiceDoubleMarks, blank,
  { mode: 'Inverse', includeForwardSeeds: false }).results);
assert.ok(twiceDouble);
assert.equal(twiceDouble.legalAssignments, 238);
const tdControls = twiceDouble.inverseProof.controllingAhs;
const tdCovers = twiceDouble.inverseProof.alsCovers;
assert.deepEqual(tdControls.map(node => node.cells), [[0, 1, 3, 4, 6, 7], [9, 11, 12, 15, 16, 17]]);
assert.deepEqual(tdCovers.map(node => node.digits), [[1, 2, 4, 7], [1, 2, 4], [1, 2, 4], [1, 2, 4, 7], [2, 4, 7]]);
assert.deepEqual(twiceDouble.eliminations.map(item => item.cell * 10 + item.digit).sort((a, b) => a - b),
  [7, 17, 44, 97, 117, 122, 123, 124, 125, 126, 128, 129, 154, 157, 174, 177, 181, 182, 184, 224, 277, 582, 672]);
const tdNodes = [...tdControls, ...tdCovers];
for (const removal of twiceDouble.eliminations) {
  assert.equal(hasWitness(tdNodes, tdControls, twiceDoubleMarks, removal), false);
}
for (const node of tdNodes) {
  const remaining = tdNodes.filter(other => other !== node);
  assert.ok(twiceDouble.eliminations.some(removal => hasWitness(remaining, tdControls, twiceDoubleMarks, removal)),
    'Each of the seven sets contributes to at least one removal');
}
assert.ok(hasWitness(tdNodes.filter(node => node !== tdCovers[3]), tdControls, twiceDoubleMarks, { cell: 15, digit: 4 }));
assert.deepEqual(core.exocet.find(twiceDoubleMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 12, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: twiceDoubleMarks, grid: blank } } });
const workerTwiceDouble = findTwiceDouble(messages.find(message => message.id === 12 && message.result)?.result.results || []);
assert.deepEqual(workerTwiceDouble, twiceDouble);
const tdText = ui.format(workerTwiceDouble, core);
for (const node of tdNodes) assert.ok(tdText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(tdText.split(' => ')[1], core.formatRemovals(twiceDouble.eliminations));
const tdPreview = require('./exocet-render-harness').checkRendering(workerTwiceDouble, twiceDoubleMarks, blank).exocetPreview;
assert.deepEqual([...tdPreview.linkedAhs], tdControls.flatMap(node => node.cells));
assert.deepEqual([...tdPreview.linkedAls], tdCovers.flatMap(node => node.cells));
assert.equal(tdPreview.marks.get('29:4'), 'base-3');
assert.equal(tdPreview.marks.get('58:4'), 'base-4');
assert.equal(tdPreview.marks.get('12:7'), 'placement');
assert.ok(tdPreview.coverMarks.has('9:1') && /^base/.test(tdPreview.marks.get('9:1')));
console.log('Almost Almost Double Inverse Exocet verified independently and through the worker, Eureka and all board views.');

const twiceTripleMarks = core.cloneCandidates(almostTripleMarks);
twiceTripleMarks[27] = [2, 4, 7];
twiceTripleMarks[29] = [1, 2, 4, 7];
assert.ok(completion.every((digit, cell) => twiceTripleMarks[cell].includes(digit)));
const findTwiceTriple = records => records.find(record => record.name === 'Almost Almost Triple Inverse Exocet'
  && record.inverseProof.alsCovers.map(node => node.cells.join()).join('|') === '9,18|12,22|15,24|27,29|35,44');
const twiceTriple = findTwiceTriple(core.exocet.find(twiceTripleMarks, blank,
  { mode: 'Inverse', includeForwardSeeds: false }).results);
assert.ok(twiceTriple);
assert.equal(twiceTriple.legalAssignments, 678);
const ttControls = twiceTriple.inverseProof.controllingAhs;
const ttCovers = twiceTriple.inverseProof.alsCovers;
assert.deepEqual(ttControls.map(node => node.cells), [[0, 1, 3, 5, 6, 8], [9, 11, 12, 15, 16, 17], [18, 19, 21, 22, 24, 26]]);
assert.deepEqual(ttCovers.map(node => node.digits), [[1, 4, 7], [1, 2, 4, 7], [1, 2, 4, 7], [1, 2, 4, 7], [1, 4, 7]]);
assert.deepEqual(twiceTriple.eliminations.map(item => item.cell * 10 + item.digit), [11, 32, 62, 82, 117, 174, 177, 227, 242]);
const ttNodes = [...ttControls, ...ttCovers];
for (const removal of twiceTriple.eliminations) {
  assert.equal(hasWitness(ttNodes, ttControls, twiceTripleMarks, removal), false);
}
for (const node of ttNodes) {
  const remaining = ttNodes.filter(other => other !== node);
  assert.ok(twiceTriple.eliminations.some(removal => hasWitness(remaining, ttControls, twiceTripleMarks, removal)),
    'Each of the eight sets contributes to at least one removal');
}
assert.ok(hasWitness(ttNodes.filter(node => node !== ttCovers[3]), ttControls, twiceTripleMarks, { cell: 1, digit: 1 }));
assert.deepEqual(core.exocet.find(twiceTripleMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 13, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: twiceTripleMarks, grid: blank } } });
const workerTwiceTriple = findTwiceTriple(messages.find(message => message.id === 13 && message.result)?.result.results || []);
assert.deepEqual(workerTwiceTriple, twiceTriple);
const ttText = ui.format(workerTwiceTriple, core);
for (const node of ttNodes) assert.ok(ttText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(ttText.split(' => ')[1], core.formatRemovals(twiceTriple.eliminations));
const ttPreview = require('./exocet-render-harness').checkRendering(workerTwiceTriple, twiceTripleMarks, blank).exocetPreview;
assert.deepEqual([...ttPreview.linkedAhs], ttControls.flatMap(node => node.cells));
assert.deepEqual([...ttPreview.linkedAls], ttCovers.flatMap(node => node.cells));
assert.equal(ttPreview.marks.get('29:4'), 'base-3');
assert.equal(ttPreview.marks.get('35:4'), 'base-4');
assert.equal(ttPreview.marks.get('44:7'), 'base-4');
assert.ok(ttPreview.coverMarks.has('9:1') && /^base/.test(ttPreview.marks.get('9:1')));
console.log('Almost Almost Triple Inverse Exocet verified independently and through the worker, Eureka and all board views.');

const twiceQuadMarks = core.cloneCandidates(quadMarks);
for (const cell of [27, 29, 35, 44]) twiceQuadMarks[cell] = [...twiceTripleMarks[cell]];
assert.ok(completion.every((digit, cell) => twiceQuadMarks[cell].includes(digit)));
const findTwiceQuad = records => records.find(record => record.name === 'Almost Almost Quad Inverse Exocet'
  && record.inverseProof.alsCovers.map(node => node.cells.join()).join('|') === '9,18|12,22|15,24|27,29|35,44');
const twiceQuad = findTwiceQuad(core.exocet.find(twiceQuadMarks, blank,
  { mode: 'Inverse', includeForwardSeeds: false }).results);
assert.ok(twiceQuad);
assert.equal(twiceQuad.legalAssignments, 4812);
const tqControls = twiceQuad.inverseProof.controllingAhs;
const tqCovers = twiceQuad.inverseProof.alsCovers;
assert.deepEqual(tqControls.map(node => node.cells),
  [[0, 1, 3, 5, 6, 8], [9, 11, 12, 15, 16, 17], [18, 19, 21, 22, 24, 26], [54, 55, 56, 58, 61, 62]]);
assert.deepEqual(tqCovers.map(node => node.digits), [[1, 4, 7], [1, 2, 4, 7], [1, 2, 4, 7], [1, 2, 4, 7], [1, 4, 7]]);
assert.deepEqual(twiceQuad.eliminations.map(item => item.cell * 10 + item.digit),
  [11, 32, 62, 82, 117, 174, 177, 224, 227, 242, 547]);
const tqNodes = [...tqControls, ...tqCovers];
for (const removal of twiceQuad.eliminations) {
  assert.equal(hasWitness(tqNodes, tqControls, twiceQuadMarks, removal), false);
}
for (const node of tqNodes) {
  const remaining = tqNodes.filter(other => other !== node);
  assert.ok(twiceQuad.eliminations.some(removal => hasWitness(remaining, tqControls, twiceQuadMarks, removal)),
    'Each of the nine sets contributes to at least one removal');
}
assert.ok(hasWitness(tqNodes.filter(node => node !== tqCovers[3]), tqControls, twiceQuadMarks, { cell: 1, digit: 1 }));
assert.deepEqual(core.exocet.find(twiceQuadMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 14, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: twiceQuadMarks, grid: blank } } });
const workerTwiceQuad = findTwiceQuad(messages.find(message => message.id === 14 && message.result)?.result.results || []);
assert.deepEqual(workerTwiceQuad, twiceQuad);
const tqText = ui.format(workerTwiceQuad, core);
for (const node of tqNodes) assert.ok(tqText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(tqText.split(' => ')[1], core.formatRemovals(twiceQuad.eliminations));
const tqPreview = require('./exocet-render-harness').checkRendering(workerTwiceQuad, twiceQuadMarks, blank).exocetPreview;
assert.deepEqual([...tqPreview.linkedAhs], tqControls.flatMap(node => node.cells));
assert.deepEqual([...tqPreview.linkedAls], tqCovers.flatMap(node => node.cells));
assert.equal(tqPreview.marks.get('62:4'), 'ahs');
assert.equal(tqPreview.marks.get('29:4'), 'base-3');
assert.equal(tqPreview.marks.get('35:4'), 'base-4');
assert.ok(tqPreview.coverMarks.has('9:1') && /^base/.test(tqPreview.marks.get('9:1')));
console.log('Almost Almost Quad Inverse Exocet verified independently and through the worker, Eureka and all board views.');

const thriceAlmostMarks = core.cloneCandidates(twiceAlmostMarks);
thriceAlmostMarks[27] = [1, 2];
thriceAlmostMarks[29] = [1, 4];
assert.ok(completion.every((digit, cell) => thriceAlmostMarks[cell].includes(digit)));
const findThriceAlmost = records => records.find(record => record.name === 'Almost Almost Almost Inverse Exocet'
  && record.inverseProof.alsCovers.map(node => node.cells.join()).join('|') === '9,18|21,22|16,24|12,15|27,29|61,70');
const thriceAlmost = findThriceAlmost(core.exocet.find(thriceAlmostMarks, blank,
  { mode: 'Inverse', includeForwardSeeds: false }).results);
assert.ok(thriceAlmost);
assert.equal(thriceAlmost.legalAssignments, 52);
const thControls = thriceAlmost.inverseProof.controllingAhs;
const thCovers = thriceAlmost.inverseProof.alsCovers;
assert.deepEqual(thControls.map(node => node.cells), [[0, 1, 3, 4, 6, 7]]);
assert.deepEqual(thCovers.map(node => node.digits),
  [[1, 4, 7], [1, 2, 7], [1, 2, 4, 7], [1, 2, 4, 7], [1, 2, 4], [1, 4, 7]]);
assert.deepEqual(thriceAlmost.eliminations.map(item => item.cell * 10 + item.digit).sort((a, b) => a - b),
  [3, 5, 6, 8, 9, 13, 15, 16, 17, 18, 19, 32, 41, 42, 62, 64, 72, 74, 121, 122, 154, 164, 167, 181, 184, 217, 227, 242, 247]);
assert.deepEqual(thriceAlmost.placements, [{ cell: 18, digit: 7 }, { cell: 21, digit: 1 },
  { cell: 22, digit: 2 }, { cell: 24, digit: 4 }]);
const thNodes = [...thControls, ...thCovers];
for (const removal of thriceAlmost.eliminations) {
  assert.equal(hasWitness(thNodes, thControls, thriceAlmostMarks, removal), false);
}
for (const node of thNodes) {
  const remaining = thNodes.filter(other => other !== node);
  assert.ok(thriceAlmost.eliminations.some(removal => hasWitness(remaining, thControls, thriceAlmostMarks, removal)),
    'Each of the seven sets contributes to at least one removal');
}
assert.ok(hasWitness(thNodes.filter(node => node !== thCovers[4]), thControls, thriceAlmostMarks, { cell: 18, digit: 1 }));
assert.deepEqual(core.exocet.find(thriceAlmostMarks, blank, { mode: 'Plain',
  includeLinkedTemplateFootprint: true, includeLinkedTemplateNetworks: true }).results, []);
self.onmessage({ data: { id: 15, type: 'exocet', payload: { mode: 'Inverse', candidateGrid: thriceAlmostMarks, grid: blank } } });
const workerThriceAlmost = findThriceAlmost(messages.find(message => message.id === 15 && message.result)?.result.results || []);
assert.deepEqual(workerThriceAlmost, thriceAlmost);
const thText = ui.format(workerThriceAlmost, core);
for (const node of thNodes) assert.ok(thText.includes(core.cellGroupName(node.cells) + ' {' + node.digits.join('') + '}'));
assert.equal(thText.split(' => ')[1], core.formatRemovals(thriceAlmost.eliminations));
const thPreview = require('./exocet-render-harness').checkRendering(workerThriceAlmost, thriceAlmostMarks, blank).exocetPreview;
assert.deepEqual([...thPreview.linkedAhs], thControls.flatMap(node => node.cells));
assert.deepEqual([...thPreview.linkedAls], thCovers.flatMap(node => node.cells));
assert.equal(thPreview.marks.get('29:4'), 'base-4');
assert.equal(thPreview.marks.get('61:4'), 'base-5');
assert.equal(thPreview.marks.get('70:7'), 'base-5');
assert.equal(thPreview.marks.get('18:7'), 'placement');
console.log('Almost Almost Almost Inverse Exocet verified independently and through the worker, Eureka and all board views.');
