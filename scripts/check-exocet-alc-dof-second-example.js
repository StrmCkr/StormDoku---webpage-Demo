const assert = require('node:assert/strict');
global.window = global;
for (const file of [
  'browser-core', 'set-tools-core', 'pom-core', 'als-core', 'als-dof-core',
  'hydra-core', 'als-link-core', 'ahs-core', 'ahs-link-core',
  'subset-report-core', 'mini-sectors-core', 'strong-link-core', 'chain-core',
  'alc-core', 'ahs-xy-core', 'ahs-dof-core', 'exocet-alc-dof-test-core', 'exocet-core', 'app-exocet-search',
]) require(`../src/${file}`);

const core = global.StormDoku;
const rows = [
  '1238 123478 1247 2479 234579 4579 3459 12345 6',
  '236 2347 5 24679 234679 1 8 234 239',
  '1236 9 1246 246 23456 8 345 7 1235',
  '1569 157 1679 8 4679 2 345679 13456 13579',
  '5689 578 3 4679 1 4679 2 4568 5789',
  '4 1278 12679 5 679 3 679 168 1789',
  '1235 6 124 1247 24578 457 357 9 23578',
  '259 245 8 3 245679 45679 1 256 257',
  '7 1235 129 1269 25689 569 356 23568 4',
];
const candidateGrid = rows.join(' ').split(' ').map(value => Array.from(value, Number));
const report = core.exocetAlcDofTest.findDofCollections(candidateGrid, {
  alsMaxCells: 6,
  alsMaxDigits: 7,
  ahsMaxCells: 8,
  ahsMaxDigits: 8,
  minAhs: 3,
  maxAhs: 3,
  digitsFilter: [4, 6, 7, 9],
  alsDof: 2,
  maxResults: 10,
  assignmentLimit: 5000,
});
const result = report.results.find(record =>
  record.eliminations.some(item => item.cell === 12 && item.digit === 2)
  && record.eliminations.some(item => item.cell === 68 && item.digit === 5));
assert.ok(result, 'ALS/AHS DOF collection must reproduce both second-example eliminations');
assert.equal(result.nodes.filter(node => node.family === 'AHS').length, 3);
const grid = candidateGrid.map(values => values.length === 1 ? values[0] : 0);
const plain = core.exocet.find(candidateGrid, grid, { mode: 'Plain', maxPlainChecks: 1 });
const proof = plain.results.find(record => record.proofKind === 'als-ahs-cover'
  && record.base.join() === '31,49');
assert.ok(proof, 'Plain Exocet must find the DOF 2 collection independently');
assert.equal(proof.alsProof.dof, 2);
assert.deepEqual(proof.coverProof.covers.map(cover => cover.sector), [1, 4, 7]);
assert.deepEqual(proof.eliminations, [{ cell: 12, digit: 2 }, { cell: 68, digit: 5 }]);
assert.equal(global.StormDokuApp.exocetSearch.format(proof, core),
  'Exocet · ALS/AHS DOF: ALS DOF 2: r46c5 {4679}; AHS DOF {4679}: r2c124589 + r5c124689 + r8c125689 => r2c4<>2, r8c6<>5');
const pairedRows = [
  '1 4589 4679 3567 589 6789 378 3489 2',
  '4589 2 479 1357 589 1789 1378 6 3489',
  '789 689 3 4 1267 1267 5 789 189',
  '23479 13469 1267 8 1267 5 1267 2347 1346',
  '2457 1456 8 1267 3 1267 9 2457 1456',
  '2357 1356 1267 9 1267 4 1267 23578 13568',
  '289 189 5 1267 1267 3 4 289 689',
  '3489 7 249 256 4589 2689 2368 1 3589',
  '6 3489 1249 125 4589 1289 238 3589 7',
];
const pairedCandidates = pairedRows.join(' ').split(' ').map(value => Array.from(value, Number));
const pairedGrid = pairedCandidates.map(values => values.length === 1 ? values[0] : 0);
const paired = core.exocet.find(pairedCandidates, pairedGrid, { mode: 'Plain', maxPlainChecks: 1 });
const pairedProof = paired.results.find(record => record.proofKind === 'als-ahs-cover'
  && record.base.join() === '31,49');
assert.ok(pairedProof, 'Plain Exocet must find the paired cover eliminations');
assert.deepEqual(pairedProof.digits, [1, 2, 6, 7]);
assert.deepEqual(pairedProof.coverProof.covers.map(cover => cover.sector), [2, 4, 6]);
assert.equal(pairedProof.legalAssignments, 312);
assert.deepEqual(pairedProof.eliminations,
  [{ cell: 22, digit: 7 }, { cell: 23, digit: 7 }, { cell: 57, digit: 2 }, { cell: 58, digit: 2 }]);
const pairedPreview = global.StormDokuApp.exocetSearch.stepFromRecord(pairedProof, pairedCandidates, pairedGrid, '');
assert.equal(pairedPreview.elim.items.length, 4);
assert.equal(pairedPreview.exocetPreview.marks.get('22:1'), 'ahs');
const outsideRows = [
  '9 8 13 7 125 14 6 12345 12345',
  '5 1236 1367 2468 12689 14689 23478 123479 123489',
  '1267 126 4 2568 3 1689 2578 12579 12589',
  '3 146 9 26 1267 5 247 8 124',
  '148 7 158 9 128 138 2345 12345 6',
  '168 156 2 368 4 13678 357 13579 1359',
  '2478 9 3578 1 578 3478 23458 6 23458',
  '1468 13456 13568 34568 568 2 9 345 7',
  '24678 23456 35678 34568 56789 346789 1 2345 23458',
];
const outsideCandidates = outsideRows.join(' ').split(' ').map(value => Array.from(value, Number));
const outsideGrid = outsideCandidates.map(values => values.length === 1 ? values[0] : 0);
const outside = core.exocet.find(outsideCandidates, outsideGrid, { mode: 'Plain', maxPlainChecks: 1 });
const outsideProof = outside.results.find(record => record.proofKind === 'als-ahs-cover'
  && record.base.join() === '70,79' && record.coverProof.covers.map(cover => cover.sector).join() === '0,4,6');
assert.ok(outsideProof);
assert.equal(outsideProof.legalAssignments, 178);
assert.deepEqual(outsideProof.eliminations,
  [{ cell: 8, digit: 1 }, { cell: 13, digit: 2 }, { cell: 16, digit: 2 }, { cell: 25, digit: 2 }, { cell: 31, digit: 2 }]);
const ui = global.StormDokuApp.exocetSearch;
const outsideText = ui.format(outsideProof, core);
assert.match(outsideText, /r1c9<>1, r23c8<>2, r24c5<>2/);
const outsidePreview = ui.stepFromRecord(outsideProof, outsideCandidates, outsideGrid, outsideText);
assert.deepEqual(outsidePreview.elim.items, outsideProof.eliminations);
console.log(JSON.stringify({
  reproduced: true,
  eliminations: result.eliminations,
  nodes: result.nodes,
}, null, 2));
