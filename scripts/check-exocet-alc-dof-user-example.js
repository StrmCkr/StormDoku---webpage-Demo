const assert = require('node:assert/strict');
global.window = global;
for (const file of [
  'browser-core', 'set-tools-core', 'pom-core', 'als-core', 'als-dof-core',
  'hydra-core', 'als-link-core', 'ahs-core', 'ahs-link-core',
  'subset-report-core', 'mini-sectors-core', 'strong-link-core', 'chain-core',
  'alc-core', 'ahs-xy-core', 'ahs-dof-core', 'exocet-alc-dof-test-core',
]) require(`../src/${file}`);

const core = global.StormDoku;
const rows = [
  '25678 14568 124567 268 2467 4678 1247 3 9',
  '26789 4689 2467 23689 23467 1 247 2467 5',
  '2679 1469 3 269 5 4679 8 12467 1247',
  '235 345 8 135 9 357 123457 1247 6',
  '3569 7 456 13568 136 2 13459 1489 1348',
  '1 3569 256 4 367 35678 23579 2789 2378',
  '367 136 9 1236 8 346 12347 5 12347',
  '3578 2 157 1359 134 3459 6 14789 13478',
  '4 13568 156 7 1236 3569 1239 1289 1238',
];
const candidateGrid = rows.join(' ').split(' ').map(value => Array.from(value, Number));
const report = core.exocetAlcDofTest.findDofCollections(candidateGrid, {
  alsMaxCells: 6,
  alsMaxDigits: 6,
  ahsMaxCells: 8,
  ahsMaxDigits: 7,
  minAhs: 3,
  maxAhs: 3,
  digitsFilter: [1, 2, 4, 7],
  alsDof: 2,
  maxResults: 500,
  assignmentLimit: 20000,
});
const target = report.results.find(result =>
  result.digits === '1,2,4,7'
  && result.eliminations.some(item => item.cell === 62 && item.digit === 3));
assert.ok(target, 'ALS/AHS DOF collection must reproduce r7c9<>3');
assert.equal(target.nodes.filter(node => node.family === 'AHS').length, 3);
assert.ok(target.nodes.some(node => node.family === 'ALS' && node.cells.join(',') === '6,15'));
console.log(JSON.stringify({
  reproduced: true,
  elimination: 'r7c9<>3',
  nodes: target.nodes,
  totalResults: report.results.length,
}, null, 2));
